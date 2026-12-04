<template>
  <main class="detail-view">
    <!-- Top Navigation & Live Stream Indicator -->
    <div class="detail-nav">
      <button type="button" class="hud-btn" @click="router.push('/')">
        ← {{ t('backToFleet') }}
      </button>

      <div class="detail-ws-pill mono" :class="`ws-${detailWsState}`">
        <span class="ws-dot"></span>
        <span>NODE CHANNEL (subscribe={{ id }}) · {{ detailWsLabel }}</span>
        <button
          v-if="detailWsPaused"
          type="button"
          class="mini-resume"
          @click="manualReconnectDetailWs"
        >
          {{ t('reconnectBtn') }}
        </button>
      </div>
    </div>

    <!-- Error / Loading States -->
    <div v-if="detailError" class="hud-panel detail-state error">
      <div class="mono err-badge">NODE TELEMETRY ERROR</div>
      <p>{{ detailError }}</p>
      <button type="button" class="hud-btn hud-btn-primary" @click="loadInitialDetail">
        {{ t('retryLoad') }}
      </button>
    </div>

    <div v-else-if="loadingDetail && !serverData" class="hud-panel detail-state mono">
      <div class="radar-loader"></div>
      <div>{{ t('loadingDetail') }}</div>
    </div>

    <template v-else-if="serverData">
      <!-- Hero Node Identity & Core Realtime Gauges -->
      <section class="hud-panel hero-panel">
        <div class="hero-top">
          <div class="hero-identity">
            <img :src="flagUrl" :alt="serverData.region" class="hero-flag" @error="$event.target.style.display='none'" />
            <div>
              <div class="hero-title-row">
                <h1 class="hero-name">{{ serverData.name || serverData.id }}</h1>
                <span v-if="serverData.server_group" class="sector-pill mono">{{ serverData.server_group }}</span>
                <span v-for="tag in tags" :key="tag" class="tag-pill mono">#{{ tag }}</span>
              </div>
              <div class="hero-meta mono">
                <img :src="osIconUrl" :alt="osMeta.name" class="hero-os" @error="$event.target.style.display='none'" />
                <span>{{ serverData.os || osMeta.name }}</span>
                <span v-if="serverData.kernel_version">· Kernel {{ serverData.kernel_version }}</span>
                <span v-if="serverData.agent_version">· Agent v{{ serverData.agent_version }}</span>
              </div>
            </div>
          </div>

          <div class="status-pill" :class="online ? 'is-online' : 'is-offline'">
            <span class="status-dot"></span>
            <span>{{ online ? t('online') : t('offline') }}</span>
          </div>
        </div>

        <!-- 4 Core Live Telemetry Bars -->
        <div class="hero-bars-grid">
          <div class="hero-bar-card">
            <div class="hb-top">
              <span>{{ t('cpu') }} ({{ serverData.cpu_cores || '?' }}C)</span>
              <span class="tabular mono hb-pct">{{ cpuPct.toFixed(1) }}%</span>
            </div>
            <div class="plasma-track">
              <div class="plasma-fill" :class="toneClass(cpuPct)" :style="{ width: `${cpuPct}%` }"></div>
            </div>
            <div class="hb-sub mono">Load: {{ serverData.load_avg || '0.00 0.00 0.00' }}</div>
          </div>

          <div class="hero-bar-card">
            <div class="hb-top">
              <span>{{ t('ram') }}</span>
              <span class="tabular mono hb-pct">{{ ramPct.toFixed(1) }}%</span>
            </div>
            <div class="plasma-track">
              <div class="plasma-fill" :class="toneClass(ramPct)" :style="{ width: `${ramPct}%` }"></div>
            </div>
            <div class="hb-sub mono tabular">
              {{ formatMegabytes(serverData.ram_used) }} / {{ formatMegabytes(serverData.ram_total) }}
            </div>
          </div>

          <div class="hero-bar-card">
            <div class="hb-top">
              <span>{{ t('swap') }}</span>
              <span class="tabular mono hb-pct">{{ swapPct.toFixed(1) }}%</span>
            </div>
            <div class="plasma-track">
              <div class="plasma-fill" :class="toneClass(swapPct)" :style="{ width: `${swapPct}%` }"></div>
            </div>
            <div class="hb-sub mono tabular">
              {{ formatMegabytes(serverData.swap_used) }} / {{ formatMegabytes(serverData.swap_total) }}
            </div>
          </div>

          <div class="hero-bar-card">
            <div class="hb-top">
              <span>{{ t('disk') }}</span>
              <span class="tabular mono hb-pct">{{ diskPct.toFixed(1) }}%</span>
            </div>
            <div class="plasma-track">
              <div class="plasma-fill" :class="toneClass(diskPct)" :style="{ width: `${diskPct}%` }"></div>
            </div>
            <div class="hb-sub mono tabular">
              {{ formatMegabytes(serverData.disk_used) }} / {{ formatMegabytes(serverData.disk_total) }}
            </div>
          </div>
        </div>

        <!-- Hardware & Network Spec Matrix -->
        <div class="specs-matrix mono">
          <div class="spec-cell">
            <span class="sc-k">{{ t('cpuArch') }}</span>
            <span class="sc-v">{{ serverData.cpu_info || '-' }} · {{ serverData.arch || '-' }}</span>
          </div>
          <div class="spec-cell">
            <span class="sc-k">{{ t('uptimeBoot') }}</span>
            <span class="sc-v">{{ formatUptime(serverData.boot_time, lang) }}</span>
          </div>
          <div class="spec-cell">
            <span class="sc-k">{{ t('downlink') }} / {{ t('uplink') }}</span>
            <span class="sc-v tabular">
              <b class="ok">▼ {{ formatSpeed(serverData.net_in_speed) }}</b> ·
              <b class="accent">▲ {{ formatSpeed(serverData.net_out_speed) }}</b>
            </span>
          </div>
          <div class="spec-cell">
            <span class="sc-k">{{ t('totalRxTx') }}</span>
            <span class="sc-v tabular">▼ {{ formatBytes(serverData.net_rx) }} / ▲ {{ formatBytes(serverData.net_tx) }}</span>
          </div>
          <div class="spec-cell">
            <span class="sc-k">{{ t('connProc') }}</span>
            <span class="sc-v tabular">
              PROC {{ serverData.processes ?? '-' }} · TCP {{ serverData.tcp_conn ?? '-' }} · UDP {{ serverData.udp_conn ?? '-' }}
            </span>
          </div>
          <div class="spec-cell">
            <span class="sc-k">{{ t('ipStack') }}</span>
            <span class="sc-v">
              IPv4: <b :class="isFlagEnabled(serverData.ip_v4) ? 'ok' : 'muted'">{{ isFlagEnabled(serverData.ip_v4) ? 'ON' : 'OFF' }}</b> ·
              IPv6: <b :class="isFlagEnabled(serverData.ip_v6) ? 'ok' : 'muted'">{{ isFlagEnabled(serverData.ip_v6) ? 'ON' : 'OFF' }}</b>
            </span>
          </div>
          <div v-if="priceText || expireInfo" class="spec-cell">
            <span class="sc-k">{{ t('billingCycle') }}</span>
            <span class="sc-v">
              {{ priceText || '-' }}
              <template v-if="expireInfo"> · {{ expireInfo.date }} ({{ expireInfo.label }})</template>
            </span>
          </div>
          <div v-if="trafficQuota" class="spec-cell">
            <span class="sc-k">{{ t('monthlyTraffic') }}</span>
            <span class="sc-v tabular">
              {{ formatBytes(trafficQuota.usedBytes, 1) }} / {{ formatBytes(trafficQuota.limitBytes, 1) }}
              ({{ trafficQuota.percent.toFixed(1) }}%)
            </span>
          </div>
        </div>
      </section>

      <!-- Live Disk IO Telemetry Panel (Hidden automatically when disk object is absent/all-zero) -->
      <section v-if="showLiveDiskIo" class="hud-panel sub-section">
        <h2 class="sec-heading mono">{{ t('diskIoTitle') }}</h2>
        <div class="io-cards mono tabular">
          <div class="io-card"><span>{{ t('readSpeed') }}</span><b>{{ formatSpeed(serverData.disk.read_bps) }}</b></div>
          <div class="io-card"><span>{{ t('writeSpeed') }}</span><b>{{ formatSpeed(serverData.disk.write_bps) }}</b></div>
          <div class="io-card"><span>{{ t('readIops') }}</span><b>{{ serverData.disk.read_iops ?? 0 }}</b></div>
          <div class="io-card"><span>{{ t('writeIops') }}</span><b>{{ serverData.disk.write_iops ?? 0 }}</b></div>
          <div class="io-card"><span>{{ t('awaitTime') }}</span><b>{{ Number(serverData.disk.await_ms || 0).toFixed(2) }} ms</b></div>
          <div class="io-card"><span>{{ t('ioUtil') }}</span><b>{{ Number(serverData.disk.util || 0).toFixed(1) }}%</b></div>
        </div>
      </section>

      <!-- Live GPU Array Panel -->
      <section v-if="liveGpus.length > 0" class="hud-panel sub-section">
        <h2 class="sec-heading mono">{{ t('gpuArrayTitle') }}</h2>
        <div class="gpu-grid mono">
          <div v-for="gpu in liveGpus" :key="gpu.id" class="gpu-box">
            <div class="gpu-top">
              <span>GPU #{{ gpu.id }} · {{ gpu.name }}</span>
              <span class="tabular">{{ gpu.info !== null ? `${gpu.info.toFixed(1)}%` : 'N/A' }}</span>
            </div>
            <div v-if="gpu.info !== null" class="plasma-track">
              <div class="plasma-fill" :class="toneClass(gpu.info)" :style="{ width: `${clampPercent(gpu.info)}%` }"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- All 8 Probe Nodes Live Tri-State Matrix -->
      <section v-if="liveProbes.length > 0" class="hud-panel sub-section">
        <h2 class="sec-heading mono">{{ t('probeMatrixTitle') }}</h2>
        <div class="probe-cards-grid mono">
          <div v-for="p in liveProbes" :key="p.key" class="probe-tile">
            <div class="pt-head">
              <span class="pt-dot" :style="{ background: p.color }"></span>
              <span class="pt-name">{{ p.name }}</span>
            </div>
            <div class="pt-body tabular">
              <div>
                <span class="pt-lbl">RTT: </span>
                <b v-if="p.ping.state === 'timeout'" class="crit">{{ t('timeout') }}</b>
                <b v-else-if="p.ping.state === 'ok'">{{ Math.round(p.ping.value) }} ms</b>
                <b v-else>-</b>
              </div>
              <div>
                <span class="pt-lbl">LOSS: </span>
                <b v-if="p.loss.state === 'timeout'" class="crit">{{ t('timeout') }}</b>
                <b v-else-if="p.loss.state === 'ok'">{{ p.loss.value.toFixed(1) }}%</b>
                <b v-else>-</b>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Unified Historical Curves Section (Single /api/history/all?id=&hours= query) -->
      <section class="history-section">
        <div class="hud-panel history-bar">
          <div class="hb-title mono">{{ t('historySectionTitle') }}</div>
          <!-- Strictly allowed hours: 0.167 (default 10m) / 0.5 / 1 / 6 / 12 / 24 / 48 / 96 / 168 -->
          <div class="range-pills mono">
            <button
              v-for="opt in rangeOptions"
              :key="opt.hours"
              type="button"
              class="range-btn"
              :class="{ active: selectedHours === opt.hours }"
              @click="selectRange(opt.hours)"
            >
              <span>{{ opt.label }}</span>
              <span v-if="opt.hours > 24 && !siteConfig.authorization" class="lock-icon">🔒</span>
            </button>
          </div>
        </div>

        <div v-if="loginPromptForLongRange" class="hud-panel range-notice mono">
          <span>{{ t('loginRequiredRange') }}</span>
          <a :href="adminHref" class="hud-btn hud-btn-primary">{{ t('goLogin') }}</a>
        </div>

        <div v-else-if="historyDbUpgradeError" class="hud-panel range-notice mono crit">
          {{ t('dbUpgradeHint') }}
        </div>

        <div v-else-if="historyError" class="hud-panel range-notice mono crit">
          <span>{{ historyError }}</span>
          <button type="button" class="hud-btn" @click="loadHistoryForHours(selectedHours)">
            {{ t('retryLoad') }}
          </button>
        </div>

        <div v-else-if="loadingHistory" class="hud-panel detail-state mono">
          <div class="radar-loader"></div>
        </div>

        <div v-else-if="historyTimestamps.length === 0" class="hud-panel detail-state mono">
          {{ t('noHistoryData') }}
        </div>

        <div v-else class="charts-grid">
          <HoloHistoryChart
            :title="t('chartCpuLoad')"
            :timestamps="historyTimestamps"
            :series="cpuSeries"
            unit="%"
            :fixed-max="100"
          />

          <HoloHistoryChart
            :title="t('chartMemory')"
            :timestamps="historyTimestamps"
            :series="memorySeries"
            unit="%"
            :fixed-max="100"
          />

          <HoloHistoryChart
            :title="t('chartNetwork')"
            :timestamps="historyTimestamps"
            :series="networkSeries"
            unit="B/s"
          />

          <!-- Disk IO History Chart rendered ONLY when history rows contain valid disk IO object -->
          <HoloHistoryChart
            v-if="hasHistoryDiskIo"
            :title="t('chartDiskIo')"
            :timestamps="historyTimestamps"
            :series="diskIoSeries"
            unit="B/s"
          />

          <!-- GPU History Chart rendered ONLY when history rows contain gpu_info -->
          <HoloHistoryChart
            v-if="gpuSeries.length > 0"
            :title="t('chartGpu')"
            :timestamps="historyTimestamps"
            :series="gpuSeries"
            unit="%"
            :fixed-max="100"
          />

          <!-- Ping & Loss Curves strictly reusing the exact same /api/history/all response -->
          <HoloHistoryChart
            :title="t('chartPing')"
            :timestamps="historyTimestamps"
            :series="pingHistorySeries"
            unit="ms"
          />

          <HoloHistoryChart
            :title="t('chartLoss')"
            :timestamps="historyTimestamps"
            :series="lossHistorySeries"
            unit="%"
            :fixed-max="100"
          />
        </div>
      </section>
    </template>

    <!-- WebSocket Timeout Prompt -->
    <WsTimeoutModal
      :visible="wsTimeoutPrompt"
      :minutes="siteConfig.frontend_ws_timeout_minutes"
      @continue="confirmContinueDetailWs"
      @stay-static="declineDetailWs"
    />
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import HoloHistoryChart from '../components/HoloHistoryChart.vue'
import WsTimeoutModal from '../components/WsTimeoutModal.vue'
import { useI18n } from '../composables/useI18n.js'
import { useSiteConfig } from '../composables/useSiteConfig.js'
import {
  ALLOWED_HISTORY_HOURS,
  DEFAULT_HISTORY_HOURS,
  fetchServerDetail,
  fetchServerHistory,
  getServerBase
} from '../utils/api.js'
import { buildWsUrl, getAdminEntryUrl } from '../utils/config.js'
import {
  clampPercent,
  formatBytes,
  formatMegabytes,
  formatServerPrice,
  formatSpeed,
  formatUptime,
  getProbeDefinitions,
  hasValidDiskIo,
  isFlagEnabled,
  isServerOnline,
  mergeIncrementalSample,
  normalizeTimestamp,
  parseGpuList,
  parseProbeTriState,
  parseTags,
  resolveExpireInfo,
  resolveTrafficQuota
} from '../utils/format.js'
import { getFlagIconUrl, getOsIconUrl, resolveOsMeta } from '../utils/osIcon.js'

const props = defineProps({
  id: { type: String, required: true }
})

const router = useRouter()
const { lang, t } = useI18n()
const { siteConfig } = useSiteConfig()

const serverData = ref(null)
const loadingDetail = ref(false)
const detailError = ref('')

const selectedHours = ref(DEFAULT_HISTORY_HOURS) // Strictly 0.167 (10m) default
const historyRows = ref([])
const loadingHistory = ref(false)
const historyError = ref('')
const historyDbUpgradeError = ref(false)
const loginPromptForLongRange = ref(false)

// Dedicated single-server WebSocket state (subscribe=<id>)
const detailWsState = ref('idle')
const detailWsPaused = ref(false)
const wsTimeoutPrompt = ref(false)

let wsInstance = null
let reconnectTimer = null
let reconnectAttempt = 0
let wsTimeoutTimer = null
let componentActive = false

const rangeLabels = {
  0.167: '10M',
  0.5: '30M',
  1: '1H',
  6: '6H',
  12: '12H',
  24: '24H',
  48: '48H',
  96: '96H',
  168: '7D'
}

const rangeOptions = ALLOWED_HISTORY_HOURS.map((h) => ({
  hours: h,
  label: rangeLabels[h] || `${h}H`
}))

const adminHref = computed(() => getAdminEntryUrl(siteConfig.primaryBaseUrl))

const detailWsLabel = computed(() => {
  if (detailWsState.value === 'live') return t('liveStream')
  if (detailWsState.value === 'reconnecting') return `${t('reconnecting')} #${reconnectAttempt}`
  if (detailWsState.value === 'paused') return t('streamPaused')
  if (detailWsState.value === 'connecting') return t('connecting')
  return t('disconnected')
})

function applyServerPayload(raw) {
  let merged = { ...(raw || {}) }
  if (Array.isArray(raw?.latestReportUpdates)) {
    for (const upd of raw.latestReportUpdates) {
      if (String(upd?.serverId || '') !== String(props.id)) continue
      for (const sample of upd.samples || []) {
        merged = mergeIncrementalSample(merged, sample)
      }
    }
  }
  serverData.value = merged
}

async function loadInitialDetail() {
  loadingDetail.value = true
  detailError.value = ''
  try {
    const [detail] = await Promise.all([
      fetchServerDetail(props.id),
      loadHistoryForHours(selectedHours.value)
    ])
    applyServerPayload(detail)
    if (!detailWsPaused.value) {
      openSingleServerWs()
    }
  } catch (err) {
    detailError.value = err?.message || 'Failed to load /api/server'
  } finally {
    loadingDetail.value = false
  }
}

async function loadHistoryForHours(hours) {
  loginPromptForLongRange.value = false
  historyDbUpgradeError.value = false
  historyError.value = ''

  if (hours > 24 && !siteConfig.authorization) {
    loginPromptForLongRange.value = true
    return
  }

  loadingHistory.value = true
  try {
    const rows = await fetchServerHistory(props.id, hours, {
      autoRedirect401: hours <= 24
    })
    historyRows.value = [...rows].sort(
      (a, b) => normalizeTimestamp(a?.timestamp) - normalizeTimestamp(b?.timestamp)
    )
  } catch (err) {
    if (err?.status === 401 && hours > 24) {
      loginPromptForLongRange.value = true
    } else if (err?.status === 409 || err?.code === 'databaseUpgradeRequired') {
      historyDbUpgradeError.value = true
    } else {
      historyError.value = err?.message || 'Failed to load /api/history/all'
    }
  } finally {
    loadingHistory.value = false
  }
}

function selectRange(hours) {
  if (!ALLOWED_HISTORY_HOURS.includes(hours)) return
  if (selectedHours.value === hours && !loginPromptForLongRange.value && !historyError.value) return
  selectedHours.value = hours
  // Strictly query /api/history/all ONLY when user switches time range
  loadHistoryForHours(hours)
}

function closeSingleServerWs(nextState = 'idle') {
  if (wsTimeoutTimer) {
    clearTimeout(wsTimeoutTimer)
    wsTimeoutTimer = null
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  if (wsInstance) {
    try {
      wsInstance.onopen = null
      wsInstance.onmessage = null
      wsInstance.onerror = null
      wsInstance.onclose = null
      wsInstance.close(1000, 'detail_cleanup')
    } catch {
      // ignore
    }
    wsInstance = null
  }
  detailWsState.value = nextState
}

function startDetailWsTimeout() {
  if (wsTimeoutTimer) clearTimeout(wsTimeoutTimer)
  const mins = Math.max(0, Number(siteConfig.frontend_ws_timeout_minutes) || 0)
  if (mins > 0) {
    wsTimeoutTimer = setTimeout(() => {
      detailWsPaused.value = true
      wsTimeoutPrompt.value = true
      closeSingleServerWs('paused')
    }, mins * 60 * 1000)
  }
}

function openSingleServerWs() {
  if (!componentActive || detailWsPaused.value) return
  if (typeof document !== 'undefined' && document.hidden) return

  closeSingleServerWs(reconnectAttempt > 0 ? 'reconnecting' : 'connecting')
  const baseUrl = getServerBase(props.id)
  // Strict rule: standalone detail page MUST use subscribe=<id>, NEVER subscribe=all
  const url = buildWsUrl(baseUrl, props.id)

  try {
    wsInstance = new WebSocket(url)
  } catch {
    scheduleDetailReconnect()
    return
  }

  startDetailWsTimeout()

  wsInstance.onopen = () => {
    reconnectAttempt = 0
    detailWsState.value = 'live'
  }

  wsInstance.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'batchUpdate' && Array.isArray(msg.updates)) {
        let current = serverData.value || { id: props.id }
        let changed = false
        for (const u of msg.updates) {
          if (u.serverId && String(u.serverId) !== String(props.id)) continue
          for (const sample of u.samples || []) {
            current = mergeIncrementalSample(current, sample)
            changed = true
          }
        }
        if (changed) {
          serverData.value = current
        }
      } else if (msg.type === 'ping') {
        wsInstance?.send(JSON.stringify({ type: 'pong', ts: Date.now() }))
      }
    } catch {
      // ignore malformed messages
    }
  }

  wsInstance.onclose = () => {
    wsInstance = null
    if (!componentActive || detailWsPaused.value || (typeof document !== 'undefined' && document.hidden)) {
      return
    }
    scheduleDetailReconnect()
  }
}

function scheduleDetailReconnect() {
  if (!componentActive || detailWsPaused.value) return
  if (reconnectAttempt >= 10) {
    detailWsState.value = 'disconnected'
    return
  }
  reconnectAttempt += 1
  detailWsState.value = 'reconnecting'
  const delay = Math.min(30000, 1000 * 2 ** (reconnectAttempt - 1))
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    openSingleServerWs()
  }, delay)
}

function confirmContinueDetailWs() {
  wsTimeoutPrompt.value = false
  detailWsPaused.value = false
  reconnectAttempt = 0
  openSingleServerWs()
}

function declineDetailWs() {
  wsTimeoutPrompt.value = false
  detailWsPaused.value = true
  closeSingleServerWs('paused')
}

function manualReconnectDetailWs() {
  wsTimeoutPrompt.value = false
  detailWsPaused.value = false
  reconnectAttempt = 0
  openSingleServerWs()
}

async function onVisibilityChange() {
  if (!componentActive) return
  if (document.hidden) {
    // Rule: close WS when hidden, retain last static data
    closeSingleServerWs('paused')
  } else if (!detailWsPaused.value) {
    // Rule: fetch current page REST once when visible again, then reconnect WS
    try {
      const detail = await fetchServerDetail(props.id)
      applyServerPayload(detail)
    } catch {
      // keep existing snapshot if transient network error
    }
    reconnectAttempt = 0
    openSingleServerWs()
  }
}

onMounted(() => {
  componentActive = true
  document.addEventListener('visibilitychange', onVisibilityChange)
  loadInitialDetail()
})

watch(() => props.id, () => {
  closeSingleServerWs('idle')
  serverData.value = null
  historyRows.value = []
  selectedHours.value = DEFAULT_HISTORY_HOURS
  detailWsPaused.value = false
  reconnectAttempt = 0
  loadInitialDetail()
})

onBeforeUnmount(() => {
  componentActive = false
  document.removeEventListener('visibilitychange', onVisibilityChange)
  closeSingleServerWs('idle')
})

// Computed Live Metrics
const online = computed(() => isServerOnline(serverData.value))
const flagUrl = computed(() => getFlagIconUrl(serverData.value?.region, serverData.value?.__baseUrl))
const osMeta = computed(() => resolveOsMeta(serverData.value?.os))
const osIconUrl = computed(() => getOsIconUrl(serverData.value?.os, serverData.value?.__baseUrl))
const tags = computed(() => parseTags(serverData.value?.tags))

const cpuPct = computed(() => clampPercent(serverData.value?.cpu))
const ramPct = computed(() => {
  const tot = Number(serverData.value?.ram_total) || 0
  return tot > 0 ? clampPercent(((Number(serverData.value?.ram_used) || 0) / tot) * 100) : 0
})
const swapPct = computed(() => {
  const tot = Number(serverData.value?.swap_total) || 0
  return tot > 0 ? clampPercent(((Number(serverData.value?.swap_used) || 0) / tot) * 100) : 0
})
const diskPct = computed(() => {
  const tot = Number(serverData.value?.disk_total) || 0
  return tot > 0 ? clampPercent(((Number(serverData.value?.disk_used) || 0) / tot) * 100) : 0
})

const showLiveDiskIo = computed(() => hasValidDiskIo(serverData.value?.disk))
const liveGpus = computed(() => parseGpuList(serverData.value?.gpu_info))
const priceText = computed(() => formatServerPrice(serverData.value, lang.value))
const expireInfo = computed(() => resolveExpireInfo(serverData.value, lang.value))
const trafficQuota = computed(() => resolveTrafficQuota(serverData.value))

const liveProbes = computed(() => {
  const s = serverData.value
  if (!s) return []
  return getProbeDefinitions(siteConfig)
    .map((def) => {
      const hasPing = Object.prototype.hasOwnProperty.call(s, def.pingField)
      const hasLoss = Object.prototype.hasOwnProperty.call(s, def.lossField)
      const ping = parseProbeTriState(s[def.pingField], hasPing)
      const loss = parseProbeTriState(s[def.lossField], hasLoss)
      return {
        ...def,
        ping,
        loss,
        visible: ping.state !== 'disabled' || loss.state !== 'disabled'
      }
    })
    .filter((p) => p.visible)
})

function toneClass(pct) {
  if (pct >= 88) return 'tone-crit'
  if (pct >= 70) return 'tone-warn'
  return 'tone-ok'
}

// Computed Unified Historical Chart Series
const historyTimestamps = computed(() =>
  historyRows.value.map((r) => normalizeTimestamp(r?.timestamp))
)

function buildNumericPoint(val) {
  const num = Number(val)
  return Number.isFinite(num)
    ? { state: 'ok', value: num }
    : { state: 'disabled', value: null }
}

const cpuSeries = computed(() => [
  {
    key: 'cpu',
    label: 'CPU %',
    color: '#00f0ff',
    points: historyRows.value.map((r) => buildNumericPoint(r?.cpu))
  }
])

const memorySeries = computed(() => {
  const ramTotalFallback = Number(serverData.value?.ram_total) || 0
  const swapTotalFallback = Number(serverData.value?.swap_total) || 0

  return [
    {
      key: 'ram',
      label: 'RAM %',
      color: '#a855f7',
      points: historyRows.value.map((r) => {
        const tot = Number(r?.ram_total) || ramTotalFallback
        const used = Number(r?.ram_used)
        if (tot > 0 && Number.isFinite(used)) {
          return { state: 'ok', value: clampPercent((used / tot) * 100) }
        }
        return { state: 'disabled', value: null }
      })
    },
    {
      key: 'swap',
      label: 'SWAP %',
      color: '#ffb020',
      points: historyRows.value.map((r) => {
        const tot = Number(r?.swap_total) || swapTotalFallback
        const used = Number(r?.swap_used)
        if (tot > 0 && Number.isFinite(used)) {
          return { state: 'ok', value: clampPercent((used / tot) * 100) }
        }
        return { state: 'disabled', value: null }
      })
    }
  ]
})

const networkSeries = computed(() => [
  {
    key: 'net_in',
    label: `▼ ${t('downlink')}`,
    color: '#10f5a0',
    points: historyRows.value.map((r) => buildNumericPoint(r?.net_in_speed))
  },
  {
    key: 'net_out',
    label: `▲ ${t('uplink')}`,
    color: '#00f0ff',
    points: historyRows.value.map((r) => buildNumericPoint(r?.net_out_speed))
  }
])

const hasHistoryDiskIo = computed(() =>
  historyRows.value.some((r) => hasValidDiskIo(r?.disk))
)

const diskIoSeries = computed(() => [
  {
    key: 'disk_r',
    label: t('readSpeed'),
    color: '#38bdf8',
    points: historyRows.value.map((r) =>
      r?.disk && typeof r.disk === 'object' ? buildNumericPoint(r.disk.read_bps) : { state: 'disabled', value: null }
    )
  },
  {
    key: 'disk_w',
    label: t('writeSpeed'),
    color: '#f472b6',
    points: historyRows.value.map((r) =>
      r?.disk && typeof r.disk === 'object' ? buildNumericPoint(r.disk.write_bps) : { state: 'disabled', value: null }
    )
  }
])

const gpuSeries = computed(() => {
  const gpuMetaMap = new Map()
  const parsedPerRow = historyRows.value.map((r) => {
    const list = parseGpuList(r?.gpu_info)
    for (const g of list) {
      if (!gpuMetaMap.has(g.id)) gpuMetaMap.set(g.id, g.name)
    }
    return list
  })
  if (gpuMetaMap.size === 0) return []
  const palette = ['#10f5a0', '#00f0ff', '#a855f7', '#ffb020']
  let idx = 0
  const out = []
  for (const [id, name] of gpuMetaMap.entries()) {
    const color = palette[idx % palette.length]
    idx++
    out.push({
      key: `gpu_${id}`,
      label: `#${id} ${name}`,
      color,
      points: parsedPerRow.map((list) => {
        const hit = list.find((g) => g.id === id)
        return hit && hit.info !== null ? { state: 'ok', value: hit.info } : { state: 'disabled', value: null }
      })
    })
  }
  return out
})

const pingHistorySeries = computed(() => {
  const defs = getProbeDefinitions(siteConfig)
  return defs.map((def) => ({
    key: def.pingField,
    label: def.name,
    color: def.color,
    points: historyRows.value.map((r) =>
      parseProbeTriState(r?.[def.pingField], Object.prototype.hasOwnProperty.call(r || {}, def.pingField))
    )
  }))
})

const lossHistorySeries = computed(() => {
  const defs = getProbeDefinitions(siteConfig)
  return defs.map((def) => ({
    key: def.lossField,
    label: def.name,
    color: def.color,
    points: historyRows.value.map((r) =>
      parseProbeTriState(r?.[def.lossField], Object.prototype.hasOwnProperty.call(r || {}, def.lossField))
    )
  }))
})
</script>

<style scoped>
.detail-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.detail-ws-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-surface-rgb), 0.72);
  font-size: 11.5px;
}

.ws-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-muted);
}

.detail-ws-pill.ws-live {
  color: var(--ok);
  border-color: color-mix(in srgb, var(--ok) 40%, transparent);
}
.detail-ws-pill.ws-live .ws-dot {
  background: var(--ok);
  box-shadow: 0 0 8px var(--ok);
}

.mini-resume {
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid var(--accent);
  background: transparent;
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: 10.5px;
  cursor: pointer;
}

.detail-state {
  padding: 44px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--text-secondary);
}

.err-badge,
.crit {
  color: var(--crit);
}

.ok { color: var(--ok); }
.accent { color: var(--accent); }
.muted { color: var(--text-muted); }

.radar-loader {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 2px solid var(--border-subtle);
  border-top-color: var(--accent);
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.hero-panel {
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.hero-identity {
  display: flex;
  align-items: center;
  gap: 14px;
}

.hero-flag {
  width: 36px;
  height: 26px;
  border-radius: 4px;
  object-fit: cover;
  border: 1px solid var(--border-subtle);
}

.hero-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.hero-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 21px;
}

.sector-pill,
.tag-pill {
  padding: 2px 8px;
  border-radius: 5px;
  font-size: 11px;
  border: 1px solid var(--border-subtle);
}

.sector-pill {
  color: var(--accent);
  border-color: var(--border-hud);
}

.hero-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.hero-os {
  width: 15px;
  height: 15px;
  object-fit: contain;
}

.hero-bars-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.hero-bar-card {
  padding: 12px 14px;
  border-radius: 10px;
  background: rgba(var(--bg-elevated-rgb), 0.56);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.hb-top {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
}

.hb-pct {
  color: var(--accent);
}

.hb-sub {
  font-size: 11px;
  color: var(--text-secondary);
}

.specs-matrix {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
}

.spec-cell {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.45);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sc-k {
  font-size: 10px;
  color: var(--text-muted);
  letter-spacing: 0.06em;
}

.sc-v {
  font-size: 12.5px;
  color: var(--text-primary);
}

.sub-section {
  padding: 16px 20px;
}

.sec-heading {
  margin: 0 0 12px;
  font-size: 12.5px;
  letter-spacing: 0.1em;
  color: var(--accent);
}

.io-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 10px;
}

.io-card {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.55);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}

.io-card span {
  font-size: 10.5px;
  color: var(--text-secondary);
}

.gpu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
}

.gpu-box {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.55);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.gpu-top {
  display: flex;
  justify-content: space-between;
}

.probe-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 10px;
}

.probe-tile {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.55);
  border: 1px solid var(--border-subtle);
}

.pt-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.pt-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.pt-body {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}

.pt-lbl {
  color: var(--text-muted);
}

.history-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.history-bar {
  padding: 13px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.hb-title {
  font-size: 12.5px;
  letter-spacing: 0.08em;
  color: var(--accent);
}

.range-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.range-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-elevated-rgb), 0.65);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 11.5px;
  cursor: pointer;
}

.range-btn.active,
.range-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.lock-icon {
  font-size: 10px;
}

.range-notice {
  padding: 18px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 13px;
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

@media (max-width: 1080px) {
  .hero-bars-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .charts-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .hero-bars-grid {
    grid-template-columns: 1fr;
  }
}
</style>
