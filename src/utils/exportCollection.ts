import type { ShelfEntry, WishlistEntry } from '../types/fragrance';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCollectionAsJson(
  shelf: ShelfEntry[],
  wishlist: WishlistEntry[]
): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    shelfCount: shelf.length,
    wishlistCount: wishlist.length,
    shelf: shelf.map((entry) => ({
      id: entry.fragrance.id,
      name: entry.fragrance.name,
      house: entry.fragrance.brandName,
      releaseYear: entry.fragrance.releaseYear,
      format: entry.format,
      shelfTier: entry.shelfName || 'Signature Tier',
      personalRating: entry.personalRating,
      wearCount: entry.wearCount || 0,
      occasion: entry.occasion || null,
      batchCode: entry.batchCode || null,
      wearNotes: entry.wearNotes || null,
      accords: entry.fragrance.mainAccords,
      addedAt: entry.addedAt,
      wearLog: entry.wearLog || [],
    })),
    wishlist: wishlist.map((entry) => ({
      id: entry.fragrance.id,
      name: entry.fragrance.name,
      house: entry.fragrance.brandName,
      releaseYear: entry.fragrance.releaseYear,
      note: entry.note || null,
      accords: entry.fragrance.mainAccords,
      addedAt: entry.addedAt,
    })),
  };

  const stamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `fraglab-collection-${stamp}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

export function exportCollectionAsCsv(
  shelf: ShelfEntry[],
  wishlist: WishlistEntry[]
): void {
  const headers = [
    'Collection',
    'Name',
    'House',
    'Release Year',
    'Format',
    'Shelf Tier',
    'Personal Rating',
    'Wear Count',
    'Batch Code',
    'Notes',
    'Primary Accords',
    'Added At',
  ];

  const rows: string[][] = [headers];

  for (const entry of shelf) {
    rows.push([
      'Owned / Shelf',
      entry.fragrance.name,
      entry.fragrance.brandName,
      entry.fragrance.releaseYear !== null ? String(entry.fragrance.releaseYear) : '',
      entry.format,
      entry.shelfName || 'Signature Tier',
      entry.personalRating !== null ? String(entry.personalRating) : '',
      String(entry.wearCount || 0),
      entry.batchCode || '',
      entry.wearNotes || entry.occasion || '',
      entry.fragrance.mainAccords.slice(0, 4).join('; '),
      entry.addedAt,
    ]);
  }

  for (const entry of wishlist) {
    rows.push([
      'Wishlist',
      entry.fragrance.name,
      entry.fragrance.brandName,
      entry.fragrance.releaseYear !== null ? String(entry.fragrance.releaseYear) : '',
      'Wishlist',
      'Sampling',
      '',
      '0',
      '',
      entry.note || '',
      entry.fragrance.mainAccords.slice(0, 4).join('; '),
      entry.addedAt,
    ]);
  }

  const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `fraglab-collection-${stamp}.csv`,
    csv,
    'text/csv;charset=utf-8'
  );
}
