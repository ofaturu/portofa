<script setup lang="ts">
const mobileMenuOpen = ref(false);
const { user, fetchMe, logout } = useAuth();
const { theme, initTheme, toggleTheme } = useTheme();

onMounted(() => {
  initTheme();
  void fetchMe();
});

async function onLogout() {
  mobileMenuOpen.value = false;
  await logout();
  await navigateTo('/');
}
</script>

<template>
  <header class="topbar">
    <div class="container topbar-inner">
      <div class="left">
        <NuxtLink to="/" class="logo" aria-label="Portofa Beranda">
          <span class="logo-name">Portofa</span>
        </NuxtLink>

        <nav class="nav" aria-label="Navigasi utama">
          <NuxtLink to="/" class="nav-link">Explore</NuxtLink>
          <a href="/#trending" class="nav-link">Trending</a>
          <NuxtLink v-if="user" to="/my-works" class="nav-link">Karya Saya</NuxtLink>
          <NuxtLink v-if="user" to="/saved" class="nav-link">Koleksi</NuxtLink>
          <NuxtLink v-if="user?.role === 'admin'" to="/admin" class="nav-link">Console BE</NuxtLink>
        </nav>
      </div>

      <div class="right">
        <button
          type="button"
          class="btn btn-secondary cta-sm theme-toggle desktop-only"
          :aria-label="theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'"
          @click="toggleTheme($event)"
        >
          {{ theme === 'dark' ? 'Mode Terang' : 'Mode Gelap' }}
        </button>
        <template v-if="user">
          <span class="user-badge mono">{{ user.name }}</span>
          <button type="button" class="btn btn-secondary cta-sm desktop-only" @click="onLogout">Keluar</button>
          <NuxtLink to="/submit" class="btn btn-primary cta-sm">Publikasikan</NuxtLink>
        </template>
        <template v-else>
          <NuxtLink to="/login" class="btn btn-secondary cta-sm desktop-only">Masuk</NuxtLink>
          <NuxtLink to="/submit" class="btn btn-primary cta-sm">Publikasikan</NuxtLink>
        </template>
        <button
          type="button"
          class="btn btn-secondary menu-toggle"
          :aria-expanded="mobileMenuOpen"
          aria-label="Toggle menu navigasi"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          {{ mobileMenuOpen ? 'Tutup' : 'Menu' }}
        </button>
      </div>
    </div>

    <nav v-if="mobileMenuOpen" class="mobile-drawer" aria-label="Menu mobile">
      <NuxtLink to="/" class="mobile-link" @click="mobileMenuOpen = false">Explore</NuxtLink>
      <a href="/#trending" class="mobile-link" @click="mobileMenuOpen = false">Trending</a>
      <NuxtLink v-if="user" to="/my-works" class="mobile-link" @click="mobileMenuOpen = false">Karya Saya</NuxtLink>
      <NuxtLink v-if="user" to="/saved" class="mobile-link" @click="mobileMenuOpen = false">Koleksi</NuxtLink>
      <NuxtLink v-if="user?.role === 'admin'" to="/admin" class="mobile-link" @click="mobileMenuOpen = false">
        Console BE
      </NuxtLink>
      <NuxtLink v-if="!user" to="/login" class="mobile-link" @click="mobileMenuOpen = false">Masuk / Daftar</NuxtLink>
      <button v-else type="button" class="mobile-link mobile-theme-btn" @click="onLogout">
        Keluar ({{ user.name }})
      </button>
      <button
        type="button"
        class="mobile-link mobile-theme-btn"
        @click="toggleTheme($event); mobileMenuOpen = false"
      >
        {{ theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap' }}
      </button>
    </nav>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 50;
  height: 64px;
  background: var(--header-bg);
  backdrop-filter: blur(12px);
  box-shadow: var(--elev-med);
}

.topbar-inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-lg);
}

.left,
.right,
.nav {
  display: flex;
  align-items: center;
  gap: var(--s-lg);
}

.logo {
  display: inline-flex;
  align-items: center;
  gap: var(--s-sm);
  color: var(--heading);
}

.logo-name {
  font-size: 16px;
  font-weight: 500;
  letter-spacing: -0.4px;
}

.nav {
  gap: var(--s-md);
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

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--s-xs);
  font-size: 13px;
  color: var(--text);
  padding: 0 var(--s-md);
  height: 32px;
  border-radius: var(--r-full);
  box-shadow: var(--elev-low);
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--r-full);
  background: var(--border);
}

.status-pill.online {
  color: var(--blue);
}

.status-pill.online .status-dot {
  background: var(--blue);
}

.status-pill.offline {
  color: var(--danger-text);
}

.status-pill.offline .status-dot {
  background: var(--danger-text);
}

.theme-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--r-full);
  background: var(--blue);
  flex-shrink: 0;
}

.mobile-theme-btn {
  background: none;
  border: 0;
  text-align: left;
  width: 100%;
}

.user-badge {
  font-size: 13px;
  color: var(--heading);
  padding: 0 var(--s-sm);
}

.cta-sm {
  height: 36px;
  padding: 0 var(--s-lg);
  font-size: 13px;
}

.menu-toggle,
.mobile-drawer {
  display: none;
}

@media (max-width: 640px) {
  .nav,
  .desktop-only,
  .user-badge {
    display: none;
  }
  .menu-toggle {
    display: inline-flex;
    min-height: 44px;
    padding: 0 var(--s-md);
    font-size: 13px;
  }
  .mobile-drawer {
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border-bottom: 1px solid var(--hairline);
    padding: var(--s-sm) var(--s-xl) var(--s-lg);
    gap: var(--s-xs);
  }
  .mobile-link {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: var(--heading);
    font-size: 14px;
    border-bottom: 1px solid var(--hairline);
  }
  .cta-sm {
    min-height: 44px;
    padding: 0 var(--s-md);
  }
}
</style>
