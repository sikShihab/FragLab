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

export interface CatalogSearchParams {
  q?: string;
  brand?: string;
  perfumer?: string;
  country?: string;
  gender?: string;
  accord?: string;
  note?: string;
  notes?: string[];
  yearMin?: number;
  yearMax?: number;
  minRating?: number;
  minVotes?: number;
  hasImage?: boolean;
  sort?: 'rating_desc' | 'rating_count_desc' | 'year_desc' | 'year_asc' | 'name_asc';
  page: number;
  pageSize: number;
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
  yearRange: { min: number | null; max: number | null };
}
