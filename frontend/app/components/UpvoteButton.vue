<script setup lang="ts">
import type { ApiResponse } from '@portofa/shared';

const props = defineProps<{
  workId: string;
  upvotes: number;
  hasUpvoted?: boolean;
  compact?: boolean;
}>();

const emit = defineEmits<{
  updated: [payload: { upvotes: number; hasUpvoted: boolean; trendingScore: number }];
}>();

const { t } = useLocale();
const apiBase = useApiBase();
const busy = ref(false);
const rateLimitMsg = ref('');

let rlTimer: ReturnType<typeof setTimeout> | null = null;
function setRateLimitMsg(msg: string) {
  rateLimitMsg.value = msg;
  if (rlTimer) clearTimeout(rlTimer);
  if (msg) {
    rlTimer = setTimeout(() => {
      rateLimitMsg.value = '';
    }, 5000);
  }
}
onBeforeUnmount(() => {
  if (rlTimer) clearTimeout(rlTimer);
});

const localUpvotes = ref(props.upvotes);
const localUpvoted = ref(Boolean(props.hasUpvoted));

watch(
  () => [props.upvotes, props.hasUpvoted] as const,
  ([u, voted]) => {
    localUpvotes.value = u;
    localUpvoted.value = Boolean(voted);
  },
);

async function toggleUpvote() {
  if (busy.value) return;
  rateLimitMsg.value = '';

  const prevUpvotes = localUpvotes.value;
  const prevVoted = localUpvoted.value;
  localUpvoted.value = !prevVoted;
  localUpvotes.value = Math.max(0, prevUpvotes + (localUpvoted.value ? 1 : -1));
  busy.value = true;

  try {
    const out = await $fetch<
      ApiResponse<{ upvotes: number; hasUpvoted: boolean; trendingScore: number }>
    >(`${apiBase}/works/${props.workId}/upvote`, {
      method: 'POST',
      credentials: 'include',
    });

    if (out.success) {
      localUpvotes.value = out.data.upvotes;
      localUpvoted.value = out.data.hasUpvoted;
      emit('updated', out.data);
    }
  } catch (err: any) {
    localUpvotes.value = prevUpvotes;
    localUpvoted.value = prevVoted;

    const status = err?.statusCode || err?.response?.status;
    if (status === 429) {
      const retryAfter = err?.response?.headers?.get?.('Retry-After') || 'beberapa';
      setRateLimitMsg(`Terlalu cepat (429). Coba lagi dalam ${retryAfter} detik.`);
    } else {
      setRateLimitMsg(err?.data?.error?.message || 'Gagal memperbarui upvote.');
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="upvote-wrap">
    <button
      type="button"
      class="upvote-btn tnum"
      :class="{ active: localUpvoted, compact }"
      :disabled="busy"
      :aria-pressed="localUpvoted"
      @click.stop.prevent="toggleUpvote"
    >
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M8 3.5L13 9.5H3L8 3.5Z"
          :fill="localUpvoted ? 'currentColor' : 'none'"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
      </svg>
      <span v-if="!compact">{{ localUpvoted ? t('Di-upvote', 'Upvoted') : t('Upvote Karya', 'Upvote') }}</span>
      <span class="mono count">{{ localUpvotes }}</span>
    </button>
    <p v-if="rateLimitMsg" class="rl-msg" role="alert">{{ rateLimitMsg }}</p>
  </div>
</template>

<style scoped>
.upvote-wrap {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  flex-shrink: 0;
}

.upvote-wrap:has(.upvote-btn:not(.compact)) {
  width: 100%;
}

.upvote-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  width: 100%;
  padding: 0 16px;
  border: 0;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  color: var(--heading);
  font-size: 13.5px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 0.2s ease, color 0.2s ease, transform 0.15s var(--ease-fluid);
}

.upvote-btn.compact {
  height: 30px;
  width: auto;
  min-width: 60px;
  padding: 0 11px;
  font-size: 12.5px;
}

.upvote-btn:hover:not(:disabled) {
  background: var(--accent-soft);
  color: var(--accent);
}

.upvote-btn:active:not(:disabled) {
  transform: scale(0.95);
}

.upvote-btn.active {
  background: var(--accent);
  color: #ffffff;
}

.rl-msg {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 30;
  width: max-content;
  max-width: 230px;
  padding: 6px 10px;
  border-radius: var(--r-md);
  background: var(--surface);
  box-shadow: var(--elev-high), 0 0 0 1px rgba(239, 68, 68, 0.45);
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--danger-text);
  pointer-events: none;
}
</style>
