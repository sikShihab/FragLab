# FragranceLab

An editorial fragrance encyclopedia, olfactory archive, and server-paginated catalog powered by PostgreSQL / Supabase, Vite + React, Express, and Gemini (`@google/genai`).

## Environment Configuration

Copy `.env.example` to `.env.local` (never commit `.env.local` or any secrets):

```env
GEMINI_API_KEY=
APP_URL=
DATABASE_URL=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
ALLOW_DEV_REFERENCE_IMAGES=false
```

- **Browser-only variables**: Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are safe for client code.
- **Server-only variables**: `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY` remain strictly on the server and in CLI import scripts.

## Setup & Catalog Import

Place `fra_perfumes.csv` and `fra_cleaned.csv` in the project root (or in `./data/`), then run the idempotent setup command:

```bash
npm run setup:catalog
```

This single command:
1. Applies `supabase/migrations/001_fragrancelab_schema.sql` to your PostgreSQL / Supabase database.
2. Detects UTF-8 / Windows-1252 encoding, comma / semicolon delimiters, quoted commas, embedded newlines, decimal commas/periods, and Markdown table exports across both CSV files.
3. Upserts brands, fragrance records, notes, accords, perfumers, ratings, and separated `fragrance_images` reference rows keyed by Fragrantica's numeric ID (`external_id`).
4. Prints a summary of source rows, imported fragrances, updated records, skipped rows, duplicate IDs merged, invalid URLs, image references, and total database count.

Rerunning `npm run setup:catalog` or `npm run db:import` is completely idempotent and updates existing records without creating duplicates.

### Admin-Only Image Reference Import (Optional)

Manual JSON image importing is intentionally omitted from the public catalog UI. Administrators can import authorized or development-reference image URLs via CLI:

```bash
node scripts/import-csv-catalog.mjs --images-json=data/images.json
```

Image metadata is stored separately in `fragrance_images` with explicit `source_type`, `license_status`, and `is_dev_only` flags. Development reference URLs are never labeled as commercially cleared photography; fragrances without usable images display a designed **Image unavailable** frame.

## Why the Catalog May Contain Fewer Than 140k Rows

If your imported database count is around ~69k (or another number below 140k), that reflects the exact unique valid records present in the supplied source files:

- `fra_perfumes.csv` and `fra_cleaned.csv` overlap substantially on shared Fragrantica numeric IDs. Because the importer deduplicates and merges enrichment records by `external_id`, overlapping entries enrich existing fragrances rather than creating duplicate rows.
- Rows missing a valid Fragrantica numeric URL ID or required name/brand fields are counted under `skippedRows` / `invalidUrls` rather than inserted as corrupt entries.
- FragranceLab always displays the exact live `COUNT(*)` from PostgreSQL rather than a hardcoded claim.

## Validation & Development

Run the CSV parser and importer unit tests:

```bash
npm run test:csv
```

Verify TypeScript types and production build:

```bash
npm run lint
npm run build
```

Start the full-stack server on port 3000:

```bash
npm run dev
```
