<template>
  <article class="hud-panel hud-card-interactive ring-card">
    <div class="ring-head">
      <div class="ring-node" @click="$emit('open-detail', card.id)" role="button" tabindex="0">
        <img
          v-if="!flagErr"
          :src="card.flagUrl"
          :alt="card.region"
          class="flag-icon"
          loading="lazy"
          @error="flagErr = true"
        />
        <div class="ring-title-col">
          <div class="ring-name">{{ card.name }}</div>
          <div class="ring-sub mono">{{ card.osName }} · {{ card.uptime }}</div>
        </div>
      </div>

      <div class="status-pill" :class="card.online ? 'is-online' : 'is-offline'">
        <span class="status-dot"></span>
        <span>{{ card.online ? t('online') : t('offline') }}</span>
      </div>
    </div>

    <!-- Triple Concentric / Orbital Reactor Gauges -->
    <div class="orbital-gauges">
      <div v-for="gauge in gauges" :key="gauge.key" class="gauge-item">
        <svg viewBox="0 0 84 84" class="gauge-svg">
          <circle
            cx="42"
            cy="42"
            r="34"
            fill="none"
            stroke="var(--border-subtle)"
            stroke-width="6"
          />
          <circle
            cx="42"
            cy="42"
            r="34"
            fill="none"
            :stroke="gauge.color"
            stroke-width="6"
            stroke-linecap="round"
            :stroke-dasharray="CIRC"
            :stroke-dashoffset="CIRC - (CIRC * gauge.pct) / 100"
            transform="rotate(-90 42 42)"
            class="gauge-arc"
          />
        </svg>
        <div class="gauge-center">
          <div class="gauge-val tabular">{{ gauge.pct.toFixed(0) }}%</div>
          <div class="gauge-lbl mono">{{ gauge.label }}</div>
        </div>
      </div>
    </div>

    <div class="ring-throughput mono">
      <span>▼ {{ card.speedIn }}</span>
      <span>▲ {{ card.speedOut }}</span>
    </div>

    <CarrierSparkline
      v-if="card.canShowThreeNet && showSparkline"
      :ping-window="card.pingWindow"
      :loss-window="card.lossWindow"
      :site-config="siteConfig"
    />

    <div class="ring-foot mono">
      <span>{{ card.priceText || card.group || 'ORBITAL NODE' }}</span>
      <div class="ring-btns">
        <button
          v-if="enableQuickDrawer"
          type="button"
          class="mini-act"
          @click.stop="$emit('quick-inspect', card.id)"
        >
          {{ t('quickInspect') }}
        </button>
        <button
          type="button"
          class="mini-act accent"
          @click.stop="$emit('open-detail', card.id)"
        >
          {{ t('deepTelemetry') }} →
        </button>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed, ref, toRef } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { useServerCardData } from '../composables/useServerCardData.js'
import CarrierSparkline from './CarrierSparkline.vue'

const props = defineProps({
  server: { type: Object, required: true },
  siteConfig: { type: Object, required: true },
  sysConfig: { type: Object, required: true },
  showSparkline: { type: Boolean, default: true },
  enableQuickDrawer: { type: Boolean, default: true }
})

defineEmits(['open-detail', 'quick-inspect'])

const { lang, t } = useI18n()
const flagErr = ref(false)
const CIRC = 2 * Math.PI * 34

const card = useServerCardData(toRef(props, 'server'), props.siteConfig, props.sysConfig, lang)

function pickColor(pct) {
  if (pct >= 88) return 'var(--crit)'
  if (pct >= 70) return 'var(--warn)'
  return 'var(--accent)'
}

const gauges = computed(() => [
  { key: 'cpu', label: 'CPU', pct: card.value.cpuPct, color: pickColor(card.value.cpuPct) },
  { key: 'ram', label: 'RAM', pct: card.value.ramPct, color: pickColor(card.value.ramPct) },
  { key: 'disk', label: 'DISK', pct: card.value.diskPct, color: pickColor(card.value.diskPct) }
])
</script>

<style scoped>
.ring-card {
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ring-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ring-node {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  cursor: pointer;
}

.flag-icon {
  width: 25px;
  height: 18px;
  border-radius: 3px;
  object-fit: cover;
}

.ring-name {
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ring-sub {
  font-size: 11px;
  color: var(--text-secondary);
}

.orbital-gauges {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 4px 0;
}

.gauge-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.gauge-svg {
  width: 82px;
  height: 82px;
}

.gauge-arc {
  transition: stroke-dashoffset 0.5s ease, stroke 0.3s ease;
}

.gauge-center {
  position: absolute;
  text-align: center;
}

.gauge-val {
  font-size: 14px;
  font-weight: 700;
}

.gauge-lbl {
  font-size: 9.5px;
  color: var(--text-secondary);
}

.ring-throughput {
  display: flex;
  justify-content: space-around;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.55);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
}

.ring-foot {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  color: var(--text-secondary);
}

.ring-btns {
  display: flex;
  gap: 6px;
}

.mini-act {
  padding: 3px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 10.5px;
  cursor: pointer;
}

.mini-act.accent {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
