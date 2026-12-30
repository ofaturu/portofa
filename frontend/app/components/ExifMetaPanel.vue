<script setup lang="ts">
import type { WorkCategory } from '@portofa/shared';

const props = defineProps<{
  category: WorkCategory;
  metadata: Record<string, string | number | boolean | string[]>;
}>();

const { t } = useLocale();

const entries = computed(() =>
  Object.entries(props.metadata || {}).map(([key, val]) => ({
    key,
    value: Array.isArray(val) ? val.join(', ') : String(val),
  })),
);

const panelTitle = computed(() =>
  props.category === 'photography'
    ? t('Info Kamera & EXIF (GPS Strip Aktif)', 'Camera & EXIF Info (GPS Stripped)')
    : t('Metadata Teknis', 'Technical Details'),
);
</script>

<template>
  <div class="exif-panel">
    <div class="panel-head">
      <h3>{{ panelTitle }}</h3>
      <span v-if="category === 'photography'" class="mono exif-badge">EXIF</span>
    </div>

    <dl v-if="entries.length" class="kv-grid">
      <div v-for="item in entries" :key="item.key" class="kv-item">
        <dt class="kv-key">{{ item.key }}</dt>
        <dd class="kv-val mono">{{ item.value }}</dd>
      </div>
    </dl>
    <p v-else class="empty-meta">{{ t('Tidak ada metadata teknis tambahan.', 'No additional technical metadata.') }}</p>
  </div>
</template>

<style scoped>
.exif-panel {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}

.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
}

.panel-head h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--heading);
}

.exif-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: var(--r-full);
  background: var(--bg);
  color: var(--primary-hover);
  box-shadow: var(--elev-low);
}

.kv-grid {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}

.kv-item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--s-md);
  padding: var(--s-xs) var(--s-sm);
  border-radius: var(--r-sm);
  background: var(--bg);
  box-shadow: var(--elev-low);
}

.kv-key {
  font-size: 12px;
  color: var(--text-muted);
}

.kv-val {
  font-size: 12px;
  color: var(--heading);
  text-align: right;
  word-break: break-word;
}

.empty-meta {
  font-size: 12.5px;
  color: var(--text-muted);
}
</style>
