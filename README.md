# FragranceLab

**FragranceLab** is a full-stack fragrance discovery and catalog application for exploring perfume houses, scents, accords, notes, perfumers, and releases.

It combines a searchable PostgreSQL/Supabase-backed catalog with a React interface, personal collections, fragrance comparison, an olfactory advisor, and optional Gemini-powered assistance.

## Highlights

- Search and filter thousands of fragrance records by name, brand, gender, year, accord, note, and concentration
- Browse editorial stories, accord collections, trending releases, and detailed fragrance profiles
- Compare fragrances side by side and view shared or contrasting accords and notes
- Build a personal shelf and wishlist, log wears, and track collection analytics
- Discover scents through semantic matching and an AI olfactory advisor
- Import fragrance catalog data from CSV files with idempotent deduplication
- Run locally with SQLite when no remote database is configured
- Authenticate and synchronize personal collections with Supabase

## Technology

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Motion, Recharts
- **Server:** Express, TypeScript/TSX
- **Database:** PostgreSQL or Supabase, with an automatic local SQLite fallback
- **Authentication:** Supabase Auth
- **AI:** Google Gemini through `@google/genai`
- **Data import:** Node.js CSV tooling with encoding and delimiter detection

## Project Structure

```text
src/                 React application, views, hooks, components, and types
server/              Express routes, database access, auth, and services
scripts/             Catalog migration and CSV import utilities
supabase/migrations/ PostgreSQL/Supabase schema migrations
public/              Static assets
data/                Optional catalog and import data
 tests/              Node.js tests
```

There is a small formatting typo in the project tree? The test entry must start with `tests/`, not ` tests/`. Correct it below.

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

At minimum, the app can start without remote credentials and use the bundled/local CSV workflow to create a SQLite catalog. Configure additional integrations as needed:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase service key |
| `VITE_SUPABASE_URL` | Browser-side Supabase URL |
| `VITE_SUPABASE_ANON_KEY` | Browser-side Supabase anonymous key |
| `GEMINI_API_KEY` | Server-side Gemini API key for olfactory advice |
| `APP_URL` | Public URL of the deployed application |
| `ALLOW_DEV_REFERENCE_IMAGES` | Enables development-only reference image URLs |

Only browser-prefixed variables and public Supabase configuration should be exposed to client code. Never commit service-role keys or API secrets.

### 3. Start the application

```bash
npm run dev
```

Open `http://localhost:3000`. The server provides both the Express API and Vite development middleware.

For a production build:

```bash
npm run build
npm start
```

## Catalog Setup

FragranceLab supports both a remote PostgreSQL/Supabase database and a local SQLite catalog fallback.

Place source CSV files in the project root or `data/` directory:

```text
fra_perfumes.csv
fra_cleaned.csv
```

Then apply the schema and import the catalog:

```bash
npm run setup:catalog
```

The setup command:

1. Applies the migrations in `supabase/migrations/`
2. Detects CSV encodings and delimiters
3. Parses quoted fields, decimal formats, and Markdown-style exports
4. Merges duplicate fragrance IDs across source files
5. Upserts brands, fragrances, notes, accords, perfumers, ratings, and image references

For separate database operations:

```bash
npm run db:migrate
npm run db:import
```

These operations are intended to be rerunnable. Existing catalog records are updated rather than duplicated.

## Optional Image Imports

Authorized or development-only reference images can be imported through the CLI:

```bash
node scripts/import-csv-catalog.mjs --images-json=data/images.json
```

Image records are stored separately with source, license status, and development-only flags. Development reference URLs are not treated as commercially cleared image assets.

## Validation

Run the Node test suite:

```bash
npm test
```

Run only the catalog CSV importer tests:

```bash
npm run test:csv
```

Check TypeScript types:

```bash
npm run lint
```

Create a production bundle:

```bash
npm run build
```

## API Configuration Notes

- `/api/catalog` routes read and filter fragrance records
- Supabase is optional for catalog browsing but required for authenticated collection synchronization
- Gemini assistance requires `GEMINI_API_KEY`
- When remote database configuration is absent, the server attempts to index supplied CSV data into the local SQLite database

## Development Notes

- Do not commit `.env.local`, database credentials, Supabase service-role keys, or Gemini keys
- Reference-image URLs and catalog data may have source or licensing restrictions
- Live database counts should be queried rather than hardcoded because local and remote catalogs may contain different datasets

## Contributing

Contributions are welcome. Please open an issue before substantial feature work, keep changes focused, and run the available tests and type checks before submitting a pull request.

## License

No license is currently specified by this repository. Review the repository owner's terms before reuse or redistribution.
