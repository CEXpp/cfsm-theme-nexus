<template>
  <div v-if="visible" class="hud-modal-backdrop" @click.self="$emit('close')">
    <div class="hud-panel customizer-modal">
      <div class="modal-head">
        <div>
          <h3 class="modal-title">{{ t('customizerTitle') }}</h3>
          <p class="modal-sub">{{ t('customizerSubtitle') }}</p>
        </div>
        <button type="button" class="hud-btn mono" @click="$emit('close')">✕</button>
      </div>

      <!-- Energy Spectrum Presets -->
      <div class="opt-group">
        <label class="opt-label">{{ t('accentLabel') }}</label>
        <div class="preset-grid">
          <button
            v-for="preset in ACCENT_PRESETS"
            :key="preset.id"
            type="button"
            class="preset-chip"
            :class="{ active: themeOptions.accentPreset === preset.id }"
            @click="updateThemeOptionLocal({ accentPreset: preset.id })"
          >
            <span class="swatch" :style="{ background: preset.primary }"></span>
            <span>{{ lang === 'zh' ? preset.labelZh : preset.labelEn }}</span>
          </button>
        </div>
      </div>

      <!-- Default Fleet Layout -->
      <div class="opt-group">
        <label class="opt-label">{{ t('viewModeLabel') }}</label>
        <div class="seg-row">
          <button
            type="button"
            class="hud-btn"
            :class="{ active: themeOptions.viewMode === 'holo-grid' }"
            @click="updateThemeOptionLocal({ viewMode: 'holo-grid' })"
          >
            {{ t('viewHolo') }}
          </button>
          <button
            type="button"
            class="hud-btn"
            :class="{ active: themeOptions.viewMode === 'orbital-ring' }"
            @click="updateThemeOptionLocal({ viewMode: 'orbital-ring' })"
          >
            {{ t('viewRing') }}
          </button>
          <button
            type="button"
            class="hud-btn"
            :class="{ active: themeOptions.viewMode === 'tactical-matrix' }"
            @click="updateThemeOptionLocal({ viewMode: 'tactical-matrix' })"
          >
            {{ t('viewMatrix') }}
          </button>
        </div>
      </div>

      <!-- Card Density -->
      <div class="opt-group">
        <label class="opt-label">{{ t('densityLabel') }}</label>
        <div class="seg-row">
          <button
            type="button"
            class="hud-btn"
            :class="{ active: themeOptions.cardDensity === 'standard' }"
            @click="updateThemeOptionLocal({ cardDensity: 'standard' })"
          >
            {{ t('densityStandard') }}
          </button>
          <button
            type="button"
            class="hud-btn"
            :class="{ active: themeOptions.cardDensity === 'compact' }"
            @click="updateThemeOptionLocal({ cardDensity: 'compact' })"
          >
            {{ t('densityCompact') }}
          </button>
        </div>
      </div>

      <!-- Glass Surface Opacity -->
      <div class="opt-group">
        <div class="slider-head">
          <label class="opt-label">{{ t('glassAlphaLabel') }}</label>
          <span class="mono slider-val">{{ themeOptions.surfaceGlassAlpha }}%</span>
        </div>
        <input
          type="range"
          min="45"
          max="98"
          step="1"
          :value="themeOptions.surfaceGlassAlpha"
          class="hud-slider"
          @input="updateThemeOptionLocal({ surfaceGlassAlpha: Number($event.target.value) })"
        />
      </div>

      <!-- Feature Switches -->
      <div class="opt-toggles">
        <label class="toggle-row">
          <span>{{ t('hudGridLabel') }}</span>
          <input
            type="checkbox"
            :checked="themeOptions.showHudGrid"
            @change="updateThemeOptionLocal({ showHudGrid: $event.target.checked })"
          />
        </label>
        <label class="toggle-row">
          <span>{{ t('sparklineLabel') }}</span>
          <input
            type="checkbox"
            :checked="themeOptions.showCarrierSparkline"
            @change="updateThemeOptionLocal({ showCarrierSparkline: $event.target.checked })"
          />
        </label>
        <label class="toggle-row">
          <span>{{ t('quickDrawerLabel') }}</span>
          <input
            type="checkbox"
            :checked="themeOptions.showQuickPreview"
            @change="updateThemeOptionLocal({ showQuickPreview: $event.target.checked })"
          />
        </label>
      </div>

      <div class="modal-foot">
        <div v-if="feedbackMsg" class="feedback-text mono" :class="{ isError: feedbackError }">
          {{ feedbackMsg }}
        </div>

        <template v-if="siteConfig.authorization">
          <button
            type="button"
            class="hud-btn hud-btn-primary full-btn"
            :disabled="saving"
            @click="handleSave"
          >
            {{ saving ? t('savingCloud') : t('saveCloudBtn') }}
          </button>
        </template>
        <template v-else>
          <div class="anon-hint">
            <span>{{ t('loginToPersist') }}</span>
            <a :href="adminHref" class="hud-btn hud-btn-primary">{{ t('goLogin') }}</a>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { useSiteConfig } from '../composables/useSiteConfig.js'
import { ACCENT_PRESETS } from '../composables/useTheme.js'
import { getAdminEntryUrl } from '../utils/config.js'

defineProps({
  visible: { type: Boolean, default: false }
})

defineEmits(['close'])

const { siteConfig, themeOptions, updateThemeOptionLocal, saveThemeOptionsToCloud } = useSiteConfig()
const { lang, t } = useI18n()

const saving = ref(false)
const feedbackMsg = ref('')
const feedbackError = ref(false)

const adminHref = computed(() => getAdminEntryUrl(siteConfig.primaryBaseUrl))

async function handleSave() {
  saving.value = true
  feedbackMsg.value = ''
  feedbackError.value = false
  try {
    await saveThemeOptionsToCloud()
    feedbackMsg.value = t('savedSuccess')
  } catch (err) {
    feedbackError.value = true
    feedbackMsg.value = err?.message || 'Save failed'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.customizer-modal {
  max-width: 540px;
  width: 100%;
  padding: 22px 24px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 18px;
}

.modal-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 16.5px;
}

.modal-sub {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--text-secondary);
}

.opt-group {
  margin-bottom: 16px;
}

.opt-label {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.preset-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-elevated-rgb), 0.7);
  color: var(--text-primary);
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.preset-chip.active {
  border-color: var(--accent);
  box-shadow: 0 0 12px -3px var(--accent-glow);
}

.swatch {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}

.seg-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.slider-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.slider-val {
  font-size: 12px;
  color: var(--accent);
}

.hud-slider {
  width: 100%;
  accent-color: var(--accent);
}

.opt-toggles {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 0;
  border-top: 1px solid var(--border-subtle);
  border-bottom: 1px solid var(--border-subtle);
}

.toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 13.5px;
  cursor: pointer;
}

.toggle-row input {
  width: 16px;
  height: 16px;
  accent-color: var(--accent);
}

.modal-foot {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.full-btn {
  width: 100%;
  height: 38px;
}

.feedback-text {
  font-size: 12px;
  color: var(--ok);
}

.feedback-text.isError {
  color: var(--crit);
}

.anon-hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  color: var(--text-secondary);
}
</style>
