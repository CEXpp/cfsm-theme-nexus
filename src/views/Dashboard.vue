<template>
  <main class="dashboard-view">
    <!-- Orbital Fleet Telemetry Summary Strip (Strictly backed by /api/servers stats) -->
    <section class="summary-grid">
      <div class="hud-panel stat-tile">
        <div class="st-label mono">{{ t('totalNodes') }}</div>
        <div class="st-value tabular">{{ fleetStats.total }}</div>
        <div class="st-bar accent"></div>
      </div>

      <div class="hud-panel stat-tile">
        <div class="st-label mono">{{ t('onlineNodes') }}</div>
        <div class="st-value tabular ok">{{ fleetStats.online }}</div>
        <div class="st-bar ok"></div>
      </div>

      <div class="hud-panel stat-tile">
        <div class="st-label mono">{{ t('offlineNodes') }}</div>
        <div class="st-value tabular" :class="{ crit: fleetStats.offline > 0 }">
          {{ fleetStats.offline }}
        </div>
        <div class="st-bar crit"></div>
      </div>

      <div class="hud-panel stat-tile">
        <div class="st-label mono">{{ t('downlinkRate') }} / {{ t('uplinkRate') }}</div>
        <div class="st-dual tabular mono">
          <span class="ok">▼ {{ formatSpeed(fleetStats.globalSpeedIn) }}</span>
          <span class="accent">▲ {{ formatSpeed(fleetStats.globalSpeedOut) }}</span>
        </div>
        <div class="st-sub mono tabular">
          {{ t('totalTraffic') }}: {{ formatBytes(fleetStats.globalNetRx) }} / {{ formatBytes(fleetStats.globalNetTx) }}
        </div>
      </div>
    </section>

    <!-- Tactical Filter & View Command Bar -->
    <section class="hud-panel command-bar">
      <div class="filter-rows">
        <!-- Sector / Group Tabs -->
        <div class="chip-scroll mono">
          <button
            type="button"
            class="filter-pill"
            :class="{ active: activeGroup === 'ALL' }"
            @click="activeGroup = 'ALL'"
          >
            {{ t('allGroups') }} ({{ servers.length }})
          </button>
          <button
            v-for="grp in groupOptions"
            :key="grp.name"
            type="button"
            class="filter-pill"
            :class="{ active: activeGroup === grp.name }"
            @click="activeGroup = grp.name"
          >
            {{ grp.name }} ({{ grp.count }})
          </button>
        </div>

        <!-- Region Flag Chips -->
        <div v-if="regionEntries.length > 0" class="chip-scroll mono">
          <button
            type="button"
            class="filter-pill"
            :class="{ active: activeRegion === 'ALL' }"
            @click="activeRegion = 'ALL'"
          >
            {{ t('allRegions') }}
          </button>
          <button
            v-for="reg in regionEntries"
            :key="reg.code"
            type="button"
            class="filter-pill"
            :class="{ active: activeRegion === reg.code }"
            @click="activeRegion = reg.code"
          >
            <img :src="reg.flagUrl" :alt="reg.code" class="pill-flag" @error="$event.target.style.display='none'" />
            <span>{{ reg.code }} ({{ reg.count }})</span>
          </button>
        </div>
      </div>

      <div class="toolbar-row">
        <div class="search-box">
          <input
            v-model.trim="searchQuery"
            type="search"
            class="hud-input"
            :placeholder="t('searchPlaceholder')"
          />
        </div>

        <div class="toolbar-controls">
          <select v-model="statusFilter" class="hud-select mono">
            <option value="all">{{ t('statusAll') }}</option>
            <option value="online">{{ t('statusOnline') }}</option>
            <option value="offline">{{ t('statusOffline') }}</option>
          </select>

          <select v-model="sortKey" class="hud-select mono">
            <option value="default">{{ t('sortDefault') }}</option>
            <option value="cpu">{{ t('sortCpu') }}</option>
            <option value="ram">{{ t('sortRam') }}</option>
            <option value="down">{{ t('sortDown') }}</option>
            <option value="up">{{ t('sortUp') }}</option>
          </select>

          <div class="view-switcher">
            <button
              type="button"
              class="hud-btn"
              :class="{ active: themeOptions.viewMode === 'holo-grid' }"
              @click="updateThemeOptionLocal({ viewMode: 'holo-grid' })"
            >
              {{ t('viewHolo') }}
            </button>
            <button
              type="button"
              class="hud-btn"
              :class="{ active: themeOptions.viewMode === 'orbital-ring' }"
              @click="updateThemeOptionLocal({ viewMode: 'orbital-ring' })"
            >
              {{ t('viewRing') }}
            </button>
            <button
              type="button"
              class="hud-btn"
              :class="{ active: themeOptions.viewMode === 'tactical-matrix' }"
              @click="updateThemeOptionLocal({ viewMode: 'tactical-matrix' })"
            >
              {{ t('viewMatrix') }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Error / Loading / Fleet Rendering (Explicit error surfacing, never silent redirect) -->
    <div v-if="serversError" class="hud-panel state-panel error-state">
      <div class="err-code mono">TELEMETRY FETCH ERROR</div>
      <p>{{ serversError }}</p>
      <button type="button" class="hud-btn hud-btn-primary" @click="handleRetry">
        {{ t('retryLoad') }}
      </button>
    </div>

    <div v-else-if="loadingServers && !initialLoaded" class="hud-panel state-panel mono">
      <div class="radar-loader"></div>
      <div>{{ t('loadingFleet') }}</div>
    </div>

    <div v-else-if="filteredServers.length === 0" class="hud-panel state-panel mono">
      {{ t('emptyFleet') }}
    </div>

    <template v-else>
      <ServerMatrixTable
        v-if="themeOptions.viewMode === 'tactical-matrix'"
        :servers="filteredServers"
        :site-config="siteConfig"
        :enable-quick-drawer="themeOptions.showQuickPreview"
        @open-detail="goToDetail"
        @quick-inspect="openQuickDrawer"
      />

      <div
        v-else-if="themeOptions.viewMode === 'orbital-ring'"
        class="fleet-grid"
        :class="{ 'is-compact': themeOptions.cardDensity === 'compact' }"
      >
        <ServerCardRing
          v-for="srv in filteredServers"
          :key="srv.id"
          :server="srv"
          :site-config="siteConfig"
          :sys-config="sysConfig"
          :show-sparkline="themeOptions.showCarrierSparkline"
          :enable-quick-drawer="themeOptions.showQuickPreview"
          @open-detail="goToDetail"
          @quick-inspect="openQuickDrawer"
        />
      </div>

      <div
        v-else
        class="fleet-grid"
        :class="{ 'is-compact': themeOptions.cardDensity === 'compact' }"
      >
        <ServerCardHolo
          v-for="srv in filteredServers"
          :key="srv.id"
          :server="srv"
          :site-config="siteConfig"
          :sys-config="sysConfig"
          :compact="themeOptions.cardDensity === 'compact'"
          :show-sparkline="themeOptions.showCarrierSparkline"
          :enable-quick-drawer="themeOptions.showQuickPreview"
          @open-detail="goToDetail"
          @quick-inspect="openQuickDrawer"
        />
      </div>
    </template>

    <!-- Zero-Query Quick Holo Drawer reusing existing subscribe=all stream -->
    <QuickHoloDrawer
      :server="quickInspectServer"
      :site-config="siteConfig"
      @close="quickInspectId = ''"
      @open-full="goToDetail"
    />

    <!-- WebSocket Timeout Prompt -->
    <WsTimeoutModal
      :visible="wsTimeoutModalOpen"
      :minutes="siteConfig.frontend_ws_timeout_minutes"
      @continue="confirmContinueWsAfterTimeout"
      @stay-static="declineWsAfterTimeout"
    />
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import QuickHoloDrawer from '../components/QuickHoloDrawer.vue'
import ServerCardHolo from '../components/ServerCardHolo.vue'
import ServerCardRing from '../components/ServerCardRing.vue'
import ServerMatrixTable from '../components/ServerMatrixTable.vue'
import WsTimeoutModal from '../components/WsTimeoutModal.vue'
import { useI18n } from '../composables/useI18n.js'
import { useSiteConfig } from '../composables/useSiteConfig.js'
import { useTelemetryStore } from '../composables/useTelemetryStore.js'
import { formatBytes, formatSpeed, isServerOnline } from '../utils/format.js'
import { getFlagIconUrl } from '../utils/osIcon.js'

const router = useRouter()
const { t } = useI18n()
const { siteConfig, themeOptions, updateThemeOptionLocal } = useSiteConfig()

const {
  servers,
  fleetStats,
  regionStats,
  sysConfig,
  initialLoaded,
  loadingServers,
  serversError,
  wsTimeoutModalOpen,
  activateDashboard,
  deactivateDashboard,
  retryInitialServers,
  confirmContinueWsAfterTimeout,
  declineWsAfterTimeout,
  getServerByIdFromMemory
} = useTelemetryStore()

const activeGroup = ref('ALL')
const activeRegion = ref('ALL')
const statusFilter = ref('all')
const sortKey = ref('default')
const searchQuery = ref('')
const quickInspectId = ref('')

onMounted(() => {
  activateDashboard(siteConfig.frontend_ws_timeout_minutes)
})

onBeforeUnmount(() => {
  deactivateDashboard()
})

function handleRetry() {
  retryInitialServers(siteConfig.frontend_ws_timeout_minutes)
}

const groupOptions = computed(() => {
  const counts = new Map()
  for (const s of servers.value) {
    const g = String(s.server_group || '').trim()
    if (!g) continue
    counts.set(g, (counts.get(g) || 0) + 1)
  }
  return Array.from(counts.entries()).map(([name, count]) => ({ name, count }))
})

const regionEntries = computed(() => {
  const entries = Object.entries(regionStats.value || {})
  return entries
    .filter(([code, count]) => code && count > 0)
    .map(([code, count]) => ({
      code: code.toUpperCase(),
      count,
      flagUrl: getFlagIconUrl(code, siteConfig.primaryBaseUrl)
    }))
})

const filteredServers = computed(() => {
  const q = searchQuery.value.toLowerCase()
  const now = Date.now()

  const list = servers.value.filter((s) => {
    if (activeGroup.value !== 'ALL' && String(s.server_group || '').trim() !== activeGroup.value) {
      return false
    }
    if (activeRegion.value !== 'ALL' && String(s.region || '').toUpperCase() !== activeRegion.value) {
      return false
    }
    if (statusFilter.value !== 'all') {
      const on = isServerOnline(s, now)
      if (statusFilter.value === 'online' && !on) return false
      if (statusFilter.value === 'offline' && on) return false
    }
    if (q) {
      const hay = `${s.name || ''} ${s.tags || ''} ${s.os || ''} ${s.arch || ''} ${s.cpu_info || ''} ${s.server_group || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return list.sort((a, b) => {
    if (sortKey.value === 'cpu') return (Number(b.cpu) || 0) - (Number(a.cpu) || 0)
    if (sortKey.value === 'ram') {
      const ra = (Number(a.ram_used) || 0) / Math.max(1, Number(a.ram_total) || 1)
      const rb = (Number(b.ram_used) || 0) / Math.max(1, Number(b.ram_total) || 1)
      return rb - ra
    }
    if (sortKey.value === 'down') return (Number(b.net_in_speed) || 0) - (Number(a.net_in_speed) || 0)
    if (sortKey.value === 'up') return (Number(b.net_out_speed) || 0) - (Number(a.net_out_speed) || 0)
    return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0)
  })
})

const quickInspectServer = computed(() => {
  if (!quickInspectId.value) return null
  return getServerByIdFromMemory(quickInspectId.value)
})

function openQuickDrawer(id) {
  quickInspectId.value = String(id)
}

function goToDetail(id) {
  quickInspectId.value = ''
  router.push(`/server/${encodeURIComponent(String(id))}`)
}
</script>

<style scoped>
.dashboard-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.stat-tile {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.st-label {
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--text-secondary);
}

.st-value {
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 700;
}

.st-value.ok,
.ok {
  color: var(--ok);
}

.st-value.crit {
  color: var(--crit);
}

.accent {
  color: var(--accent);
}

.st-dual {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 14.5px;
  font-weight: 700;
}

.st-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.st-bar {
  margin-top: auto;
  height: 3px;
  border-radius: 2px;
  background: var(--border-subtle);
}
.st-bar.accent { background: var(--accent); box-shadow: 0 0 8px var(--accent-glow); }
.st-bar.ok { background: var(--ok); box-shadow: 0 0 8px var(--ok-glow); }
.st-bar.crit { background: var(--crit); }

.command-bar {
  padding: 13px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chip-scroll {
  display: flex;
  align-items: center;
  gap: 7px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-elevated-rgb), 0.56);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.filter-pill.active,
.filter-pill:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.pill-flag {
  width: 15px;
  height: 11px;
  border-radius: 2px;
  object-fit: cover;
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.search-box {
  flex: 1;
  min-width: 220px;
}

.hud-input {
  width: 100%;
  height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-elevated-rgb), 0.72);
  color: var(--text-primary);
  font-family: var(--font-ui);
  font-size: 13.5px;
  outline: none;
}

.hud-input:focus {
  border-color: var(--accent);
}

.toolbar-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hud-select {
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-elevated-rgb), 0.78);
  color: var(--text-primary);
  font-size: 12px;
  outline: none;
}

.view-switcher {
  display: flex;
  gap: 6px;
}

.state-panel {
  padding: 46px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--text-secondary);
}

.error-state .err-code {
  color: var(--crit);
  font-weight: 700;
  letter-spacing: 0.12em;
}

.radar-loader {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 2px solid var(--border-subtle);
  border-top-color: var(--accent);
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1024px) {
  .summary-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 560px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }
}
</style>
