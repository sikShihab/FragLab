import { Router } from 'express';
import { sanitizeEditorialText } from '../../src/lib/sanitizeCopy.js';
import { createRateLimiter, fetchWithSafeRedirects, verifyCsrfOrigin } from '../security.js';

export const scentoRouter = Router();

const ALLOWED_SCENTO_HOSTS = new Set(['www.scento.com', 'scento.com']);

const scentoSingleLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 45,
  message: 'Too many portrait lookup requests. Please pause briefly.',
});

const scentoBatchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
  message: 'Too many batch portrait requests. Please pause briefly.',
});

interface ScentoPortraitPayload {
  folio: string;
  lede: string;
  detail: {
    name: string;
    house: string;
    year: number | null;
    perfumer: string | null;
    concentration: string | null;
    family: string | null;
    subfamily: string | null;
    pyramid: {
      top: string[];
      heart: string[];
      base: string[];
    } | null;
    notes: string[] | null;
    character: string | null;
    character_words: string[];
    wears: {
      seasons: string[];
      hours: string[];
    } | null;
    signature_materials: string[];
  };
  scento_page: { label: string; url: string } | null;
  further_reading: { label: string; url: string }[];
  cite: string | null;
}

function slugifySegment(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function housesMatch(expectedHouse: string, candidateHouse: string): boolean {
  if (!expectedHouse) return true;
  const a = normalizeText(expectedHouse);
  const b = normalizeText(candidateHouse);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function sanitizeScentoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'www.scento.com' || parsed.hostname === 'scento.com')
    ) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizePortrait(raw: unknown): ScentoPortraitPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.folio !== 'perfume-portrait' || !obj.detail || typeof obj.detail !== 'object') {
    return null;
  }
  const d = obj.detail as Record<string, unknown>;
  const rawScentoPage = obj.scento_page as { label?: unknown; url?: unknown } | undefined;
  const scentoPageUrl = rawScentoPage ? sanitizeScentoUrl(rawScentoPage.url) : null;

  const furtherReading = Array.isArray(obj.further_reading)
    ? obj.further_reading
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const rec = item as { label?: unknown; url?: unknown };
          const safeUrl = sanitizeScentoUrl(rec.url);
          if (!safeUrl || typeof rec.label !== 'string') return null;
          return { label: rec.label, url: safeUrl };
        })
        .filter((x): x is { label: string; url: string } => x !== null)
    : [];

  return {
    folio: 'perfume-portrait',
    lede: typeof obj.lede === 'string' ? sanitizeEditorialText(obj.lede) : '',
    detail: {
      name: typeof d.name === 'string' ? d.name : '',
      house: typeof d.house === 'string' ? d.house : '',
      year: typeof d.year === 'number' ? d.year : null,
      perfumer: typeof d.perfumer === 'string' ? d.perfumer : null,
      concentration: typeof d.concentration === 'string' ? d.concentration : null,
      family: typeof d.family === 'string' ? d.family : null,
      subfamily: typeof d.subfamily === 'string' ? d.subfamily : null,
      pyramid:
        d.pyramid && typeof d.pyramid === 'object'
          ? {
              top: Array.isArray((d.pyramid as Record<string, unknown>).top)
                ? ((d.pyramid as Record<string, unknown>).top as unknown[]).map(String)
                : [],
              heart: Array.isArray((d.pyramid as Record<string, unknown>).heart)
                ? ((d.pyramid as Record<string, unknown>).heart as unknown[]).map(String)
                : [],
              base: Array.isArray((d.pyramid as Record<string, unknown>).base)
                ? ((d.pyramid as Record<string, unknown>).base as unknown[]).map(String)
                : [],
            }
          : null,
      notes: Array.isArray(d.notes) ? d.notes.map(String) : null,
      character: typeof d.character === 'string' ? sanitizeEditorialText(d.character) : null,
      character_words: Array.isArray(d.character_words) ? d.character_words.map(String) : [],
      wears:
        d.wears && typeof d.wears === 'object'
          ? {
              seasons: Array.isArray((d.wears as Record<string, unknown>).seasons)
                ? ((d.wears as Record<string, unknown>).seasons as unknown[]).map(String)
                : [],
              hours: Array.isArray((d.wears as Record<string, unknown>).hours)
                ? ((d.wears as Record<string, unknown>).hours as unknown[]).map(String)
                : [],
            }
          : null,
      signature_materials: Array.isArray(d.signature_materials)
        ? d.signature_materials.map(String)
        : [],
    },
    scento_page:
      scentoPageUrl && typeof rawScentoPage?.label === 'string'
        ? { label: rawScentoPage.label, url: scentoPageUrl }
        : null,
    further_reading: furtherReading,
    cite: null,
  };
}

async function fetchScentoJson(apiPath: string): Promise<unknown | null> {
  const targetUrl = `https://www.scento.com/api/perfume/v1/${apiPath}`;
  try {
    const res = await fetchWithSafeRedirects(targetUrl, {
      allowedHosts: ALLOWED_SCENTO_HOSTS,
      headers: { Accept: 'application/json' },
      timeoutMs: 4500,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function resolveScentoPortrait(name: string, house: string): Promise<ScentoPortraitPayload | null> {
  const nameSlug = slugifySegment(name);
  const houseSlug = slugifySegment(house);
  if (!nameSlug) return null;

  const candidateSlugs = Array.from(
    new Set(
      [
        houseSlug ? `${nameSlug}-${houseSlug}` : '',
        houseSlug ? `${nameSlug}-by-${houseSlug}` : '',
        nameSlug,
      ].filter(Boolean)
    )
  );

  for (const slug of candidateSlugs) {
    const raw = await fetchScentoJson(`perfumes/${encodeURIComponent(slug)}`);
    const portrait = sanitizePortrait(raw);
    if (portrait && housesMatch(house, portrait.detail.house)) {
      return portrait;
    }
  }

  // Fallback to Scento search endpoint to resolve exact slug
  const searchRaw = await fetchScentoJson(`perfumes?q=${encodeURIComponent(name)}`);
  if (searchRaw && typeof searchRaw === 'object') {
    const detail = (searchRaw as Record<string, unknown>).detail as
      | { matches?: Array<{ name?: string; house?: string; page?: string }> }
      | undefined;
    const matches = Array.isArray(detail?.matches) ? detail.matches : [];
    const targetNameNorm = normalizeText(name);

    const best =
      matches.find(
        (m) =>
          typeof m.page === 'string' &&
          normalizeText(m.name || '') === targetNameNorm &&
          housesMatch(house, m.house || '')
      ) ||
      matches.find(
        (m) => typeof m.page === 'string' && housesMatch(house, m.house || '')
      );

    if (best?.page) {
      const safePage = sanitizeScentoUrl(best.page);
      if (safePage) {
        const slugPart = safePage.split('/perfumes/')[1]?.split(/[?#]/)[0];
        if (slugPart) {
          const raw = await fetchScentoJson(`perfumes/${encodeURIComponent(slugPart)}`);
          return sanitizePortrait(raw);
        }
      }
    }
  }

  return null;
}

const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 800;
const portraitCache = new Map<string, { expiresAt: number; portrait: ScentoPortraitPayload | null }>();
const searchCache = new Map<
  string,
  {
    expiresAt: number;
    result: {
      query: string;
      lede: string;
      total: number;
      matches: Array<{ name: string; house: string; family: string | null; slug: string; page: string }>;
    };
  }
>();

async function getCachedOrResolvePortrait(name: string, house: string): Promise<ScentoPortraitPayload | null> {
  const cacheKey = `${name.toLowerCase()}::${house.toLowerCase()}`;
  const cached = portraitCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.portrait;
  }

  const portrait = await resolveScentoPortrait(name, house);
  if (portraitCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = portraitCache.keys().next().value;
    if (firstKey) portraitCache.delete(firstKey);
  }
  portraitCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, portrait });
  return portrait;
}

scentoRouter.get('/scento/portrait', scentoSingleLimiter, async (req, res) => {
  const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
  const house = typeof req.query.house === 'string' ? req.query.house.trim().slice(0, 120) : '';

  if (!name || name.length > 160) {
    res.status(400).json({ error: 'Valid fragrance name is required.' });
    return;
  }

  const portrait = await getCachedOrResolvePortrait(name, house);
  res.json({ available: Boolean(portrait), portrait });
});

scentoRouter.post('/scento/portraits-batch', scentoBatchLimiter, async (req, res) => {
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Request origin is not permitted.' });
    return;
  }

  const body = (req.body || {}) as {
    items?: Array<{ id?: unknown; name?: unknown; house?: unknown }>;
  };
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 96) : [];
  const validItems = rawItems
    .map((item) => ({
      id: typeof item?.id === 'string' ? item.id.trim().slice(0, 120) : '',
      name: typeof item?.name === 'string' ? item.name.trim() : '',
      house: typeof item?.house === 'string' ? item.house.trim().slice(0, 120) : '',
    }))
    .filter((item) => item.id && item.name && item.name.length <= 160);

  const portraits: Record<string, ScentoPortraitPayload> = {};
  const CONCURRENCY = 6;

  for (let i = 0; i < validItems.length; i += CONCURRENCY) {
    const chunk = validItems.slice(i, i + CONCURRENCY);
    const settled = await Promise.all(
      chunk.map(async (item) => {
        const portrait = await getCachedOrResolvePortrait(item.name, item.house);
        return { id: item.id, portrait };
      })
    );
    for (const entry of settled) {
      if (entry.portrait) {
        portraits[entry.id] = entry.portrait;
      }
    }
  }

  res.json({ portraits });
});

scentoRouter.get('/scento/search', scentoSingleLimiter, async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > 120) {
    res.json({ query: q.slice(0, 120), lede: '', total: 0, matches: [] });
    return;
  }

  const cacheKey = q.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.result);
    return;
  }

  const raw = await fetchScentoJson(`perfumes?q=${encodeURIComponent(q)}`);
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const detail =
    obj?.detail && typeof obj.detail === 'object'
      ? (obj.detail as Record<string, unknown>)
      : null;

  const rawMatches = Array.isArray(detail?.matches) ? detail.matches : [];
  const matches = rawMatches
    .map((m) => {
      if (!m || typeof m !== 'object') return null;
      const rec = m as Record<string, unknown>;
      const page = sanitizeScentoUrl(rec.page);
      if (!page || typeof rec.name !== 'string' || typeof rec.house !== 'string') return null;
      const slug = page.split('/perfumes/')[1]?.split(/[?#]/)[0] || '';
      if (!slug) return null;
      return {
        name: rec.name,
        house: rec.house,
        family: typeof rec.family === 'string' ? rec.family : null,
        slug,
        page,
      };
    })
    .filter(
      (x): x is { name: string; house: string; family: string | null; slug: string; page: string } =>
        x !== null
    )
    .slice(0, 8);

  const result = {
    query: q,
    lede: typeof obj?.lede === 'string' ? sanitizeEditorialText(obj.lede) : '',
    total: typeof detail?.total === 'number' ? detail.total : matches.length,
    matches,
  };

  if (searchCache.size >= 300) {
    const firstKey = searchCache.keys().next().value;
    if (firstKey) searchCache.delete(firstKey);
  }
  searchCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result });

  res.json(result);
});
