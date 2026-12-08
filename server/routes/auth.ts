import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  createAccount,
  createSession,
  deleteSession,
  deleteUserEntry,
  findAccountByEmail,
  findAccountByIdentifier,
  findAccountByPhone,
  getUserProfile,
  listUserEntries,
  normalizePhoneNumber,
  resolveSession,
  updateAccountPassword,
  upsertGoogleAccount,
  upsertUserEntry,
  upsertUserProfile,
  verifyPassword,
} from '../user-store.js';

export const authRouter = Router();

const SESSION_COOKIE_NAME = 'fragrancelab_session';
const GOOGLE_STATE_COOKIE_NAME = 'fragrancelab_google_state';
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
  res.append('Set-Cookie', parts.join('; '));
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
  res.append('Set-Cookie', parts.join('; '));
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

function getGoogleOAuthSettings(): {
  clientId: string | null;
  clientSecret: string | null;
  oauthEnabled: boolean;
} {
  const clientId =
    (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim() || null;
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim() || null;
  return {
    clientId,
    clientSecret,
    oauthEnabled: Boolean(clientId && clientSecret),
  };
}

function resolveAppOrigin(req: Request, queryOrigin?: string): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && isSafeHttpUrl(configured)) {
    return configured;
  }
  if (queryOrigin && isSafeHttpUrl(queryOrigin)) {
    try {
      const parsed = new URL(queryOrigin);
      const host = parsed.hostname.toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app')) {
        return parsed.origin;
      }
    } catch {
      // fall back to request headers
    }
  }
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function setOAuthStateCookie(req: Request, res: Response, state: string): void {
  const isSecure = isHttpsRequest(req);
  const parts = [
    `${GOOGLE_STATE_COOKIE_NAME}=${encodeURIComponent(state)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=600',
  ];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearOAuthStateCookie(req: Request, res: Response): void {
  const isSecure = isHttpsRequest(req);
  const parts = [
    `${GOOGLE_STATE_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

interface VerifiedGoogleUser {
  sub: string;
  email: string;
  name: string | null;
  picture: string | null;
}

async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string
): Promise<VerifiedGoogleUser> {
  const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
  const tokenRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!tokenRes.ok) {
    throw new Error('Google rejected the provided sign-in token.');
  }
  const payload = (await tokenRes.json()) as Record<string, unknown>;
  const aud = String(payload.aud || '');
  const iss = String(payload.iss || '');
  const sub = String(payload.sub || '');
  const email = String(payload.email || '').trim().toLowerCase();
  const emailVerified = payload.email_verified === true || payload.email_verified === 'true';

  if (aud !== expectedClientId) {
    throw new Error('Google token audience mismatch.');
  }
  if (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') {
    throw new Error('Untrusted Google token issuer.');
  }
  if (!sub || !EMAIL_REGEX.test(email) || !emailVerified) {
    throw new Error('Google account email must be verified.');
  }

  return {
    sub,
    email,
    name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : null,
    picture:
      typeof payload.picture === 'string' && isSafeHttpUrl(payload.picture)
        ? payload.picture
        : null,
  };
}

function renderGoogleCallbackHtml(payload: { ok: boolean; error?: string }): string {
  const safePayload = JSON.stringify(
    payload.ok
      ? { type: 'FRAGRANCELAB_GOOGLE_AUTH_SUCCESS' }
      : { type: 'FRAGRANCELAB_GOOGLE_AUTH_ERROR', error: payload.error || 'Google sign-in failed.' }
  );
  const statusHeading = payload.ok ? 'Signed in with Google' : 'Google sign-in interrupted';
  const statusBody = payload.ok
    ? 'Authentication complete. Returning to FragranceLab…'
    : 'You may close this window and try again.';

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${statusHeading} — FragranceLab</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #F7F4EF; color: #1C1A17; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 24px; }
      .card { max-width: 380px; border: 1px solid rgba(28,26,23,0.12); background: #FAF8F5; padding: 24px; border-radius: 12px; text-align: center; }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 13px; color: #635D54; margin: 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${statusHeading}</h1>
      <p>${statusBody}</p>
    </div>
    <script>
      (function () {
        var msg = ${safePayload};
        try {
          if (window.opener) {
            window.opener.postMessage(msg, '*');
            window.close();
          } else if (msg.type === 'FRAGRANCELAB_GOOGLE_AUTH_SUCCESS') {
            window.location.href = '/';
          }
        } catch (e) {
          // fallback: user can close window manually
        }
      })();
    </script>
  </body>
</html>`;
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
  const google = getGoogleOAuthSettings();
  res.json({
    mode: supabaseEnabled ? 'supabase' : 'local',
    supabaseUrl: supabaseEnabled ? supabaseUrl : null,
    supabaseAnonKey: supabaseEnabled ? supabaseAnonKey : null,
    googleClientId: google.clientId,
    googleOAuthEnabled: google.oauthEnabled,
  });
});

authRouter.get('/auth/google/url', (req, res) => {
  const google = getGoogleOAuthSettings();
  if (!google.clientId || !google.clientSecret) {
    res.status(503).json({
      error:
        'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
    });
    return;
  }

  const originParam = typeof req.query.origin === 'string' ? req.query.origin : undefined;
  const baseUrl = resolveAppOrigin(req, originParam);
  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const state = crypto.randomBytes(24).toString('hex');
  setOAuthStateCookie(req, res, state);

  const params = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  res.json({
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    redirectUri,
  });
});

authRouter.get(['/auth/google/callback', '/auth/google/callback/'], async (req, res) => {
  const google = getGoogleOAuthSettings();
  const cookies = parseCookies(req.headers.cookie);
  const expectedState = cookies[GOOGLE_STATE_COOKIE_NAME] || '';
  const returnedState = typeof req.query.state === 'string' ? req.query.state : '';

  clearOAuthStateCookie(req, res);

  if (typeof req.query.error === 'string' && req.query.error) {
    res.status(400).send(renderGoogleCallbackHtml({ ok: false, error: 'Google sign-in was cancelled.' }));
    return;
  }

  if (
    !expectedState ||
    !returnedState ||
    expectedState.length !== returnedState.length ||
    !crypto.timingSafeEqual(Buffer.from(expectedState), Buffer.from(returnedState))
  ) {
    res.status(403).send(renderGoogleCallbackHtml({ ok: false, error: 'Invalid OAuth state parameter.' }));
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code || !google.clientId || !google.clientSecret) {
    res.status(400).send(renderGoogleCallbackHtml({ ok: false, error: 'Missing Google authorization code.' }));
    return;
  }

  try {
    const baseUrl = resolveAppOrigin(req);
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: google.clientId,
        client_secret: google.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
      signal: AbortSignal.timeout(10_000),
    });

    if (!tokenRes.ok) {
      throw new Error('Failed to exchange Google authorization code.');
    }

    const tokenJson = (await tokenRes.json()) as {
      id_token?: string;
      access_token?: string;
    };

    let verifiedUser: VerifiedGoogleUser | null = null;
    if (tokenJson.id_token) {
      verifiedUser = await verifyGoogleIdToken(tokenJson.id_token, google.clientId);
    } else if (tokenJson.access_token) {
      const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        signal: AbortSignal.timeout(8_000),
      });
      if (!infoRes.ok) throw new Error('Unable to read Google profile.');
      const info = (await infoRes.json()) as Record<string, unknown>;
      const email = String(info.email || '').trim().toLowerCase();
      const sub = String(info.sub || '');
      const verified = info.email_verified === true || info.email_verified === 'true';
      if (!sub || !EMAIL_REGEX.test(email) || !verified) {
        throw new Error('Google account email is not verified.');
      }
      verifiedUser = {
        sub,
        email,
        name: typeof info.name === 'string' ? info.name.trim() : null,
        picture: typeof info.picture === 'string' && isSafeHttpUrl(info.picture) ? info.picture : null,
      };
    }

    if (!verifiedUser) {
      throw new Error('Google did not return an identity payload.');
    }

    const account = await upsertGoogleAccount({
      email: verifiedUser.email,
      googleSub: verifiedUser.sub,
      displayName: verifiedUser.name,
      avatarUrl: verifiedUser.picture,
    });
    const sessionToken = await createSession(account.userId);
    setSessionCookie(req, res, sessionToken);

    res.send(renderGoogleCallbackHtml({ ok: true }));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google sign-in failed.';
    console.error('[authRouter] Google OAuth callback error:', message);
    res.status(400).send(renderGoogleCallbackHtml({ ok: false, error: message }));
  }
});

authRouter.post('/auth/google', requireClientHeader, async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const google = getGoogleOAuthSettings();
  if (!google.clientId) {
    res.status(503).json({
      error: 'Google Sign-In is not configured on the server. Set GOOGLE_CLIENT_ID.',
    });
    return;
  }

  try {
    const credential = typeof req.body?.credential === 'string' ? req.body.credential.trim() : '';
    if (!credential || credential.length > 4096) {
      res.status(400).json({ error: 'Valid Google ID credential is required.' });
      return;
    }

    const verifiedUser = await verifyGoogleIdToken(credential, google.clientId);
    const account = await upsertGoogleAccount({
      email: verifiedUser.email,
      googleSub: verifiedUser.sub,
      displayName: verifiedUser.name,
      avatarUrl: verifiedUser.picture,
    });
    const sessionToken = await createSession(account.userId);
    setSessionCookie(req, res, sessionToken);
    const profile = await getUserProfile(account.userId);

    res.json({
      user: { id: account.userId, email: account.email },
      profile,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to verify Google Sign-In.';
    res.status(401).json({ error: message });
  }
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
      user: { id: session.userId, email: session.email, phone: session.phone },
      profile,
    });
  } catch {
    res.status(500).json({ error: 'Unable to check session.' });
  }
});

authRouter.post('/auth/signup', requireClientHeader, async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 60) : '';
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';

    const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : null;
    if (rawPhone && !normalizedPhone) {
      res.status(400).json({ error: 'Enter a valid phone number (7–15 digits, optional +).' });
      return;
    }

    if (!rawEmail && !normalizedPhone) {
      res.status(400).json({ error: 'Please provide an email address or phone number.' });
      return;
    }

    if (rawEmail && !EMAIL_REGEX.test(rawEmail)) {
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

    const effectiveEmail =
      rawEmail || `phone_${normalizedPhone!.replace(/\D/g, '')}@phone.fraglab.local`;

    const existingEmail = await findAccountByEmail(effectiveEmail);
    if (existingEmail) {
      res.status(409).json({
        error: rawEmail
          ? 'An account with this email already exists.'
          : 'An account with this phone number already exists.',
      });
      return;
    }

    if (normalizedPhone) {
      const existingPhone = await findAccountByPhone(normalizedPhone);
      if (existingPhone) {
        res.status(409).json({ error: 'An account with this phone number already exists.' });
        return;
      }
    }

    const created = await createAccount({
      email: effectiveEmail,
      phone: normalizedPhone,
      password,
      displayName: displayName || null,
      username: rawUsername || null,
    });
    const token = await createSession(created.userId);
    setSessionCookie(req, res, token);
    const profile = await getUserProfile(created.userId);

    res.status(201).json({
      user: { id: created.userId, email: created.email, phone: created.phone },
      profile,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('unique') || msg.toLowerCase().includes('constraint')) {
      res.status(409).json({ error: 'That email, phone number, or username is already registered.' });
      return;
    }
    res.status(500).json({ error: 'Unable to create account.' });
  }
});

authRouter.post('/auth/login', requireClientHeader, async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  try {
    const identifier =
      typeof req.body?.identifier === 'string' && req.body.identifier.trim()
        ? req.body.identifier.trim()
        : typeof req.body?.phone === 'string' && req.body.phone.trim()
        ? req.body.phone.trim()
        : typeof req.body?.email === 'string'
        ? req.body.email.trim()
        : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!identifier || !password) {
      res.status(400).json({ error: 'Email or phone number and password are required.' });
      return;
    }

    const isEmail = identifier.includes('@');
    if (isEmail && !EMAIL_REGEX.test(identifier)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!isEmail && !normalizePhoneNumber(identifier)) {
      res.status(400).json({ error: 'Please provide a valid email or phone number.' });
      return;
    }

    const account = await findAccountByIdentifier(identifier);
    if (!account || !verifyPassword(password, account.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = await createSession(account.id);
    setSessionCookie(req, res, token);
    const profile = await getUserProfile(account.id);

    res.json({
      user: { id: account.id, email: account.email, phone: account.phone },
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

    const phone =
      body.phone === null
        ? null
        : typeof body.phone === 'string'
        ? body.phone.trim() === ''
          ? null
          : normalizePhoneNumber(body.phone)
        : undefined;
    if (typeof body.phone === 'string' && body.phone.trim() !== '' && !phone) {
      res.status(400).json({ error: 'Phone number must have 7–15 digits.' });
      return;
    }

    const favoriteFamilies = Array.isArray(body.favoriteFamilies)
      ? body.favoriteFamilies.map((f: unknown) => String(f).trim().slice(0, 32)).filter(Boolean).slice(0, 8)
      : undefined;

    const updated = await upsertUserProfile(req.authUser!.userId, {
      phone,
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
      res.status(409).json({ error: 'That phone number or username is already in use.' });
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
