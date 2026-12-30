export type AppLocale = 'id' | 'en';

export function useLocale() {
  const locale = useState<AppLocale>('portofa-locale', () => 'id');

  function applyLocale(next: AppLocale) {
    locale.value = next;
    if (import.meta.client) {
      document.documentElement.setAttribute('lang', next);
      try {
        localStorage.setItem('portofa-locale', next);
      } catch {}
    }
  }

  function initLocale() {
    if (!import.meta.client) return;
    try {
      const saved = localStorage.getItem('portofa-locale');
      if (saved === 'id' || saved === 'en') {
        applyLocale(saved);
      }
    } catch {}
  }

  function t(idText: string, enText: string): string {
    return locale.value === 'en' ? enText : idText;
  }

  return { locale, initLocale, setLocale: applyLocale, t };
}
