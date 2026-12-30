<script setup lang="ts">
const { register } = useAuth();
const { t } = useLocale();
const apiBase = useApiBase();
const router = useRouter();

useHead({ title: computed(() => `${t('Daftar Akun', 'Sign Up')} | Portofa`) });

const name = ref('');
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const role = ref<'creator' | 'player'>('creator');
const submitting = ref(false);
const errorMsg = ref('');

const passwordSteps = computed(() => {
  const val = password.value;
  const s1 = val.length >= 6;
  const s2 = /[A-Z]/.test(val);
  const s3 = /\d/.test(val) && /[^A-Za-z0-9]/.test(val);
  return [
    { id: 1, label: t('Minimal 6 karakter', 'At least 6 characters'), done: s1 },
    { id: 2, label: t('Huruf besar (A-Z)', 'Uppercase letter (A-Z)'), done: s2 },
    { id: 3, label: t('Angka & simbol (!@#)', 'Number & symbol (!@#)'), done: s3 },
  ];
});

const currentStepIndex = computed(() => {
  const idx = passwordSteps.value.findIndex((s) => !s.done);
  return idx === -1 ? 3 : idx;
});

const isPasswordValid = computed(() => passwordSteps.value.every((s) => s.done));

async function onSubmit() {
  errorMsg.value = '';
  if (!isPasswordValid.value) {
    errorMsg.value = 'Selesaikan seluruh 3 tahap syarat password terlebih dahulu.';
    return;
  }

  submitting.value = true;
  try {
    await register({
      name: name.value.trim(),
      email: email.value.trim(),
      password: password.value,
      role: role.value,
    });
    await router.push('/');
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Pendaftaran gagal.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="container auth-wrap">
    <div class="card auth-card">
      <h1>{{ t('Daftar Akun Portofa', 'Create your Portofa account') }}</h1>
      <p class="subtitle">
        {{
          t(
            'Buat akun untuk mengunggah karya, mencatat devlog, dan memberi masukan.',
            'Join to publish your works, share devlogs, and give constructive feedback.',
          )
        }}
      </p>

      <div v-if="errorMsg" class="error-box" role="alert">{{ errorMsg }}</div>

      <form class="form" @submit.prevent="onSubmit">
        <label for="reg-name">
          <span>{{ t('Nama Tampilan', 'Display Name') }}</span>
          <input id="reg-name" v-model="name" type="text" class="input" :placeholder="t('Nama kamu', 'Your name')" required />
        </label>

        <label for="reg-email">
          <span>{{ t('Email', 'Email address') }}</span>
          <input id="reg-email" v-model="email" type="email" class="input" placeholder="name@example.com" required />
        </label>

        <div class="field-group">
          <span class="field-label">{{ t('Peran Utama', 'Primary Role') }}</span>
          <div class="role-toggle" role="radiogroup" aria-label="Pilih peran utama">
            <button
              type="button"
              role="radio"
              :aria-checked="role === 'creator'"
              class="role-option"
              :class="{ active: role === 'creator' }"
              @click="role = 'creator'"
            >
              <span class="role-title">Creator</span>
              <span class="role-desc">{{ t('Unggah karya & devlog', 'Publish works & devlogs') }}</span>
            </button>
            <button
              type="button"
              role="radio"
              :aria-checked="role === 'player'"
              class="role-option"
              :class="{ active: role === 'player' }"
              @click="role = 'player'"
            >
              <span class="role-title">Player</span>
              <span class="role-desc">{{ t('Ulas & apresiasi karya', 'Explore & review works') }}</span>
            </button>
          </div>
        </div>

        <label for="reg-password">
          <span>Password</span>
          <div class="pw-wrap">
            <input
              id="reg-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              class="input pw-input"
              :placeholder="t('Ketik untuk memenuhi 3 tahap', 'Meet all 3 requirements below')"
              required
            />
            <button
              type="button"
              class="pw-toggle"
              :aria-label="showPassword ? 'Sembunyikan password' : 'Lihat password'"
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
        </label>

        <div class="pw-steps" aria-live="polite">
          <div class="pw-progress-track">
            <div class="pw-progress-fill" :style="{ width: `${(passwordSteps.filter((s) => s.done).length / 3) * 100}%` }" />
          </div>
          <div class="pw-step-list">
            <div
              v-for="(step, idx) in passwordSteps"
              :key="step.id"
              class="pw-step"
              :class="{
                done: step.done,
                active: !step.done && idx === currentStepIndex,
              }"
            >
              <span class="step-num mono tnum">{{ step.done ? '✓' : step.id }}</span>
              <span class="step-text">{{ step.label }}</span>
            </div>
          </div>
        </div>

        <button type="submit" class="btn btn-primary submit-btn" :disabled="submitting || !isPasswordValid">
          {{ submitting ? t('Mendaftar...', 'Creating account...') : t('Buat Akun', 'Create Account') }}
        </button>
      </form>

      <div class="sso-divider"><span>{{ t('atau', 'or') }}</span></div>

      <a :href="`${apiBase}/auth/google?role=${role}`" class="btn btn-secondary google-btn">
        <img src="/images/google-logo.png" alt="" width="18" height="18" aria-hidden="true" />
        <span>{{ t('Daftar dengan Google', 'Continue with Google') }}</span>
      </a>

      <p class="switch-link">
        {{ t('Sudah punya akun?', 'Already have an account?') }}
        <NuxtLink to="/login">{{ t('Masuk di sini', 'Sign in') }}</NuxtLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-wrap {
  max-width: 460px;
  padding-top: var(--s-2xl);
}
.auth-card {
  background: var(--surface);
  padding: var(--s-2xl) var(--s-xl);
  box-shadow: var(--elev-high);
}
.auth-card h1 {
  font-size: 26px;
  letter-spacing: -0.04em;
  margin-bottom: var(--s-xs);
}
.subtitle {
  color: var(--text);
  margin-bottom: var(--s-xl);
}
.error-box {
  padding: var(--s-md);
  border-radius: var(--r-md);
  background: rgba(239, 68, 68, 0.1);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35);
  color: var(--danger-text);
  margin-bottom: var(--s-lg);
  font-size: 13px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: var(--s-lg);
}
label,
.field-group {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  color: var(--heading);
  font-size: 13px;
}
.field-label {
  font-weight: 500;
}
.role-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-sm);
}
.role-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px 12px;
  border: 0;
  border-radius: var(--r-md);
  background: var(--bg);
  color: var(--text);
  box-shadow: var(--elev-low);
  text-align: left;
  transition: background-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s var(--ease-fluid);
}
.role-option:hover {
  background: var(--surface-hover);
}
.role-option.active {
  background: var(--surface-soft);
  color: var(--heading);
  box-shadow: 0 0 0 1.5px var(--primary-hover);
}
.role-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--heading);
}
.role-desc {
  font-size: 11.5px;
  color: var(--text-muted);
}
.pw-steps {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
  margin-top: -6px;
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
  border-radius: var(--r-full);
  transition: width 0.25s var(--ease-fluid);
}
.pw-step-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pw-step {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
  font-size: 12.5px;
  color: var(--text-muted);
  transition: color 0.2s ease, opacity 0.2s ease;
  opacity: 0.6;
}
.pw-step.active {
  opacity: 1;
  color: var(--heading);
}
.pw-step.done {
  opacity: 1;
  color: var(--primary-hover);
}
.step-num {
  width: 20px;
  height: 20px;
  border-radius: var(--r-full);
  display: inline-grid;
  place-items: center;
  font-size: 11px;
  background: var(--surface-soft);
  color: inherit;
  flex-shrink: 0;
}
.pw-step.done .step-num {
  background: var(--primary);
  color: #ffffff;
}
.pw-step.active .step-num {
  box-shadow: 0 0 0 1px var(--primary-hover);
}
.submit-btn {
  width: 100%;
  min-height: 44px;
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
.sso-divider {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
  margin: var(--s-md) 0;
  color: var(--text-muted);
  font-size: 12px;
}
.sso-divider::before,
.sso-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--hairline);
}
.google-btn {
  width: 100%;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-sm);
}
.switch-link {
  margin-top: var(--s-lg);
  text-align: center;
  font-size: 13px;
}
.switch-link a {
  color: var(--heading);
  text-decoration: underline;
}
</style>
