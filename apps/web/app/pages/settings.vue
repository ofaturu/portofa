<script setup lang="ts">
useHead({ title: 'Pengaturan Akun | Portofa' });
const { user, fetchMe, logout } = useAuth();
const { theme, toggleTheme } = useTheme();
const router = useRouter();

onMounted(() => {
  if (!user.value) void fetchMe();
});

async function switchAccount() {
  await logout();
  await router.push('/login');
}
</script>

<template>
  <div class="container settings-wrap">
    <h1>Pengaturan</h1>
    <p class="subtitle">Kelola preferensi tampilan dan akun Portofa kamu.</p>

    <div class="settings-grid">
      <section class="card panel">
        <h2>Tampilan</h2>
        <p class="desc">Pilih tema terang atau gelap sesuai kenyamanan mata saat bekerja.</p>
        <div class="row-between">
          <span>Tema saat ini: <strong>{{ theme === 'dark' ? 'Gelap' : 'Terang' }}</strong></span>
          <button type="button" class="btn btn-secondary" @click="toggleTheme($event)">
            {{ theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap' }}
          </button>
        </div>
      </section>

      <section class="card panel">
        <h2>Akun &amp; Sesi</h2>
        <div v-if="user" class="account-info">
          <div class="kv">
            <span class="muted">Nama</span>
            <strong>{{ user.name }}</strong>
          </div>
          <div class="kv">
            <span class="muted">Email</span>
            <span class="mono">{{ user.email }}</span>
          </div>
          <div class="kv">
            <span class="muted">Peran</span>
            <span class="mono">{{ user.role }}</span>
          </div>
          <div class="btn-row">
            <NuxtLink to="/my-works" class="btn btn-secondary">Karya Saya</NuxtLink>
            <button type="button" class="btn btn-secondary" @click="switchAccount">Ganti Akun</button>
          </div>
        </div>
        <div v-else class="account-info">
          <p class="desc">Kamu belum masuk ke akun Portofa.</p>
          <div>
            <NuxtLink to="/login" class="btn btn-primary">Masuk</NuxtLink>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.settings-wrap {
  max-width: 920px;
  padding-top: var(--s-xl);
}
.settings-wrap h1 {
  font-size: 28px;
  letter-spacing: -0.03em;
  margin-bottom: var(--s-xs);
}
.subtitle {
  color: var(--text-muted);
  margin-bottom: var(--s-xl);
}
.settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-lg);
}
.panel {
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.panel h2 {
  font-size: 16px;
}
.desc {
  font-size: 13.5px;
  color: var(--text-muted);
}
.row-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-md);
  flex-wrap: wrap;
}
.account-info {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}
.kv {
  display: flex;
  justify-content: space-between;
  padding: var(--s-xs) var(--s-sm);
  border-radius: var(--r-md);
  background: var(--surface-soft);
}
.muted {
  color: var(--text-muted);
}
.btn-row {
  display: flex;
  gap: var(--s-sm);
  margin-top: var(--s-sm);
  flex-wrap: wrap;
}
@media (max-width: 720px) {
  .settings-grid {
    grid-template-columns: 1fr;
  }
}
</style>
