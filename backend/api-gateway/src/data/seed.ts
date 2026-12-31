import type { WorkItem } from '@portofa/shared';

export const SEED_WORKS: WorkItem[] = [
  {
    id: 'w-001',
    slug: 'portofa-creative-showcase-hub',
    title: 'Portofa: Digital Creative Showcase & Community Hub',
    category: 'web-software-iot',
    summary:
      'A full-stack creative showcase platform across 5 disciplines with process devlogs, WebP media pipeline, and real-time trending rankings.',
    description:
      'Built with Nuxt 4, TypeScript, and 6 Express.js microservices backed by MySQL, Redis, BullMQ, Sharp, and Nginx. Features Google SSO, SMTP password reset, time-decay trending scores, and strict security isolation.',
    authorName: 'ofaturu',
    authorRole: 'creator',
    coverImageUrl: '/images/works/portofa.webp',
    coverAccent: '#2E8B75',
    coverPattern: 'linear-gradient(135deg, #0b0d11 0%, #13161c 55%, #2E8B75 100%)',
    repoUrl: 'https://github.com/ofaturu/portofa',
    tags: ['Nuxt 4', 'Express.js', 'TypeScript', 'MySQL', 'Redis'],
    metadata: {
      stack: ['Nuxt 4', 'Express.js', 'TypeScript', 'MySQL', 'Redis'],
      architecture: '6 Microservices + API Gateway',
      license: 'MIT',
    },
    upvotes: 92,
    rating: 4.9,
    views: 640,
    trendingScore: 96.5,
    devlogs: [
      {
        id: 'd-001',
        title: 'Security Hardening & Unified AuthCard',
        content:
          'Locked admin routes on SSR, added internal service tokens, and unified Login/Register into a responsive split-layout AuthCard.',
        versionTag: 'v1.2.0',
        createdAt: '2026-12-31T09:00:00Z',
      },
      {
        id: 'd-002',
        title: 'WebP Media Pipeline Without GPS EXIF',
        content:
          'Configured Sharp to resize uploads and strip GPS EXIF metadata automatically before storing optimized WebP assets.',
        versionTag: 'v1.0.0',
        createdAt: '2026-12-24T10:00:00Z',
      },
    ],
    comments: [
      {
        id: 'c-001',
        authorName: 'Community Reviewer',
        body: 'Clean microservice separation and snappy dark/light theme transition.',
        createdAt: '2026-12-30T14:20:00Z',
      },
    ],
    createdAt: '2026-12-24T08:00:00Z',
  },
  {
    id: 'w-002',
    slug: 'ftrans-vehicle-rental-web',
    title: 'FTrans: Vehicle & Luxury Car Rental Platform',
    category: 'web-software-iot',
    summary:
      'A modern web application for browsing fleets, checking availability dates, and booking vehicle rentals seamlessly.',
    description:
      'Designed and built for PemrogramanWeb_1 with a dark editorial landing experience, quick search & booking bar, fleet showcase cards, transparent rental workflow, and customer reviews.',
    authorName: 'ofaturu',
    authorRole: 'creator',
    coverImageUrl: '/images/works/ftrans.webp',
    coverAccent: '#6366F1',
    coverPattern: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 55%, #6366F1 100%)',
    repoUrl: 'https://github.com/ofaturu/PemrogramanWeb_1/tree/main/ftrans',
    tags: ['Web App', 'Vehicle Rental', 'HTML/CSS', 'JavaScript'],
    metadata: {
      type: 'Web Application',
      features: ['Fleet Catalog', 'Quick Date Booking', 'Dark UI'],
      repository: 'PemrogramanWeb_1/ftrans',
    },
    upvotes: 74,
    rating: 4.8,
    views: 512,
    trendingScore: 89.4,
    devlogs: [
      {
        id: 'd-003',
        title: 'Quick Search & Date Picker Bar',
        content:
          'Added an integrated fleet selector with pickup and return date-time pickers directly below the hero section.',
        versionTag: 'v1.1.0',
        createdAt: '2026-12-20T11:30:00Z',
      },
    ],
    comments: [],
    createdAt: '2026-12-20T10:00:00Z',
  },
  {
    id: 'w-003',
    slug: '404-health-not-found',
    title: '404: Health Not Found (2D Pixel Platformer)',
    category: 'game-indie',
    summary:
      'A vibrant 2D pixel-art action platformer set around an overgrown city hospital with custom HUD and responsive controls.',
    description:
      'An indie 2D platformer featuring crisp hand-crafted pixel-art environments, parallax city skylines, animated menu UI, and health-themed survival mechanics.',
    authorName: 'ofaturu',
    authorRole: 'creator',
    coverImageUrl: '/images/works/404-health.webp',
    coverAccent: '#FE6601',
    coverPattern: 'linear-gradient(135deg, #0F172A 0%, #3B1F11 55%, #FE6601 100%)',
    repoUrl: 'https://github.com/ofaturu/404-Health-Not-Found',
    tags: ['2D Platformer', 'Pixel Art', 'Indie Game', 'Game Design'],
    metadata: {
      genre: '2D Action Platformer',
      artStyle: 'Pixel Art',
      platform: ['Windows', 'Desktop'],
    },
    upvotes: 86,
    rating: 4.9,
    views: 588,
    trendingScore: 93.2,
    devlogs: [
      {
        id: 'd-004',
        title: 'Title Screen & Overgrown Hospital Environment',
        content:
          'Completed the pixel-art hospital courtyard backdrop, glitch-styled 404 logo, and wooden menu button states.',
        versionTag: 'v0.5.0',
        createdAt: '2026-12-19T14:20:00Z',
      },
    ],
    comments: [],
    createdAt: '2026-12-19T09:00:00Z',
  },
  {
    id: 'w-004',
    slug: 'jelajah-colomadu-mobile',
    title: 'Jelajah Colomadu: Solo Raya Tourism Mobile App',
    category: 'ui-ux-design',
    summary:
      'A mobile travel companion for exploring cultural heritage sites, culinary spots, and tourist destinations across Colomadu and Solo Raya.',
    description:
      'Built to help travelers discover iconic Solo Raya landmarks such as De Tjolomadoe with curated destination guides, interactive route pins, and mobile-first navigation.',
    authorName: 'ofaturu',
    authorRole: 'creator',
    coverImageUrl: '/images/works/jelajah-colomadu.webp',
    coverAccent: '#F59E0B',
    coverPattern: 'linear-gradient(135deg, #1C1917 0%, #451A03 55%, #F59E0B 100%)',
    repoUrl: 'https://github.com/ofaturu/jelajah-colomadu',
    tags: ['Mobile App', 'Tourism', 'Solo Raya', 'UI/UX'],
    metadata: {
      platform: 'Mobile (Android)',
      region: 'Colomadu & Solo Raya',
      focus: 'Heritage & Cultural Tourism',
    },
    upvotes: 79,
    rating: 4.8,
    views: 490,
    trendingScore: 90.1,
    devlogs: [
      {
        id: 'd-005',
        title: 'Interactive Solo Raya Heritage Map & Route Pins',
        content:
          'Added curated destination cards and map pins highlighting De Tjolomadu and nearby cultural attractions.',
        versionTag: 'v1.0.0',
        createdAt: '2026-12-18T12:00:00Z',
      },
    ],
    comments: [],
    createdAt: '2026-12-18T08:30:00Z',
  },
];
