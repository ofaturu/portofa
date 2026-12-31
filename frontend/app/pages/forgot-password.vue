<script setup lang="ts">
const { t } = useLocale();
const apiBase = useApiBase();
const router = useRouter();

useHead({ title: computed(() => `${t('Lupa Password', 'Reset Password')} | Portofa`) });

const step = ref<1 | 2>(1);
const email = ref('');
const code = ref('');
const newPassword = ref('');
const showPassword = ref(false);
const busy = ref(false);
const noticeMsg = ref('');
const errorMsg = ref('');

const passwordSteps = computed(() => {
  const val = newPassword.value;
  return [
    { id: 1, label: t('Minimal 6 karakter', 'At least 6 characters'), done: val.length >= 6 },
    { id: 2, label: t('Huruf besar (A-Z)', 'Uppercase letter (A-Z)'), done: /[A-Z]/.test(val) },
    { id: 3, label: t('Angka & simbol (!@#)', 'Number & symbol (!@#)'), done: /\d/.test(val) && /[^A-Za-z0-9]/.test(val) },
  ];
});

const currentStepIndex = computed(() => {
  const idx = passwordSteps.value.findIndex((s) => !s.done);
  return idx === -1 ? 3 : idx;
});

const isPasswordValid = computed(() => passwordSteps.value.every((s) => s.done));

async function requestCode() {
  errorMsg.value = '';
  noticeMsg.value = '';
  busy.value = true;
  try {
    const res = await $fetch<{ success: boolean; data: { mode?: string } }>(`${apiBase}/auth/forgot-password`, {
      method: 'POST',
      body: { email: email.value.trim() },
    });
    noticeMsg.value =
      res?.data?.mode === 'console'
        ? t(
            'SMTP belum dikonfigurasi. Kode 6 digit dicetak di log auth-service.',
            'SMTP is not configured yet. Check the auth-service logs for your 6-digit code.',
          )
        : t(
            'Jika email terdaftar, kode verifikasi 6 digit telah dikirim ke inbox Anda.',
            'If an account matches this email, a 6-digit verification code has been sent.',
          );
    step.value = 2;
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || t('Gagal mengirim kode verifikasi.', 'Failed to send verification code.');
  } finally {
    busy.value = false;
  }
}

async function submitReset() {
  errorMsg.value = '';
  noticeMsg.value = '';
  if (!isPasswordValid.value) {
    errorMsg.value = t('Penuhi seluruh syarat password baru terlebih dahulu.', 'Please complete all password requirements.');
    return;
  }
  busy.value = true;
  try {
    await $fetch(`${apiBase}/auth/reset-password`, {
      method: 'POST',
      body: {
        email: email.value.trim(),
        code: code.value.trim(),
        newPassword: newPassword.value,
      },
    });
    await router.push('/login');
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || t('Gagal mengatur ulang password.', 'Failed to reset password.');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="container auth-wrap">
    <div class="card auth-card">
      <div class="auth-head">
        <h1>{{ t('Reset Password', 'Reset your password') }}</h1>
        <p class="subtitle">
          {{
            step === 1
              ? t(
                  'Masukkan email akun Portofa Anda untuk menerima kode verifikasi 6 digit.',
                  'Enter your Portofa email address to receive a 6-digit verification code.',
                )
              : t(
                  'Masukkan kode 6 digit yang dikirim ke email Anda beserta password baru.',
                  'Enter the 6-digit code sent to your email and choose a new password.',
                )
          }}
        </p>
      </div>

      <div v-if="noticeMsg" class="ok-box" role="status">{{ noticeMsg }}</div>
      <div v-if="errorMsg" class="error-box" role="alert">{{ errorMsg }}</div>

      <form v-if="step === 1" class="form" @submit.prevent="requestCode">
        <div class="field-block">
          <label for="fp-email" class="field-lbl">{{ t('Email', 'Email address') }}</label>
          <input id="fp-email" v-model="email" type="email" class="input" placeholder="name@example.com" required />
        </div>
        <button type="submit" class="btn btn-primary submit-btn" :disabled="busy">
          {{ busy ? t('Mengirim...', 'Sending...') : t('Kirim Kode Verifikasi', 'Send Verification Code') }}
        </button>
      </form>

      <form v-else class="form" @submit.prevent="submitReset">
        <div class="field-block">
          <label for="fp-code" class="field-lbl">{{ t('Kode Verifikasi (6 Digit)', 'Verification Code (6 Digits)') }}</label>
          <input
            id="fp-code"
            v-model="code"
            type="text"
            inputmode="numeric"
            maxlength="6"
            class="input mono"
            placeholder="123456"
            required
          />
        </div>

        <div class="field-block">
          <label for="fp-pw" class="field-lbl">{{ t('Password Baru', 'New Password') }}</label>
          <div class="pw-wrap">
            <input
              id="fp-pw"
              v-model="newPassword"
              :type="showPassword ? 'text' : 'password'"
              class="input pw-input"
              :placeholder="t('Buat password baru yang kuat', 'Create a strong new password')"
              required
            />
            <button
              type="button"
              class="pw-toggle"
              :aria-label="showPassword ? t('Sembunyikan password', 'Hide password') : t('Lihat password', 'Show password')"
              @click="showPassword = !showPassword"
            >
              <span class="t-icon-swap" :data-state="showPassword ? 'b' : 'a'">
                <svg class="t-icon" data-icon="a" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M1.7 12C2.7 9.2 6.8 4.9 12 4.9S21.3 9.2 22.3 12c-1 2.8-5.1 7.1-10.3 7.1S2.7 14.8 1.7 12Z" stroke="currentColor" stroke-width="1.7"/>
                  <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7"/>
                </svg>
                <svg class="t-icon" data-icon="b" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M3 3L21 21M10.6 10.6A2 2 0 0 0 13.4 13.4M9.9 5.1A10.4 10.4 0 0 1 12 4.9c5.2 0 9.3 4.3 10.3 7.1a11.7 11.7 0 0 1-4.1 4.9M6.6 6.6A11.8 11.8 0 0 0 1.7 12c1 2.8 5.1 7.1 10.3 7.1 1.7 0 3.3-.4 4.7-1.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                </svg>
              </span>
            </button>
          </div>
        </div>

        <div class="pw-steps" aria-live="polite">
          <div class="pw-progress-track">
            <div class="pw-progress-fill" :style="{ width: `${(passwordSteps.filter((s) => s.done).length / 3) * 100}%` }" />
          </div>
          <div class="pw-step-list">
            <div
              v-for="(s, idx) in passwordSteps"
              :key="s.id"
              class="pw-step"
              :class="{ done: s.done, active: !s.done && idx === currentStepIndex }"
            >
              <span class="step-num mono tnum">{{ s.done ? '✓' : s.id }}</span>
              <span class="step-text">{{ s.label }}</span>
            </div>
          </div>
        </div>

        <button type="submit" class="btn btn-primary submit-btn" :disabled="busy || !isPasswordValid">
          {{ busy ? t('Menyimpan...', 'Resetting...') : t('Simpan Password Baru', 'Reset Password') }}
        </button>
      </form>

      <p class="switch-link">
        <NuxtLink to="/login">&larr; {{ t('Kembali ke halaman masuk', 'Back to sign in') }}</NuxtLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-wrap {
  max-width: 480px;
  margin: 0 auto;
  padding-top: var(--s-2xl);
}
.auth-card {
  background: var(--surface);
  padding: 32px;
  box-shadow: var(--elev-high);
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.auth-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.auth-head h1 {
  font-size: 26px;
  letter-spacing: -0.04em;
}
.subtitle {
  color: var(--text-muted);
  font-size: 13.5px;
  line-height: 1.5;
}
.ok-box {
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: rgba(0, 112, 243, 0.12);
  box-shadow: 0 0 0 1px rgba(0, 112, 243, 0.4);
  color: var(--heading);
  font-size: 13px;
}
.error-box {
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: rgba(239, 68, 68, 0.1);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35);
  color: var(--danger-text);
  font-size: 13px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.field-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field-lbl {
  color: var(--heading);
  font-size: 13px;
  font-weight: 500;
}
.pw-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.pw-input {
  width: 100%;
  padding-right: 42px;
}
.pw-toggle {
  position: absolute;
  right: 8px;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: var(--r-full);
  background: transparent;
  color: var(--text-muted);
  display: grid;
  place-items: center;
}
.pw-toggle:hover {
  color: var(--heading);
  background: var(--surface-soft);
}
.pw-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pw-progress-track {
  height: 4px;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  overflow: hidden;
}
.pw-progress-fill {
  height: 100%;
  background: var(--primary-hover);
  transition: width 0.25s var(--ease-fluid);
}
.pw-step-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pw-step {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-muted);
}
.pw-step.active {
  color: var(--heading);
}
.pw-step.done {
  color: var(--blue);
}
.step-num {
  width: 18px;
  height: 18px;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  display: grid;
  place-items: center;
  font-size: 11px;
}
.submit-btn {
  width: 100%;
  min-height: 44px;
}
.switch-link {
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}
.switch-link a {
  color: var(--heading);
  text-decoration: underline;
}
</style>
