<script setup lang="ts">
const apiBase = useApiBase();
const apiOnline = ref<boolean | null>(null);
const { user } = useAuth();
const { t } = useLocale();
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
      <div class="container footer-inner">
        <div class="footer-brand">
          <span class="brand-name">portofa</span>
          <span class="brand-sep" aria-hidden="true">:</span>
          <span>{{ t('Ruang Pamer Karya, Proses, & Apresiasi Kreatif.', 'Showcase Works, Share the Process, & Connect.') }}</span>
        </div>
        <div v-if="isAdmin" class="footer-links">
          <span class="status-badge mono" :class="{ online: apiOnline === true, offline: apiOnline === false }" role="status">
            <span class="status-dot" aria-hidden="true" />
            {{ apiOnline === true ? t('API aktif', 'API online') : apiOnline === false ? t('API tidak aktif', 'API offline') : t('Memeriksa...', 'Checking...') }}
          </span>
          <NuxtLink to="/admin" class="mono footer-tag">Console BE</NuxtLink>
          <a href="/api/v1/docs" target="_blank" rel="noopener noreferrer" class="mono footer-tag">
            API Docs (Scalar)
          </a>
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
  padding: var(--s-2xl) 0;
  color: var(--text);
  font-size: 13px;
}

.footer-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-md);
  flex-wrap: wrap;
}

.footer-brand {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
}

.brand-name {
  color: var(--heading);
  font-weight: 500;
}

.brand-sep {
  color: var(--text-muted);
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
