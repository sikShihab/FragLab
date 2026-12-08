import { Router } from 'express';
import {
  getSyncStatus,
  runAutoBrowserRefreshSync,
  runReleaseSync,
} from '../services/release-sync.js';

export const syncRouter = Router();

syncRouter.get('/sync/status', (_req, res) => {
  try {
    res.json(getSyncStatus());
  } catch (err) {
    res.status(500).json({
      error: 'Unable to check release sync status.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

syncRouter.post('/sync/auto-refresh', async (_req, res) => {
  try {
    const outcome = await runAutoBrowserRefreshSync();
    res.json({
      ...outcome,
      status: getSyncStatus(),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    console.error('[syncRouter] /sync/auto-refresh failed:', detail);
    res.status(500).json({
      error: 'Automatic release check failed.',
      detail,
      status: getSyncStatus(),
    });
  }
});

syncRouter.post('/sync/releases', async (req, res) => {
  try {
    const body = (req.body || {}) as { mode?: string; query?: string };
    const allowedModes = new Set(['auto', 'houses', 'scento', 'rss', 'query']);
    const mode =
      typeof body.mode === 'string' && allowedModes.has(body.mode)
        ? (body.mode as 'auto' | 'houses' | 'scento' | 'rss' | 'query')
        : 'auto';
    const query =
      typeof body.query === 'string' ? body.query.trim().slice(0, 100) : undefined;

    const result = await runReleaseSync({ mode, query });
    res.json({
      result,
      status: getSyncStatus(),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    console.error('[syncRouter] /sync/releases failed:', detail);
    res.status(500).json({
      error: 'Release sync failed.',
      detail,
      status: getSyncStatus(),
    });
  }
});
