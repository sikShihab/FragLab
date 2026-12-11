const SCENTO_NOT_FOUND_PREFIX_RE =
  /^[“"']?[^"”']+[”"']?\s+is\s+not\s+in\s+scento(?:'s|’s)?\s+perfume\s+database\s+yet;\s+the\s+closest\s+entry\s+is\s+[^.]*\.\s*/i;

const SCENTO_FAMILY_CLAUSE_RE =
  /\bbelongs\s+to\s+scento(?:'s|’s)?\s+([^:.,]+?)\s+family\s*([:.,])/gi;

const SCENTO_POSSESSIVE_RE = /\bscento(?:'s|’s)?\b/gi;

const REDUNDANT_NOTE_SENTENCES_RE =
  /\b(?:Top|Middle|Heart|Base)\s+notes\s+are\s+[^.]+\./gi;

export function sanitizeEditorialText(raw: string | null | undefined): string {
  if (!raw) return '';
  let text = String(raw).trim();
  if (!text) return '';

  text = text.replace(SCENTO_NOT_FOUND_PREFIX_RE, '');
  text = text.replace(SCENTO_FAMILY_CLAUSE_RE, (_match, family: string, sep: string) => {
    const cleanFamily = family.trim();
    return `is in the ${cleanFamily} family${sep}`;
  });
  text = text.replace(SCENTO_POSSESSIVE_RE, 'archive');

  // Fix missing spaces left by scraped catalog HTML (e.g. "IntenselybyGiorgio Armaniis a ...")
  text = text
    .replace(/([a-z0-9)])by([A-Z])/g, '$1 by $2')
    .replace(/([a-z0-9)])is\s+(an?|the)\s+/gi, '$1 is $2 ')
    .replace(/([a-z0-9)])was\s+launched\b/gi, '$1 was launched')
    .replace(/([a-z0-9)])(is)(?=[A-Z])/g, '$1 $2 ')
    .replace(/([a-z0-9)])\s*is\s*a\s+([A-Z])/g, '$1 is a $2')
    .replace(/([a-z0-9)])for\s+(women\s+and\s+men|women|men)\b/gi, '$1 for $2')
    .replace(/\.(?=[A-Z])/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text;
}

export function stripRedundantNotesList(text: string): string {
  if (!text) return '';
  return text
    .replace(REDUNDANT_NOTE_SENTENCES_RE, '')
    .replace(/\bNose behind this fragrance is[^.]*\./gi, '')
    .replace(/\bThe perfumer is[^.]*\./gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildConciseMonographCopy({
  description,
  scentoLede,
  tastingNote,
  hasPyramid,
}: {
  description?: string | null;
  scentoLede?: string | null;
  tastingNote?: string | null;
  hasPyramid: boolean;
}): string {
  const cleanedDesc = sanitizeEditorialText(description);
  const conciseDesc = hasPyramid ? stripRedundantNotesList(cleanedDesc) : cleanedDesc;
  if (conciseDesc && conciseDesc.length >= 24) {
    return conciseDesc;
  }

  const cleanedLede = sanitizeEditorialText(scentoLede);
  if (cleanedLede && cleanedLede.length >= 24) {
    return cleanedLede;
  }

  return sanitizeEditorialText(tastingNote);
}
