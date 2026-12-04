<template>
  <article class="hud-panel hud-card-interactive holo-card" :class="{ compact: compact }">
    <!-- Top Identity Row -->
    <div class="card-head">
      <div class="node-identity" @click="$emit('open-detail', card.id)" role="button" tabindex="0">
        <img
          v-if="!flagErr"
          :src="card.flagUrl"
          :alt="card.region || 'flag'"
          class="flag-icon"
          loading="lazy"
          @error="flagErr = true"
        />
        <span v-else class="flag-fallback mono">{{ card.region || '??' }}</span>

        <div class="node-title-wrap">
          <div class="node-name-row">
            <span class="node-name" :title="card.name">{{ card.name }}</span>
            <span v-if="card.isHidden" class="micro-badge mono">HIDDEN</span>
          </div>
          <div class="node-meta mono">
            <img
              v-if="!osErr"
              :src="card.osIconUrl"
              :alt="card.osName"
              class="os-icon"
              loading="lazy"
              @error="osErr = true"
            />
            <span>{{ card.osName }}</span>
            <span v-if="card.cpuCores">· {{ card.cpuCores }}C</span>
            <span v-if="card.ipv4" class="stack-chip">V4</span>
            <span v-if="card.ipv6" class="stack-chip v6">V6</span>
          </div>
        </div>
      </div>

      <!-- Fixed-width status pill prevents layout jump on state change -->
      <div class="status-pill" :class="card.online ? 'is-online' : 'is-offline'">
        <span class="status-dot"></span>
        <span>{{ card.online ? t('online') : t('offline') }}</span>
      </div>
    </div>

    <!-- Tags & Billing Chips -->
    <div v-if="card.group || card.tags.length || card.priceText || card.expireInfo" class="chip-strip mono">
      <span v-if="card.group" class="tag-chip sector">{{ card.group }}</span>
      <span v-for="tag in card.tags.slice(0, 3)" :key="tag" class="tag-chip">#{{ tag }}</span>
      <span v-if="card.priceText" class="tag-chip price">{{ card.priceText }}</span>
      <span
        v-if="card.expireInfo"
        class="tag-chip"
        :class="`exp-${card.expireInfo.tone}`"
        :title="card.expireInfo.date"
      >
        {{ card.expireInfo.label }}
      </span>
    </div>

    <!-- Core Resource Plasma Bars (Fixed-width tabular numbers) -->
    <div class="metrics-stack">
      <div class="metric-row">
        <div class="metric-label-line">
          <span class="m-name">{{ t('cpu') }}</span>
          <span class="m-val tabular">{{ card.cpuPct.toFixed(1) }}%</span>
        </div>
        <div class="plasma-track">
          <div class="plasma-fill" :class="toneClass(card.cpuPct)" :style="{ width: `${card.cpuPct}%` }"></div>
        </div>
      </div>

      <div class="metric-row">
        <div class="metric-label-line">
          <span class="m-name">{{ t('ram') }}</span>
          <span class="m-sub mono">{{ card.ramText }}</span>
          <span class="m-val tabular">{{ card.ramPct.toFixed(1) }}%</span>
        </div>
        <div class="plasma-track">
          <div class="plasma-fill" :class="toneClass(card.ramPct)" :style="{ width: `${card.ramPct}%` }"></div>
        </div>
      </div>

      <div v-if="!compact" class="metric-row">
        <div class="metric-label-line">
          <span class="m-name">{{ t('disk') }}</span>
          <span class="m-sub mono">{{ card.diskText }}</span>
          <span class="m-val tabular">{{ card.diskPct.toFixed(1) }}%</span>
        </div>
        <div class="plasma-track">
          <div class="plasma-fill" :class="toneClass(card.diskPct)" :style="{ width: `${card.diskPct}%` }"></div>
        </div>
      </div>

      <div v-if="card.avgGpuPct !== null && !compact" class="metric-row">
        <div class="metric-label-line">
          <span class="m-name">{{ t('gpu') }} ({{ card.gpus.length }})</span>
          <span class="m-sub mono truncate">{{ card.gpus[0]?.name }}</span>
          <span class="m-val tabular">{{ card.avgGpuPct.toFixed(1) }}%</span>
        </div>
        <div class="plasma-track">
          <div class="plasma-fill" :class="toneClass(card.avgGpuPct)" :style="{ width: `${card.avgGpuPct}%` }"></div>
        </div>
      </div>
    </div>

    <!-- Throughput Dual Matrix -->
    <div class="net-matrix mono">
      <div class="net-cell">
        <span class="net-arrow down">▼ {{ t('downlink') }}</span>
        <span class="net-rate tabular">{{ card.speedIn }}</span>
      </div>
      <div class="net-cell">
        <span class="net-arrow up">▲ {{ t('uplink') }}</span>
        <span class="net-rate tabular">{{ card.speedOut }}</span>
      </div>
    </div>

    <!-- Optional Monthly Traffic Quota Bar -->
    <div v-if="card.trafficQuota" class="quota-bar mono">
      <div class="quota-top">
        <span>{{ t('monthlyTraffic') }}</span>
        <span class="tabular">
          {{ formatBytes(card.trafficQuota.usedBytes, 1) }} / {{ formatBytes(card.trafficQuota.limitBytes, 1) }}
          ({{ card.trafficQuota.percent.toFixed(0) }}%)
        </span>
      </div>
      <div class="plasma-track slim">
        <div
          class="plasma-fill"
          :class="toneClass(card.trafficQuota.percent)"
          :style="{ width: `${card.trafficQuota.percent}%` }"
        ></div>
      </div>
    </div>

    <!-- Tri-State Carrier Probe Pills -->
    <div v-if="card.carrierProbes.length > 0 && (!card.canShowThreeNet || !showSparkline)" class="probe-pills mono">
      <div v-for="p in card.carrierProbes" :key="p.key" class="probe-pill">
        <span class="p-dot" :style="{ background: p.color }"></span>
        <span class="p-name">{{ p.name }}</span>
        <span v-if="p.ping.state === 'timeout'" class="p-timeout">{{ t('timeout') }}</span>
        <span v-else-if="p.ping.state === 'ok'" class="tabular">{{ Math.round(p.ping.value) }}ms</span>
        <span v-if="p.loss.state === 'ok'" class="p-loss tabular">{{ p.loss.value.toFixed(0) }}%</span>
      </div>
    </div>

    <!-- Strict Window Sparkline (ONLY from servers[].ping / servers[].loss) -->
    <CarrierSparkline
      v-if="card.canShowThreeNet && showSparkline"
      :ping-window="card.pingWindow"
      :loss-window="card.lossWindow"
      :site-config="siteConfig"
    />

    <!-- Footer Actions -->
    <div class="card-foot mono">
      <span class="uptime-label">⏱ {{ card.uptime }} · Σ {{ card.totalRx }}/{{ card.totalTx }}</span>
      <div class="foot-btns">
        <button
          v-if="enableQuickDrawer"
          type="button"
          class="card-action-btn"
          @click.stop="$emit('quick-inspect', card.id)"
        >
          {{ t('quickInspect') }}
        </button>
        <button
          type="button"
          class="card-action-btn primary"
          @click.stop="$emit('open-detail', card.id)"
        >
          {{ t('deepTelemetry') }} →
        </button>
      </div>
    </div>
  </article>
</template>

<script setup>
import { ref, toRef, watch } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { useServerCardData } from '../composables/useServerCardData.js'
import { formatBytes } from '../utils/format.js'
import CarrierSparkline from './CarrierSparkline.vue'

const props = defineProps({
  server: { type: Object, required: true },
  siteConfig: { type: Object, required: true },
  sysConfig: { type: Object, required: true },
  compact: { type: Boolean, default: false },
  showSparkline: { type: Boolean, default: true },
  enableQuickDrawer: { type: Boolean, default: true }
})

defineEmits(['open-detail', 'quick-inspect'])

const { lang, t } = useI18n()
const flagErr = ref(false)
const osErr = ref(false)

watch(() => props.server?.region, () => { flagErr.value = false })
watch(() => props.server?.os, () => { osErr.value = false })

const card = useServerCardData(toRef(props, 'server'), props.siteConfig, props.sysConfig, lang)

function toneClass(pct) {
  if (pct >= 88) return 'tone-crit'
  if (pct >= 70) return 'tone-warn'
  return 'tone-ok'
}
</script>

<style scoped>
.holo-card {
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.holo-card.compact {
  padding: 12px 14px;
  gap: 8px;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.node-identity {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  cursor: pointer;
}

.flag-icon {
  width: 26px;
  height: 19px;
  object-fit: cover;
  border-radius: 3px;
  border: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.flag-fallback {
  width: 26px;
  height: 19px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  border-radius: 3px;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.node-title-wrap {
  min-width: 0;
}

.node-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.node-name {
  font-size: 15.5px;
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.micro-badge {
  font-size: 9.5px;
  padding: 1px 5px;
  border-radius: 4px;
  color: var(--warn);
  border: 1px solid color-mix(in srgb, var(--warn) 45%, transparent);
}

.node-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.os-icon {
  width: 13px;
  height: 13px;
  object-fit: contain;
}

.stack-chip {
  padding: 0 4px;
  border-radius: 3px;
  font-size: 9.5px;
  color: var(--accent);
  border: 1px solid color-mix(in srgb, var(--accent) 38%, transparent);
}

.stack-chip.v6 {
  color: var(--accent-2);
  border-color: color-mix(in srgb, var(--accent-2) 45%, transparent);
}

.chip-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 10.5px;
}

.tag-chip {
  padding: 1px 7px;
  border-radius: 5px;
  background: rgba(var(--bg-elevated-rgb), 0.65);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.tag-chip.sector {
  color: var(--accent);
  border-color: color-mix(in srgb, var(--accent) 32%, transparent);
}

.tag-chip.price {
  color: var(--ok);
}

.tag-chip.exp-warning {
  color: var(--warn);
  border-color: color-mix(in srgb, var(--warn) 45%, transparent);
}

.tag-chip.exp-critical {
  color: var(--crit);
  border-color: color-mix(in srgb, var(--crit) 45%, transparent);
}

.metrics-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.metric-label-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 12px;
}

.m-name {
  font-weight: 600;
  color: var(--text-secondary);
}

.m-sub {
  font-size: 10.5px;
  color: var(--text-muted);
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 145px;
}

.m-val {
  min-width: 46px;
  text-align: right;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.net-matrix {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.net-cell {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 9px;
  border-radius: 8px;
  background: rgba(var(--bg-elevated-rgb), 0.56);
  border: 1px solid var(--border-subtle);
  font-size: 11px;
}

.net-arrow.down {
  color: var(--ok);
}

.net-arrow.up {
  color: var(--accent);
}

.net-rate {
  font-weight: 600;
  color: var(--text-primary);
}

.quota-bar {
  font-size: 10.5px;
  color: var(--text-secondary);
}

.quota-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
}

.plasma-track.slim {
  height: 5px;
}

.probe-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 10.5px;
}

.probe-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 5px;
  background: rgba(var(--bg-elevated-rgb), 0.56);
  border: 1px solid var(--border-subtle);
}

.p-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}

.p-name {
  color: var(--text-secondary);
}

.p-timeout {
  color: var(--crit);
  font-weight: 600;
}

.p-loss {
  color: var(--text-muted);
}

.card-foot {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  color: var(--text-muted);
}

.uptime-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.foot-btns {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.card-action-btn {
  padding: 3px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 10.5px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.card-action-btn:hover,
.card-action-btn.primary {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
