<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse, type WorkItem } from '@portofa/shared';

const apiBase = useApiBase();
const selectedCategory = ref<string>('all');
const searchQuery = ref<string>('');
const sortBy = ref<'trending' | 'latest' | 'top'>('trending');

const { data: worksRes, pending, error, refresh } = await useAsyncData(
  'portofa-works',
  () =>
    $fetch<ApiResponse<WorkItem[]>>(`${apiBase}/works`, {
      query: {
        category: selectedCategory.value,
        q: searchQuery.value || undefined,
        sort: sortBy.value,
      },
    }),
  { watch: [selectedCategory, sortBy] },
);

const { data: trendingRes } = await useAsyncData('portofa-trending', () =>
  $fetch<ApiResponse<WorkItem[]>>(`${apiBase}/ranking/trending`, {
    query: { limit: 5 },
  }),
);

const works = computed(() => worksRes.value?.data || []);
const trending = computed(() => trendingRes.value?.data || []);

function onSearchSubmit() {
  refresh();
}
</script>

<template>
  <div class="container">
    <section class="hero">
      <div class="hero-copy">
        <h1>Showcase Works,<br /><span>Share the Process.</span></h1>
        <p>
          Ruang pamer karya lintas 5 bidang kreatif lengkap dengan catatan proses (devlog),
          diskusi terbuka, dan peringkat trending real-time.
        </p>
        <div class="hero-actions">
          <NuxtLink to="/submit" class="btn btn-primary">Publikasikan Karya</NuxtLink>
          <a href="#explore" class="btn btn-secondary">Jelajahi Karya</a>
        </div>
      </div>

      <aside id="trending" class="leaderboard card">
        <div class="lb-head">
          <h2>Trending Saat Ini</h2>
          <span class="mono lb-sub">time-decay</span>
        </div>
        <hr class="divider" />
        <ol v-if="trending.length" class="lb-list">
          <li v-for="(item, idx) in trending" :key="item.id">
            <NuxtLink :to="`/works/${item.slug}`" class="lb-item">
              <span class="lb-rank mono tnum">0{{ idx + 1 }}</span>
              <span class="lb-title">{{ item.title }}</span>
              <span class="lb-score mono tnum">{{ item.trendingScore }}</span>
            </NuxtLink>
          </li>
        </ol>
        <p v-else class="lb-empty">Menunggu koneksi backend Express...</p>
      </aside>
    </section>

    <hr class="divider" />

    <section id="explore" class="explore">
      <div class="toolbar">
        <div class="pills">
          <button
            class="pill"
            :class="{ active: selectedCategory === 'all' }"
            @click="selectedCategory = 'all'"
          >
            Semua
          </button>
          <button
            v-for="cat in CATEGORY_LIST"
            :key="cat.slug"
            class="pill"
            :class="{ active: selectedCategory === cat.slug }"
            @click="selectedCategory = cat.slug"
          >
            {{ cat.shortLabel }}
          </button>
        </div>

        <form class="controls" @submit.prevent="onSearchSubmit">
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Cari judul, tag, kreator..."
            class="input"
          />
          <select v-model="sortBy" class="input select">
            <option value="trending">Trending</option>
            <option value="latest">Terbaru</option>
            <option value="top">Upvote Terbanyak</option>
          </select>
          <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
        </form>
      </div>

      <div v-if="error" class="card empty-state">
        <h3>Backend API belum aktif</h3>
        <p>
          Pastikan server Express berjalan di <code class="mono">{{ apiBase }}</code> lalu muat ulang halaman.
        </p>
      </div>

      <div v-else-if="pending" class="grid">
        <div v-for="n in 3" :key="n" class="card skeleton" />
      </div>

      <div v-else-if="works.length === 0" class="card empty-state">
        <h3>Belum ada karya yang cocok</h3>
        <p>Coba ubah filter kategori atau kata kunci pencarian.</p>
      </div>

      <div v-else class="grid">
        <WorkCard v-for="work in works" :key="work.id" :work="work" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  gap: var(--s-2xl);
  align-items: center;
  padding: var(--s-3xl) 0 var(--s-2xl);
}

.hero-copy {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--s-xl);
}

.hero-copy h1 {
  font-size: clamp(36px, 6vw, 56px);
  font-weight: 450;
  line-height: 1;
  letter-spacing: -0.06em;
  color: var(--heading);
}

.hero-copy h1 span {
  color: var(--text);
}

.hero-copy p {
  color: var(--text);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.5;
  max-width: 52ch;
}

.hero-actions {
  display: flex;
  gap: var(--s-md);
  flex-wrap: wrap;
}

.leaderboard {
  background: var(--surface);
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
  box-shadow: var(--elev-high);
}

.lb-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
}

.lb-head h2 {
  font-size: 14px;
  font-weight: 500;
  color: var(--heading);
}

.lb-sub {
  font-size: 12px;
  color: var(--text-muted);
}

.lb-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}

.lb-item {
  display: grid;
  grid-template-columns: 28px 1fr auto;
  align-items: center;
  gap: var(--s-md);
  padding: var(--s-sm) var(--s-md);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
  font-size: 13px;
  color: var(--heading);
  transition: box-shadow 0.15s ease, background-color 0.15s ease;
}

.lb-item:hover {
  background: var(--surface-hover);
  box-shadow: var(--elev-high);
}

.lb-rank {
  color: var(--text-muted);
  font-size: 12px;
}

.lb-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lb-score {
  color: var(--blue);
  font-size: 12px;
}

.lb-empty {
  color: var(--text-muted);
  font-size: 13px;
}

.explore {
  padding-top: var(--s-2xl);
}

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
  height: 32px;
  padding: 0 var(--s-md);
  border: 0;
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--elev-low);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.pill:hover {
  color: var(--heading);
  box-shadow: var(--elev-high);
}

.pill.active {
  background: var(--heading);
  color: var(--surface);
  box-shadow: none;
}

.controls {
  display: flex;
  gap: var(--s-sm);
  flex-wrap: wrap;
  align-items: center;
}

.btn-sm {
  height: 36px;
  padding: 0 var(--s-lg);
}

.select {
  cursor: pointer;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: var(--s-xl);
}

.skeleton {
  height: 290px;
  background: var(--surface);
  opacity: 0.6;
}

.empty-state {
  background: var(--surface);
  padding: var(--s-2xl);
  text-align: center;
  color: var(--text);
}

.empty-state h3 {
  color: var(--heading);
  font-size: 16px;
  margin-bottom: var(--s-xs);
}

@media (max-width: 860px) {
  .hero {
    grid-template-columns: 1fr;
    gap: var(--s-xl);
    padding: var(--s-xl) 0;
  }
  .btn,
  .pill {
    min-height: 44px;
  }
}
</style>
