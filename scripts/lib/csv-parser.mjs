import iconv from 'iconv-lite';

/**
 * Detects whether a Buffer is valid UTF-8 (strict validation) or falls back to Windows-1252.
 */
export function decodeBufferWithDetection(buffer, preferredEncoding = 'auto') {
  if (!Buffer.isBuffer(buffer)) {
    throw new TypeError('Expected a Buffer for CSV decoding.');
  }

  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { text: buffer.subarray(3).toString('utf8'), encoding: 'utf-8-bom' };
  }

  if (preferredEncoding === 'win1252' || preferredEncoding === 'windows-1252') {
    return { text: iconv.decode(buffer, 'win1252'), encoding: 'windows-1252' };
  }

  if (preferredEncoding === 'utf8' || preferredEncoding === 'utf-8') {
    return { text: buffer.toString('utf8'), encoding: 'utf-8' };
  }

  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    const text = decoder.decode(buffer);
    return { text, encoding: 'utf-8' };
  } catch {
    return { text: iconv.decode(buffer, 'win1252'), encoding: 'windows-1252' };
  }
}

/**
 * Checks if text looks like a Markdown-style pipe table export.
 */
export function isMarkdownTable(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return false;
  const pipeLines = lines.slice(0, 10).filter((l) => l.startsWith('|') && l.endsWith('|'));
  if (pipeLines.length < 2) return false;
  return lines.slice(0, 5).some((l) => /^\|[\s:|-]+\|$/.test(l) && l.includes('-'));
}

function splitMarkdownRow(line) {
  const trimmed = line.trim();
  const inner = trimmed.slice(trimmed.startsWith('|') ? 1 : 0, trimmed.endsWith('|') ? -1 : undefined);
  const cells = [];
  let current = '';
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === '\\' && inner[i + 1] === '|') {
      current += '|';
      i += 1;
    } else if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseMarkdownTable(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const tableLines = lines.filter((l) => l.startsWith('|'));
  if (tableLines.length === 0) return { headers: [], rows: [], format: 'markdown-table' };

  const headers = splitMarkdownRow(tableLines[0]).map((h) => h.replace(/^"|"$/g, '').trim());
  const rows = [];
  for (let i = 1; i < tableLines.length; i += 1) {
    const line = tableLines[i];
    if (/^\|[\s:|-]+\|$/.test(line) && line.includes('-')) {
      continue;
    }
    const values = splitMarkdownRow(line);
    if (values.length === 1 && values[0] === '') continue;
    const record = {};
    for (let col = 0; col < headers.length; col += 1) {
      const key = headers[col] || `col_${col}`;
      record[key] = (values[col] ?? '').replace(/<br\s*\/?>/gi, '\n').trim();
    }
    rows.push(record);
  }
  return { headers, rows, format: 'markdown-table' };
}

/**
 * Detects CSV delimiter (',' vs ';') from the first physical line outside quotes.
 */
export function detectDelimiter(text) {
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (ch === '\n' || ch === '\r')) {
      break;
    } else if (!inQuotes) {
      if (ch === ',') commas += 1;
      if (ch === ';') semicolons += 1;
    }
  }
  return semicolons > commas ? ';' : ',';
}

/**
 * Full RFC-4180 character-level parser supporting quoted commas, semicolons,
 * escaped double quotes (""), and embedded newlines.
 */
export function parseDelimitedRecords(text, delimiter) {
  const effectiveDelimiter = delimiter || detectDelimiter(text);
  const rawRows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === effectiveDelimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rawRows.push(row);
      }
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rawRows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rawRows.push(row);
    }
  }

  if (rawRows.length === 0) {
    return { headers: [], rows: [], delimiter: effectiveDelimiter, format: 'delimited' };
  }

  const headers = rawRows[0].map((h) => h.trim());
  const rows = [];
  for (let r = 1; r < rawRows.length; r += 1) {
    const values = rawRows[r];
    const record = {};
    for (let c = 0; c < headers.length; c += 1) {
      const key = headers[c] || `col_${c}`;
      record[key] = (values[c] ?? '').trim();
    }
    rows.push(record);
  }

  return { headers, rows, delimiter: effectiveDelimiter, format: 'delimited' };
}

export function parseCatalogBuffer(buffer, options = {}) {
  const { text, encoding } = decodeBufferWithDetection(buffer, options.encoding || 'auto');
  if (isMarkdownTable(text)) {
    const parsed = parseMarkdownTable(text);
    return { ...parsed, encoding };
  }
  const parsed = parseDelimitedRecords(text, options.delimiter);
  return { ...parsed, encoding };
}

export function extractFragranticaId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return null;
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) return null;
  if (!parsedUrl.hostname.toLowerCase().includes('fragrantica.')) return null;

  const match =
    parsedUrl.pathname.match(/-(\d+)(?:\.html)?\/?$/i) ||
    parsedUrl.pathname.match(/\/(\d+)(?:\.html)?\/?$/i);
  if (!match) return null;

  const numericId = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;
  return numericId;
}

/**
 * Extracts Brand and Fragrance slug segments from Fragrantica URL path:
 * /perfume/<Brand-Slug>/<Perfume-Slug>-<ID>.html
 */
export function extractUrlParts(rawUrl) {
  try {
    const parsedUrl = new URL(String(rawUrl || '').trim());
    const segments = parsedUrl.pathname.split('/').filter(Boolean);
    // Expected: ['perfume', 'Brand-Slug', 'Perfume-Slug-12345.html']
    const perfumeIdx = segments.findIndex((s) => s.toLowerCase() === 'perfume');
    if (perfumeIdx !== -1 && segments.length >= perfumeIdx + 3) {
      const brandSlug = decodeURIComponent(segments[perfumeIdx + 1]);
      const perfumeFile = decodeURIComponent(segments[perfumeIdx + 2]);
      const perfumeSlug = perfumeFile.replace(/-\d+(?:\.html)?$/i, '');
      return {
        brandFromUrl: brandSlug.replace(/-/g, ' ').trim(),
        nameFromUrl: perfumeSlug.replace(/-/g, ' ').trim(),
      };
    }
  } catch {
    // ignore malformed URL
  }
  return { brandFromUrl: '', nameFromUrl: '' };
}

export function slugify(value) {
  return (
    String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'unknown'
  );
}

export function parseDecimalRating(raw) {
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim();
  if (!str || str === '-' || str.toLowerCase() === 'nan' || str.toLowerCase() === 'none') {
    return null;
  }
  const match = str.match(/(\d+[.,]\d+|\d+)/);
  if (!match) return null;
  const normalized = match[1].replace(',', '.');
  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 5) return null;
  return Math.round(num * 100) / 100;
}

export function parseIntegerCount(raw) {
  if (raw === undefined || raw === null) return 0;
  const cleaned = String(raw).replace(/[^\d]/g, '');
  if (!cleaned) return 0;
  const num = Number.parseInt(cleaned, 10);
  return Number.isSafeInteger(num) && num >= 0 ? num : 0;
}

export function parseYear(raw) {
  if (raw === undefined || raw === null) return null;
  const match = String(raw).match(/\b(1[6-9]\d{2}|20[0-3]\d)\b/);
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  return year >= 1600 && year <= 2035 ? year : null;
}

export function normalizeGender(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (!val || val === 'unknown' || val === 'none' || val === '-') return 'unisex';
  if (val.includes('women and men') || val.includes('unisex') || val === 'both') return 'unisex';
  if (val.includes('women') || val === 'female' || val === 'for women') return 'women';
  if (val.includes('men') || val === 'male' || val === 'for men') return 'men';
  return val;
}

function cleanDisplayToken(value) {
  return String(value || '')
    .replace(/^['"\s]+|['"\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseStringList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((x) => cleanDisplayToken(x))
          .filter((x) => x && x.toLowerCase() !== 'unknown' && x.toLowerCase() !== 'none')
      )
    );
  }
  let text = String(raw).trim();
  if (!text || text === '[]' || text.toLowerCase() === 'none' || text === '-') return [];
  if (text.startsWith('[') && text.endsWith(']')) {
    try {
      const jsonReady = text.replace(/'/g, '"');
      const parsed = JSON.parse(jsonReady);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(
            parsed
              .map((x) => cleanDisplayToken(x))
              .filter((x) => x && x.toLowerCase() !== 'unknown' && x.toLowerCase() !== 'none')
          )
        );
      }
    } catch {
      text = text.slice(1, -1);
    }
  }
  return Array.from(
    new Set(
      text
        .split(/[,;|/•\n]+/)
        .map((item) => cleanDisplayToken(item))
        .filter((item) => item && item.toLowerCase() !== 'unknown' && item.toLowerCase() !== 'none')
    )
  );
}

function splitEnglishNoteList(segment) {
  if (!segment) return [];
  const cleaned = segment
    .replace(/\.$/, '')
    .replace(/\s+and\s+/gi, ', ');
  return Array.from(
    new Set(
      cleaned
        .split(',')
        .map((s) => cleanDisplayToken(s))
        .filter((s) => s && s.toLowerCase() !== 'unknown' && s.toLowerCase() !== 'none')
    )
  );
}

function extractPerfumersFromDescription(description) {
  if (!description) return [];
  const patterns = [
    /was created by\s+([^.;]+?)(?:\.|;|\s+Top notes?|\s+middle notes?|\s+base notes?|\s+This perfume|$)/i,
    /(?:The\s+)?noses?\s+behind\s+this\s+fragrance\s+(?:is|are)\s+([^.;]+?)(?:\.|;|\s+Top notes?|$)/i,
  ];
  for (const re of patterns) {
    const match = description.match(re);
    if (match && match[1]) {
      const cleaned = match[1]
        .replace(/\s+and\s+/gi, ', ')
        .split(',')
        .map((s) => cleanDisplayToken(s))
        .filter(
          (s) =>
            s &&
            s.length >= 3 &&
            s.length <= 60 &&
            !/^(unknown|none|various|in-house|house)$/i.test(s) &&
            !/\bnotes?\b/i.test(s)
        );
      if (cleaned.length > 0) return Array.from(new Set(cleaned));
    }
  }
  return [];
}

/**
 * Extracts brand, launch year, perfumers, and pyramid notes embedded inside Fragrantica description prose.
 */
function parseDescriptionMetadata(description) {
  if (!description) {
    return {
      brandFromDesc: '',
      nameFromDesc: '',
      yearFromDesc: null,
      perfumersFromDesc: [],
      topFromDesc: [],
      middleFromDesc: [],
      baseFromDesc: [],
      flatFromDesc: [],
    };
  }

  let brandFromDesc = '';
  let nameFromDesc = '';
  const introMatch = description.match(/^(.+?)by(.+?)is a /i);
  if (introMatch) {
    nameFromDesc = cleanDisplayToken(introMatch[1]);
    brandFromDesc = cleanDisplayToken(introMatch[2]);
  }

  const yearMatch = description.match(/was launched in (\d{4})/i);
  const yearFromDesc = yearMatch ? parseYear(yearMatch[1]) : null;
  const perfumersFromDesc = extractPerfumersFromDescription(description);

  const topMatch = description.match(/Top notes? (?:are|is)\s+([^;.]+)/i);
  const midMatch = description.match(/middle notes? (?:are|is)\s+([^;.]+)/i);
  const baseMatch = description.match(/base notes? (?:are|is)\s+([^;.]+)/i);

  const topFromDesc = topMatch ? splitEnglishNoteList(topMatch[1]) : [];
  const middleFromDesc = midMatch ? splitEnglishNoteList(midMatch[1]) : [];
  const baseFromDesc = baseMatch ? splitEnglishNoteList(baseMatch[1]) : [];

  let flatFromDesc = [];
  if (topFromDesc.length === 0 && middleFromDesc.length === 0 && baseFromDesc.length === 0) {
    const flatMatch = description.match(/(?:features|contains|notes are)\s+([^.]+)/i);
    if (flatMatch) {
      flatFromDesc = splitEnglishNoteList(flatMatch[1]);
    }
  }

  return {
    brandFromDesc,
    nameFromDesc,
    yearFromDesc,
    perfumersFromDesc,
    topFromDesc,
    middleFromDesc,
    baseFromDesc,
    flatFromDesc,
  };
}

function cleanCombinedName(rawName, brandName, rawGenderText) {
  let cleaned = cleanDisplayToken(rawName);
  if (!cleaned) return '';

  // Strip concatenated gender suffixes in fra_perfumes.csv e.g. "9am Afnanfor women"
  cleaned = cleaned
    .replace(/\s*for women and men$/i, '')
    .replace(/\s*for women$/i, '')
    .replace(/\s*for men$/i, '')
    .trim();

  if (rawGenderText) {
    const gEscaped = rawGenderText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\s*${gEscaped}$`, 'i'), '').trim();
  }

  if (brandName) {
    const bEscaped = brandName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stripped = cleaned.replace(new RegExp(`\\s+${bEscaped}$`, 'i'), '').trim();
    if (stripped.length > 0) {
      cleaned = stripped;
    }
  }

  return cleaned;
}

function buildLowerRowMap(row) {
  const map = new Map();
  for (const k in row) {
    if (Object.prototype.hasOwnProperty.call(row, k)) {
      map.set(k.trim().toLowerCase(), row[k]);
    }
  }
  return map;
}

function getField(lowerMap, candidates) {
  for (let i = 0; i < candidates.length; i += 1) {
    const val = lowerMap.get(candidates[i]);
    if (val !== undefined && val !== '') return val;
  }
  return '';
}

export function normalizeImageUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function buildFragranticaBottleImageUrl(externalId) {
  if (!Number.isSafeInteger(externalId) || externalId <= 0) return null;
  return `https://fimgs.net/mdimg/perfume/375x500.${externalId}.jpg`;
}

/**
 * Normalizes a raw row from either fra_perfumes.csv or fra_cleaned.csv into canonical FragranceLab shape.
 */
export function normalizeCatalogRow(row, datasetName = 'fra_perfumes') {
  const lowerRow = buildLowerRowMap(row);
  const sourceUrl = getField(lowerRow, ['url', 'perfume_url', 'link', 'fragrantica_url']);
  const externalId = extractFragranticaId(sourceUrl);
  if (!externalId) {
    return { error: 'invalid_url', sourceUrl };
  }

  const description = cleanDisplayToken(getField(lowerRow, ['description', 'summary', 'notes_text'])) || null;
  const descMeta = parseDescriptionMetadata(description);
  const urlMeta = extractUrlParts(sourceUrl);

  const rawGender = getField(lowerRow, ['gender', 'for', 'target']);
  const gender = normalizeGender(rawGender);

  const rawBrand = getField(lowerRow, ['brand', 'designer', 'house']);
  const brandName = cleanDisplayToken(
    rawBrand ? rawBrand.replace(/-/g, ' ') : descMeta.brandFromDesc || urlMeta.brandFromUrl
  );

  const rawPerfume = getField(lowerRow, ['perfume', 'name', 'title', 'fragrance']);
  let name = '';
  if (rawBrand && rawPerfume) {
    name = cleanDisplayToken(rawPerfume.replace(/-/g, ' '));
  } else if (descMeta.nameFromDesc) {
    name = descMeta.nameFromDesc;
  } else {
    name = cleanCombinedName(rawPerfume, brandName, rawGender) || urlMeta.nameFromUrl;
  }

  if (!name || !brandName) {
    return { error: 'missing_required_fields', externalId, sourceUrl };
  }

  const country = cleanDisplayToken(getField(lowerRow, ['country', 'origin'])) || null;
  const releaseYear =
    parseYear(getField(lowerRow, ['year', 'release year', 'release_year', 'launched'])) ??
    descMeta.yearFromDesc;
  const ratingValue = parseDecimalRating(
    getField(lowerRow, ['rating value', 'rating_value', 'rating', 'score'])
  );
  const ratingCount = parseIntegerCount(
    getField(lowerRow, ['rating count', 'rating_count', 'votes', 'reviews'])
  );

  const csvPerfumers = parseStringList([
    ...parseStringList(getField(lowerRow, ['perfumers', 'perfumer', 'nose'])),
    cleanDisplayToken(getField(lowerRow, ['perfumer1'])),
    cleanDisplayToken(getField(lowerRow, ['perfumer2'])),
  ]);
  const perfumers = csvPerfumers.length > 0 ? csvPerfumers : descMeta.perfumersFromDesc;

  const mainAccords = parseStringList([
    ...parseStringList(getField(lowerRow, ['main accords', 'main_accords', 'accords'])),
    cleanDisplayToken(getField(lowerRow, ['mainaccord1'])),
    cleanDisplayToken(getField(lowerRow, ['mainaccord2'])),
    cleanDisplayToken(getField(lowerRow, ['mainaccord3'])),
    cleanDisplayToken(getField(lowerRow, ['mainaccord4'])),
    cleanDisplayToken(getField(lowerRow, ['mainaccord5'])),
  ]);

  const csvTop = parseStringList(getField(lowerRow, ['top notes', 'top_notes', 'top']));
  const csvMid = parseStringList(getField(lowerRow, ['middle notes', 'middle_notes', 'heart notes', 'middle']));
  const csvBase = parseStringList(getField(lowerRow, ['base notes', 'base_notes', 'base']));
  const csvGeneric = parseStringList(getField(lowerRow, ['notes', 'all_notes']));

  const topNotes = csvTop.length > 0 ? csvTop : descMeta.topFromDesc;
  const middleNotes = csvMid.length > 0 ? csvMid : descMeta.middleFromDesc;
  const baseNotes = csvBase.length > 0 ? csvBase : descMeta.baseFromDesc;
  const allNotes = Array.from(
    new Set([...topNotes, ...middleNotes, ...baseNotes, ...csvGeneric, ...descMeta.flatFromDesc])
  );

  const explicitImageUrl = normalizeImageUrl(
    getField(lowerRow, ['image_url', 'image', 'photo', 'thumbnail', 'img'])
  );
  const imageUrl = explicitImageUrl || buildFragranticaBottleImageUrl(externalId);

  const brandId = `brand-${slugify(brandName)}`;
  const canonicalId = `fragrantica-${externalId}`;

  return {
    record: {
      id: canonicalId,
      externalId,
      sourceUrl: sourceUrl.trim(),
      slug: `${slugify(brandName)}-${slugify(name)}-${externalId}`,
      name,
      brandId,
      brandName,
      country,
      gender,
      releaseYear,
      ratingValue,
      ratingCount,
      perfumers,
      mainAccords,
      topNotes,
      middleNotes,
      baseNotes,
      allNotes,
      description,
      sourceDatasets: [datasetName],
      imageUrl,
    },
  };
}

function pickBetterCasing(a, b) {
  if (!a) return b;
  if (!b) return a;
  const aUpper = /[A-ZÀ-Ý]/.test(a);
  const bUpper = /[A-ZÀ-Ý]/.test(b);
  if (aUpper && !bUpper) return a;
  if (bUpper && !aUpper) return b;
  return b.length > a.length ? b : a;
}

function unionCaseInsensitive(a, b) {
  const byLower = new Map();
  for (const item of [...(a || []), ...(b || [])]) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const prev = byLower.get(key);
    if (!prev) {
      byLower.set(key, trimmed);
    } else {
      byLower.set(key, pickBetterCasing(prev, trimmed));
    }
  }
  return Array.from(byLower.values());
}

export function mergeFragranceRecords(existing, incoming) {
  return {
    ...existing,
    sourceUrl: incoming.sourceUrl || existing.sourceUrl,
    name: pickBetterCasing(existing.name, incoming.name),
    brandId: existing.brandId || incoming.brandId,
    brandName: pickBetterCasing(existing.brandName, incoming.brandName),
    country: incoming.country || existing.country,
    gender: incoming.gender !== 'unisex' ? incoming.gender : existing.gender,
    releaseYear: incoming.releaseYear ?? existing.releaseYear,
    ratingValue: incoming.ratingValue ?? existing.ratingValue,
    ratingCount: Math.max(existing.ratingCount || 0, incoming.ratingCount || 0),
    perfumers: unionCaseInsensitive(existing.perfumers, incoming.perfumers),
    mainAccords: unionCaseInsensitive(existing.mainAccords, incoming.mainAccords),
    topNotes: unionCaseInsensitive(existing.topNotes, incoming.topNotes),
    middleNotes: unionCaseInsensitive(existing.middleNotes, incoming.middleNotes),
    baseNotes: unionCaseInsensitive(existing.baseNotes, incoming.baseNotes),
    allNotes: unionCaseInsensitive(existing.allNotes, incoming.allNotes),
    description:
      incoming.description && (!existing.description || incoming.description.length > existing.description.length)
        ? incoming.description
        : existing.description,
    sourceDatasets: Array.from(new Set([...(existing.sourceDatasets || []), ...(incoming.sourceDatasets || [])])),
    imageUrl: incoming.imageUrl || existing.imageUrl,
  };
}
