<script setup lang="ts">
import { type ApiResponse, type WorkItem } from '@portofa/shared';

const apiBase = useApiBase();
const { t } = useLocale();
const reqHeaders = import.meta.server ? useRequestHeaders(['cookie']) : undefined;
const selectedCategory = ref<string>('all');
const searchQuery = ref<string>('');
const sortBy = ref<'trending' | 'latest' | 'top'>('trending');

useHead({ title: computed(() => `${t('Explore Karya', 'Explore Works')} | Portofa`) });
useSeoMeta({
  ogTitle: () => `${t('Explore Karya', 'Explore Works')} | Portofa`,
  description: () =>
    t(
      'Ruang pamer karya lintas 5 bidang kreatif lengkap dengan catatan proses (devlog) dan peringkat trending real-time.',
      'A creative showcase across 5 disciplines featuring process devlogs, open feedback, and real-time trending rankings.',
    ),
  ogDescription: () =>
    t(
      'Ruang pamer karya lintas 5 bidang kreatif lengkap dengan catatan proses (devlog) dan peringkat trending real-time.',
      'A creative showcase across 5 disciplines featuring process devlogs, open feedback, and real-time trending rankings.',
    ),
});

function scrollToExplore() {
  if (!import.meta.client) return;
  document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const { data: worksRes, pending, error, refresh } = await useAsyncData(
  'portofa-works',
  () =>
    $fetch<ApiResponse<WorkItem[]>>(`${apiBase}/works`, {
      credentials: 'include',
      headers: reqHeaders,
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
const PAGE_SIZE = 15;
const currentPage = ref(1);
const totalPages = computed(() => Math.max(1, Math.ceil(works.value.length / PAGE_SIZE)));
const paginatedWorks = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE;
  return works.value.slice(start, start + PAGE_SIZE);
});
const trending = computed(() => trendingRes.value?.data || []);
const spotlight = computed(() => trending.value[0] || works.value[0] || null);
const secondaryTrending = computed(() =>
  trending.value.length > 1 ? trending.value.slice(1, 4) : trending.value.slice(0, 3),
);

watch([selectedCategory, sortBy, searchQuery], () => {
  currentPage.value = 1;
});

function goToPage(page: number) {
  if (page < 1 || page > totalPages.value) return;
  currentPage.value = page;
  scrollToExplore();
}

function onSearchSubmit() {
  refresh();
}

function resetFilters() {
  selectedCategory.value = 'all';
  searchQuery.value = '';
  sortBy.value = 'trending';
  refresh();
}

let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(searchQuery, () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    refresh();
  }, 350);
});
onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});
</script>

<template>
  <div class="container">
    <section class="hero">
      <div class="hero-main">
        <div class="hero-copy">
          <span class="hero-badge mono">PORTOFA SHOWCASE HUB</span>
          <h1>Showcase Works,<br /><span>Share the Process.</span></h1>
          <p>
            {{
              t(
                'Ruang pamer karya lintas 5 bidang kreatif lengkap dengan catatan proses (devlog), diskusi terbuka, dan peringkat trending real-time.',
                'A creative showcase across 5 disciplines featuring process devlogs, open feedback, and real-time trending rankings.',
              )
            }}
          </p>
          <div class="hero-actions">
            <a href="#explore" class="btn btn-primary" @click.prevent="scrollToExplore">{{ t('Jelajahi Karya', 'Explore Works') }}</a>
            <NuxtLink to="/submit" class="btn btn-secondary">{{ t('Publikasikan Karya', 'Publish a Work') }}</NuxtLink>
          </div>
          <div class="hero-stats">
            <div class="stat-item">
              <span class="stat-val mono">5</span>
              <span class="stat-lbl">{{ t('Kategori Kreatif', 'Creative Categories') }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-val mono">Devlog</span>
              <span class="stat-lbl">{{ t('Catatan Proses Rilis', 'Release Process Logs') }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-val mono">WebP</span>
              <span class="stat-lbl">{{ t('Tanpa EXIF GPS', 'GPS EXIF Stripped') }}</span>
            </div>
          </div>
        </div>

        <div class="hero-right">
          <NuxtLink v-if="spotlight" :to="`/works/${spotlight.slug}`" class="spotlight card">
            <div
              class="spotlight-art"
              :style="!spotlight.coverImageUrl && spotlight.coverPattern ? { background: spotlight.coverPattern } : undefined"
            >
              <img
                v-if="spotlight.coverImageUrl"
                :src="spotlight.coverImageUrl"
                :alt="spotlight.title"
                width="640"
                height="360"
                fetchpriority="high"
                class="spotlight-img"
              />
              <div v-else class="spotlight-placeholder" aria-hidden="true">
                <span class="spotlight-monogram mono">{{ spotlight.title.slice(0, 2).toUpperCase() }}</span>
              </div>
            </div>
            <div class="spotlight-body">
              <div>
                <span class="mono spotlight-tag">{{ t('Unggulan #1', 'Featured #1') }}</span>
                <h2 class="spotlight-title">{{ spotlight.title }}</h2>
              </div>
              <span class="lb-score mono tnum">{{ spotlight.trendingScore }}</span>
            </div>
          </NuxtLink>

          <aside id="trending" class="leaderboard card">
            <div class="lb-head">
              <h2>{{ trending.length > 1 ? t('Trending Berikutnya', 'Up Next') : t('Trending Saat Ini', 'Trending Now') }}</h2>
              <span class="mono lb-sub">{{ trending.length > 1 ? t('#2 sampai #4', '#2 to #4') : 'time-decay' }}</span>
            </div>
            <hr class="divider" />
            <ol v-if="secondaryTrending.length" class="lb-list">
              <li v-for="(item, idx) in secondaryTrending" :key="item.id">
                <NuxtLink :to="`/works/${item.slug}`" class="lb-item">
                  <span class="lb-rank mono tnum">0{{ trending.length > 1 ? idx + 2 : idx + 1 }}</span>
                  <span class="lb-title">{{ item.title }}</span>
                  <span class="lb-score mono tnum">{{ item.trendingScore }}</span>
                </NuxtLink>
              </li>
            </ol>
            <p v-else class="lb-empty">{{ t('Belum ada karya trending.', 'No trending works yet.') }}</p>
          </aside>
        </div>
      </div>
    </section>

    <hr class="divider" />

    <section id="explore" class="explore">
      <CategoryTabs
        v-model:selected-category="selectedCategory"
        v-model:search-query="searchQuery"
        v-model:sort-by="sortBy"
        @submit="onSearchSubmit"
      />

      <div v-if="error" class="card empty-state">
        <h3>{{ t('Backend API belum aktif', 'Backend API is unavailable') }}</h3>
        <p>
          {{ t('Pastikan server Express berjalan di', 'Make sure the Express server is running at') }}
          <code class="mono">{{ apiBase }}</code> {{ t('lalu muat ulang halaman.', 'and reload the page.') }}
        </p>
      </div>

      <div v-else-if="pending" class="grid">
        <div v-for="n in 3" :key="n" class="card skeleton" />
      </div>

      <div v-else-if="works.length === 0" class="card empty-state">
        <h3>{{ t('Belum ada karya yang cocok', 'No matching works found') }}</h3>
        <p>{{ t('Coba ubah filter kategori atau kata kunci pencarian.', 'Try changing the category filter or search keywords.') }}</p>
        <button type="button" class="btn btn-secondary reset-btn" @click="resetFilters">{{ t('Reset Filter', 'Reset Filters') }}</button>
      </div>

      <template v-else>
        <div class="grid">
          <WorkCard v-for="work in paginatedWorks" :key="work.id" :work="work" />
        </div>
        <nav v-if="works.length > PAGE_SIZE" class="pagination" :aria-label="t('Navigasi halaman karya', 'Works pagination')">
          <button
            type="button"
            class="btn btn-secondary page-btn"
            :disabled="currentPage <= 1"
            @click="goToPage(currentPage - 1)"
          >
            {{ t('Sebelumnya', 'Previous') }}
          </button>
          <div class="page-numbers">
            <button
              v-for="p in totalPages"
              :key="p"
              type="button"
              class="page-num mono tnum"
              :class="{ active: p === currentPage }"
              :aria-current="p === currentPage ? 'page' : undefined"
              @click="goToPage(p)"
            >
              {{ p }}
            </button>
          </div>
          <button
            type="button"
            class="btn btn-secondary page-btn"
            :disabled="currentPage >= totalPages"
            @click="goToPage(currentPage + 1)"
          >
            {{ t('Berikutnya', 'Next') }}
          </button>
        </nav>
      </template>
    </section>
  </div>
</template>

<style scoped>
.hero {
  padding: clamp(20px, 2.5vw, 34px) 0 clamp(22px, 2.6vw, 36px);
}

.hero-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
  gap: clamp(20px, 3vw, 44px);
  align-items: center;
}

.hero-copy {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--s-lg);
}

.hero-badge {
  display: inline-flex;
  align-self: flex-start;
  padding: 5px 12px;
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--accent);
  box-shadow: var(--elev-low);
  font-size: 11.5px;
  letter-spacing: 0.06em;
}

.hero-copy h1 {
  font-size: clamp(34px, 4.6vw, 56px);
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.04em;
  color: var(--heading);
}

.hero-copy h1 span {
  color: var(--text);
}

.hero-copy p {
  color: var(--text);
  font-size: 15px;
  font-weight: 500;
  line-height: 1.55;
  max-width: 52ch;
}

.hero-actions {
  display: flex;
  gap: var(--s-md);
  flex-wrap: wrap;
}

.hero-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 28px;
  padding-top: 16px;
  border-top: 1px solid var(--hairline);
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-val {
  font-size: 18px;
  font-weight: 700;
  color: var(--heading);
}

.stat-lbl {
  font-size: 12px;
  color: var(--text-muted);
}

.hero-right {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-md);
  align-items: stretch;
}

.spotlight {
  background: var(--surface);
  overflow: hidden;
  border-radius: var(--r-lg);
}

.spotlight-art {
  aspect-ratio: 16 / 9;
  background: linear-gradient(135deg, var(--art-a), var(--art-b));
  border-bottom: 1px solid var(--hairline);
  overflow: hidden;
}

.spotlight-placeholder {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
}

.spotlight-monogram {
  font-size: 32px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-muted);
  opacity: 0.35;
}

.spotlight-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  transition: transform 0.35s var(--ease-fluid);
}

.spotlight:hover .spotlight-img {
  transform: scale(1.03);
}

.spotlight-body {
  padding: var(--s-md) var(--s-xl);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-md);
}

.spotlight-tag {
  font-size: 12px;
  color: var(--text-muted);
}

.spotlight-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--heading);
}

.leaderboard {
  background: var(--surface);
  padding: var(--s-lg) var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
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
  padding: 9px 10px;
  border-radius: var(--r-md);
  background: transparent;
  font-size: 13.5px;
  color: var(--heading);
  transition: background-color 0.18s ease, transform 0.18s var(--ease-fluid);
}

.lb-item:hover {
  background: var(--surface-soft);
  transform: translateX(3px);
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
  color: var(--accent);
  font-size: 12px;
}

.lb-empty {
  color: var(--text-muted);
  font-size: 13px;
}

.explore {
  padding-top: var(--s-xl);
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
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
  gap: clamp(14px, 1.8vw, 24px);
}
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-md);
  margin-top: var(--s-2xl);
  flex-wrap: wrap;
}
.page-btn {
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
}
.page-numbers {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.page-num {
  min-width: 34px;
  height: 34px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--text-muted);
  box-shadow: var(--elev-low);
  font-size: 12.5px;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}
.page-num:hover {
  color: var(--heading);
  background: var(--surface-hover);
}
.page-num.active {
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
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

.reset-btn {
  margin-top: var(--s-md);
}

@media (max-width: 1020px) {
  .hero-main {
    grid-template-columns: 1fr;
    gap: var(--s-lg);
  }
}
@media (max-width: 860px) {
  .hero-right {
    grid-template-columns: 1fr;
  }
  .btn,
  .pill {
    min-height: 44px;
  }
}
</style>
