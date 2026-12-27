# Portofa

**Digital Creative Showcase & Community Hub**: *"Showcase Works, Share the Process."*

Portofa adalah platform pamer karya kreatif lintas 5 bidang (**Game Indie**, **UI/UX & Desain Grafis**, **Ilustrasi / 3D / Pixel Art**, **Fotografi**, dan **Web / Software / IoT**) yang dilengkapi catatan proses (*devlog*), kompresi gambar WebP otomatis, antrean moderasi asinkron, dan *leaderboard trending* berbasis Redis Sorted Set.

---

## Arsitektur Sistem (6 Microservices)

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
    G -->|/upvote,rating,comments,bookmark,report| I[interaction-service :4004 + BullMQ]
    G -->|/ranking/*| R[ranking-service :4005]

    A --> DB1[(MySQL: portofa_auth)]
    S --> DB2[(MySQL: portofa_showcase)]
    I --> DB3[(MySQL: portofa_interaction)]
    M --> V

    G & A & S & I & R --> RD[(Redis 7)]
```

---

## Struktur Monorepo (`npm Workspaces`)

- **`frontend/`**: Frontend **Nuxt 4 + TypeScript** (SSR + Dark/Light Theme, halaman 404 *word-decode* dengan partikel interaktif, serta ikon/favicon Portofa):
  - Halaman: `/`, `/works/[slug]`, `/creators/[id]` (profil publik kreator), `/submit` (*Drag & Drop WebP*), `/my-works` (kelola karya & kotak pesan kolaborasi masuk), `/saved` (koleksi bookmark), `/settings` (tema, profil, upload + crop foto profil maks 1 MB), `/login` & `/register` (email/password + **Google SSO**), dan `/admin` (Backend Console).
  - Komponen utama: `AppHeader`, `CategoryTabs`, `WorkCard`, `UpvoteButton` (*optimistic update* + rollback `429 Retry-After`), `StarRatingSlider`, `ExifMetaPanel`, `DevlogArticle`, `CustomSelect`, dan `PlaytestSessionCard` (kartu **Hubungi Kreator**).
  - Footer menampilkan status API, tautan `/admin`, dan `/docs` khusus saat login sebagai `admin`.
- **`backend/`**: 6 microservices **Express.js + TypeScript**:
  - `api-gateway` (`:4000`): Verifikasi JWT terpusat, CORS ketat (`ALLOWED_ORIGINS`), rate limit Redis (`429` + `Retry-After`), proxy layanan (termasuk redirect OAuth), **Scalar API Reference Dark Mode** (`/docs` & `/api/v1/docs`), dan Admin Console API (`/api/v1/admin/*` termasuk CRUD kategori, kelola karya, hapus user & komentar).
  - `auth-service` (`:4001`): Registrasi, login (`bcryptjs`), **Google OAuth2 SSO** (`/google` & `/google/callback`), profil & avatar pengguna (`/me`), JWT Access + Refresh cookie `HttpOnly`, token rotation, dan Redis token blacklist.
  - `showcase-service` (`:4002`): CRUD karya lintas kategori dinamis (`metadata JSON`), validasi URL `http/https`, devlog pemilik karya, cache-aside Redis (`SCAN`), dan trigger event `work.deleted`.
  - `media-service` (`:4003`): Validasi *magic bytes* (PNG/JPEG/WebP), proteksi *image bomb*, batas upload 8 MB (cover) / 1 MB (foto profil), konversi **Sharp** ke WebP + thumbnail, otomatis *strip* EXIF GPS, dan proteksi endpoint internal via `INTERNAL_SERVICE_TOKEN`.
  - `interaction-service` (`:4004`): Upvote (cooldown anti-spam), rating bintang `1-5`, komentar, bookmark, laporan konten, pesan *Hubungi Kreator* (`/works/:id/contact` & `/inquiries/received`), serta **BullMQ Worker** (`comment.moderate` & `work.deleted` cleanup).
  - `ranking-service` (`:4005`): Skor *time-decay* di Redis Sorted Set (`portofa:ranking:trending:*`) + snapshot berkala ke MySQL.
- **`packages/shared/`**: Tipe data dan helper bersama TypeScript (`@portofa/shared`).
- **`infra/`**: Konfigurasi [nginx.conf](infra/nginx/nginx.conf), [my.cnf](infra/mysql/my.cnf), [init.sh](infra/mysql/init.sh), serta skrip [backup.sh](infra/scripts/backup.sh) dan [restore.sh](infra/scripts/restore.sh).
- **`docs/`**: Runbook deploy VPS [deploy-vps.md](docs/deploy-vps.md), [portofa-openapi.json](docs/openapi/portofa-openapi.json), [portofa-collection.json](docs/bruno/portofa-collection.json), dan [benchmark-redis.mjs](docs/benchmark-redis.mjs).

---

## Menjalankan Secara Lokal (Docker Compose)

1. Salin `.env.example` menjadi `.env` dan isi seluruh kredensial:
   ```bash
   cp .env.example .env
   ```
2. Jalankan seluruh stack container (`name: portofa`):
   ```bash
   docker compose up -d --build
   ```
3. Akses aplikasi melalui satu pintu Nginx (`http://127.0.0.1:8041`):
   - **Web App:** `http://localhost:8041`
   - **Scalar API Docs (Dark Mode):** `http://localhost:8041/docs` *(atau `/api/v1/docs`)*
   - **Console BE (Admin):** `http://localhost:8041/admin`
   - **Healthcheck Agregat:** `http://localhost:8041/api/v1/health`

---

## Perintah Workspace & Pengujian

```bash
npm install
npm run build                  # Build @portofa/shared lalu seluruh workspace
npm run typecheck              # Cek TypeScript strict di seluruh workspace
node docs/benchmark-redis.mjs  # Benchmark mini Redis cache (MISS vs HIT)
```
