<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse, type WorkCategory, type WorkItem } from '@portofa/shared';

useHead({ title: 'Karya Saya | Portofa' });
const apiBase = useApiBase();
const { user, fetchMe } = useAuth();

const works = ref<WorkItem[]>([]);
const loading = ref(true);
const editingId = ref<string | null>(null);
const editTitle = ref('');
const editSummary = ref('');
const editDescription = ref('');
const editCategory = ref<WorkCategory>('web-software-iot');
const saving = ref(false);
const notice = ref('');
const errorMsg = ref('');

async function loadMine() {
  loading.value = true;
  try {
    if (!user.value) await fetchMe();
    if (!user.value) {
      works.value = [];
      return;
    }
    const res = await $fetch<ApiResponse<WorkItem[]>>(`${apiBase}/works`, {
      query: { mine: 'true' },
      credentials: 'include',
    });
    works.value = res.data || [];
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void loadMine();
});

function startEdit(w: WorkItem) {
  editingId.value = w.id;
  editTitle.value = w.title;
  editSummary.value = w.summary;
  editDescription.value = w.description;
  editCategory.value = w.category;
  notice.value = '';
  errorMsg.value = '';
}

async function saveEdit(id: string) {
  saving.value = true;
  errorMsg.value = '';
  try {
    await $fetch(`${apiBase}/works/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      body: {
        title: editTitle.value.trim(),
        summary: editSummary.value.trim(),
        description: editDescription.value.trim(),
        category: editCategory.value,
      },
    });
    editingId.value = null;
    notice.value = 'Perubahan karya berhasil disimpan.';
    await loadMine();
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Gagal menyimpan perubahan.';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="container my-works-page">
    <div class="head-row">
      <div>
        <h1>Karya Saya</h1>
        <p class="subtitle">Kelola dan perbarui karya yang pernah kamu publikasikan di Portofa.</p>
      </div>
      <NuxtLink to="/submit" class="btn btn-primary">Publikasikan Karya</NuxtLink>
    </div>

    <div v-if="notice" class="alert ok" role="status">{{ notice }}</div>
    <div v-if="errorMsg" class="alert error" role="alert">{{ errorMsg }}</div>

    <div v-if="loading" class="card empty">Memuat karya kamu...</div>
    <div v-else-if="!user" class="card empty">
      <p>Masuk terlebih dahulu untuk melihat dan mengelola karya milikmu.</p>
      <NuxtLink to="/login" class="btn btn-primary">Masuk</NuxtLink>
    </div>
    <div v-else-if="works.length === 0" class="card empty">
      <p>Kamu belum mempublikasikan karya apa pun.</p>
      <NuxtLink to="/submit" class="btn btn-primary">Publikasikan Karya Pertama</NuxtLink>
    </div>

    <div v-else class="works-list">
      <article v-for="w in works" :key="w.id" class="card item-card">
        <div v-if="editingId !== w.id" class="item-view">
          <div class="item-main">
            <span class="mono badge">{{ CATEGORY_LIST.find((c) => c.slug === w.category)?.shortLabel || w.category }}</span>
            <h2>
              <NuxtLink :to="`/works/${w.slug}`">{{ w.title }}</NuxtLink>
            </h2>
            <p>{{ w.summary }}</p>
            <div class="mono stats tnum">
              <span>▲ {{ w.upvotes }}</span>
              <span>★ {{ w.rating.toFixed(1) }}</span>
              <span>Score {{ w.trendingScore }}</span>
            </div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-secondary" @click="startEdit(w)">Edit</button>
            <NuxtLink :to="`/works/${w.slug}`" class="btn btn-secondary">Lihat Detail</NuxtLink>
          </div>
        </div>

        <form v-else class="edit-form" @submit.prevent="saveEdit(w.id)">
          <div class="row">
            <label>
              <span>Judul Karya</span>
              <input v-model="editTitle" type="text" class="input" required />
            </label>
            <label>
              <span>Kategori</span>
              <select v-model="editCategory" class="input">
                <option v-for="c in CATEGORY_LIST" :key="c.slug" :value="c.slug">{{ c.label }}</option>
              </select>
            </label>
          </div>
          <label>
            <span>Ringkasan Singkat</span>
            <textarea v-model="editSummary" rows="2" class="input" required />
          </label>
          <label>
            <span>Deskripsi Lengkap</span>
            <textarea v-model="editDescription" rows="3" class="input" required />
          </label>
          <div class="edit-actions">
            <button type="button" class="btn btn-secondary" @click="editingId = null">Batal</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Menyimpan...' : 'Simpan Perubahan' }}
            </button>
          </div>
        </form>
      </article>
    </div>
  </div>
</template>

<style scoped>
.my-works-page {
  padding-top: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-xl);
}
.head-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--s-lg);
  flex-wrap: wrap;
}
.head-row h1 {
  font-size: 32px;
  letter-spacing: -0.04em;
  margin-bottom: var(--s-xs);
}
.subtitle {
  color: var(--text);
}
.alert {
  padding: var(--s-md) var(--s-lg);
  border-radius: var(--r-md);
  font-size: 13px;
}
.alert.ok {
  background: rgba(0, 112, 243, 0.12);
  box-shadow: 0 0 0 1px rgba(0, 112, 243, 0.4);
  color: var(--heading);
}
.alert.error {
  background: rgba(239, 68, 68, 0.1);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35);
  color: var(--danger-text);
}
.empty {
  background: var(--surface);
  padding: var(--s-2xl);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--s-md);
}
.works-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.item-card {
  background: var(--surface);
  padding: var(--s-xl);
}
.item-view {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--s-lg);
  flex-wrap: wrap;
}
.item-main {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  max-width: 66ch;
}
.badge {
  width: fit-content;
  font-size: 12px;
  padding: 2px 10px;
  border-radius: var(--r-full);
  background: var(--bg);
  box-shadow: var(--elev-low);
  color: var(--heading);
}
.item-main h2 {
  font-size: 18px;
}
.stats {
  display: flex;
  gap: var(--s-md);
  color: var(--text-muted);
  margin-top: var(--s-xs);
}
.item-actions,
.edit-actions {
  display: flex;
  gap: var(--s-sm);
  flex-wrap: wrap;
}
.edit-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-md);
}
label {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  font-size: 13px;
  color: var(--heading);
}
.edit-actions {
  justify-content: flex-end;
}
@media (max-width: 640px) {
  .row {
    grid-template-columns: 1fr;
  }
  .btn {
    min-height: 44px;
  }
}
</style>
