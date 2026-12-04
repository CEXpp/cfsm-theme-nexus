import { reactive, ref } from 'vue'
import { exchangeTurnstileToken, fetchSiteConfigOnce, postThemeOptions } from '../utils/api.js'
import { getTurnstileVerified, redirectToAdminLogin, TURNSTILE_INVALID_EVENT } from '../utils/http.js'
import { applyConfigLanguage } from './useI18n.js'
import { ACCENT_PRESETS, applyAccentAndGlass, applyConfigPreferredTheme } from './useTheme.js'

export const DEFAULT_THEME_OPTIONS = Object.freeze({
  accentPreset: 'cyber-cyan',
  viewMode: 'holo-grid',       // 'holo-grid' | 'orbital-ring' | 'tactical-matrix'
  cardDensity: 'standard',     // 'standard' | 'compact'
  surfaceGlassAlpha: 82,       // 45 - 98
  showHudGrid: true,
  showCarrierSparkline: true,
  showQuickPreview: true
})

function sanitizeThemeOptions(raw = {}) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const validAccent = ACCENT_PRESETS.some((p) => p.id === src.accentPreset)
    ? src.accentPreset
    : DEFAULT_THEME_OPTIONS.accentPreset
  const validView = ['holo-grid', 'orbital-ring', 'tactical-matrix'].includes(src.viewMode)
    ? src.viewMode
    : DEFAULT_THEME_OPTIONS.viewMode
  const validDensity = ['standard', 'compact'].includes(src.cardDensity)
    ? src.cardDensity
    : DEFAULT_THEME_OPTIONS.cardDensity
  const alpha = Number(src.surfaceGlassAlpha)

  return {
    accentPreset: validAccent,
    viewMode: validView,
    cardDensity: validDensity,
    surfaceGlassAlpha: Number.isFinite(alpha) ? Math.min(98, Math.max(45, Math.round(alpha))) : DEFAULT_THEME_OPTIONS.surfaceGlassAlpha,
    showHudGrid: src.showHudGrid !== false,
    showCarrierSparkline: src.showCarrierSparkline !== false,
    showQuickPreview: src.showQuickPreview !== false
  }
}

const siteConfig = reactive({
  version: '',
  last_workers_version: null,
  last_agent_version: null,
  is_public: true,
  authorization: false,
  turnstile_enabled: false,
  turnstile_site_key: '',
  custom_ct_name: '电信',
  custom_cu_name: '联通',
  custom_cm_name: '移动',
  custom_bd_name: 'BGP',
  node_1_name: 'Node 1',
  node_2_name: 'Node 2',
  node_3_name: 'Node 3',
  node_4_name: 'Node 4',
  site_title: '',
  preferred_theme: 'auto',
  default_language: 'auto',
  verified: true,
  frontend_ws_timeout_minutes: 0,
  long_history_points: 120,
  latency_window: { points: 20, hours: 2 },
  primaryBaseUrl: ''
})

const themeOptions = reactive({ ...DEFAULT_THEME_OPTIONS })
const configReady = ref(false)
const configError = ref('')
const turnstileGateOpen = ref(false)

let listenerBound = false

function bindTurnstileInvalidListener() {
  if (listenerBound || typeof window === 'undefined') return
  listenerBound = true
  window.addEventListener(TURNSTILE_INVALID_EVENT, () => {
    if (siteConfig.turnstile_enabled && siteConfig.turnstile_site_key) {
      siteConfig.verified = false
      turnstileGateOpen.value = true
    }
  })
}

export function useSiteConfig() {
  bindTurnstileInvalidListener()

  const initConfig = async () => {
    if (configReady.value) return siteConfig
    configError.value = ''
    try {
      const cfg = await fetchSiteConfigOnce()
      Object.assign(siteConfig, cfg)

      // Respect site_title, preferred_theme, default_language from backend
      if (cfg.site_title && typeof document !== 'undefined') {
        document.title = cfg.site_title
      }
      applyConfigPreferredTheme(cfg.preferred_theme)
      applyConfigLanguage(cfg.default_language)

      const mergedOpts = sanitizeThemeOptions(cfg.theme_options)
      Object.assign(themeOptions, mergedOpts)
      applyAccentAndGlass(themeOptions.accentPreset, themeOptions.surfaceGlassAlpha)

      // Private site check: if not public and not logged in, jump directly to /admin#/admin
      if (!cfg.is_public && !cfg.authorization) {
        redirectToAdminLogin(cfg.primaryBaseUrl)
        return siteConfig
      }

      // Turnstile check: only block if turnstile_enabled === true and not yet verified
      const hasVerifiedToken = cfg.verified || Boolean(getTurnstileVerified(cfg.primaryBaseUrl))
      if (cfg.turnstile_enabled && cfg.turnstile_site_key && !hasVerifiedToken) {
        turnstileGateOpen.value = true
      } else {
        turnstileGateOpen.value = false
      }

      configReady.value = true
      return siteConfig
    } catch (err) {
      configError.value = err?.message || 'Failed to load /api/config'
      throw err
    }
  }

  const completeTurnstile = async (token) => {
    const ok = await exchangeTurnstileToken(token, siteConfig.primaryBaseUrl)
    if (ok) {
      siteConfig.verified = true
      turnstileGateOpen.value = false
    }
    return ok
  }

  const updateThemeOptionLocal = (patch) => {
    const next = sanitizeThemeOptions({ ...themeOptions, ...patch })
    Object.assign(themeOptions, next)
    applyAccentAndGlass(themeOptions.accentPreset, themeOptions.surfaceGlassAlpha)
  }

  const saveThemeOptionsToCloud = async () => {
    const payload = sanitizeThemeOptions({ ...themeOptions })
    const saved = await postThemeOptions(payload)
    const clean = sanitizeThemeOptions(saved)
    Object.assign(themeOptions, clean)
    applyAccentAndGlass(themeOptions.accentPreset, themeOptions.surfaceGlassAlpha)
    return clean
  }

  return {
    siteConfig,
    themeOptions,
    configReady,
    configError,
    turnstileGateOpen,
    initConfig,
    completeTurnstile,
    updateThemeOptionLocal,
    saveThemeOptionsToCloud
  }
}
