import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import swaggerUi from 'swagger-ui-express';
import { randomUUID } from 'node:crypto';
import { CATEGORY_LIST, type ApiResponse, type UserRole, type WorkItem } from '@portofa/shared';
import {
  calcTrendingScore,
  fetchWorkItemsFromDb,
  interactionPool,
  invalidateWorksCache,
  redis,
  seedDatabaseIfEmpty,
  showcasePool,
  syncWorkScoreToRedis,
} from './db.js';
import { openApiSpec } from './swagger.js';
import { createAdminRouter } from './admin.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'portofa_dev_access_secret';

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:4001';
const SHOWCASE_SERVICE_URL = process.env.SHOWCASE_SERVICE_URL || 'http://showcase-service:4002';
const MEDIA_SERVICE_URL = process.env.MEDIA_SERVICE_URL || 'http://media-service:4003';

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:8041')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  }),
);
app.use(cookieParser());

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
      const decoded = jwt.verify(token, ACCESS_SECRET) as { sub: string; name: string; role: UserRole; jti?: string };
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
    if (req.user) {
      headers['x-user-id'] = req.user.id;
      headers['x-user-name'] = req.user.name;
      headers['x-user-role'] = req.user.role;
    }

    const upstream = await fetch(url, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body ?? {}),
    });

    const setCookies = upstream.headers.getSetCookie?.() || [];
    if (setCookies.length > 0) {
      res.setHeader('set-cookie', setCookies);
    }

    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('content-type', upstream.headers.get('content-type') || 'application/json');
    res.send(text);
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: { code: 'BAD_GATEWAY', message: `Layanan internal tidak merespons: ${err?.message || 'unknown'}` },
    });
  }
}

// Swagger UI Backend Docs (/api/v1/docs)
app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: 'Portofa API Docs' }));

// Backend Admin Console API (/api/v1/admin/*)
app.use(
  '/api/v1/admin',
  verifyAuth(false),
  createAdminRouter({ auth: AUTH_SERVICE_URL, showcase: SHOWCASE_SERVICE_URL, media: MEDIA_SERVICE_URL }),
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

  const [auth, showcase, media] = await Promise.all([
    check(`${AUTH_SERVICE_URL}/health`),
    check(`${SHOWCASE_SERVICE_URL}/health`),
    check(`${MEDIA_SERVICE_URL}/health`),
  ]);

  res.json({
    success: true,
    data: {
      service: 'portofa-api-gateway',
      status: mysqlStatus === 'ok' && redisStatus === 'ok' ? 'ok' : 'degraded',
      mysql: mysqlStatus,
      redis: redisStatus,
      services: { auth, showcase, media },
      timestamp: new Date().toISOString(),
    },
  });
});

app.get('/api/v1/categories', (_req, res) => {
  const response: ApiResponse<typeof CATEGORY_LIST> = {
    success: true,
    data: CATEGORY_LIST,
    meta: { total: CATEGORY_LIST.length, source: 'shared' },
  };
  res.json(response);
});

// Auth Service Proxy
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
    const upstream = await fetch(`${MEDIA_SERVICE_URL}/upload`, {
      method: 'POST',
      headers: {
        'content-type': req.headers['content-type'] || 'application/octet-stream',
        'x-user-id': req.user?.id || '',
      },
      body: bodyBuf,
    });
    const text = await upstream.text();
    res.status(upstream.status).type('application/json').send(text);
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: { code: 'MEDIA_GATEWAY_ERROR', message: err?.message || 'Gagal menghubungi media-service.' },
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

app.post('/api/v1/works/:id/devlogs', rateLimit('works-write', 20, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}/devlogs`);
});

app.delete('/api/v1/works/:id', rateLimit('works-write', 15, 60), verifyAuth(true), (req, res) => {
  void proxyJson(req, res, SHOWCASE_SERVICE_URL, `/works/${encodeURIComponent(String(req.params.id))}`);
});

// Ranking & Interaction (akan dipindah ke ranking-service & interaction-service di Gelombang B)
app.get('/api/v1/ranking/trending', rateLimit('ranking-read', 120, 60), async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const limit = Math.min(20, Math.max(1, Number(req.query.limit || 5)));
  const zkey = category && category !== 'all' ? `portofa:ranking:trending:${category}` : 'portofa:ranking:trending:all';

  let rankedIds: string[] = [];
  let cacheHit = false;
  try {
    rankedIds = await redis.zrevrange(zkey, 0, limit - 1);
    cacheHit = rankedIds.length > 0;
  } catch {
    rankedIds = [];
  }

  const allWorks = await fetchWorkItemsFromDb(req.ip || 'anon');
  let result: WorkItem[];
  if (rankedIds.length > 0) {
    const map = new Map(allWorks.map((w) => [w.id, w]));
    result = rankedIds.map((id) => map.get(id)).filter((w): w is WorkItem => Boolean(w));
  } else {
    result = allWorks
      .filter((w) => category === 'all' || w.category === category)
      .sort((a, b) => b.trendingScore - a.trendingScore)
      .slice(0, limit);
  }

  res.json({
    success: true,
    data: result,
    meta: { total: result.length, cache: cacheHit ? 'HIT' : 'MISS', source: 'redis-zset' },
  });
});

app.post('/api/v1/works/:id/upvote', rateLimit('works-upvote', 30, 60), verifyAuth(false), async (req, res) => {
  const viewer = req.user?.id || req.ip || 'anon';
  const allWorks = await fetchWorkItemsFromDb(viewer);
  const work = allWorks.find((w) => w.id === req.params.id || w.slug === req.params.id);
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  let hasUpvoted = false;
  if (work.hasUpvoted) {
    await interactionPool.query('DELETE FROM work_upvotes WHERE work_id = ? AND user_id = ?', [work.id, viewer]);
    hasUpvoted = false;
  } else {
    await interactionPool.query('INSERT IGNORE INTO work_upvotes (work_id, user_id) VALUES (?, ?)', [work.id, viewer]);
    hasUpvoted = true;
  }

  const [cntRows] = await interactionPool.query<any[]>('SELECT COUNT(*) AS cnt FROM work_upvotes WHERE work_id = ?', [work.id]);
  const upvotes = Number(cntRows[0]?.cnt || 0);
  const trendingScore = calcTrendingScore(upvotes, work.rating, work.comments.length, new Date(work.createdAt));

  await syncWorkScoreToRedis({ id: work.id, category: work.category, trendingScore });
  await invalidateWorksCache();

  res.json({ success: true, data: { id: work.id, upvotes, hasUpvoted, trendingScore } });
});

app.post('/api/v1/works/:id/comments', rateLimit('works-comment', 20, 60), verifyAuth(false), async (req, res) => {
  const viewer = req.user?.id || req.ip || 'anon';
  const allWorks = await fetchWorkItemsFromDb(viewer);
  const work = allWorks.find((w) => w.id === req.params.id || w.slug === req.params.id);
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  const authorName =
    req.user?.name ||
    (typeof req.body?.authorName === 'string' && req.body.authorName.trim() ? req.body.authorName.trim() : 'Pengunjung');

  if (body.length < 3) {
    res.status(400).json({ success: false, error: { code: 'INVALID_COMMENT', message: 'Komentar minimal 3 karakter.' } });
    return;
  }

  const commentId = randomUUID();
  const now = new Date();
  await interactionPool.query(
    'INSERT INTO work_comments (id, work_id, author_id, author_name, body, status, created_at) VALUES (?, ?, ?, ?, ?, \'visible\', ?)',
    [commentId, work.id, req.user?.id || randomUUID(), authorName, body, now],
  );

  const trendingScore = calcTrendingScore(work.upvotes, work.rating, work.comments.length + 1, new Date(work.createdAt));
  await syncWorkScoreToRedis({ id: work.id, category: work.category, trendingScore });
  await invalidateWorksCache();

  res.status(201).json({ success: true, data: { id: commentId, authorName, body, createdAt: now.toISOString() } });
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
