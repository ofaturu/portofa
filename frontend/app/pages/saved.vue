<script setup lang="ts">
import type { ApiResponse, WorkItem } from '@portofa/shared';

const apiBase = useApiBase();
const { user, fetchMe } = useAuth();
const { t } = useLocale();
useHead({ title: computed(() => `${t('Koleksi Tersimpan', 'Saved Collection')} | Portofa`) });
const works = ref<WorkItem[]>([]);
const loading = ref(true);

async function loadSaved() {
  loading.value = true;
  try {
    if (!user.value) await fetchMe();
    if (!user.value) {
      works.value = [];
      return;
    }
    const res = await $fetch<ApiResponse<WorkItem[]>>(`${apiBase}/works`, {
      query: { bookmarked: 'true' },
      credentials: 'include',
    });
    works.value = res.data || [];
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void loadSaved();
});
</script>

<template>
  <div class="container saved-page">
    <div class="head">
      <h1>{{ t('Koleksi Tersimpan', 'Saved Collection') }}</h1>
      <p>{{ t('Daftar karya yang kamu tandai untuk dipelajari atau ditinjau ulang.', 'Works you have bookmarked to revisit or study later.') }}</p>
    </div>

    <div v-if="loading" class="card empty">{{ t('Memuat koleksi...', 'Loading saved works...') }}</div>
    <div v-else-if="!user" class="card empty">
      <p>{{ t('Masuk terlebih dahulu untuk melihat koleksi karya yang kamu simpan.', 'Sign in to view your saved works.') }}</p>
      <NuxtLink to="/login" class="btn btn-primary">{{ t('Masuk', 'Sign In') }}</NuxtLink>
    </div>
    <div v-else-if="works.length === 0" class="card empty">
      <p>{{ t('Belum ada karya yang disimpan ke koleksi.', 'No saved works yet.') }}</p>
      <NuxtLink to="/" class="btn btn-secondary">{{ t('Jelajahi Karya', 'Explore Works') }}</NuxtLink>
    </div>
    <div v-else class="grid">
      <WorkCard v-for="work in works" :key="work.id" :work="work" />
    </div>
  </div>
</template>

<style scoped>
.saved-page {
  padding-top: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-xl);
}
.head h1 {
  font-size: 32px;
  letter-spacing: -0.04em;
  margin-bottom: var(--s-xs);
}
.empty {
  background: var(--surface);
  padding: var(--s-2xl);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--s-md);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: var(--s-xl);
}
</style>
