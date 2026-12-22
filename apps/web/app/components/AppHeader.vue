<script setup lang="ts">
const apiBase = useApiBase();
const apiOnline = ref<boolean | null>(null);
const mobileMenuOpen = ref(false);
const { user, fetchMe, logout } = useAuth();

onMounted(async () => {
  void fetchMe();
  try {
    const res = await $fetch<{ success: boolean }>(`${apiBase}/health`);
    apiOnline.value = Boolean(res?.success);
  } catch {
    apiOnline.value = false;
  }
});

async function onLogout() {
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
          <NuxtLink v-if="user" to="/saved" class="nav-link">Koleksi</NuxtLink>
          <NuxtLink to="/admin" class="nav-link">Console BE</NuxtLink>
        </nav>
      </div>

      <div class="right">
        <span class="status-pill mono" :class="{ online: apiOnline === true, offline: apiOnline === false }" role="status">
          <span class="status-dot" aria-hidden="true" />
          {{ apiOnline === true ? 'API aktif' : apiOnline === false ? 'API tidak aktif' : 'Memeriksa API...' }}
        </span>
        <template v-if="user">
          <span class="user-badge mono">{{ user.name }}</span>
          <button type="button" class="btn btn-secondary cta-sm" @click="onLogout">Keluar</button>
          <NuxtLink to="/submit" class="btn btn-primary cta-sm">Publikasikan</NuxtLink>
        </template>
        <template v-else>
          <NuxtLink to="/login" class="btn btn-secondary cta-sm">Masuk</NuxtLink>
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
      <NuxtLink v-if="user" to="/saved" class="mobile-link" @click="mobileMenuOpen = false">Koleksi</NuxtLink>
      <NuxtLink to="/admin" class="mobile-link" @click="mobileMenuOpen = false">Console BE</NuxtLink>
    </nav>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 50;
  height: 64px;
  background: rgba(0, 0, 0, 0.85);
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
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  padding: var(--s-xs) var(--s-sm);
  border-radius: var(--r-md);
  transition: color 0.15s ease;
}

.nav-link:hover {
  color: var(--heading);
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
  color: #fca5a5;
}

.status-pill.offline .status-dot {
  background: #ef4444;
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
  .status-pill,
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
