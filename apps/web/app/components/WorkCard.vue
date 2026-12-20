<script setup lang="ts">
import { CATEGORY_LIST, type WorkItem } from '@portofa/shared';

const props = defineProps<{
  work: WorkItem;
}>();

const categoryInfo = computed(() =>
  CATEGORY_LIST.find((c) => c.slug === props.work.category),
);
</script>

<template>
  <NuxtLink :to="`/works/${work.slug}`" class="work-card card">
    <div class="cover">
      <img
        v-if="work.coverImageUrl"
        :src="work.coverImageUrl"
        :alt="work.title"
        width="640"
        height="360"
        loading="lazy"
        class="cover-img"
      />
      <span class="cat-badge mono">{{ categoryInfo?.shortLabel || work.category }}</span>
      <span class="score-badge mono tnum">{{ work.trendingScore.toFixed(1) }}</span>
    </div>

    <div class="body">
      <h3 class="title">{{ work.title }}</h3>
      <p class="summary">{{ work.summary }}</p>

      <div class="tags">
        <span v-for="tag in work.tags.slice(0, 3)" :key="tag" class="tag mono">
          {{ tag }}
        </span>
      </div>

      <div class="meta">
        <span class="author">{{ work.authorName }}</span>
        <div class="stats mono tnum">
          <span>▲ {{ work.upvotes }}</span>
          <span>★ {{ work.rating.toFixed(1) }}</span>
        </div>
      </div>
    </div>
  </NuxtLink>
</template>

<style scoped>
.work-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--r-md);
}

.cover {
  position: relative;
  height: 148px;
  padding: var(--s-md);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  background-color: var(--surface);
  border-bottom: 1px solid var(--hairline);
  overflow: hidden;
}

.cover-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cat-badge,
.score-badge {
  position: relative;
  z-index: 1;
  font-size: 13px;
  line-height: 1;
  padding: var(--s-xs) var(--s-sm);
  border-radius: var(--r-full);
  background: rgba(0, 0, 0, 0.72);
  box-shadow: var(--elev-low);
}

.cat-badge {
  color: var(--heading);
}

.score-badge {
  color: var(--blue);
}

.body {
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: var(--s-md);
}

.title {
  font-size: 16px;
  font-weight: 450;
  line-height: 1.3;
  letter-spacing: -0.32px;
  color: var(--heading);
}

.summary {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.43;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-xs);
  margin-top: auto;
}

.tag {
  font-size: 13px;
  color: var(--text);
  padding: var(--s-2xs) var(--s-sm);
  border-radius: var(--r-sm);
  box-shadow: var(--elev-low);
}

.meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: var(--s-md);
  border-top: 1px solid var(--hairline);
  font-size: 13px;
}

.author {
  color: var(--heading);
  font-weight: 500;
}

.stats {
  display: flex;
  gap: var(--s-md);
  color: var(--text);
}
</style>
