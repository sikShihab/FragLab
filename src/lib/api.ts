import type {
  AskResponse,
  CatalogFacets,
  CatalogPageResponse,
  CatalogQueryFilters,
  CatalogStatus,
  DiscoverSectionsResponse,
  Fragrance,
  LivePerfumeFeedResponse,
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

export async function askOlfactoryAdvisor(payload: {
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
}): Promise<AskResponse> {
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
    signal,
  });
  if (!res.ok) {
    throw new Error('Automatic release check failed.');
  }
  return res.json();
}

export async function triggerReleaseSync(payload?: {
  mode?: 'auto' | 'houses' | 'scento' | 'rss' | 'query';
  query?: string;
}): Promise<{ result: ReleaseSyncResult; status: ReleaseSyncStatus }> {
  const res = await fetch('/api/sync/releases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || { mode: 'auto' }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Release sync failed.');
  }
  return data;
}

export function isSafeExternalUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
