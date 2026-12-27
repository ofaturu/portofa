export type ThemeMode = 'dark' | 'light';

export function useTheme() {
  const theme = useState<ThemeMode>('portofa-theme', () => 'dark');

  function applyTheme(next: ThemeMode) {
    theme.value = next;
    if (import.meta.client) {
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('portofa-theme', next);
      } catch {
        // Ignore storage errors
      }
    }
  }

  function initTheme() {
    if (!import.meta.client) return;
    try {
      const saved = localStorage.getItem('portofa-theme');
      if (saved === 'light' || saved === 'dark') {
        applyTheme(saved);
        return;
      }
    } catch {
      // Ignore storage errors
    }
    const attr = document.documentElement.getAttribute('data-theme');
    applyTheme(attr === 'light' ? 'light' : 'dark');
  }

  function toggleTheme(event?: MouseEvent) {
    const next: ThemeMode = theme.value === 'dark' ? 'light' : 'dark';
    if (!import.meta.client) {
      applyTheme(next);
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => void };

    if (!doc.startViewTransition || reduceMotion) {
      applyTheme(next);
      return;
    }

    const target = event?.currentTarget as HTMLElement | null;
    const rect = target?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : 32;
    const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    document.documentElement.style.setProperty('--wipe-x', `${x}px`);
    document.documentElement.style.setProperty('--wipe-y', `${y}px`);
    document.documentElement.style.setProperty('--wipe-r', `${maxR}px`);

    doc.startViewTransition(() => {
      applyTheme(next);
    });
  }

  return { theme, initTheme, toggleTheme };
}
