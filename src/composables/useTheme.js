import { computed, ref } from 'vue'

export const ACCENT_PRESETS = Object.freeze([
  { id: 'cyber-cyan', labelZh: '电光青', labelEn: 'Cyber Cyan', primary: '#00f0ff', secondary: '#7c3aed', glow: 'rgba(0, 240, 255, 0.32)' },
  { id: 'quantum-violet', labelZh: '量子紫', labelEn: 'Quantum Violet', primary: '#a855f7', secondary: '#06b6d4', glow: 'rgba(168, 85, 247, 0.34)' },
  { id: 'emerald-matrix', labelZh: '矩阵绿', labelEn: 'Matrix Emerald', primary: '#10f5a0', secondary: '#0ea5e9', glow: 'rgba(16, 245, 160, 0.30)' },
  { id: 'solar-amber', labelZh: '星冕金', labelEn: 'Solar Amber', primary: '#ffb020', secondary: '#f97316', glow: 'rgba(255, 176, 32, 0.32)' },
  { id: 'crimson-nova', labelZh: '超新星红', labelEn: 'Crimson Nova', primary: '#ff3366', secondary: '#8b5cf6', glow: 'rgba(255, 51, 102, 0.32)' }
])

const themePreference = ref('auto') // 'auto' | 'dark' | 'light'
const resolvedMode = ref('dark')    // 'dark' | 'light'
let mediaQuery = null

function getSystemDark() {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  }
  return true
}

function syncDomAppearance() {
  const mode = themePreference.value === 'auto'
    ? (getSystemDark() ? 'dark' : 'light')
    : themePreference.value
  resolvedMode.value = mode
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', mode)
    document.body.classList.toggle('light-mode', mode === 'light')
    document.body.classList.toggle('dark-mode', mode === 'dark')
  }
}

export function applyConfigPreferredTheme(preferred = 'auto') {
  const norm = String(preferred || 'auto').trim().toLowerCase()
  themePreference.value = norm === 'light' || norm === 'dark' ? norm : 'auto'
  syncDomAppearance()

  if (!mediaQuery && typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = () => {
      if (themePreference.value === 'auto') syncDomAppearance()
    }
    if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', listener)
  }
}

export function applyAccentAndGlass(accentId = 'cyber-cyan', glassAlpha = 82) {
  if (typeof document === 'undefined') return
  const preset = ACCENT_PRESETS.find((p) => p.id === accentId) || ACCENT_PRESETS[0]
  const root = document.documentElement
  root.style.setProperty('--accent', preset.primary)
  root.style.setProperty('--accent-2', preset.secondary)
  root.style.setProperty('--accent-glow', preset.glow)
  const clampedAlpha = Math.min(98, Math.max(45, Number(glassAlpha) || 82))
  root.style.setProperty('--hud-alpha', (clampedAlpha / 100).toFixed(2))
}

export function useTheme() {
  const setThemeMode = (mode) => {
    themePreference.value = mode === 'light' || mode === 'dark' ? mode : 'auto'
    syncDomAppearance()
  }

  const cycleThemeMode = () => {
    const order = ['dark', 'light', 'auto']
    const idx = order.indexOf(themePreference.value)
    setThemeMode(order[(idx + 1) % order.length])
  }

  return {
    themePreference: computed(() => themePreference.value),
    resolvedMode: computed(() => resolvedMode.value),
    setThemeMode,
    cycleThemeMode
  }
}
