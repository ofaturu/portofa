import express, { type Request, type Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { MediaUploadResult } from '@portofa/shared';

const app = express();
app.disable('x-powered-by');
const PORT = Number(process.env.PORT || 4003);
const UPLOAD_DIR = process.env.UPLOAD_DIR || '/data/uploads';
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 8);
const MAX_PIXELS = 25_000_000;
const IS_PROD = process.env.NODE_ENV === 'production';
const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN || '';

await fs.mkdir(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_MB * 1024 * 1024,
    files: 1,
  },
});

function detectImageMagicBytes(buf: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  return null;
}

app.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      service: 'media-service',
      uploadDir: UPLOAD_DIR,
      maxUploadMb: MAX_UPLOAD_MB,
      status: 'ok',
    },
  });
});

app.post('/upload', (req, res, next) => {
  if ((IS_PROD && !INTERNAL_TOKEN) || (INTERNAL_TOKEN && req.headers['x-internal-token'] !== INTERNAL_TOKEN)) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Token internal tidak valid.' } });
    return;
  }
  next();
}, upload.single('file'), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({
      success: false,
      error: { code: 'NO_FILE', message: 'Pilih file gambar terlebih dahulu (PNG, JPEG, atau WebP).' },
    });
    return;
  }

  if (req.query.purpose === 'avatar' && req.file.size > 1024 * 1024) {
    res.status(413).json({
      success: false,
      error: { code: 'AVATAR_TOO_LARGE', message: 'Ukuran foto profil maksimal 1 MB.' },
    });
    return;
  }

  const kind = detectImageMagicBytes(req.file.buffer);
  if (!kind) {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_IMAGE_TYPE', message: 'File bukan gambar PNG, JPEG, atau WebP yang valid.' },
    });
    return;
  }

  try {
    // Satu pipeline sharp + clone() agar buffer tidak didekode 3 kali
    const base = sharp(req.file.buffer, { limitInputPixels: MAX_PIXELS }).rotate();
    const meta = await base.metadata();
    if (!meta.width || !meta.height) {
      res.status(400).json({
        success: false,
        error: { code: 'CORRUPT_IMAGE', message: 'Dimensi gambar tidak dapat dibaca.' },
      });
      return;
    }

    const baseId = randomUUID().slice(0, 12);
    const filename = `${baseId}.webp`;
    const thumbFilename = `${baseId}_thumb.webp`;

    // Tanpa .withMetadata() sehingga EXIF & lokasi GPS otomatis di-strip
    const [mainInfo] = await Promise.all([
      base.clone().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(UPLOAD_DIR, filename)),
      base.clone().resize({ width: 640, withoutEnlargement: true }).webp({ quality: 75 }).toFile(path.join(UPLOAD_DIR, thumbFilename)),
    ]);

    const result: MediaUploadResult = {
      filename,
      thumbFilename,
      coverUrl: `/uploads/${filename}`,
      thumbUrl: `/uploads/${thumbFilename}`,
      width: mainInfo.width,
      height: mainInfo.height,
      sizeBytes: mainInfo.size,
    };

    res.status(201).json({ success: true, data: result });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: { code: 'IMAGE_PROCESS_FAILED', message: IS_PROD ? 'Gagal memproses gambar.' : err?.message || 'Gagal memproses gambar.' },
    });
  }
});

app.delete('/internal/media/:filename', async (req: Request, res: Response) => {
  if ((IS_PROD && !INTERNAL_TOKEN) || (INTERNAL_TOKEN && req.headers['x-internal-token'] !== INTERNAL_TOKEN)) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Token internal tidak valid.' } });
    return;
  }
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName.endsWith('.webp')) {
    res.status(400).json({ success: false, error: { code: 'INVALID_FILENAME', message: 'Nama file tidak valid.' } });
    return;
  }

  const thumbName = safeName.replace(/\.webp$/, '_thumb.webp');
  await Promise.allSettled([
    fs.unlink(path.join(UPLOAD_DIR, safeName)),
    fs.unlink(path.join(UPLOAD_DIR, thumbName)),
  ]);
  res.json({ success: true, data: { deleted: safeName } });
});

app.use((err: any, _req: Request, res: Response, _next: express.NextFunction) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({
      success: false,
      error: { code: 'FILE_TOO_LARGE', message: `Ukuran file maksimal ${MAX_UPLOAD_MB} MB.` },
    });
    return;
  }
  res.status(500).json({
    success: false,
    error: { code: 'MEDIA_ERROR', message: IS_PROD ? 'Kesalahan server media.' : err?.message || 'Kesalahan server media.' },
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[media-service] Berjalan di port ${PORT} (dir: ${UPLOAD_DIR})`);
});
