<script setup lang="ts">
const props = defineProps<{
  modelValue?: number;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  select: [score: number];
}>();

const { t } = useLocale();
const trackRef = ref<HTMLElement | null>(null);
const dragging = ref(false);
const hoverScore = ref<number | null>(null);

const displayScore = computed(() => hoverScore.value ?? props.modelValue ?? 0);

function calcScoreFromX(clientX: number): number {
  const el = trackRef.value;
  if (!el) return 1;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return 1;
  const ratio = (clientX - rect.left) / rect.width;
  return Math.min(5, Math.max(1, Math.ceil(ratio * 5)));
}

function onPointerDown(e: PointerEvent) {
  if (props.disabled) return;
  dragging.value = true;
  (e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId);
  hoverScore.value = calcScoreFromX(e.clientX);
}

function onPointerMove(e: PointerEvent) {
  if (props.disabled) return;
  if (dragging.value || e.pointerType === 'mouse') {
    hoverScore.value = calcScoreFromX(e.clientX);
  }
}

function onPointerUp(e: PointerEvent) {
  if (!dragging.value) return;
  dragging.value = false;
  const chosen = calcScoreFromX(e.clientX);
  hoverScore.value = null;
  if (!props.disabled) {
    emit('select', chosen);
  }
}

function onPointerLeave() {
  if (!dragging.value) {
    hoverScore.value = null;
  }
}

function onKeyDown(e: KeyboardEvent) {
  if (props.disabled) return;
  const current = props.modelValue || 0;
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault();
    emit('select', Math.min(5, current + 1));
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault();
    emit('select', Math.max(1, current - 1 || 1));
  }
}
</script>

<template>
  <div class="star-slider-wrap">
    <div class="star-head">
      <span class="star-label">{{ t('Beri Rating', 'Rate this work') }}</span>
      <span class="mono tnum star-value">{{ displayScore ? `${displayScore} / 5` : '0 / 5' }}</span>
    </div>

    <div
      ref="trackRef"
      class="star-track"
      :class="{ disabled }"
      role="slider"
      tabindex="0"
      aria-label="Rating bintang 1 sampai 5"
      :aria-valuemin="1"
      :aria-valuemax="5"
      :aria-valuenow="displayScore"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="dragging = false; hoverScore = null"
      @pointerleave="onPointerLeave"
      @keydown="onKeyDown"
    >
      <span
        v-for="s in 5"
        :key="s"
        class="star-cell"
        :class="{ filled: displayScore >= s }"
        aria-hidden="true"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2.8L14.85 8.58L21.22 9.51L16.61 14L17.7 20.35L12 17.35L6.3 20.35L7.39 14L2.78 9.51L9.15 8.58L12 2.8Z"
            :fill="displayScore >= s ? 'currentColor' : 'none'"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
        </svg>
      </span>
    </div>
  </div>
</template>

<style scoped>
.star-slider-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.star-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.star-label {
  font-size: 12px;
  color: var(--text-muted);
}

.star-value {
  font-size: 12px;
  color: var(--heading);
}

.star-track {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: center;
  padding: 6px 8px;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  touch-action: none;
  user-select: none;
  cursor: pointer;
}

.star-track.disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.star-cell {
  display: grid;
  place-items: center;
  height: 32px;
  color: var(--text-muted);
  transition: color 0.14s ease, transform 0.16s var(--ease-fluid);
}

.star-cell.filled {
  color: var(--accent);
  transform: scale(1.08);
}
</style>
