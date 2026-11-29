<template>
  <div class="mermaid-block-wrapper">
    <div class="mermaid-toolbar">
      <button 
        type="button"
        class="mermaid-btn mermaid-copy-btn" 
        :class="{ copied }"
        @click="copyCode"
        :title="copied ? 'Skopiowano kod schematu!' : 'Kopiuj kod źródłowy Mermaid'"
      >
        <span class="icon">{{ copied ? '✓' : '📋' }}</span>
        <span class="text">{{ copied ? 'Skopiowano!' : 'Kopiuj Mermaid' }}</span>
      </button>
      <a 
        v-if="studioUrl"
        :href="studioUrl" 
        target="_blank" 
        rel="noopener noreferrer" 
        class="mermaid-btn mermaid-studio-link"
        title="Otwórz ten diagram w Mermaid Studio"
      >
        <span class="icon">🚀</span>
        <span class="text">Studio</span>
      </a>
    </div>
    <div class="mermaid-diagram-content">
      <OriginalMermaid :id="props.id" :graph="props.graph" :class="props.class" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useData } from 'vitepress';
import OriginalMermaid from 'vitepress-plugin-mermaid/Mermaid.vue';

const props = defineProps<{
  graph: string;
  id: string;
  class?: string;
}>();

const copied = ref(false);

// Adres studia pochodzi z `themeConfig.mermaidStudioUrl` (czyli z build-arg
// obrazu `brain-caddy`), a nie z kodu: ta sama dokumentacja jedzie do każdej
// instalacji. Brak wartości = brak przycisku, zamiast linku do nieistniejącej
// domeny (wcześniej był tu zaszyty `mermaid.example.com`).
const { theme } = useData();

const studioBase = computed(() => {
  const raw = (theme.value as Record<string, unknown>).mermaidStudioUrl;
  return typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
});

const studioUrl = computed(() => {
  if (!studioBase.value) return '';
  try {
    const raw = decodeURIComponent(props.graph);
    return `${studioBase.value}/#code=${encodeURIComponent(raw)}`;
  } catch (e) {
    return studioBase.value;
  }
});

const copyCode = async () => {
  try {
    const code = decodeURIComponent(props.graph);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(code);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch (err) {
    console.error('Błąd podczas kopiowania schematu Mermaid:', err);
  }
};
</script>

<style scoped>
.mermaid-block-wrapper {
  position: relative;
  margin: 1.5rem 0;
  padding: 2.2rem 1rem 1rem;
  background-color: var(--vp-c-bg-soft, #f6f6f7);
  border: 1px solid var(--vp-c-divider, rgba(60, 60, 67, 0.12));
  border-radius: 8px;
  overflow-x: auto;
  transition: border-color 0.2s ease;
}

.mermaid-block-wrapper:hover {
  border-color: var(--vp-c-brand-1, #3451b2);
}

.mermaid-toolbar {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  z-index: 10;
}

.mermaid-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--vp-c-text-2, rgba(60, 60, 67, 0.75));
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, rgba(60, 60, 67, 0.18));
  border-radius: 5px;
  cursor: pointer;
  text-decoration: none !important;
  transition: all 0.15s ease-in-out;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.mermaid-btn:hover {
  color: var(--vp-c-text-1, #213547);
  background: var(--vp-c-bg-mute, #f1f1f1);
  border-color: var(--vp-c-brand-1, #3451b2);
}

.mermaid-copy-btn.copied {
  color: #10b981 !important;
  border-color: #10b981 !important;
  background: rgba(16, 185, 129, 0.08) !important;
}

.mermaid-diagram-content {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100px;
}

.mermaid-diagram-content :deep(svg) {
  max-width: 100%;
  height: auto;
}
</style>
