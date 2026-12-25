<script setup lang="ts">
import type { ApiResponse, WorkItem } from '@portofa/shared';

useHead({ title: 'Koleksi Tersimpan | Portofa' });
const apiBase = useApiBase();
const { user, fetchMe } = useAuth();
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
      <h1>Koleksi Tersimpan</h1>
      <p>Daftar karya yang kamu tandai untuk dipelajari atau ditinjau ulang.</p>
    </div>

    <div v-if="loading" class="card empty">Memuat koleksi...</div>
    <div v-else-if="!user" class="card empty">
      <p>Masuk terlebih dahulu untuk melihat koleksi karya yang kamu simpan.</p>
      <NuxtLink to="/login" class="btn btn-primary">Masuk</NuxtLink>
    </div>
    <div v-else-if="works.length === 0" class="card empty">
      <p>Belum ada karya yang disimpan ke koleksi.</p>
      <NuxtLink to="/" class="btn btn-secondary">Jelajahi Karya</NuxtLink>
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
