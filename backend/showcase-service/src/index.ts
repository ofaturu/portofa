import express, { type Request, type Response } from 'express';
import mysql from 'mysql2/promise';
import { Redis } from 'ioredis';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import {
  CATEGORY_LIST,
  WORK_CATEGORIES,
  calcTrendingScore,
  parseJson,
  scanAndDel,
  type CreateWorkPayload,
  type DevlogItem,
  type WorkCategory,
  type WorkItem,
} from '@portofa/shared';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 4002);
const MEDIA_SERVICE_URL = process.env.MEDIA_SERVICE_URL || 'http://media-service:4003';
const IS_PROD = process.env.NODE_ENV === 'production';
const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN || '';

function dbPassword(envName: string, devFallback: string): string {
  const val = process.env[envName];
  if (val) return val;
  if (IS_PROD) throw new Error(`[showcase-service] ${envName} wajib diisi di production.`);
  return devFallback;
}

const showcasePool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.DB_SHOWCASE_USER || 'portofa_showcase_u',
  password: dbPassword('DB_SHOWCASE_PASSWORD', 'PortofaShowDev2026!'),
  database: 'portofa_showcase',
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);

const interactionPool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.DB_INTERACTION_USER || 'portofa_interact_u',
  password: dbPassword('DB_INTERACTION_PASSWORD', 'PortofaInterDev2026!'),
  database: 'portofa_interaction',
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);

const authPool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.DB_AUTH_USER || 'portofa_auth_u',
  password: dbPassword('DB_AUTH_PASSWORD', 'PortofaAuthDev2026!'),
  database: 'portofa_auth',
  waitForConnections: true,
  connectionLimit: 5,
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);

const redis = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT || 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 3,
});

const eventQueue = new Queue('portofa-moderation', {
  connection: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
});

redis.on('error', (err: Error) => {
  console.error('[showcase-service][redis]', err.message);
});

app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  if (req.path === '/health') {
    next();
    return;
  }
  if ((IS_PROD && !INTERNAL_TOKEN) || (INTERNAL_TOKEN && req.headers['x-internal-token'] !== INTERNAL_TOKEN)) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Token internal tidak valid.' } });
    return;
  }
  next();
});

async function invalidateWorksCache(): Promise<void> {
  await scanAndDel(redis, 'portofa:cache:works:*');
}

async function isValidCategory(slug: string): Promise<boolean> {
  if (WORK_CATEGORIES.includes(slug as WorkCategory)) return true;
  try {
    const [rows] = await showcasePool.query<mysql.RowDataPacket[]>('SELECT slug FROM categories WHERE slug = ? LIMIT 1', [slug]);
    return rows.length > 0;
  } catch {
    return false;
  }
}

async function fetchWorks(viewerKey = 'anon', slugOrId?: string, includeDraftsForAuthor?: string): Promise<WorkItem[]> {
  const [workRows] = await showcasePool.query<mysql.RowDataPacket[]>(
    slugOrId
      ? `SELECT id, slug, author_id, author_name, category, title, summary, description,
                tags, metadata, external_url, repo_url, cover_image_url, status, created_at
         FROM works WHERE (status = 'published' OR author_id = ?) AND (slug = ? OR id = ?) LIMIT 1`
      : includeDraftsForAuthor
        ? `SELECT id, slug, author_id, author_name, category, title, summary, description,
                  tags, metadata, external_url, repo_url, cover_image_url, status, created_at
           FROM works WHERE author_id = ? ORDER BY created_at DESC`
        : `SELECT id, slug, author_id, author_name, category, title, summary, description,
                  tags, metadata, external_url, repo_url, cover_image_url, status, created_at
           FROM works WHERE status = 'published' ORDER BY created_at DESC`,
    slugOrId ? [includeDraftsForAuthor || '', slugOrId, slugOrId] : includeDraftsForAuthor ? [includeDraftsForAuthor] : [],
  );
  if (workRows.length === 0) return [];

  const workIds = workRows.map((w) => String(w.id));
  const placeholders = workIds.map(() => '?').join(',');

  const [[devlogRows], [upvoteRows], [commentRows], [ratingRows], [bookmarkRows], viewValues] = await Promise.all([
    showcasePool.query<mysql.RowDataPacket[]>(
      `SELECT id, work_id, title, version_tag, content, created_at FROM devlogs WHERE work_id IN (${placeholders}) ORDER BY created_at DESC`,
      workIds,
    ),
    interactionPool.query<mysql.RowDataPacket[]>(
      `SELECT work_id, COUNT(*) AS cnt, SUM(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS viewer_voted
       FROM work_upvotes WHERE work_id IN (${placeholders}) GROUP BY work_id`,
      [viewerKey, ...workIds],
    ),
    interactionPool.query<mysql.RowDataPacket[]>(
      `SELECT id, work_id, author_name, body, created_at FROM work_comments WHERE status = 'visible' AND work_id IN (${placeholders}) ORDER BY created_at DESC`,
      workIds,
    ),
    interactionPool.query<mysql.RowDataPacket[]>(
      `SELECT work_id, AVG(score) AS avg_s, COUNT(*) AS cnt,
              MAX(CASE WHEN user_id = ? THEN score ELSE 0 END) AS viewer_score
       FROM work_ratings WHERE work_id IN (${placeholders}) GROUP BY work_id`,
      [viewerKey, ...workIds],
    ),
    interactionPool.query<mysql.RowDataPacket[]>(
      `SELECT work_id FROM work_bookmarks WHERE user_id = ? AND work_id IN (${placeholders})`,
      [viewerKey, ...workIds],
    ),
    redis.mget(...workIds.map((id) => `portofa:views:${id}`)).catch(() => [] as (string | null)[]),
  ]);

  const viewsMap = new Map<string, number>();
  workIds.forEach((id, idx) => {
    viewsMap.set(id, Number(viewValues[idx] || 0));
  });

  const authorIds = [...new Set(workRows.map((w) => String(w.author_id)))];
  const avatarMap = new Map<string, string>();
  if (authorIds.length > 0) {
    try {
      const authorPh = authorIds.map(() => '?').join(',');
      const [uRows] = await authPool.query<mysql.RowDataPacket[]>(
        `SELECT id, avatar_url FROM users WHERE id IN (${authorPh}) AND avatar_url IS NOT NULL`,
        authorIds,
      );
      for (const u of uRows) {
        if (u.avatar_url) avatarMap.set(String(u.id), String(u.avatar_url));
      }
    } catch {
      // Abaikan jika kolom avatar_url belum ada
    }
  }

  const devlogsMap = new Map<string, DevlogItem[]>();
  for (const r of devlogRows) {
    const k = String(r.work_id);
    const arr = devlogsMap.get(k) || [];
    arr.push({
      id: String(r.id),
      title: String(r.title),
      content: String(r.content),
      versionTag: r.version_tag ? String(r.version_tag) : undefined,
      createdAt: new Date(r.created_at).toISOString(),
    });
    devlogsMap.set(k, arr);
  }

  const upvotesMap = new Map<string, { count: number; hasUpvoted: boolean }>();
  for (const r of upvoteRows) {
    upvotesMap.set(String(r.work_id), {
      count: Number(r.cnt || 0),
      hasUpvoted: Number(r.viewer_voted || 0) > 0,
    });
  }

  const commentsMap = new Map<string, { id: string; authorName: string; body: string; createdAt: string }[]>();
  for (const r of commentRows) {
    const k = String(r.work_id);
    const arr = commentsMap.get(k) || [];
    arr.push({
      id: String(r.id),
      authorName: String(r.author_name),
      body: String(r.body),
      createdAt: new Date(r.created_at).toISOString(),
    });
    commentsMap.set(k, arr);
  }

  const ratingsMap = new Map<string, { avg: number; count: number; userRating?: number }>();
  for (const r of ratingRows) {
    const us = Number(r.viewer_score || 0);
    ratingsMap.set(String(r.work_id), {
      avg: Number(Number(r.avg_s || 4.8).toFixed(1)),
      count: Number(r.cnt || 0),
      userRating: us > 0 ? us : undefined,
    });
  }

  const bookmarkedSet = new Set(bookmarkRows.map((r) => String(r.work_id)));

  return workRows.map((row) => {
    const id = String(row.id);
    const category = String(row.category) as WorkCategory;
    const catMeta = CATEGORY_LIST.find((c) => c.slug === category) || CATEGORY_LIST[0]!;
    const createdAtDate = new Date(row.created_at);
    const devlogs = devlogsMap.get(id) || [];
    const comments = commentsMap.get(id) || [];
    const vote = upvotesMap.get(id) || { count: 0, hasUpvoted: false };
    const rInfo = ratingsMap.get(id) || { avg: 4.8, count: 0, userRating: undefined };
    const trendingScore = calcTrendingScore(vote.count, rInfo.avg, comments.length, createdAtDate);

    return {
      id,
      slug: String(row.slug),
      title: String(row.title),
      category,
      summary: String(row.summary),
      description: String(row.description),
      authorId: String(row.author_id),
      authorName: String(row.author_name),
      authorRole: 'creator',
      authorAvatarUrl: avatarMap.get(String(row.author_id)),
      coverImageUrl: row.cover_image_url ? String(row.cover_image_url) : undefined,
      coverAccent: catMeta.accent,
      coverPattern: `linear-gradient(135deg, #0a0a0a 0%, #141414 55%, ${catMeta.accent} 100%)`,
      externalUrl: row.external_url ? String(row.external_url) : undefined,
      repoUrl: row.repo_url ? String(row.repo_url) : undefined,
      tags: parseJson<string[]>(row.tags, []),
      metadata: parseJson<Record<string, string | number | boolean | string[]>>(row.metadata, {}),
      upvotes: vote.count,
      rating: rInfo.avg,
      ratingCount: rInfo.count,
      userRating: rInfo.userRating,
      views: viewsMap.get(id) ?? 0,
      trendingScore,
      hasUpvoted: vote.hasUpvoted,
      hasBookmarked: bookmarkedSet.has(id),
      devlogs,
      comments,
      status: (row.status ? String(row.status) : 'published') as 'draft' | 'published' | 'archived',
      createdAt: createdAtDate.toISOString(),
    };
  });
}

function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return `${base || 'karya'}-${Date.now().toString().slice(-4)}`;
}

app.get('/health', async (_req, res) => {
  try {
    await showcasePool.query('SELECT 1');
    res.json({ success: true, data: { service: 'showcase-service', status: 'ok' } });
  } catch (err: any) {
    res.status(503).json({ success: false, error: { code: 'UNHEALTHY', message: err.message } });
  }
});

app.get('/works', async (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'trending';
  const bookmarked = req.query.bookmarked === 'true';
  const mine = req.query.mine === 'true';
  const authUserId = String(req.headers['x-user-id'] || '');
  if ((mine || bookmarked) && !authUserId) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Login terlebih dahulu untuk melihat daftar ini.' } });
    return;
  }
  const viewer = authUserId || req.ip || 'anon';
  const cacheKey = `portofa:cache:works:${category}:${sort}:${q || '_'}`;

  if (!bookmarked && !mine && !authUserId) {
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as WorkItem[];
        res.json({ success: true, data: parsed, meta: { total: parsed.length, cache: 'HIT', source: 'redis' } });
        return;
      }
    } catch {
      // Fallback to MySQL
    }
  }

  let list = await fetchWorks(viewer, undefined, mine && authUserId ? authUserId : undefined);
  if (bookmarked) list = list.filter((w) => w.hasBookmarked);
  if (mine) list = authUserId ? list.filter((w) => w.authorId === authUserId) : [];
  if (category && category !== 'all') list = list.filter((w) => w.category === category);
  if (q) {
    list = list.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        w.summary.toLowerCase().includes(q) ||
        w.authorName.toLowerCase().includes(q) ||
        w.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }
  if (sort === 'latest') {
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (sort === 'top') {
    list.sort((a, b) => b.upvotes - a.upvotes);
  } else {
    list.sort((a, b) => b.trendingScore - a.trendingScore);
  }

  if (!bookmarked && !mine && !authUserId) {
    try {
      await redis.set(cacheKey, JSON.stringify(list), 'EX', 60);
    } catch {
      // Ignore cache write error
    }
  }

  res.json({ success: true, data: list, meta: { total: list.length, cache: 'MISS', source: 'mysql' } });
});

app.get('/works/:slug', async (req: Request, res: Response) => {
  const authUserId = String(req.headers['x-user-id'] || '');
  const viewer = authUserId || req.ip || 'anon';
  const rows = await fetchWorks(viewer, String(req.params.slug), authUserId || undefined);
  const work = rows[0];
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  try {
    work.views = await redis.incr(`portofa:views:${work.id}`);
  } catch {
    work.views += 1;
  }

  res.json({ success: true, data: work, meta: { total: 1, cache: 'MISS', source: 'mysql' } });
});

app.post('/works', async (req: Request, res: Response) => {
  const payload = req.body as Partial<CreateWorkPayload>;
  if (!payload.title || payload.title.trim().length < 3) {
    res.status(400).json({ success: false, error: { code: 'INVALID_TITLE', message: 'Judul karya minimal 3 karakter.' } });
    return;
  }
  if (!payload.summary || payload.summary.trim().length < 10) {
    res.status(400).json({ success: false, error: { code: 'INVALID_SUMMARY', message: 'Ringkasan minimal 10 karakter.' } });
    return;
  }
  if (req.body?.acceptedTerms !== true) {
    res.status(400).json({
      success: false,
      error: { code: 'TERMS_NOT_ACCEPTED', message: 'Anda wajib menyetujui Ketentuan Publikasi Karya terlebih dahulu.' },
    });
    return;
  }

  const authUserId = String(req.headers['x-user-id'] || '');
  if (!authUserId) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Login terlebih dahulu untuk mempublikasikan karya.' } });
    return;
  }
  const rawCat = typeof payload.category === 'string' ? payload.category.trim() : '';
  const category = (rawCat && (await isValidCategory(rawCat)) ? rawCat : 'web-software-iot') as WorkCategory;
  const workId = randomUUID();
  const authorId = authUserId;
  const authorName = String(req.headers['x-user-name'] || payload.authorName?.trim() || 'Kreator Portofa');
  const slug = makeSlug(payload.title);
  const now = new Date();
  const tags = Array.isArray(payload.tags) ? payload.tags.filter(Boolean).slice(0, 8) : [];
  const metadata = payload.metadata || {};

  const safeHttpUrl = (raw?: string): string | null => {
    const val = raw?.trim();
    if (!val) return null;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch {
      return null;
    }
  };

  if (payload.externalUrl?.trim() && !safeHttpUrl(payload.externalUrl)) {
    res.status(400).json({ success: false, error: { code: 'INVALID_URL', message: 'Link demo harus diawali http:// atau https://.' } });
    return;
  }
  if (payload.repoUrl?.trim() && !safeHttpUrl(payload.repoUrl)) {
    res.status(400).json({ success: false, error: { code: 'INVALID_URL', message: 'Link repository harus diawali http:// atau https://.' } });
    return;
  }

  await showcasePool.query(
    `INSERT INTO works (id, slug, author_id, author_name, category, title, summary, description, tags, metadata, external_url, repo_url, cover_image_url, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
    [
      workId,
      slug,
      authorId,
      authorName,
      category,
      payload.title.trim(),
      payload.summary.trim(),
      payload.description?.trim() || payload.summary.trim(),
      JSON.stringify(tags),
      JSON.stringify(metadata),
      safeHttpUrl(payload.externalUrl),
      safeHttpUrl(payload.repoUrl),
      payload.coverImageUrl?.trim() || null,
      now,
    ],
  );

  await showcasePool.query(
    `INSERT INTO devlogs (id, work_id, title, version_tag, content, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(),
      workId,
      'Rilis Perdana di Portofa',
      'v0.1.0',
      'Karya pertama kali dipublikasikan untuk menerima apresiasi dan masukan komunitas.',
      now,
    ],
  );

  const score = calcTrendingScore(0, 4.8, 0, now);
  await Promise.all([
    redis.zadd('portofa:ranking:trending:all', score, workId),
    redis.zadd(`portofa:ranking:trending:${category}`, score, workId),
    invalidateWorksCache(),
  ]);

  const created = (await fetchWorks(authorId)).find((w) => w.id === workId);
  res.status(201).json({ success: true, data: created });
});

app.patch('/works/:id', async (req: Request, res: Response) => {
  const userId = String(req.headers['x-user-id'] || '');
  const userRole = String(req.headers['x-user-role'] || '');
  const [rows] = await showcasePool.query<mysql.RowDataPacket[]>(
    'SELECT id, author_id FROM works WHERE id = ? OR slug = ? LIMIT 1',
    [req.params.id, req.params.id],
  );
  if (rows.length === 0) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const work = rows[0]!;
  if (userId !== String(work.author_id) && userRole !== 'admin') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Hanya pemilik karya yang dapat mengubah karya ini.' } });
    return;
  }

  const { title, summary, description, category, status, coverImageUrl } = req.body as {
    title?: string;
    summary?: string;
    description?: string;
    category?: WorkCategory;
    status?: 'draft' | 'published' | 'archived';
    coverImageUrl?: string;
  };

  const updates: string[] = [];
  const values: any[] = [];
  if (typeof title === 'string' && title.trim().length >= 3) {
    updates.push('title = ?');
    values.push(title.trim());
  }
  if (typeof summary === 'string' && summary.trim().length >= 10) {
    updates.push('summary = ?');
    values.push(summary.trim());
  }
  if (typeof description === 'string' && description.trim().length >= 3) {
    updates.push('description = ?');
    values.push(description.trim());
  }
  if (category && (await isValidCategory(String(category)))) {
    updates.push('category = ?');
    values.push(category);
  }
  if (status && ['draft', 'published'].includes(status)) {
    updates.push('status = ?');
    values.push(status);
  }
  if (typeof coverImageUrl === 'string' && coverImageUrl.startsWith('/uploads/')) {
    updates.push('cover_image_url = ?');
    values.push(coverImageUrl);
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: { code: 'NO_CHANGES', message: 'Tidak ada perubahan yang valid.' } });
    return;
  }

  values.push(String(work.id));
  await showcasePool.query(`UPDATE works SET ${updates.join(', ')} WHERE id = ?`, values);
  await invalidateWorksCache();

  const updated = (await fetchWorks(userId, String(work.id), userId))[0];
  res.json({ success: true, data: updated });
});

app.post('/works/:id/devlogs', async (req: Request, res: Response) => {
  const userId = String(req.headers['x-user-id'] || '');
  const userRole = String(req.headers['x-user-role'] || '');
  const [rows] = await showcasePool.query<mysql.RowDataPacket[]>(
    'SELECT id, author_id FROM works WHERE id = ? OR slug = ? LIMIT 1',
    [req.params.id, req.params.id],
  );
  if (rows.length === 0) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const work = rows[0]!;
  if (userId !== String(work.author_id) && userRole !== 'admin') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Hanya pemilik karya yang dapat menambah devlog.' } });
    return;
  }

  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  const versionTag = typeof req.body?.versionTag === 'string' ? req.body.versionTag.trim() : null;

  if (title.length < 3 || content.length < 5) {
    res.status(400).json({ success: false, error: { code: 'INVALID_DEVLOG', message: 'Judul dan isi devlog wajib diisi.' } });
    return;
  }

  const id = randomUUID();
  const now = new Date();
  await showcasePool.query(
    'INSERT INTO devlogs (id, work_id, title, version_tag, content, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, String(work.id), title, versionTag, content, now],
  );
  await invalidateWorksCache();

  res.status(201).json({
    success: true,
    data: { id, title, versionTag: versionTag || undefined, content, createdAt: now.toISOString() },
  });
});

app.delete('/works/:id', async (req: Request, res: Response) => {
  const userId = String(req.headers['x-user-id'] || '');
  const userRole = String(req.headers['x-user-role'] || '');
  const [rows] = await showcasePool.query<mysql.RowDataPacket[]>(
    'SELECT id, author_id, category, cover_image_url FROM works WHERE id = ? OR slug = ? LIMIT 1',
    [req.params.id, req.params.id],
  );
  if (rows.length === 0) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const work = rows[0]!;
  if (userId !== String(work.author_id) && userRole !== 'admin') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Hanya pemilik karya yang dapat menghapus karya ini.' } });
    return;
  }

  const workId = String(work.id);
  const category = String(work.category);
  const coverUrl = work.cover_image_url ? String(work.cover_image_url) : '';

  await showcasePool.query('DELETE FROM works WHERE id = ?', [workId]);
  await Promise.all([
    eventQueue.add(
      'work.deleted',
      { workId, category, coverImageUrl: coverUrl },
      { removeOnComplete: 50, removeOnFail: 20 },
    ),
    invalidateWorksCache(),
  ]);

  res.json({ success: true, data: { deletedId: workId } });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[showcase-service] Berjalan di port ${PORT}`);
});
