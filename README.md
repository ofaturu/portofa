# Portofa

**Digital Creative Showcase & Community Hub**: *"Showcase Works, Share the Process."*

Portofa adalah platform pamer karya kreatif lintas 5 bidang (**Indie Game**, **UI/UX & Graphic Design**, **Illustration / 3D / Pixel Art**, **Photography**, dan **Web / Software / IoT**) dengan catatan proses (*devlog*), kompresi gambar WebP otomatis tanpa GPS EXIF, antrean moderasi asinkron, dan *leaderboard trending* berbasis Redis Sorted Set.

---

## Arsitektur Sistem (6 Microservices + Nuxt SSR)

```mermaid
flowchart LR
    U[Browser / Client] --> N[Nginx :8041]
    N -->|/| W[Nuxt SSR :3000]
    N -->|/uploads/| V[(portofa_uploads)]
    N -->|/api/v1/ & /docs| G[API Gateway :4000]

    W -->|SSR Internal| G
    G -->|/auth/*| A[auth-service :4001]
    G -->|/works/*| S[showcase-service :4002]
    G -->|/media/*| M[media-service :4003]
    G -->|/upvote,rating,comments,bookmark,report,inquiries| I[interaction-service :4004 + BullMQ]
    G -->|/ranking/*| R[ranking-service :4005]

    A --> DB1[(MySQL: portofa_auth)]
    S --> DB2[(MySQL: portofa_showcase)]
    I --> DB3[(MySQL: portofa_interaction)]
    M --> V

    G & A & S & I & R --> RD[(Redis 7)]
```

---

## Fitur Utama & Keamanan

- **Frontend (`frontend/`, Nuxt 4 + TypeScript)**:
  - Tata letak responsif hingga `1920x1080` dan mobile, mode Gelap/Terang dengan transisi radial wipe, serta tombol ganti bahasa langsung `ID` / `EN` di header.
  - **Auth Terpadu (`AuthCard`)**: Login & Daftar dalam satu kartu dengan transisi halus, panel showcase beranimasi, indikator kekuatan password 3 tahap, Google SSO, dan Reset Password via SMTP OTP.
  - **Syarat & Ketentuan 2 Bahasa (`TermsConsentBox`)**: Kotak persetujuan scrollable wajib saat Daftar Akun maupun Publikasikan Karya (keamanan data, anti-plagiarisme, dan moderasi).
  - **Karya & Komunitas**: Filter 5 kategori, urutan *Trending / Terbaru / Top*, *optimistic upvote* dengan rollback `429 Retry-After`, rating bintang `1-5`, panel EXIF fotografi, devlog berversi, bookmark, upload + crop avatar (maks 1 MB), kotak pesan kolaborasi kreator, serta halaman 404 interaktif.
  - **Keamanan Admin**: `/admin` dilindungi middleware SSR + client; `/docs` dan `/api/v1/openapi.json` hanya bisa diakses oleh Admin.
- **Backend (`backend/`, 6 Microservices Express.js + TypeScript)**:
  - `api-gateway` (`:4000`): Verifikasi JWT (`access`/`refresh` type check), CORS ketat (`ALLOWED_ORIGINS`), brute-force rate limit Redis, `x-internal-token`, Scalar API Docs Dark Mode (Admin-only), dan Admin Console API.
  - `auth-service` (`:4001`): Registrasi & login (`bcryptjs` cost 12), Google OAuth2 SSO, SMTP OTP reset (`timingSafeEqual`), JWT Access + Refresh `HttpOnly` cookies, dan token blacklist Redis.
  - `showcase-service` (`:4002`): CRUD karya dengan kepemilikan ketat, devlog, cache Redis, dan event cleanup.
  - `media-service` (`:4003`): Validasi *magic bytes* (PNG/JPEG/WebP), proteksi *image bomb*, batas 8 MB (cover) / 1 MB (avatar), konversi Sharp ke WebP tanpa EXIF GPS.
  - `interaction-service` (`:4004`): Upvote, rating, komentar, bookmark, laporan, pesan kolaborasi, dan **BullMQ Worker** moderasi & cleanup.
  - `ranking-service` (`:4005`): Skor *time-decay* di Redis Sorted Set + snapshot MySQL.
- **Database & Infra (`infra/`)**:
  - MySQL (`local_infile=0`, tanpa port publik) & Redis berpassword di jaringan internal `portofa_net`.
  - Nginx dengan header keamanan (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy`) serta template SSL/HTTPS di [nginx.ssl.conf.template](infra/nginx/nginx.ssl.conf.template).

---

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env` dan isi kredensial:
   ```bash
   cp .env.example .env
   ```
2. Jalankan seluruh container (`name: portofa`):
   ```bash
   docker compose up -d --build
   ```
3. Akses di `http://127.0.0.1:8041` (API health: `/api/v1/health`).

---

## Deploy & Update ke VPS (`/opt/ofaturu`)

- Panduan lengkap copy-paste deploy awal, SSL HTTPS, backup/restore, dan alur kerja solo-tim untuk update tersedia di [docs/deploy-vps.md](docs/deploy-vps.md) (dan di dalam bundle siap upload `ofaturu/DEPLOY-VPS.md`).
- Untuk update rutin di VPS:
  ```bash
  bash /opt/ofaturu/infra/scripts/update.sh
  ```
