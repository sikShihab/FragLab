-- FragranceLab PostgreSQL / Supabase Catalog Schema
-- Supports 69k–140k+ fragrances with server-side full-text search, faceted filtering,
-- canonical Fragrantica external IDs, and separated image reference metadata.

CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  country TEXT,
  fragrance_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fragrances (
  id TEXT PRIMARY KEY,
  external_id BIGINT NOT NULL UNIQUE,
  source_url TEXT NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  brand_id TEXT REFERENCES brands(id) ON DELETE SET NULL,
  brand_name TEXT NOT NULL,
  country TEXT,
  gender TEXT,
  release_year INTEGER,
  rating_value NUMERIC(4, 2),
  rating_count INTEGER NOT NULL DEFAULT 0,
  perfumers TEXT[] NOT NULL DEFAULT '{}',
  main_accords TEXT[] NOT NULL DEFAULT '{}',
  top_notes TEXT[] NOT NULL DEFAULT '{}',
  middle_notes TEXT[] NOT NULL DEFAULT '{}',
  base_notes TEXT[] NOT NULL DEFAULT '{}',
  all_notes TEXT[] NOT NULL DEFAULT '{}',
  description TEXT,
  source_datasets TEXT[] NOT NULL DEFAULT '{}',
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(brand_name, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(main_accords, ' '), '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(all_notes, ' '), '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(perfumers, ' '), '')), 'C')
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Separate image reference metadata table (never mixed into fragrance core metadata)
CREATE TABLE IF NOT EXISTS fragrance_images (
  id BIGSERIAL PRIMARY KEY,
  fragrance_id TEXT NOT NULL REFERENCES fragrances(id) ON DELETE CASCADE,
  external_id BIGINT NOT NULL,
  image_url TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'development_reference'
    CHECK (source_type IN ('authorized_url', 'development_reference', 'admin_import')),
  license_status TEXT NOT NULL DEFAULT 'reference_only'
    CHECK (license_status IN ('permitted', 'reference_only', 'unverified')),
  is_dev_only BOOLEAN NOT NULL DEFAULT TRUE,
  attribution TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (fragrance_id, image_url)
);

CREATE TABLE IF NOT EXISTS catalog_import_runs (
  id BIGSERIAL PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  source_files TEXT[] NOT NULL DEFAULT '{}',
  source_rows INTEGER NOT NULL DEFAULT 0,
  imported_fragrances INTEGER NOT NULL DEFAULT 0,
  updated_records INTEGER NOT NULL DEFAULT 0,
  skipped_rows INTEGER NOT NULL DEFAULT 0,
  duplicate_ids INTEGER NOT NULL DEFAULT 0,
  invalid_urls INTEGER NOT NULL DEFAULT 0,
  image_references INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'completed', 'failed')),
  error_message TEXT
);

-- Indexes for fast server-side pagination, search, and faceted filtering
CREATE INDEX IF NOT EXISTS idx_fragrances_search_vector ON fragrances USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_fragrances_main_accords ON fragrances USING GIN (main_accords);
CREATE INDEX IF NOT EXISTS idx_fragrances_all_notes ON fragrances USING GIN (all_notes);
CREATE INDEX IF NOT EXISTS idx_fragrances_perfumers ON fragrances USING GIN (perfumers);
CREATE INDEX IF NOT EXISTS idx_fragrances_brand_id ON fragrances (brand_id);
CREATE INDEX IF NOT EXISTS idx_fragrances_brand_name_lower ON fragrances (lower(brand_name));
CREATE INDEX IF NOT EXISTS idx_fragrances_gender_lower ON fragrances (lower(gender));
CREATE INDEX IF NOT EXISTS idx_fragrances_release_year ON fragrances (release_year);
CREATE INDEX IF NOT EXISTS idx_fragrances_rating_value ON fragrances (rating_value DESC NULLS LAST, rating_count DESC);
CREATE INDEX IF NOT EXISTS idx_fragrances_rating_count ON fragrances (rating_count DESC);
CREATE INDEX IF NOT EXISTS idx_fragrances_name_lower ON fragrances (lower(name));
CREATE INDEX IF NOT EXISTS idx_fragrance_images_fragrance_id ON fragrance_images (fragrance_id);
CREATE INDEX IF NOT EXISTS idx_fragrance_images_external_id ON fragrance_images (external_id);
CREATE INDEX IF NOT EXISTS idx_brands_name_lower ON brands (lower(name));

-- Supabase Row Level Security (public read, service_role write)
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE fragrances ENABLE ROW LEVEL SECURITY;
ALTER TABLE fragrance_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_import_runs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'brands' AND policyname = 'Public read brands'
  ) THEN
    CREATE POLICY "Public read brands" ON brands FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'fragrances' AND policyname = 'Public read fragrances'
  ) THEN
    CREATE POLICY "Public read fragrances" ON fragrances FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'fragrance_images' AND policyname = 'Public read permitted images'
  ) THEN
    CREATE POLICY "Public read permitted images" ON fragrance_images
      FOR SELECT USING (license_status = 'permitted' OR is_dev_only = true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'catalog_import_runs' AND policyname = 'Public read import runs'
  ) THEN
    CREATE POLICY "Public read import runs" ON catalog_import_runs FOR SELECT USING (true);
  END IF;
END $$;
