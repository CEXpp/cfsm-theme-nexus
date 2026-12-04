<template>
  <div>
    <!-- Optional Holographic Coordinate Grid & Scanline FX -->
    <template v-if="themeOptions.showHudGrid">
      <div class="nexus-backdrop" aria-hidden="true"></div>
      <div class="nexus-scanline" aria-hidden="true"></div>
    </template>

    <div class="nexus-shell">
      <HoloHeader
        :stream-state="headerStreamState"
        :reconnect-attempt="reconnectAttemptCount"
        :show-resume-btn="isDashboardRoute && wsPausedByTimeout"
        @open-customizer="customizerOpen = true"
        @resume-stream="manualResumeStream"
      />

      <!-- Explicit Boot Error Display (Never silent redirect on failure) -->
      <div v-if="configError" class="hud-panel boot-panel error">
        <div class="mono boot-err">CORE CONFIG LOAD FAILED (/api/config)</div>
        <p>{{ configError }}</p>
        <button type="button" class="hud-btn hud-btn-primary" @click="bootApp">
          {{ t('retryLoad') }}
        </button>
      </div>

      <div v-else-if="!configReady" class="hud-panel boot-panel mono">
        <div class="boot-spinner"></div>
        <div>{{ t('loadingConfig') }}</div>
      </div>

      <!-- Global Turnstile Gate (Rendered ONLY when turnstile_enabled === true and unverified) -->
      <TurnstileGate v-else-if="turnstileGateOpen" />

      <!-- Active Route View (/ or /server/:id) -->
      <router-view v-else />

      <ThemeCustomizerModal
        :visible="customizerOpen"
        @close="customizerOpen = false"
      />

      <FooterBar />
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import FooterBar from './components/FooterBar.vue'
import HoloHeader from './components/HoloHeader.vue'
import ThemeCustomizerModal from './components/ThemeCustomizerModal.vue'
import TurnstileGate from './components/TurnstileGate.vue'
import { useI18n } from './composables/useI18n.js'
import { useSiteConfig } from './composables/useSiteConfig.js'
import { useTelemetryStore } from './composables/useTelemetryStore.js'

const route = useRoute()
const { t } = useI18n()
const {
  themeOptions,
  configReady,
  configError,
  turnstileGateOpen,
  initConfig
} = useSiteConfig()

const {
  wsStatus,
  reconnectAttemptCount,
  wsPausedByTimeout,
  manualResumeStream
} = useTelemetryStore()

const customizerOpen = ref(false)

const isDashboardRoute = computed(() => route.name === 'dashboard')
const headerStreamState = computed(() => (isDashboardRoute.value ? wsStatus.value : 'live'))

async function bootApp() {
  try {
    await initConfig()
  } catch {
    // configError reactive state surfaces error directly in UI
  }
}

onMounted(() => {
  bootApp()
})
</script>

<style scoped>
.boot-panel {
  margin: 40px auto;
  max-width: 520px;
  width: 100%;
  padding: 38px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  color: var(--text-secondary);
}

.boot-panel.error .boot-err {
  color: var(--crit);
  font-weight: 700;
  letter-spacing: 0.1em;
}

.boot-spinner {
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
</style>
