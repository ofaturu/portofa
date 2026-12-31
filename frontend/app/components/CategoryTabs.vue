<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse, type CategoryMeta } from '@portofa/shared';

defineProps<{
  selectedCategory: string;
  searchQuery: string;
  sortBy: 'trending' | 'latest' | 'top';
}>();

const { t } = useLocale();
const apiBase = useApiBase();
const { data: catRes } = await useAsyncData('portofa-categories', () =>
  $fetch<ApiResponse<CategoryMeta[]>>(`${apiBase}/categories`),
);
const categories = computed(() => (catRes.value?.data?.length ? catRes.value.data : CATEGORY_LIST));

const emit = defineEmits<{
  'update:selectedCategory': [value: string];
  'update:searchQuery': [value: string];
  'update:sortBy': [value: 'trending' | 'latest' | 'top'];
  submit: [];
}>();

const sortOptions = computed(() => [
  { label: 'Trending', value: 'trending' },
  { label: t('Terbaru', 'Latest'), value: 'latest' },
  { label: t('Upvote Terbanyak', 'Most Upvoted'), value: 'top' },
]);
</script>

<template>
  <div class="toolbar">
    <div class="pills" role="tablist" aria-label="Filter kategori karya">
      <button
        type="button"
        role="tab"
        class="pill"
        :class="{ active: selectedCategory === 'all' }"
        :aria-selected="selectedCategory === 'all'"
        @click="emit('update:selectedCategory', 'all')"
      >
        {{ t('Semua', 'All') }}
      </button>
      <button
        v-for="cat in categories"
        :key="cat.slug"
        type="button"
        role="tab"
        class="pill"
        :class="{ active: selectedCategory === cat.slug }"
        :aria-selected="selectedCategory === cat.slug"
        @click="emit('update:selectedCategory', cat.slug)"
      >
        {{ cat.shortLabel }}
      </button>
    </div>

    <form class="controls" @submit.prevent="emit('submit')">
      <input
        :value="searchQuery"
        type="search"
        :placeholder="t('Cari judul, tag, kreator...', 'Search by title, tag, or creator...')"
        :aria-label="t('Cari karya', 'Search works')"
        class="input search-input"
        @input="emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
      />
      <CustomSelect
        :model-value="sortBy"
        :options="sortOptions"
        :aria-label="t('Urutkan karya', 'Sort works')"
        compact
        @update:model-value="emit('update:sortBy', $event as 'trending' | 'latest' | 'top')"
      />
      <button type="submit" class="btn btn-secondary btn-sm">{{ t('Cari', 'Search') }}</button>
    </form>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-lg);
  flex-wrap: wrap;
  margin-bottom: var(--s-xl);
}

.pills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-sm);
}

.pill {
  height: 36px;
  padding: 0 15px;
  border: 0;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 500;
  transition: background-color 0.2s ease, color 0.2s ease, transform 0.15s var(--ease-fluid);
}

.pill:hover {
  color: var(--heading);
  background: var(--surface-hover);
}

.pill.active {
  background: var(--btn-primary-bg);
  color: var(--btn-primary-fg);
}

.controls {
  display: flex;
  gap: var(--s-sm);
  flex-wrap: nowrap;
  align-items: center;
}

.search-input {
  width: clamp(190px, 20vw, 280px);
  height: 36px;
  flex: 1 1 200px;
}

.btn-sm {
  height: 36px;
  padding: 0 var(--s-lg);
}

.select {
  cursor: pointer;
}

@media (max-width: 640px) {
  .controls {
    width: 100%;
    flex-wrap: wrap;
  }
  .search-input {
    width: 100%;
    flex: 1 1 100%;
    min-height: 44px;
  }
  .pill,
  .btn-sm {
    min-height: 44px;
  }
}
</style>
