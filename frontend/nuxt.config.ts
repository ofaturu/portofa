export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  future: {
    compatibilityVersion: 4,
  },
  devtools: { enabled: false },
  typescript: {
    strict: true,
  },
  css: ['~/assets/main.css'],
  runtimeConfig: {
    apiInternalBase: process.env.NUXT_API_INTERNAL_BASE || 'http://localhost:4000/api/v1',
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://localhost:4000/api/v1',
      appName: 'Portofa',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'id', 'data-theme': 'dark' },
      title: 'Portofa | Showcase Works, Share the Process',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'Ruang pamer karya, proses kreatif, dan apresiasi komunitas lintas 5 bidang.',
        },
        { name: 'theme-color', content: '#0b111e' },
        { name: 'robots', content: 'index, follow' },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'Portofa' },
        { property: 'og:title', content: 'Portofa | Showcase Works, Share the Process' },
        {
          property: 'og:description',
          content: 'Ruang pamer karya, proses kreatif, dan apresiasi komunitas lintas 5 bidang.',
        },
        { property: 'og:image', content: '/images/logo-dark.png' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'Portofa | Showcase Works, Share the Process' },
        {
          name: 'twitter:description',
          content: 'Ruang pamer karya, proses kreatif, dan apresiasi komunitas lintas 5 bidang.',
        },
      ],
      script: [
        {
          innerHTML:
            "(function(){try{var t=localStorage.getItem('portofa-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();",
        },
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap',
        },
      ],
    },
  },
});
