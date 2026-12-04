<template>
  <div class="turnstile-gate-wrap">
    <div class="hud-panel turnstile-box">
      <div class="gate-badge mono">SECURITY PROTOCOL // TURNSTILE</div>
      <h2 class="gate-title">{{ t('turnstileTitle') }}</h2>
      <p class="gate-desc">
        {{ failed ? t('turnstileFailed') : t('turnstileDesc') }}
      </p>

      <div ref="widgetContainer" class="widget-slot"></div>

      <div v-if="verifying" class="verifying-hint mono">
        SYNCING ENCRYPTED CREDENTIAL...
      </div>

      <button v-if="failed" type="button" class="hud-btn hud-btn-primary" @click="mountWidget">
        {{ t('turnstileRetry') }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { useSiteConfig } from '../composables/useSiteConfig.js'
import { useTheme } from '../composables/useTheme.js'

const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

const { siteConfig, completeTurnstile } = useSiteConfig()
const { resolvedMode } = useTheme()
const { t } = useI18n()

const widgetContainer = ref(null)
const failed = ref(false)
const verifying = ref(false)
let widgetId = null
let scriptPromise = null

function loadScriptOnce() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  if (window.turnstile) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Failed to load Turnstile script'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

function cleanupWidget() {
  if (widgetId !== null && typeof window !== 'undefined' && window.turnstile) {
    try {
      window.turnstile.remove(widgetId)
    } catch {
      // ignore stale widget
    }
  }
  widgetId = null
  if (widgetContainer.value) {
    widgetContainer.value.innerHTML = ''
  }
}

async function mountWidget() {
  if (!siteConfig.turnstile_enabled || !siteConfig.turnstile_site_key) return
  failed.value = false
  verifying.value = false
  cleanupWidget()

  try {
    await loadScriptOnce()
    if (!widgetContainer.value || !window.turnstile) {
      failed.value = true
      return
    }
    widgetId = window.turnstile.render(widgetContainer.value, {
      sitekey: siteConfig.turnstile_site_key,
      theme: resolvedMode.value === 'light' ? 'light' : 'dark',
      callback: async (token) => {
        verifying.value = true
        try {
          const ok = await completeTurnstile(token)
          if (!ok) failed.value = true
        } catch {
          failed.value = true
        } finally {
          verifying.value = false
        }
      },
      'error-callback': () => {
        failed.value = true
      },
      'expired-callback': () => {
        failed.value = true
      }
    })
  } catch {
    failed.value = true
  }
}

onMounted(() => {
  mountWidget()
})

watch(() => siteConfig.turnstile_site_key, () => {
  mountWidget()
})

onBeforeUnmount(() => {
  cleanupWidget()
})
</script>

<style scoped>
.turnstile-gate-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 62vh;
  padding: 20px;
}

.turnstile-box {
  max-width: 460px;
  width: 100%;
  padding: 32px 26px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.gate-badge {
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--accent);
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--border-hud);
}

.gate-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 19px;
}

.gate-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--text-secondary);
}

.widget-slot {
  min-height: 70px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 6px 0;
}

.verifying-hint {
  font-size: 11.5px;
  color: var(--accent);
}
</style>
