<template>
  <header class="hud-panel holo-header">
    <div class="brand-cluster" @click="goHome" role="button" tabindex="0">
      <div class="reactor-emblem" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="38" height="38">
          <polygon
            points="24,3 43,13.5 43,34.5 24,45 5,34.5 5,13.5"
            fill="none"
            stroke="var(--accent)"
            stroke-width="2"
          />
          <circle cx="24" cy="24" r="10" fill="none" stroke="var(--accent-2)" stroke-width="1.8" stroke-dasharray="4 3" />
          <circle cx="24" cy="24" r="4" fill="var(--accent)" />
        </svg>
      </div>
      <div class="brand-titles">
        <div class="brand-main">{{ displayTitle }}</div>
        <div class="brand-sub mono">
          <span>{{ t('hudSubtitle') }}</span>
          <span v-if="hasWorkerUpdate" class="update-chip" :title="`${siteConfig.version} → ${siteConfig.last_workers_version}`">
            ↑ {{ t('workerUpdateAvail') }} {{ siteConfig.last_workers_version }}
          </span>
        </div>
      </div>
    </div>

    <div class="header-actions">
      <!-- Live WebSocket Telemetry Stream Badge -->
      <div class="ws-badge mono" :class="`ws-${streamState}`">
        <span class="ws-indicator"></span>
        <span>{{ streamLabel }}</span>
        <button
          v-if="showResumeBtn"
          type="button"
          class="ws-resume-btn"
          @click="$emit('resume-stream')"
        >
          {{ t('reconnectBtn') }}
        </button>
      </div>

      <!-- Theme Customizer (theme_options) -->
      <button type="button" class="hud-btn" @click="$emit('open-customizer')" :title="t('themeHudConfig')">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
        <span class="hide-sm">{{ t('themeHudConfig') }}</span>
      </button>

      <!-- Dark / Light / Auto Toggle -->
      <button type="button" class="hud-btn mono" @click="cycleThemeMode" :title="themeModeLabel">
        <span v-if="themePreference === 'dark'">◐ DARK</span>
        <span v-else-if="themePreference === 'light'">☀ LIGHT</span>
        <span v-else>◈ AUTO</span>
      </button>

      <!-- Language Toggle -->
      <button type="button" class="hud-btn mono" @click="toggleLang">
        {{ lang === 'zh' ? 'EN' : '中文' }}
      </button>

      <!-- Admin Entry strictly jumping to /admin#/admin -->
      <a class="hud-btn hud-btn-primary" :href="adminHref">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="11" width="18" height="11" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span class="hide-sm">{{ t('adminConsole') }}</span>
      </a>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '../composables/useI18n.js'
import { useSiteConfig } from '../composables/useSiteConfig.js'
import { useTheme } from '../composables/useTheme.js'
import { getAdminEntryUrl } from '../utils/config.js'

const props = defineProps({
  streamState: { type: String, default: 'idle' },
  reconnectAttempt: { type: Number, default: 0 },
  showResumeBtn: { type: Boolean, default: false }
})

defineEmits(['open-customizer', 'resume-stream'])

const router = useRouter()
const { siteConfig } = useSiteConfig()
const { lang, toggleLang, t } = useI18n()
const { themePreference, cycleThemeMode } = useTheme()

const displayTitle = computed(() => {
  if (siteConfig.site_title) return siteConfig.site_title
  if (typeof document !== 'undefined' && document.title) return document.title
  return 'CF Server Monitor'
})

const hasWorkerUpdate = computed(() => {
  return Boolean(
    siteConfig.authorization &&
    siteConfig.version &&
    siteConfig.last_workers_version &&
    siteConfig.version !== siteConfig.last_workers_version
  )
})

const adminHref = computed(() => getAdminEntryUrl(siteConfig.primaryBaseUrl))

const themeModeLabel = computed(() => {
  if (themePreference.value === 'dark') return t('themeDark')
  if (themePreference.value === 'light') return t('themeLight')
  return t('themeAuto')
})

const streamLabel = computed(() => {
  switch (props.streamState) {
    case 'live':
      return t('liveStream')
    case 'reconnecting':
      return `${t('reconnecting')} #${props.reconnectAttempt || 1}`
    case 'paused':
      return t('streamPaused')
    case 'connecting':
      return t('connecting')
    case 'disconnected':
      return t('disconnected')
    default:
      return 'STANDBY'
  }
})

function goHome() {
  router.push('/')
}
</script>

<style scoped>
.holo-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.brand-cluster {
  display: flex;
  align-items: center;
  gap: 13px;
  cursor: pointer;
  user-select: none;
}

.reactor-emblem {
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 0 10px var(--accent-glow));
}

.brand-main {
  font-family: var(--font-display);
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--text-primary);
}

.brand-sub {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--text-secondary);
  margin-top: 2px;
}

.update-chip {
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  letter-spacing: 0.03em;
  color: var(--warn);
  border: 1px solid color-mix(in srgb, var(--warn) 45%, transparent);
  background: color-mix(in srgb, var(--warn) 12%, transparent);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ws-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-elevated-rgb), 0.72);
}

.ws-indicator {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-muted);
}

.ws-live {
  color: var(--ok);
  border-color: color-mix(in srgb, var(--ok) 38%, transparent);
}
.ws-live .ws-indicator {
  background: var(--ok);
  box-shadow: 0 0 9px var(--ok);
}

.ws-connecting,
.ws-reconnecting {
  color: var(--warn);
  border-color: color-mix(in srgb, var(--warn) 40%, transparent);
}
.ws-connecting .ws-indicator,
.ws-reconnecting .ws-indicator {
  background: var(--warn);
  box-shadow: 0 0 9px var(--warn);
}

.ws-paused,
.ws-disconnected {
  color: var(--text-secondary);
}

.ws-resume-btn {
  margin-left: 4px;
  padding: 2px 8px;
  border-radius: 5px;
  border: 1px solid var(--accent);
  background: transparent;
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: 10.5px;
  cursor: pointer;
}

@media (max-width: 640px) {
  .hide-sm {
    display: none;
  }
  .brand-main {
    font-size: 16px;
  }
}
</style>
