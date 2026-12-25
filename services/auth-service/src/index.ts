import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import mysql from 'mysql2/promise';
import { Redis } from 'ioredis';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import type { AuthLoginPayload, AuthRegisterPayload, AuthUser, UserRole } from '@portofa/shared';

const app = express();
const PORT = Number(process.env.PORT || 4001);

const IS_PROD = process.env.NODE_ENV === 'production';
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || (IS_PROD ? '' : 'portofa_dev_access_secret');
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || (IS_PROD ? '' : 'portofa_dev_refresh_secret');
if (!ACCESS_SECRET || !REFRESH_SECRET) {
  throw new Error('[auth-service] JWT_ACCESS_SECRET dan JWT_REFRESH_SECRET wajib diisi di production.');
}
const ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES || '15m';
const REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES || '7d';
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
const COOKIE_SAME_SITE = (process.env.COOKIE_SAME_SITE as 'lax' | 'strict' | 'none') || 'lax';

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.DB_AUTH_USER || 'portofa_auth_u',
  password: process.env.DB_AUTH_PASSWORD || 'PortofaAuthDev2026!',
  database: 'portofa_auth',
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
  console.error('[auth-service][redis]', err.message);
});

app.use(express.json({ limit: '512kb' }));
app.use(cookieParser());

interface TokenClaims {
  sub: string;
  name: string;
  email: string;
  role: UserRole;
  jti: string;
  type: 'access' | 'refresh';
}

function issueTokens(user: AuthUser): { accessToken: string; refreshToken: string } {
  const accessToken = jwt.sign(
    { sub: user.id, name: user.name, email: user.email, role: user.role, jti: randomUUID(), type: 'access' },
    ACCESS_SECRET,
    { expiresIn: ACCESS_EXPIRES as jwt.SignOptions['expiresIn'] },
  );
  const refreshToken = jwt.sign(
    { sub: user.id, name: user.name, email: user.email, role: user.role, jti: randomUUID(), type: 'refresh' },
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES as jwt.SignOptions['expiresIn'] },
  );
  return { accessToken, refreshToken };
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const baseOpts = {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    path: '/',
  };
  res.cookie('portofa_access', accessToken, { ...baseOpts, maxAge: 15 * 60 * 1000 });
  res.cookie('portofa_refresh', refreshToken, { ...baseOpts, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

let profileColsReady = false;
async function ensureProfileColumns() {
  if (profileColsReady) return;
  try {
    await pool.query('ALTER TABLE users ADD COLUMN bio VARCHAR(320) NULL');
  } catch {}
  try {
    await pool.query('ALTER TABLE users ADD COLUMN portfolio_url VARCHAR(300) NULL');
  } catch {}
  try {
    await pool.query('ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500) NULL');
  } catch {}
  profileColsReady = true;
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    await redis.ping();
    res.json({ success: true, data: { service: 'auth-service', status: 'ok' } });
  } catch (err: any) {
    res.status(503).json({ success: false, error: { code: 'UNHEALTHY', message: err.message } });
  }
});

app.post('/register', async (req: Request, res: Response) => {
  const body = req.body as Partial<AuthRegisterPayload>;
  const name = body.name?.trim() || '';
  const email = body.email?.trim().toLowerCase() || '';
  const password = body.password || '';
  const role: UserRole = body.role === 'player' ? 'player' : 'creator';

  if (name.length < 2) {
    res.status(400).json({ success: false, error: { code: 'INVALID_NAME', message: 'Nama minimal 2 karakter.' } });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ success: false, error: { code: 'INVALID_EMAIL', message: 'Format email tidak valid.' } });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ success: false, error: { code: 'INVALID_PASSWORD', message: 'Password minimal 6 karakter.' } });
    return;
  }

  const [existing] = await pool.query<mysql.RowDataPacket[]>('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing.length > 0) {
    res.status(409).json({ success: false, error: { code: 'EMAIL_EXISTS', message: 'Email sudah terdaftar.' } });
    return;
  }

  const id = randomUUID();
  const passwordHash = await bcrypt.hash(password, 10);
  await pool.query(
    'INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [id, name, email, passwordHash, role],
  );

  const user: AuthUser = { id, name, email, role };
  const { accessToken, refreshToken } = issueTokens(user);
  setAuthCookies(res, accessToken, refreshToken);

  res.status(201).json({ success: true, data: { user } });
});

app.post('/login', async (req: Request, res: Response) => {
  const body = req.body as Partial<AuthLoginPayload>;
  const email = body.email?.trim().toLowerCase() || '';
  const password = body.password || '';

  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ? LIMIT 1',
    [email],
  );
  if (rows.length === 0) {
    res.status(401).json({ success: false, error: { code: 'EMAIL_NOT_FOUND', message: 'Email belum terdaftar.' } });
    return;
  }

  const row = rows[0]!;
  const valid = await bcrypt.compare(password, String(row.password_hash));
  if (!valid) {
    res.status(401).json({ success: false, error: { code: 'WRONG_PASSWORD', message: 'Password yang dimasukkan salah.' } });
    return;
  }

  const user: AuthUser = {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as UserRole,
    createdAt: new Date(row.created_at).toISOString(),
  };
  const { accessToken, refreshToken } = issueTokens(user);
  setAuthCookies(res, accessToken, refreshToken);

  res.json({ success: true, data: { user } });
});

app.post('/refresh', async (req: Request, res: Response) => {
  const token = req.cookies?.portofa_refresh as string | undefined;
  if (!token) {
    res.status(401).json({ success: false, error: { code: 'NO_REFRESH_TOKEN', message: 'Sesi login tidak ditemukan.' } });
    return;
  }

  try {
    const claims = jwt.verify(token, REFRESH_SECRET) as TokenClaims;
    const isBlocked = await redis.get(`portofa:bl:${claims.jti}`);
    if (isBlocked) {
      res.status(401).json({ success: false, error: { code: 'TOKEN_REVOKED', message: 'Sesi telah berakhir.' } });
      return;
    }

    const user: AuthUser = { id: claims.sub, name: claims.name, email: claims.email, role: claims.role };
    const { accessToken, refreshToken } = issueTokens(user);
    await redis.set(`portofa:bl:${claims.jti}`, '1', 'EX', 7 * 24 * 3600);
    setAuthCookies(res, accessToken, refreshToken);

    res.json({ success: true, data: { user } });
  } catch {
    res.status(401).json({ success: false, error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token tidak valid.' } });
  }
});

app.post('/logout', async (req: Request, res: Response) => {
  const access = req.cookies?.portofa_access as string | undefined;
  const refresh = req.cookies?.portofa_refresh as string | undefined;

  for (const [tok, secret, ttl] of [
    [access, ACCESS_SECRET, 900],
    [refresh, REFRESH_SECRET, 7 * 24 * 3600],
  ] as const) {
    if (!tok) continue;
    try {
      const decoded = jwt.verify(tok, secret) as TokenClaims;
      if (decoded.jti) {
        await redis.set(`portofa:bl:${decoded.jti}`, '1', 'EX', ttl);
      }
    } catch {
      // Token expired or invalid; still clear cookie
    }
  }

  res.clearCookie('portofa_access', { path: '/' });
  res.clearCookie('portofa_refresh', { path: '/' });
  res.json({ success: true, data: { loggedOut: true } });
});

app.get('/me', async (req: Request, res: Response) => {
  const token =
    (req.cookies?.portofa_access as string | undefined) ||
    req.headers.authorization?.replace(/^Bearer\s+/i, '');

  if (!token) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Belum login.' } });
    return;
  }

  try {
    const claims = jwt.verify(token, ACCESS_SECRET) as TokenClaims;
    const blocked = await redis.get(`portofa:bl:${claims.jti}`);
    if (blocked) {
      res.status(401).json({ success: false, error: { code: 'TOKEN_REVOKED', message: 'Sesi sudah keluar.' } });
      return;
    }

    await ensureProfileColumns();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, name, email, role, bio, portfolio_url, avatar_url, created_at FROM users WHERE id = ? LIMIT 1',
      [claims.sub],
    );
    if (rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'Akun tidak ditemukan.' } });
      return;
    }

    const row = rows[0]!;
    res.json({
      success: true,
      data: {
        id: String(row.id),
        name: String(row.name),
        email: String(row.email),
        role: String(row.role) as UserRole,
        bio: row.bio ? String(row.bio) : undefined,
        portfolioUrl: row.portfolio_url ? String(row.portfolio_url) : undefined,
        avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
        createdAt: new Date(row.created_at).toISOString(),
      },
    });
  } catch {
    res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Token tidak valid.' } });
  }
});

app.patch('/me', async (req: Request, res: Response) => {
  const token =
    (req.cookies?.portofa_access as string | undefined) ||
    req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Belum login.' } });
    return;
  }
  try {
    const claims = jwt.verify(token, ACCESS_SECRET) as TokenClaims;
    await ensureProfileColumns();
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 320) : '';
    const rawUrl = typeof req.body?.portfolioUrl === 'string' ? req.body.portfolioUrl.trim() : '';
    const hasAvatarField = Object.prototype.hasOwnProperty.call(req.body || {}, 'avatarUrl');
    const rawAvatar = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.trim() : '';
    if (name.length < 2) {
      res.status(400).json({ success: false, error: { code: 'INVALID_NAME', message: 'Nama minimal 2 karakter.' } });
      return;
    }
    let portfolioUrl: string | null = null;
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          portfolioUrl = parsed.toString();
        }
      } catch {
        res.status(400).json({ success: false, error: { code: 'INVALID_URL', message: 'URL portofolio harus http/https.' } });
        return;
      }
    }

    let nextAvatarUrl: string | null | undefined;
    if (hasAvatarField) {
      if (!rawAvatar) {
        nextAvatarUrl = null;
      } else if (/^\/uploads\/[a-zA-Z0-9_-]+(_thumb)?\.webp$/.test(rawAvatar)) {
        nextAvatarUrl = rawAvatar;
      } else {
        res.status(400).json({ success: false, error: { code: 'INVALID_AVATAR', message: 'Path foto profil tidak valid.' } });
        return;
      }
    }

    if (hasAvatarField) {
      await pool.query('UPDATE users SET name = ?, bio = ?, portfolio_url = ?, avatar_url = ? WHERE id = ?', [
        name,
        bio || null,
        portfolioUrl,
        nextAvatarUrl ?? null,
        claims.sub,
      ]);
    } else {
      await pool.query('UPDATE users SET name = ?, bio = ?, portfolio_url = ? WHERE id = ?', [
        name,
        bio || null,
        portfolioUrl,
        claims.sub,
      ]);
    }
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, name, email, role, bio, portfolio_url, avatar_url, created_at FROM users WHERE id = ? LIMIT 1',
      [claims.sub],
    );
    const row = rows[0]!;
    res.json({
      success: true,
      data: {
        id: String(row.id),
        name: String(row.name),
        email: String(row.email),
        role: String(row.role) as UserRole,
        bio: row.bio ? String(row.bio) : undefined,
        portfolioUrl: row.portfolio_url ? String(row.portfolio_url) : undefined,
        avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
        createdAt: new Date(row.created_at).toISOString(),
      },
    });
  } catch {
    res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Token tidak valid.' } });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[auth-service] Berjalan di port ${PORT}`);
});
