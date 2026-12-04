<template>
  <div v-if="visible" class="hud-modal-backdrop" role="dialog" aria-modal="true">
    <div class="hud-panel timeout-dialog">
      <div class="dialog-tag mono">QUOTA SAFEGUARD // WS TIMEOUT</div>
      <h3 class="dialog-title">{{ t('wsTimeoutTitle') }}</h3>
      <p class="dialog-desc">
        {{ t('wsTimeoutDesc', { min: minutes }) }}
      </p>
      <div class="dialog-actions">
        <button type="button" class="hud-btn" @click="$emit('stay-static')">
          {{ t('wsStayStatic') }}
        </button>
        <button type="button" class="hud-btn hud-btn-primary" @click="$emit('continue')">
          {{ t('wsContinue') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from '../composables/useI18n.js'

defineProps({
  visible: { type: Boolean, default: false },
  minutes: { type: Number, default: 20 }
})

defineEmits(['continue', 'stay-static'])

const { t } = useI18n()
</script>

<style scoped>
.timeout-dialog {
  max-width: 450px;
  width: 100%;
  padding: 26px 24px;
}

.dialog-tag {
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--warn);
  margin-bottom: 8px;
}

.dialog-title {
  margin: 0 0 10px;
  font-family: var(--font-display);
  font-size: 17px;
}

.dialog-desc {
  margin: 0 0 20px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
