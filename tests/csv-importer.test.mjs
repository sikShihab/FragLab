import assert from 'node:assert/strict';
import test from 'node:test';
import iconv from 'iconv-lite';
import {
  extractFragranticaId,
  mergeFragranceRecords,
  normalizeCatalogRow,
  parseCatalogBuffer,
  parseDecimalRating,
} from '../scripts/lib/csv-parser.mjs';

test('parses fra_perfumes.csv with quoted commas and embedded newlines', () => {
  const csv = [
    'Name,Brand,Release Year,Gender,Rating Value,Rating Count,Main Accords,Perfumers,Top Notes,Middle Notes,Base Notes,Description,Url',
    '"Chanel No 5","Chanel",1921,"for women",4.18,"14,210","floral, aldehydic, woody","Ernest Beaux","Aldehydes, Ylang-Ylang, Neroli","Jasmine, Rose","Sandalwood, Vanilla","Classic floral aldehyde\nCreated in Paris.",https://www.fragrantica.com/perfume/Chanel/No-5-Eau-de-Parfum-40069.html',
  ].join('\n');

  const parsed = parseCatalogBuffer(Buffer.from(csv, 'utf8'));
  assert.equal(parsed.format, 'delimited');
  assert.equal(parsed.delimiter, ',');
  assert.equal(parsed.rows.length, 1);

  const normalized = normalizeCatalogRow(parsed.rows[0], 'fra_perfumes');
  assert.ok(normalized.record);
  assert.equal(normalized.record.externalId, 40069);
  assert.equal(normalized.record.id, 'fragrantica-40069');
  assert.equal(normalized.record.ratingValue, 4.18);
  assert.equal(normalized.record.ratingCount, 14210);
  assert.equal(normalized.record.gender, 'women');
  assert.deepEqual(normalized.record.topNotes, ['Aldehydes', 'Ylang-Ylang', 'Neroli']);
  assert.match(normalized.record.description, /Created in Paris/);
});

test('parses Windows-1252 semicolon-delimited fra_cleaned.csv with decimal commas', () => {
  const rawString = [
    'url;Perfume;Brand;Country;Gender;Rating Value;Rating Count;Year;Top;Middle;Base;Perfumer1;Perfumer2;mainaccord1;mainaccord2',
    'https://www.fragrantica.com/perfume/Hermes/Terre-d-Hermes-17.html;Terre d’Hermès;Hermès;France;men;4,39;21500;2006;Orange, Grapefruit;Pepper, Pelargonium;Vetiver, Cedar;Jean-Claude Ellena;;woody;citrus',
  ].join('\n');

  const win1252Buffer = iconv.encode(rawString, 'win1252');
  const parsed = parseCatalogBuffer(win1252Buffer);
  assert.equal(parsed.encoding, 'windows-1252');
  assert.equal(parsed.delimiter, ';');
  assert.equal(parsed.rows.length, 1);

  const normalized = normalizeCatalogRow(parsed.rows[0], 'fra_cleaned');
  assert.ok(normalized.record);
  assert.equal(normalized.record.externalId, 17);
  assert.equal(normalized.record.brandName, 'Hermès');
  assert.equal(normalized.record.country, 'France');
  assert.equal(normalized.record.ratingValue, 4.39);
  assert.equal(normalized.record.releaseYear, 2006);
  assert.deepEqual(normalized.record.perfumers, ['Jean-Claude Ellena']);
  assert.deepEqual(normalized.record.mainAccords, ['woody', 'citrus']);
});

test('parses Markdown-style table export for fra_cleaned.csv', () => {
  const markdownTable = [
    '| url | Perfume | Brand | Country | Gender | Rating Value | Rating Count | Year | Top | Middle | Base | Perfumer1 | mainaccord1 |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    '| https://www.fragrantica.com/perfume/Dior/Sauvage-31861.html | Sauvage | Dior | France | men | 4,21 | 32100 | 2015 | Calabrian bergamot, Pepper | Sichuan Pepper, Lavender | Ambroxan, Cedar | François Demachy | fresh spicy |',
  ].join('\n');

  const parsed = parseCatalogBuffer(Buffer.from(markdownTable, 'utf8'));
  assert.equal(parsed.format, 'markdown-table');
  assert.equal(parsed.rows.length, 1);

  const normalized = normalizeCatalogRow(parsed.rows[0], 'fra_cleaned');
  assert.ok(normalized.record);
  assert.equal(normalized.record.externalId, 31861);
  assert.equal(normalized.record.ratingValue, 4.21);
  assert.equal(normalized.record.releaseYear, 2015);
  assert.deepEqual(normalized.record.mainAccords, ['fresh spicy']);
});

test('extracts Fragrantica numeric IDs and flags invalid URLs', () => {
  assert.equal(
    extractFragranticaId('https://www.fragrantica.com/perfume/Chanel/Bleu-de-Chanel-9099.html'),
    9099
  );
  assert.equal(
    extractFragranticaId('https://fragrantica.com/perfume/Guerlain/Shalimar-Eau-de-Parfum-53.html?ref=archive'),
    53
  );
  assert.equal(extractFragranticaId('https://example.com/perfume/NoId.html'), null);
  assert.equal(extractFragranticaId('not-a-url'), null);
});

test('merges duplicate IDs idempotently without losing enriched attributes', () => {
  const baseRow = normalizeCatalogRow(
    {
      Name: 'Bleu de Chanel',
      Brand: 'Chanel',
      Url: 'https://www.fragrantica.com/perfume/Chanel/Bleu-de-Chanel-9099.html',
      'Rating Value': '4.12',
      'Rating Count': '9500',
    },
    'fra_perfumes'
  ).record;

  const enrichmentRow = normalizeCatalogRow(
    {
      url: 'https://www.fragrantica.com/perfume/Chanel/Bleu-de-Chanel-9099.html',
      Perfume: 'Bleu de Chanel',
      Brand: 'Chanel',
      Country: 'France',
      Gender: 'men',
      'Rating Value': '4,16',
      'Rating Count': '12400',
      Year: '2010',
      Top: 'Grapefruit, Lemon',
      Perfumer1: 'Jacques Polge',
      mainaccord1: 'citrus',
    },
    'fra_cleaned'
  ).record;

  const merged = mergeFragranceRecords(baseRow, enrichmentRow);
  assert.equal(merged.id, 'fragrantica-9099');
  assert.equal(merged.country, 'France');
  assert.equal(merged.ratingValue, 4.16);
  assert.equal(merged.ratingCount, 12400);
  assert.equal(merged.releaseYear, 2010);
  assert.deepEqual(merged.sourceDatasets, ['fra_perfumes', 'fra_cleaned']);
});

test('extracts brand, launch year, and notes from fra_perfumes.csv description & url', () => {
  const csv = [
    'Name,Gender,Rating Value,Rating Count,Main Accords,Perfumers,Description,url',
    '"9pm Afnanfor men",for men,4.5,"6,865","[\'vanilla\', \'amber\', \'warm spicy\']",[], "9pmbyAfnanis a Amber Vanilla fragrance for men.9pmwas launched in 2020. Top notes are Apple, Cinnamon, Wild Lavender and Bergamot; middle notes are Orange Blossom and Lily-of-the-Valley; base notes are Vanilla, Tonka Bean, Amber and Patchouli.",https://www.fragrantica.com/perfume/Afnan/9pm-65414.html',
  ].join('\n');

  const parsed = parseCatalogBuffer(Buffer.from(csv, 'utf8'));
  const normalized = normalizeCatalogRow(parsed.rows[0], 'fra_perfumes');
  assert.ok(normalized.record);
  assert.equal(normalized.record.name, '9pm');
  assert.equal(normalized.record.brandName, 'Afnan');
  assert.equal(normalized.record.releaseYear, 2020);
  assert.equal(normalized.record.ratingCount, 6865);
  assert.deepEqual(normalized.record.topNotes, ['Apple', 'Cinnamon', 'Wild Lavender', 'Bergamot']);
  assert.deepEqual(normalized.record.middleNotes, ['Orange Blossom', 'Lily-of-the-Valley']);
  assert.deepEqual(normalized.record.baseNotes, ['Vanilla', 'Tonka Bean', 'Amber', 'Patchouli']);
});

test('parses decimal ratings with periods and commas cleanly', () => {
  assert.equal(parseDecimalRating('4,35'), 4.35);
  assert.equal(parseDecimalRating('4.35'), 4.35);
  assert.equal(parseDecimalRating('4,35 / 5'), 4.35);
  assert.equal(parseDecimalRating(''), null);
});
