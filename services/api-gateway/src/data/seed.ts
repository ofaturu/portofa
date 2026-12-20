import type { WorkItem } from '@portofa/shared';

export const SEED_WORKS: WorkItem[] = [
  {
    id: 'w-001',
    slug: 'senja-di-stasiun-pixel',
    title: 'Senja di Stasiun: Pixel Platformer',
    category: 'game-indie',
    summary:
      'Game platformer 2D bergaya pixel-art tentang perjalanan kurir malam melintasi stasiun kereta tua di Nusantara.',
    description:
      'Dikembangkan dengan Godot 4 menggunakan shader pencahayaan 2D ringan agar tetap berjalan 60 FPS di browser WebGL. Fokus utama proyek ini adalah ritme lompatan yang responsif, transisi cuaca dinamis, dan dokumentasi devlog terbuka untuk komunitas.',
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
          'Menambahkan coyote time 110ms dan jump buffer 90ms sehingga kontrol lompatan di platform sempit terasa jauh lebih adil.',
        versionTag: 'v0.4.2',
        createdAt: '2026-12-19T14:20:00Z',
      },
      {
        id: 'd-002',
        title: 'Optimasi Tileset & Kompresi Aset WebP',
        content:
          'Menggabungkan atlas sprite dari 12 file terpisah menjadi 2 atlas WebP untuk memangkas draw call sebesar 40%.',
        versionTag: 'v0.4.0',
        createdAt: '2026-12-16T09:10:00Z',
      },
    ],
    comments: [
      {
        id: 'c-001',
        authorName: 'Dina Kusuma',
        body: 'Atmosfer lampu stasiunnya kuat banget! Mungkin bisa ditambah efek suara hujan pelan di menu awal.',
        createdAt: '2026-12-19T16:45:00Z',
      },
    ],
    createdAt: '2026-12-16T09:00:00Z',
  },
  {
    id: 'w-002',
    slug: 'karsa-design-system',
    title: 'Karsa UI — Design System Mode Gelap',
    category: 'ui-ux-design',
    summary:
      'Sistem komponen Figma dan token warna aksesibel (WCAG AA) khusus aplikasi kreatif dan dashboard developer.',
    description:
      'Karsa UI menyusun 48 komponen atomik mulai dari button, badge, data table, hingga modal dialog dengan dukungan penuh kontras gelap berbasis slate dan emerald.',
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
        title: 'Audit Kontras Tombol Sekunder & Input Focus',
        content:
          'Meningkatkan rasio kontras border focus ring ke 4.7:1 agar nyaman dipakai pada monitor ruangan terang.',
        versionTag: 'v1.2.0',
        createdAt: '2026-12-18T11:30:00Z',
      },
    ],
    comments: [
      {
        id: 'c-002',
        authorName: 'Budi Santoso',
        body: 'Hierarki tipografi Plus Jakarta Sans + JetBrains Mono ini rapi sekali untuk dashboard.',
        createdAt: '2026-12-18T18:12:00Z',
      },
    ],
    createdAt: '2026-12-15T10:00:00Z',
  },
  {
    id: 'w-003',
    slug: 'diorama-bengkel-cyberpunk',
    title: 'Diorama Bengkel Malam (Isometric 3D)',
    category: 'illustration-3d',
    summary:
      'Render isometrik 3D bengkel robot kecil di sudut gang hujan dengan pencahayaan neon hangat dan dingin.',
    description:
      'Dibuat sepenuhnya di Blender menggunakan Cycles (128 samples + OpenImageDenoise) dengan fokus pada material logam usang dan pantulan genangan air.',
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
        title: 'Eksperimen Roughness Map & Neon Bounce',
        content:
          'Menurunkan intensity area light utama agar pantulan neon oranye di lantai basah lebih menonjol.',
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
    title: 'Kabut Pagi di Punggung Merbabu',
    category: 'photography',
    summary:
      'Rangkaian foto lanskap fajar di ketinggian 3.100 mdpl dengan metadata EXIF terkurasi dan lokasi GPS dibersihkan otomatis.',
    description:
      'Seri foto ini menangkap transisi siluet bukit dan lautan awan tepat 15 menit sebelum matahari terbit. Seluruh aset gambar telah dikonversi ke WebP dan dibersihkan dari koordinat GPS.',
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
    title: 'Smart Node Sensor Suhu Ruang Server',
    category: 'web-software-iot',
    summary:
      'Dashboard pemantauan suhu & kelembapan real-time berbasis ESP32, Express.js, MySQL, dan grafik web ringan.',
    description:
      'Dirancang untuk ruang server laboratorium kampus agar dapat mendeteksi kenaikan suhu lebih cepat dengan notifikasi ambang batas dan arsitektur API modular.',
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
        title: 'Menambahkan Rate Limiting & Retry MQTT',
        content:
          'Mencegah lonjakan penulisan data ketika koneksi Wi-Fi laboratorium putus-nyambung.',
        versionTag: 'v0.9.1',
        createdAt: '2026-12-19T08:15:00Z',
      },
    ],
    comments: [],
    createdAt: '2026-12-18T07:00:00Z',
  },
];
