import type {
  AdvisorNextBuyItemContext,
  AdvisorShelfItemContext,
  AskResponse,
  CatalogFacets,
  CatalogPageResponse,
  CatalogQueryFilters,
  CatalogStatus,
  DiscoverSectionsResponse,
  Fragrance,
  HouseDirectoryResponse,
  LivePerfumeFeedResponse,
  PerfumerDirectoryResponse,
  ReleaseSyncResult,
  ReleaseSyncStatus,
  ScentoPortrait,
  ScentoSearchResponse,
  SemanticSearchResponse,
} from '../types/fragrance';

export async function fetchCatalogStatus(signal?: AbortSignal): Promise<CatalogStatus> {
  const res = await fetch('/api/status', { signal });
  if (!res.ok) {
    throw new Error('Unable to fetch catalog status.');
  }
  return res.json();
}

export async function fetchCatalogFacets(signal?: AbortSignal): Promise<CatalogFacets> {
  const res = await fetch('/api/filters', { signal });
  if (!res.ok) {
    throw new Error('Unable to fetch catalog filters.');
  }
  return res.json();
}

export async function fetchDiscoverSections(signal?: AbortSignal): Promise<DiscoverSectionsResponse> {
  const res = await fetch('/api/discover/sections', { signal });
  if (!res.ok) {
    throw new Error('Unable to load curated sections.');
  }
  return res.json();
}

export async function fetchPerfumersDirectory(
  params: {
    q?: string;
    sort?: 'count_desc' | 'rating_desc' | 'name_asc';
    page?: number;
    pageSize?: number;
  },
  signal?: AbortSignal
): Promise<PerfumerDirectoryResponse> {
  const qs = new URLSearchParams();
  if (params.q && params.q.trim()) qs.set('q', params.q.trim());
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const res = await fetch(`/api/perfumers?${qs.toString()}`, { signal });
  if (!res.ok) {
    throw new Error('Unable to load perfumers directory.');
  }
  return res.json();
}

export async function fetchHousesDirectory(
  params: {
    q?: string;
    tier?: 'all' | 'niche' | 'designer' | 'dupe' | 'atelier';
    country?: string;
    sort?: 'count_desc' | 'rating_desc' | 'name_asc';
    page?: number;
    pageSize?: number;
  },
  signal?: AbortSignal
): Promise<HouseDirectoryResponse> {
  const qs = new URLSearchParams();
  if (params.q && params.q.trim()) qs.set('q', params.q.trim());
  if (params.tier && params.tier !== 'all') qs.set('tier', params.tier);
  if (params.country && params.country.trim()) qs.set('country', params.country.trim());
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const res = await fetch(`/api/houses?${qs.toString()}`, { signal });
  if (!res.ok) {
    throw new Error('Unable to load houses directory.');
  }
  return res.json();
}

export interface EntityMediaItem {
  type: 'perfumer' | 'house';
  name: string;
  key: string;
  imageUrl: string | null;
  source: string | null;
}

export async function fetchEntityMediaBatch(
  items: Array<{ type: 'perfumer' | 'house'; name: string }>,
  signal?: AbortSignal
): Promise<Record<string, EntityMediaItem>> {
  if (items.length === 0) return {};
  const res = await fetch('/api/media/entities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: items.slice(0, 36) }),
    signal,
  });
  if (!res.ok) return {};
  const data = (await res.json()) as { media?: Record<string, EntityMediaItem> };
  return data.media || {};
}

export async function fetchSingleEntityMedia(
  type: 'perfumer' | 'house',
  name: string,
  signal?: AbortSignal
): Promise<EntityMediaItem | null> {
  const clean = name.trim();
  if (!clean) return null;
  const qs = new URLSearchParams({ type, name: clean });
  const res = await fetch(`/api/media/entity?${qs.toString()}`, { signal });
  if (!res.ok) return null;
  return res.json();
}

export async function fetchLivePerfumes(
  options?: { query?: string; refresh?: boolean },
  signal?: AbortSignal
): Promise<LivePerfumeFeedResponse> {
  const params = new URLSearchParams();
  if (options?.query && options.query.trim()) {
    params.set('q', options.query.trim());
  }
  if (options?.refresh) {
    params.set('refresh', '1');
  }
  const qs = params.toString();
  const res = await fetch(`/api/live/perfumes${qs ? `?${qs}` : ''}`, { signal });
  if (!res.ok) {
    throw new Error('Unable to load live fragrance intelligence.');
  }
  return res.json();
}

export async function runSemanticSearch(
  payload: {
    query?: string;
    mediaData?: string;
    mediaMimeType?: string;
    limit?: number;
  },
  signal?: AbortSignal
): Promise<SemanticSearchResponse> {
  const res = await fetch('/api/semantic-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  const data = (await res.json().catch(() => null)) as SemanticSearchResponse | null;
  if (!res.ok && !data) {
    throw new Error('Semantic search request failed.');
  }
  return (
    data || {
      status: 'error',
      configured: false,
      query: payload.query || null,
      mediaIncluded: Boolean(payload.mediaData),
      message: 'Semantic search failed.',
      matches: [],
    }
  );
}

export async function fetchCatalogPage(
  filters: CatalogQueryFilters,
  signal?: AbortSignal
): Promise<CatalogPageResponse> {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.brand) params.set('brand', filters.brand);
  if (filters.perfumer) params.set('perfumer', filters.perfumer);
  if (filters.country) params.set('country', filters.country);
  if (filters.gender && filters.gender !== 'all') params.set('gender', filters.gender);
  if (filters.accord) params.set('accord', filters.accord);
  if (filters.notes && filters.notes.length > 0) {
    params.set('notes', filters.notes.join(','));
  } else if (filters.note) {
    params.set('note', filters.note);
  }
  if (filters.topNotes && filters.topNotes.length > 0) {
    params.set('topNotes', filters.topNotes.join(','));
  }
  if (filters.middleNotes && filters.middleNotes.length > 0) {
    params.set('middleNotes', filters.middleNotes.join(','));
  }
  if (filters.baseNotes && filters.baseNotes.length > 0) {
    params.set('baseNotes', filters.baseNotes.join(','));
  }
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.yearMin) params.set('yearMin', filters.yearMin);
  if (filters.yearMax) params.set('yearMax', filters.yearMax);
  if (filters.minRating) params.set('minRating', filters.minRating);
  if (filters.minVotes) params.set('minVotes', filters.minVotes);
  if (filters.hasImage) params.set('hasImage', 'true');
  params.set('sort', filters.sort);
  params.set('page', String(filters.page));
  params.set('pageSize', String(filters.pageSize));

  const res = await fetch(`/api/catalog?${params.toString()}`, { signal });
  if (!res.ok) {
    throw new Error('Failed to load catalog page.');
  }
  return res.json();
}

export async function fetchFragranceDetail(
  id: string,
  signal?: AbortSignal
): Promise<{ fragrance: Fragrance; similar: Fragrance[] }> {
  const res = await fetch(`/api/fragrances/${encodeURIComponent(id)}`, { signal });
  if (!res.ok) {
    throw new Error('Fragrance record could not be loaded.');
  }
  return res.json();
}

export async function fetchFragrancesBatch(
  ids: string[],
  signal?: AbortSignal
): Promise<Fragrance[]> {
  const unique = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  if (unique.length === 0) return [];
  const res = await fetch('/api/fragrances/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: unique.slice(0, 150) }),
    signal,
  });
  if (!res.ok) {
    throw new Error('Failed to load fragrance batch.');
  }
  const data = (await res.json()) as { items?: Fragrance[] };
  return data.items || [];
}

export async function fetchScentoPortrait(
  name: string,
  house: string,
  signal?: AbortSignal
): Promise<ScentoPortrait | null> {
  const params = new URLSearchParams({ name, house });
  const res = await fetch(`/api/scento/portrait?${params.toString()}`, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as { available: boolean; portrait: ScentoPortrait | null };
  return data.portrait || null;
}

export async function fetchScentoPortraitsBatch(
  items: Array<{ id: string; name: string; house: string }>,
  signal?: AbortSignal
): Promise<Record<string, ScentoPortrait>> {
  if (items.length === 0) return {};
  const res = await fetch('/api/scento/portraits-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
    signal,
  });
  if (!res.ok) return {};
  const data = (await res.json()) as { portraits?: Record<string, ScentoPortrait> };
  return data.portraits || {};
}

export async function fetchScentoSearch(
  q: string,
  signal?: AbortSignal
): Promise<ScentoSearchResponse | null> {
  if (!q.trim()) return null;
  const params = new URLSearchParams({ q: q.trim() });
  const res = await fetch(`/api/scento/search?${params.toString()}`, { signal });
  if (!res.ok) return null;
  return res.json();
}

export interface AskAdvisorPayload {
  question: string;
  limit?: number | null;
  occasion?: string;
  weather?: string;
  gender?: string;
  excludedNotes?: string[];
  history?: Array<{ role: 'user' | 'advisor'; text: string }>;
  shelfNames: string[];
  wishlistNames: string[];
  compareNames: string[];
  shelfItems?: AdvisorShelfItemContext[];
  nextBuyItems?: AdvisorNextBuyItemContext[];
}

export async function askOlfactoryAdvisor(payload: AskAdvisorPayload): Promise<AskResponse> {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Advisor request failed.');
  }
  return data;
}

export interface AskStreamDonePayload {
  source: 'gemini';
  replyText: string;
  matchedCatalogItems: Fragrance[];
  recommendedNotes: string[];
  followUps: string[];
}

export async function askFragChatStream(
  payload: AskAdvisorPayload,
  callbacks: {
    onMeta?: (meta: { requestedLimit?: number; priceNotice?: string | null }) => void;
    onChunk: (deltaText: string) => void;
    onDone: (done: AskStreamDonePayload) => void;
    signal?: AbortSignal;
  }
): Promise<void> {
  const res = await fetch('/api/ask/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: callbacks.signal,
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errJson.error || `FragAsk returned status ${res.status}.`);
  }

  if (!res.body) {
    throw new Error('Streaming response body is unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedDone = false;

  const processBlock = (rawBlock: string) => {
    const lines = rawBlock.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'meta') {
      callbacks.onMeta?.({
        requestedLimit:
          typeof parsed.requestedLimit === 'number' ? parsed.requestedLimit : undefined,
        priceNotice: typeof parsed.priceNotice === 'string' ? parsed.priceNotice : null,
      });
    } else if (eventName === 'chunk') {
      if (typeof parsed.text === 'string' && parsed.text) {
        callbacks.onChunk(parsed.text);
      }
    } else if (eventName === 'done') {
      receivedDone = true;
      callbacks.onDone({
        source: 'gemini',
        replyText: typeof parsed.replyText === 'string' ? parsed.replyText : '',
        matchedCatalogItems: Array.isArray(parsed.matchedCatalogItems)
          ? (parsed.matchedCatalogItems as Fragrance[])
          : [],
        recommendedNotes: Array.isArray(parsed.recommendedNotes)
          ? (parsed.recommendedNotes as string[])
          : [],
        followUps: Array.isArray(parsed.followUps) ? (parsed.followUps as string[]) : [],
      });
    } else if (eventName === 'error') {
      throw new Error(
        typeof parsed.error === 'string' ? parsed.error : 'FragAsk stream failed.'
      );
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
    let sepIdx = buffer.indexOf('\n\n');
    while (sepIdx !== -1) {
      const block = buffer.slice(0, sepIdx).trim();
      buffer = buffer.slice(sepIdx + 2);
      if (block) processBlock(block);
      sepIdx = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    processBlock(buffer.trim());
  }

  if (!receivedDone && !callbacks.signal?.aborted) {
    callbacks.onDone({
      source: 'gemini',
      replyText: '',
      matchedCatalogItems: [],
      recommendedNotes: [],
      followUps: [],
    });
  }
}

export async function fetchReleaseSyncStatus(signal?: AbortSignal): Promise<ReleaseSyncStatus> {
  const res = await fetch('/api/sync/status', { signal });
  if (!res.ok) {
    throw new Error('Unable to load release sync status.');
  }
  return res.json();
}

export async function triggerAutoBrowserSync(signal?: AbortSignal): Promise<{
  skipped: boolean;
  reason?: string;
  result: ReleaseSyncResult | null;
  status: ReleaseSyncStatus;
}> {
  const res = await fetch('/api/sync/auto-refresh', {
    method: 'POST',
    headers: {
      'X-FragranceLab-Client': '1',
    },
    signal,
  });
  if (!res.ok) {
    throw new Error('Automatic release check failed.');
  }
  return res.json();
}

export async function triggerReleaseSync(
  payload?: {
    mode?: 'auto' | 'houses' | 'scento' | 'rss' | 'query';
    query?: string;
  },
  adminSecret?: string
): Promise<{ result: ReleaseSyncResult; status: ReleaseSyncStatus }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-FragranceLab-Client': '1',
  };
  if (adminSecret?.trim()) {
    headers['X-Admin-Secret'] = adminSecret.trim();
  }
  const res = await fetch('/api/sync/releases', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload || { mode: 'auto' }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Release sync failed.');
  }
  return data;
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  topic: string;
  message: string;
  website?: string;
}): Promise<{ ok: boolean; id: string; receivedAt: string }> {
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-FragranceLab-Client': '1',
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    id?: string;
    receivedAt?: string;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Unable to send message right now.');
  }
  return {
    ok: true,
    id: data.id || '',
    receivedAt: data.receivedAt || new Date().toISOString(),
  };
}

const RASTER_AVATAR_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const MAX_AVATAR_DATA_URL_LENGTH = 250_000;

export function isSafeExternalUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isScentoUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host === 'scento.com' || host.endsWith('.scento.com');
  } catch {
    return rawUrl.toLowerCase().includes('scento.com');
  }
}

export function isPublicSourceUrl(rawUrl: string | null | undefined): boolean {
  return isSafeExternalUrl(rawUrl) && !isScentoUrl(rawUrl);
}

export function isSafeAvatarUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  if (isSafeExternalUrl(rawUrl)) return true;
  if (rawUrl.length > MAX_AVATAR_DATA_URL_LENGTH) return false;
  return RASTER_AVATAR_DATA_URL_REGEX.test(rawUrl);
}
