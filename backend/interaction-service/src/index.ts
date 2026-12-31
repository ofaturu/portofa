import express, { type Request, type Response } from 'express';
import mysql from 'mysql2/promise';
import { Redis } from 'ioredis';
import { Queue, Worker } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { scanAndDel } from '@portofa/shared';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 4004);
const RANKING_SERVICE_URL = process.env.RANKING_SERVICE_URL || 'http://ranking-service:4005';
const MEDIA_SERVICE_URL = process.env.MEDIA_SERVICE_URL || 'http://media-service:4003';
const IS_PROD = process.env.NODE_ENV === 'production';
const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN || '';

function dbPassword(envName: string, devFallback: string): string {
  const val = process.env[envName];
  if (val) return val;
  if (IS_PROD) throw new Error(`[interaction-service] ${envName} wajib diisi di production.`);
  return devFallback;
}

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

const showcasePool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.DB_SHOWCASE_USER || 'portofa_showcase_u',
  password: dbPassword('DB_SHOWCASE_PASSWORD', 'PortofaShowDev2026!'),
  database: 'portofa_showcase',
  waitForConnections: true,
  connectionLimit: 5,
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);

const redisConnection = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT || 6379),
  password: process.env.REDIS_PASSWORD || undefined,
};

const redis = new Redis({ ...redisConnection, maxRetriesPerRequest: null });
redis.on('error', (err: Error) => {
  console.error('[interaction-service][redis]', err.message);
});

const moderationQueue = new Queue('portofa-moderation', { connection: redisConnection });

const BANNED_WORDS = ['anjing', 'bangsat', 'bajingan', 'judi', 'slotgacor', 'porn', 'scam'];

const moderationWorker = new Worker(
  'portofa-moderation',
  async (job) => {
    if (job.name === 'comment.moderate') {
      const { commentId, body } = job.data as { commentId: string; body: string };
      const lower = body.toLowerCase();
      const flagged = BANNED_WORDS.some((w) => lower.includes(w));
      if (flagged) {
        await interactionPool.query("UPDATE work_comments SET status = 'flagged' WHERE id = ?", [commentId]);
        await scanAndDel(redis, 'portofa:cache:works:*');
      }
      return { commentId, flagged };
    }

    if (job.name === 'work.deleted') {
      const { workId, category, coverImageUrl } = job.data as {
        workId: string;
        category: string;
        coverImageUrl?: string;
      };
      await Promise.all([
        interactionPool.query('DELETE FROM work_upvotes WHERE work_id = ?', [workId]),
        interactionPool.query('DELETE FROM work_comments WHERE work_id = ?', [workId]),
        interactionPool.query('DELETE FROM work_ratings WHERE work_id = ?', [workId]),
        interactionPool.query('DELETE FROM work_bookmarks WHERE work_id = ?', [workId]),
        interactionPool.query('DELETE FROM work_reports WHERE work_id = ?', [workId]),
        interactionPool.query('DELETE FROM creator_inquiries WHERE work_id = ?', [workId]).catch(() => {}),
        redis.zrem('portofa:ranking:trending:all', workId),
        redis.zrem(`portofa:ranking:trending:${category}`, workId),
        redis.del(`portofa:views:${workId}`),
      ]);

      if (coverImageUrl && coverImageUrl.startsWith('/uploads/')) {
        const filename = coverImageUrl.replace('/uploads/', '');
        await fetch(`${MEDIA_SERVICE_URL}/internal/media/${encodeURIComponent(filename)}`, {
          method: 'DELETE',
          headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : undefined,
        }).catch(() => {});
      }
      return { cleaned: workId };
    }
    return null;
  },
  { connection: redisConnection, concurrency: 2 },
);

moderationWorker.on('failed', (job, err) => {
  console.error('[worker] job failed:', job?.name, err.message);
});

app.use(express.json({ limit: '512kb' }));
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

async function resolveWork(idOrSlug: string) {
  const [rows] = await showcasePool.query<mysql.RowDataPacket[]>(
    'SELECT id, category, created_at FROM works WHERE id = ? OR slug = ? LIMIT 1',
    [idOrSlug, idOrSlug],
  );
  return rows[0] || null;
}

async function notifyRankingRecalc(workId: string): Promise<number> {
  try {
    const res = await fetch(`${RANKING_SERVICE_URL}/internal/recalc/${encodeURIComponent(workId)}`, {
      method: 'POST',
      headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : undefined,
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: { trendingScore?: number } };
      return Number(json.data?.trendingScore || 0);
    }
  } catch {
    // Fallback if ranking-service is busy
  }
  return 0;
}

app.get('/health', async (_req, res) => {
  try {
    await interactionPool.query('SELECT 1');
    await redis.ping();
    res.json({ success: true, data: { service: 'interaction-service', worker: 'bullmq-active', status: 'ok' } });
  } catch (err: any) {
    res.status(503).json({ success: false, error: { code: 'UNHEALTHY', message: err.message } });
  }
});

app.post('/works/:id/upvote', async (req: Request, res: Response) => {
  const work = await resolveWork(String(req.params.id));
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const workId = String(work.id);
  const viewer = String(req.headers['x-user-id'] || req.ip || 'anon');
  const cooldownKey = `portofa:cd:vote:${workId}:${viewer}`;

  const onCooldown = await redis.get(cooldownKey);
  if (onCooldown) {
    res.status(429).json({
      success: false,
      error: { code: 'VOTE_COOLDOWN', message: 'Tunggu beberapa detik sebelum mengubah upvote lagi.' },
    });
    return;
  }
  await redis.set(cooldownKey, '1', 'EX', 3);

  const [existing] = await interactionPool.query<mysql.RowDataPacket[]>(
    'SELECT 1 FROM work_upvotes WHERE work_id = ? AND user_id = ? LIMIT 1',
    [workId, viewer],
  );

  let hasUpvoted = false;
  if (existing.length > 0) {
    await interactionPool.query('DELETE FROM work_upvotes WHERE work_id = ? AND user_id = ?', [workId, viewer]);
    hasUpvoted = false;
  } else {
    await interactionPool.query('INSERT IGNORE INTO work_upvotes (work_id, user_id) VALUES (?, ?)', [workId, viewer]);
    hasUpvoted = true;
  }

  const [cntRows] = await interactionPool.query<mysql.RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM work_upvotes WHERE work_id = ?',
    [workId],
  );
  const upvotes = Number(cntRows[0]?.cnt || 0);
  const trendingScore = await notifyRankingRecalc(workId);
  await invalidateWorksCache();

  res.json({ success: true, data: { id: workId, upvotes, hasUpvoted, trendingScore } });
});

app.post('/works/:id/rating', async (req: Request, res: Response) => {
  const userId = String(req.headers['x-user-id'] || '');
  if (!userId) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Login terlebih dahulu untuk memberi rating.' } });
    return;
  }

  const work = await resolveWork(String(req.params.id));
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const score = Number(req.body?.score);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    res.status(400).json({ success: false, error: { code: 'INVALID_RATING', message: 'Rating harus berupa angka 1 sampai 5.' } });
    return;
  }

  const workId = String(work.id);
  await interactionPool.query(
    `INSERT INTO work_ratings (work_id, user_id, score) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE score = VALUES(score), updated_at = CURRENT_TIMESTAMP`,
    [workId, userId, score],
  );

  const [aggRows] = await interactionPool.query<mysql.RowDataPacket[]>(
    'SELECT AVG(score) AS avg_score, COUNT(*) AS cnt FROM work_ratings WHERE work_id = ?',
    [workId],
  );
  const rating = Number(Number(aggRows[0]?.avg_score || 5).toFixed(1));
  const ratingCount = Number(aggRows[0]?.cnt || 0);
  const trendingScore = await notifyRankingRecalc(workId);
  await invalidateWorksCache();

  res.json({ success: true, data: { id: workId, rating, ratingCount, userRating: score, trendingScore } });
});

app.post('/works/:id/comments', async (req: Request, res: Response) => {
  const work = await resolveWork(String(req.params.id));
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  const authorName =
    String(req.headers['x-user-name'] || '').trim() ||
    (typeof req.body?.authorName === 'string' && req.body.authorName.trim() ? req.body.authorName.trim() : 'Pengunjung');
  const authorId = String(req.headers['x-user-id'] || randomUUID());

  if (body.length < 3) {
    res.status(400).json({ success: false, error: { code: 'INVALID_COMMENT', message: 'Komentar minimal 3 karakter.' } });
    return;
  }

  const workId = String(work.id);
  const commentId = randomUUID();
  const now = new Date();
  await interactionPool.query(
    `INSERT INTO work_comments (id, work_id, author_id, author_name, body, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'visible', ?)`,
    [commentId, workId, authorId, authorName, body, now],
  );

  await moderationQueue.add('comment.moderate', { commentId, workId, body }, { removeOnComplete: 50, removeOnFail: 20 });
  await notifyRankingRecalc(workId);
  await invalidateWorksCache();

  res.status(201).json({
    success: true,
    data: { id: commentId, authorName, body, createdAt: now.toISOString() },
  });
});

app.post('/works/:id/bookmark', async (req: Request, res: Response) => {
  const userId = String(req.headers['x-user-id'] || '');
  if (!userId) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Login terlebih dahulu untuk menyimpan karya.' } });
    return;
  }

  const work = await resolveWork(String(req.params.id));
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const workId = String(work.id);
  const [existing] = await interactionPool.query<mysql.RowDataPacket[]>(
    'SELECT 1 FROM work_bookmarks WHERE work_id = ? AND user_id = ? LIMIT 1',
    [workId, userId],
  );

  let hasBookmarked = false;
  if (existing.length > 0) {
    await interactionPool.query('DELETE FROM work_bookmarks WHERE work_id = ? AND user_id = ?', [workId, userId]);
    hasBookmarked = false;
  } else {
    await interactionPool.query('INSERT IGNORE INTO work_bookmarks (work_id, user_id) VALUES (?, ?)', [workId, userId]);
    hasBookmarked = true;
  }

  await invalidateWorksCache();
  res.json({ success: true, data: { id: workId, hasBookmarked } });
});

app.post('/works/:id/report', async (req: Request, res: Response) => {
  const work = await resolveWork(String(req.params.id));
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (reason.length < 5) {
    res.status(400).json({ success: false, error: { code: 'INVALID_REASON', message: 'Alasan laporan minimal 5 karakter.' } });
    return;
  }

  const id = randomUUID();
  const reporterId = String(req.headers['x-user-id'] || req.ip || 'anon');
  await interactionPool.query(
    `INSERT INTO work_reports (id, work_id, reporter_id, reason, status) VALUES (?, ?, ?, ?, 'open')`,
    [id, String(work.id), reporterId, reason],
  );

  res.status(201).json({ success: true, data: { id, status: 'open' } });
});

let inquiriesTableReady = false;
async function ensureInquiriesTable() {
  if (inquiriesTableReady) return;
  await interactionPool.query(`
    CREATE TABLE IF NOT EXISTS creator_inquiries (
      id CHAR(36) PRIMARY KEY,
      work_id CHAR(36) NOT NULL,
      sender_id VARCHAR(64) NULL,
      sender_name VARCHAR(120) NOT NULL,
      sender_email VARCHAR(160) NOT NULL,
      purpose VARCHAR(60) NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `);
  inquiriesTableReady = true;
}

app.post('/works/:id/contact', async (req: Request, res: Response) => {
  const work = await resolveWork(String(req.params.id));
  if (!work) {
    res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
    return;
  }

  const senderName = typeof req.body?.senderName === 'string' ? req.body.senderName.trim() : '';
  const senderEmail = typeof req.body?.senderEmail === 'string' ? req.body.senderEmail.trim() : '';
  const purpose = typeof req.body?.purpose === 'string' ? req.body.purpose.trim() : 'Kolaborasi';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (senderName.length < 2 || !senderEmail.includes('@') || message.length < 10) {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_INQUIRY', message: 'Nama, email valid, dan pesan minimal 10 karakter wajib diisi.' },
    });
    return;
  }

  await ensureInquiriesTable();
  const id = randomUUID();
  const senderId = String(req.headers['x-user-id'] || '') || null;
  await interactionPool.query(
    `INSERT INTO creator_inquiries (id, work_id, sender_id, sender_name, sender_email, purpose, message)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, String(work.id), senderId, senderName.slice(0, 120), senderEmail.slice(0, 160), purpose.slice(0, 60), message],
  );

  res.status(201).json({ success: true, data: { id, sent: true } });
});

app.get('/inquiries/received', async (req: Request, res: Response) => {
  const userId = String(req.headers['x-user-id'] || '');
  if (!userId) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Login terlebih dahulu.' } });
    return;
  }

  await ensureInquiriesTable();
  const [myWorks] = await showcasePool.query<mysql.RowDataPacket[]>(
    'SELECT id, title, slug FROM works WHERE author_id = ?',
    [userId],
  );
  if (myWorks.length === 0) {
    res.json({ success: true, data: [] });
    return;
  }

  const workMap = new Map<string, { title: string; slug: string }>();
  const workIds: string[] = [];
  for (const w of myWorks) {
    const id = String(w.id);
    workIds.push(id);
    workMap.set(id, { title: String(w.title), slug: String(w.slug) });
  }

  const placeholders = workIds.map(() => '?').join(',');
  const [rows] = await interactionPool.query<mysql.RowDataPacket[]>(
    `SELECT id, work_id, sender_name, sender_email, purpose, message, created_at
     FROM creator_inquiries
     WHERE work_id IN (${placeholders})
     ORDER BY created_at DESC
     LIMIT 100`,
    workIds,
  );

  res.json({
    success: true,
    data: rows.map((r) => {
      const workId = String(r.work_id);
      const workInfo = workMap.get(workId);
      return {
        id: String(r.id),
        workId,
        workTitle: workInfo?.title || 'Karya',
        workSlug: workInfo?.slug || '',
        senderName: String(r.sender_name),
        senderEmail: String(r.sender_email),
        purpose: String(r.purpose),
        message: String(r.message),
        createdAt: new Date(r.created_at).toISOString(),
      };
    }),
  });
});

app.delete('/inquiries/:id', async (req: Request, res: Response) => {
  const userId = String(req.headers['x-user-id'] || '');
  if (!userId) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Login terlebih dahulu.' } });
    return;
  }

  await ensureInquiriesTable();
  const id = String(req.params.id);
  const [rows] = await interactionPool.query<mysql.RowDataPacket[]>(
    'SELECT id, work_id FROM creator_inquiries WHERE id = ? LIMIT 1',
    [id],
  );
  if (rows.length === 0) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Pesan tidak ditemukan.' } });
    return;
  }

  const [owned] = await showcasePool.query<mysql.RowDataPacket[]>(
    'SELECT id FROM works WHERE id = ? AND author_id = ? LIMIT 1',
    [String(rows[0]!.work_id), userId],
  );
  if (owned.length === 0 && String(req.headers['x-user-role'] || '') !== 'admin') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Tidak diizinkan menghapus pesan ini.' } });
    return;
  }

  await interactionPool.query('DELETE FROM creator_inquiries WHERE id = ?', [id]);
  res.json({ success: true, data: { deletedId: id } });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[interaction-service] Berjalan di port ${PORT} + BullMQ worker aktif`);
});
