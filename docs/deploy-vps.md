# Runbook Deploy Produksi VPS (`/opt/portofa`)

Panduan deploy **Portofa** di VPS Linux bersama menggunakan Docker Compose dengan batas memori aman dan tanpa mengganggu proyek lain di VPS.

---

## 1. Persiapan Direktori & Hak Akses

```bash
sudo mkdir -p /opt/portofa
sudo chown "$USER":"$USER" /opt/portofa
chmod 750 /opt/portofa
cd /opt/portofa
```

Salin repositori ke `/opt/portofa` (atau `git clone`), lalu siapkan `.env` produksi:

```bash
cp .env.example .env
chmod 600 /opt/portofa/.env
```

---

## 2. Pengaturan Wajib `.env` di Produksi

- **Jika masih akses via IP / port lokal (belum ada HTTPS):**
  ```env
  NODE_ENV=production
  PORTOFA_HTTP_PORT=8041
  COOKIE_SECURE=false
  ALLOWED_ORIGINS=http://IP_VPS:8041
  NUXT_PUBLIC_API_BASE=/api/v1
  NUXT_API_INTERNAL_BASE=http://api-gateway:4000/api/v1
  ```
- **Jika domain + HTTPS sudah aktif:**
  ```env
  NODE_ENV=production
  COOKIE_SECURE=true
  ALLOWED_ORIGINS=https://portofa.domainkamu.com
  GOOGLE_REDIRECT_URI=https://portofa.domainkamu.com/api/v1/auth/google/callback
  ```
- Jika mengaktifkan **Google SSO**, isi juga `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`, lalu daftarkan callback URL di Google Cloud Console.
- Ganti seluruh placeholder `GANTI_*` dengan string acak kuat (`openssl rand -hex 32`).

---

## 3. Jalankan Stack & Verifikasi

```bash
cd /opt/portofa
docker compose up -d --build
docker compose ps
curl -s http://127.0.0.1:8041/api/v1/health
```

> **Peringatan VPS Bersama:**
> - **Dilarang** menjalankan `docker system prune -a` atau `docker volume prune` secara global karena dapat menghapus container/volume milik mahasiswa atau proyek lain di VPS bersama.
> - Gunakan `docker compose down` hanya di dalam `/opt/portofa` bila perlu menghentikan stack Portofa (jangan pakai `-v` agar data MySQL & upload tidak terhapus).

---

## 4. Estimasi Anggaran RAM Container

| Container | `mem_limit` | Catatan |
| :--- | :--- | :--- |
| `portofa-mysql` | `400m` | `innodb_buffer_pool_size=128M`, `performance_schema=OFF` |
| `portofa-redis` | `128m` | `--maxmemory 96mb --maxmemory-policy allkeys-lru` |
| `portofa-web` | `256m` | Nuxt SSR Nitro (`USER node`) |
| `portofa-api-gateway` | `256m` | Express Gateway + Scalar API Docs |
| `portofa-media-service` | `256m` | Sharp WebP |
| `portofa-auth-service` | `192m` | JWT & bcryptjs |
| `portofa-showcase-service` | `192m` | CRUD & devlog |
| `portofa-interaction-service` | `192m` | Interaksi & BullMQ Worker |
| `portofa-ranking-service` | `160m` | Redis Sorted Set & snapshot |
| `portofa-nginx` | `64m` | Reverse proxy `127.0.0.1:8041:80` |

---

## 5. Menghubungkan Domain + SSL (Opsional Saat Domain Siap)

Di reverse proxy utama VPS (host Nginx / Caddy), arahkan `portofa.domainkamu.com` ke `http://127.0.0.1:8041`:

```nginx
server {
    listen 80;
    server_name portofa.domainkamu.com;

    location / {
        proxy_pass http://127.0.0.1:8041;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Lalu pasang SSL via Certbot (`sudo certbot --nginx -d portofa.domainkamu.com`), ubah `COOKIE_SECURE=true` dan `ALLOWED_ORIGINS` di `/opt/portofa/.env`, lalu restart gateway & auth:

```bash
docker compose up -d auth-service api-gateway
```
