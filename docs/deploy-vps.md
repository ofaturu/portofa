# Panduan Deploy & Update VPS (`/opt/ofaturu`)

Panduan siap copy-paste untuk men-deploy **Portofa** ke `/opt/ofaturu` di VPS Linux menggunakan Docker Compose, sekaligus alur kerja standar tim (untuk 1 developer) saat memperbarui website.

---

## 1. Persiapan Folder `/opt/ofaturu` di VPS

Jalankan di VPS:

```bash
sudo mkdir -p /opt/ofaturu
sudo chown "$USER":"$USER" /opt/ofaturu
chmod 750 /opt/ofaturu
```

Dari komputer lokal (atau via `git clone` jika memakai GitHub), salin isi folder `ofaturu/` ke `/opt/ofaturu`:

```bash
# Contoh dari komputer lokal (PowerShell / Git Bash / WSL):
scp -r ./ofaturu/* user@IP_VPS:/opt/ofaturu/
```

---

## 2. Buat & Kunci File `.env` di VPS

Masuk ke `/opt/ofaturu` di VPS, salin `.env.example`, lalu generate secret acak:

```bash
cd /opt/ofaturu
cp .env.example .env
chmod 600 /opt/ofaturu/.env

# Generate secret acak untuk diisi ke .env:
openssl rand -hex 32   # untuk JWT_ACCESS_SECRET
openssl rand -hex 32   # untuk JWT_REFRESH_SECRET
openssl rand -hex 24   # untuk INTERNAL_SERVICE_TOKEN
openssl rand -hex 16   # untuk password DB & Redis
```

Edit `.env` (`nano /opt/ofaturu/.env`):

- **Jika belum pakai domain / masih IP (`http://IP_VPS:8041`):**
  ```env
  NODE_ENV=production
  PORTOFA_HTTP_PORT=8041
  COOKIE_SECURE=false
  ALLOWED_ORIGINS=http://IP_VPS:8041
  GOOGLE_REDIRECT_URI=http://IP_VPS:8041/api/v1/auth/google/callback
  ```
- **Jika sudah pakai Domain + HTTPS (`https://domainkamu.com`):**
  ```env
  NODE_ENV=production
  PORTOFA_HTTP_PORT=8041
  COOKIE_SECURE=true
  ALLOWED_ORIGINS=https://domainkamu.com
  GOOGLE_REDIRECT_URI=https://domainkamu.com/api/v1/auth/google/callback
  ```

---

## 3. Jalankan Website & Verifikasi

```bash
cd /opt/ofaturu
docker compose up -d --build
docker compose ps
curl -s http://127.0.0.1:8041/api/v1/health
```

Jika menggunakan domain di VPS, arahkan Nginx/Caddy host ke `http://127.0.0.1:8041`, pasang SSL dengan Certbot (`sudo certbot --nginx -d domainkamu.com`), lalu ubah `COOKIE_SECURE=true` dan restart:

```bash
docker compose up -d auth-service api-gateway
```

> **Catatan Keamanan VPS Bersama:** Jangan jalankan `docker system prune -a` atau `docker volume prune` secara global jika ada proyek lain di VPS. Gunakan `docker compose down` (tanpa `-v`) di dalam `/opt/ofaturu`.

---

## 4. Alur Update Website (Workflow Tim untuk 1 Orang)

Agar aman seperti standar tim walau dikerjakan sendiri:

1. **Edit & Uji di Lokal**: Ubah kode di repo lokal, test dengan `docker compose up -d --build`, lalu commit & push ke Git (`main`).
2. **Update di VPS (Otomatis Backup + Rebuild)**:
   ```bash
   cd /opt/ofaturu
   bash infra/scripts/update.sh
   ```
   Skrip `update.sh` otomatis:
   - Membackup MySQL terlebih dahulu (`infra/scripts/backup.sh`),
   - Menarik commit terbaru (`git pull --ff-only`),
   - Build ulang container yang berubah (`docker compose up -d --build`),
   - Merestart Nginx dan mengecek `/api/v1/health`.
3. **Jika Update Tanpa Git (via `scp` / `rsync`)**:
   ```bash
   rsync -av --exclude='.env' --exclude='node_modules' ./ofaturu/ user@IP_VPS:/opt/ofaturu/
   ssh user@IP_VPS "bash /opt/ofaturu/infra/scripts/update.sh"
   ```
4. **Rollback Cepat jika Error**:
   - Restore database: `bash /opt/ofaturu/infra/scripts/restore.sh <file-backup.sql.gz>`
   - Kembali ke commit sebelumnya: `git checkout <commit-sebelumnya> && docker compose up -d --build`
