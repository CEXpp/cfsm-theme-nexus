<template>
  <section v-if="visibleSeries.length > 0" class="hud-panel chart-card">
    <div class="chart-header">
      <h3 class="chart-title">{{ title }}</h3>

      <!-- Legend strictly keeps series with null (timeout) points visible and never hides them -->
      <div class="chart-legends mono">
        <button
          v-for="s in visibleSeries"
          :key="s.key"
          type="button"
          class="legend-btn"
          :class="{ muted: hiddenKeys.has(s.key) }"
          @click="toggleKey(s.key)"
        >
          <span class="lg-dot" :style="{ background: s.color }"></span>
          <span class="lg-label">{{ s.label }}</span>
          <span class="lg-latest tabular" :class="{ isTimeout: s.latestState === 'timeout' }">
            {{ s.latestFormatted }}
          </span>
        </button>
      </div>
    </div>

    <div
      ref="wrapRef"
      class="svg-stage"
      @mousemove="onPointerMove"
      @mouseleave="hoverIndex = -1"
    >
      <svg :viewBox="`0 0 ${W} ${H}`" class="history-svg" preserveAspectRatio="none">
        <!-- Y Grid Lines -->
        <g v-for="tick in yTicks" :key="tick.ratio">
          <line
            :x1="PAD_L"
            :y1="tick.y"
            :x2="W - PAD_R"
            :y2="tick.y"
            stroke="var(--border-subtle)"
            stroke-dasharray="4 4"
            stroke-width="1"
          />
          <text
            :x="PAD_L - 8"
            :y="tick.y + 4"
            text-anchor="end"
            class="axis-txt"
          >
            {{ tick.label }}
          </text>
        </g>

        <!-- X Time Labels -->
        <g v-for="xt in xTicks" :key="xt.ts">
          <text
            :x="xt.x"
            :y="H - 6"
            text-anchor="middle"
            class="axis-txt"
          >
            {{ xt.label }}
          </text>
        </g>

        <!-- Rendered Series Paths & Timeout Ticks -->
        <g v-for="s in activeDrawnSeries" :key="s.key">
          <path
            v-for="(seg, idx) in s.segments"
            :key="idx"
            :d="seg"
            fill="none"
            :stroke="s.color"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle
            v-for="(tx, tIdx) in s.timeoutXs"
            :key="`to-${tIdx}`"
            :cx="tx"
            :cy="PAD_T + 3"
            r="2.8"
            fill="var(--crit)"
          />
        </g>

        <!-- Interactive Crosshair -->
        <line
          v-if="hoverPoint"
          :x1="hoverPoint.x"
          :y1="PAD_T"
          :x2="hoverPoint.x"
          :y2="H - PAD_B"
          stroke="var(--accent)"
          stroke-width="1"
          stroke-dasharray="3 3"
        />
      </svg>

      <!-- Hover Telemetry Readout -->
      <div
        v-if="hoverPoint"
        class="chart-tooltip mono"
        :style="{ left: hoverPoint.x > W * 0.62 ? 'auto' : `${(hoverPoint.x / W) * 100}%`, right: hoverPoint.x > W * 0.62 ? `${((W - hoverPoint.x) / W) * 100}%` : 'auto' }"
      >
        <div class="tt-time">{{ hoverPoint.timeText }}</div>
        <div v-for="row in hoverPoint.items" :key="row.key" class="tt-row">
          <span class="tt-dot" :style="{ background: row.color }"></span>
          <span class="tt-name">{{ row.label }}:</span>
          <span class="tt-val tabular" :class="{ isTimeout: row.isTimeout }">{{ row.text }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { formatSpeed } from '../utils/format.js'

const props = defineProps({
  title: { type: String, required: true },
  timestamps: { type: Array, default: () => [] },
  series: { type: Array, default: () => [] }, // [{ key, label, color, points: [{ state, value }] }]
  unit: { type: String, default: '%' },       // '%' | 'ms' | 'B/s' | 'IOPS'
  fixedMax: { type: Number, default: null }
})

const { t } = useI18n()

const W = 760
const H = 225
const PAD_L = 62
const PAD_R = 16
const PAD_T = 14
const PAD_B = 26

const wrapRef = ref(null)
const hoverIndex = ref(-1)
const hiddenKeys = reactive(new Set())

function toggleKey(key) {
  if (hiddenKeys.has(key)) hiddenKeys.delete(key)
  else hiddenKeys.add(key)
}

function formatVal(val) {
  if (props.unit === 'B/s') return formatSpeed(val)
  if (props.unit === 'ms') return `${Math.round(val)} ms`
  if (props.unit === 'IOPS') return `${Math.round(val)}`
  return `${Number(val).toFixed(1)}%`
}

function formatAxisTick(val) {
  if (props.unit === 'B/s') return formatSpeed(val)
  if (props.unit === 'ms') return `${Math.round(val)}ms`
  if (props.unit === 'IOPS') return `${Math.round(val)}`
  return `${Math.round(val)}%`
}

// Filter out series whose points are ALL disabled (false/missing), while keeping any series with ok or timeout (null)
const visibleSeries = computed(() => {
  return props.series
    .map((s) => {
      const nonDisabled = (s.points || []).filter((p) => p && p.state !== 'disabled')
      if (nonDisabled.length === 0) return null
      const latest = nonDisabled[nonDisabled.length - 1]
      return {
        ...s,
        latestState: latest.state,
        latestFormatted: latest.state === 'timeout' ? t('timeout') : formatVal(latest.value)
      }
    })
    .filter(Boolean)
})

const yMax = computed(() => {
  if (props.fixedMax !== null) return props.fixedMax
  let max = props.unit === '%' ? 100 : 10
  for (const s of visibleSeries.value) {
    if (hiddenKeys.has(s.key)) continue
    for (const pt of s.points || []) {
      if (pt?.state === 'ok' && pt.value > max) {
        max = pt.value
      }
    }
  }
  if (props.unit === '%') return Math.min(100, Math.max(10, max))
  return max * 1.1
})

const plotW = W - PAD_L - PAD_R
const plotH = H - PAD_T - PAD_B

const xCoords = computed(() => {
  const tsList = props.timestamps
  if (!tsList.length) return []
  const minT = tsList[0]
  const maxT = tsList[tsList.length - 1]
  const span = Math.max(1, maxT - minT)
  return tsList.map((ts, idx) => {
    if (tsList.length === 1) return PAD_L + plotW / 2
    return PAD_L + ((ts - minT) / span) * plotW || (PAD_L + (idx / (tsList.length - 1)) * plotW)
  })
})

const yTicks = computed(() => {
  const ratios = [0, 0.5, 1]
  return ratios.map((r) => ({
    ratio: r,
    y: PAD_T + plotH * (1 - r),
    label: formatAxisTick(yMax.value * r)
  }))
})

const xTicks = computed(() => {
  const tsList = props.timestamps
  const xs = xCoords.value
  if (!tsList.length) return []
  const indices = [...new Set([0, Math.floor((tsList.length - 1) / 2), tsList.length - 1])]
  const spanMs = tsList[tsList.length - 1] - tsList[0]
  return indices.map((idx) => {
    const d = new Date(tsList[idx])
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
    const label = spanMs > 36 * 3600 * 1000
      ? `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`
      : `${hh}:${mm}`
    return { ts: `${tsList[idx]}-${idx}`, x: xs[idx], label }
  })
})

const activeDrawnSeries = computed(() => {
  const xs = xCoords.value
  const maxV = Math.max(0.0001, yMax.value)

  return visibleSeries.value
    .filter((s) => !hiddenKeys.has(s.key))
    .map((s) => {
      const segments = []
      const timeoutXs = []
      let cmds = []

      ;(s.points || []).forEach((pt, idx) => {
        const x = xs[idx] ?? PAD_L
        if (pt?.state === 'ok') {
          const clamped = Math.min(maxV, Math.max(0, pt.value))
          const y = PAD_T + plotH * (1 - clamped / maxV)
          cmds.push(`${cmds.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
        } else {
          if (cmds.length > 0) {
            if (cmds.length === 1) {
              const [px, py] = cmds[0].slice(1).split(',').map(Number)
              segments.push(`M${(px - 2.5).toFixed(1)},${py.toFixed(1)} L${(px + 2.5).toFixed(1)},${py.toFixed(1)}`)
            } else {
              segments.push(cmds.join(' '))
            }
            cmds = []
          }
          if (pt?.state === 'timeout') {
            timeoutXs.push(Number(x.toFixed(1)))
          }
        }
      })

      if (cmds.length > 0) {
        if (cmds.length === 1) {
          const [px, py] = cmds[0].slice(1).split(',').map(Number)
          segments.push(`M${(px - 2.5).toFixed(1)},${py.toFixed(1)} L${(px + 2.5).toFixed(1)},${py.toFixed(1)}`)
        } else {
          segments.push(cmds.join(' '))
        }
      }

      return {
        ...s,
        segments,
        timeoutXs
      }
    })
})

function onPointerMove(e) {
  if (!wrapRef.value || !xCoords.value.length) return
  const rect = wrapRef.value.getBoundingClientRect()
  const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W
  let bestIdx = 0
  let bestDist = Infinity
  xCoords.value.forEach((x, idx) => {
    const dist = Math.abs(x - relX)
    if (dist < bestDist) {
      bestDist = dist
      bestIdx = idx
    }
  })
  hoverIndex.value = bestIdx
}

const hoverPoint = computed(() => {
  const idx = hoverIndex.value
  if (idx < 0 || idx >= props.timestamps.length) return null
  const x = xCoords.value[idx]
  const d = new Date(props.timestamps[idx])
  const timeText = d.toLocaleString()
  const items = visibleSeries.value
    .filter((s) => !hiddenKeys.has(s.key))
    .map((s) => {
      const pt = s.points?.[idx]
      let text = '-'
      let isTimeout = false
      if (pt?.state === 'timeout') {
        text = t('timeout')
        isTimeout = true
      } else if (pt?.state === 'ok') {
        text = formatVal(pt.value)
      }
      return {
        key: s.key,
        label: s.label,
        color: s.color,
        text,
        isTimeout
      }
    })
  return { x, timeText, items }
})
</script>

<style scoped>
.chart-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.chart-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 14px;
  letter-spacing: 0.05em;
}

.chart-legends {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.legend-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-elevated-rgb), 0.56);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 11px;
  cursor: pointer;
}

.legend-btn.muted {
  opacity: 0.4;
}

.lg-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.lg-label {
  color: var(--text-secondary);
}

.lg-latest.isTimeout {
  color: var(--crit);
  font-weight: 700;
}

.svg-stage {
  position: relative;
  width: 100%;
}

.history-svg {
  width: 100%;
  height: 225px;
  display: block;
}

.axis-txt {
  fill: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 10px;
}

.chart-tooltip {
  position: absolute;
  top: 10px;
  z-index: 10;
  pointer-events: none;
  min-width: 165px;
  padding: 8px 11px;
  border-radius: 8px;
  background: rgba(var(--bg-surface-rgb), 0.94);
  border: 1px solid var(--border-hud);
  box-shadow: var(--shadow-hud);
  font-size: 11px;
}

.tt-time {
  color: var(--text-secondary);
  margin-bottom: 5px;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--border-subtle);
}

.tt-row {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 3px;
}

.tt-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.tt-name {
  color: var(--text-secondary);
}

.tt-val {
  margin-left: auto;
  font-weight: 600;
}

.tt-val.isTimeout {
  color: var(--crit);
}
</style>
