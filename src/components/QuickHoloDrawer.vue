<template>
  <div v-if="server" class="hud-drawer-backdrop" @click.self="$emit('close')">
    <aside class="hud-panel quick-drawer">
      <!-- Exception Rule Compliance: Reuses Dashboard subscribe=all live reactive stream with zero extra WS or REST requests -->
      <div class="drawer-head">
        <div class="drawer-id">
          <img :src="flagUrl" :alt="server.region" class="d-flag" @error="$event.target.style.display='none'" />
          <div>
            <div class="drawer-title">{{ server.name || server.id }}</div>
            <div class="drawer-sub mono">LIVE STREAM REUSE // subscribe=all</div>
          </div>
        </div>
        <button type="button" class="hud-btn mono" @click="$emit('close')">✕</button>
      </div>

      <div class="drawer-status-bar mono">
        <span class="status-pill" :class="online ? 'is-online' : 'is-offline'">
          <span class="status-dot"></span>
          <span>{{ online ? t('online') : t('offline') }}</span>
        </span>
        <span>LOAD: {{ server.load_avg || '0.00 0.00 0.00' }}</span>
        <span>UP: {{ formatUptime(server.boot_time, lang) }}</span>
      </div>

      <!-- Spec Grid -->
      <div class="spec-grid mono">
        <div class="spec-box">
          <div class="s-lbl">{{ t('osKernel') }}</div>
          <div class="s-val">{{ server.os || 'Unknown' }} · {{ server.kernel_version || '-' }}</div>
        </div>
        <div class="spec-box">
          <div class="s-lbl">{{ t('cpuArch') }}</div>
          <div class="s-val">{{ server.cpu_info || '-' }} ({{ server.cpu_cores || '?' }}C · {{ server.arch || '-' }})</div>
        </div>
        <div class="spec-box">
          <div class="s-lbl">{{ t('connProc') }}</div>
          <div class="s-val tabular">PROC {{ server.processes ?? '-' }} · TCP {{ server.tcp_conn ?? '-' }} · UDP {{ server.udp_conn ?? '-' }}</div>
        </div>
        <div class="spec-box">
          <div class="s-lbl">{{ t('totalRxTx') }}</div>
          <div class="s-val tabular">▼ {{ formatBytes(server.net_rx) }} / ▲ {{ formatBytes(server.net_tx) }}</div>
        </div>
      </div>

      <!-- All 8 Probe Nodes (Strict Tri-State: false=hide, null=Timeout, 0=valid) -->
      <div v-if="visibleProbes.length > 0" class="drawer-section">
        <div class="sec-title mono">{{ t('probeMatrixTitle') }}</div>
        <div class="probe-grid mono">
          <div v-for="p in visibleProbes" :key="p.key" class="probe-card">
            <div class="pc-head">
              <span class="pc-dot" :style="{ background: p.color }"></span>
              <span>{{ p.name }}</span>
            </div>
            <div class="pc-vals tabular">
              <span v-if="p.ping.state === 'timeout'" class="to-txt">{{ t('timeout') }}</span>
              <span v-else-if="p.ping.state === 'ok'">{{ Math.round(p.ping.value) }} ms</span>
              <span v-else>-</span>
              <span class="sep">/</span>
              <span v-if="p.loss.state === 'timeout'" class="to-txt">{{ t('timeout') }}</span>
              <span v-else-if="p.loss.state === 'ok'">{{ p.loss.value.toFixed(1) }}%</span>
              <span v-else>-</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Optional Disk IO Live Telemetry -->
      <div v-if="validDiskIo" class="drawer-section">
        <div class="sec-title mono">{{ t('diskIoTitle') }}</div>
        <div class="io-grid mono tabular">
          <div><span>{{ t('readSpeed') }}:</span> <b>{{ formatSpeed(server.disk.read_bps) }}</b></div>
          <div><span>{{ t('writeSpeed') }}:</span> <b>{{ formatSpeed(server.disk.write_bps) }}</b></div>
          <div><span>{{ t('readIops') }}:</span> <b>{{ server.disk.read_iops ?? 0 }}</b></div>
          <div><span>{{ t('writeIops') }}:</span> <b>{{ server.disk.write_iops ?? 0 }}</b></div>
          <div><span>{{ t('awaitTime') }}:</span> <b>{{ Number(server.disk.await_ms || 0).toFixed(2) }} ms</b></div>
          <div><span>{{ t('ioUtil') }}:</span> <b>{{ Number(server.disk.util || 0).toFixed(1) }}%</b></div>
        </div>
      </div>

      <!-- Optional GPU Array -->
      <div v-if="gpus.length > 0" class="drawer-section">
        <div class="sec-title mono">{{ t('gpuArrayTitle') }}</div>
        <div v-for="g in gpus" :key="g.id" class="gpu-item mono">
          <div class="gpu-line">
            <span>#{{ g.id }} {{ g.name }}</span>
            <span class="tabular">{{ g.info !== null ? `${g.info.toFixed(1)}%` : 'N/A' }}</span>
          </div>
          <div v-if="g.info !== null" class="plasma-track slim">
            <div class="plasma-fill tone-ok" :style="{ width: `${Math.min(100, Math.max(0, g.info))}%` }"></div>
          </div>
        </div>
      </div>

      <div class="drawer-foot">
        <button type="button" class="hud-btn hud-btn-primary full-jump" @click="$emit('open-full', server.id)">
          {{ t('deepTelemetry') }} (/#/server/{{ server.id }}) →
        </button>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import {
  formatBytes,
  formatSpeed,
  formatUptime,
  getProbeDefinitions,
  hasValidDiskIo,
  isServerOnline,
  parseGpuList,
  parseProbeTriState
} from '../utils/format.js'
import { getFlagIconUrl } from '../utils/osIcon.js'

const props = defineProps({
  server: { type: Object, default: null },
  siteConfig: { type: Object, required: true }
})

defineEmits(['close', 'open-full'])

const { lang, t } = useI18n()

const online = computed(() => isServerOnline(props.server))
const flagUrl = computed(() => getFlagIconUrl(props.server?.region, props.server?.__baseUrl))
const validDiskIo = computed(() => hasValidDiskIo(props.server?.disk))
const gpus = computed(() => parseGpuList(props.server?.gpu_info))

const visibleProbes = computed(() => {
  const s = props.server
  if (!s) return []
  return getProbeDefinitions(props.siteConfig)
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
</script>

<style scoped>
.quick-drawer {
  width: min(500px, 100vw);
  height: 100vh;
  border-radius: 16px 0 0 16px;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 15px;
  overflow-y: auto;
}

.drawer-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.drawer-id {
  display: flex;
  align-items: center;
  gap: 10px;
}

.d-flag {
  width: 28px;
  height: 20px;
  border-radius: 3px;
  object-fit: cover;
}

.drawer-title {
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 700;
}

.drawer-sub {
  font-size: 10.5px;
  color: var(--accent);
}

.drawer-status-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.spec-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.spec-box {
  padding: 9px 12px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.6);
  border: 1px solid var(--border-subtle);
}

.s-lbl {
  font-size: 10px;
  color: var(--text-muted);
  margin-bottom: 3px;
}

.s-val {
  font-size: 12px;
  color: var(--text-primary);
  word-break: break-word;
}

.drawer-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sec-title {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--accent);
}

.probe-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 7px;
}

.probe-card {
  padding: 7px 10px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.56);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
}

.pc-head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
  margin-bottom: 3px;
}

.pc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.pc-vals {
  font-weight: 600;
}

.to-txt {
  color: var(--crit);
}

.sep {
  margin: 0 4px;
  color: var(--text-muted);
}

.io-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.56);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
}

.io-grid span {
  color: var(--text-secondary);
}

.gpu-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.56);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
}

.gpu-line {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
}

.drawer-foot {
  margin-top: auto;
  padding-top: 12px;
}

.full-jump {
  width: 100%;
  height: 40px;
}
</style>
