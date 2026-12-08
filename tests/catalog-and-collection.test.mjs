import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {
  getCatalogStatus,
  getDiscoverSections,
  getFragranceDetailById,
  getProvider,
  queryCatalogPage,
} from '../server/db.ts';
import {
  classifyBrandTier,
  enrichFragranceClassification,
  normalizeBrandKey,
} from '../server/services/fragrance-intel.ts';
import {
  cosineSimilarity,
  runSemanticFragranceSearch,
} from '../server/services/semantic-search.ts';
import {
  formatVariantPriceRange,
  isSafePublicUrl,
  parseRssItems,
  stripHtmlToText,
} from '../server/services/perfume-scraper.ts';
import {
  createAccount,
  createSession,
  deleteSession,
  deleteUserEntry,
  findAccountByEmail,
  findAccountByIdentifier,
  findAccountByPhone,
  getUserProfile,
  hashPassword,
  listUserEntries,
  normalizePhoneNumber,
  resolveSession,
  upsertUserEntry,
  upsertUserProfile,
  verifyPassword,
} from '../server/user-store.ts';
import { isTransientPgError, withPgRetry } from '../server/pg-retry.ts';
import {
  buildCatalogRequestKey,
  DEFAULT_CATALOG_FILTERS,
  isAbortError,
} from '../src/hooks/useCatalogController.ts';

test('classifies fragrance houses into niche, designer, dupe, and atelier tiers', () => {
  assert.equal(normalizeBrandKey('Yves Saint Laurent & Co.'), 'yves saint laurent and co');
  assert.equal(classifyBrandTier('Parfums de Marly'), 'niche');
  assert.equal(classifyBrandTier('Christian Dior'), 'designer');
  assert.equal(classifyBrandTier('Lattafa Perfumes'), 'dupe');
  assert.equal(classifyBrandTier('Small Artisan House', 'UAE'), 'dupe');
  assert.equal(classifyBrandTier('Small Artisan House', 'France'), 'atelier');
});

test('enriches classification flags accurately without fabricating missing attributes', () => {
  const sample = enrichFragranceClassification({
    id: 'test-sample-1',
    externalId: 999999,
    sourceUrl: 'https://www.fragrantica.com/perfume/Diptyque/Test-999999.html',
    slug: 'diptyque-test',
    name: 'Eau Capitale',
    brandId: null,
    brandName: 'Diptyque',
    country: 'France',
    gender: 'unisex',
    releaseYear: 2024,
    ratingValue: 4.3,
    ratingCount: 3400,
    perfumers: [],
    mainAccords: ['floral', 'woody'],
    topNotes: ['Bergamot'],
    middleNotes: ['Rose'],
    baseNotes: ['Patchouli'],
    allNotes: ['Bergamot', 'Rose', 'Patchouli'],
    description: null,
    sourceDatasets: ['fra_perfumes'],
    image: null,
  });

  assert.equal(sample.classification?.tier, 'niche');
  assert.equal(sample.classification?.isPopular, true);
  assert.equal(sample.classification?.isTrending, true);
  assert.equal(sample.classification?.isDupe, false);
});

test('verifies scrypt password hashing and timing-safe checks', () => {
  const hash = hashPassword('amber-vetiver-2026');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('amber-vetiver-2026', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
  assert.equal(verifyPassword('amber-vetiver-2026', 'malformed'), false);
  assert.equal(verifyPassword('amber-vetiver-2026', '!oauth:google:sub-123'), false);
});

test('retries transient postgres errors and skips permanent errors', async () => {
  assert.equal(isTransientPgError({ code: 'ECONNRESET' }), true);
  assert.equal(isTransientPgError({ message: 'Connection terminated unexpectedly' }), true);
  assert.equal(isTransientPgError({ code: '23505', message: 'duplicate key value' }), false);

  let transientAttempts = 0;
  const result = await withPgRetry(
    async () => {
      transientAttempts++;
      if (transientAttempts < 3) {
        const err = new Error('Connection terminated unexpectedly');
        throw err;
      }
      return 'ok';
    },
    { retries: 3, baseDelayMs: 5, maxDelayMs: 10, onRetry: () => {} }
  );
  assert.equal(result, 'ok');
  assert.equal(transientAttempts, 3);

  let permanentAttempts = 0;
  await assert.rejects(
    withPgRetry(
      async () => {
        permanentAttempts++;
        const err = new Error('duplicate key value');
        (err).code = '23505';
        throw err;
      },
      { retries: 3, baseDelayMs: 5, maxDelayMs: 10, onRetry: () => {} }
    )
  );
  assert.equal(permanentAttempts, 1);
});

test('identifies abort errors and normalizes catalog request keys', () => {
  const abortErr = new Error('Aborted');
  abortErr.name = 'AbortError';
  assert.equal(isAbortError(abortErr), true);
  assert.equal(isAbortError(new Error('Network error')), false);

  const keyA = buildCatalogRequestKey(DEFAULT_CATALOG_FILTERS, '  iris  ', 0);
  const keyB = buildCatalogRequestKey(DEFAULT_CATALOG_FILTERS, 'iris', 0);
  const keyC = buildCatalogRequestKey(DEFAULT_CATALOG_FILTERS, 'iris', 1);
  assert.equal(keyA, keyB);
  assert.notEqual(keyA, keyC);
});

test('queries catalog pages, categories, and discover sections when database is present', async (t) => {
  const provider = getProvider();
  if (provider === 'none') {
    t.skip('No catalog database provisioned in this environment');
    return;
  }

  const status = await getCatalogStatus();
  assert.equal(status.ready, true);
  assert.ok(status.totalFragrances > 0);

  const popularPage = await queryCatalogPage({
    category: 'popular',
    sort: 'rating_count_desc',
    page: 1,
    pageSize: 6,
  });
  assert.ok(popularPage.items.length > 0);
  assert.ok(popularPage.total >= popularPage.items.length);

  const dupePage = await queryCatalogPage({
    category: 'dupe',
    sort: 'rating_count_desc',
    page: 1,
    pageSize: 6,
  });
  assert.ok(dupePage.items.every((item) => item.classification?.isDupe));

  const sections = await getDiscoverSections();
  assert.ok(sections.popular.length > 0);
  assert.ok(sections.niche.length > 0);
  assert.ok(sections.designer.length > 0);

  const firstId = popularPage.items[0].id;
  const detail = await getFragranceDetailById(firstId);
  assert.equal(detail.fragrance?.id, firstId);
});

test('creates, updates, and cleans up collector account, session, profile, and shelf entries', async (t) => {
  if (process.env.DATABASE_URL) {
    t.skip('Skipping destructive account round-trip against external DATABASE_URL');
    return;
  }

  const testEmail = `test-collector-${Date.now()}@example.com`;
  let createdUserId = '';
  let sessionToken = '';

  try {
    const account = await createAccount({
      email: testEmail,
      password: 'cedar-bergamot-pass',
      displayName: 'Test Collector',
      username: `collector_${Date.now()}`,
    });
    createdUserId = account.userId;

    const found = await findAccountByEmail(testEmail);
    assert.ok(found);
    assert.equal(verifyPassword('cedar-bergamot-pass', found.passwordHash), true);

    sessionToken = await createSession(createdUserId);
    const resolved = await resolveSession(sessionToken);
    assert.equal(resolved?.userId, createdUserId);

    const updatedProfile = await upsertUserProfile(createdUserId, {
      preferredClimate: 'Cool / Dry',
      favoriteFamilies: ['woody', 'amber'],
    });
    assert.equal(updatedProfile?.preferredClimate, 'Cool / Dry');
    assert.deepEqual(updatedProfile?.favoriteFamilies, ['woody', 'amber']);

    const profileReadback = await getUserProfile(createdUserId);
    assert.equal(profileReadback?.displayName, 'Test Collector');

    await upsertUserEntry(createdUserId, {
      fragranceId: 'fragrantica-17',
      category: 'owned',
      format: 'Full Bottle',
      shelfName: 'Daily Rotation',
      batchCode: 'B2024',
      wearNotes: 'Crisp cedar opening',
      personalRating: 4.5,
      wearCount: 2,
      wearLog: ['2026-10-01T08:00:00.000Z'],
    });

    const entries = await listUserEntries(createdUserId);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].fragranceId, 'fragrantica-17');
    assert.equal(entries[0].wearCount, 2);

    await deleteUserEntry(createdUserId, 'fragrantica-17', 'owned');
    const afterDelete = await listUserEntries(createdUserId);
    assert.equal(afterDelete.length, 0);

    await deleteSession(sessionToken);
    assert.equal(await resolveSession(sessionToken), null);
  } finally {
    const dbPath = path.resolve(process.cwd(), 'data', 'fragrancelab.db');
    if (createdUserId && fs.existsSync(dbPath)) {
      const cleanupDb = new DatabaseSync(dbPath);
      cleanupDb.prepare('DELETE FROM fl_user_accounts WHERE id = ?').run(createdUserId);
      cleanupDb.close();
    }
  }
});

test('normalizes phone numbers and supports phone-number account signup and identifier lookup', async (t) => {
  assert.equal(normalizePhoneNumber('+1 (415) 555-0199'), '+14155550199');
  assert.equal(normalizePhoneNumber('415-555-0199'), '+4155550199');
  assert.equal(normalizePhoneNumber('12345'), null);
  assert.equal(normalizePhoneNumber(''), null);

  if (process.env.DATABASE_URL) {
    t.skip('Skipping destructive phone account round-trip against external DATABASE_URL');
    return;
  }

  const uniqueDigits = String(Date.now()).slice(-7);
  const testPhone = `+1415${uniqueDigits}`;
  const syntheticEmail = `phone_1415${uniqueDigits}@phone.fraglab.local`;
  let createdUserId = '';

  try {
    const account = await createAccount({
      email: syntheticEmail,
      phone: testPhone,
      password: 'vetiver-phone-pass',
      displayName: 'Phone Collector',
    });
    createdUserId = account.userId;

    const byPhone = await findAccountByPhone(testPhone);
    assert.equal(byPhone?.id, createdUserId);
    assert.equal(byPhone?.phone, testPhone);

    const byFormattedIdentifier = await findAccountByIdentifier(`+1 (415) ${uniqueDigits.slice(0, 3)}-${uniqueDigits.slice(3)}`);
    assert.equal(byFormattedIdentifier?.id, createdUserId);

    const updatedPhone = `+1646${uniqueDigits}`;
    const updated = await upsertUserProfile(createdUserId, {
      phone: updatedPhone,
      displayName: 'Updated Phone Collector',
    });
    assert.equal(updated?.phone, updatedPhone);
    assert.equal(updated?.displayName, 'Updated Phone Collector');
  } finally {
    const dbPath = path.resolve(process.cwd(), 'data', 'fragrancelab.db');
    if (createdUserId && fs.existsSync(dbPath)) {
      const cleanupDb = new DatabaseSync(dbPath);
      cleanupDb.prepare('DELETE FROM fl_user_accounts WHERE id = ?').run(createdUserId);
      cleanupDb.close();
    }
  }
});

test('computes cosine similarity accurately and validates semantic search input', async () => {
  assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.ok(Math.abs(cosineSimilarity([1, 2], [2, 4]) - 1) < 1e-12);
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity([1, 2], [1]), 0);

  const emptyRes = await runSemanticFragranceSearch({ query: '   ' });
  assert.equal(emptyRes.status, 'error');
  assert.equal(emptyRes.matches.length, 0);
});

test('parses public RSS fragrance news, sanitizes HTML, formats pricing ranges, and blocks unsafe URLs', () => {
  assert.equal(isSafePublicUrl('https://nstperfume.com/feed/'), true);
  assert.equal(isSafePublicUrl('javascript:alert(1)'), false);
  assert.equal(isSafePublicUrl('data:text/html,<script>'), false);

  assert.equal(
    stripHtmlToText('<script>evil()</script><p>Fresh <strong>Bergamot</strong> &amp; Cedar.</p>'),
    'Fresh Bergamot & Cedar.'
  );

  assert.equal(
    formatVariantPriceRange([{ title: '100ml', price: '42.00' }], 'USD'),
    '$42 / 100ml'
  );
  assert.equal(
    formatVariantPriceRange([{ title: '5ml', price: '18.00' }, { title: '100ml', price: '295.00' }], 'USD'),
    '$18–$295 USD'
  );

  const sampleXml = `<rss><channel>
    <item>
      <title><![CDATA[Zoologist Raccoon ~ new fragrance]]></title>
      <link>https://nstperfume.com/2026/12/01/zoologist-raccoon/</link>
      <pubDate>Tue, 01 Dec 2026 10:00:00 +0000</pubDate>
      <description><![CDATA[<p>Woody mossy <b>launch</b> with chestnut &amp; iris.</p>]]></description>
    </item>
    <item>
      <title>Lazy weekend poll ~ open thread</title>
      <link>https://nstperfume.com/poll</link>
      <description>Poll text</description>
    </item>
  </channel></rss>`;

  const parsed = parseRssItems(sampleXml, 'Now Smell This');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].headline, 'Zoologist Raccoon ~ new fragrance');
  assert.equal(parsed[0].sourceName, 'Now Smell This');
  assert.equal(parsed[0].summary, 'Woody mossy launch with chestnut & iris.');
  assert.equal(parsed[0].url, 'https://nstperfume.com/2026/12/01/zoologist-raccoon/');
});

