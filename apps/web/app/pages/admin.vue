<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse } from '@portofa/shared';

useHead({ title: 'Backend Console | Portofa' });
const apiBase = useApiBase();
const { user, fetchMe } = useAuth();

const activeTab = ref<'overview' | 'works' | 'users' | 'comments' | 'redis'>('overview');
const loading = ref(true);
const errorMsg = ref('');
const noticeMsg = ref('');
const hasAdmin = ref(true);

const overview = ref<{
  counts: { users: number; works: number; devlogs: number; comments: number; upvotes: number; redisKeys: number };
  services: Record<string, string>;
  redisKeysSample: string[];
} | null>(null);

const works = ref<any[]>([]);
const users = ref<any[]>([]);
const comments = ref<any[]>([]);
const confirmWorkId = ref<string | null>(null);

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

    const [ov, w, u, c] = await Promise.all([
      $fetch<ApiResponse<any>>(`${apiBase}/admin/overview`, { credentials: 'include' }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/admin/works`, { credentials: 'include' }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/admin/users`, { credentials: 'include' }),
      $fetch<ApiResponse<any[]>>(`${apiBase}/admin/comments`, { credentials: 'include' }),
    ]);
    overview.value = ov.data;
    works.value = w.data;
    users.value = u.data;
    comments.value = c.data;
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Gagal memuat data Console Backend.';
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
    noticeMsg.value = 'Akun berhasil dijadikan Admin.';
    await loadConsole();
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Gagal mengklaim akses admin.';
  }
}

async function updateWork(work: any) {
  noticeMsg.value = '';
  await $fetch(`${apiBase}/admin/works/${work.id}`, {
    method: 'PATCH',
    credentials: 'include',
    body: { title: work.title, category: work.category, status: work.status },
  });
  noticeMsg.value = `Karya "${work.title}" diperbarui.`;
  await loadConsole();
}

async function removeWork(id: string) {
  await $fetch(`${apiBase}/admin/works/${id}`, { method: 'DELETE', credentials: 'include' });
  confirmWorkId.value = null;
  noticeMsg.value = 'Karya dihapus dari MySQL dan Redis.';
  await loadConsole();
}

async function updateRole(u: any) {
  await $fetch(`${apiBase}/admin/users/${u.id}/role`, {
    method: 'PATCH',
    credentials: 'include',
    body: { role: u.role },
  });
  noticeMsg.value = `Role ${u.name} diubah ke ${u.role}.`;
}

async function updateCommentStatus(c: any) {
  await $fetch(`${apiBase}/admin/comments/${c.id}`, {
    method: 'PATCH',
    credentials: 'include',
    body: { status: c.status },
  });
  noticeMsg.value = 'Status komentar diperbarui.';
}

async function flushCache() {
  await $fetch(`${apiBase}/admin/cache/flush`, { method: 'POST', credentials: 'include' });
  noticeMsg.value = 'Cache Redis karya berhasil dibersihkan.';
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
          Buka Swagger UI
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
                <select v-model="w.category" class="input cell-input" aria-label="Kategori karya">
                  <option v-for="c in CATEGORY_LIST" :key="c.slug" :value="c.slug">{{ c.shortLabel }}</option>
                </select>
              </td>
              <td class="mono">{{ w.authorName }}</td>
              <td>
                <select v-model="w.status" class="input cell-input" aria-label="Status karya">
                  <option value="published">published</option>
                  <option value="draft">draft</option>
                  <option value="archived">archived</option>
                </select>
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

      <section v-else-if="activeTab === 'users'" class="card panel table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Role</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id">
              <td>{{ u.name }}</td>
              <td class="mono">{{ u.email }}</td>
              <td>
                <select v-model="u.role" class="input cell-input" aria-label="Role pengguna">
                  <option value="creator">creator</option>
                  <option value="player">player</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td>
                <button type="button" class="btn btn-secondary btn-xs" @click="updateRole(u)">Simpan Role</button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-else-if="activeTab === 'comments'" class="card panel table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Pengirim</th>
              <th>Komentar</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in comments" :key="c.id">
              <td>{{ c.authorName }}</td>
              <td>{{ c.body }}</td>
              <td>
                <select v-model="c.status" class="input cell-input" aria-label="Status komentar">
                  <option value="visible">visible</option>
                  <option value="flagged">flagged</option>
                  <option value="removed">removed</option>
                </select>
              </td>
              <td>
                <button type="button" class="btn btn-secondary btn-xs" @click="updateCommentStatus(c)">Simpan</button>
              </td>
            </tr>
          </tbody>
        </table>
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
  overflow-x: auto;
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
}
.btn-xs {
  height: 32px;
  padding: 0 var(--s-md);
  font-size: 12px;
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
