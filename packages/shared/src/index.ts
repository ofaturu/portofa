export const WORK_CATEGORIES = [
  'game-indie',
  'ui-ux-design',
  'illustration-3d',
  'photography',
  'web-software-iot',
] as const;

export type WorkCategory = (typeof WORK_CATEGORIES)[number];

export interface CategoryMeta {
  slug: WorkCategory;
  label: string;
  shortLabel: string;
  accent: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  { slug: 'game-indie', label: 'Indie Game', shortLabel: 'Games', accent: '#FE6601' },
  { slug: 'ui-ux-design', label: 'UI/UX & Graphic Design', shortLabel: 'UI/UX', accent: '#2E8B75' },
  { slug: 'illustration-3d', label: 'Illustration / 3D / Pixel Art', shortLabel: '3D / Art', accent: '#38BDF8' },
  { slug: 'photography', label: 'Photography', shortLabel: 'Photo', accent: '#F59E0B' },
  { slug: 'web-software-iot', label: 'Web / Software / IoT', shortLabel: 'Web / IoT', accent: '#10b981ea' },
];

export type UserRole = 'creator' | 'player' | 'admin';

export interface SocialLinks {
  instagram?: string;
  x?: string;
  facebook?: string;
  youtube?: string;
  linkedin?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  bio?: string;
  portfolioUrl?: string;
  avatarUrl?: string;
  socialLinks?: SocialLinks;
  createdAt?: string;
}

export interface AuthRegisterPayload {
  name: string;
  email: string;
  password: string;
  role?: 'creator' | 'player';
  acceptedTerms?: boolean;
}

export interface AuthLoginPayload {
  email: string;
  password: string;
}

export interface MediaUploadResult {
  filename: string;
  thumbFilename: string;
  coverUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export interface DevlogItem {
  id: string;
  title: string;
  content: string;
  versionTag?: string;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface WorkItem {
  id: string;
  slug: string;
  title: string;
  category: WorkCategory;
  summary: string;
  description: string;
  authorId?: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatarUrl?: string;
  coverImageUrl?: string;
  coverAccent: string;
  coverPattern: string;
  externalUrl?: string;
  repoUrl?: string;
  tags: string[];
  metadata: Record<string, string | number | boolean | string[]>;
  upvotes: number;
  rating: number;
  ratingCount?: number;
  userRating?: number;
  views: number;
  trendingScore: number;
  hasUpvoted?: boolean;
  hasBookmarked?: boolean;
  devlogs: DevlogItem[];
  comments: CommentItem[];
  status?: 'draft' | 'published' | 'archived';
  createdAt: string;
}

export interface CreateWorkPayload {
  title: string;
  category: WorkCategory;
  summary: string;
  description?: string;
  authorName?: string;
  coverImageUrl?: string;
  externalUrl?: string;
  repoUrl?: string;
  tags?: string[];
  metadata?: Record<string, string | number | boolean | string[]>;
  acceptedTerms?: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: {
    total: number;
    cache?: 'HIT' | 'MISS';
    source?: string;
  };
  error?: {
    code: string;
    message: string;
  };
}

export function parseJson<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

export function calcTrendingScore(upvotes: number, rating: number, commentCount: number, createdAt: Date): number {
  const ageHours = Math.max(1, (Date.now() - createdAt.getTime()) / 3_600_000);
  const raw = upvotes * 1.0 + rating * 2.5 + commentCount * 1.5;
  return Number(((raw / Math.pow(ageHours + 2, 0.35)) * 2.2).toFixed(1));
}

export async function scanAndDel(
  redis: { scan: (cursor: string, ...args: any[]) => Promise<[string, string[]]>; del: (...keys: string[]) => Promise<number> },
  pattern: string,
): Promise<void> {
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = next;
    if (keys.length > 0) await redis.del(...keys);
  } while (cursor !== '0');
}
