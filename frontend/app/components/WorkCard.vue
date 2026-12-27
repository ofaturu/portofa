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
      <div v-else class="cover-placeholder" :data-cat="work.category" :style="{ '--cat-accent': work.coverAccent }" aria-hidden="true">
        <div class="cover-icon-box">
          <svg v-if="work.category === 'game-indie'" width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="7" width="20" height="11" rx="5" stroke="currentColor" stroke-width="1.7" />
            <path d="M7 12.5H10M8.5 11V14M15.5 11.5H15.6M17.5 13.5H17.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <svg v-else-if="work.category === 'illustration-3d'" width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" stroke="currentColor" stroke-width="1.7" />
            <path d="M12 12L20 7.5M12 12V21M12 12L4 7.5" stroke="currentColor" stroke-width="1.5" />
          </svg>
          <svg v-else-if="work.category === 'photography'" width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M4 8H7L9 5H15L17 8H20V19H4V8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <circle cx="12" cy="13.5" r="3" stroke="currentColor" stroke-width="1.7" />
          </svg>
          <svg v-else-if="work.category === 'ui-ux-design'" width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect x="4" y="4" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.7" />
            <rect x="13" y="4" width="7" height="16" rx="1.5" stroke="currentColor" stroke-width="1.7" />
            <rect x="4" y="13" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.7" />
          </svg>
          <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="4" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.7" />
            <path d="M8 20H16M12 18V20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          </svg>
        </div>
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
        <NuxtLink
          :to="`/creators/${encodeURIComponent(work.authorId || work.authorName)}`"
          class="author"
          @click.stop
        >
          {{ work.authorName }}
        </NuxtLink>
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
  background-image:
    radial-gradient(circle at 82% 22%, color-mix(in srgb, var(--cat-accent, #fe6601) 20%, transparent), transparent 56%),
    radial-gradient(rgba(148, 163, 184, 0.2) 1px, transparent 1px);
  background-size: 100% 100%, 16px 16px;
}

.cover-icon-box {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--surface);
  box-shadow: var(--elev-low);
  display: grid;
  place-items: center;
  color: var(--heading);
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
  text-decoration: none;
  border-bottom: 1px dashed transparent;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.author:hover {
  color: var(--accent);
  border-bottom-color: var(--accent);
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
