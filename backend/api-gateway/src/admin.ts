import express, { type NextFunction, type Request, type Response } from 'express';
import mysql from 'mysql2/promise';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { CATEGORY_LIST, WORK_CATEGORIES, type UserRole, type WorkCategory } from '@portofa/shared';
import { authPool, interactionPool, invalidateWorksCache, redis, showcasePool } from './db.js';

const IS_PROD = process.env.NODE_ENV === 'production';
const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN || '';
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || (IS_PROD ? '' : 'portofa_dev_access_secret');
if (!ACCESS_SECRET) {
  throw new Error('[api-gateway][admin] JWT_ACCESS_SECRET wajib diisi di production.');
}
const ALLOW_ADMIN_CLAIM = process.env.ALLOW_ADMIN_CLAIM === 'true';
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
const COOKIE_SAME_SITE = (process.env.COOKIE_SAME_SITE as 'lax' | 'strict' | 'none') || 'lax';

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Silakan login terlebih dahulu.' } });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Hanya akun admin yang dapat mengakses Console Backend.' } });
    return;
  }
  next();
}

let categoriesInitialized = false;
async function ensureCategoriesTable() {
  if (categoriesInitialized) return;
  await showcasePool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      slug VARCHAR(64) PRIMARY KEY,
      label VARCHAR(100) NOT NULL,
      short_label VARCHAR(40) NOT NULL,
      accent VARCHAR(20) NOT NULL DEFAULT '#FE6601',
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `);

  for (let i = 0; i < CATEGORY_LIST.length; i++) {
    const c = CATEGORY_LIST[i]!;
    await showcasePool.query(
      'INSERT IGNORE INTO categories (slug, label, short_label, accent, sort_order) VALUES (?, ?, ?, ?, ?)',
      [c.slug, c.label, c.shortLabel, c.accent, i + 1],
    );
  }

  const [colRows] = await showcasePool.query<mysql.RowDataPacket[]>(
    `SELECT DATA_TYPE AS dataType FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'works' AND COLUMN_NAME = 'category' LIMIT 1`,
  );
  if (String(colRows[0]?.dataType || '').toLowerCase() === 'enum') {
    await showcasePool.query('ALTER TABLE works MODIFY COLUMN category VARCHAR(64) NOT NULL');
  }
  categoriesInitialized = true;
}

export function createAdminRouter(serviceUrls: {
  auth: string;
  showcase: string;
  media: string;
  interaction: string;
  ranking: string;
}) {
  const router = express.Router();

  // Klaim admin pertama hanya diizinkan jika belum ada admin sama sekali di database
  router.get('/bootstrap-status', async (_req: Request, res: Response) => {
    const [rows] = await authPool.query<mysql.RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'");
    res.json({ success: true, data: { hasAdmin: Number(rows[0]?.cnt || 0) > 0 } });
  });

  router.post('/claim', async (req: Request, res: Response) => {
    if (IS_PROD && !ALLOW_ADMIN_CLAIM) {
      res.status(403).json({ success: false, error: { code: 'CLAIM_DISABLED', message: 'Klaim admin dinonaktifkan di mode produksi.' } });
      return;
    }
    if (!req.user) {
      res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Login terlebih dahulu untuk mengklaim akses admin.' } });
      return;
    }

    const [rows] = await authPool.query<mysql.RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'");
    if (Number(rows[0]?.cnt || 0) > 0 && req.user.role !== 'admin') {
      res.status(403).json({ success: false, error: { code: 'ADMIN_EXISTS', message: 'Admin sudah terdaftar. Minta admin yang ada untuk mengubah role.' } });
      return;
    }

    await authPool.query("UPDATE users SET role = 'admin' WHERE id = ?", [req.user.id]);
    const [uRows] = await authPool.query<mysql.RowDataPacket[]>('SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const u = uRows[0]!;

    const accessToken = jwt.sign(
      { sub: String(u.id), name: String(u.name), email: String(u.email), role: 'admin', jti: randomUUID(), type: 'access' },
      ACCESS_SECRET,
      { expiresIn: '15m' },
    );
    res.cookie('portofa_access', accessToken, {
      httpOnly: true,
      secure: COOKIE_SECURE,
      sameSite: COOKIE_SAME_SITE,
      path: '/',
      maxAge: 15 * 60 * 1000,
    });

    res.json({
      success: true,
      data: { id: String(u.id), name: String(u.name), email: String(u.email), role: 'admin' },
    });
  });

  router.use(requireAdmin);

  router.get('/overview', async (_req: Request, res: Response) => {
    const check = async (url: string) => {
      try {
        const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
        return r.ok ? 'ok' : 'error';
      } catch {
        return 'down';
      }
    };

    const [[uCnt], [wCnt], [dCnt], [cCnt], [vCnt], redisKeys, authSt, showSt, mediaSt, interSt, rankSt] = await Promise.all([
      authPool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM users'),
      showcasePool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM works'),
      showcasePool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM devlogs'),
      interactionPool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM work_comments'),
      interactionPool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM work_upvotes'),
      redis.keys('portofa:*'),
      check(serviceUrls.auth),
      check(serviceUrls.showcase),
      check(serviceUrls.media),
      check(serviceUrls.interaction),
      check(serviceUrls.ranking),
    ]);

    res.json({
      success: true,
      data: {
        counts: {
          users: Number(uCnt[0]?.cnt || 0),
          works: Number(wCnt[0]?.cnt || 0),
          devlogs: Number(dCnt[0]?.cnt || 0),
          comments: Number(cCnt[0]?.cnt || 0),
          upvotes: Number(vCnt[0]?.cnt || 0),
          redisKeys: redisKeys.length,
        },
        services: {
          mysql: 'ok',
          redis: 'ok',
          auth: authSt,
          showcase: showSt,
          media: mediaSt,
          interaction: interSt,
          ranking: rankSt,
        },
        redisKeysSample: redisKeys.sort().slice(0, 50),
      },
    });
  });

  router.get('/works', async (_req: Request, res: Response) => {
    const [rows] = await showcasePool.query<mysql.RowDataPacket[]>(
      `SELECT id, slug, author_name, category, title, summary, status, cover_image_url, created_at
       FROM works ORDER BY created_at DESC`,
    );
    res.json({
      success: true,
      data: rows.map((r) => ({
        id: String(r.id),
        slug: String(r.slug),
        authorName: String(r.author_name),
        category: String(r.category),
        title: String(r.title),
        summary: String(r.summary),
        status: String(r.status),
        coverImageUrl: r.cover_image_url ? String(r.cover_image_url) : null,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    });
  });

  router.patch('/works/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const { title, summary, category, status } = req.body as {
      title?: string;
      summary?: string;
      category?: WorkCategory;
      status?: 'draft' | 'published' | 'archived';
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
    if (category) {
      await ensureCategoriesTable();
      const [catRows] = await showcasePool.query<mysql.RowDataPacket[]>(
        'SELECT slug FROM categories WHERE slug = ? LIMIT 1',
        [category],
      );
      if (catRows.length > 0 || WORK_CATEGORIES.includes(category)) {
        updates.push('category = ?');
        values.push(category);
      }
    }
    if (status && ['draft', 'published', 'archived'].includes(status)) {
      updates.push('status = ?');
      values.push(status);
    }

    if (updates.length === 0) {
      res.status(400).json({ success: false, error: { code: 'NO_CHANGES', message: 'Tidak ada perubahan yang valid.' } });
      return;
    }

    values.push(id);
    await showcasePool.query(`UPDATE works SET ${updates.join(', ')} WHERE id = ?`, values);
    await invalidateWorksCache();
    res.json({ success: true, data: { updated: id } });
  });

  router.delete('/works/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const [rows] = await showcasePool.query<mysql.RowDataPacket[]>('SELECT category, cover_image_url FROM works WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'WORK_NOT_FOUND', message: 'Karya tidak ditemukan.' } });
      return;
    }
    const category = String(rows[0]!.category);
    const coverUrl = rows[0]!.cover_image_url ? String(rows[0]!.cover_image_url) : '';

    await showcasePool.query('DELETE FROM works WHERE id = ?', [id]);
    await Promise.all([
      interactionPool.query('DELETE FROM work_upvotes WHERE work_id = ?', [id]),
      interactionPool.query('DELETE FROM work_comments WHERE work_id = ?', [id]),
      interactionPool.query('DELETE FROM work_ratings WHERE work_id = ?', [id]),
      interactionPool.query('DELETE FROM work_bookmarks WHERE work_id = ?', [id]),
      interactionPool.query('DELETE FROM work_reports WHERE work_id = ?', [id]),
      interactionPool.query('DELETE FROM creator_inquiries WHERE work_id = ?', [id]).catch(() => {}),
      redis.zrem('portofa:ranking:trending:all', id),
      redis.zrem(`portofa:ranking:trending:${category}`, id),
      redis.del(`portofa:views:${id}`),
      invalidateWorksCache(),
    ]);

    if (coverUrl.startsWith('/uploads/')) {
      const filename = coverUrl.replace('/uploads/', '');
      fetch(`${serviceUrls.media}/internal/media/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
        headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : undefined,
      }).catch(() => {});
    }

    res.json({ success: true, data: { deletedId: id } });
  });

  router.get('/users', async (_req: Request, res: Response) => {
    const [rows] = await authPool.query<mysql.RowDataPacket[]>(
      'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC',
    );
    res.json({
      success: true,
      data: rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        role: String(r.role) as UserRole,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    });
  });

  router.patch('/users/:id/role', async (req: Request, res: Response) => {
    const role = req.body?.role as UserRole;
    if (!['creator', 'player', 'admin'].includes(role)) {
      res.status(400).json({ success: false, error: { code: 'INVALID_ROLE', message: 'Role tidak valid.' } });
      return;
    }
    await authPool.query('UPDATE users SET role = ? WHERE id = ?', [role, String(req.params.id)]);
    res.json({ success: true, data: { id: String(req.params.id), role } });
  });

  router.delete('/users/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (req.user?.id === id) {
      res.status(400).json({ success: false, error: { code: 'SELF_DELETE', message: 'Tidak dapat menghapus akun yang sedang digunakan.' } });
      return;
    }
    const [rows] = await authPool.query<mysql.RowDataPacket[]>('SELECT id, role FROM users WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'Pengguna tidak ditemukan.' } });
      return;
    }
    if (String(rows[0]!.role) === 'admin') {
      const [admRows] = await authPool.query<mysql.RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'");
      if (Number(admRows[0]?.cnt || 0) <= 1) {
        res.status(400).json({ success: false, error: { code: 'LAST_ADMIN', message: 'Minimal harus ada satu akun admin.' } });
        return;
      }
    }
    await authPool.query('DELETE FROM users WHERE id = ?', [id]);
    res.json({ success: true, data: { deletedId: id } });
  });

  router.get('/categories', async (_req: Request, res: Response) => {
    await ensureCategoriesTable();
    const [rows] = await showcasePool.query<mysql.RowDataPacket[]>(
      'SELECT slug, label, short_label, accent, sort_order FROM categories ORDER BY sort_order ASC, created_at ASC',
    );
    res.json({
      success: true,
      data: rows.map((r) => ({
        slug: String(r.slug),
        label: String(r.label),
        shortLabel: String(r.short_label),
        accent: String(r.accent),
        sortOrder: Number(r.sort_order),
      })),
    });
  });

  router.post('/categories', async (req: Request, res: Response) => {
    await ensureCategoriesTable();
    const { slug, label, shortLabel, accent, sortOrder } = req.body as {
      slug?: string;
      label?: string;
      shortLabel?: string;
      accent?: string;
      sortOrder?: number;
    };
    const cleanSlug = String(slug || '').trim().toLowerCase();
    const cleanLabel = String(label || '').trim();
    const cleanShort = String(shortLabel || '').trim();
    const cleanAccent = String(accent || '#FE6601').trim();
    if (!/^[a-z0-9-]{2,64}$/.test(cleanSlug) || cleanLabel.length < 2 || cleanShort.length < 2) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_CATEGORY', message: 'Slug (huruf kecil/angka/strip), nama, dan label singkat wajib diisi.' },
      });
      return;
    }
    const [exists] = await showcasePool.query<mysql.RowDataPacket[]>('SELECT slug FROM categories WHERE slug = ? LIMIT 1', [cleanSlug]);
    if (exists.length > 0) {
      res.status(409).json({ success: false, error: { code: 'CATEGORY_EXISTS', message: 'Slug kategori sudah ada.' } });
      return;
    }
    await showcasePool.query(
      'INSERT INTO categories (slug, label, short_label, accent, sort_order) VALUES (?, ?, ?, ?, ?)',
      [cleanSlug, cleanLabel, cleanShort, cleanAccent, Number(sortOrder || 99)],
    );
    res.status(201).json({
      success: true,
      data: { slug: cleanSlug, label: cleanLabel, shortLabel: cleanShort, accent: cleanAccent, sortOrder: Number(sortOrder || 99) },
    });
  });

  router.patch('/categories/:slug', async (req: Request, res: Response) => {
    await ensureCategoriesTable();
    const slug = String(req.params.slug);
    const { label, shortLabel, accent, sortOrder } = req.body as {
      label?: string;
      shortLabel?: string;
      accent?: string;
      sortOrder?: number;
    };
    const updates: string[] = [];
    const values: any[] = [];
    if (typeof label === 'string' && label.trim().length >= 2) {
      updates.push('label = ?');
      values.push(label.trim());
    }
    if (typeof shortLabel === 'string' && shortLabel.trim().length >= 2) {
      updates.push('short_label = ?');
      values.push(shortLabel.trim());
    }
    if (typeof accent === 'string' && accent.trim().length >= 4) {
      updates.push('accent = ?');
      values.push(accent.trim());
    }
    if (typeof sortOrder === 'number' && Number.isFinite(sortOrder)) {
      updates.push('sort_order = ?');
      values.push(sortOrder);
    }
    if (updates.length === 0) {
      res.status(400).json({ success: false, error: { code: 'NO_CHANGES', message: 'Tidak ada perubahan kategori.' } });
      return;
    }
    values.push(slug);
    await showcasePool.query(`UPDATE categories SET ${updates.join(', ')} WHERE slug = ?`, values);
    res.json({ success: true, data: { slug } });
  });

  router.delete('/categories/:slug', async (req: Request, res: Response) => {
    await ensureCategoriesTable();
    const slug = String(req.params.slug);
    const [used] = await showcasePool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM works WHERE category = ?', [slug]);
    if (Number(used[0]?.cnt || 0) > 0) {
      res.status(409).json({
        success: false,
        error: { code: 'CATEGORY_IN_USE', message: 'Kategori masih dipakai oleh karya. Pindahkan karya terlebih dahulu.' },
      });
      return;
    }
    await showcasePool.query('DELETE FROM categories WHERE slug = ?', [slug]);
    res.json({ success: true, data: { deletedSlug: slug } });
  });

  router.get('/comments', async (_req: Request, res: Response) => {
    const [rows] = await interactionPool.query<mysql.RowDataPacket[]>(
      'SELECT id, work_id, author_name, body, status, created_at FROM work_comments ORDER BY created_at DESC LIMIT 100',
    );
    res.json({
      success: true,
      data: rows.map((r) => ({
        id: String(r.id),
        workId: String(r.work_id),
        authorName: String(r.author_name),
        body: String(r.body),
        status: String(r.status),
        createdAt: new Date(r.created_at).toISOString(),
      })),
    });
  });

  router.patch('/comments/:id', async (req: Request, res: Response) => {
    const status = req.body?.status as string;
    if (!['visible', 'flagged', 'removed'].includes(status)) {
      res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Status komentar tidak valid.' } });
      return;
    }
    await interactionPool.query('UPDATE work_comments SET status = ? WHERE id = ?', [status, String(req.params.id)]);
    await invalidateWorksCache();
    res.json({ success: true, data: { id: String(req.params.id), status } });
  });

  router.delete('/comments/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const [rows] = await interactionPool.query<mysql.RowDataPacket[]>('SELECT id FROM work_comments WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'COMMENT_NOT_FOUND', message: 'Komentar tidak ditemukan.' } });
      return;
    }
    await interactionPool.query('DELETE FROM work_comments WHERE id = ?', [id]);
    await invalidateWorksCache();
    res.json({ success: true, data: { deletedId: id } });
  });

  router.post('/cache/flush', async (_req: Request, res: Response) => {
    await invalidateWorksCache();
    res.json({ success: true, data: { flushed: true } });
  });

  return router;
}
