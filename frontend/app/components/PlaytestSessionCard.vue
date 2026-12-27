<script setup lang="ts">
import type { ApiResponse } from '@portofa/shared';

const props = defineProps<{
  workId: string;
  workTitle: string;
  authorName: string;
}>();

const apiBase = useApiBase();
const { user } = useAuth();

const showForm = ref(false);
const sending = ref(false);
const statusMsg = ref('');
const errorMsg = ref('');

const form = reactive({
  senderName: user.value?.name || '',
  senderEmail: user.value?.email || '',
  purpose: 'Kolaborasi Proyek',
  message: '',
});

const purposeOptions = [
  { label: 'Kolaborasi Proyek', value: 'Kolaborasi Proyek' },
  { label: 'Rekrutmen / Pekerjaan', value: 'Rekrutmen / Pekerjaan' },
  { label: 'Diskusi Karya', value: 'Diskusi Karya' },
];

watch(user, (u) => {
  if (u) {
    if (!form.senderName) form.senderName = u.name;
    if (!form.senderEmail) form.senderEmail = u.email;
  }
});

let timer: ReturnType<typeof setTimeout> | null = null;
function setFeedback(ok: string, err = '') {
  statusMsg.value = ok;
  errorMsg.value = err;
  if (timer) clearTimeout(timer);
  if (ok || err) {
    timer = setTimeout(() => {
      statusMsg.value = '';
      errorMsg.value = '';
    }, 5000);
  }
}
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});

async function submitInquiry() {
  if (sending.value) return;
  sending.value = true;
  setFeedback('', '');
  try {
    const res = await $fetch<ApiResponse<{ id: string; sent: boolean }>>(
      `${apiBase}/works/${props.workId}/contact`,
      {
        method: 'POST',
        credentials: 'include',
        body: {
          senderName: form.senderName,
          senderEmail: form.senderEmail,
          purpose: form.purpose,
          message: form.message,
        },
      },
    );
    if (res.success) {
      form.message = '';
      showForm.value = false;
      setFeedback(`Pesan untuk ${props.authorName} berhasil dikirim.`);
    }
  } catch (err: any) {
    setFeedback('', err?.data?.error?.message || 'Gagal mengirim pesan ke kreator.');
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="contact-card">
    <div class="cc-head">
      <h3>Kolaborasi &amp; Rekrutmen</h3>
      <span class="mono status-badge">Terbuka</span>
    </div>
    <p class="cc-desc">
      Tertarik berkolaborasi atau merekrut <strong>{{ authorName }}</strong> terkait karya
      <strong>{{ workTitle }}</strong>?
    </p>

    <button
      v-if="!showForm"
      type="button"
      class="btn btn-primary cc-btn"
      @click="showForm = true"
    >
      Hubungi Kreator
    </button>

    <form v-else class="cc-form" @submit.prevent="submitInquiry">
      <input
        v-model="form.senderName"
        type="text"
        class="input cc-input"
        placeholder="Nama Anda"
        required
      />
      <input
        v-model="form.senderEmail"
        type="email"
        class="input cc-input"
        placeholder="Email aktif Anda"
        required
      />
      <CustomSelect v-model="form.purpose" :options="purposeOptions" aria-label="Tujuan menghubungi kreator" />
      <textarea
        v-model="form.message"
        rows="3"
        class="input cc-input"
        placeholder="Jelaskan tawaran kolaborasi, proyek, atau rekrutmen (min. 10 karakter)..."
        required
      />
      <div class="cc-actions">
        <button type="button" class="btn btn-secondary cc-btn-sm" @click="showForm = false">Batal</button>
        <button type="submit" class="btn btn-primary cc-btn-sm" :disabled="sending">
          {{ sending ? 'Mengirim...' : 'Kirim Pesan' }}
        </button>
      </div>
    </form>

    <p v-if="statusMsg" class="cc-ok" role="status">{{ statusMsg }}</p>
    <p v-if="errorMsg" class="cc-err" role="alert">{{ errorMsg }}</p>
  </div>
</template>

<style scoped>
.contact-card {
  padding: var(--s-md);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}

.cc-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
}

.cc-head h3 {
  font-size: 13.5px;
  color: var(--heading);
}

.status-badge {
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: var(--r-full);
  background: var(--accent-soft);
  color: var(--accent);
}

.cc-desc {
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-muted);
}

.cc-desc strong {
  color: var(--heading);
}

.cc-btn {
  width: 100%;
  height: 36px;
  font-size: 13px;
}

.cc-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}

.cc-input {
  padding: 7px 10px;
  font-size: 12.5px;
}

.cc-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-xs);
}

.cc-btn-sm {
  height: 34px;
  font-size: 12.5px;
}

.cc-ok {
  font-size: 12px;
  color: var(--blue);
}

.cc-err {
  font-size: 12px;
  color: var(--danger-text);
}
</style>
