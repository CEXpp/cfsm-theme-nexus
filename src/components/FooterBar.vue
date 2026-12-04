<template>
  <footer class="nexus-footer mono">
    <div class="footer-line">
      <span class="footer-tag">NEXUS // ORBITAL HUD</span>
      <span class="footer-sep">·</span>
      <a
        href="https://github.com/huilang-me/CF-Server-Monitor/"
        target="_blank"
        rel="noopener noreferrer"
        class="powered-link"
        :title="versionTitle"
      >
        Powered by CF Server Monitor
      </a>
      <span v-if="siteConfig.version" class="version-pill">{{ siteConfig.version }}</span>
    </div>
  </footer>
</template>

<script setup>
import { computed } from 'vue'
import { useSiteConfig } from '../composables/useSiteConfig.js'

const { siteConfig } = useSiteConfig()

const versionTitle = computed(() =>
  siteConfig.version ? `CF-Server-Monitor ${siteConfig.version}` : 'CF-Server-Monitor'
)
</script>

<style scoped>
.nexus-footer {
  margin-top: auto;
  padding: 28px 12px 8px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

.footer-line {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 18px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: rgba(var(--bg-surface-rgb), 0.62);
  backdrop-filter: blur(10px);
}

.footer-tag {
  letter-spacing: 0.1em;
  color: var(--text-secondary);
}

.powered-link {
  color: var(--accent);
  text-decoration: none;
  font-weight: 600;
  transition: opacity 0.18s ease;
}

.powered-link:hover {
  opacity: 0.82;
  text-decoration: underline;
}

.version-pill {
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  color: var(--text-secondary);
  border: 1px solid var(--border-subtle);
}
</style>
