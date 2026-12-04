import { getApiBases } from './config.js'
import {
  clearTurnstileCredentials,
  getTurnstileVerified,
  httpRequest,
  saveTurnstileVerified,
  setGlobalTurnstileEnabled
} from './http.js'

/**
 * Allowed hours strictly per CF-Server-Monitor specification:
 * 0.167 (10m default) / 0.5 / 1 / 6 / 12 / 24 / 48 / 96 / 168
 */
export const ALLOWED_HISTORY_HOURS = Object.freeze([0.167, 0.5, 1, 6, 12, 24, 48, 96, 168])
export const DEFAULT_HISTORY_HOURS = 0.167

// Singleton memory cache for /api/config — fetched ONCE per page lifecycle
let cachedConfigResult = null
let configInflightPromise = null

// Maps serverId -> baseUrl for multi-apiBase deployments
const serverBaseRegistry = new Map()

export function rememberServerBase(serverId, baseUrl) {
  if (serverId && baseUrl) {
    serverBaseRegistry.set(String(serverId), baseUrl)
  }
}

export function getServerBase(serverId) {
  return serverBaseRegistry.get(String(serverId)) || getApiBases()[0] || ''
}

function normalizeConfigPayload(raw = {}, baseUrl = '', perBaseConfigs = []) {
  const turnstileEnabled = raw.turnstile_enabled === true || raw.turnstile_enabled === 'true'
  const isPublic = raw.is_public === true || raw.is_public === 'true'
  const authorization = raw.authorization === true || raw.authorization === 'true'
  const rawThemeOptions = raw.theme_options
  const themeOptions =
    rawThemeOptions && typeof rawThemeOptions === 'object' && !Array.isArray(rawThemeOptions)
      ? { ...rawThemeOptions }
      : {}

  return {
    version: String(raw.version || ''),
    last_workers_version: raw.last_workers_version || null,
    last_agent_version: raw.last_agent_version || null,
    is_public: isPublic,
    authorization,
    turnstile_enabled: turnstileEnabled,
    turnstile_login_enabled: raw.turnstile_login_enabled === true || raw.turnstile_login_enabled === 'true',
    turnstile_site_key: String(raw.turnstile_site_key || '').trim(),
    custom_ct_name: String(raw.custom_ct_name || '电信'),
    custom_cu_name: String(raw.custom_cu_name || '联通'),
    custom_cm_name: String(raw.custom_cm_name || '移动'),
    custom_bd_name: String(raw.custom_bd_name || 'BGP'),
    node_1_name: String(raw.node_1_name || 'Node 1'),
    node_2_name: String(raw.node_2_name || 'Node 2'),
    node_3_name: String(raw.node_3_name || 'Node 3'),
    node_4_name: String(raw.node_4_name || 'Node 4'),
    site_title: String(raw.site_title || ''),
    preferred_theme: String(raw.preferred_theme || 'auto'),
    default_language: String(raw.default_language || 'auto'),
    theme_options: themeOptions,
    verified: raw.verified === true,
    turnstile_verified: raw.turnstile_verified || null,
    frontend_ws_timeout_minutes: Math.max(0, Number(raw.frontend_ws_timeout_minutes) || 0),
    long_history_points: Number(raw.long_history_points) || 120,
    latency_window: {
      points: Number(raw.latency_window?.points) || 20,
      hours: Number(raw.latency_window?.hours) || 2
    },
    primaryBaseUrl: baseUrl,
    perBaseConfigs
  }
}

async function fetchConfigForBase(baseUrl) {
  const hasCachedVerified = Boolean(getTurnstileVerified(baseUrl))
  try {
    return await httpRequest('/api/config', {
      baseUrl,
      includeAuth: true,
      includeTurnstile: hasCachedVerified,
      autoRedirect401: false,
      emit403Event: false
    })
  } catch (err) {
    // If cached X-Turnstile-Verified expired (403), clear it and read public /api/config metadata cleanly
    if (err && err.status === 403 && hasCachedVerified) {
      clearTurnstileCredentials(baseUrl)
      return await httpRequest('/api/config', {
        baseUrl,
        includeAuth: true,
        includeTurnstile: false,
        autoRedirect401: false,
        emit403Event: false
      })
    }
    throw err
  }
}

/**
 * 1. GET /api/config — Strictly cached in memory for the entire page lifecycle.
 */
export async function fetchSiteConfigOnce() {
  if (cachedConfigResult) return cachedConfigResult
  if (configInflightPromise) return configInflightPromise

  configInflightPromise = (async () => {
    const bases = getApiBases()
    const settled = await Promise.allSettled(bases.map((b) => fetchConfigForBase(b)))
    const fulfilled = settled
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value)

    if (fulfilled.length === 0) {
      const firstErr = settled.find((r) => r.status === 'rejected')?.reason
      configInflightPromise = null
      throw firstErr || new Error('Failed to load /api/config')
    }

    const perBaseConfigs = fulfilled.map((item) =>
      normalizeConfigPayload(item.data, item.baseUrl, [])
    )
    const primary = perBaseConfigs[0]
    const anyTurnstile = perBaseConfigs.some((c) => c.turnstile_enabled)
    const allVerified = perBaseConfigs
      .filter((c) => c.turnstile_enabled)
      .every((c) => c.verified)

    setGlobalTurnstileEnabled(anyTurnstile)

    const merged = {
      ...primary,
      turnstile_enabled: anyTurnstile,
      turnstile_site_key:
        perBaseConfigs.find((c) => c.turnstile_enabled && c.turnstile_site_key)?.turnstile_site_key ||
        primary.turnstile_site_key,
      verified: anyTurnstile ? allVerified : true,
      perBaseConfigs
    }

    cachedConfigResult = merged
    return merged
  })()

  return configInflightPromise
}

/**
 * Exchanges a one-time Turnstile widget token via /api/config for an encrypted 1-hour turnstile_verified credential.
 */
export async function exchangeTurnstileToken(token, targetBaseUrl = '') {
  const baseUrl = targetBaseUrl || getApiBases()[0] || ''
  const { data } = await httpRequest('/api/config', {
    baseUrl,
    includeAuth: true,
    includeTurnstile: true,
    turnstileToken: token,
    autoRedirect401: false,
    emit403Event: false
  })
  const verified = data?.verified === true
  if (verified && data?.turnstile_verified) {
    saveTurnstileVerified(data.turnstile_verified, baseUrl)
  }
  if (cachedConfigResult && verified) {
    cachedConfigResult = {
      ...cachedConfigResult,
      verified: true,
      turnstile_verified: data?.turnstile_verified || cachedConfigResult.turnstile_verified
    }
  }
  return verified
}

/**
 * 2. GET /api/servers — Called ONCE on Dashboard initial load (and on visibility recovery).
 */
export async function fetchServersList() {
  const bases = getApiBases()
  const settled = await Promise.allSettled(
    bases.map((baseUrl) =>
      httpRequest('/api/servers', {
        baseUrl,
        includeAuth: true,
        includeTurnstile: true,
        autoRedirect401: bases.length === 1
      })
    )
  )

  const fulfilled = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value)
  if (fulfilled.length === 0) {
    const firstErr = settled.find((r) => r.status === 'rejected')?.reason
    throw firstErr || new Error('Failed to load /api/servers')
  }

  const allServers = []
  const idsByBase = new Map()
  const mergedRegionStats = {}
  const mergedStats = {
    total: 0,
    online: 0,
    offline: 0,
    globalSpeedIn: 0,
    globalSpeedOut: 0,
    globalNetTx: 0,
    globalNetRx: 0
  }
  let mergedSysConfig = {
    show_price: true,
    show_expire: true,
    show_tf: true,
    show_three_net_details: false
  }
  const latestReportUpdates = []

  for (const { data, baseUrl } of fulfilled) {
    const list = Array.isArray(data?.servers) ? data.servers : []
    const baseIds = []

    for (const srv of list) {
      if (!srv || !srv.id) continue
      rememberServerBase(srv.id, baseUrl)
      baseIds.push(String(srv.id))
      allServers.push({ ...srv, __baseUrl: baseUrl })
    }
    idsByBase.set(baseUrl, baseIds)

    if (data?.stats && typeof data.stats === 'object') {
      mergedStats.total += Number(data.stats.total) || 0
      mergedStats.online += Number(data.stats.online) || 0
      mergedStats.offline += Number(data.stats.offline) || 0
      mergedStats.globalSpeedIn += Number(data.stats.globalSpeedIn) || 0
      mergedStats.globalSpeedOut += Number(data.stats.globalSpeedOut) || 0
      mergedStats.globalNetTx += Number(data.stats.globalNetTx) || 0
      mergedStats.globalNetRx += Number(data.stats.globalNetRx) || 0
    }

    if (data?.regionStats && typeof data.regionStats === 'object') {
      for (const [region, count] of Object.entries(data.regionStats)) {
        mergedRegionStats[region] = (mergedRegionStats[region] || 0) + (Number(count) || 0)
      }
    }

    if (data?.sysConfig && typeof data.sysConfig === 'object') {
      mergedSysConfig = {
        ...mergedSysConfig,
        ...data.sysConfig,
        show_three_net_details:
          mergedSysConfig.show_three_net_details || data.sysConfig.show_three_net_details === true
      }
    }

    if (Array.isArray(data?.latestReportUpdates)) {
      latestReportUpdates.push(...data.latestReportUpdates)
    }
  }

  return {
    servers: allServers,
    stats: mergedStats,
    regionStats: mergedRegionStats,
    sysConfig: mergedSysConfig,
    idsByBase,
    latestReportUpdates
  }
}

/**
 * 3. GET /api/server?id=<id> — Single server current metrics for standalone detail page.
 */
export async function fetchServerDetail(serverId, { signal } = {}) {
  const id = String(serverId || '').trim()
  if (!id) throw new Error('Missing server ID')

  const path = `/api/server?id=${encodeURIComponent(id)}`
  const knownBase = serverBaseRegistry.get(id)
  if (knownBase) {
    const { data, baseUrl } = await httpRequest(path, {
      baseUrl: knownBase,
      signal
    })
    rememberServerBase(id, baseUrl)
    return { ...data, __baseUrl: baseUrl }
  }

  const bases = getApiBases()
  if (bases.length === 1) {
    const { data, baseUrl } = await httpRequest(path, {
      baseUrl: bases[0],
      signal
    })
    rememberServerBase(id, baseUrl)
    return { ...data, __baseUrl: baseUrl }
  }

  const settled = await Promise.allSettled(
    bases.map((baseUrl) =>
      httpRequest(path, { baseUrl, autoRedirect401: false, signal })
    )
  )
  const hit = settled.find((r) => r.status === 'fulfilled' && r.value?.data?.id)
  if (!hit) {
    const firstErr = settled.find((r) => r.status === 'rejected')?.reason
    throw firstErr || new Error('Server not found')
  }
  rememberServerBase(id, hit.value.baseUrl)
  return { ...hit.value.data, __baseUrl: hit.value.baseUrl }
}

/**
 * 4. GET /api/history/all?id=<id>&hours=<hours> — Unified history metrics (CPU/RAM/Net/DiskIO/GPU/Ping/Loss).
 */
export async function fetchServerHistory(serverId, hours = DEFAULT_HISTORY_HOURS, { signal, autoRedirect401 = true } = {}) {
  const id = String(serverId || '').trim()
  if (!id) throw new Error('Missing server ID')

  const numericHours = Number(hours)
  const safeHours = ALLOWED_HISTORY_HOURS.includes(numericHours) ? numericHours : DEFAULT_HISTORY_HOURS
  const baseUrl = getServerBase(id)
  const path = `/api/history/all?id=${encodeURIComponent(id)}&hours=${safeHours}`

  const { data } = await httpRequest(path, {
    baseUrl,
    autoRedirect401,
    timeoutMs: 25000,
    signal
  })
  return Array.isArray(data) ? data : []
}

/**
 * 5. POST /api/theme_options — Save runtime customization specific to this theme.
 */
export async function postThemeOptions(themeOptions) {
  if (!themeOptions || typeof themeOptions !== 'object' || Array.isArray(themeOptions)) {
    throw new Error('invalidThemeOptionsFormat')
  }
  const baseUrl = getApiBases()[0] || ''
  const { data } = await httpRequest('/api/theme_options', {
    method: 'POST',
    body: { theme_options: themeOptions },
    baseUrl,
    includeAuth: true,
    includeTurnstile: true,
    autoRedirect401: false
  })
  if (cachedConfigResult && data?.theme_options) {
    cachedConfigResult = {
      ...cachedConfigResult,
      theme_options: { ...data.theme_options }
    }
  }
  return data?.theme_options || themeOptions
}
