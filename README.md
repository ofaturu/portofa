# Portofa

**Digital Creative Showcase & Community Hub** _"Showcase Works, Share the Process."_

Portofa adalah sebuah platform pamer karya kreatif lintas 5 bidang (**Game Indie**, **UI/UX & Desain Grafis**, **Ilustrasi / 3D / Pixel Art**, **Fotografi**, dan **Web / Software / IoT**) yang dilengkapi catatan proses (_devlog_), kompresi gambar WebP otomatis, antrean moderasi asinkron, dan _leaderboard trending_ berbasis Redis Sorted Set.

---

## Arsitektur Sistem (6 Microservices)

```mermaid
flowchart LR
    U[Browser / Client] --> N[Nginx :8041]
    N -->|/| W[Nuxt SSR :3000]
    N -->|/uploads/| V[(portofa_uploads)]
    N -->|/api/v1/| G[API Gateway :4000]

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

- **`apps/web/`** — Frontend **Nuxt 3/4 + TypeScript** (SSR + dark theme, `/`, `/works/[slug]`, `/submit`, `/saved`, `/login`, `/register`, `/admin`).
- **`services/`** — 6 microservices **Express.js + TypeScript**:
  - `api-gateway` (`:4000`): Verifikasi JWT terpusat, rate limit Redis (`429` + `Retry-After`), proxy layanan, Swagger UI (`/api/v1/docs`), dan Admin Console API (`/api/v1/admin/*`).
  - `auth-service` (`:4001`): Registrasi, login (`bcryptjs`), JWT Access + Refresh cookie `HttpOnly`, token rotation, dan Redis token blacklist.
  - `showcase-service` (`:4002`): CRUD karya lintas 5 kategori (`metadata JSON`), devlog pemilik karya, cache-aside Redis, dan trigger event `work.deleted`.
  - `media-service` (`:4003`): Validasi _magic bytes_ (PNG/JPEG/WebP), proteksi _image bomb_, konversi **Sharp** ke WebP + thumbnail, serta otomatis _strip_ EXIF GPS.
  - `interaction-service` (`:4004`): Upvote (cooldown anti-spam), rating bintang `1–5`, komentar, bookmark, laporan konten, serta **BullMQ Worker** (`comment.moderate` & `work.deleted` cleanup).
  - `ranking-service` (`:4005`): Skor _time-decay_ di Redis Sorted Set (`portofa:ranking:trending:*`) + snapshot berkala ke MySQL.
- **`packages/shared/`** — Tipe data TypeScript terpusat (`@portofa/shared`).
- **`infra/`** — Konfigurasi [nginx.conf](infra/nginx/nginx.conf), [my.cnf](infra/mysql/my.cnf), [init.sh](infra/mysql/init.sh), dan skrip [backup.sh](infra/scripts/backup.sh).
- **`docs/`** — Runbook deploy VPS [deploy-vps.md](docs/deploy-vps.md), spesifikasi OpenAPI, koleksi API, dan skrip benchmark Redis.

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
   - **Console BE (Admin):** `http://localhost:8041/admin`
   - **Swagger UI (API Docs):** `http://localhost:8041/api/v1/docs`
   - **Healthcheck Agregat:** `http://localhost:8041/api/v1/health`

---

## Perintah Workspace (Pengembangan)

```bash
npm install
npm run build        # Build @portofa/shared lalu seluruh workspace
npm run typecheck    # Cek TypeScript strict di seluruh workspace
```
