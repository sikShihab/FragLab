import { GoogleGenAI } from '@google/genai';
import { queryCatalogPage } from '../db.js';
import { clearPublicScrapeCache, scrapePublicPerfumeDatabases } from './perfume-scraper.js';

export interface LiveGroundingSource {
  title: string;
  uri: string;
}

export interface LivePerfumeEntry {
  name: string;
  brandName: string;
  category: 'trending' | 'new_release' | 'popular' | 'dupe';
  releaseYear: number | null;
  priceRange: string | null;
  notesSummary: string | null;
  reason: string;
  dupeOf: string | null;
  catalogId: string | null;
  sourceUrl?: string | null;
  imageUrl?: string | null;
}

export interface LivePerfumeNewsItem {
  headline: string;
  sourceName: string;
  publishedHint: string | null;
  summary: string;
  url: string | null;
}

export interface LivePerfumeFeedResponse {
  query: string | null;
  configured: boolean;
  providerMode: 'public_scraper' | 'scraper_and_gemini' | 'gemini';
  status: 'ok' | 'unavailable' | 'error';
  message: string | null;
  fetchedAt: string;
  cached: boolean;
  trendingNow: LivePerfumeEntry[];
  newReleases: LivePerfumeEntry[];
  news: LivePerfumeNewsItem[];
  sources: LiveGroundingSource[];
}

const LIVE_FEED_TTL_MS = 25 * 60 * 1000;
const SEARCH_CACHE_TTL_MS = 15 * 60 * 1000;
const LIVE_SEARCH_TIMEOUT_MS = 22_000;

let defaultFeedCache: { data: LivePerfumeFeedResponse; expiresAt: number } | null = null;
const queryCache = new Map<string, { data: LivePerfumeFeedResponse; expiresAt: number }>();

function safeExtractJson<T>(rawText: string, fallback: T): T {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        // continue
      }
    }
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeString(val: unknown, maxLen = 220): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.replace(/\s+/g, ' ').trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function normalizeCategory(raw: unknown): LivePerfumeEntry['category'] {
  const v = String(raw || '').toLowerCase();
  if (v.includes('new') || v.includes('release')) return 'new_release';
  if (v.includes('dupe') || v.includes('clone') || v.includes('alt')) return 'dupe';
  if (v.includes('popular')) return 'popular';
  return 'trending';
}

async function matchCatalogId(name: string, brandName: string): Promise<string | null> {
  try {
    const res = await queryCatalogPage({
      q: `${brandName} ${name}`.trim(),
      sort: 'rating_count_desc',
      page: 1,
      pageSize: 3,
    });
    if (res.items.length === 0) {
      const byName = await queryCatalogPage({
        q: name,
        sort: 'rating_count_desc',
        page: 1,
        pageSize: 3,
      });
      return byName.items[0]?.id ?? null;
    }
    return res.items[0]?.id ?? null;
  } catch {
    return null;
  }
}

async function queryGeminiSearchSupplemental(query: string): Promise<{
  trendingNow: LivePerfumeEntry[];
  newReleases: LivePerfumeEntry[];
  news: LivePerfumeNewsItem[];
  sources: LiveGroundingSource[];
} | null> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const prompt = `Search the live web right now for fragrance information matching "${query}": current trending perfumes, recent 2024-2026 releases, popular dupes/alternatives, verified retail or discounter prices (USD/EUR), and recent fragrance news.
Return ONLY valid JSON:
{
  "trendingNow": [{ "name": "Perfume Name", "brandName": "Brand Name", "category": "trending" | "popular" | "dupe", "releaseYear": 2025, "priceRange": "$135 - $165 / 100ml" or null, "notesSummary": "Notes", "reason": "Brief factual note", "dupeOf": null }],
  "newReleases": [{ "name": "Perfume Name", "brandName": "Brand Name", "category": "new_release", "releaseYear": 2025, "priceRange": "$120 / 50ml" or null, "notesSummary": "Notes", "reason": "Launch detail", "dupeOf": null }],
  "news": [{ "headline": "Headline", "sourceName": "Source", "publishedHint": "2026", "summary": "Summary", "url": "https://..." or null }]
}`;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const response = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      }),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error('Live Google search timed out.')),
          LIVE_SEARCH_TIMEOUT_MS
        );
      }),
    ]).finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    });

    const parsed = safeExtractJson<{
      trendingNow?: Array<Record<string, unknown>>;
      newReleases?: Array<Record<string, unknown>>;
      news?: Array<Record<string, unknown>>;
    }>(response.text || '{}', {});

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources: LiveGroundingSource[] = [];
    const seenUris = new Set<string>();
    for (const chunk of rawChunks) {
      const uri = chunk.web?.uri;
      if (isSafeHttpUrl(uri) && !seenUris.has(uri)) {
        seenUris.add(uri);
        sources.push({
          uri,
          title: sanitizeString(chunk.web?.title, 90) || new URL(uri).hostname,
        });
      }
      if (sources.length >= 6) break;
    }

    const mapEntries = async (
      arr: Array<Record<string, unknown>> | undefined,
      fallbackCat: LivePerfumeEntry['category']
    ): Promise<LivePerfumeEntry[]> => {
      if (!Array.isArray(arr)) return [];
      const cleaned = arr
        .map((item): LivePerfumeEntry | null => {
          const name = sanitizeString(item.name, 90);
          const brandName = sanitizeString(item.brandName, 70);
          if (!name || !brandName) return null;
          const yr =
            typeof item.releaseYear === 'number' &&
            Number.isFinite(item.releaseYear) &&
            item.releaseYear >= 1900 &&
            item.releaseYear <= 2030
              ? Math.round(item.releaseYear)
              : null;
          return {
            name,
            brandName,
            category: item.category ? normalizeCategory(item.category) : fallbackCat,
            releaseYear: yr,
            priceRange: sanitizeString(item.priceRange, 60),
            notesSummary: sanitizeString(item.notesSummary, 120),
            reason: sanitizeString(item.reason, 160) || 'Verified in live search results.',
            dupeOf: sanitizeString(item.dupeOf, 80),
            catalogId: null,
            sourceUrl: null,
            imageUrl: null,
          };
        })
        .filter((x): x is LivePerfumeEntry => x !== null)
        .slice(0, 6);

      await Promise.all(
        cleaned.map(async (entry) => {
          entry.catalogId = await matchCatalogId(entry.name, entry.brandName);
        })
      );
      return cleaned;
    };

    const [trendingNow, newReleases] = await Promise.all([
      mapEntries(parsed.trendingNow, 'trending'),
      mapEntries(parsed.newReleases, 'new_release'),
    ]);

    const news: LivePerfumeNewsItem[] = Array.isArray(parsed.news)
      ? parsed.news
          .map((n) => {
            const headline = sanitizeString(n.headline, 140);
            const summary = sanitizeString(n.summary, 240);
            if (!headline || !summary) return null;
            return {
              headline,
              sourceName: sanitizeString(n.sourceName, 60) || 'Web',
              publishedHint: sanitizeString(n.publishedHint, 32),
              summary,
              url: isSafeHttpUrl(n.url) ? n.url.trim() : null,
            };
          })
          .filter((x): x is LivePerfumeNewsItem => x !== null)
          .slice(0, 4)
      : [];

    return { trendingNow, newReleases, news, sources };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err || 'Gemini search failed.');
    console.warn('[live-perfume-search] Supplemental Gemini search skipped:', rawMsg.slice(0, 140));
    return null;
  }
}

export async function searchLivePerfumesWithGrounding(options?: {
  query?: string;
  forceRefresh?: boolean;
}): Promise<LivePerfumeFeedResponse> {
  const rawQuery = options?.query?.trim() || '';
  const query = rawQuery ? rawQuery.slice(0, 120) : null;
  const forceRefresh = Boolean(options?.forceRefresh);
  const cacheKey = query ? query.toLowerCase() : '__default__';

  if (!forceRefresh) {
    if (!query && defaultFeedCache && defaultFeedCache.expiresAt > Date.now()) {
      return { ...defaultFeedCache.data, cached: true };
    }
    if (query) {
      const hit = queryCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        return { ...hit.data, cached: true };
      }
    }
  }

  const scraped = await scrapePublicPerfumeDatabases({
    query: query || undefined,
    forceRefresh,
  });

  let trendingNow = [...scraped.trendingNow];
  let newReleases = [...scraped.newReleases];
  let news = [...scraped.news];
  const sourceMap = new Map<string, LiveGroundingSource>();
  for (const s of scraped.sources) {
    sourceMap.set(s.uri, s);
  }

  let providerMode: LivePerfumeFeedResponse['providerMode'] = 'public_scraper';

  // Optionally supplement custom user queries with Gemini Search if public scrapes yielded fewer than 4 items
  if (query && trendingNow.length < 4 && process.env.GEMINI_API_KEY) {
    const gem = await queryGeminiSearchSupplemental(query);
    if (gem) {
      providerMode = 'scraper_and_gemini';
      const seenKeys = new Set(
        trendingNow.map((x) => `${x.brandName.toLowerCase()}::${x.name.toLowerCase()}`)
      );
      for (const item of gem.trendingNow) {
        const k = `${item.brandName.toLowerCase()}::${item.name.toLowerCase()}`;
        if (!seenKeys.has(k) && trendingNow.length < 8) {
          seenKeys.add(k);
          trendingNow.push(item);
        }
      }
      if (newReleases.length < 4) {
        newReleases = [...newReleases, ...gem.newReleases].slice(0, 8);
      }
      if (news.length < 4) {
        news = [...news, ...gem.news].slice(0, 8);
      }
      for (const s of gem.sources) {
        if (!sourceMap.has(s.uri)) sourceMap.set(s.uri, s);
      }
    }
  }

  const hasContent = trendingNow.length > 0 || newReleases.length > 0 || news.length > 0;
  const result: LivePerfumeFeedResponse = {
    query,
    configured: true,
    providerMode,
    status: hasContent ? 'ok' : 'error',
    message: hasContent
      ? null
      : 'No public perfume database records matched that query.',
    fetchedAt: scraped.fetchedAt,
    cached: false,
    trendingNow,
    newReleases,
    news,
    sources: Array.from(sourceMap.values()).slice(0, 12),
  };

  if (!query && hasContent) {
    defaultFeedCache = { data: result, expiresAt: Date.now() + LIVE_FEED_TTL_MS };
  } else if (query && hasContent) {
    if (queryCache.size > 60) {
      const firstKey = queryCache.keys().next().value;
      if (firstKey) queryCache.delete(firstKey);
    }
    queryCache.set(cacheKey, { data: result, expiresAt: Date.now() + SEARCH_CACHE_TTL_MS });
  }

  return result;
}

export function clearLivePerfumeCache(): void {
  defaultFeedCache = null;
  queryCache.clear();
  clearPublicScrapeCache();
}
