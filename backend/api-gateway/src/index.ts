import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { apiReference } from '@scalar/express-api-reference';
import { CATEGORY_LIST, type ApiResponse, type UserRole } from '@portofa/shared';
import { authPool, redis, seedDatabaseIfEmpty, showcasePool } from './db.js';
import { openApiSpec } from './swagger.js';
import { createAdminRouter } from './admin.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 4000);
const IS_PROD = process.env.NODE_ENV === 'production';
const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN || '';
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || (IS_PROD ? '' : 'portofa_dev_access_secret');
if (!ACCESS_SECRET) {
  throw new Error('[api-gateway] JWT_ACCESS_SECRET wajib diisi di production.');
}
if (IS_PROD && !INTERNAL_TOKEN) {
  throw new Error('[api-gateway] INTERNAL_SERVICE_TOKEN wajib diisi di production.');
}

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:4001';
const SHOWCASE_SERVICE_URL = process.env.SHOWCASE_SERVICE_URL || 'http://showcase-service:4002';
const MEDIA_SERVICE_URL = process.env.MEDIA_SERVICE_URL || 'http://media-service:4003';
const INTERACTION_SERVICE_URL = process.env.INTERACTION_SERVICE_URL || 'http://interaction-service:4004';
const RANKING_SERVICE_URL = process.env.RANKING_SERVICE_URL || 'http://ranking-service:4005';

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:8041')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else if (!IS_PROD && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin tidak diizinkan oleh CORS.'));
      }
    },
    credentials: true,
  }),
);
app.use(cookieParser());
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Biarkan upload multipart lewat sebagai raw stream ke media-service
app.use((req, res, next) => {
  if (req.path.startsWith('/api/v1/media/upload')) {
    next();
    return;
  }
  express.json({ limit: '2mb' })(req, res, next);
});

interface GatewayUser {
  id: string;
  name: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: GatewayUser;
    }
  }
}

function rateLimit(bucket: string, maxReq: number, windowSec: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `portofa:rl:${bucket}:${ip}`;
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, windowSec);
      if (count > maxReq) {
        const ttl = await redis.ttl(key);
        res.setHeader('Retry-After', String(Math.max(1, ttl)));
        res.status(429).json({
          success: false,
          error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan. Coba lagi nanti.' },
        });
        return;
      }
    } catch {
      // Fail-open
    }
    next();
  };
}

function verifyAuth(required: boolean) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const token =
      (req.cookies?.portofa_access as string | undefined) ||
      req.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      if (required) {
        res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Silakan login terlebih dahulu.' } });
        return;
      }
      next();
      return;
    }

    try {
      const decoded = jwt.verify(token, ACCESS_SECRET) as { sub: string; name: string; role: UserRole; jti?: string; type?: string };
      if (decoded.type && decoded.type !== 'access') {
        if (required) {
          res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN_TYPE', message: 'Token tidak valid untuk akses ini.' } });
          return;
        }
        next();
        return;
      }
      if (decoded.jti) {
        const blocked = await redis.get(`portofa:bl:${decoded.jti}`);
        if (blocked) {
          if (required) {
            res.status(401).json({ success: false, error: { code: 'TOKEN_REVOKED', message: 'Sesi sudah berakhir.' } });
            return;
          }
          next();
          return;
        }
      }
      req.user = { id: decoded.sub, name: decoded.name, role: decoded.role };
      next();
    } catch {
      if (required) {
        res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Token tidak valid atau kedaluwarsa.' } });
        return;
      }
      next();
    }
  };
}

async function proxyJson(req: Request, res: Response, targetBase: string, targetPath: string): Promise<void> {
  try {
    const queryIdx = req.originalUrl.indexOf('?');
    const queryStr = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
    const url = `${targetBase}${targetPath}${queryStr}`;

    const headers: Record<string, string> = {
      'content-type': 'application/json',
    };
    if (req.headers.cookie) headers.cookie = req.headers.cookie;
    if (req.headers.authorization) headers.authorization = req.headers.authorization;
    if (req.ip) headers['x-forwarded-for'] = req.ip;
    if (INTERNAL_TOKEN) headers['x-internal-token'] = INTERNAL_TOKEN;
    if (req.user) {
      headers['x-user-id'] = req.user.id;
      headers['x-user-name'] = req.user.name;
      headers['x-user-role'] = req.user.role;
    }

    const upstream = await fetch(url, {
      method: req.method,
      headers,
      redirect: 'manual',
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body ?? {}),
    });

    const setCookies = upstream.headers.getSetCookie?.() || [];
    if (setCookies.length > 0) {
      res.setHeader('set-cookie', setCookies);
    }

    const location = upstream.headers.get('location');
    if (upstream.status >= 300 && upstream.status < 400 && location) {
      res.redirect(upstream.status, location);
      return;
    }

    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('content-type', upstream.headers.get('content-type') || 'application/json');
    res.send(text);
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: {
        code: 'BAD_GATEWAY',
        message: IS_PROD ? 'Layanan internal sedang tidak tersedia.' : `Layanan internal tidak merespons: ${err?.message || 'unknown'}`,
      },
    });
  }
}

function requireAdminDocs(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Dokumentasi API hanya dapat diakses oleh Admin.' } });
    return;
  }
  next();
}

// Scalar Dark Mode API Docs (/api/v1/docs & /docs), dikunci hanya untuk Admin
if (process.env.ENABLE_SWAGGER !== 'false') {
  app.get('/api/v1/openapi.json', verifyAuth(true), requireAdminDocs, (_req, res) => {
    res.json(openApiSpec);
  });
  const scalarHandler = apiReference({
    url: '/api/v1/openapi.json',
    theme: 'default',
    darkMode: true,
    customCss: `
      :root, .dark-mode {
        --scalar-background-1: #0F172A;
        --scalar-background-2: #1E293B;
        --scalar-background-3: #263348;
        --scalar-color-1: #F8FAFC;
        --scalar-color-2: #CBD5E1;
        --scalar-color-3: #94A3B8;
        --scalar-color-accent: #FE6601;
        --scalar-border-color: rgba(148, 163, 184, 0.18);
      }
    `,
  });
  app.use('/api/v1/docs', verifyAuth(true), requireAdminDocs, scalarHandler);
  app.use('/docs', verifyAuth(true), requireAdminDocs, scalarHandler);
}

// Backend Admin Console API (/api/v1/admin/*)
app.use(
  '/api/v1/admin',
  verifyAuth(false),
  createAdminRouter({
    auth: AUTH_SERVICE_URL,
    showcase: SHOWCASE_SERVICE_URL,
    media: MEDIA_SERVICE_URL,
    interaction: INTERACTION_SERVICE_URL,
    ranking: RANKING_SERVICE_URL,
  }),
);

app.get('/api/v1/health', async (_req, res) => {
  const check = async (url: string) => {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      return r.ok ? 'ok' : 'error';
    } catch {
      return 'down';
    }
  };

  let mysqlStatus = 'down';
  let redisStatus = 'down';
  try {
    await showcasePool.query('SELECT 1');
    mysqlStatus = 'ok';
  } catch {
    mysqlStatus = 'error';
  }
  try {
    redisStatus = (await redis.ping()) === 'PONG' ? 'ok' : 'error';
  } catch {
    redisStatus = 'error';
  }

  const [auth, showcase, media, interaction, ranking] = await Promise.all([
    check(`${AUTH_SERVICE_URL}/health`),
    check(`${SHOWCASE_SERVICE_URL}/health`),
    check(`${MEDIA_SERVICE_URL}/health`),
    check(`${INTERACTION_SERVICE_URL}/health`),
    check(`${RANKING_SERVICE_URL}/health`),
  ]);

  res.json({
    success: true,
    data: {
      service: 'portofa-api-gateway',
      status: mysqlStatus === 'ok' && redisStatus === 'ok' ? 'ok' : 'degraded',
      mysql: mysqlStatus,
      redis: redisStatus,
      services: { auth, showcase, media, interaction, ranking },
      timestamp: new Date().toISOString(),
    },
  });
});

app.get('/api/v1/categories', async (_req, res) => {
  try {
    const [rows] = await showcasePool.query<any[]>(
      'SELECT slug, label, short_label, accent FROM categories ORDER BY sort_order ASC, created_at ASC',
    );
    if (rows.length > 0) {
      const list = rows.map((r) => ({
        slug: String(r.slug),
        label: String(r.label),
        shortLabel: String(r.short_label),
        accent: String(r.accent),
      }));
      res.json({ success: true, data: list, meta: { total: list.length, source: 'mysql' } });
      return;
    }
  } catch {
    // Tabel categories belum dibuat, pakai fallback statis
  }
  res.json({ success: true, data: CATEGORY_LIST, meta: { total: CATEGORY_LIST.length, source: 'shared' } });
});

app.get('/api/v1/creators/:id', async (req, res) => {
  const key = decodeURIComponent(String(req.params.id || '')).trim();
  if (!key) {
    res.status(400).json({ success: false, error: { code: 'INVALID_CREATOR', message: 'Identitas kreator tidak valid.' } });
    return;
  }
  try {
    const worksResp = await fetch(`${SHOWCASE_SERVICE_URL}/works`);
    const worksJson = (await worksResp.json()) as { data?: any[] };
    const allWorks = Array.isArray(worksJson.data) ? worksJson.data : [];
    const creatorWorks = allWorks.filter(
      (w) => String(w.authorId || '') === key || String(w.authorName || '').toLowerCase() === key.toLowerCase(),
    );

    let profile: {
      id: string;
      name: string;
      role: string;
      bio?: string;
      portfolioUrl?: string;
      avatarUrl?: string;
      socialLinks?: Record<string, string>;
    } | null = null;
    try {
      const [uRows] = await authPool.query<any[]>(
        'SELECT id, name, role, bio, portfolio_url, avatar_url, social_links FROM users WHERE id = ? OR LOWER(name) = LOWER(?) LIMIT 1',
        [key, key],
      );
      if (uRows.length > 0) {
        const u = uRows[0]!;
        let socialLinks: Record<string, string> | undefined;
        if (u.social_links) {
          try {
            socialLinks = typeof u.social_links === 'string' ? JSON.parse(u.social_links) : u.social_links;
          } catch {}
        }
        profile = {
          id: String(u.id),
          name: String(u.name),
          role: String(u.role),
          bio: u.bio ? String(u.bio) : undefined,
          portfolioUrl: u.portfolio_url ? String(u.portfolio_url) : undefined,
          avatarUrl: u.avatar_url ? String(u.avatar_url) : undefined,
          socialLinks,
        };
      }
    } catch {
      const [uRows] = await authPool.query<any[]>(
        'SELECT id, name, role FROM users WHERE id = ? OR LOWER(name) = LOWER(?) LIMIT 1',
        [key, key],
      );
      if (uRows.length > 0) {
        profile = { id: String(uRows[0]!.id), name: String(uRows[0]!.name), role: String(uRows[0]!.role) };
      }
    }

    if (!profile && creatorWorks.length === 0) {
      res.status(404).json({ success: false, error: { code: 'CREATOR_NOT_FOUND', message: 'Kreator tidak ditemukan.' } });
      return;
    }

    const fallbackName = creatorWorks[0]?.authorName || key;
    res.json({
      success: true,
      data: {
        profile: profile || { id: creatorWorks[0]?.authorId || key, name: fallbackName, role: 'creator' },
        works: creatorWorks,
      },
    });
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: { code: 'CREATOR_FETCH_FAILED', message: IS_PROD ? 'Gagal memuat profil kreator.' : err?.message || 'Gagal memuat profil kreator.' },
    });
  }
});

// Auth Service Proxy (brute-force rate limit lebih ketat untuk login & reset)
app.post('/api/v1/auth/login', rateLimit('auth-login', 10, 900), (req, res) => {
  void proxyJson(req, res, AUTH_SERVICE_URL, '/login');
});
app.post('/api/v1/auth/forgot-password', rateLimit('auth-forgot', 5, 900), (req, res) => {
  void proxyJson(req, res, AUTH_SERVICE_URL, '/forgot-password');
});
app.post('/api/v1/auth/reset-password', rateLimit('auth-reset', 10, 900), (req, res) => {
  void proxyJson(req, res, AUTH_SERVICE_URL, '/reset-password');
});
app.all('/api/v1/auth/*', rateLimit('auth', 30, 60), (req, res) => {
  const subPath = req.path.replace('/api/v1/auth', '');
  void proxyJson(req, res, AUTH_SERVICE_URL, subPath);
});

// Media Service Proxy (multipart stream)
app.post('/api/v1/media/upload', rateLimit('media-upload', 15, 60), verifyAuth(true), async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const bodyBuf = Buffer.concat(chunks);
    const queryIdx = req.originalUrl.indexOf('?');
    const queryStr = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
    const uploadHeaders: Record<string, string> = {
      'content-type': req.headers['content-type'] || 'application/octet-stream',
      'x-user-id': req.user?.id || '',
    };
    if (INTERNAL_TOKEN) uploadHeaders['x-internal-token'] = INTERNAL_TOKEN;
    const upstream = await fetch(`${MEDIA_SERVICE_URL}/upload${queryStr}`, {
      method: 'POST',
      headers: uploadHeaders,
      body: bodyBuf,
    });
    const text = await upstream.text();
    res.status(upstream.status).type('application/json').send(text);
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: { code: 'MEDIA_GATEWAY_ERROR', message: IS_PROD ? 'Gagal menghubungi media-service.' : err?.message || 'Gagal menghubungi media-service.' },
    });
  }
});

// Showcase Service Proxy
app.get('/api/v1/works', rateLimit('works-read', 120, 60), verifyAuth(false), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, '/works');
});

app.get('/api/v1/works/:slug', rateLimit('work-detail', 120, 60), verifyAuth(false), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.slug))}`);
});

app.post('/api/v1/works', rateLimit('works-write', 15, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, '/works');
});

app.patch('/api/v1/works/:id', rateLimit('works-write', 20, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}`);
});

app.post('/api/v1/works/:id/devlogs', rateLimit('works-write', 20, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/devlogs`);
});

app.delete('/api/v1/works/:id', rateLimit('works-write', 15, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}`);
});

// Ranking Service Proxy
app.get('/api/v1/ranking/trending', rateLimit('ranking-read', 120, 60), (req, res) => {
  void proxyJson(req, res, RANKING_SERVICE_URL, '/trending');
});

// Interaction Service Proxy
app.post('/api/v1/works/:id/upvote', rateLimit('works-upvote', 30, 60), verifyAuth(false), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/upvote`);
});

app.post('/api/v1/works/:id/rating', rateLimit('works-rating', 30, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/rating`);
});

app.post('/api/v1/works/:id/comments', rateLimit('works-comment', 20, 60), verifyAuth(false), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/comments`);
});

app.post('/api/v1/works/:id/bookmark', rateLimit('works-bookmark', 30, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/bookmark`);
});

app.post('/api/v1/works/:id/report', rateLimit('works-report', 15, 60), verifyAuth(false), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/report`);
});

app.post('/api/v1/works/:id/contact', rateLimit('works-contact', 10, 60), verifyAuth(false), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/contact`);
});

app.get('/api/v1/inquiries/received', rateLimit('inquiries-read', 60, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, '/inquiries/received');
});

app.delete('/api/v1/inquiries/:id', rateLimit('inquiries-write', 30, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, INTERACTION_SERVICE_URL, `/inquiries/${encodeURIComponent(String(req.params.id))}`);
});

async function bootstrap() {
  await seedDatabaseIfEmpty();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[portofa-api-gateway] Berjalan di http://localhost:${PORT} (Swagger: /api/v1/docs)`);
  });
}

bootstrap().catch((err) => {
  console.error('[portofa-api-gateway] Gagal start:', err);
  process.exit(1);
});
