<template>
  <div v-if="activeSeries.length > 0" class="sparkline-box">
    <div class="sparkline-header">
      <div class="sparkline-legends mono">
        <span
          v-for="serie in activeSeries"
          :key="serie.key"
          class="legend-item"
        >
          <span class="legend-dot" :style="{ background: serie.color }"></span>
          <span class="legend-name">{{ serie.name }}</span>
          <span class="legend-val" :class="{ isTimeout: serie.latestState === 'timeout' }">
            {{ serie.latestText }}
          </span>
        </span>
      </div>
      <div v-if="hasPing && hasLoss" class="mode-tabs mono">
        <button
          type="button"
          class="mini-tab"
          :class="{ active: mode === 'ping' }"
          @click.stop="mode = 'ping'"
        >
          RTT
        </button>
        <button
          type="button"
          class="mini-tab"
          :class="{ active: mode === 'loss' }"
          @click.stop="mode = 'loss'"
        >
          LOSS
        </button>
      </div>
    </div>

    <svg class="sparkline-svg" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none">
      <line x1="0" :y1="H - 1" :x2="W" :y2="H - 1" stroke="var(--border-subtle)" stroke-width="1" />
      <line x1="0" :y1="H / 2" :x2="W" :y2="H / 2" stroke="var(--border-subtle)" stroke-dasharray="3 3" stroke-width="0.7" />
      <g v-for="serie in activeSeries" :key="serie.key">
        <path
          v-for="(seg, idx) in serie.segments"
          :key="idx"
          :d="seg"
          fill="none"
          :stroke="serie.color"
          stroke-width="1.65"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <!-- Explicit timeout markers so null timeouts are visibly indicated and never drawn as 0 -->
        <circle
          v-for="(tx, tIdx) in serie.timeoutXs"
          :key="`to-${tIdx}`"
          :cx="tx"
          :cy="4"
          r="2.1"
          fill="var(--crit)"
        />
      </g>
    </svg>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { parseProbeTriState } from '../utils/format.js'

const props = defineProps({
  pingWindow: { type: Array, default: () => [] },
  lossWindow: { type: Array, default: () => [] },
  siteConfig: { type: Object, required: true }
})

const { t } = useI18n()
const W = 280
const H = 42

const hasPing = computed(() => Array.isArray(props.pingWindow) && props.pingWindow.length > 0)
const hasLoss = computed(() => Array.isArray(props.lossWindow) && props.lossWindow.length > 0)
const mode = ref('ping')

const carrierDefs = computed(() => [
  { key: 'ct', name: props.siteConfig.custom_ct_name || '电信', color: '#00f0ff' },
  { key: 'cu', name: props.siteConfig.custom_cu_name || '联通', color: '#a855f7' },
  { key: 'cm', name: props.siteConfig.custom_cm_name || '移动', color: '#10f5a0' },
  { key: 'bd', name: props.siteConfig.custom_bd_name || 'BGP', color: '#ffb020' }
])

const activeSeries = computed(() => {
  const effectiveMode = mode.value === 'loss' && hasLoss.value ? 'loss' : (hasPing.value ? 'ping' : 'loss')
  const rawPoints = effectiveMode === 'loss' ? props.lossWindow : props.pingWindow
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) return []

  const sorted = [...rawPoints].sort((a, b) => (Number(a?.ts) || 0) - (Number(b?.ts) || 0))
  const minTs = Number(sorted[0]?.ts) || 0
  const maxTs = Number(sorted[sorted.length - 1]?.ts) || minTs + 1
  const spanTs = Math.max(1, maxTs - minTs)

  // Collect global max across valid numeric values (including 0)
  let maxVal = effectiveMode === 'loss' ? 10 : 50
  for (const pt of sorted) {
    for (const def of carrierDefs.value) {
      const hasProp = Object.prototype.hasOwnProperty.call(pt || {}, def.key)
      const parsed = parseProbeTriState(pt?.[def.key], hasProp)
      if (parsed.state === 'ok' && parsed.value > maxVal) {
        maxVal = parsed.value
      }
    }
  }
  if (effectiveMode === 'loss') maxVal = Math.min(100, Math.max(5, maxVal))

  const result = []
  for (const def of carrierDefs.value) {
    const states = sorted.map((pt, idx) => {
      const hasProp = Object.prototype.hasOwnProperty.call(pt || {}, def.key)
      const parsed = parseProbeTriState(pt?.[def.key], hasProp)
      const x = sorted.length === 1
        ? W / 2
        : 4 + ((Number(pt?.ts || minTs) - minTs) / spanTs) * (W - 8)
      return { ...parsed, x: Number.isFinite(x) ? x : (idx / Math.max(1, sorted.length - 1)) * W }
    })

    // If every point is disabled (false/missing), do not display this carrier
    const nonDisabled = states.filter((s) => s.state !== 'disabled')
    if (nonDisabled.length === 0) continue

    const lastPoint = nonDisabled[nonDisabled.length - 1]
    const latestState = lastPoint.state
    const latestText = latestState === 'timeout'
      ? t('timeout')
      : effectiveMode === 'loss'
        ? `${lastPoint.value.toFixed(1)}%`
        : `${Math.round(lastPoint.value)}ms`

    const segments = []
    const timeoutXs = []
    let currentCmds = []

    for (const st of states) {
      if (st.state === 'ok') {
        const y = H - 4 - (Math.min(maxVal, Math.max(0, st.value)) / maxVal) * (H - 10)
        currentCmds.push(`${currentCmds.length === 0 ? 'M' : 'L'}${st.x.toFixed(1)},${y.toFixed(1)}`)
      } else {
        if (currentCmds.length > 0) {
          if (currentCmds.length === 1) {
            // Single isolated point: draw tiny horizontal tick so 0 or single reading is visible
            const coords = currentCmds[0].slice(1)
            const [px, py] = coords.split(',').map(Number)
            segments.push(`M${(px - 2).toFixed(1)},${py.toFixed(1)} L${(px + 2).toFixed(1)},${py.toFixed(1)}`)
          } else {
            segments.push(currentCmds.join(' '))
          }
          currentCmds = []
        }
        if (st.state === 'timeout') {
          timeoutXs.push(Number(st.x.toFixed(1)))
        }
      }
    }
    if (currentCmds.length > 0) {
      if (currentCmds.length === 1) {
        const [px, py] = currentCmds[0].slice(1).split(',').map(Number)
        segments.push(`M${(px - 2).toFixed(1)},${py.toFixed(1)} L${(px + 2).toFixed(1)},${py.toFixed(1)}`)
      } else {
        segments.push(currentCmds.join(' '))
      }
    }

    result.push({
      ...def,
      latestState,
      latestText,
      segments,
      timeoutXs
    })
  }

  return result
})
</script>

<style scoped>
.sparkline-box {
  margin-top: 10px;
  padding: 8px 10px 6px;
  border-radius: 9px;
  background: rgba(var(--bg-elevated-rgb), 0.55);
  border: 1px solid var(--border-subtle);
}

.sparkline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 5px;
}

.sparkline-legends {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 10.5px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.legend-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.legend-name {
  color: var(--text-secondary);
}

.legend-val {
  color: var(--text-primary);
  font-weight: 600;
}

.legend-val.isTimeout {
  color: var(--crit);
}

.mode-tabs {
  display: inline-flex;
  gap: 3px;
  flex-shrink: 0;
}

.mini-tab {
  padding: 1px 5px;
  font-size: 9.5px;
  font-family: var(--font-mono);
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
}

.mini-tab.active {
  border-color: var(--accent);
  color: var(--accent);
}

.sparkline-svg {
  width: 100%;
  height: 42px;
  display: block;
}
</style>
