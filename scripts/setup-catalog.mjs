import process from 'node:process';
import { runMigrations } from './run-migrations.mjs';
import { runImport } from './import-csv-catalog.mjs';

async function setupCatalog() {
  console.log('Step 1/2: Applying PostgreSQL schema migrations...');
  await runMigrations();

  console.log('Step 2/2: Running idempotent CSV catalog import...');
  await runImport(process.argv.slice(2));
}

setupCatalog().catch((err) => {
  console.error('\nSetup failed:', err.message);
  process.exit(1);
});
