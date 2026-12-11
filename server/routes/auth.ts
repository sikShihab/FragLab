import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  isTrustedAppOrigin,
  requireClientAndOrigin,
  resolveSafeRequestOrigin,
} from '../security.js';
import {
  createAccount,
  createSession,
  deleteSession,
  deleteUserEntry,
  findAccountByEmail,
  findAccountByIdentifier,
  findAccountByPhone,
  findUserProfileByUsername,
  getUserProfile,
  listUserEntries,
  normalizePhoneNumber,
  resolveSession,
  UnverifiedAccountConflictError,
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
const USERNAME_REGEX = /^[a-z0-9_.-]{2,32}$/;
const RASTER_AVATAR_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const MAX_AVATAR_DATA_URL_LENGTH = 250_000;

const authAttempts = new Map<string, { count: number; resetAt: number }>();
const oauthStateOrigins = new Map<string, { origin: string; expiresAt: number }>();

function bumpAttemptBucket(key: string, maxAttempts: number): boolean {
  const now = Date.now();
  if (authAttempts.size > 1000) {
    for (const [k, v] of authAttempts.entries()) {
      if (v.resetAt <= now) authAttempts.delete(k);
    }
  }
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function checkAuthRateLimit(
  req: Request,
  res: Response,
  identifier?: string
): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!bumpAttemptBucket(`ip:${ip}`, 25)) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a few minutes.' });
    return false;
  }
  const normId = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
  if (normId && !bumpAttemptBucket(`id:${normId}`, 12)) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a few minutes.' });
    return false;
  }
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

export function isSafeAvatarUrl(raw: string): boolean {
  if (!raw) return false;
  if (isSafeHttpUrl(raw)) return true;
  if (raw.length > MAX_AVATAR_DATA_URL_LENGTH) return false;
  return RASTER_AVATAR_DATA_URL_REGEX.test(raw);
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

interface FirebasePublicWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId?: string;
  messagingSenderId?: string;
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let firebaseConfigCache: { mtimeMs: number; config: FirebasePublicWebConfig | null } | null = null;
let firebaseCertsCache: { certs: Record<string, string>; expiresAt: number } | null = null;

export function getFirebaseWebConfig(): FirebasePublicWebConfig | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      firebaseConfigCache = null;
      return null;
    }
    const stat = fs.statSync(configPath);
    if (firebaseConfigCache && firebaseConfigCache.mtimeMs === stat.mtimeMs) {
      return firebaseConfigCache.config;
    }
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
    const projectId = typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
    const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
    const authDomain = typeof raw.authDomain === 'string' ? raw.authDomain.trim() : '';
    if (!projectId || projectId === 'remixed-project-id' || !apiKey || !authDomain) {
      firebaseConfigCache = { mtimeMs: stat.mtimeMs, config: null };
      return null;
    }
    const parsed: FirebasePublicWebConfig = {
      projectId,
      apiKey,
      authDomain,
      appId: typeof raw.appId === 'string' && raw.appId.trim() ? raw.appId.trim() : undefined,
      messagingSenderId:
        typeof raw.messagingSenderId === 'string' && raw.messagingSenderId.trim()
          ? raw.messagingSenderId.trim()
          : undefined,
    };
    firebaseConfigCache = { mtimeMs: stat.mtimeMs, config: parsed };
    return parsed;
  } catch {
    return null;
  }
}

async function fetchFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && firebaseCertsCache && firebaseCertsCache.expiresAt > now) {
    return firebaseCertsCache.certs;
  }
  const res = await fetch(FIREBASE_CERTS_URL, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = String(res.headers.get('cache-control') || '');
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch
    ? Math.max(60, Math.min(3600, Number.parseInt(maxAgeMatch[1], 10)))
    : 1800;
  firebaseCertsCache = {
    certs,
    expiresAt: now + maxAgeSec * 1000,
  };
  return certs;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  expectedProjectId: string,
  options?: {
    certs?: Record<string, string>;
    nowSec?: number;
  }
): Promise<VerifiedGoogleUser> {
  const parts = idToken.split('.');
  if (parts.length !== 3 || parts.some((p) => !p)) {
    throw new Error('Malformed sign-in token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as Record<string, unknown>;
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new Error('Invalid sign-in token encoding.');
  }

  if (header.alg !== 'RS256') {
    throw new Error('Unsupported sign-in token algorithm.');
  }
  const kid = typeof header.kid === 'string' ? header.kid.trim() : '';
  if (!kid || kid.length > 128) {
    throw new Error('Missing sign-in token key identifier.');
  }

  let certPem: string | undefined;
  if (options?.certs) {
    certPem = options.certs[kid];
  } else {
    let certs = await fetchFirebasePublicCerts(false);
    certPem = certs[kid];
    if (!certPem) {
      certs = await fetchFirebasePublicCerts(true);
      certPem = certs[kid];
    }
  }
  if (!certPem || typeof certPem !== 'string') {
    throw new Error('Signing certificate not found for Google token.');
  }

  let signatureValid = false;
  try {
    const publicKey = crypto.createPublicKey(certPem);
    const signedInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = Buffer.from(sigB64, 'base64url');
    signatureValid = crypto.verify('RSA-SHA256', signedInput, publicKey, signature);
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) {
    throw new Error('Google sign-in token signature could not be verified.');
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Google sign-in token has expired. Please try again.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Google sign-in token issued-at time is invalid.');
  }
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 300) {
    throw new Error('Google sign-in token authentication time is invalid.');
  }
  if (payload.aud !== expectedProjectId) {
    throw new Error('Google sign-in token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) {
    throw new Error('Untrusted Google sign-in token issuer.');
  }

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  if (!sub || sub.length > 128) {
    throw new Error('Invalid Google user subject.');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const emailVerified = payload.email_verified === true;
  if (!EMAIL_REGEX.test(email) || !emailVerified) {
    throw new Error('Google account email must be verified.');
  }

  const firebaseClaim =
    payload.firebase && typeof payload.firebase === 'object'
      ? (payload.firebase as Record<string, unknown>)
      : null;
  const signInProvider =
    typeof firebaseClaim?.sign_in_provider === 'string' ? firebaseClaim.sign_in_provider : '';
  if (signInProvider !== 'google.com') {
    throw new Error('Sign-in token must originate from Google authentication.');
  }

  const identities =
    firebaseClaim?.identities && typeof firebaseClaim.identities === 'object'
      ? (firebaseClaim.identities as Record<string, unknown>)
      : null;
  const googleIds = Array.isArray(identities?.['google.com'])
    ? identities['google.com']
    : [];
  const rawGoogleId =
    typeof googleIds[0] === 'string' && googleIds[0].trim() ? googleIds[0].trim() : null;
  const googleSub = rawGoogleId || `firebase:${sub}`;

  return {
    sub: googleSub,
    email,
    name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : null,
    picture:
      typeof payload.picture === 'string' && isSafeHttpUrl(payload.picture)
        ? payload.picture
        : null,
  };
}

function sendGoogleCallbackHtml(
  res: Response,
  statusCode: number,
  payload: { ok: boolean; error?: string; targetOrigin: string }
): void {
  const nonce = crypto.randomBytes(16).toString('base64');
  const safeTargetOrigin = isTrustedAppOrigin(payload.targetOrigin)
    ? payload.targetOrigin
    : resolveSafeRequestOrigin(res.req);

  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'none'",
      "base-uri 'self'",
      "style-src 'unsafe-inline'",
      `script-src 'nonce-${nonce}'`,
    ].join('; ')
  );

  const safePayload = JSON.stringify(
    payload.ok
      ? { type: 'FRAGRANCELAB_GOOGLE_AUTH_SUCCESS' }
      : { type: 'FRAGRANCELAB_GOOGLE_AUTH_ERROR', error: payload.error || 'Google sign-in failed.' }
  );
  const safeOriginJson = JSON.stringify(safeTargetOrigin);
  const statusHeading = payload.ok ? 'Signed in with Google' : 'Google sign-in interrupted';
  const statusBody = payload.ok
    ? 'Authentication complete. Returning to FragranceLab…'
    : 'You may close this window and try again.';

  const html = `<!DOCTYPE html>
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
    <script nonce="${nonce}">
      (function () {
        var msg = ${safePayload};
        var targetOrigin = ${safeOriginJson};
        try {
          if (window.opener) {
            window.opener.postMessage(msg, targetOrigin);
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

  res.status(statusCode).type('html').send(html);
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
  const firebaseConfig = getFirebaseWebConfig();
  const googleSignInAvailable = Boolean(
    supabaseEnabled || google.oauthEnabled || google.clientId || firebaseConfig
  );

  res.json({
    mode: supabaseEnabled ? 'supabase' : 'local',
    supabaseUrl: supabaseEnabled ? supabaseUrl : null,
    supabaseAnonKey: supabaseEnabled ? supabaseAnonKey : null,
    googleClientId: google.clientId,
    googleOAuthEnabled: google.oauthEnabled,
    firebaseConfig,
    googleSignInAvailable,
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
  if (originParam && !isTrustedAppOrigin(originParam)) {
    res.status(400).json({ error: 'Untrusted redirect origin.' });
    return;
  }

  const baseUrl = resolveSafeRequestOrigin(req, originParam);
  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const state = crypto.randomBytes(24).toString('hex');

  const now = Date.now();
  if (oauthStateOrigins.size > 300) {
    for (const [k, v] of oauthStateOrigins.entries()) {
      if (v.expiresAt <= now) oauthStateOrigins.delete(k);
    }
  }
  oauthStateOrigins.set(state, { origin: baseUrl, expiresAt: now + 10 * 60 * 1000 });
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

  const storedState = returnedState ? oauthStateOrigins.get(returnedState) : undefined;
  if (returnedState) oauthStateOrigins.delete(returnedState);
  const targetOrigin =
    storedState && storedState.expiresAt > Date.now()
      ? storedState.origin
      : resolveSafeRequestOrigin(req);

  clearOAuthStateCookie(req, res);

  if (typeof req.query.error === 'string' && req.query.error) {
    sendGoogleCallbackHtml(res, 400, {
      ok: false,
      error: 'Google sign-in was cancelled.',
      targetOrigin,
    });
    return;
  }

  if (
    !expectedState ||
    !returnedState ||
    expectedState.length !== returnedState.length ||
    !crypto.timingSafeEqual(Buffer.from(expectedState), Buffer.from(returnedState))
  ) {
    sendGoogleCallbackHtml(res, 403, {
      ok: false,
      error: 'Invalid OAuth state parameter.',
      targetOrigin,
    });
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code || !google.clientId || !google.clientSecret) {
    sendGoogleCallbackHtml(res, 400, {
      ok: false,
      error: 'Missing Google authorization code.',
      targetOrigin,
    });
    return;
  }

  try {
    const redirectUri = `${targetOrigin}/api/auth/google/callback`;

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

    sendGoogleCallbackHtml(res, 200, { ok: true, targetOrigin });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google sign-in failed.';
    console.error('[authRouter] Google OAuth callback error:', message);
    sendGoogleCallbackHtml(res, err instanceof UnverifiedAccountConflictError ? 409 : 400, {
      ok: false,
      error: message,
      targetOrigin,
    });
  }
});

authRouter.post('/auth/google', requireClientAndOrigin, async (req, res) => {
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
    if (err instanceof UnverifiedAccountConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Unable to verify Google Sign-In.';
    res.status(401).json({ error: message });
  }
});

authRouter.post('/auth/firebase', requireClientAndOrigin, async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const firebaseCfg = getFirebaseWebConfig();
  if (!firebaseCfg) {
    res.status(503).json({
      error: 'Google Sign-In via Firebase is not configured on the server.',
    });
    return;
  }

  try {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken || idToken.length > 8192) {
      res.status(400).json({ error: 'Valid Google sign-in token is required.' });
      return;
    }

    const verifiedUser = await verifyFirebaseIdToken(idToken, firebaseCfg.projectId);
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
    if (err instanceof UnverifiedAccountConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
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

authRouter.get('/auth/username-available', async (req, res) => {
  try {
    const raw = typeof req.query.username === 'string' ? req.query.username.trim().toLowerCase() : '';
    if (!raw) {
      res.json({ available: true });
      return;
    }
    if (!USERNAME_REGEX.test(raw)) {
      res.json({
        available: false,
        reason: 'Username must be 2–32 characters using letters, numbers, underscores, dots, or hyphens.',
      });
      return;
    }
    const token = getSessionTokenFromRequest(req);
    const session = await resolveSession(token);
    const existing = await findUserProfileByUsername(raw);
    const available = !existing || (Boolean(session) && existing.id === session!.userId);
    res.json({ available });
  } catch {
    res.status(500).json({ error: 'Unable to check username availability.' });
  }
});

authRouter.post('/auth/signup', requireClientAndOrigin, async (req, res) => {
  const preEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const prePhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  if (!checkAuthRateLimit(req, res, preEmail || prePhone)) return;
  try {
    const rawEmail = preEmail;
    const rawPhone = prePhone;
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
        field: 'username',
      });
      return;
    }

    const effectiveEmail =
      rawEmail || `phone_${normalizedPhone!.replace(/\D/g, '')}@phone.fraglab.local`;

    const existingEmail = await findAccountByEmail(effectiveEmail);
    if (existingEmail) {
      res.status(409).json({
        error: 'An account with those credentials already exists.',
      });
      return;
    }

    if (normalizedPhone) {
      const existingPhone = await findAccountByPhone(normalizedPhone);
      if (existingPhone) {
        res.status(409).json({ error: 'An account with those credentials already exists.' });
        return;
      }
    }

    if (rawUsername) {
      const existingUsername = await findUserProfileByUsername(rawUsername);
      if (existingUsername) {
        res.status(409).json({
          error: 'That username is already taken. Choose another handle.',
          field: 'username',
        });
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
    const lower = msg.toLowerCase();
    if (lower.includes('unique') || lower.includes('constraint')) {
      if (lower.includes('username')) {
        res.status(409).json({
          error: 'That username is already taken. Choose another handle.',
          field: 'username',
        });
        return;
      }
      res.status(409).json({ error: 'An account with those credentials already exists.' });
      return;
    }
    res.status(500).json({ error: 'Unable to create account.' });
  }
});

authRouter.post('/auth/login', requireClientAndOrigin, async (req, res) => {
  const identifier =
    typeof req.body?.identifier === 'string' && req.body.identifier.trim()
      ? req.body.identifier.trim()
      : typeof req.body?.phone === 'string' && req.body.phone.trim()
      ? req.body.phone.trim()
      : typeof req.body?.email === 'string'
      ? req.body.email.trim()
      : '';
  if (!checkAuthRateLimit(req, res, identifier)) return;
  try {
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

authRouter.post('/auth/logout', requireClientAndOrigin, async (req, res) => {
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

authRouter.post('/auth/change-password', requireClientAndOrigin, requireAuth, async (req: AuthedRequest, res) => {
  if (!checkAuthRateLimit(req, res, req.authUser?.email)) return;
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
    const freshToken = await createSession(account.id);
    setSessionCookie(req, res, freshToken);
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

authRouter.put('/user/profile', requireClientAndOrigin, requireAuth, async (req: AuthedRequest, res) => {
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
        field: 'username',
      });
      return;
    }

    if (username !== undefined && username !== null) {
      const existingOwner = await findUserProfileByUsername(username);
      if (existingOwner && existingOwner.id !== req.authUser!.userId) {
        res.status(409).json({
          error: 'That username is already taken. Choose another handle.',
          field: 'username',
        });
        return;
      }
    }

    const avatarUrl =
      body.avatarUrl === null
        ? null
        : typeof body.avatarUrl === 'string'
        ? body.avatarUrl.trim() || null
        : undefined;
    if (avatarUrl !== undefined && avatarUrl !== null && !isSafeAvatarUrl(avatarUrl)) {
      res.status(400).json({
        error: 'Profile image must be a valid https:// URL or a PNG, JPEG, WebP, or GIF image under 250 KB.',
        field: 'avatarUrl',
      });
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
    const lower = msg.toLowerCase();
    if (lower.includes('unique') || lower.includes('constraint')) {
      if (lower.includes('username')) {
        res.status(409).json({
          error: 'That username is already taken. Choose another handle.',
          field: 'username',
        });
        return;
      }
      res.status(409).json({ error: 'That phone number is already associated with another account.' });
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

authRouter.put('/user/entries', requireClientAndOrigin, requireAuth, async (req: AuthedRequest, res) => {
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

authRouter.delete('/user/entries', requireClientAndOrigin, requireAuth, async (req: AuthedRequest, res) => {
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
