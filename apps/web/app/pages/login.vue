<script setup lang="ts">
useHead({ title: 'Masuk | Portofa' });
const { login } = useAuth();
const router = useRouter();

const email = ref('');
const password = ref('');
const submitting = ref(false);
const errorMsg = ref('');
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
          <input
            id="login-password"
            v-model="password"
            type="password"
            class="input"
            :class="{ 'input-error': errorField === 'password' }"
            placeholder="Minimal 6 karakter"
            required
          />
          <span v-if="errorField === 'password'" class="field-hint">Password tidak cocok dengan akun ini.</span>
        </label>

        <button type="submit" class="btn btn-primary submit-btn" :disabled="submitting">
          {{ submitting ? 'Memproses...' : 'Masuk' }}
        </button>
      </form>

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
.submit-btn {
  width: 100%;
  min-height: 44px;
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
