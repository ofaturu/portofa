import mysql from 'mysql2/promise';
import { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';
import {
  CATEGORY_LIST,
  calcTrendingScore,
  parseJson,
  scanAndDel,
  type CommentItem,
  type DevlogItem,
  type WorkCategory,
  type WorkItem,
} from '@portofa/shared';
import { SEED_WORKS } from './data/seed.js';

const MYSQL_HOST = process.env.MYSQL_HOST || '127.0.0.1';
const MYSQL_PORT = Number(process.env.MYSQL_PORT || 3306);
const IS_PROD = process.env.NODE_ENV === 'production';

function dbPassword(envName: string, devFallback: string): string {
  const val = process.env[envName];
  if (val) return val;
  if (IS_PROD) throw new Error(`[api-gateway] ${envName} wajib diisi di production.`);
  return devFallback;
}

export const authPool = mysql.createPool({
  host: MYSQL_HOST,
  port: MYSQL_PORT,
  user: process.env.DB_AUTH_USER || 'portofa_auth_u',
  password: dbPassword('DB_AUTH_PASSWORD', 'PortofaAuthDev2026!'),
  database: 'portofa_auth',
  waitForConnections: true,
  connectionLimit: 5,
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);

export const showcasePool = mysql.createPool({
  host: MYSQL_HOST,
  port: MYSQL_PORT,
  user: process.env.DB_SHOWCASE_USER || 'portofa_showcase_u',
  password: dbPassword('DB_SHOWCASE_PASSWORD', 'PortofaShowDev2026!'),
  database: 'portofa_showcase',
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);

export const interactionPool = mysql.createPool({
  host: MYSQL_HOST,
  port: MYSQL_PORT,
  user: process.env.DB_INTERACTION_USER || 'portofa_interact_u',
  password: dbPassword('DB_INTERACTION_PASSWORD', 'PortofaInterDev2026!'),
  database: 'portofa_interaction',
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);

export const redis = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT || 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 3,
  lazyConnect: false,
});

redis.on('error', (err: Error) => {
  console.error('[redis] error:', err.message);
});

export async function syncWorkScoreToRedis(work: Pick<WorkItem, 'id' | 'category' | 'trendingScore'>): Promise<void> {
  await Promise.all([
    redis.zadd('portofa:ranking:trending:all', work.trendingScore, work.id),
    redis.zadd(`portofa:ranking:trending:${work.category}`, work.trendingScore, work.id),
  ]);
}

export async function invalidateWorksCache(): Promise<void> {
  await scanAndDel(redis, 'portofa:cache:works:*');
}

export async function fetchWorkItemsFromDb(viewerKey = 'anon'): Promise<WorkItem[]> {
  const [workRows] = await showcasePool.query<mysql.RowDataPacket[]>(
    `SELECT id, slug, author_id, author_name, category, title, summary, description,
            tags, metadata, external_url, repo_url, cover_image_url, created_at
     FROM works
     WHERE status = 'published'
     ORDER BY created_at DESC`,
  );

  if (workRows.length === 0) return [];

  const [devlogRows] = await showcasePool.query<mysql.RowDataPacket[]>(
    `SELECT id, work_id, title, version_tag, content, created_at
     FROM devlogs
     ORDER BY created_at DESC`,
  );

  const [upvoteRows] = await interactionPool.query<mysql.RowDataPacket[]>(
    `SELECT work_id, COUNT(*) AS cnt,
            SUM(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS viewer_voted
     FROM work_upvotes
     GROUP BY work_id`,
    [viewerKey],
  );

  const [commentRows] = await interactionPool.query<mysql.RowDataPacket[]>(
    `SELECT id, work_id, author_name, body, created_at
     FROM work_comments
     WHERE status = 'visible'
     ORDER BY created_at DESC`,
  );

  const devlogsByWork = new Map<string, DevlogItem[]>();
  for (const row of devlogRows) {
    const workId = String(row.work_id);
    const list = devlogsByWork.get(workId) || [];
    list.push({
      id: String(row.id),
      title: String(row.title),
      content: String(row.content),
      versionTag: row.version_tag ? String(row.version_tag) : undefined,
      createdAt: new Date(row.created_at).toISOString(),
    });
    devlogsByWork.set(workId, list);
  }

  const upvotesByWork = new Map<string, { count: number; hasUpvoted: boolean }>();
  for (const row of upvoteRows) {
    upvotesByWork.set(String(row.work_id), {
      count: Number(row.cnt || 0),
      hasUpvoted: Number(row.viewer_voted || 0) > 0,
    });
  }

  const commentsByWork = new Map<string, CommentItem[]>();
  for (const row of commentRows) {
    const workId = String(row.work_id);
    const list = commentsByWork.get(workId) || [];
    list.push({
      id: String(row.id),
      authorName: String(row.author_name),
      body: String(row.body),
      createdAt: new Date(row.created_at).toISOString(),
    });
    commentsByWork.set(workId, list);
  }

  return workRows.map((row) => {
    const id = String(row.id);
    const category = String(row.category) as WorkCategory;
    const catMeta = CATEGORY_LIST.find((c) => c.slug === category) || CATEGORY_LIST[0]!;
    const createdAtDate = new Date(row.created_at);
    const devlogs = devlogsByWork.get(id) || [];
    const comments = commentsByWork.get(id) || [];
    const voteInfo = upvotesByWork.get(id) || { count: 0, hasUpvoted: false };
    const rating = 4.8;
    const trendingScore = calcTrendingScore(voteInfo.count, rating, comments.length, createdAtDate);

    return {
      id,
      slug: String(row.slug),
      title: String(row.title),
      category,
      summary: String(row.summary),
      description: String(row.description),
      authorName: String(row.author_name),
      authorRole: 'creator',
      coverAccent: catMeta.accent,
      coverPattern: `linear-gradient(135deg, #0a0a0a 0%, #141414 55%, ${catMeta.accent} 100%)`,
      externalUrl: row.external_url ? String(row.external_url) : undefined,
      repoUrl: row.repo_url ? String(row.repo_url) : undefined,
      tags: parseJson<string[]>(row.tags, []),
      metadata: parseJson<Record<string, string | number | boolean | string[]>>(row.metadata, {}),
      upvotes: voteInfo.count,
      rating,
      views: 0,
      trendingScore,
      hasUpvoted: voteInfo.hasUpvoted,
      devlogs,
      comments,
      createdAt: createdAtDate.toISOString(),
    };
  });
}

export async function seedDatabaseIfEmpty(): Promise<void> {
  const [rows] = await showcasePool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS total FROM works');
  const total = Number(rows[0]?.total || 0);
  if (total > 0) {
    // Pastikan Redis Sorted Set tetap terisi saat container restart
    const items = await fetchWorkItemsFromDb();
    await Promise.all(items.map((w) => syncWorkScoreToRedis(w)));
    return;
  }

  for (const w of SEED_WORKS) {
    const workId = randomUUID();
    const authorId = randomUUID();
    await showcasePool.query(
      `INSERT INTO works (id, slug, author_id, author_name, category, title, summary, description, tags, metadata, external_url, repo_url, cover_image_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
      [
        workId,
        w.slug,
        authorId,
        w.authorName,
        w.category,
        w.title,
        w.summary,
        w.description,
        JSON.stringify(w.tags),
        JSON.stringify(w.metadata),
        w.externalUrl || null,
        w.repoUrl || null,
        w.coverImageUrl || null,
        new Date(w.createdAt),
      ],
    );

    for (const log of w.devlogs) {
      await showcasePool.query(
        `INSERT INTO devlogs (id, work_id, title, version_tag, content, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [randomUUID(), workId, log.title, log.versionTag || null, log.content, new Date(log.createdAt)],
      );
    }

    for (const c of w.comments) {
      await interactionPool.query(
        `INSERT INTO work_comments (id, work_id, author_id, author_name, body, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'visible', ?)`,
        [randomUUID(), workId, randomUUID(), c.authorName, c.body, new Date(c.createdAt)],
      );
    }

    // Seed vote awal sesuai jumlah seed upvotes
    const seedVotes = Math.min(w.upvotes, 25);
    for (let i = 0; i < seedVotes; i += 1) {
      await interactionPool.query(
        `INSERT INTO work_upvotes (work_id, user_id) VALUES (?, ?)`,
        [workId, `seed-user-${i}-${workId.slice(0, 8)}`],
      );
    }

    const score = calcTrendingScore(seedVotes, 4.8, w.comments.length, new Date(w.createdAt));
    await syncWorkScoreToRedis({ id: workId, category: w.category, trendingScore: score });
  }

  console.log('[portofa-api-gateway] Seed awal berhasil disimpan ke MySQL + Redis.');
}
