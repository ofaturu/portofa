<script setup lang="ts">
export interface SelectOption {
  label: string;
  value: string;
}

const props = defineProps<{
  modelValue: string;
  options: SelectOption[];
  ariaLabel?: string;
  compact?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const open = ref(false);
const rootRef = ref<HTMLElement | null>(null);

const selectedLabel = computed(
  () => props.options.find((o) => o.value === props.modelValue)?.label || props.modelValue,
);

function choose(val: string) {
  emit('update:modelValue', val);
  open.value = false;
}

function onDocClick(e: MouseEvent) {
  if (rootRef.value && !rootRef.value.contains(e.target as Node)) {
    open.value = false;
  }
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false;
}

onMounted(() => {
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <div ref="rootRef" class="cselect" :class="{ compact }">
    <button
      type="button"
      class="cselect-trigger"
      :aria-expanded="open"
      :aria-label="ariaLabel || selectedLabel"
      @click="open = !open"
    >
      <span class="cselect-val">{{ selectedLabel }}</span>
      <svg
        class="cselect-chevron"
        :class="{ rotated: open }"
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M4 6L8 10L12 6"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    <Transition name="cselect-pop">
      <ul v-if="open" class="cselect-menu" role="listbox" :aria-label="ariaLabel">
        <li
          v-for="opt in options"
          :key="opt.value"
          role="option"
          :aria-selected="opt.value === modelValue"
          class="cselect-option"
          :class="{ active: opt.value === modelValue }"
          @click="choose(opt.value)"
        >
          <span>{{ opt.label }}</span>
          <svg
            v-if="opt.value === modelValue"
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3.5 8.5L6.5 11.5L12.5 5"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.cselect {
  position: relative;
  width: 100%;
}

.cselect.compact {
  width: auto;
  min-width: 165px;
}

.cselect-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 14px;
  border: 0;
  border-radius: var(--r-md);
  background: var(--surface);
  color: var(--heading);
  box-shadow: var(--elev-low);
  font-size: 13.5px;
  font-weight: 500;
  text-align: left;
  transition: box-shadow 0.2s ease, background-color 0.2s ease;
}

.cselect.compact .cselect-trigger {
  padding: 8px 12px;
  border-radius: var(--r-full);
}

.cselect-trigger:hover {
  background: var(--surface-hover);
  box-shadow: var(--elev-high);
}

.cselect-val {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cselect-chevron {
  flex-shrink: 0;
  color: var(--text-muted);
  transition: transform 0.22s var(--ease-fluid);
}

.cselect-chevron.rotated {
  transform: rotate(180deg);
}

.cselect-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  min-width: 190px;
  z-index: 60;
  list-style: none;
  padding: 6px;
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--elev-high);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cselect-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--r-md);
  font-size: 13px;
  color: var(--text);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.cselect-option:hover {
  background: var(--surface-soft);
  color: var(--heading);
}

.cselect-option.active {
  background: var(--surface-soft);
  color: var(--primary-hover);
  font-weight: 500;
}

.cselect-pop-enter-active,
.cselect-pop-leave-active {
  transition: opacity 0.18s var(--ease-fluid), transform 0.18s var(--ease-fluid);
}

.cselect-pop-enter-from,
.cselect-pop-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}
</style>
