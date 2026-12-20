<script setup lang="ts">
const { register } = useAuth();
const router = useRouter();

const name = ref('');
const email = ref('');
const password = ref('');
const role = ref<'creator' | 'player'>('creator');
const submitting = ref(false);
const errorMsg = ref('');

async function onSubmit() {
  errorMsg.value = '';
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
      <h1>Daftar Akun Portofa</h1>
      <p class="subtitle">Buat akun untuk mengunggah karya, mencatat devlog, dan memberi masukan.</p>

      <div v-if="errorMsg" class="error-box" role="alert">{{ errorMsg }}</div>

      <form class="form" @submit.prevent="onSubmit">
        <label for="reg-name">
          <span>Nama Tampilan</span>
          <input id="reg-name" v-model="name" type="text" class="input" placeholder="Nama kamu" required />
        </label>

        <label for="reg-email">
          <span>Email</span>
          <input id="reg-email" v-model="email" type="email" class="input" placeholder="nama@email.com" required />
        </label>

        <label for="reg-role">
          <span>Peran Utama</span>
          <select id="reg-role" v-model="role" class="input">
            <option value="creator">Creator (unggah karya &amp; devlog)</option>
            <option value="player">Player / Reviewer (ulas &amp; apresiasi)</option>
          </select>
        </label>

        <label for="reg-password">
          <span>Password</span>
          <input id="reg-password" v-model="password" type="password" class="input" placeholder="Minimal 6 karakter" required />
        </label>

        <button type="submit" class="btn btn-primary submit-btn" :disabled="submitting">
          {{ submitting ? 'Mendaftar...' : 'Buat Akun' }}
        </button>
      </form>

      <p class="switch-link">
        Sudah punya akun? <NuxtLink to="/login">Masuk di sini</NuxtLink>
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
  color: #fca5a5;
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
