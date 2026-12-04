import { computed, reactive, ref } from 'vue'
import { fetchServersList } from '../utils/api.js'
import { buildWsUrl } from '../utils/config.js'
import { isServerOnline, mergeIncrementalSample } from '../utils/format.js'

const THROTTLE_FLUSH_MS = 1000
const INITIAL_BACKOFF_MS = 1000
const MAX_BACKOFF_MS = 30000
const MAX_RECONNECT_ATTEMPTS = 10

// Module-level singleton state so Dashboard never re-queries /api/servers on route switches
const serversList = ref([])
const serverIndexMap = new Map() // id -> index in serversList.value
let idsByBaseCache = new Map()   // baseUrl -> string[]

const fleetStats = reactive({
  total: 0,
  online: 0,
  offline: 0,
  globalSpeedIn: 0,
  globalSpeedOut: 0,
  globalNetTx: 0,
  globalNetRx: 0
})

const regionStats = ref({})
const sysConfig = reactive({
  show_price: true,
  show_expire: true,
  show_tf: true,
  show_three_net_details: false
})

const initialLoaded = ref(false)
const loadingServers = ref(false)
const serversError = ref('')

// WebSocket state
const wsStatus = ref('idle') // 'idle' | 'connecting' | 'live' | 'reconnecting' | 'paused' | 'disconnected'
const reconnectAttemptCount = ref(0)
const wsTimeoutModalOpen = ref(false)
const wsPausedByTimeout = ref(false)

let dashboardActive = false
let configuredTimeoutMinutes = 0
let wsConnections = new Map()     // baseUrl -> WebSocket
let reconnectTimers = new Map()   // baseUrl -> timer
let reconnectAttempts = new Map() // baseUrl -> count
let sessionTimeoutTimer = null

// High-frequency non-reactive sample buffer flushed at most once every 1000ms
const pendingSamplesBuffer = new Map() // serverId -> Array<sample>
let flushTimer = null
let visibilityBound = false

function applyServerListSnapshot(data) {
  const list = data.servers.map((srv) => ({ ...srv }))

  // Replay any recent report updates attached to /api/servers
  const byId = new Map(list.map((s) => [String(s.id), s]))
  if (Array.isArray(data.latestReportUpdates)) {
    for (const upd of data.latestReportUpdates) {
      const id = String(upd?.serverId || '')
      const target = byId.get(id)
      if (!target || !Array.isArray(upd.samples)) continue
      let merged = target
      for (const s of upd.samples) {
        merged = mergeIncrementalSample(merged, s)
      }
      byId.set(id, merged)
    }
  }

  const finalServers = Array.from(byId.values())
  serverIndexMap.clear()
  finalServers.forEach((srv, idx) => {
    serverIndexMap.set(String(srv.id), idx)
  })
  serversList.value = finalServers
  idsByBaseCache = data.idsByBase || new Map()

  Object.assign(fleetStats, data.stats)
  regionStats.value = data.regionStats || {}
  Object.assign(sysConfig, data.sysConfig || {})
}

function flushBufferedUpdates() {
  flushTimer = null
  if (pendingSamplesBuffer.size === 0) return

  const listCopy = serversList.value.slice()
  let mutated = false

  for (const [serverId, samples] of pendingSamplesBuffer.entries()) {
    const idx = serverIndexMap.get(serverId)
    if (idx === undefined || !listCopy[idx]) continue
    let updated = listCopy[idx]
    for (const sample of samples) {
      updated = mergeIncrementalSample(updated, sample)
    }
    listCopy[idx] = updated
    mutated = true
  }
  pendingSamplesBuffer.clear()

  if (mutated) {
    serversList.value = listCopy
    // Sync live aggregate throughput and 5-minute online status using exact backend threshold
    const now = Date.now()
    let onlineCount = 0
    let speedIn = 0
    let speedOut = 0
    let netRx = 0
    let netTx = 0
    for (const srv of listCopy) {
      if (isServerOnline(srv, now)) {
        onlineCount++
        speedIn += Number(srv.net_in_speed) || 0
        speedOut += Number(srv.net_out_speed) || 0
      }
      netRx += Number(srv.net_rx) || 0
      netTx += Number(srv.net_tx) || 0
    }
    fleetStats.total = listCopy.length
    fleetStats.online = onlineCount
    fleetStats.offline = Math.max(0, listCopy.length - onlineCount)
    fleetStats.globalSpeedIn = speedIn
    fleetStats.globalSpeedOut = speedOut
    if (netRx > 0) fleetStats.globalNetRx = netRx
    if (netTx > 0) fleetStats.globalNetTx = netTx
  }
}

function enqueueBatchUpdate(updates) {
  if (!Array.isArray(updates) || updates.length === 0) return
  for (const item of updates) {
    const id = String(item?.serverId || '')
    if (!id || !Array.isArray(item.samples) || item.samples.length === 0) continue
    const existing = pendingSamplesBuffer.get(id)
    if (existing) {
      existing.push(...item.samples)
    } else {
      pendingSamplesBuffer.set(id, [...item.samples])
    }
  }
  if (!flushTimer && pendingSamplesBuffer.size > 0) {
    flushTimer = setTimeout(flushBufferedUpdates, THROTTLE_FLUSH_MS)
  }
}

function clearSessionTimeoutTimer() {
  if (sessionTimeoutTimer) {
    clearTimeout(sessionTimeoutTimer)
    sessionTimeoutTimer = null
  }
}

function startSessionTimeoutTimer() {
  clearSessionTimeoutTimer()
  if (configuredTimeoutMinutes > 0) {
    const ms = configuredTimeoutMinutes * 60 * 1000
    sessionTimeoutTimer = setTimeout(() => {
      wsPausedByTimeout.value = true
      wsTimeoutModalOpen.value = true
      closeAllDashboardSockets('paused')
    }, ms)
  }
}

function closeAllDashboardSockets(nextStatus = 'idle') {
  clearSessionTimeoutTimer()
  for (const timer of reconnectTimers.values()) {
    clearTimeout(timer)
  }
  reconnectTimers.clear()

  for (const ws of wsConnections.values()) {
    try {
      ws.onopen = null
      ws.onmessage = null
      ws.onerror = null
      ws.onclose = null
      ws.close(1000, 'client_cleanup')
    } catch {
      // ignore close errors
    }
  }
  wsConnections.clear()
  wsStatus.value = nextStatus
}

function sanitizeWsIds(ids) {
  return (ids || [])
    .map((id) => String(id || '').trim())
    .filter((id) => id.length >= 1 && id.length <= 64 && /^[a-zA-Z0-9._:-]+$/.test(id))
    .slice(0, 500)
}

function connectBaseSocket(baseUrl, ids) {
  const validIds = sanitizeWsIds(ids)
  if (validIds.length === 0) return
  if (!dashboardActive || wsPausedByTimeout.value) return
  if (typeof document !== 'undefined' && document.hidden) return

  const wsUrl = buildWsUrl(baseUrl, 'all')
  wsStatus.value = reconnectAttempts.get(baseUrl) > 0 ? 'reconnecting' : 'connecting'

  let ws
  try {
    ws = new WebSocket(wsUrl)
  } catch {
    scheduleBaseReconnect(baseUrl, validIds)
    return
  }

  wsConnections.set(baseUrl, ws)

  ws.onopen = () => {
    reconnectAttempts.set(baseUrl, 0)
    reconnectAttemptCount.value = 0
    wsStatus.value = 'live'
    try {
      // Multi-apiBase rule: send ONLY the IDs belonging to this baseUrl
      ws.send(JSON.stringify({ type: 'subscribe', scope: 'all', ids: validIds }))
    } catch {
      // ignore send race
    }
  }

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data)
      if (msg.type === 'batchUpdate' && Array.isArray(msg.updates)) {
        enqueueBatchUpdate(msg.updates)
      } else if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }))
      }
    } catch {
      // ignore malformed frames
    }
  }

  ws.onclose = () => {
    wsConnections.delete(baseUrl)
    if (!dashboardActive || wsPausedByTimeout.value || (typeof document !== 'undefined' && document.hidden)) {
      return
    }
    scheduleBaseReconnect(baseUrl, validIds)
  }

  ws.onerror = () => {
    // onclose handles exponential backoff
  }
}

function scheduleBaseReconnect(baseUrl, ids) {
  if (!dashboardActive || wsPausedByTimeout.value) return
  const prev = reconnectAttempts.get(baseUrl) || 0
  if (prev >= MAX_RECONNECT_ATTEMPTS) {
    wsStatus.value = 'disconnected'
    return
  }
  const attempt = prev + 1
  reconnectAttempts.set(baseUrl, attempt)
  reconnectAttemptCount.value = attempt
  wsStatus.value = 'reconnecting'

  const delay = Math.min(MAX_BACKOFF_MS, INITIAL_BACKOFF_MS * 2 ** (attempt - 1))
  const timer = setTimeout(() => {
    reconnectTimers.delete(baseUrl)
    connectBaseSocket(baseUrl, ids)
  }, delay)
  reconnectTimers.set(baseUrl, timer)
}

function openAllDashboardSockets() {
  if (!dashboardActive || wsPausedByTimeout.value) return
  if (typeof document !== 'undefined' && document.hidden) return
  closeAllDashboardSockets('connecting')

  let anyConnected = false
  for (const [baseUrl, ids] of idsByBaseCache.entries()) {
    if (ids && ids.length > 0) {
      anyConnected = true
      connectBaseSocket(baseUrl, ids)
    }
  }
  if (anyConnected) {
    startSessionTimeoutTimer()
  } else {
    wsStatus.value = 'idle'
  }
}

async function refreshServersAndReconnect() {
  try {
    const data = await fetchServersList()
    applyServerListSnapshot(data)
    initialLoaded.value = true
    serversError.value = ''
    openAllDashboardSockets()
  } catch (err) {
    serversError.value = err?.message || 'Failed to refresh /api/servers'
  }
}

function ensureVisibilityListener() {
  if (visibilityBound || typeof document === 'undefined') return
  visibilityBound = true
  document.addEventListener('visibilitychange', () => {
    if (!dashboardActive) return
    if (document.hidden) {
      // Rule: close WS immediately when page is hidden, retain last static snapshot
      closeAllDashboardSockets('paused')
    } else if (!wsPausedByTimeout.value) {
      // Rule: when visible again, fetch current page REST once and reconnect WS
      reconnectAttempts.clear()
      refreshServersAndReconnect()
    }
  })
}

export function useTelemetryStore() {
  ensureVisibilityListener()

  const activateDashboard = async (timeoutMinutes = 0) => {
    dashboardActive = true
    configuredTimeoutMinutes = Math.max(0, Number(timeoutMinutes) || 0)

    if (!initialLoaded.value) {
      loadingServers.value = true
      serversError.value = ''
      try {
        const data = await fetchServersList()
        applyServerListSnapshot(data)
        initialLoaded.value = true
      } catch (err) {
        serversError.value = err?.message || 'Failed to load /api/servers'
        loadingServers.value = false
        return
      } finally {
        loadingServers.value = false
      }
    }

    if (!wsPausedByTimeout.value) {
      reconnectAttempts.clear()
      openAllDashboardSockets()
    }
  }

  const deactivateDashboard = () => {
    dashboardActive = false
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushBufferedUpdates()
    }
    closeAllDashboardSockets('idle')
  }

  const retryInitialServers = async (timeoutMinutes = 0) => {
    initialLoaded.value = false
    wsPausedByTimeout.value = false
    await activateDashboard(timeoutMinutes)
  }

  const confirmContinueWsAfterTimeout = () => {
    wsTimeoutModalOpen.value = false
    wsPausedByTimeout.value = false
    reconnectAttempts.clear()
    if (dashboardActive) {
      openAllDashboardSockets()
    }
  }

  const declineWsAfterTimeout = () => {
    wsTimeoutModalOpen.value = false
    wsPausedByTimeout.value = true
    closeAllDashboardSockets('paused')
  }

  const manualResumeStream = () => {
    wsPausedByTimeout.value = false
    wsTimeoutModalOpen.value = false
    reconnectAttempts.clear()
    if (dashboardActive) {
      openAllDashboardSockets()
    }
  }

  const getServerByIdFromMemory = (id) => {
    const idx = serverIndexMap.get(String(id))
    return idx !== undefined ? serversList.value[idx] : null
  }

  return {
    servers: computed(() => serversList.value),
    fleetStats,
    regionStats: computed(() => regionStats.value),
    sysConfig,
    initialLoaded: computed(() => initialLoaded.value),
    loadingServers: computed(() => loadingServers.value),
    serversError: computed(() => serversError.value),
    wsStatus: computed(() => wsStatus.value),
    reconnectAttemptCount: computed(() => reconnectAttemptCount.value),
    wsTimeoutModalOpen,
    wsPausedByTimeout: computed(() => wsPausedByTimeout.value),
    activateDashboard,
    deactivateDashboard,
    retryInitialServers,
    confirmContinueWsAfterTimeout,
    declineWsAfterTimeout,
    manualResumeStream,
    getServerByIdFromMemory
  }
}
