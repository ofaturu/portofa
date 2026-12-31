<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse, type CategoryMeta, type WorkCategory, type WorkItem } from '@portofa/shared';

const { t } = useLocale();
useHead({ title: computed(() => `${t('Karya Saya', 'My Works')} | Portofa`) });
const apiBase = useApiBase();
const { user, fetchMe } = useAuth();

const works = ref<WorkItem[]>([]);
const inquiries = ref<
  Array<{
    id: string;
    workId: string;
    workTitle: string;
    workSlug: string;
    senderName: string;
    senderEmail: string;
    purpose: string;
    message: string;
    createdAt: string;
  }>
>([]);
const loading = ref(true);
const editingId = ref<string | null>(null);
const editTitle = ref('');
const editSummary = ref('');
const editDescription = ref('');
const editCategory = ref<WorkCategory>('web-software-iot');
const editStatus = ref<'published' | 'draft'>('published');
const editCoverUrl = ref<string | undefined>(undefined);
const uploadingCover = ref(false);
const saving = ref(false);
const notice = ref('');
const errorMsg = ref('');
const { data: catRes } = await useAsyncData('portofa-categories-mine', () =>
  $fetch<ApiResponse<CategoryMeta[]>>(`${apiBase}/categories`),
);
const categoryOptions = computed(() =>
  (catRes.value?.data?.length ? catRes.value.data : CATEGORY_LIST).map((c) => ({
    label: c.label,
    value: c.slug,
  })),
);
const statusOptions = [
  { label: 'published (Tampil publik)', value: 'published' },
  { label: 'draft (Pribadi)', value: 'draft' },
];

async function loadMine() {
  loading.value = true;
  try {
    if (!user.value) await fetchMe();
    if (!user.value) {
      works.value = [];
      return;
    }
    const [res, inqRes] = await Promise.all([
      $fetch<ApiResponse<WorkItem[]>>(`${apiBase}/works`, {
        query: { mine: 'true' },
        credentials: 'include',
      }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/inquiries/received`, {
        credentials: 'include',
      }).catch(() => ({ data: [] })),
    ]);
    works.value = res.data || [];
    inquiries.value = inqRes.data || [];
  } finally {
    loading.value = false;
  }
}

async function deleteInquiry(id: string) {
  try {
    await $fetch(`${apiBase}/inquiries/${id}`, { method: 'DELETE', credentials: 'include' });
    inquiries.value = inquiries.value.filter((item) => item.id !== id);
    notice.value = 'Pesan kolaborasi dihapus.';
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Gagal menghapus pesan.';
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
  editStatus.value = w.status === 'draft' ? 'draft' : 'published';
  editCoverUrl.value = w.coverImageUrl;
  notice.value = '';
  errorMsg.value = '';
}

async function onCoverFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  uploadingCover.value = true;
  errorMsg.value = '';
  try {
    const fd = new FormData();
    fd.append('file', file);
    const res = await $fetch<ApiResponse<{ coverUrl: string }>>(`${apiBase}/media/upload`, {
      method: 'POST',
      body: fd,
      credentials: 'include',
    });
    editCoverUrl.value = res.data.coverUrl;
    notice.value = 'Gambar cover baru siap disimpan.';
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Gagal mengunggah cover baru.';
  } finally {
    uploadingCover.value = false;
  }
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
        status: editStatus.value,
        coverImageUrl: editCoverUrl.value,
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
        <h1>{{ t('Karya Saya', 'My Works') }}</h1>
        <p class="subtitle">{{ t('Kelola dan perbarui karya yang pernah kamu publikasikan di Portofa.', 'Manage and update works you have published on Portofa.') }}</p>
      </div>
      <NuxtLink to="/submit" class="btn btn-primary">{{ t('Publikasikan Karya', 'Publish a Work') }}</NuxtLink>
    </div>

    <div v-if="notice" class="alert ok" role="status">{{ notice }}</div>
    <div v-if="errorMsg" class="alert error" role="alert">{{ errorMsg }}</div>

    <section v-if="user && inquiries.length > 0" class="card inbox-section">
      <div class="inbox-head">
        <div>
          <h2>{{ t('Pesan Kolaborasi & Rekrutmen Masuk', 'Collaboration & Hiring Inquiries') }} ({{ inquiries.length }})</h2>
          <p class="subtitle">{{ t('Pesan dari pengunjung yang menekan tombol Hubungi Kreator pada karyamu.', 'Messages sent via the Contact Creator button on your works.') }}</p>
        </div>
      </div>
      <div class="inbox-list">
        <article v-for="inq in inquiries" :key="inq.id" class="inbox-item">
          <div class="inbox-top">
            <div class="inbox-sender">
              <strong>{{ inq.senderName }}</strong>
              <span class="mono text-muted">{{ inq.senderEmail }}</span>
              <span class="mono badge">{{ inq.purpose }}</span>
            </div>
            <span class="mono text-muted">{{ new Date(inq.createdAt).toLocaleString('id-ID') }}</span>
          </div>
          <p class="inbox-work">
            {{ t('Terkait karya:', 'Related work:') }}
            <NuxtLink v-if="inq.workSlug" :to="`/works/${inq.workSlug}`">{{ inq.workTitle }}</NuxtLink>
            <span v-else>{{ inq.workTitle }}</span>
          </p>
          <p class="inbox-msg">{{ inq.message }}</p>
          <div class="inbox-actions">
            <a
              :href="`mailto:${inq.senderEmail}?subject=${encodeURIComponent(`[Portofa] Reply: ${inq.workTitle}`)}`"
              class="btn btn-primary btn-sm"
            >
              {{ t('Balas via Email', 'Reply via Email') }}
            </a>
            <button type="button" class="btn btn-secondary btn-sm" @click="deleteInquiry(inq.id)">{{ t('Hapus', 'Delete') }}</button>
          </div>
        </article>
      </div>
    </section>

    <div v-if="loading" class="card empty">{{ t('Memuat karya kamu...', 'Loading your works...') }}</div>
    <div v-else-if="!user" class="card empty">
      <p>{{ t('Masuk terlebih dahulu untuk melihat dan mengelola karya milikmu.', 'Sign in to view and manage your works.') }}</p>
      <NuxtLink to="/login" class="btn btn-primary">{{ t('Masuk', 'Sign In') }}</NuxtLink>
    </div>
    <div v-else-if="works.length === 0" class="card empty">
      <p>{{ t('Kamu belum mempublikasikan karya apa pun.', "You haven't published any works yet.") }}</p>
      <NuxtLink to="/submit" class="btn btn-primary">{{ t('Publikasikan Karya Pertama', 'Publish Your First Work') }}</NuxtLink>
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
            <button type="button" class="btn btn-secondary" @click="startEdit(w)">{{ t('Edit', 'Edit') }}</button>
            <NuxtLink :to="`/works/${w.slug}`" class="btn btn-secondary">{{ t('Lihat Detail', 'View Details') }}</NuxtLink>
          </div>
        </div>

        <form v-else class="edit-form" @submit.prevent="saveEdit(w.id)">
          <div class="row">
            <label>
              <span>Judul Karya</span>
              <input v-model="editTitle" type="text" class="input" required />
            </label>
            <div class="field-group">
              <span class="field-label">Kategori</span>
              <CustomSelect v-model="editCategory" :options="categoryOptions" aria-label="Kategori karya" />
            </div>
          </div>
          <div class="row">
            <div class="field-group">
              <span class="field-label">Status Publikasi</span>
              <CustomSelect v-model="editStatus" :options="statusOptions" aria-label="Status karya" />
            </div>
            <label>
              <span>Ganti Gambar Cover (opsional)</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" class="input" @change="onCoverFileChange" />
              <small v-if="uploadingCover" class="text-muted">Mengunggah gambar...</small>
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
.inbox-section {
  background: var(--surface);
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.inbox-head h2 {
  font-size: 18px;
  margin-bottom: 4px;
}
.inbox-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}
.inbox-item {
  background: var(--bg);
  box-shadow: var(--elev-low);
  border-radius: var(--r-md);
  padding: var(--s-md);
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}
.inbox-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
  flex-wrap: wrap;
}
.inbox-sender {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
  flex-wrap: wrap;
}
.text-muted {
  color: var(--text-muted);
  font-size: 12px;
}
.inbox-work {
  font-size: 12.5px;
  color: var(--text-muted);
}
.inbox-work a {
  color: var(--heading);
  text-decoration: underline;
}
.inbox-msg {
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--text);
}
.inbox-actions {
  display: flex;
  gap: var(--s-xs);
  margin-top: 4px;
}
.btn-sm {
  height: 32px;
  padding: 0 var(--s-md);
  font-size: 12.5px;
}
.edit-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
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
