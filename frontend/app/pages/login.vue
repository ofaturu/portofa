<script setup lang="ts">
const { login } = useAuth();
const { t } = useLocale();
const apiBase = useApiBase();
const route = useRoute();
const router = useRouter();

useHead({ title: computed(() => `${t('Masuk', 'Sign In')} | Portofa`) });

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const submitting = ref(false);
const errorMsg = ref(typeof route.query.sso_error === 'string' ? route.query.sso_error : '');
const errorField = ref<'email' | 'password' | null>(null);
const shakingField = ref<'email' | 'password' | null>(null);

let shakeTimer: ReturnType<typeof setTimeout> | null = null;
let revertTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimers() {
  if (shakeTimer) {
    clearTimeout(shakeTimer);
    shakeTimer = null;
  }
  if (revertTimer) {
    clearTimeout(revertTimer);
    revertTimer = null;
  }
}

async function triggerShake(field: 'email' | 'password') {
  clearTimers();
  errorField.value = field;
  shakingField.value = null;
  await nextTick();
  shakingField.value = field;

  shakeTimer = setTimeout(() => {
    shakingField.value = null;
  }, 300);

  revertTimer = setTimeout(() => {
    errorField.value = null;
  }, 3280);
}

onBeforeUnmount(clearTimers);

watch(email, () => {
  if (errorField.value === 'email') {
    clearTimers();
    errorField.value = null;
    shakingField.value = null;
    errorMsg.value = '';
  }
});

watch(password, () => {
  if (errorField.value === 'password') {
    clearTimers();
    errorField.value = null;
    shakingField.value = null;
    errorMsg.value = '';
  }
});

async function onSubmit() {
  errorMsg.value = '';
  errorField.value = null;
  submitting.value = true;
  try {
    await login({ email: email.value.trim(), password: password.value });
    await router.push('/');
  } catch (err: any) {
    const code = err?.data?.error?.code;
    errorMsg.value =
      err?.data?.error?.message ||
      t('Gagal masuk. Periksa kembali email dan password Anda.', 'Sign-in failed. Please check your email and password.');
    if (code === 'EMAIL_NOT_FOUND') {
      void triggerShake('email');
    } else if (code === 'WRONG_PASSWORD') {
      void triggerShake('password');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="container auth-wrap">
    <div class="card auth-card">
      <div class="auth-head">
        <h1>{{ t('Masuk ke Portofa', 'Sign in to Portofa') }}</h1>
        <p class="subtitle">
          {{
            t(
              'Gunakan akun kreator atau player untuk mempublikasikan karya dan berinteraksi.',
              'Use your creator or player account to publish works and join the community.',
            )
          }}
        </p>
      </div>

      <div v-if="errorMsg && !errorField" class="error-box" role="alert">{{ errorMsg }}</div>

      <form class="form" @submit.prevent="onSubmit">
        <div class="field-block t-input-wrap" :class="{ 'is-error': errorField === 'email' }">
          <label for="login-email" class="field-lbl">{{ t('Email', 'Email address') }}</label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            class="input t-input"
            :class="{ 'is-error': errorField === 'email', 'is-shaking': shakingField === 'email' }"
            placeholder="name@example.com"
            required
          />
          <span class="field-hint t-error-msg">
            {{ t('Email ini belum terdaftar di Portofa.', 'No account found with this email.') }}
          </span>
        </div>

        <div class="field-block t-input-wrap" :class="{ 'is-error': errorField === 'password' }">
          <label for="login-password" class="field-lbl">Password</label>
          <div class="pw-wrap">
            <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              class="input pw-input t-input"
              :class="{ 'is-error': errorField === 'password', 'is-shaking': shakingField === 'password' }"
              :placeholder="t('Minimal 6 karakter', 'At least 6 characters')"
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
          <div class="pw-foot">
            <span class="field-hint t-error-msg">
              {{ t('Password tidak cocok dengan akun ini.', 'Incorrect password for this account.') }}
            </span>
            <NuxtLink to="/forgot-password" class="forgot-link">
              {{ t('Lupa password?', 'Forgot password?') }}
            </NuxtLink>
          </div>
        </div>

        <button type="submit" class="btn btn-primary submit-btn" :disabled="submitting">
          {{ submitting ? t('Memproses...', 'Signing in...') : t('Masuk', 'Sign In') }}
        </button>
      </form>

      <div class="sso-divider"><span>{{ t('atau', 'or') }}</span></div>

      <a :href="`${apiBase}/auth/google`" class="btn btn-secondary google-btn">
        <img src="/images/google-logo.png" alt="" width="18" height="18" aria-hidden="true" />
        <span>{{ t('Masuk dengan Google', 'Continue with Google') }}</span>
      </a>

      <p class="switch-link">
        {{ t('Belum punya akun?', "Don't have an account?") }}
        <NuxtLink to="/register">{{ t('Daftar sekarang', 'Sign up') }}</NuxtLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-wrap {
  max-width: 440px;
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
.field-hint {
  font-size: 12px;
  color: var(--danger-text);
  min-height: 16px;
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
.pw-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.forgot-link {
  font-size: 12.5px;
  color: var(--text-muted);
  white-space: nowrap;
  margin-left: auto;
}
.forgot-link:hover {
  color: var(--heading);
  text-decoration: underline;
}
.submit-btn,
.google-btn {
  width: 100%;
  min-height: 44px;
}
.google-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-sm);
}
.sso-divider {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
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
