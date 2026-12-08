import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { importCatalogToSqlite, isSqliteReady } from './scripts/lib/sqlite-catalog.mjs';
import { verifyDatabaseStartup } from './server/db.js';
import { askRouter } from './server/routes/ask.js';
import { authRouter } from './server/routes/auth.js';
import { catalogRouter } from './server/routes/catalog.js';
import { scentoRouter } from './server/routes/scento.js';
import { syncRouter } from './server/routes/sync.js';
import { startAutoReleaseScheduler } from './server/services/release-sync.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

const PORT = Number.parseInt(process.env.PORT || '3000', 10);

async function ensureLocalCatalogIfNeeded() {
  const hasRemoteDb = Boolean(
    process.env.DATABASE_URL || (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
  if (!hasRemoteDb && !isSqliteReady()) {
    console.log('No remote DATABASE_URL configured; indexing supplied CSV files into local SQLite...');
    const { setLocalCatalogIndexing } = await import('./server/db.js');
    setLocalCatalogIndexing(true);
    try {
      await importCatalogToSqlite();
    } catch (err) {
      console.warn('Automatic local CSV indexing skipped:', err instanceof Error ? err.message : err);
    } finally {
      setLocalCatalogIndexing(false);
    }
  }
}

async function startServer() {
  const app = express();
  app.use('/api/semantic-search', express.json({ limit: '8mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', authRouter);
  app.use('/api', catalogRouter);
  app.use('/api', askRouter);
  app.use('/api', scentoRouter);
  app.use('/api', syncRouter);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FragranceLab server listening on http://0.0.0.0:${PORT}`);
    void (async () => {
      await ensureLocalCatalogIfNeeded();
      await verifyDatabaseStartup();
      startAutoReleaseScheduler();
    })().catch((err) => {
      console.error('Background startup initialization failed:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start FragranceLab server:', err);
  process.exit(1);
});
