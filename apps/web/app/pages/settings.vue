<script setup lang="ts">
useHead({ title: 'Pengaturan Akun | Portofa' });
const { user, fetchMe, logout, updateProfile } = useAuth();
const { theme, toggleTheme } = useTheme();
const router = useRouter();

const profileForm = reactive({
  name: '',
  bio: '',
  portfolioUrl: '',
});
const savingProfile = ref(false);
const profileNotice = ref('');
const profileError = ref('');

watch(
  user,
  (u) => {
    if (u) {
      profileForm.name = u.name;
      profileForm.bio = u.bio || '';
      profileForm.portfolioUrl = u.portfolioUrl || '';
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (!user.value) void fetchMe();
});

async function saveProfile() {
  savingProfile.value = true;
  profileNotice.value = '';
  profileError.value = '';
  try {
    await updateProfile({
      name: profileForm.name,
      bio: profileForm.bio,
      portfolioUrl: profileForm.portfolioUrl,
    });
    profileNotice.value = 'Profil berhasil disimpan.';
  } catch (err: any) {
    profileError.value = err?.data?.error?.message || 'Gagal menyimpan profil.';
  } finally {
    savingProfile.value = false;
  }
}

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
        <h2>Profil &amp; Akun</h2>
        <form v-if="user" class="account-info" @submit.prevent="saveProfile">
          <div class="kv">
            <span class="muted">Email</span>
            <span class="mono">{{ user.email }}</span>
          </div>
          <div class="kv">
            <span class="muted">Peran</span>
            <span class="mono">{{ user.role }}</span>
          </div>
          <label class="field">
            <span>Nama Tampilan</span>
            <input v-model="profileForm.name" type="text" class="input" required />
          </label>
          <label class="field">
            <span>Bio Singkat</span>
            <textarea v-model="profileForm.bio" rows="2" class="input" placeholder="Ceritakan keahlian atau fokus karyamu..." />
          </label>
          <label class="field">
            <span>Tautan Portofolio / GitHub</span>
            <input v-model="profileForm.portfolioUrl" type="url" class="input" placeholder="https://github.com/..." />
          </label>
          <p v-if="profileNotice" class="ok-msg" role="status">{{ profileNotice }}</p>
          <p v-if="profileError" class="err-msg" role="alert">{{ profileError }}</p>
          <div class="btn-row">
            <button type="submit" class="btn btn-primary" :disabled="savingProfile">
              {{ savingProfile ? 'Menyimpan...' : 'Simpan Profil' }}
            </button>
            <NuxtLink :to="`/creators/${encodeURIComponent(user.id || user.name)}`" class="btn btn-secondary">
              Lihat Profil Publik
            </NuxtLink>
            <button type="button" class="btn btn-secondary" @click="switchAccount">Ganti Akun</button>
          </div>
        </form>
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
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
  color: var(--text-muted);
}
.ok-msg {
  font-size: 12.5px;
  color: var(--blue);
}
.err-msg {
  font-size: 12.5px;
  color: var(--danger-text);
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
