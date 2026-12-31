<script setup lang="ts">
const { user, fetchMe, logout } = useAuth();
const { theme, initTheme, toggleTheme } = useTheme();
const { locale, initLocale, setLocale, t } = useLocale();
const apiBase = useApiBase();
const router = useRouter();

const profileOpen = ref(false);
const menuOpen = ref(false);
const inquiryCount = ref(0);
const headerRef = ref<HTMLElement | null>(null);

async function loadInquiryCount() {
  if (!user.value) {
    inquiryCount.value = 0;
    return;
  }
  try {
    const res = await $fetch<{ success: boolean; data: any[] }>(`${apiBase}/inquiries/received`, {
      credentials: 'include',
    });
    inquiryCount.value = Array.isArray(res.data) ? res.data.length : 0;
  } catch {
    inquiryCount.value = 0;
  }
}

watch(user, () => {
  void loadInquiryCount();
});

function closeAll() {
  profileOpen.value = false;
  menuOpen.value = false;
}

function onDocClick(e: MouseEvent) {
  if (headerRef.value && !headerRef.value.contains(e.target as Node)) {
    closeAll();
  }
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeAll();
}

onMounted(() => {
  initTheme();
  initLocale();
  void fetchMe().then(() => loadInquiryCount());
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onKeyDown);
});

async function onLogout() {
  closeAll();
  await logout();
  await router.push('/');
}

async function onSwitchAccount() {
  closeAll();
  await logout();
  await router.push('/login');
}
</script>

<template>
  <header ref="headerRef" class="topbar">
    <div class="container topbar-inner">
      <div class="left">
        <NuxtLink to="/" class="logo" aria-label="Portofa Beranda" @click="closeAll">
          <img src="/favicon.png" alt="" width="24" height="24" class="logo-mark" aria-hidden="true" />
          <span class="logo-name">Portofa</span>
        </NuxtLink>

        <nav class="nav" aria-label="Navigasi utama">
          <NuxtLink to="/" class="nav-link">Explore</NuxtLink>
          <a href="/#trending" class="nav-link">Trending</a>
        </nav>
      </div>

      <!-- Urutan kanan: Publikasikan -> Nama User -> Icon Profil -> Icon Theme -> Icon Menu (garis 3) -->
      <div class="right">
        <NuxtLink to="/submit" class="btn btn-primary cta-sm" @click="closeAll">{{ t('Publikasikan', 'Publish') }}</NuxtLink>

        <template v-if="user">
          <span class="user-name mono">{{ user.name }}</span>

          <div class="menu-anchor">
            <button
              type="button"
              class="icon-btn"
              :aria-expanded="profileOpen"
              aria-label="Menu profil dan akun"
              @click="profileOpen = !profileOpen; menuOpen = false"
            >
              <span v-if="inquiryCount > 0" class="notif-dot mono">{{ inquiryCount }}</span>
              <img v-if="user.avatarUrl" :src="user.avatarUrl" :alt="user.name" class="header-avatar" />
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="8" r="3.5" stroke="currentColor" stroke-width="1.7" />
                <path
                  d="M5 19.5C5.8 16.2 8.6 14.5 12 14.5C15.4 14.5 18.2 16.2 19 19.5"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                />
              </svg>
            </button>

            <Transition name="drop-fade">
              <div v-if="profileOpen" class="dropdown-panel" role="menu" aria-label="Menu akun">
                <div class="panel-header">
                  <strong>{{ user.name }}</strong>
                  <span class="mono role-tag">{{ user.role }}</span>
                </div>
                <hr class="divider" />
                <NuxtLink :to="`/creators/${encodeURIComponent(user.id || user.name)}`" class="drop-item" role="menuitem" @click="closeAll">
                  {{ t('Profil Publik Saya', 'Public Profile') }}
                </NuxtLink>
                <NuxtLink to="/my-works" class="drop-item drop-row" role="menuitem" @click="closeAll">
                  <span>{{ t('Karya Saya', 'My Works') }}</span>
                  <span v-if="inquiryCount > 0" class="badge-count mono">{{ inquiryCount }}</span>
                </NuxtLink>
                <NuxtLink to="/saved" class="drop-item" role="menuitem" @click="closeAll">{{ t('Koleksi Tersimpan', 'Saved') }}</NuxtLink>
                <NuxtLink to="/settings" class="drop-item" role="menuitem" @click="closeAll">{{ t('Pengaturan', 'Settings') }}</NuxtLink>
                <NuxtLink v-if="user.role === 'admin'" to="/admin" class="drop-item" role="menuitem" @click="closeAll">
                  Console BE
                </NuxtLink>
                <hr class="divider" />
                <button type="button" class="drop-item" role="menuitem" @click="onSwitchAccount">{{ t('Ganti Akun', 'Switch Account') }}</button>
                <button type="button" class="drop-item danger" role="menuitem" @click="onLogout">{{ t('Keluar', 'Sign Out') }}</button>
              </div>
            </Transition>
          </div>
        </template>

        <template v-else>
          <NuxtLink to="/login" class="btn btn-secondary cta-sm" @click="closeAll">{{ t('Masuk', 'Sign In') }}</NuxtLink>
        </template>

        <button
          type="button"
          class="icon-btn lang-btn mono"
          :title="locale === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'"
          :aria-label="locale === 'id' ? 'Switch language to English' : 'Ganti bahasa ke Indonesia'"
          @click="setLocale(locale === 'id' ? 'en' : 'id')"
        >
          <span class="t-icon-swap" :data-state="locale === 'id' ? 'a' : 'b'">
            <span class="t-icon lang-code" data-icon="a">ID</span>
            <span class="t-icon lang-code" data-icon="b">EN</span>
          </span>
        </button>

        <button
          type="button"
          class="icon-btn"
          :aria-label="theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'"
          @click="toggleTheme($event)"
        >
          <span class="t-icon-swap" :data-state="theme === 'dark' ? 'a' : 'b'">
            <svg class="t-icon" data-icon="a" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.7" />
              <path
                d="M12 3V5M12 19V21M3 12H5M19 12H21M5.6 5.6L7 7M17 17L18.4 18.4M18.4 5.6L17 7M7 17L5.6 18.4"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
              />
            </svg>
            <svg class="t-icon" data-icon="b" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M20.2 14.5A8.5 8.5 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linejoin="round"
              />
            </svg>
          </span>
        </button>

        <div class="menu-anchor mobile-only">
          <button
            type="button"
            class="icon-btn"
            :aria-expanded="menuOpen"
            aria-label="Menu navigasi"
            @click="menuOpen = !menuOpen; profileOpen = false"
          >
            <span class="t-icon-swap" :data-state="menuOpen ? 'b' : 'a'">
              <svg class="t-icon" data-icon="a" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7H20M4 12H20M4 17H20"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                />
              </svg>
              <svg class="t-icon" data-icon="b" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6 6L18 18M18 6L6 18"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                />
              </svg>
            </span>
          </button>

          <Transition name="drop-fade">
            <nav v-if="menuOpen" class="dropdown-panel" aria-label="Menu utama">
              <NuxtLink to="/" class="drop-item" @click="closeAll">Explore</NuxtLink>
              <a href="/#trending" class="drop-item" @click="closeAll">Trending</a>
              <NuxtLink to="/submit" class="drop-item" @click="closeAll">Publikasikan Karya</NuxtLink>
              <NuxtLink v-if="user" to="/my-works" class="drop-item" @click="closeAll">Karya Saya</NuxtLink>
              <NuxtLink v-if="user" to="/saved" class="drop-item" @click="closeAll">Koleksi</NuxtLink>
              <NuxtLink to="/settings" class="drop-item" @click="closeAll">Pengaturan</NuxtLink>
              <NuxtLink v-if="!user" to="/login" class="drop-item" @click="closeAll">Masuk / Daftar</NuxtLink>
            </nav>
          </Transition>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 50;
  height: 62px;
  background: var(--header-bg);
  backdrop-filter: blur(12px);
  box-shadow: var(--elev-med);
}

.topbar-inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-md);
}

.left,
.right,
.nav {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
}

.logo {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--heading);
  margin-right: var(--s-sm);
}

.logo-mark {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  object-fit: cover;
}

.logo-name {
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.4px;
}

.nav-link {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-muted);
  padding: 6px 12px;
  border-radius: var(--r-full);
  transition: color 0.18s ease, background-color 0.18s ease;
}

.nav-link:hover,
.nav-link.router-link-active {
  color: var(--heading);
}

.nav-link.router-link-active {
  background: var(--surface-soft);
}

.cta-sm {
  height: 36px;
  padding: 0 16px;
  font-size: 13px;
}

.user-name {
  font-size: 13px;
  color: var(--heading);
  padding: 0 4px 0 6px;
}

.menu-anchor {
  position: relative;
}

.icon-btn {
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  color: var(--heading);
  display: inline-grid;
  place-items: center;
  transition: background-color 0.18s ease, transform 0.15s var(--ease-fluid);
}

.header-avatar {
  width: 100%;
  height: 100%;
  border-radius: var(--r-full);
  object-fit: cover;
}

.icon-btn:hover {
  background: var(--surface-hover);
}
.lang-btn {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
}
.lang-code {
  display: inline-grid;
  place-items: center;
  line-height: 1;
}

.icon-btn:active {
  transform: scale(0.94);
}

.dropdown-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 210px;
  padding: 6px;
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--elev-high);
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 70;
}

.panel-header {
  padding: 8px 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.panel-header strong {
  color: var(--heading);
  font-size: 13.5px;
}

.role-tag {
  font-size: 11px;
  color: var(--primary-hover);
}

.drop-item {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--text);
  text-align: left;
  padding: 8px 10px;
  border-radius: var(--r-md);
  font-size: 13px;
  font-weight: 500;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.drop-item:hover {
  background: var(--surface-soft);
  color: var(--heading);
}

.drop-item.danger {
  color: var(--danger-text);
}

.drop-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.badge-count {
  background: var(--accent-soft);
  color: var(--accent);
  padding: 1px 7px;
  border-radius: var(--r-full);
  font-size: 11px;
}

.notif-dot {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: var(--r-full);
  background: var(--accent);
  color: #ffffff;
  font-size: 10.5px;
  font-weight: 600;
  display: grid;
  place-items: center;
}

.mobile-only {
  display: none;
}

.drop-fade-enter-active,
.drop-fade-leave-active {
  transition: opacity 0.18s var(--ease-fluid), transform 0.18s var(--ease-fluid);
}

.drop-fade-enter-from,
.drop-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
}

@media (max-width: 820px) {
  .nav,
  .user-name {
    display: none;
  }
  .mobile-only {
    display: block;
  }
  .cta-sm,
  .icon-btn {
    min-height: 44px;
    min-width: 44px;
  }
}
</style>
