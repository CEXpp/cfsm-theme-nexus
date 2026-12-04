<template>
  <div class="hud-panel matrix-wrap">
    <div class="matrix-scroll">
      <table class="matrix-table">
        <thead>
          <tr class="mono">
            <th>STATUS</th>
            <th>NODE // OS</th>
            <th>{{ t('cpu') }}</th>
            <th>{{ t('ram') }}</th>
            <th>{{ t('disk') }}</th>
            <th>▼ {{ t('downlink') }}</th>
            <th>▲ {{ t('uplink') }}</th>
            <th>{{ t('carrierLatency') }}</th>
            <th>ACTION</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id" class="matrix-row">
            <td>
              <span class="status-pill" :class="row.online ? 'is-online' : 'is-offline'">
                <span class="status-dot"></span>
                <span>{{ row.online ? t('online') : t('offline') }}</span>
              </span>
            </td>
            <td>
              <div class="m-node-cell" @click="$emit('open-detail', row.id)">
                <img :src="row.flagUrl" :alt="row.region" class="m-flag" loading="lazy" @error="$event.target.style.display='none'" />
                <img :src="row.osIconUrl" :alt="row.osName" class="m-os" loading="lazy" @error="$event.target.style.display='none'" />
                <span class="m-name">{{ row.name }}</span>
                <span v-if="row.group" class="m-group mono">{{ row.group }}</span>
              </div>
            </td>
            <td class="tabular">
              <div class="inline-bar-cell">
                <span class="pct-num">{{ row.cpuPct.toFixed(1) }}%</span>
                <div class="plasma-track mini">
                  <div class="plasma-fill" :class="toneClass(row.cpuPct)" :style="{ width: `${row.cpuPct}%` }"></div>
                </div>
              </div>
            </td>
            <td class="tabular">
              <div class="inline-bar-cell">
                <span class="pct-num">{{ row.ramPct.toFixed(1) }}%</span>
                <div class="plasma-track mini">
                  <div class="plasma-fill" :class="toneClass(row.ramPct)" :style="{ width: `${row.ramPct}%` }"></div>
                </div>
              </div>
            </td>
            <td class="tabular">
              <div class="inline-bar-cell">
                <span class="pct-num">{{ row.diskPct.toFixed(1) }}%</span>
                <div class="plasma-track mini">
                  <div class="plasma-fill" :class="toneClass(row.diskPct)" :style="{ width: `${row.diskPct}%` }"></div>
                </div>
              </div>
            </td>
            <td class="tabular mono down-col">{{ row.speedIn }}</td>
            <td class="tabular mono up-col">{{ row.speedOut }}</td>
            <td class="mono">
              <div class="m-probes">
                <span v-for="p in row.carrierProbes" :key="p.key" class="m-probe">
                  <i :style="{ background: p.color }"></i>
                  <template v-if="p.ping.state === 'timeout'">
                    <b class="to">{{ t('timeout') }}</b>
                  </template>
                  <template v-else-if="p.ping.state === 'ok'">
                    {{ Math.round(p.ping.value) }}ms
                  </template>
                </span>
              </div>
            </td>
            <td class="mono">
              <div class="m-actions">
                <button
                  v-if="enableQuickDrawer"
                  type="button"
                  class="tbl-btn"
                  @click="$emit('quick-inspect', row.id)"
                >
                  HOLO
                </button>
                <button
                  type="button"
                  class="tbl-btn accent"
                  @click="$emit('open-detail', row.id)"
                >
                  DETAIL →
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import {
  clampPercent,
  formatSpeed,
  getProbeDefinitions,
  isServerOnline,
  parseProbeTriState
} from '../utils/format.js'
import { getFlagIconUrl, getOsIconUrl, resolveOsMeta } from '../utils/osIcon.js'

const props = defineProps({
  servers: { type: Array, required: true },
  siteConfig: { type: Object, required: true },
  enableQuickDrawer: { type: Boolean, default: true }
})

defineEmits(['open-detail', 'quick-inspect'])

const { t } = useI18n()

function toneClass(pct) {
  if (pct >= 88) return 'tone-crit'
  if (pct >= 70) return 'tone-warn'
  return 'tone-ok'
}

const rows = computed(() => {
  const probeDefs = getProbeDefinitions(props.siteConfig).slice(0, 4)
  return props.servers.map((s) => {
    const ramTotal = Number(s.ram_total) || 0
    const diskTotal = Number(s.disk_total) || 0
    const osMeta = resolveOsMeta(s.os)
    const baseUrl = s.__baseUrl || ''

    const carrierProbes = probeDefs.map((def) => {
      const hasPing = Object.prototype.hasOwnProperty.call(s, def.pingField)
      const ping = parseProbeTriState(s[def.pingField], hasPing)
      return { ...def, ping }
    }).filter((p) => p.ping.state !== 'disabled')

    return {
      id: s.id,
      name: s.name || s.id,
      group: s.server_group || '',
      region: String(s.region || '').toUpperCase(),
      flagUrl: getFlagIconUrl(s.region, baseUrl),
      osName: osMeta.name,
      osIconUrl: getOsIconUrl(s.os, baseUrl),
      online: isServerOnline(s),
      cpuPct: clampPercent(s.cpu),
      ramPct: ramTotal > 0 ? clampPercent(((Number(s.ram_used) || 0) / ramTotal) * 100) : 0,
      diskPct: diskTotal > 0 ? clampPercent(((Number(s.disk_used) || 0) / diskTotal) * 100) : 0,
      speedIn: formatSpeed(s.net_in_speed),
      speedOut: formatSpeed(s.net_out_speed),
      carrierProbes
    }
  })
})
</script>

<style scoped>
.matrix-wrap {
  overflow: hidden;
}

.matrix-scroll {
  overflow-x: auto;
}

.matrix-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.matrix-table th {
  text-align: left;
  padding: 12px 14px;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--text-secondary);
  border-bottom: 1px solid var(--border-subtle);
  white-space: nowrap;
}

.matrix-row {
  border-bottom: 1px solid var(--border-subtle);
  transition: background-color 0.16s ease;
}

.matrix-row:last-child {
  border-bottom: none;
}

.matrix-row:hover {
  background: rgba(var(--bg-elevated-rgb), 0.52);
}

.matrix-table td {
  padding: 10px 14px;
  vertical-align: middle;
  white-space: nowrap;
}

.m-node-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.m-flag {
  width: 20px;
  height: 14px;
  border-radius: 2px;
  object-fit: cover;
}

.m-os {
  width: 14px;
  height: 14px;
  object-fit: contain;
}

.m-name {
  font-weight: 700;
}

.m-group {
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 4px;
  color: var(--accent);
  border: 1px solid var(--border-hud);
}

.inline-bar-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 112px;
}

.pct-num {
  min-width: 44px;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 12px;
}

.plasma-track.mini {
  width: 58px;
  height: 6px;
}

.down-col {
  color: var(--ok);
}

.up-col {
  color: var(--accent);
}

.m-probes {
  display: inline-flex;
  gap: 8px;
  font-size: 11px;
}

.m-probe {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.m-probe i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}

.m-probe .to {
  color: var(--crit);
  font-weight: 600;
}

.m-actions {
  display: inline-flex;
  gap: 6px;
}

.tbl-btn {
  padding: 3px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 10.5px;
  cursor: pointer;
}

.tbl-btn.accent {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
