import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  createAccount,
  createSession,
  deleteSession,
  deleteUserEntry,
  findAccountByEmail,
  getUserProfile,
  listUserEntries,
  resolveSession,
  updateAccountPassword,
  upsertUserEntry,
  upsertUserProfile,
  verifyPassword,
} from '../user-store.js';

export const authRouter = Router();

const SESSION_COOKIE_NAME = 'fragrancelab_session';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{2,32}$/;

const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(req: Request, res: Response): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  if (authAttempts.size > 500) {
    for (const [k, v] of authAttempts.entries()) {
      if (v.resetAt <= now) authAttempts.delete(k);
    }
  }
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 25) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a few minutes.' });
    return false;
  }
  entry.count += 1;
  return true;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function getSessionTokenFromRequest(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return process.env.NODE_ENV === 'production' || proto === 'https' || req.secure;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isSecure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${30 * 24 * 60 * 60}`,
  ];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isSecure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSafeHttpUrl(raw: string): boolean {
  if (raw.length > 500) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function requireClientHeader(req: Request, res: Response, next: NextFunction): void {
  if (req.headers['x-fragrancelab-client'] !== '1') {
    res.status(403).json({ error: 'Missing required client header.' });
    return;
  }
  next();
}

interface AuthedRequest extends Request {
  authUser?: { userId: string; email: string };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = getSessionTokenFromRequest(req);
  const session = await resolveSession(token);
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.authUser = session;
  next();
}

authRouter.get('/auth/config', (_req, res) => {
  const supabaseUrl =
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    '';
  const supabaseAnonKey =
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  const supabaseEnabled = Boolean(supabaseUrl && supabaseAnonKey);
  res.json({
    mode: supabaseEnabled ? 'supabase' : 'local',
    supabaseUrl: supabaseEnabled ? supabaseUrl : null,
    supabaseAnonKey: supabaseEnabled ? supabaseAnonKey : null,
  });
});

authRouter.get('/auth/session', async (req, res) => {
  try {
    const token = getSessionTokenFromRequest(req);
    const session = await resolveSession(token);
    if (!session) {
      res.json({ user: null, profile: null });
      return;
    }
    const profile = await getUserProfile(session.userId);
    res.json({
      user: { id: session.userId, email: session.email },
      profile,
    });
  } catch {
    res.status(500).json({ error: 'Unable to check session.' });
  }
});

authRouter.post('/auth/signup', requireClientHeader, async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 60) : '';
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';

    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (rawUsername && !USERNAME_REGEX.test(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 2–32 characters using letters, numbers, underscores, dots, or hyphens.',
      });
      return;
    }

    const existing = await findAccountByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const created = await createAccount({
      email,
      password,
      displayName: displayName || null,
      username: rawUsername || null,
    });
    const token = await createSession(created.userId);
    setSessionCookie(req, res, token);
    const profile = await getUserProfile(created.userId);

    res.status(201).json({
      user: { id: created.userId, email: created.email },
      profile,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('unique') || msg.toLowerCase().includes('constraint')) {
      res.status(409).json({ error: 'That email or username is already registered.' });
      return;
    }
    res.status(500).json({ error: 'Unable to create account.' });
  }
});

authRouter.post('/auth/login', requireClientHeader, async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!EMAIL_REGEX.test(email) || !password) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const account = await findAccountByEmail(email);
    if (!account || !verifyPassword(password, account.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = await createSession(account.id);
    setSessionCookie(req, res, token);
    const profile = await getUserProfile(account.id);

    res.json({
      user: { id: account.id, email: account.email },
      profile,
    });
  } catch {
    res.status(500).json({ error: 'Unable to sign in.' });
  }
});

authRouter.post('/auth/logout', requireClientHeader, async (req, res) => {
  try {
    const token = getSessionTokenFromRequest(req);
    await deleteSession(token);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  }
});

authRouter.post('/auth/change-password', requireClientHeader, requireAuth, async (req: AuthedRequest, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  try {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'Provide your current password and a new 8+ character password.' });
      return;
    }
    const account = await findAccountByEmail(req.authUser!.email);
    if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    await updateAccountPassword(account.id, newPassword);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

authRouter.get('/user/profile', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const profile = await getUserProfile(req.authUser!.userId);
    res.json({ profile });
  } catch {
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

authRouter.put('/user/profile', requireClientHeader, requireAuth, async (req: AuthedRequest, res) => {
  try {
    const body = req.body || {};
    const username =
      body.username === null
        ? null
        : typeof body.username === 'string'
        ? body.username.trim().toLowerCase() || null
        : undefined;
    if (username !== undefined && username !== null && !USERNAME_REGEX.test(username)) {
      res.status(400).json({
        error: 'Username must be 2–32 characters using letters, numbers, underscores, dots, or hyphens.',
      });
      return;
    }

    const avatarUrl =
      body.avatarUrl === null
        ? null
        : typeof body.avatarUrl === 'string'
        ? body.avatarUrl.trim() || null
        : undefined;
    if (avatarUrl !== undefined && avatarUrl !== null && !isSafeHttpUrl(avatarUrl)) {
      res.status(400).json({ error: 'Avatar URL must start with https:// or http://.' });
      return;
    }

    const favoriteFamilies = Array.isArray(body.favoriteFamilies)
      ? body.favoriteFamilies.map((f: unknown) => String(f).trim().slice(0, 32)).filter(Boolean).slice(0, 8)
      : undefined;

    const updated = await upsertUserProfile(req.authUser!.userId, {
      username,
      displayName:
        body.displayName === null
          ? null
          : typeof body.displayName === 'string'
          ? body.displayName.trim().slice(0, 60) || null
          : undefined,
      bio:
        body.bio === null
          ? null
          : typeof body.bio === 'string'
          ? body.bio.trim().slice(0, 320) || null
          : undefined,
      preferredClimate:
        body.preferredClimate === null
          ? null
          : typeof body.preferredClimate === 'string'
          ? body.preferredClimate.trim().slice(0, 48) || null
          : undefined,
      favoriteFamilies,
      avatarUrl,
    });

    res.json({ profile: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('unique') || msg.toLowerCase().includes('constraint')) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

authRouter.get('/user/entries', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const entries = await listUserEntries(req.authUser!.userId);
    res.json({ entries });
  } catch {
    res.status(500).json({ error: 'Failed to load collection entries.' });
  }
});

authRouter.put('/user/entries', requireClientHeader, requireAuth, async (req: AuthedRequest, res) => {
  try {
    const rawItems = Array.isArray(req.body?.entries)
      ? req.body.entries
      : req.body?.fragranceId
      ? [req.body]
      : [];

    if (rawItems.length === 0 || rawItems.length > 200) {
      res.status(400).json({ error: 'Provide between 1 and 200 entries.' });
      return;
    }

    const allowedCategories = new Set(['owned', 'decant', 'wishlist']);
    const allowedFormats = new Set(['Full Bottle', 'Decant', 'Sample']);

    for (const raw of rawItems) {
      const fragranceId = typeof raw.fragranceId === 'string' ? raw.fragranceId.trim() : '';
      const category = typeof raw.category === 'string' ? raw.category : '';
      if (!fragranceId || !allowedCategories.has(category)) {
        res.status(400).json({ error: 'Each entry requires a valid fragranceId and category.' });
        return;
      }

      const format = allowedFormats.has(raw.format)
        ? (raw.format as 'Full Bottle' | 'Decant' | 'Sample')
        : category === 'decant'
        ? 'Decant'
        : 'Full Bottle';

      const personalRating =
        typeof raw.personalRating === 'number' &&
        Number.isFinite(raw.personalRating) &&
        raw.personalRating >= 1 &&
        raw.personalRating <= 5
          ? Math.round(raw.personalRating * 10) / 10
          : null;

      const wearCount =
        typeof raw.wearCount === 'number' && Number.isFinite(raw.wearCount) && raw.wearCount >= 0
          ? Math.min(10000, Math.round(raw.wearCount))
          : 0;

      const wearLog = Array.isArray(raw.wearLog)
        ? raw.wearLog.map(String).slice(0, 30)
        : [];

      await upsertUserEntry(req.authUser!.userId, {
        fragranceId,
        category: category as 'owned' | 'decant' | 'wishlist',
        format,
        shelfName:
          typeof raw.shelfName === 'string' && raw.shelfName.trim()
            ? raw.shelfName.trim().slice(0, 60)
            : 'Signature Tier',
        batchCode:
          typeof raw.batchCode === 'string' && raw.batchCode.trim()
            ? raw.batchCode.trim().slice(0, 48)
            : null,
        wearNotes:
          typeof raw.wearNotes === 'string' && raw.wearNotes.trim()
            ? raw.wearNotes.trim().slice(0, 400)
            : null,
        personalRating,
        wearCount,
        wearLog,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
      });
    }

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to save fragrance entry.' });
  }
});

authRouter.delete('/user/entries', requireClientHeader, requireAuth, async (req: AuthedRequest, res) => {
  try {
    const fragranceId =
      typeof req.body?.fragranceId === 'string' ? req.body.fragranceId.trim() : '';
    const category = typeof req.body?.category === 'string' ? req.body.category : undefined;
    if (!fragranceId) {
      res.status(400).json({ error: 'fragranceId is required.' });
      return;
    }
    const validCat =
      category === 'owned' || category === 'decant' || category === 'wishlist'
        ? category
        : undefined;
    await deleteUserEntry(req.authUser!.userId, fragranceId, validCat);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to remove entry.' });
  }
});
