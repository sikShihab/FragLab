import { Plus, RotateCcw, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CatalogFacets, CatalogQueryFilters } from '../../types/fragrance';
import { NoteThumbnail } from '../notes/NoteThumbnail';

export type PyramidTierKey = 'top' | 'heart' | 'base';

interface NotePyramidExplorerProps {
  filters: CatalogQueryFilters;
  facets: CatalogFacets;
  onChange: (patch: Partial<CatalogQueryFilters>) => void;
}

const FALLBACK_TIER_NOTES: Record<PyramidTierKey, { name: string; count: number }[]> = {
  top: [
    { name: 'Bergamot', count: 0 },
    { name: 'Lemon', count: 0 },
    { name: 'Pink Pepper', count: 0 },
    { name: 'Mandarin Orange', count: 0 },
    { name: 'Lavender', count: 0 },
    { name: 'Cardamom', count: 0 },
    { name: 'Grapefruit', count: 0 },
    { name: 'Neroli', count: 0 },
    { name: 'Mint', count: 0 },
    { name: 'Saffron', count: 0 },
    { name: 'Apple', count: 0 },
    { name: 'Black Pepper', count: 0 },
  ],
  heart: [
    { name: 'Jasmine', count: 0 },
    { name: 'Rose', count: 0 },
    { name: 'Iris', count: 0 },
    { name: 'Orange Blossom', count: 0 },
    { name: 'Geranium', count: 0 },
    { name: 'Cinnamon', count: 0 },
    { name: 'Violet', count: 0 },
    { name: 'Tuberose', count: 0 },
    { name: 'Ylang-Ylang', count: 0 },
    { name: 'Sage', count: 0 },
    { name: 'Peony', count: 0 },
    { name: 'Nutmeg', count: 0 },
  ],
  base: [
    { name: 'Musk', count: 0 },
    { name: 'Amber', count: 0 },
    { name: 'Sandalwood', count: 0 },
    { name: 'Vanilla', count: 0 },
    { name: 'Patchouli', count: 0 },
    { name: 'Cedar', count: 0 },
    { name: 'Vetiver', count: 0 },
    { name: 'Tonka Bean', count: 0 },
    { name: 'Agarwood (Oud)', count: 0 },
    { name: 'Oakmoss', count: 0 },
    { name: 'Leather', count: 0 },
    { name: 'Benzoin', count: 0 },
  ],
};

const TIER_META: Array<{
  key: PyramidTierKey;
  filterField: 'topNotes' | 'middleNotes' | 'baseNotes';
  title: string;
  timing: string;
  desktopWidthClass: string;
}> = [
  {
    key: 'top',
    filterField: 'topNotes',
    title: 'Top Notes',
    timing: 'Opening · 5–30 min',
    desktopWidthClass: 'md:w-[68%]',
  },
  {
    key: 'heart',
    filterField: 'middleNotes',
    title: 'Heart Notes',
    timing: 'Core · 30m–4h',
    desktopWidthClass: 'md:w-[84%]',
  },
  {
    key: 'base',
    filterField: 'baseNotes',
    title: 'Base Notes',
    timing: 'Drydown · 4–12h+',
    desktopWidthClass: 'md:w-full',
  },
];

export function NotePyramidExplorer({
  filters,
  facets,
  onChange,
}: NotePyramidExplorerProps) {
  const [activeTier, setActiveTier] = useState<PyramidTierKey>('top');
  const [tierSearch, setTierSearch] = useState('');

  const tierSelections: Record<PyramidTierKey, string[]> = {
    top: filters.topNotes || [],
    heart: filters.middleNotes || [],
    base: filters.baseNotes || [],
  };

  const totalSelectedCount =
    tierSelections.top.length + tierSelections.heart.length + tierSelections.base.length;

  const activeTierMeta = TIER_META.find((t) => t.key === activeTier) || TIER_META[0];

  const availablePool = useMemo(() => {
    const serverList = facets.pyramidNotes?.[activeTier];
    const baseList =
      serverList && serverList.length > 0 ? serverList : FALLBACK_TIER_NOTES[activeTier];
    const q = tierSearch.trim().toLowerCase();
    if (!q) return baseList.slice(0, 20);

    const tierFiltered = baseList.filter((n) => n.name.toLowerCase().includes(q));
    if (tierFiltered.length >= 6) return tierFiltered.slice(0, 20);

    const seen = new Set(tierFiltered.map((n) => n.name.toLowerCase()));
    const catalogExtras = facets.notes
      .filter((n) => n.name.toLowerCase().includes(q) && !seen.has(n.name.toLowerCase()))
      .slice(0, 20 - tierFiltered.length);
    return [...tierFiltered, ...catalogExtras];
  }, [facets.pyramidNotes, facets.notes, activeTier, tierSearch]);

  const toggleTierNote = (tierKey: PyramidTierKey, rawNote: string) => {
    const clean = rawNote.trim();
    if (!clean) return;
    const meta = TIER_META.find((t) => t.key === tierKey)!;
    const current = tierSelections[tierKey];
    const exists = current.some((n) => n.toLowerCase() === clean.toLowerCase());
    const next = exists
      ? current.filter((n) => n.toLowerCase() !== clean.toLowerCase())
      : [...current, clean].slice(0, 8);
    onChange({ [meta.filterField]: next, page: 1 });
  };

  const clearPyramid = () => {
    onChange({ topNotes: [], middleNotes: [], baseNotes: [], page: 1 });
  };

  return (
    <div
      role="region"
      aria-label="Note pyramid filter explorer"
      className="rounded-[8px] border-2 border-black bg-white p-3.5 text-black shadow-[4px_4px_0_0_#000] sm:border-4 sm:p-5 sm:shadow-[8px_8px_0_0_#000]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-3">
        <div>
          <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
            Olfactory Architecture
          </p>
          <h2 className="font-display text-2xl uppercase leading-none text-black sm:text-3xl">
            Note Pyramid Explorer
          </h2>
        </div>

        {totalSelectedCount > 0 && (
          <button
            type="button"
            onClick={clearPyramid}
            className="lg-btn inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Pyramid ({totalSelectedCount})</span>
          </button>
        )}
      </div>

      {/* Stepped Interactive 3-Tier Pyramid */}
      <div className="mt-4 flex flex-col items-center gap-2">
        {TIER_META.map((tier) => {
          const isFocused = activeTier === tier.key;
          const selected = tierSelections[tier.key];
          return (
            <div
              key={tier.key}
              className={`w-full rounded-[6px] border-2 border-black p-2.5 transition-colors sm:p-3 ${
                tier.desktopWidthClass
              } ${
                isFocused
                  ? 'bg-[#CCFF00] text-black shadow-[3px_3px_0_0_#000]'
                  : 'bg-[#F4F4F5] text-black hover:bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTier(tier.key)}
                  aria-pressed={isFocused}
                  className="flex min-h-[36px] flex-1 items-center justify-between gap-2 text-left"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-display text-lg uppercase leading-none text-black sm:text-xl">
                      {tier.title}
                    </span>
                    <span className="font-mono-tabular text-[11px] font-bold text-[#334155]">
                      {tier.timing}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] font-bold uppercase text-black">
                    {selected.length > 0 ? `${selected.length} active` : isFocused ? 'Editing' : 'Select'}
                  </span>
                </button>
              </div>

              {selected.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-black/25 pt-2">
                  {selected.map((noteName) => (
                    <button
                      key={noteName}
                      type="button"
                      onClick={() => toggleTierNote(tier.key, noteName)}
                      aria-label={`Remove ${noteName} from ${tier.title}`}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[4px] border-2 border-black bg-black px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-[#CCFF00] hover:bg-white hover:text-black"
                    >
                      <NoteThumbnail note={noteName} size="xs" />
                      <span>{noteName}</span>
                      <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Tier Note Palette */}
      <div className="mt-4 border-t-2 border-black pt-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-black">
            Pick {activeTierMeta.title}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tierSearch.trim()) return;
              toggleTierNote(activeTier, tierSearch);
              setTierSearch('');
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="pyramid-tier-note-input" className="sr-only">
              Add custom note to {activeTierMeta.title}
            </label>
            <input
              id="pyramid-tier-note-input"
              type="text"
              value={tierSearch}
              onChange={(e) => setTierSearch(e.target.value)}
              placeholder={`Search or add ${activeTier} note…`}
              className="h-10 min-w-0 flex-1 rounded-[6px] border-2 border-black bg-[#F4F4F5] px-3 text-xs font-medium text-black placeholder:text-[#475569] focus:bg-white focus:outline-none sm:w-56"
            />
            <button
              type="submit"
              disabled={!tierSearch.trim()}
              aria-label={`Add note to ${activeTierMeta.title}`}
              className="lg-btn inline-flex h-10 w-10 shrink-0 items-center justify-center disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {availablePool.map((item) => {
            const active = tierSelections[activeTier].some(
              (n) => n.toLowerCase() === item.name.toLowerCase()
            );
            return (
              <button
                key={item.name}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTierNote(activeTier, item.name)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[4px] border-2 border-black px-2 py-1 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#CCFF00] text-black shadow-[2px_2px_0_0_#000]'
                    : 'bg-[#F4F4F5] text-black hover:bg-white'
                }`}
              >
                <NoteThumbnail note={item.name} size="xs" />
                <span>{item.name}</span>
                {item.count > 0 && (
                  <span className="font-mono-tabular text-[10px] font-bold text-[#475569]">
                    {item.count.toLocaleString()}
                  </span>
                )}
              </button>
            );
          })}
          {availablePool.length === 0 && (
            <p className="text-xs font-medium text-[#475569]">
              Press + to add “{tierSearch.trim()}” to {activeTierMeta.title}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
