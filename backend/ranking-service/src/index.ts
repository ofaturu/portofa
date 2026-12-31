import express, { type Request, type Response } from 'express';
import mysql from 'mysql2/promise';
import { Redis } from 'ioredis';
import { CATEGORY_LIST, calcTrendingScore, parseJson, type DevlogItem, type WorkCategory, type WorkItem } from '@portofa/shared';

const app = express();
app.disable('x-powered-by');
const PORT = Number(process.env.PORT || 4005);
const IS_PROD = process.env.NODE_ENV === 'production';
const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN || '';

function dbPassword(envName: string, devFallback: string): string {
  const val = process.env[envName];
  if (val) return val;
  if (IS_PROD) throw new Error(`[ranking-service] ${envName} wajib diisi di production.`);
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

const redis = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT || 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 3,
});

redis.on('error', (err: Error) => {
  console.error('[ranking-service][redis]', err.message);
});

app.use(express.json({ limit: '256kb' }));

async function recalcWorkScore(workId: string): Promise<{ category: WorkCategory; trendingScore: number } | null> {
  const [wRows] = await showcasePool.query<mysql.RowDataPacket[]>(
    'SELECT id, category, created_at FROM works WHERE id = ? AND status = "published" LIMIT 1',
    [workId],
  );
  if (wRows.length === 0) return null;

  const category = String(wRows[0]!.category) as WorkCategory;
  const createdAt = new Date(wRows[0]!.created_at);

  const [[upRows], [ratRows], [comRows]] = await Promise.all([
    interactionPool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM work_upvotes WHERE work_id = ?', [workId]),
    interactionPool.query<mysql.RowDataPacket[]>('SELECT AVG(score) AS avg_s FROM work_ratings WHERE work_id = ?', [workId]),
    interactionPool.query<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM work_comments WHERE work_id = ? AND status = 'visible'",
      [workId],
    ),
  ]);

  const upvotes = Number(upRows[0]?.cnt || 0);
  const rating = Number(ratRows[0]?.avg_s || 4.8);
  const commentCount = Number(comRows[0]?.cnt || 0);
  const trendingScore = calcTrendingScore(upvotes, rating, commentCount, createdAt);

  await Promise.all([
    redis.zadd('portofa:ranking:trending:all', trendingScore, workId),
    redis.zadd(`portofa:ranking:trending:${category}`, trendingScore, workId),
    showcasePool.query(
      `INSERT INTO ranking_snapshots (work_id, category, score) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE category = VALUES(category), score = VALUES(score), captured_at = CURRENT_TIMESTAMP`,
      [workId, category, trendingScore],
    ),
  ]);

  return { category, trendingScore };
}

async function syncAllScores(): Promise<void> {
  const [works] = await showcasePool.query<mysql.RowDataPacket[]>(
    "SELECT id FROM works WHERE status = 'published'",
  );
  await Promise.all(works.map((w) => recalcWorkScore(String(w.id))));
}

app.get('/health', async (_req, res) => {
  try {
    await showcasePool.query('SELECT 1');
    await redis.ping();
    res.json({ success: true, data: { service: 'ranking-service', status: 'ok' } });
  } catch (err: any) {
    res.status(503).json({ success: false, error: { code: 'UNHEALTHY', message: err.message } });
  }
});

app.post('/internal/recalc/:workId', async (req: Request, res: Response) => {
  if ((IS_PROD && !INTERNAL_TOKEN) || (INTERNAL_TOKEN && req.headers['x-internal-token'] !== INTERNAL_TOKEN)) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Token internal tidak valid.' } });
    return;
  }
  const result = await recalcWorkScore(String(req.params.workId));
  if (!result) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }
  res.json({ success: true, data: result });
});

app.get('/trending', async (req: Request, res: Response) => {
  if ((IS_PROD && !INTERNAL_TOKEN) || (INTERNAL_TOKEN && req.headers['x-internal-token'] !== INTERNAL_TOKEN)) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Token internal tidak valid.' } });
    return;
  }
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const limit = Math.min(20, Math.max(1, Number(req.query.limit || 5)));
  const zkey =
    category && category !== 'all' ? `portofa:ranking:trending:${category}` : 'portofa:ranking:trending:all';

  let rankedIds = await redis.zrevrange(zkey, 0, limit - 1);
  let cacheHit = rankedIds.length > 0;

  if (rankedIds.length === 0) {
    await syncAllScores();
    rankedIds = await redis.zrevrange(zkey, 0, limit - 1);
    cacheHit = false;
  }

  if (rankedIds.length === 0) {
    res.json({ success: true, data: [], meta: { total: 0, cache: 'MISS', source: 'redis-zset' } });
    return;
  }

  const [workRows] = await showcasePool.query<mysql.RowDataPacket[]>(
    `SELECT id, slug, author_id, author_name, category, title, summary, description,
            tags, metadata, external_url, repo_url, cover_image_url, created_at
     FROM works WHERE status = 'published' AND id IN (?)`,
    [rankedIds],
  );
  const [upRows] = await interactionPool.query<mysql.RowDataPacket[]>(
    'SELECT work_id, COUNT(*) AS cnt FROM work_upvotes WHERE work_id IN (?) GROUP BY work_id',
    [rankedIds],
  );
  const [ratRows] = await interactionPool.query<mysql.RowDataPacket[]>(
    'SELECT work_id, AVG(score) AS avg_s, COUNT(*) AS cnt FROM work_ratings WHERE work_id IN (?) GROUP BY work_id',
    [rankedIds],
  );
  const [comRows] = await interactionPool.query<mysql.RowDataPacket[]>(
    "SELECT work_id, COUNT(*) AS cnt FROM work_comments WHERE work_id IN (?) AND status = 'visible' GROUP BY work_id",
    [rankedIds],
  );

  const upMap = new Map(upRows.map((r) => [String(r.work_id), Number(r.cnt || 0)]));
  const ratMap = new Map(
    ratRows.map((r) => [String(r.work_id), { avg: Number(Number(r.avg_s || 4.8).toFixed(1)), cnt: Number(r.cnt || 0) }]),
  );
  const comMap = new Map(comRows.map((r) => [String(r.work_id), Number(r.cnt || 0)]));

  const byId = new Map<string, WorkItem>();
  for (const row of workRows) {
    const id = String(row.id);
    const cat = String(row.category) as WorkCategory;
    const catMeta = CATEGORY_LIST.find((c) => c.slug === cat) || CATEGORY_LIST[0]!;
    const createdAtDate = new Date(row.created_at);
    const upvotes = upMap.get(id) || 0;
    const rInfo = ratMap.get(id) || { avg: 4.8, cnt: 0 };
    const commentCnt = comMap.get(id) || 0;
    const trendingScore = calcTrendingScore(upvotes, rInfo.avg, commentCnt, createdAtDate);

    byId.set(id, {
      id,
      slug: String(row.slug),
      title: String(row.title),
      category: cat,
      summary: String(row.summary),
      description: String(row.description),
      authorId: String(row.author_id),
      authorName: String(row.author_name),
      authorRole: 'creator',
      coverImageUrl: row.cover_image_url ? String(row.cover_image_url) : undefined,
      coverAccent: catMeta.accent,
      coverPattern: `linear-gradient(135deg, #0a0a0a 0%, #141414 55%, ${catMeta.accent} 100%)`,
      externalUrl: row.external_url ? String(row.external_url) : undefined,
      repoUrl: row.repo_url ? String(row.repo_url) : undefined,
      tags: parseJson<string[]>(row.tags, []),
      metadata: parseJson<Record<string, string | number | boolean | string[]>>(row.metadata, {}),
      upvotes,
      rating: rInfo.avg,
      ratingCount: rInfo.cnt,
      views: 0,
      trendingScore,
      devlogs: [] as DevlogItem[],
      comments: [],
      createdAt: createdAtDate.toISOString(),
    });
  }

  const ordered = rankedIds.map((id) => byId.get(id)).filter((w): w is WorkItem => Boolean(w));
  res.json({
    success: true,
    data: ordered,
    meta: { total: ordered.length, cache: cacheHit ? 'HIT' : 'MISS', source: 'redis-zset' },
  });
});

// Snapshot berkala setiap 5 menit ke MySQL
setInterval(() => {
  void syncAllScores().catch((err) => console.error('[ranking-service] snapshot error:', err.message));
}, 5 * 60 * 1000);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[ranking-service] Berjalan di port ${PORT}`);
  void syncAllScores().catch(() => {});
});
