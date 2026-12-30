import type { WorkItem } from '@portofa/shared';

export const SEED_WORKS: WorkItem[] = [
  {
    id: 'w-001',
    slug: 'senja-di-stasiun-pixel',
    title: 'Dusk at the Station: Pixel Platformer',
    category: 'game-indie',
    summary:
      'A pixel-art 2D platformer following a night courier crossing historic railway stations.',
    description:
      'Built with Godot 4 using lightweight 2D lighting shaders to maintain a steady 60 FPS in WebGL browsers. Focused on responsive jump feel, dynamic weather transitions, and open devlogs for the community.',
    authorName: 'Raka Pratama',
    authorRole: 'creator',
    coverAccent: '#FE6601',
    coverPattern: 'linear-gradient(135deg, #0F172A 0%, #3B1F11 55%, #FE6601 100%)',
    externalUrl: 'https://example.com/play/senja-stasiun',
    repoUrl: 'https://github.com/example/senja-stasiun',
    tags: ['Godot 4', 'Pixel Art', 'Platformer', 'WebGL'],
    metadata: {
      engine: 'Godot 4',
      genre: ['Platformer', 'Narrative'],
      platform: ['Web', 'Windows'],
      buildVersion: '0.4.2-alpha',
    },
    upvotes: 84,
    rating: 4.8,
    views: 612,
    trendingScore: 96.4,
    devlogs: [
      {
        id: 'd-001',
        title: 'Tuning Coyote Time & Jump Buffering',
        content:
          'Added 110ms coyote time and a 90ms jump buffer so platforming on narrow ledges feels fair and responsive.',
        versionTag: 'v0.4.2',
        createdAt: '2026-12-19T14:20:00Z',
      },
      {
        id: 'd-002',
        title: 'Tileset Optimization & WebP Asset Compression',
        content:
          'Merged 12 separate sprite sheets into 2 WebP atlases, cutting draw calls by 40%.',
        versionTag: 'v0.4.0',
        createdAt: '2026-12-16T09:10:00Z',
      },
    ],
    comments: [
      {
        id: 'c-001',
        authorName: 'Dina Kusuma',
        body: 'Love the station lighting atmosphere! Subtle rain ambience on the title screen would be a great touch.',
        createdAt: '2026-12-19T16:45:00Z',
      },
    ],
    createdAt: '2026-12-16T09:00:00Z',
  },
  {
    id: 'w-002',
    slug: 'karsa-design-system',
    title: 'Karsa UI: Dark-First Design System',
    category: 'ui-ux-design',
    summary:
      'An accessible (WCAG AA) Figma component library and color token system built for creative apps and developer dashboards.',
    description:
      'Karsa UI organizes 48 atomic components ranging from buttons and badges to data tables and modal dialogs, engineered around high-contrast slate and emerald dark surfaces.',
    authorName: 'Nadia Safitri',
    authorRole: 'creator',
    coverAccent: '#2E8B75',
    coverPattern: 'linear-gradient(135deg, #0F172A 0%, #006D5B 65%, #2E8B75 100%)',
    externalUrl: 'https://example.com/figma/karsa-ui',
    tags: ['Figma', 'Design System', 'Dark Mode', 'Accessibility'],
    metadata: {
      tools: ['Figma', 'Tokens Studio'],
      deliverables: ['Color Tokens', '48 Components', 'Interactive Prototype'],
      contrastLevel: 'WCAG AA',
    },
    upvotes: 67,
    rating: 4.9,
    views: 495,
    trendingScore: 88.2,
    devlogs: [
      {
        id: 'd-003',
        title: 'Contrast Audit for Secondary Buttons & Focus Rings',
        content:
          'Raised the focus ring contrast ratio to 4.7:1 for better visibility in brightly lit workspaces.',
        versionTag: 'v1.2.0',
        createdAt: '2026-12-18T11:30:00Z',
      },
    ],
    comments: [
      {
        id: 'c-002',
        authorName: 'Budi Santoso',
        body: 'The Plus Jakarta Sans + JetBrains Mono hierarchy looks super clean for dashboards.',
        createdAt: '2026-12-18T18:12:00Z',
      },
    ],
    createdAt: '2026-12-15T10:00:00Z',
  },
  {
    id: 'w-003',
    slug: 'diorama-bengkel-cyberpunk',
    title: 'Night Workshop Diorama (Isometric 3D)',
    category: 'illustration-3d',
    summary:
      'An isometric 3D render of a tiny robot repair shop tucked into a rainy alley with warm and cool neon lighting.',
    description:
      'Modeled and rendered in Blender using Cycles (128 samples + OpenImageDenoise), focusing on weathered metal shaders and puddle reflections.',
    authorName: 'Fajar Nugroho',
    authorRole: 'creator',
    coverAccent: '#38BDF8',
    coverPattern: 'linear-gradient(135deg, #0F172A 0%, #1E293B 45%, #0284C7 100%)',
    tags: ['Blender', 'Cycles', 'Isometric', '3D Art'],
    metadata: {
      software: ['Blender 4'],
      renderEngine: 'Cycles',
      polyCount: 42500,
    },
    upvotes: 53,
    rating: 4.7,
    views: 380,
    trendingScore: 79.5,
    devlogs: [
      {
        id: 'd-004',
        title: 'Roughness Map & Neon Bounce Lighting Pass',
        content:
          'Lowered the key area light intensity so the orange neon reflections on the wet pavement stand out.',
        versionTag: 'render-03',
        createdAt: '2026-12-17T20:00:00Z',
      },
    ],
    comments: [],
    createdAt: '2026-12-17T12:00:00Z',
  },
  {
    id: 'w-004',
    slug: 'kabut-pagi-merbabu',
    title: 'Morning Mist on Mount Merbabu Ridge',
    category: 'photography',
    summary:
      'A dawn landscape series captured at 3,100m elevation with curated EXIF metadata and automatic GPS removal.',
    description:
      'This photo series captures shifting ridge silhouettes and a sea of clouds 15 minutes before sunrise. All images are optimized to WebP with GPS coordinates stripped.',
    authorName: 'Siti Aulia',
    authorRole: 'creator',
    coverAccent: '#F59E0B',
    coverPattern: 'linear-gradient(135deg, #0F172A 0%, #451A03 55%, #D97706 100%)',
    tags: ['Landscape', 'Morning Light', 'WebP', 'EXIF'],
    metadata: {
      camera: 'Sony A6400',
      lens: '35mm f/1.8',
      iso: 200,
      shutter: '1/320s',
      gpsStripped: true,
    },
    upvotes: 49,
    rating: 4.6,
    views: 320,
    trendingScore: 74.1,
    devlogs: [],
    comments: [],
    createdAt: '2026-12-14T06:30:00Z',
  },
  {
    id: 'w-005',
    slug: 'portofa-monitoring-iot',
    title: 'Smart Server Room Temperature Node',
    category: 'web-software-iot',
    summary:
      'A real-time temperature and humidity monitoring dashboard powered by ESP32, Express.js, MySQL, and lightweight web charts.',
    description:
      'Designed for campus server labs to detect thermal spikes early with threshold alerts and a modular REST API.',
    authorName: 'Arif Rahman',
    authorRole: 'creator',
    coverAccent: '#10B981',
    coverPattern: 'linear-gradient(135deg, #0F172A 0%, #064E3B 55%, #10B981 100%)',
    repoUrl: 'https://github.com/example/server-node-iot',
    tags: ['ESP32', 'Nuxt', 'Express', 'MySQL'],
    metadata: {
      stack: ['Nuxt', 'Express.js', 'TypeScript', 'MySQL'],
      hardware: 'ESP32 + DHT22',
      demoType: 'Live Telemetry',
    },
    upvotes: 61,
    rating: 4.8,
    views: 440,
    trendingScore: 84.7,
    devlogs: [
      {
        id: 'd-005',
        title: 'Adding Rate Limiting & MQTT Retry Logic',
        content:
          'Prevented write spikes whenever the lab Wi-Fi connection drops and reconnects.',
        versionTag: 'v0.9.1',
        createdAt: '2026-12-19T08:15:00Z',
      },
    ],
    comments: [],
    createdAt: '2026-12-18T07:00:00Z',
  },
];
