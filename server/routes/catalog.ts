import { Router } from 'express';
import {
  getCatalogFacets,
  getCatalogStatus,
  getDiscoverSections,
  getFragranceDetailById,
  getFragrancesByIds,
  queryCatalogPage,
} from '../db.js';
import { searchLivePerfumesWithGrounding } from '../services/live-perfume-search.js';
import { runSemanticFragranceSearch } from '../services/semantic-search.js';
import type { CatalogCategory, CatalogSearchParams } from '../types.js';

export const catalogRouter = Router();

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
    res.status(503).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Health check failed',
      timestamp: new Date().toISOString(),
    });
  }
});

catalogRouter.get('/status', async (_req, res) => {
  try {
    const status = await getCatalogStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to inspect catalog status.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

catalogRouter.get('/filters', async (_req, res) => {
  try {
    const facets = await getCatalogFacets();
    res.json(facets);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to load catalog filters.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

catalogRouter.get('/discover/sections', async (_req, res) => {
  try {
    const sections = await getDiscoverSections();
    res.json(sections);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to load discover sections.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

catalogRouter.get('/live/perfumes', async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const feed = await searchLivePerfumesWithGrounding({ query, forceRefresh });
    res.json(feed);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to fetch live perfume search.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

catalogRouter.get('/trending/live', async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const feed = await searchLivePerfumesWithGrounding({ query, forceRefresh });
    res.json(feed);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to fetch live trending perfumes.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

catalogRouter.post('/semantic-search', async (req, res) => {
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
    res.status(500).json({
      status: 'error',
      configured: Boolean(process.env.GEMINI_API_KEY),
      query: null,
      mediaIncluded: false,
      message: err instanceof Error ? err.message : 'Semantic search failed.',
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

    const rawNotesParam = typeof req.query.notes === 'string' ? req.query.notes : '';
    const notesList = rawNotesParam
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);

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
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      brand: typeof req.query.brand === 'string' ? req.query.brand : undefined,
      perfumer: typeof req.query.perfumer === 'string' ? req.query.perfumer : undefined,
      country: typeof req.query.country === 'string' ? req.query.country : undefined,
      gender: typeof req.query.gender === 'string' ? req.query.gender : undefined,
      accord: typeof req.query.accord === 'string' ? req.query.accord : undefined,
      note: typeof req.query.note === 'string' ? req.query.note : undefined,
      notes: notesList.length > 0 ? notesList : undefined,
      category: categoryParam,
      yearMin: Number.isFinite(yearMinRaw) ? yearMinRaw : undefined,
      yearMax: Number.isFinite(yearMaxRaw) ? yearMaxRaw : undefined,
      minRating: Number.isFinite(minRatingRaw) ? minRatingRaw : undefined,
      minVotes: Number.isFinite(minVotesRaw) ? minVotesRaw : undefined,
      hasImage: req.query.hasImage === 'true',
      sort: sortParam,
      page: Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? Math.min(60, pageSizeRaw) : 24,
    };

    const result = await queryCatalogPage(params);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to query catalog.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

catalogRouter.get('/fragrances/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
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
    res.status(500).json({
      error: 'Failed to fetch fragrance details.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

catalogRouter.post('/fragrances/batch', async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    const items = await getFragrancesByIds(ids);
    res.json({ items });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to fetch fragrance batch.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});
