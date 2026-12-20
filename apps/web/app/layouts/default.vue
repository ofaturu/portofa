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
          <span>Ruang Pamer Karya, Proses, &amp; Apresiasi Kreatif.</span>
        </div>
        <div class="footer-links">
          <NuxtLink to="/admin" class="mono footer-tag">Console BE</NuxtLink>
          <a href="/api/v1/docs" target="_blank" rel="noopener noreferrer" class="mono footer-tag">
            API Docs (Swagger)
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
}

.footer-tag {
  color: var(--blue);
  font-size: 13px;
}
</style>
