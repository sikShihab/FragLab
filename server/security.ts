import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const DEFAULT_CANONICAL_ORIGIN =
  (process.env.APP_URL || '').trim().replace(/\/+$/, '') ||
  'https://ais-pre-oslrckjuxkv23ywpijvkex-1003386815984.asia-east1.run.app';

const DEFAULT_APP_CLUSTER_RE = /^ais-(dev|pre)-oslrckjuxkv23ywpijvkex-1003386815984\.asia-east1\.run\.app$/i;

function parseConfiguredOrigins(): Set<string> {
  const origins = new Set<string>();
  const addCandidate = (raw: string) => {
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password) {
        origins.add(parsed.origin.toLowerCase());
      }
    } catch {
      // ignore invalid configured origin
    }
  };

  if (process.env.APP_URL) addCandidate(process.env.APP_URL);
  if (process.env.ALLOWED_ORIGINS) {
    for (const part of process.env.ALLOWED_ORIGINS.split(',')) {
      addCandidate(part);
    }
  }
  return origins;
}

export function isTrustedAppOrigin(rawOrigin: string | null | undefined): boolean {
  if (!rawOrigin || typeof rawOrigin !== 'string' || rawOrigin.length > 500) return false;
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
      return true;
    }
    const normalizedOrigin = parsed.origin.toLowerCase();
    const configured = parseConfiguredOrigins();
    if (configured.has(normalizedOrigin)) {
      return true;
    }
    if (parsed.protocol === 'https:' && DEFAULT_APP_CLUSTER_RE.test(host)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function resolveSafeRequestOrigin(req: Request, queryOrigin?: string): string {
  if (queryOrigin && isTrustedAppOrigin(queryOrigin)) {
    return new URL(queryOrigin.trim()).origin;
  }

  const forwardedHost = String(req.get('x-forwarded-host') || '')
    .split(',')[0]
    .trim();
  const hostHeader = forwardedHost || String(req.get('host') || '').trim();
  if (hostHeader && !/[\s@\\/]/.test(hostHeader)) {
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(hostHeader);
    const proto = isLocalHost
      ? String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
          .split(',')[0]
          .trim()
          .toLowerCase() === 'https'
        ? 'https'
        : 'http'
      : 'https';
    const candidate = `${proto}://${hostHeader}`;
    if (isTrustedAppOrigin(candidate)) {
      return candidate;
    }
  }

  return DEFAULT_CANONICAL_ORIGIN;
}

export function verifyCsrfOrigin(req: Request): boolean {
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader) {
    if (originHeader === 'null') return false;
    if (isTrustedAppOrigin(originHeader)) return true;
    // Allow exact same-host match when running locally on non-standard dev hostnames
    const hostHeader = String(req.get('host') || '').trim().toLowerCase();
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      return Boolean(hostHeader && originHost === hostHeader && !hostHeader.includes('@'));
    } catch {
      return false;
    }
  }

  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';
  if (refererHeader) {
    try {
      const refOrigin = new URL(refererHeader).origin;
      if (isTrustedAppOrigin(refOrigin)) return true;
      const hostHeader = String(req.get('host') || '').trim().toLowerCase();
      return Boolean(hostHeader && new URL(refOrigin).host.toLowerCase() === hostHeader);
    } catch {
      return false;
    }
  }

  // Non-browser / curl / test harness with explicit X-FragranceLab-Client header and no cross-site signal
  return true;
}

export function requireClientAndOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.headers['x-fragrancelab-client'] !== '1') {
    res.status(403).json({ error: 'Missing required client header.' });
    return;
  }
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Request origin is not permitted.' });
    return;
  }
  next();
}

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  keyGenerator?: (req: Request) => string;
  maxEntries?: number;
}

export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const maxEntries = options.maxEntries ?? 2000;

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const key = options.keyGenerator
      ? options.keyGenerator(req)
      : req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    if (buckets.size >= maxEntries) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
      if (buckets.size >= maxEntries) {
        const firstKey = buckets.keys().next().value;
        if (firstKey) buckets.delete(firstKey);
      }
    }

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - 1)));
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({ error: options.message });
      return;
    }

    existing.count += 1;
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.maxRequests - existing.count))
    );
    next();
  };
}

export function verifyAdminSecret(req: Request): boolean {
  const expected = (process.env.ADMIN_SYNC_SECRET || '').trim();
  if (!expected) return false;

  const headerSecret =
    typeof req.headers['x-admin-secret'] === 'string'
      ? req.headers['x-admin-secret'].trim()
      : '';
  const authHeader =
    typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const bearerSecret = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const candidate = headerSecret || bearerSecret;
  if (!candidate) return false;

  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  const candidateDigest = crypto.createHash('sha256').update(candidate).digest();
  return crypto.timingSafeEqual(expectedDigest, candidateDigest);
}

export function requireAdminSecret(req: Request, res: Response, next: NextFunction): void {
  if (!verifyAdminSecret(req)) {
    res.status(401).json({ error: 'Administrator authorization is required for this operation.' });
    return;
  }
  next();
}

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }

  // Block IPv4 private / loopback / link-local / CGNAT ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map((n) => Number.parseInt(n, 10));
    if (octets.some((o) => o < 0 || o > 255)) return true;
    const [a, b] = octets;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // Block IPv6 loopback / ULA / link-local
  if (host.includes(':')) {
    if (host === '::' || host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return true;
    }
  }

  return false;
}

export async function fetchWithSafeRedirects(
  rawUrl: string,
  options: {
    allowedHosts?: Set<string>;
    headers?: Record<string, string>;
    timeoutMs?: number;
    maxRedirects?: number;
  } = {}
): Promise<globalThis.Response> {
  const maxRedirects = options.maxRedirects ?? 3;
  const timeoutMs = options.timeoutMs ?? 6000;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const parsed = new URL(currentUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Blocked unsupported URL scheme.');
    }
    if (parsed.username || parsed.password) {
      throw new Error('Blocked URL containing embedded credentials.');
    }
    if (isPrivateOrBlockedHostname(parsed.hostname)) {
      throw new Error(`Blocked private or loopback host: ${parsed.hostname}`);
    }
    if (options.allowedHosts && !options.allowedHosts.has(parsed.hostname.toLowerCase())) {
      throw new Error(`Host not in allowlist: ${parsed.hostname}`);
    }

    const res = await fetch(parsed.toString(), {
      headers: options.headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw new Error('Redirect missing Location header.');
      }
      if (hop === maxRedirects) {
        throw new Error('Exceeded maximum safe redirects.');
      }
      currentUrl = new URL(location, parsed).toString();
      continue;
    }

    return res;
  }

  throw new Error('Redirect resolution exhausted.');
}

export function securityHeadersMiddleware(isProduction: boolean) {
  return function applySecurityHeaders(req: Request, res: Response, next: NextFunction): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=()');

    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (isProduction && (forwardedProto === 'https' || req.secure)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    // Do not overwrite custom CSP already set by specialized endpoints (e.g. OAuth callback popup)
    if (!res.hasHeader('Content-Security-Policy')) {
      const scriptSrc = isProduction
        ? "script-src 'self' https://accounts.google.com https://apis.google.com"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://apis.google.com";
      const connectSrc = isProduction
        ? "connect-src 'self' https://*.supabase.co https://accounts.google.com https://oauth2.googleapis.com https://openidconnect.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://*.firebaseapp.com"
        : "connect-src 'self' ws: wss: https://*.supabase.co https://accounts.google.com https://oauth2.googleapis.com https://openidconnect.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://*.firebaseapp.com";

      const csp = [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self'",
        "frame-ancestors 'self' https://aistudio.google.com https://*.aistudio.google.com https://*.google.com",
        scriptSrc,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' https: data: blob:",
        "media-src 'self' data: blob:",
        "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com",
        connectSrc,
      ].join('; ');
      res.setHeader('Content-Security-Policy', csp);
    }

    next();
  };
}
