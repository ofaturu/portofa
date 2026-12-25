<script setup lang="ts">
import { CATEGORY_LIST, type WorkItem } from '@portofa/shared';

const props = defineProps<{
  work: WorkItem;
}>();

const categoryInfo = computed(() =>
  CATEGORY_LIST.find((c) => c.slug === props.work.category),
);

const localUpvotes = ref(props.work.upvotes);
const localScore = ref(props.work.trendingScore);
const localUpvoted = ref(Boolean(props.work.hasUpvoted));

function onUpvoteUpdated(payload: { upvotes: number; hasUpvoted: boolean; trendingScore: number }) {
  localUpvotes.value = payload.upvotes;
  localUpvoted.value = payload.hasUpvoted;
  localScore.value = payload.trendingScore;
}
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
      <div v-else class="cover-placeholder" aria-hidden="true">
        <span class="cover-monogram mono">{{ work.title.slice(0, 2).toUpperCase() }}</span>
      </div>
      <span class="cat-badge mono">{{ categoryInfo?.shortLabel || work.category }}</span>
    </div>

    <div class="body">
      <div class="title-row">
        <h3 class="title">{{ work.title }}</h3>
        <span class="score-text mono tnum">{{ localScore.toFixed(1) }}</span>
      </div>
      <p class="summary">{{ work.summary }}</p>

      <div class="tags">
        <span v-for="tag in work.tags.slice(0, 3)" :key="tag" class="tag mono">
          {{ tag }}
        </span>
      </div>

      <div class="meta">
        <span class="author">{{ work.authorName }}</span>
        <div class="actions-right">
          <span class="rating mono tnum">{{ work.rating.toFixed(1) }}/5</span>
          <UpvoteButton
            :work-id="work.id"
            :upvotes="localUpvotes"
            :has-upvoted="localUpvoted"
            compact
            @updated="onUpvoteUpdated"
          />
        </div>
      </div>
    </div>
  </NuxtLink>
</template>

<style scoped>
.work-card {
  display: flex;
  flex-direction: column;
  overflow: visible;
  border-radius: var(--r-lg);
}

.work-card:hover {
  transform: translateY(-3px);
}

.cover {
  position: relative;
  aspect-ratio: 16 / 9;
  padding: var(--s-md);
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  background: linear-gradient(135deg, var(--art-a), var(--art-b));
  border-bottom: 1px solid var(--hairline);
  border-radius: var(--r-lg) var(--r-lg) 0 0;
  overflow: hidden;
}

.cover-img,
.cover-placeholder {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.cover-img {
  object-fit: cover;
  transition: transform 0.35s var(--ease-fluid);
}

.work-card:hover .cover-img {
  transform: scale(1.03);
}

.cover-placeholder {
  display: grid;
  place-items: center;
}

.cover-monogram {
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-muted);
  opacity: 0.35;
}

.cat-badge {
  position: relative;
  z-index: 1;
  font-size: 11.5px;
  line-height: 1;
  padding: 5px 10px;
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--heading);
  box-shadow: var(--elev-low);
}

.body {
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: var(--s-md);
}

.title-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--s-sm);
}

.title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.02em;
  color: var(--heading);
}

.score-text {
  font-size: 12px;
  color: var(--accent);
  flex-shrink: 0;
}

.summary {
  font-size: 13.5px;
  line-height: 1.5;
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
  font-size: 11.5px;
  color: var(--text-muted);
  padding: 3px 9px;
  border-radius: var(--r-full);
  background: var(--surface-soft);
}

.meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
  padding-top: var(--s-md);
  border-top: 1px solid var(--hairline);
  font-size: 13px;
}

.author {
  color: var(--heading);
  font-weight: 500;
}

.actions-right {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
}

.rating {
  color: var(--text-muted);
  font-size: 12px;
}
</style>
