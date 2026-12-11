import { useCallback, useEffect, useReducer, useRef } from 'react';
import { toast } from 'sonner';
import {
  fetchCatalogFacets,
  fetchCatalogPage,
  fetchCatalogStatus,
  fetchScentoPortraitsBatch,
  fetchScentoSearch,
  triggerAutoBrowserSync,
} from '../lib/api';
import type {
  AppView,
  CatalogCategory,
  CatalogFacets,
  CatalogQueryFilters,
  CatalogStatus,
  Fragrance,
  ScentoPortrait,
  ScentoSearchResponse,
} from '../types/fragrance';

export const ARCHIVE_PAGE_SIZE_OPTIONS = [12, 24, 36, 48, 60, 96] as const;
const ARCHIVE_PAGE_SIZE_STORAGE_KEY = 'fragrancelab_archive_page_size';

function readSavedPageSize(): number {
  if (typeof window === 'undefined') return 24;
  try {
    const raw = window.localStorage.getItem(ARCHIVE_PAGE_SIZE_STORAGE_KEY);
    if (!raw) return 24;
    const parsed = Number.parseInt(raw, 10);
    if (
      Number.isFinite(parsed) &&
      (ARCHIVE_PAGE_SIZE_OPTIONS as readonly number[]).includes(parsed)
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 24;
}

export const DEFAULT_CATALOG_FILTERS: CatalogQueryFilters = {
  q: '',
  brand: '',
  perfumer: '',
  country: '',
  gender: 'all',
  category: 'all',
  accord: '',
  note: '',
  notes: [],
  topNotes: [],
  middleNotes: [],
  baseNotes: [],
  yearMin: '',
  yearMax: '',
  minRating: '',
  minVotes: '',
  hasImage: false,
  sort: 'rating_count_desc',
  page: 1,
  pageSize: 24,
};

export const EMPTY_CATALOG_FACETS: CatalogFacets = {
  brands: [],
  perfumers: [],
  countries: [],
  genders: [],
  accords: [],
  notes: [],
  yearRange: { min: null, max: null },
};

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: unknown }).name;
  return name === 'AbortError';
}

export function buildCatalogRequestKey(
  filters: CatalogQueryFilters,
  effectiveQuery: string,
  syncRefreshSeq: number
): string {
  return JSON.stringify({
    q: effectiveQuery.trim(),
    brand: filters.brand,
    perfumer: filters.perfumer,
    country: filters.country,
    gender: filters.gender,
    category: filters.category,
    accord: filters.accord,
    note: filters.note,
    notes: filters.notes,
    topNotes: filters.topNotes,
    middleNotes: filters.middleNotes,
    baseNotes: filters.baseNotes,
    yearMin: filters.yearMin,
    yearMax: filters.yearMax,
    minRating: filters.minRating,
    minVotes: filters.minVotes,
    hasImage: filters.hasImage,
    sort: filters.sort,
    page: filters.page,
    pageSize: filters.pageSize,
    syncRefreshSeq,
  });
}

interface CatalogControllerState {
  filters: CatalogQueryFilters;
  debouncedQuery: string;
  items: Fragrance[];
  total: number;
  totalPages: number;
  status: CatalogStatus | null;
  facets: CatalogFacets;
  loadingCatalog: boolean;
  loadingStatus: boolean;
  catalogError: string | null;
  syncRefreshSeq: number;
  scentoById: Record<string, ScentoPortrait>;
  scentoSearch: ScentoSearchResponse | null;
}

type CatalogAction =
  | { type: 'PATCH_FILTERS'; patch: Partial<CatalogQueryFilters> }
  | { type: 'COMMIT_FILTERS'; filters: CatalogQueryFilters; immediateQuery?: string }
  | { type: 'RESET_FILTERS' }
  | { type: 'SET_DEBOUNCED_QUERY'; query: string }
  | { type: 'STATUS_START' }
  | { type: 'STATUS_SUCCESS'; status: CatalogStatus; facets: CatalogFacets }
  | { type: 'STATUS_END' }
  | { type: 'CATALOG_START' }
  | {
      type: 'CATALOG_SUCCESS';
      items: Fragrance[];
      total: number;
      totalPages: number;
      status: CatalogStatus;
    }
  | { type: 'CATALOG_ERROR'; error: string }
  | { type: 'CATALOG_ABORTED' }
  | { type: 'INCREMENT_SYNC_SEQ' }
  | { type: 'MERGE_SCENTO_PORTRAITS'; portraits: Record<string, ScentoPortrait> }
  | { type: 'SET_SCENTO_SEARCH'; search: ScentoSearchResponse | null };

const INITIAL_STATE: CatalogControllerState = {
  filters: DEFAULT_CATALOG_FILTERS,
  debouncedQuery: '',
  items: [],
  total: 0,
  totalPages: 0,
  status: null,
  facets: EMPTY_CATALOG_FACETS,
  loadingCatalog: false,
  loadingStatus: false,
  catalogError: null,
  syncRefreshSeq: 0,
  scentoById: {},
  scentoSearch: null,
};

function catalogReducer(
  state: CatalogControllerState,
  action: CatalogAction
): CatalogControllerState {
  switch (action.type) {
    case 'PATCH_FILTERS':
      return {
        ...state,
        filters: { ...state.filters, ...action.patch },
      };
    case 'COMMIT_FILTERS':
      return {
        ...state,
        filters: action.filters,
        debouncedQuery:
          action.immediateQuery !== undefined ? action.immediateQuery : state.debouncedQuery,
      };
    case 'RESET_FILTERS':
      return {
        ...state,
        filters: { ...DEFAULT_CATALOG_FILTERS, pageSize: state.filters.pageSize },
        debouncedQuery: '',
      };
    case 'SET_DEBOUNCED_QUERY':
      if (state.debouncedQuery === action.query) return state;
      return { ...state, debouncedQuery: action.query };
    case 'STATUS_START':
      return { ...state, loadingStatus: true };
    case 'STATUS_SUCCESS':
      return {
        ...state,
        status: action.status,
        facets: action.facets,
        loadingStatus: false,
      };
    case 'STATUS_END':
      return { ...state, loadingStatus: false };
    case 'CATALOG_START':
      return { ...state, loadingCatalog: true, catalogError: null };
    case 'CATALOG_SUCCESS':
      return {
        ...state,
        items: action.items,
        total: action.total,
        totalPages: action.totalPages,
        status: action.status,
        loadingCatalog: false,
        catalogError: null,
      };
    case 'CATALOG_ERROR':
      return {
        ...state,
        loadingCatalog: false,
        catalogError: action.error,
      };
    case 'CATALOG_ABORTED':
      return {
        ...state,
        loadingCatalog: false,
      };
    case 'INCREMENT_SYNC_SEQ':
      return {
        ...state,
        syncRefreshSeq: state.syncRefreshSeq + 1,
      };
    case 'MERGE_SCENTO_PORTRAITS':
      return {
        ...state,
        scentoById: { ...state.scentoById, ...action.portraits },
      };
    case 'SET_SCENTO_SEARCH':
      return {
        ...state,
        scentoSearch: action.search,
      };
    default:
      return state;
  }
}

export function useCatalogController(activeView: AppView) {
  const [state, dispatch] = useReducer(catalogReducer, INITIAL_STATE, (base) => ({
    ...base,
    filters: {
      ...base.filters,
      pageSize: readSavedPageSize(),
    },
  }));

  useEffect(() => {
    try {
      window.localStorage.setItem(ARCHIVE_PAGE_SIZE_STORAGE_KEY, String(state.filters.pageSize));
    } catch {
      // ignore storage errors
    }
  }, [state.filters.pageSize]);

  const statusAbortRef = useRef<AbortController | null>(null);
  const catalogAbortRef = useRef<AbortController | null>(null);
  const scentoBatchAbortRef = useRef<AbortController | null>(null);
  const scentoSearchAbortRef = useRef<AbortController | null>(null);

  const lastCatalogKeyRef = useRef<string | null>(null);
  const lastScentoQueryRef = useRef<string | null>(null);
  const requestedScentoIdsRef = useRef<Set<string>>(new Set());
  const scentoByIdRef = useRef<Record<string, ScentoPortrait>>(state.scentoById);
  scentoByIdRef.current = state.scentoById;

  // Debounce text search only when filter text diverges from debouncedQuery
  useEffect(() => {
    if (state.filters.q === state.debouncedQuery) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'SET_DEBOUNCED_QUERY', query: state.filters.q });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [state.filters.q, state.debouncedQuery]);

  const refreshStatusAndFacets = useCallback(async () => {
    statusAbortRef.current?.abort();
    const controller = new AbortController();
    statusAbortRef.current = controller;

    dispatch({ type: 'STATUS_START' });
    try {
      const [nextStatus, nextFacets] = await Promise.all([
        fetchCatalogStatus(controller.signal),
        fetchCatalogFacets(controller.signal).catch((err) => {
          if (isAbortError(err)) throw err;
          return EMPTY_CATALOG_FACETS;
        }),
      ]);
      if (!controller.signal.aborted) {
        dispatch({ type: 'STATUS_SUCCESS', status: nextStatus, facets: nextFacets });
      }
    } catch (err) {
      if (!controller.signal.aborted && !isAbortError(err)) {
        dispatch({ type: 'STATUS_END' });
      }
    } finally {
      if (statusAbortRef.current === controller) {
        statusAbortRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    refreshStatusAndFacets();
    return () => {
      statusAbortRef.current?.abort();
    };
  }, [refreshStatusAndFacets]);

  // Automatic background sync on browser load/refresh
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      triggerAutoBrowserSync(controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          const added = res.result?.imported ?? 0;
          if (added > 0) {
            requestedScentoIdsRef.current.clear();
            lastCatalogKeyRef.current = null;
            refreshStatusAndFacets();
            dispatch({ type: 'INCREMENT_SYNC_SEQ' });
            toast.success(
              `Added ${added} new ${added === 1 ? 'release' : 'releases'} to archive`
            );
          }
        })
        .catch((err) => {
          if (isAbortError(err)) return;
        });
    }, 600);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [refreshStatusAndFacets]);

  // Load catalog page only for views that consume catalog items, avoiding redundant refetches on tab switching
  const catalogViewActive = activeView === 'catalog' || activeView === 'fingerprint';
  const requestKey = buildCatalogRequestKey(
    state.filters,
    state.debouncedQuery,
    state.syncRefreshSeq
  );

  useEffect(() => {
    if (!catalogViewActive) return;
    if (lastCatalogKeyRef.current === requestKey) return;

    catalogAbortRef.current?.abort();
    const controller = new AbortController();
    catalogAbortRef.current = controller;

    dispatch({ type: 'CATALOG_START' });

    fetchCatalogPage({ ...state.filters, q: state.debouncedQuery }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        lastCatalogKeyRef.current = requestKey;
        dispatch({
          type: 'CATALOG_SUCCESS',
          items: res.items,
          total: res.total,
          totalPages: res.totalPages,
          status: res.status,
        });
      })
      .catch((err) => {
        if (controller.signal.aborted || isAbortError(err)) {
          dispatch({ type: 'CATALOG_ABORTED' });
          return;
        }
        dispatch({
          type: 'CATALOG_ERROR',
          error: err instanceof Error ? err.message : 'Unable to load catalog.',
        });
      })
      .finally(() => {
        if (catalogAbortRef.current === controller) {
          catalogAbortRef.current = null;
        }
      });

    return () => {
      controller.abort();
    };
  }, [catalogViewActive, requestKey, state.filters, state.debouncedQuery]);

  // Scento portrait batch enrichment: deduplicated by fragrance ID
  useEffect(() => {
    if (activeView !== 'catalog' || state.items.length === 0) return;

    const candidates = state.items.filter(
      (item) =>
        !item.scento &&
        !scentoByIdRef.current[item.id] &&
        !requestedScentoIdsRef.current.has(item.id)
    );
    if (candidates.length === 0) return;

    scentoBatchAbortRef.current?.abort();
    const controller = new AbortController();
    scentoBatchAbortRef.current = controller;

    candidates.forEach((c) => requestedScentoIdsRef.current.add(c.id));

    fetchScentoPortraitsBatch(
      candidates.map((item) => ({
        id: item.id,
        name: item.name,
        house: item.brandName,
      })),
      controller.signal
    )
      .then((portraits) => {
        if (!controller.signal.aborted && Object.keys(portraits).length > 0) {
          dispatch({ type: 'MERGE_SCENTO_PORTRAITS', portraits });
        }
      })
      .catch((err) => {
        if (!isAbortError(err)) {
          candidates.forEach((c) => requestedScentoIdsRef.current.delete(c.id));
        }
      })
      .finally(() => {
        if (scentoBatchAbortRef.current === controller) {
          scentoBatchAbortRef.current = null;
        }
      });

    return () => {
      controller.abort();
    };
  }, [activeView, state.items]);

  // Scento search supplement: deduplicated by normalized query
  useEffect(() => {
    if (activeView !== 'catalog') return;
    const q = state.debouncedQuery.trim();
    if (q.length < 2) {
      if (state.scentoSearch !== null) {
        lastScentoQueryRef.current = null;
        dispatch({ type: 'SET_SCENTO_SEARCH', search: null });
      }
      return;
    }

    if (lastScentoQueryRef.current === q) return;

    scentoSearchAbortRef.current?.abort();
    const controller = new AbortController();
    scentoSearchAbortRef.current = controller;

    fetchScentoSearch(q, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          lastScentoQueryRef.current = q;
          dispatch({ type: 'SET_SCENTO_SEARCH', search: res });
        }
      })
      .catch((err) => {
        if (isAbortError(err)) return;
      })
      .finally(() => {
        if (scentoSearchAbortRef.current === controller) {
          scentoSearchAbortRef.current = null;
        }
      });

    return () => {
      controller.abort();
    };
  }, [activeView, state.debouncedQuery, state.scentoSearch]);

  const setFiltersPatch = useCallback((patch: Partial<CatalogQueryFilters>) => {
    dispatch({ type: 'PATCH_FILTERS', patch });
  }, []);

  const commitFilters = useCallback(
    (filters: CatalogQueryFilters, immediateQuery?: string) => {
      dispatch({ type: 'COMMIT_FILTERS', filters, immediateQuery });
    },
    []
  );

  const resetFilters = useCallback(() => {
    dispatch({ type: 'RESET_FILTERS' });
  }, []);

  const applyPresetCategory = useCallback(
    (category: CatalogCategory) => {
      dispatch({
        type: 'COMMIT_FILTERS',
        filters: {
          ...DEFAULT_CATALOG_FILTERS,
          category,
          sort: category === 'trending' ? 'trending' : 'rating_count_desc',
          page: 1,
          pageSize: state.filters.pageSize,
        },
        immediateQuery: '',
      });
    },
    [state.filters.pageSize]
  );

  const retryCatalog = useCallback(() => {
    lastCatalogKeyRef.current = null;
    dispatch({ type: 'INCREMENT_SYNC_SEQ' });
  }, []);

  return {
    ...state,
    isCatalogBusy: state.loadingCatalog || state.loadingStatus,
    refreshStatusAndFacets,
    setFiltersPatch,
    commitFilters,
    resetFilters,
    applyPresetCategory,
    retryCatalog,
  };
}
