<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse } from '@portofa/shared';

definePageMeta({ middleware: 'admin' });
useHead({ title: 'Backend Console | Portofa' });
const apiBase = useApiBase();
const { user, fetchMe } = useAuth();

const activeTab = ref<'overview' | 'works' | 'categories' | 'users' | 'comments' | 'redis'>('overview');
const loading = ref(true);
const errorMsg = ref('');
const noticeMsg = ref('');
const hasAdmin = ref(true);

let feedbackTimer: ReturnType<typeof setTimeout> | null = null;
function showNotice(msg: string) {
  errorMsg.value = '';
  noticeMsg.value = msg;
  if (feedbackTimer) clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    noticeMsg.value = '';
  }, 5000);
}
function showError(msg: string) {
  noticeMsg.value = '';
  errorMsg.value = msg;
  if (feedbackTimer) clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    errorMsg.value = '';
  }, 5000);
}
onBeforeUnmount(() => {
  if (feedbackTimer) clearTimeout(feedbackTimer);
});

const overview = ref<{
  counts: { users: number; works: number; devlogs: number; comments: number; upvotes: number; redisKeys: number };
  services: Record<string, string>;
  redisKeysSample: string[];
} | null>(null);

const works = ref<any[]>([]);
const categories = ref<Array<{ slug: string; label: string; shortLabel: string; accent: string; sortOrder: number }>>([]);
const users = ref<any[]>([]);
const comments = ref<any[]>([]);
const confirmWorkId = ref<string | null>(null);
const confirmUserId = ref<string | null>(null);
const confirmCommentId = ref<string | null>(null);
const confirmCategorySlug = ref<string | null>(null);

const newCategory = reactive({
  slug: '',
  label: '',
  shortLabel: '',
  accent: '#FE6601',
});

const catOptions = computed(() =>
  (categories.value.length ? categories.value : CATEGORY_LIST).map((c) => ({
    label: c.shortLabel,
    value: c.slug,
  })),
);
const statusOptions = [
  { label: 'published', value: 'published' },
  { label: 'draft', value: 'draft' },
  { label: 'archived', value: 'archived' },
];
const roleOptions = [
  { label: 'creator', value: 'creator' },
  { label: 'player', value: 'player' },
  { label: 'admin', value: 'admin' },
];
const commentOptions = [
  { label: 'visible', value: 'visible' },
  { label: 'flagged', value: 'flagged' },
  { label: 'removed', value: 'removed' },
];

async function loadConsole() {
  loading.value = true;
  errorMsg.value = '';
  try {
    if (!user.value) await fetchMe();
    const boot = await $fetch<ApiResponse<{ hasAdmin: boolean }>>(`${apiBase}/admin/bootstrap-status`);
    hasAdmin.value = boot.data.hasAdmin;

    if (!user.value || user.value.role !== 'admin') {
      loading.value = false;
      return;
    }

    const [ov, w, cats, u, c] = await Promise.all([
      $fetch<ApiResponse<any>>(`${apiBase}/admin/overview`, { credentials: 'include' }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/admin/works`, { credentials: 'include' }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/admin/categories`, { credentials: 'include' }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/admin/users`, { credentials: 'include' }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/admin/comments`, { credentials: 'include' }),
    ]);
    overview.value = ov.data;
    works.value = w.data;
    categories.value = cats.data;
    users.value = u.data;
    comments.value = c.data;
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal memuat data Console Backend.');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void loadConsole();
});

async function claimAdmin() {
  errorMsg.value = '';
  try {
    await $fetch(`${apiBase}/admin/claim`, { method: 'POST', credentials: 'include' });
    await fetchMe();
    showNotice('Akun berhasil dijadikan Admin.');
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal mengklaim akses admin.');
  }
}

async function updateWork(work: any) {
  try {
    await $fetch(`${apiBase}/admin/works/${work.id}`, {
      method: 'PATCH',
      credentials: 'include',
      body: { title: work.title, category: work.category, status: work.status },
    });
    showNotice(`Karya "${work.title}" diperbarui.`);
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal memperbarui karya.');
  }
}

async function removeWork(id: string) {
  try {
    await $fetch(`${apiBase}/admin/works/${id}`, { method: 'DELETE', credentials: 'include' });
    confirmWorkId.value = null;
    showNotice('Karya dihapus dari MySQL dan Redis.');
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal menghapus karya.');
  }
}

async function createCategory() {
  try {
    await $fetch(`${apiBase}/admin/categories`, {
      method: 'POST',
      credentials: 'include',
      body: {
        slug: newCategory.slug,
        label: newCategory.label,
        shortLabel: newCategory.shortLabel,
        accent: newCategory.accent,
      },
    });
    newCategory.slug = '';
    newCategory.label = '';
    newCategory.shortLabel = '';
    newCategory.accent = '#FE6601';
    showNotice('Kategori baru ditambahkan.');
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal menambahkan kategori.');
  }
}

async function updateCategory(cat: any) {
  try {
    await $fetch(`${apiBase}/admin/categories/${cat.slug}`, {
      method: 'PATCH',
      credentials: 'include',
      body: { label: cat.label, shortLabel: cat.shortLabel, accent: cat.accent, sortOrder: cat.sortOrder },
    });
    showNotice(`Kategori "${cat.shortLabel}" diperbarui.`);
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal memperbarui kategori.');
  }
}

async function removeCategory(slug: string) {
  try {
    await $fetch(`${apiBase}/admin/categories/${slug}`, { method: 'DELETE', credentials: 'include' });
    confirmCategorySlug.value = null;
    showNotice('Kategori dihapus.');
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal menghapus kategori.');
  }
}

async function updateRole(u: any) {
  try {
    await $fetch(`${apiBase}/admin/users/${u.id}/role`, {
      method: 'PATCH',
      credentials: 'include',
      body: { role: u.role },
    });
    showNotice(`Role ${u.name} diubah ke ${u.role}.`);
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal mengubah role pengguna.');
  }
}

async function removeUser(id: string) {
  try {
    await $fetch(`${apiBase}/admin/users/${id}`, { method: 'DELETE', credentials: 'include' });
    confirmUserId.value = null;
    showNotice('Pengguna berhasil dihapus.');
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal menghapus pengguna.');
  }
}

async function updateCommentStatus(c: any) {
  try {
    await $fetch(`${apiBase}/admin/comments/${c.id}`, {
      method: 'PATCH',
      credentials: 'include',
      body: { status: c.status },
    });
    showNotice('Status komentar diperbarui.');
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal memperbarui komentar.');
  }
}

async function removeComment(id: string) {
  try {
    await $fetch(`${apiBase}/admin/comments/${id}`, { method: 'DELETE', credentials: 'include' });
    confirmCommentId.value = null;
    showNotice('Komentar berhasil dihapus.');
    await loadConsole();
  } catch (err: any) {
    showError(err?.data?.error?.message || 'Gagal menghapus komentar.');
  }
}

async function flushCache() {
  await $fetch(`${apiBase}/admin/cache/flush`, { method: 'POST', credentials: 'include' });
  showNotice('Cache Redis karya berhasil dibersihkan.');
  await loadConsole();
}
</script>

<template>
  <div class="container admin-page">
    <div class="head-row">
      <div>
        <h1>Backend Console</h1>
        <p class="subtitle">Kelola data MySQL, role pengguna, moderasi komentar, dan cache Redis dari satu halaman.</p>
      </div>
      <div class="head-actions">
        <a href="/api/v1/docs" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
          Buka API Docs (Scalar)
        </a>
        <button type="button" class="btn btn-primary" @click="loadConsole">Muat Ulang</button>
      </div>
    </div>

    <div v-if="errorMsg" class="alert error" role="alert">{{ errorMsg }}</div>
    <div v-if="noticeMsg" class="alert ok" role="status">{{ noticeMsg }}</div>

    <div v-if="loading" class="card panel">Memuat Console Backend...</div>

    <div v-else-if="!user" class="card panel gate">
      <h2>Masuk Diperlukan</h2>
      <p>Silakan masuk ke akun Portofa terlebih dahulu untuk membuka Console Backend.</p>
      <div>
        <NuxtLink to="/login" class="btn btn-primary">Masuk</NuxtLink>
      </div>
    </div>

    <div v-else-if="user.role !== 'admin'" class="card panel gate">
      <h2>Akses Admin Diperlukan</h2>
      <p v-if="!hasAdmin">
        Belum ada akun admin di database. Kamu bisa menjadikan akun <strong>{{ user.email }}</strong> sebagai Admin pertama.
      </p>
      <p v-else>
        Akun <strong>{{ user.email }}</strong> berstatus <code>{{ user.role }}</code>. Hubungi admin untuk menaikkan hak akses.
      </p>
      <div v-if="!hasAdmin">
        <button type="button" class="btn btn-primary" @click="claimAdmin">Jadikan Akun Ini Admin</button>
      </div>
    </div>

    <template v-else-if="overview">
      <div class="tabs" role="tablist">
        <button
          v-for="tab in [
            { id: 'overview', label: 'Ringkasan & Services' },
            { id: 'works', label: `Karya (${works.length})` },
            { id: 'categories', label: `Kategori (${categories.length})` },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'comments', label: `Komentar (${comments.length})` },
            { id: 'redis', label: `Redis (${overview.counts.redisKeys})` },
          ]"
          :key="tab.id"
          type="button"
          role="tab"
          class="tab-btn"
          :class="{ active: activeTab === tab.id }"
          @click="activeTab = tab.id as any"
        >
          {{ tab.label }}
        </button>
      </div>

      <section v-if="activeTab === 'overview'" class="grid-two">
        <div class="card panel">
          <h2>Status Layanan</h2>
          <div class="kv-list">
            <div v-for="(status, name) in overview.services" :key="name" class="kv-row">
              <span class="mono">{{ name }}</span>
              <span class="status-tag mono" :class="status">{{ status }}</span>
            </div>
          </div>
        </div>

        <div class="card panel">
          <h2>Ringkasan Database</h2>
          <div class="stats-grid tnum">
            <div class="stat-box">
              <span class="stat-val">{{ overview.counts.works }}</span>
              <span class="stat-lbl">Karya</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ overview.counts.users }}</span>
              <span class="stat-lbl">Users</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ overview.counts.devlogs }}</span>
              <span class="stat-lbl">Devlogs</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ overview.counts.comments }}</span>
              <span class="stat-lbl">Komentar</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ overview.counts.upvotes }}</span>
              <span class="stat-lbl">Upvotes</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ overview.counts.redisKeys }}</span>
              <span class="stat-lbl">Redis Keys</span>
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="activeTab === 'works'" class="card panel table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Judul</th>
              <th>Kategori</th>
              <th>Kreator</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="w in works" :key="w.id">
              <td><input v-model="w.title" type="text" class="input cell-input" aria-label="Judul karya" /></td>
              <td>
                <CustomSelect v-model="w.category" :options="catOptions" aria-label="Kategori karya" />
              </td>
              <td class="mono">{{ w.authorName }}</td>
              <td>
                <CustomSelect v-model="w.status" :options="statusOptions" aria-label="Status karya" />
              </td>
              <td class="row-actions">
                <button type="button" class="btn btn-secondary btn-xs" @click="updateWork(w)">Simpan</button>
                <button
                  v-if="confirmWorkId !== w.id"
                  type="button"
                  class="btn btn-secondary btn-xs danger"
                  @click="confirmWorkId = w.id"
                >
                  Hapus
                </button>
                <template v-else>
                  <button type="button" class="btn btn-secondary btn-xs danger" @click="removeWork(w.id)">Yakin</button>
                  <button type="button" class="btn btn-secondary btn-xs" @click="confirmWorkId = null">Batal</button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-else-if="activeTab === 'categories'" class="card panel cat-panel">
        <form class="cat-add-form" @submit.prevent="createCategory">
          <input v-model="newCategory.slug" type="text" class="input cell-input mono" placeholder="slug-kategori" aria-label="Slug kategori baru" required />
          <input v-model="newCategory.label" type="text" class="input cell-input" placeholder="Nama lengkap kategori" aria-label="Nama kategori baru" required />
          <input v-model="newCategory.shortLabel" type="text" class="input cell-input" placeholder="Label singkat" aria-label="Label singkat kategori" required />
          <input v-model="newCategory.accent" type="text" class="input cell-input mono" placeholder="#FE6601" aria-label="Warna aksen" />
          <button type="submit" class="btn btn-primary btn-xs">Tambah Kategori</button>
        </form>

        <div class="admin-list">
          <div v-for="cat in categories" :key="cat.slug" class="admin-row cat-row">
            <span class="mono slug-pill">{{ cat.slug }}</span>
            <input v-model="cat.label" type="text" class="input cell-input" aria-label="Nama kategori" />
            <input v-model="cat.shortLabel" type="text" class="input cell-input" aria-label="Label singkat" />
            <input v-model="cat.accent" type="text" class="input cell-input mono" aria-label="Aksen warna" />
            <div class="row-actions fixed-actions">
              <button type="button" class="btn btn-secondary btn-xs" @click="updateCategory(cat)">Simpan</button>
              <button
                v-if="confirmCategorySlug !== cat.slug"
                type="button"
                class="btn btn-secondary btn-xs danger"
                @click="confirmCategorySlug = cat.slug"
              >
                Hapus
              </button>
              <template v-else>
                <button type="button" class="btn btn-secondary btn-xs danger" @click="removeCategory(cat.slug)">Yakin</button>
                <button type="button" class="btn btn-secondary btn-xs" @click="confirmCategorySlug = null">Batal</button>
              </template>
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="activeTab === 'users'" class="card panel">
        <div class="admin-list">
          <div v-for="u in users" :key="u.id" class="admin-row user-row">
            <div class="user-info">
              <strong>{{ u.name }}</strong>
              <span class="mono text-muted">{{ u.email }}</span>
            </div>
            <div class="select-cell">
              <CustomSelect v-model="u.role" :options="roleOptions" aria-label="Role pengguna" />
            </div>
            <div class="row-actions fixed-actions">
              <button type="button" class="btn btn-secondary btn-xs" @click="updateRole(u)">Simpan Role</button>
              <button
                v-if="u.id !== user?.id && confirmUserId !== u.id"
                type="button"
                class="btn btn-secondary btn-xs danger"
                @click="confirmUserId = u.id"
              >
                Hapus
              </button>
              <template v-else-if="u.id !== user?.id">
                <button type="button" class="btn btn-secondary btn-xs danger" @click="removeUser(u.id)">Yakin</button>
                <button type="button" class="btn btn-secondary btn-xs" @click="confirmUserId = null">Batal</button>
              </template>
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="activeTab === 'comments'" class="card panel">
        <p v-if="comments.length === 0" class="text-muted">Belum ada komentar.</p>
        <div v-else class="admin-list">
          <div v-for="c in comments" :key="c.id" class="admin-row comment-row">
            <div class="comment-main">
              <div class="comment-meta">
                <strong>{{ c.authorName }}</strong>
                <span class="mono text-muted">{{ new Date(c.createdAt).toLocaleString('id-ID') }}</span>
              </div>
              <p class="comment-body">{{ c.body }}</p>
            </div>
            <div class="comment-controls">
              <div class="select-cell">
                <CustomSelect v-model="c.status" :options="commentOptions" aria-label="Status komentar" />
              </div>
              <div class="row-actions fixed-actions">
                <button type="button" class="btn btn-secondary btn-xs" @click="updateCommentStatus(c)">Simpan</button>
                <button
                  v-if="confirmCommentId !== c.id"
                  type="button"
                  class="btn btn-secondary btn-xs danger"
                  @click="confirmCommentId = c.id"
                >
                  Hapus
                </button>
                <template v-else>
                  <button type="button" class="btn btn-secondary btn-xs danger" @click="removeComment(c.id)">Yakin</button>
                  <button type="button" class="btn btn-secondary btn-xs" @click="confirmCommentId = null">Batal</button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="activeTab === 'redis'" class="card panel">
        <div class="redis-head">
          <h2>Redis Keys Aktif (Maks 50)</h2>
          <button type="button" class="btn btn-secondary" @click="flushCache">Bersihkan Cache Karya</button>
        </div>
        <ul v-if="overview.redisKeysSample.length" class="key-list mono">
          <li v-for="k in overview.redisKeysSample" :key="k">{{ k }}</li>
        </ul>
        <p v-else>Belum ada key Redis aktif.</p>
      </section>
    </template>
  </div>
</template>

<style scoped>
.admin-page {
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
.head-actions {
  display: flex;
  gap: var(--s-sm);
  flex-wrap: wrap;
}
.alert {
  padding: var(--s-md) var(--s-lg);
  border-radius: var(--r-md);
  font-size: 13px;
}
.alert.error {
  background: rgba(239, 68, 68, 0.1);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35);
  color: var(--danger-text);
}
.alert.ok {
  background: rgba(0, 112, 243, 0.12);
  box-shadow: 0 0 0 1px rgba(0, 112, 243, 0.4);
  color: var(--heading);
}
.panel {
  background: var(--surface);
  padding: var(--s-xl);
  box-shadow: var(--elev-high);
}
.panel h2 {
  font-size: 16px;
  margin-bottom: var(--s-lg);
}
.gate {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.tabs {
  display: flex;
  gap: var(--s-sm);
  flex-wrap: wrap;
}
.tab-btn {
  height: 36px;
  padding: 0 var(--s-lg);
  border: 0;
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--elev-low);
  font-size: 13px;
  font-weight: 500;
}
.tab-btn.active {
  background: var(--heading);
  color: var(--surface);
}
.grid-two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-xl);
}
.kv-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}
.kv-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--s-sm) var(--s-md);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
}
.status-tag.ok {
  color: var(--blue);
}
.status-tag.down,
.status-tag.error {
  color: var(--danger-text);
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--s-sm);
}
.stat-box {
  background: var(--bg);
  box-shadow: var(--elev-low);
  border-radius: var(--r-md);
  padding: var(--s-md);
  display: flex;
  flex-direction: column;
  gap: var(--s-2xs);
}
.stat-val {
  font-size: 22px;
  color: var(--heading);
}
.stat-lbl {
  font-size: 12px;
  color: var(--text-muted);
}
.table-wrap {
  overflow: visible;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.data-table th,
.data-table td {
  text-align: left;
  padding: var(--s-sm);
  border-bottom: 1px solid var(--hairline);
}
.data-table th {
  color: var(--text-muted);
  font-weight: 500;
}
.cell-input {
  padding: 6px 8px;
  font-size: 13px;
}
.row-actions {
  display: flex;
  gap: var(--s-xs);
  align-items: center;
}
.fixed-actions {
  flex-shrink: 0;
  white-space: nowrap;
}
.btn-xs {
  height: 32px;
  padding: 0 var(--s-md);
  font-size: 12px;
  white-space: nowrap;
  flex-shrink: 0;
}
.cat-panel {
  display: flex;
  flex-direction: column;
  gap: var(--s-lg);
}
.cat-add-form {
  display: grid;
  grid-template-columns: 1fr 1.4fr 1fr 110px auto;
  gap: var(--s-sm);
  align-items: center;
  padding-bottom: var(--s-md);
  border-bottom: 1px solid var(--hairline);
}
.admin-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}
.admin-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-md);
  padding: var(--s-sm) var(--s-md);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
}
.cat-row {
  display: grid;
  grid-template-columns: 160px 1.4fr 1fr 100px auto;
  gap: var(--s-sm);
}
.slug-pill {
  font-size: 12px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
}
.user-row {
  flex-wrap: wrap;
}
.user-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 220px;
  min-width: 0;
}
.text-muted {
  color: var(--text-muted);
  font-size: 12px;
}
.comment-row {
  align-items: flex-start;
  flex-wrap: wrap;
}
.comment-main {
  flex: 1 1 320px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.comment-meta {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
  flex-wrap: wrap;
  font-size: 13px;
}
.comment-body {
  font-size: 13.5px;
  color: var(--text);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.comment-controls {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
  flex-shrink: 0;
}
.select-cell {
  width: 135px;
  flex-shrink: 0;
}
.danger {
  color: var(--danger-text);
}
.redis-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-md);
  flex-wrap: wrap;
  margin-bottom: var(--s-md);
}
.redis-head h2 {
  margin-bottom: 0;
}
.key-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  max-height: 340px;
  overflow-y: auto;
}
.key-list li {
  padding: var(--s-xs) var(--s-sm);
  background: var(--bg);
  border-radius: var(--r-sm);
  box-shadow: var(--elev-low);
}
@media (max-width: 860px) {
  .grid-two {
    grid-template-columns: 1fr;
  }
  .btn,
  .tab-btn {
    min-height: 44px;
  }
}
</style>
