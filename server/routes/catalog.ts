import { Router } from 'express';
import {
  getCatalogFacets,
  getCatalogStatus,
  getDiscoverSections,
  getFragranceDetailById,
  getFragrancesByIds,
  getHousesDirectory,
  getPerfumersDirectory,
  queryCatalogPage,
} from '../db.js';
import { createRateLimiter, verifyAdminSecret, verifyCsrfOrigin } from '../security.js';
import {
  makeEntityCacheId,
  resolveEntityMediaBatch,
  resolveSingleEntityMedia,
} from '../services/entity-media-scraper.js';
import { searchLivePerfumesWithGrounding } from '../services/live-perfume-search.js';
import { runSemanticFragranceSearch } from '../services/semantic-search.js';
import type { CatalogCategory, CatalogSearchParams } from '../types.js';

export const catalogRouter = Router();

const entityMediaLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: 'Too many portrait/logo lookup requests. Please pause briefly.',
});

const liveFeedLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
  message: 'Too many live feed requests. Please wait a moment.',
});

const liveForceRefreshLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 3,
  message: 'Live cache refresh limit reached. Showing cached results shortly.',
});

const semanticSearchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
  message: 'Too many semantic search requests. Please pause briefly.',
});

catalogRouter.get('/health', async (_req, res) => {
  try {
    const status = await getCatalogStatus();
    const healthy = !status.configured || status.connected;
    res.status(healthy ? 200 : 503).json({
      ok: healthy,
      provider: status.provider,
      connected: status.connected,
      schemaReady: status.schemaReady,
      ready: status.ready,
      totalFragrances: status.totalFragrances,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[catalogRouter] /health failed:', err instanceof Error ? err.message : err);
    res.status(503).json({
      ok: false,
      error: 'Health check failed.',
      timestamp: new Date().toISOString(),
    });
  }
});

catalogRouter.get('/status', async (_req, res) => {
  try {
    const status = await getCatalogStatus();
    res.json(status);
  } catch (err) {
    console.error('[catalogRouter] /status failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: 'Failed to inspect catalog status.',
    });
  }
});

catalogRouter.get('/filters', async (_req, res) => {
  try {
    const facets = await getCatalogFacets();
    res.json(facets);
  } catch (err) {
    console.error('[catalogRouter] /filters failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: 'Failed to load catalog filters.',
    });
  }
});

catalogRouter.get('/discover/sections', async (_req, res) => {
  try {
    const sections = await getDiscoverSections();
    res.json(sections);
  } catch (err) {
    console.error('[catalogRouter] /discover/sections failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: 'Failed to load discover sections.',
    });
  }
});

catalogRouter.get('/perfumers', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : undefined;
    const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'count_desc';
    const sort =
      sortRaw === 'rating_desc' || sortRaw === 'name_asc' || sortRaw === 'count_desc'
        ? sortRaw
        : 'count_desc';
    const pageRaw = Number.parseInt(String(req.query.page || '1'), 10);
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize || '24'), 10);

    const data = await getPerfumersDirectory({
      q,
      sort,
      page: Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 24,
    });
    const cachedMedia = await resolveEntityMediaBatch(
      data.items.map((item) => ({ type: 'perfumer' as const, name: item.name })),
      { skipNetwork: true }
    ).catch(() => ({} as Record<string, { imageUrl: string | null; source: string | null }>));
    res.json({
      ...data,
      items: data.items.map((item) => {
        const hit = cachedMedia[makeEntityCacheId('perfumer', item.name)];
        return hit?.imageUrl ? { ...item, imageUrl: hit.imageUrl, imageSource: hit.source } : item;
      }),
    });
  } catch (err) {
    console.error('[catalogRouter] /perfumers failed:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Failed to load perfumers directory.' });
  }
});

catalogRouter.get('/houses', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : undefined;
    const tierRaw = typeof req.query.tier === 'string' ? req.query.tier : 'all';
    const tier =
      tierRaw === 'niche' || tierRaw === 'designer' || tierRaw === 'dupe' || tierRaw === 'atelier'
        ? tierRaw
        : 'all';
    const country = typeof req.query.country === 'string' ? req.query.country.slice(0, 80) : undefined;
    const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'count_desc';
    const sort =
      sortRaw === 'rating_desc' || sortRaw === 'name_asc' || sortRaw === 'count_desc'
        ? sortRaw
        : 'count_desc';
    const pageRaw = Number.parseInt(String(req.query.page || '1'), 10);
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize || '24'), 10);

    const data = await getHousesDirectory({
      q,
      tier,
      country,
      sort,
      page: Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 24,
    });
    const cachedMedia = await resolveEntityMediaBatch(
      data.items.map((item) => ({ type: 'house' as const, name: item.name })),
      { skipNetwork: true }
    ).catch(() => ({} as Record<string, { imageUrl: string | null; source: string | null }>));
    res.json({
      ...data,
      items: data.items.map((item) => {
        const hit = cachedMedia[makeEntityCacheId('house', item.name)];
        return hit?.imageUrl ? { ...item, imageUrl: hit.imageUrl, imageSource: hit.source } : item;
      }),
    });
  } catch (err) {
    console.error('[catalogRouter] /houses failed:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Failed to load fragrance houses directory.' });
  }
});

catalogRouter.get('/media/entity', entityMediaLimiter, async (req, res) => {
  try {
    const rawType = req.query.type === 'house' ? 'house' : req.query.type === 'perfumer' ? 'perfumer' : null;
    const name = typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 120) : '';
    if (!rawType || !name) {
      res.status(400).json({ error: 'Valid entity type (perfumer|house) and name are required.' });
      return;
    }
    const result = await resolveSingleEntityMedia(rawType, name);
    res.json(result);
  } catch (err) {
    console.error('[catalogRouter] /media/entity failed:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Unable to resolve entity image.' });
  }
});

catalogRouter.post('/media/entities', entityMediaLimiter, async (req, res) => {
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Request origin is not permitted.' });
    return;
  }
  try {
    const rawItems: unknown[] = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .map((entry: unknown) => {
        if (!entry || typeof entry !== 'object') return null;
        const rec = entry as { type?: unknown; name?: unknown };
        const type: 'perfumer' | 'house' | null =
          rec.type === 'house' ? 'house' : rec.type === 'perfumer' ? 'perfumer' : null;
        const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 120) : '';
        if (!type || !name) return null;
        return { type, name };
      })
      .filter(
        (x): x is { type: 'perfumer' | 'house'; name: string } => x !== null
      )
      .slice(0, 36);

    const media = await resolveEntityMediaBatch(items);
    res.json({ media });
  } catch (err) {
    console.error('[catalogRouter] /media/entities failed:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Unable to resolve entity media batch.' });
  }
});

function handleLivePerfumeRoute(routeName: string) {
  return async (req: import('express').Request, res: import('express').Response) => {
    try {
      const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : undefined;
      const requestedRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

      let forceRefresh = false;
      if (requestedRefresh) {
        if (verifyAdminSecret(req)) {
          forceRefresh = true;
        } else {
          let allowed = false;
          liveForceRefreshLimiter(req, res, () => {
            allowed = true;
          });
          if (!allowed) return;
          forceRefresh = true;
        }
      }

      const feed = await searchLivePerfumesWithGrounding({ query, forceRefresh });
      res.json(feed);
    } catch (err) {
      console.error(`[catalogRouter] ${routeName} failed:`, err instanceof Error ? err.message : err);
      res.status(500).json({
        error: 'Failed to fetch live perfume intelligence.',
      });
    }
  };
}

catalogRouter.get('/live/perfumes', liveFeedLimiter, handleLivePerfumeRoute('/live/perfumes'));
catalogRouter.get('/trending/live', liveFeedLimiter, handleLivePerfumeRoute('/trending/live'));

catalogRouter.post('/semantic-search', semanticSearchLimiter, async (req, res) => {
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({
      status: 'error',
      configured: Boolean(process.env.GEMINI_API_KEY),
      query: null,
      mediaIncluded: false,
      message: 'Request origin is not permitted.',
      matches: [],
    });
    return;
  }
  try {
    const body = (req.body || {}) as {
      query?: string;
      mediaData?: string;
      mediaMimeType?: string;
      limit?: number;
    };
    const result = await runSemanticFragranceSearch({
      query: body.query,
      mediaData: body.mediaData,
      mediaMimeType: body.mediaMimeType,
      limit: body.limit,
    });
    res.json(result);
  } catch (err) {
    console.error('[catalogRouter] /semantic-search failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      configured: Boolean(process.env.GEMINI_API_KEY),
      query: null,
      mediaIncluded: false,
      message: 'Semantic search failed.',
      matches: [],
    });
  }
});

catalogRouter.get('/catalog', async (req, res) => {
  try {
    const pageRaw = Number.parseInt(String(req.query.page || '1'), 10);
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize || '24'), 10);
    const yearMinRaw = req.query.yearMin ? Number.parseInt(String(req.query.yearMin), 10) : undefined;
    const yearMaxRaw = req.query.yearMax ? Number.parseInt(String(req.query.yearMax), 10) : undefined;
    const minRatingRaw = req.query.minRating ? Number.parseFloat(String(req.query.minRating)) : undefined;
    const minVotesRaw = req.query.minVotes ? Number.parseInt(String(req.query.minVotes), 10) : undefined;

    const parseCsvNotes = (raw: unknown): string[] =>
      typeof raw === 'string'
        ? raw
            .split(',')
            .map((n) => n.trim())
            .filter(Boolean)
            .slice(0, 12)
        : [];

    const notesList = parseCsvNotes(req.query.notes);
    const topNotesList = parseCsvNotes(req.query.topNotes);
    const middleNotesList = parseCsvNotes(req.query.middleNotes);
    const baseNotesList = parseCsvNotes(req.query.baseNotes);

    const allowedSorts = new Set([
      'trending',
      'rating_desc',
      'rating_count_desc',
      'year_desc',
      'year_asc',
      'name_asc',
    ]);
    const sortParam = typeof req.query.sort === 'string' && allowedSorts.has(req.query.sort)
      ? (req.query.sort as CatalogSearchParams['sort'])
      : 'rating_count_desc';

    const allowedCategories = new Set(['all', 'trending', 'popular', 'og', 'dupe', 'niche', 'designer']);
    const categoryParam = typeof req.query.category === 'string' && allowedCategories.has(req.query.category)
      ? (req.query.category as CatalogCategory)
      : 'all';

    const params: CatalogSearchParams = {
      q: typeof req.query.q === 'string' ? req.query.q.slice(0, 140) : undefined,
      brand: typeof req.query.brand === 'string' ? req.query.brand.slice(0, 100) : undefined,
      perfumer: typeof req.query.perfumer === 'string' ? req.query.perfumer.slice(0, 100) : undefined,
      country: typeof req.query.country === 'string' ? req.query.country.slice(0, 80) : undefined,
      gender: typeof req.query.gender === 'string' ? req.query.gender.slice(0, 24) : undefined,
      accord: typeof req.query.accord === 'string' ? req.query.accord.slice(0, 60) : undefined,
      note: typeof req.query.note === 'string' ? req.query.note.slice(0, 60) : undefined,
      notes: notesList.length > 0 ? notesList : undefined,
      topNotes: topNotesList.length > 0 ? topNotesList : undefined,
      middleNotes: middleNotesList.length > 0 ? middleNotesList : undefined,
      baseNotes: baseNotesList.length > 0 ? baseNotesList : undefined,
      category: categoryParam,
      yearMin: Number.isFinite(yearMinRaw) ? yearMinRaw : undefined,
      yearMax: Number.isFinite(yearMaxRaw) ? yearMaxRaw : undefined,
      minRating: Number.isFinite(minRatingRaw) ? minRatingRaw : undefined,
      minVotes: Number.isFinite(minVotesRaw) ? minVotesRaw : undefined,
      hasImage: req.query.hasImage === 'true',
      sort: sortParam,
      page: Number.isFinite(pageRaw) && pageRaw > 0 ? Math.min(5000, pageRaw) : 1,
      pageSize: Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? Math.min(120, pageSizeRaw) : 24,
    };

    const result = await queryCatalogPage(params);
    res.json(result);
  } catch (err) {
    console.error('[catalogRouter] /catalog failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: 'Failed to query catalog.',
    });
  }
});

catalogRouter.get('/fragrances/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '').trim().slice(0, 120);
    if (!id) {
      res.status(400).json({ error: 'Fragrance ID is required.' });
      return;
    }
    const detail = await getFragranceDetailById(id);
    if (!detail.fragrance) {
      res.status(404).json({ error: 'Fragrance not found in the indexed catalog.' });
      return;
    }
    res.json(detail);
  } catch (err) {
    console.error('[catalogRouter] /fragrances/:id failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: 'Failed to fetch fragrance details.',
    });
  }
});

catalogRouter.post('/fragrances/batch', async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map(String).slice(0, 150)
      : [];
    const items = await getFragrancesByIds(ids);
    res.json({ items });
  } catch (err) {
    console.error('[catalogRouter] /fragrances/batch failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: 'Failed to fetch fragrance batch.',
    });
  }
});
