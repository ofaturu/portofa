<script setup lang="ts">
const apiBase = useApiBase();
const apiOnline = ref<boolean | null>(null);
const { user } = useAuth();
const { locale, setLocale, t } = useLocale();
const isAdmin = computed(() => user.value?.role === 'admin');

watch(
  isAdmin,
  async (admin) => {
    if (!admin) return;
    try {
      const res = await $fetch<{ success: boolean }>(`${apiBase}/health`);
      apiOnline.value = Boolean(res?.success);
    } catch {
      apiOnline.value = false;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="shell">
    <AppHeader />
    <main class="main-content">
      <slot />
    </main>
    <hr class="divider" />
    <footer class="footer">
      <div class="container">
        <div class="footer-top">
          <div class="footer-brand-col">
            <div class="footer-logo">Portofa</div>
            <p class="footer-tagline">
              {{ t('Ruang Pamer Karya, Proses, & Apresiasi Kreatif.', 'Showcase Works, Share the Process, & Connect.') }}
            </p>
          </div>

          <div class="footer-col">
            <h3>{{ t('Untuk Kreator', 'For Creators') }}</h3>
            <ul>
              <li><NuxtLink to="/submit">{{ t('Publikasikan Karya', 'Publish a Work') }}</NuxtLink></li>
              <li><NuxtLink to="/my-works">{{ t('Karya Saya', 'My Works') }}</NuxtLink></li>
              <li><NuxtLink to="/saved">{{ t('Koleksi Tersimpan', 'Saved Collection') }}</NuxtLink></li>
              <li><NuxtLink to="/settings">{{ t('Pengaturan Profil', 'Profile Settings') }}</NuxtLink></li>
            </ul>
          </div>

          <div class="footer-col">
            <h3>{{ t('Kategori Karya', 'Categories') }}</h3>
            <ul>
              <li><NuxtLink to="/#explore">Indie Game</NuxtLink></li>
              <li><NuxtLink to="/#explore">UI/UX &amp; Design</NuxtLink></li>
              <li><NuxtLink to="/#explore">Illustration / 3D</NuxtLink></li>
              <li><NuxtLink to="/#explore">Photography</NuxtLink></li>
              <li><NuxtLink to="/#explore">Web / Software / IoT</NuxtLink></li>
            </ul>
          </div>

          <div class="footer-col">
            <h3>Portofa</h3>
            <ul>
              <li><NuxtLink to="/#explore">Explore</NuxtLink></li>
              <li><NuxtLink to="/#trending">Trending</NuxtLink></li>
              <li><NuxtLink to="/login">{{ t('Masuk', 'Sign In') }}</NuxtLink></li>
              <li><NuxtLink to="/register">{{ t('Daftar Akun', 'Sign Up') }}</NuxtLink></li>
            </ul>
          </div>

          <div class="footer-col">
            <h3>{{ t('Akses Cepat', 'Quick Access') }}</h3>
            <ul>
              <li><NuxtLink to="/forgot-password">{{ t('Reset Password', 'Reset Password') }}</NuxtLink></li>
              <li><NuxtLink to="/settings">{{ t('Preferensi Tampilan', 'Appearance') }}</NuxtLink></li>
              <li>
                <button type="button" class="footer-lang-btn" @click="setLocale(locale === 'id' ? 'en' : 'id')">
                  {{ locale === 'id' ? 'Switch to English (EN)' : 'Ganti ke Bahasa Indonesia (ID)' }}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <div class="footer-copy">© 2026 Portofa. Showcase Works, Share the Process.</div>
          <div class="footer-links">
            <button type="button" class="mono footer-tag footer-lang-pill" @click="setLocale(locale === 'id' ? 'en' : 'id')">
              {{ locale.toUpperCase() }}
            </button>
            <template v-if="isAdmin">
              <span class="status-badge mono" :class="{ online: apiOnline === true, offline: apiOnline === false }" role="status">
                <span class="status-dot" aria-hidden="true" />
                {{ apiOnline === true ? t('API aktif', 'API online') : apiOnline === false ? t('API tidak aktif', 'API offline') : t('Memeriksa...', 'Checking...') }}
              </span>
              <NuxtLink to="/admin" class="mono footer-tag">Console BE</NuxtLink>
              <a href="/api/v1/docs" target="_blank" rel="noopener noreferrer" class="mono footer-tag">
                API Docs (Scalar)
              </a>
            </template>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.main-content {
  flex: 1;
  padding-bottom: var(--s-4xl);
}

.footer {
  background: var(--surface);
  padding: 52px 0 28px;
  color: var(--text);
  font-size: 13px;
}

.footer-top {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) repeat(4, minmax(0, 1fr));
  gap: clamp(20px, 3vw, 40px);
  padding-bottom: 36px;
  border-bottom: 1px solid var(--hairline);
}

.footer-logo {
  font-family: var(--font-heading);
  font-size: 20px;
  font-weight: 700;
  color: var(--heading);
  letter-spacing: -0.03em;
  margin-bottom: 8px;
}

.footer-tagline {
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.55;
  max-width: 28ch;
}

.footer-col h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--heading);
  margin-bottom: 12px;
}

.footer-col ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.footer-col a,
.footer-lang-btn {
  color: var(--text-muted);
  font-size: 13px;
  transition: color 0.15s ease;
  background: transparent;
  border: 0;
  padding: 0;
  text-align: left;
  cursor: pointer;
}

.footer-col a:hover,
.footer-lang-btn:hover {
  color: var(--heading);
}

.footer-bottom {
  padding-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-md);
  flex-wrap: wrap;
}

.footer-copy {
  color: var(--text-muted);
  font-size: 12.5px;
}

.footer-lang-pill {
  border: 0;
  padding: 5px 12px;
  border-radius: var(--r-full);
  background: var(--bg);
  color: var(--heading);
  box-shadow: var(--elev-low);
  cursor: pointer;
  transition: background-color 0.2s ease;
}
.footer-lang-pill:hover {
  background: var(--surface-hover);
}

@media (max-width: 960px) {
  .footer-top {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .footer-top {
    grid-template-columns: 1fr;
  }
}

.footer-links {
  display: flex;
  align-items: center;
  gap: var(--s-lg);
  flex-wrap: wrap;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--s-xs);
  font-size: 12.5px;
  color: var(--text-muted);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--r-full);
  background: var(--text-muted);
}

.status-badge.online {
  color: var(--blue);
}

.status-badge.online .status-dot {
  background: var(--blue);
}

.status-badge.offline {
  color: var(--danger-text);
}

.status-badge.offline .status-dot {
  background: var(--danger-text);
}

.footer-tag {
  color: var(--blue);
  font-size: 13px;
}
</style>
