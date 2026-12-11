export interface FragranceImageRef {
  id: number;
  imageUrl: string;
  sourceType: 'authorized_url' | 'development_reference' | 'admin_import';
  licenseStatus: 'permitted' | 'reference_only' | 'unverified';
  isDevOnly: boolean;
  attribution: string | null;
}

export interface FragranceRelationLink {
  id: string;
  name: string;
  brandName: string;
  relation: string;
}

export interface FragranceClassification {
  tier: 'niche' | 'designer' | 'dupe' | 'atelier';
  isPopular: boolean;
  isTrending: boolean;
  isOg: boolean;
  isDupe: boolean;
  inspiredBy?: FragranceRelationLink;
  dupes?: FragranceRelationLink[];
}

export interface Fragrance {
  id: string;
  externalId: number;
  sourceUrl: string;
  slug: string;
  name: string;
  brandId: string | null;
  brandName: string;
  country: string | null;
  gender: string;
  releaseYear: number | null;
  ratingValue: number | null;
  ratingCount: number;
  perfumers: string[];
  mainAccords: string[];
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  allNotes: string[];
  description: string | null;
  sourceDatasets: string[];
  image: FragranceImageRef | null;
  scento?: ScentoPortrait | null;
  classification?: FragranceClassification;
}

export interface CatalogStatus {
  configured: boolean;
  connected: boolean;
  schemaReady: boolean;
  ready: boolean;
  status: 'database_unconfigured' | 'connection_error' | 'schema_missing' | 'catalog_empty' | 'incomplete_import' | 'ready';
  message: string;
  provider: 'postgres' | 'supabase' | 'sqlite' | 'none';
  totalFragrances: number;
  totalBrands: number;
  totalImageReferences: number;
  allowDevReferenceImages: boolean;
  lastImportRun: {
    id: number;
    completedAt: string | null;
    sourceFiles: string[];
    sourceRows: number;
    importedFragrances: number;
    updatedRecords: number;
    skippedRows: number;
    duplicateIds: number;
    invalidUrls: number;
    imageReferences: number;
    status: string;
  } | null;
}

export interface CatalogPageResponse {
  items: Fragrance[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  status: CatalogStatus;
}

export interface CatalogFacets {
  brands: { name: string; count: number }[];
  perfumers: { name: string; count: number }[];
  countries: { name: string; count: number }[];
  genders: { name: string; count: number }[];
  accords: { name: string; count: number }[];
  notes: { name: string; count: number }[];
  pyramidNotes?: {
    top: { name: string; count: number }[];
    heart: { name: string; count: number }[];
    base: { name: string; count: number }[];
  };
  yearRange: { min: number | null; max: number | null };
}

export type CatalogCategory = 'all' | 'trending' | 'popular' | 'og' | 'dupe' | 'niche' | 'designer';

export interface DiscoverSectionsResponse {
  trending: Fragrance[];
  popular: Fragrance[];
  og: Fragrance[];
  dupe: Fragrance[];
  niche: Fragrance[];
  designer: Fragrance[];
}

export interface CatalogQueryFilters {
  q: string;
  brand: string;
  perfumer: string;
  country: string;
  gender: string;
  accord: string;
  note: string;
  notes: string[];
  topNotes?: string[];
  middleNotes?: string[];
  baseNotes?: string[];
  category: CatalogCategory;
  yearMin: string;
  yearMax: string;
  minRating: string;
  minVotes: string;
  hasImage: boolean;
  sort: 'trending' | 'rating_count_desc' | 'rating_desc' | 'year_desc' | 'year_asc' | 'name_asc';
  page: number;
  pageSize: number;
}

export type EnvironmentKey =
  | 'discover'
  | 'my_world'
  | 'intelligence'
  | 'concierge'
  | 'account';

export type AppView =
  | 'home'
  | 'catalog'
  | 'discovery'
  | 'stories'
  | 'dashboard'
  | 'shelf'
  | 'wishlist'
  | 'journal'
  | 'profile'
  | 'compare'
  | 'fingerprint'
  | 'deals'
  | 'analytics'
  | 'ask'
  | 'finder'
  | 'perfumers'
  | 'houses'
  | 'about'
  | 'account'
  | 'login';

export type NextBuyPriority = 'Must Buy Next' | 'Shortlist' | 'Sample First';

export interface WishlistEntry {
  fragrance: Fragrance;
  note: string;
  priority?: NextBuyPriority;
  targetFormat?: 'Full Bottle' | 'Decant' | 'Sample';
  addedAt: string;
}

export interface ShelfEntry {
  fragrance: Fragrance;
  format: 'Full Bottle' | 'Decant' | 'Sample';
  personalRating: number | null;
  occasion: string;
  batchCode?: string;
  wearNotes?: string;
  shelfName?: string;
  wearCount?: number;
  wearLog?: string[];
  addedAt: string;
}

export type AuthMode = 'supabase' | 'local';

export interface AuthUser {
  id: string;
  email: string;
  phone?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  phone: string | null;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  preferredClimate: string | null;
  favoriteFamilies: string[];
  avatarUrl: string | null;
  updatedAt: string;
}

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
  providerMode?: 'public_scraper' | 'scraper_and_gemini' | 'gemini';
  status: 'ok' | 'unavailable' | 'error';
  message: string | null;
  fetchedAt: string;
  cached: boolean;
  trendingNow: LivePerfumeEntry[];
  newReleases: LivePerfumeEntry[];
  news: LivePerfumeNewsItem[];
  sources: LiveGroundingSource[];
}

export interface SemanticMatchItem {
  fragrance: Fragrance;
  similarity: number;
  matchPercent: number;
}

export interface SemanticSearchResponse {
  status: 'ok' | 'unavailable' | 'error';
  configured: boolean;
  query: string | null;
  mediaIncluded: boolean;
  message: string | null;
  matches: SemanticMatchItem[];
}

export interface UserFragranceEntryRecord {
  id?: string;
  userId: string;
  fragranceId: string;
  category: 'owned' | 'decant' | 'wishlist';
  format: 'Full Bottle' | 'Decant' | 'Sample';
  shelfName: string;
  batchCode: string | null;
  wearNotes: string | null;
  personalRating: number | null;
  wearCount: number;
  wearLog: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface AskHistoryTurn {
  role: 'user' | 'advisor';
  text: string;
}

export interface AdvisorShelfItemContext {
  id: string;
  name: string;
  brandName: string;
  format?: string;
  shelfName?: string;
  mainAccords?: string[];
  allNotes?: string[];
  personalRating?: number | null;
  wearCount?: number;
  wearNotes?: string | null;
}

export interface AdvisorNextBuyItemContext {
  id: string;
  name: string;
  brandName: string;
  priority?: string;
  targetFormat?: string;
  note?: string | null;
  mainAccords?: string[];
  allNotes?: string[];
}

export interface AskResponse {
  source?: 'gemini' | 'archive';
  aiConfigured?: boolean;
  notice?: string | null;
  requestedLimit?: number;
  appliedFilters?: {
    gender: string;
    accords: string[];
    notes: string[];
    excludedNotes: string[];
    yearMin: number | null;
  };
  priceNotice?: string | null;
  answer: {
    summary: string;
    recommendedNotes: string[];
    suggestions: {
      name: string;
      brand: string;
      rationale: string;
      searchQuery: string;
    }[];
  };
  matchedCatalogItems: Fragrance[];
}

export interface ScentoPortrait {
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

export interface ScentoSearchMatch {
  name: string;
  house: string;
  family: string | null;
  slug: string;
  page: string;
}

export interface ScentoSearchResponse {
  query: string;
  lede: string;
  total: number;
  matches: ScentoSearchMatch[];
}

export interface ReleaseSyncResult {
  startedAt: string;
  completedAt: string;
  durationMs?: number;
  mode: string;
  imported: number;
  enriched: number;
  imagesAdded: number;
  checkedSources: string[];
  sourceErrors?: Array<{ source: string; message: string }>;
  addedSamples: { name: string; brandName: string; releaseYear: number | null }[];
  totalFragrances: number;
  totalBrands: number;
}

export interface ReleaseSyncStatus {
  autoSyncEnabled: boolean;
  intervalHours: number;
  running: boolean;
  lastSyncAt: string | null;
  lastAttemptAt?: string | null;
  lastError?: string | null;
  lastResult: ReleaseSyncResult | null;
  recent2025PlusCount: number;
}

export interface DirectoryFragrancePreview {
  id: string;
  name: string;
  brandName: string;
  releaseYear: number | null;
  ratingValue: number | null;
  image: FragranceImageRef | null;
}

export interface PerfumerDirectoryItem {
  name: string;
  fragranceCount: number;
  avgRating: number | null;
  topAccords: string[];
  topBrands: string[];
  firstYear: number | null;
  lastYear: number | null;
  previews: DirectoryFragrancePreview[];
  imageUrl?: string | null;
  imageSource?: string | null;
}

export interface PerfumerDirectoryResponse {
  items: PerfumerDirectoryItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface HouseDirectoryItem {
  name: string;
  fragranceCount: number;
  country: string | null;
  tier: 'niche' | 'designer' | 'dupe' | 'atelier';
  avgRating: number | null;
  topAccords: string[];
  topPerfumers: string[];
  firstYear: number | null;
  lastYear: number | null;
  previews: DirectoryFragrancePreview[];
  imageUrl?: string | null;
  imageSource?: string | null;
}

export interface HouseDirectoryResponse {
  items: HouseDirectoryItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
