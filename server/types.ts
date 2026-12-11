export interface FragranceImageRef {
  id: number;
  imageUrl: string;
  sourceType: 'authorized_url' | 'development_reference' | 'admin_import';
  licenseStatus: 'permitted' | 'reference_only' | 'unverified';
  isDevOnly: boolean;
  attribution: string | null;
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

export interface FragranceSummary {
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

export type CatalogCategory = 'all' | 'trending' | 'popular' | 'og' | 'dupe' | 'niche' | 'designer';

export interface CatalogSearchParams {
  q?: string;
  brand?: string;
  perfumer?: string;
  country?: string;
  gender?: string;
  accord?: string;
  note?: string;
  notes?: string[];
  topNotes?: string[];
  middleNotes?: string[];
  baseNotes?: string[];
  category?: CatalogCategory;
  yearMin?: number;
  yearMax?: number;
  minRating?: number;
  minVotes?: number;
  hasImage?: boolean;
  sort?: 'trending' | 'rating_desc' | 'rating_count_desc' | 'year_desc' | 'year_asc' | 'name_asc';
  page: number;
  pageSize: number;
}

export interface DiscoverSectionsResponse {
  trending: FragranceSummary[];
  popular: FragranceSummary[];
  og: FragranceSummary[];
  dupe: FragranceSummary[];
  niche: FragranceSummary[];
  designer: FragranceSummary[];
}

export interface CatalogPageResponse {
  items: FragranceSummary[];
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
}

export interface HouseDirectoryResponse {
  items: HouseDirectoryItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
