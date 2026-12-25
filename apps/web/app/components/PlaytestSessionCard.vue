<script setup lang="ts">
import type { WorkCategory } from '@portofa/shared';

const props = defineProps<{
  category: WorkCategory;
  workTitle: string;
}>();

const joined = ref(false);
const slotsLeft = ref(props.category === 'game-indie' ? 4 : 6);

function toggleJoin() {
  if (joined.value) {
    joined.value = false;
    slotsLeft.value += 1;
  } else if (slotsLeft.value > 0) {
    joined.value = true;
    slotsLeft.value -= 1;
  }
}
</script>

<template>
  <div class="playtest-card">
    <div class="pt-head">
      <h3>{{ category === 'game-indie' ? 'Sesi Playtest Terjadwal' : 'Sesi Critique Terbuka' }}</h3>
      <span class="mono quota-badge tnum">Sisa {{ slotsLeft }} slot</span>
    </div>
    <p class="pt-desc">
      Uji coba &amp; diskusi langsung untuk <strong>{{ workTitle }}</strong> bersama kreator.
    </p>
    <button
      type="button"
      class="btn pt-btn"
      :class="joined ? 'btn-secondary' : 'btn-primary'"
      @click="toggleJoin"
    >
      {{ joined ? 'Terdaftar (Batalkan)' : 'Daftar Sesi' }}
    </button>
  </div>
</template>

<style scoped>
.playtest-card {
  padding: var(--s-md);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}

.pt-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
}

.pt-head h3 {
  font-size: 13.5px;
  color: var(--heading);
}

.quota-badge {
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: var(--r-full);
  background: var(--accent-soft);
  color: var(--accent);
}

.pt-desc {
  font-size: 12.5px;
  color: var(--text-muted);
}

.pt-desc strong {
  color: var(--heading);
}

.pt-btn {
  width: 100%;
  height: 34px;
  font-size: 13px;
}
</style>
