<script setup lang="ts">
import type { ApiResponse, WorkItem } from '@portofa/shared';

const route = useRoute();
const apiBase = useApiBase();
const { t } = useLocale();
const creatorId = computed(() => String(route.params.id || ''));

const { data, pending, error } = await useAsyncData(
  () => `creator-${creatorId.value}`,
  () =>
    $fetch<
      ApiResponse<{
        profile: {
          id: string;
          name: string;
          role: string;
          bio?: string;
          portfolioUrl?: string;
          avatarUrl?: string;
          socialLinks?: Record<string, string>;
        };
        works: WorkItem[];
      }>
    >(`${apiBase}/creators/${encodeURIComponent(creatorId.value)}`),
);

const profile = computed(() => data.value?.data?.profile || null);
const works = computed(() => data.value?.data?.works || []);
const socialItems = computed(() => {
  const s = profile.value?.socialLinks || {};
  const labels: Record<string, string> = {
    instagram: 'Instagram',
    x: 'X',
    facebook: 'Facebook',
    youtube: 'YouTube',
    linkedin: 'LinkedIn',
  };
  return Object.entries(s)
    .filter(([, url]) => Boolean(url))
    .map(([key, url]) => ({ key, label: labels[key] || key, url }));
});

useHead(() => ({
  title: profile.value ? `${profile.value.name} | Kreator Portofa` : 'Profil Kreator | Portofa',
}));
</script>

<template>
  <div class="container creator-page">
    <NuxtLink to="/" class="back-link mono">&larr; {{ t('Kembali ke Explore', 'Back to Explore') }}</NuxtLink>

    <div v-if="pending" class="card panel">{{ t('Memuat profil kreator...', 'Loading creator profile...') }}</div>
    <div v-else-if="error || !profile" class="card panel">
      <h1>{{ t('Kreator tidak ditemukan', 'Creator not found') }}</h1>
      <p class="muted">{{ t('Profil kreator tidak tersedia atau belum memiliki karya.', 'This creator profile is unavailable or has no published works yet.') }}</p>
    </div>

    <template v-else>
      <section class="card profile-head">
        <div class="profile-id">
          <img v-if="profile.avatarUrl" :src="profile.avatarUrl" :alt="profile.name" class="avatar-lg avatar-img" />
          <div v-else class="avatar-lg">{{ profile.name.slice(0, 2).toUpperCase() }}</div>
          <div class="profile-meta">
            <div class="name-row">
              <h1>{{ profile.name }}</h1>
              <span class="mono role-pill">{{ profile.role }}</span>
            </div>
            <p v-if="profile.bio" class="bio">{{ profile.bio }}</p>
            <p v-else class="muted">{{ t('Kreator aktif di Portofa.', 'Active creator on Portofa.') }}</p>
            <div class="links-row">
              <a
                v-if="profile.portfolioUrl"
                :href="profile.portfolioUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="mono ext-pill"
              >
                {{ t('Website / Portofolio', 'Website / Portfolio') }}
              </a>
              <a
                v-for="item in socialItems"
                :key="item.key"
                :href="item.url"
                target="_blank"
                rel="noopener noreferrer"
                class="mono ext-pill"
              >
                {{ item.label }}
              </a>
              <span class="mono count-pill">{{ works.length }} {{ t('Karya Terbit', 'Published Works') }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="works-sec">
        <h2>{{ t('Karya oleh', 'Works by') }} {{ profile.name }}</h2>
        <div v-if="works.length === 0" class="card panel muted">{{ t('Belum ada karya yang dipublikasikan.', 'No works published yet.') }}</div>
        <div v-else class="grid">
          <WorkCard v-for="w in works" :key="w.id" :work="w" />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.creator-page {
  padding-top: var(--s-lg);
  display: flex;
  flex-direction: column;
  gap: var(--s-xl);
}
.back-link {
  font-size: 13px;
  color: var(--text-muted);
  width: fit-content;
}
.back-link:hover {
  color: var(--heading);
}
.panel,
.profile-head {
  padding: var(--s-xl);
}
.profile-id {
  display: flex;
  align-items: flex-start;
  gap: var(--s-lg);
  flex-wrap: wrap;
}
.avatar-lg {
  width: 60px;
  height: 60px;
  border-radius: var(--r-full);
  background: var(--primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 20px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.avatar-img {
  object-fit: cover;
}
.profile-meta {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  max-width: 68ch;
}
.name-row {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
  flex-wrap: wrap;
}
.name-row h1 {
  font-size: 26px;
  letter-spacing: -0.03em;
}
.role-pill,
.ext-pill,
.count-pill {
  font-size: 11.5px;
  padding: 3px 10px;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  color: var(--heading);
}
.ext-pill {
  color: var(--accent);
  text-decoration: none;
}
.bio {
  font-size: 14px;
  line-height: 1.55;
  color: var(--text);
}
.muted {
  color: var(--text-muted);
  font-size: 13.5px;
}
.links-row {
  display: flex;
  gap: var(--s-xs);
  flex-wrap: wrap;
  margin-top: 4px;
}
.works-sec h2 {
  font-size: 18px;
  margin-bottom: var(--s-md);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: var(--s-xl);
}
</style>
