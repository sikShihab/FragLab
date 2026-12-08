-- Ensure PostgreSQL schema aligns with SQLite scento_json portrait enrichment
ALTER TABLE fragrances ADD COLUMN IF NOT EXISTS scento_json JSONB;
