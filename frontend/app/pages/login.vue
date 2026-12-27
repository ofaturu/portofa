<script setup lang="ts">
useHead({ title: 'Masuk | Portofa' });
const { login } = useAuth();
const apiBase = useApiBase();
const route = useRoute();
const router = useRouter();

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const submitting = ref(false);
const errorMsg = ref(typeof route.query.sso_error === 'string' ? route.query.sso_error : '');
const errorField = ref<'email' | 'password' | null>(null);

watch(email, () => {
  if (errorField.value === 'email') {
    errorField.value = null;
    errorMsg.value = '';
  }
});

watch(password, () => {
  if (errorField.value === 'password') {
    errorField.value = null;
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
    errorMsg.value = err?.data?.error?.message || 'Gagal masuk. Periksa email dan password.';
    if (code === 'EMAIL_NOT_FOUND') {
      errorField.value = 'email';
    } else if (code === 'WRONG_PASSWORD') {
      errorField.value = 'password';
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="container auth-wrap">
    <div class="card auth-card">
      <h1>Masuk ke Portofa</h1>
      <p class="subtitle">Gunakan akun kreator atau player untuk mempublikasikan karya dan berinteraksi.</p>

      <div v-if="errorMsg" class="error-box" role="alert">{{ errorMsg }}</div>

      <form class="form" @submit.prevent="onSubmit">
        <label for="login-email">
          <span>Email</span>
          <input
            id="login-email"
            v-model="email"
            type="email"
            class="input"
            :class="{ 'input-error': errorField === 'email' }"
            placeholder="nama@email.com"
            required
          />
          <span v-if="errorField === 'email'" class="field-hint">Email ini belum terdaftar di Portofa.</span>
        </label>

        <label for="login-password">
          <span>Password</span>
          <div class="pw-wrap">
            <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              class="input pw-input"
              :class="{ 'input-error': errorField === 'password' }"
              placeholder="Minimal 6 karakter"
              required
            />
            <button
              type="button"
              class="pw-toggle"
              :aria-label="showPassword ? 'Sembunyikan password' : 'Lihat password'"
              @click="showPassword = !showPassword"
            >
              <svg v-if="showPassword" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 3L21 21M10.6 10.6A2 2 0 0 0 13.4 13.4M9.9 5.1A10.4 10.4 0 0 1 12 4.9c5.2 0 9.3 4.3 10.3 7.1a11.7 11.7 0 0 1-4.1 4.9M6.6 6.6A11.8 11.8 0 0 0 1.7 12c1 2.8 5.1 7.1 10.3 7.1 1.7 0 3.3-.4 4.7-1.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
              </svg>
              <svg v-else width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M1.7 12C2.7 9.2 6.8 4.9 12 4.9S21.3 9.2 22.3 12c-1 2.8-5.1 7.1-10.3 7.1S2.7 14.8 1.7 12Z" stroke="currentColor" stroke-width="1.7"/>
                <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7"/>
              </svg>
            </button>
          </div>
          <span v-if="errorField === 'password'" class="field-hint">Password tidak cocok dengan akun ini.</span>
        </label>

        <button type="submit" class="btn btn-primary submit-btn" :disabled="submitting">
          {{ submitting ? 'Memproses...' : 'Masuk' }}
        </button>
      </form>

      <div class="sso-divider"><span>atau</span></div>

      <a :href="`${apiBase}/auth/google`" class="btn btn-secondary google-btn">
        <img src="/images/google-logo.png" alt="" width="18" height="18" aria-hidden="true" />
        <span>Masuk dengan Google</span>
      </a>

      <p class="switch-link">
        Belum punya akun? <NuxtLink to="/register">Daftar sekarang</NuxtLink>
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
label {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  color: var(--heading);
  font-size: 13px;
}
.input-error {
  box-shadow: 0 0 0 1.5px rgba(239, 68, 68, 0.75);
}
.field-hint {
  font-size: 12px;
  color: var(--danger-text);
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
.submit-btn {
  width: 100%;
  min-height: 44px;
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
