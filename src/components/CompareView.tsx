import { ArrowRight, Layers, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { CompareBottlesIcon } from './icons/FragranceIcons';

interface CompareViewProps {
  items: Fragrance[];
  onSelectFragrance: (fragrance: Fragrance) => void;
  onRemove: (fragrance: Fragrance) => void;
  onClearAll: () => void;
  onBrowseCatalog: () => void;
}

type HighlightFilter = 'all' | 'shared' | 'unique';
type CompareTab = 'matrix' | 'layering';

const HEAVY_BASE_ACCORDS = new Set([
  'oud',
  'amber',
  'leather',
  'woody',
  'balsamic',
  'smoky',
  'vanilla',
  'tobacco',
  'warm spicy',
]);

const BRIGHT_TOP_ACCORDS = new Set([
  'citrus',
  'fresh',
  'aquatic',
  'green',
  'aromatic',
  'marine',
  'ozonic',
  'floral',
]);

export function CompareView({
  items,
  onSelectFragrance,
  onRemove,
  onClearAll,
  onBrowseCatalog,
}: CompareViewProps) {
  const [highlightMode, setHighlightMode] = useState<HighlightFilter>('all');
  const [activeTab, setActiveTab] = useState<CompareTab>('matrix');
  const [basePairIndex, setBasePairIndex] = useState(0);
  const [topPairIndex, setTopPairIndex] = useState(1);

  const {
    sharedNotes,
    uniqueNotesByBottle,
    sharedAccords,
    sharedNoteSet,
    similarityPct,
    accordMatrix,
  } = useMemo(() => {
    const noteFreq = new Map<string, number>();
    const accordFreq = new Map<string, number>();
    const unionNotes = new Set<string>();

    for (const item of items) {
      for (const note of new Set(item.allNotes.map((n) => n.toLowerCase()))) {
        unionNotes.add(note);
        noteFreq.set(note, (noteFreq.get(note) || 0) + 1);
      }
      for (const accord of new Set(item.mainAccords.map((a) => a.toLowerCase()))) {
        accordFreq.set(accord, (accordFreq.get(accord) || 0) + 1);
      }
    }

    const sNotes = Array.from(noteFreq.entries())
      .filter(([, cnt]) => cnt >= 2)
      .map(([name]) => name);
    const sSet = new Set(sNotes);

    const uniqueMap: Record<string, string[]> = {};
    for (const item of items) {
      uniqueMap[item.id] = item.allNotes.filter((n) => !sSet.has(n.toLowerCase()));
    }

    const sAccords = Array.from(accordFreq.entries())
      .filter(([, cnt]) => cnt >= 2)
      .map(([name]) => name);

    const sim =
      items.length >= 2 && unionNotes.size > 0
        ? Math.round((sNotes.length / unionNotes.size) * 100)
        : null;

    const matrix = Array.from(accordFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([accord, sharedBy]) => ({
        accord: accord.charAt(0).toUpperCase() + accord.slice(1),
        sharedBy,
      }));

    return {
      sharedNotes: sNotes,
      uniqueNotesByBottle: uniqueMap,
      sharedAccords: sAccords,
      sharedNoteSet: sSet,
      similarityPct: sim,
      accordMatrix: matrix,
    };
  }, [items]);

  const layeringAnalysis = useMemo(() => {
    if (items.length < 2) return null;
    const baseItem = items[basePairIndex % items.length];
    const topItem = items[topPairIndex % items.length];
    if (!baseItem || !topItem || baseItem.id === topItem.id) return null;

    const baseNoteSet = new Set(baseItem.allNotes.map((n) => n.toLowerCase()));
    const bridgeNotes = topItem.allNotes.filter((n) => baseNoteSet.has(n.toLowerCase()));

    const baseAccordSet = new Set(baseItem.mainAccords.map((a) => a.toLowerCase()));
    const bridgeAccords = topItem.mainAccords.filter((a) => baseAccordSet.has(a.toLowerCase()));

    const baseWeight = baseItem.mainAccords.filter((a) =>
      HEAVY_BASE_ACCORDS.has(a.toLowerCase())
    ).length;
    const topBrightness = topItem.mainAccords.filter((a) =>
      BRIGHT_TOP_ACCORDS.has(a.toLowerCase())
    ).length;

    let harmonyLabel = 'Complementary Contrast';
    let guidance = `Apply ${baseItem.name} first on pulse points, wait two to three minutes for the solvent to flash off, then mist ${topItem.name} lightly above.`;

    if (bridgeNotes.length >= 2 || bridgeAccords.length >= 2) {
      harmonyLabel = 'Shared Bridge Harmony';
      guidance = `Connected by ${[...bridgeAccords.slice(0, 2), ...bridgeNotes.slice(0, 2)].join(
        ', '
      )}, these two transition smoothly without accord clash.`;
    } else if (baseWeight >= 2 && topBrightness >= 1) {
      harmonyLabel = 'Anchor & Lift Structure';
      guidance = `${baseItem.name} anchors the drydown with deeper resin or timber weight while ${topItem.name} brightens the opening air.`;
    }

    return {
      baseItem,
      topItem,
      bridgeNotes: bridgeNotes.slice(0, 6),
      bridgeAccords: bridgeAccords.slice(0, 4),
      contrastNotesBase: baseItem.allNotes
        .filter((n) => !topItem.allNotes.some((t) => t.toLowerCase() === n.toLowerCase()))
        .slice(0, 4),
      contrastNotesTop: topItem.allNotes
        .filter((n) => !baseItem.allNotes.some((b) => b.toLowerCase() === n.toLowerCase()))
        .slice(0, 4),
      harmonyLabel,
      guidance,
    };
  }, [items, basePairIndex, topPairIndex]);

  const renderHighlightedNotes = (notes: string[]) => {
    const filtered =
      highlightMode === 'shared'
        ? notes.filter((n) => sharedNoteSet.has(n.toLowerCase()))
        : highlightMode === 'unique'
        ? notes.filter((n) => !sharedNoteSet.has(n.toLowerCase()))
        : notes;

    if (filtered.length === 0) return '—';
    return (
      <span className="leading-relaxed">
        {filtered.map((n, idx) => {
          const isShared = sharedNoteSet.has(n.toLowerCase());
          return (
            <span key={`${n}-${idx}`}>
              {idx > 0 && <span className="text-[#8E867B]">, </span>}
              <span
                className={
                  isShared
                    ? 'bg-[#CCFF00] px-1 font-bold text-black underline decoration-black underline-offset-2'
                    : ''
                }
              >
                {n}
              </span>
            </span>
          );
        })}
      </span>
    );
  };

  return (
    <section aria-labelledby="compare-heading" className="text-white">
      <div className="mb-4 flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
        <div>
          <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
            Comparison &amp; Layering
          </p>
          <h1
            id="compare-heading"
            className="mt-1 font-display text-3xl uppercase text-white [text-shadow:4px_4px_0_#000] sm:mt-1.5 sm:text-5xl"
          >
            Comparison Spec Sheet
          </h1>
          <p className="mt-1 hidden max-w-[46ch] text-sm font-normal text-[#E4E4E7] sm:block">
            Compare up to four bottles for shared notes and layering harmony.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {items.length >= 2 && (
            <div className="lg-pill-track inline-flex items-center gap-1 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('matrix')}
                className={`lg-pill px-2.5 py-1 text-[10px] font-medium sm:px-3.5 sm:py-1.5 sm:text-xs ${
                  activeTab === 'matrix'
                    ? 'lg-pill-active text-black'
                    : 'text-[#475569] hover:text-black'
                }`}
              >
                Spec Sheet
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('layering')}
                className={`lg-pill inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium sm:px-3.5 sm:py-1.5 sm:text-xs ${
                  activeTab === 'layering'
                    ? 'lg-pill-active text-black'
                    : 'text-[#475569] hover:text-black'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Layering Bench</span>
              </button>
            </div>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="lg-btn inline-flex min-h-[32px] items-center gap-1.5 px-3 text-[10px] text-black sm:min-h-[38px] sm:px-4 sm:text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="lg-panel rounded-[8px] px-6 py-12 text-center text-black sm:py-16">
          <CompareBottlesIcon className="mx-auto h-7 w-7 text-black" />
          <h2 className="mt-3 font-display text-2xl uppercase text-black">
            No fragrances staged for comparison
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-xs font-normal text-[#475569] sm:text-sm">
            Select Compare on up to four catalog entries to inspect shared notes, accord overlap, and layering compatibility.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="lg-btn-primary mt-5 inline-flex min-h-[34px] items-center gap-1.5 px-4 py-1.5 text-[10px] sm:mt-6 sm:min-h-[42px] sm:gap-2 sm:px-6 sm:py-2 sm:text-xs"
          >
            <span>Browse Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : activeTab === 'layering' && items.length >= 2 ? (
        <div className="border-t-2 border-[#2E2E2E] pt-5 sm:pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#2E2E2E] pb-4 sm:pb-5">
            <div>
              <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.18em] text-[#CCFF00] sm:text-[11px]">
                Layering Bench
              </p>
              <h2 className="mt-1 font-display text-2xl uppercase text-white sm:text-3xl">
                Compose a Two-Bottle Layer
              </h2>
            </div>
            {layeringAnalysis && (
              <span className="font-mono-tabular text-xs font-medium text-[#CCFF00]">
                {layeringAnalysis.harmonyLabel}
              </span>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            <label className="block text-xs text-[var(--text-secondary)]">
              Step 1 · Base Anchor (Applied First)
              <select
                value={basePairIndex % items.length}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setBasePairIndex(idx);
                  if (idx === topPairIndex % items.length) {
                    setTopPairIndex((idx + 1) % items.length);
                  }
                }}
                className="lg-input mt-2 h-11 w-full px-3.5 text-sm"
              >
                {items.map((item, i) => (
                  <option key={item.id} value={i}>
                    {item.name} — {item.brandName}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs text-[var(--text-secondary)]">
              Step 2 · Top Veil (Mist Lighter)
              <select
                value={topPairIndex % items.length}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setTopPairIndex(idx);
                  if (idx === basePairIndex % items.length) {
                    setBasePairIndex((idx + 1) % items.length);
                  }
                }}
                className="lg-input mt-2 h-11 w-full px-3.5 text-sm"
              >
                {items.map((item, i) => (
                  <option key={item.id} value={i}>
                    {item.name} — {item.brandName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {layeringAnalysis && (
            <div className="lg-panel mt-6 grid grid-cols-1 gap-6 rounded-[8px] p-4 text-black sm:mt-8 sm:gap-8 sm:p-8 lg:grid-cols-12">
              <div className="flex items-center justify-center gap-3 sm:gap-5 lg:col-span-5">
                <button
                  type="button"
                  onClick={() => onSelectFragrance(layeringAnalysis.baseItem)}
                  className="w-28 min-w-0 flex-1 text-center sm:w-36 sm:flex-initial"
                >
                  <FragranceImageFrame
                    name={layeringAnalysis.baseItem.name}
                    brandName={layeringAnalysis.baseItem.brandName}
                    image={layeringAnalysis.baseItem.image}
                    size="card"
                  />
                  <p className="mt-2 truncate font-display text-base uppercase text-black">
                    {layeringAnalysis.baseItem.name}
                  </p>
                  <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                    Base Layer
                  </p>
                </button>

                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border-2 border-black bg-[#CCFF00] font-mono-tabular text-sm font-bold text-black sm:h-8 sm:w-8 sm:text-base"
                >
                  +
                </span>

                <button
                  type="button"
                  onClick={() => onSelectFragrance(layeringAnalysis.topItem)}
                  className="w-28 min-w-0 flex-1 text-center sm:w-36 sm:flex-initial"
                >
                  <FragranceImageFrame
                    name={layeringAnalysis.topItem.name}
                    brandName={layeringAnalysis.topItem.brandName}
                    image={layeringAnalysis.topItem.image}
                    size="card"
                  />
                  <p className="mt-2 truncate font-display text-base uppercase text-black">
                    {layeringAnalysis.topItem.name}
                  </p>
                  <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                    Top Veil
                  </p>
                </button>
              </div>

              <div className="space-y-4 lg:col-span-7">
                <p className="text-xs font-normal leading-relaxed text-[#334155] sm:text-sm">
                  {layeringAnalysis.guidance}
                </p>

                <dl className="grid grid-cols-1 gap-4 border-t-2 border-black pt-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                      Shared Bridge Notes
                    </dt>
                    <dd className="mt-1 font-normal text-black">
                      {layeringAnalysis.bridgeNotes.length > 0
                        ? layeringAnalysis.bridgeNotes.join(' · ')
                        : 'No direct note overlap (pure contrast)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                      Shared Accords
                    </dt>
                    <dd className="mt-1 font-normal capitalize text-black">
                      {layeringAnalysis.bridgeAccords.length > 0
                        ? layeringAnalysis.bridgeAccords.join(' · ')
                        : 'Contrasting accord families'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                      Anchor Contrasts ({layeringAnalysis.baseItem.name})
                    </dt>
                    <dd className="mt-1 font-normal text-[#334155]">
                      {layeringAnalysis.contrastNotesBase.join(', ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                      Veil Contrasts ({layeringAnalysis.topItem.name})
                    </dt>
                    <dd className="mt-1 font-normal text-[#334155]">
                      {layeringAnalysis.contrastNotesTop.join(', ') || '—'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-8">
          {/* Overlap Summary & Archival Accord Chart */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <div className="lg-panel flex flex-col justify-between rounded-[8px] p-3.5 text-black sm:p-5 lg:col-span-6">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-[#475569]">
                    Overlap Summary
                  </h2>
                  {similarityPct !== null && (
                    <span className="rounded-[4px] border border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-black">
                      {similarityPct}% shared note overlap
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-2 text-xs text-black sm:text-sm">
                  {sharedAccords.length > 0 ? (
                    <p>
                      <span className="font-medium text-[#475569]">Shared accords:</span>{' '}
                      <span className="font-normal capitalize text-black">{sharedAccords.join(' · ')}</span>
                    </p>
                  ) : (
                    <p className="text-xs font-normal text-[#475569]">
                      Select two or more entries to compare shared accords.
                    </p>
                  )}

                  {sharedNotes.length > 0 ? (
                    <p>
                      <span className="font-medium text-[#475569]">Shared notes:</span>{' '}
                      <span className="font-normal capitalize text-black">{sharedNotes.join(' · ')}</span>
                    </p>
                  ) : items.length >= 2 ? (
                    <p className="text-xs font-normal text-[#475569]">
                      Minimal exact note overlap — contrasting structures.
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-black pt-3.5 sm:mt-5 sm:pt-4">
                <span className="text-[11px] font-normal text-[#475569]">Display matrix notes:</span>
                <div className="lg-pill-track inline-flex items-center gap-1 p-1 text-xs">
                  {(['all', 'shared', 'unique'] as HighlightFilter[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setHighlightMode(mode)}
                      className={`lg-pill px-2.5 py-0.5 capitalize sm:px-3 sm:py-1 ${
                        highlightMode === mode
                          ? 'lg-pill-active font-semibold text-black'
                          : 'text-[#475569] hover:text-black'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {accordMatrix.length > 0 && (
              <div className="lg-panel rounded-[8px] p-4 text-black sm:p-5 lg:col-span-6">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-[#475569]">
                    Accord Frequency Across Selection
                  </h2>
                  <span className="font-mono-tabular text-[11px] font-normal text-[#475569]">
                    {items.length} compared
                  </span>
                </div>
                <div className="mt-3 h-[160px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={accordMatrix}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        horizontal={false}
                        stroke="var(--border-hairline)"
                        strokeDasharray="2 3"
                      />
                      <XAxis type="number" allowDecimals={false} domain={[0, items.length]} hide />
                      <YAxis
                        type="category"
                        dataKey="accord"
                        width={100}
                        tick={{ fill: 'var(--text-primary)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(0,0,0,0.06)' }}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '3px solid #000000',
                          borderRadius: 4,
                          color: '#000000',
                          fontSize: 12,
                          fontFamily: 'Space Mono, monospace',
                          boxShadow: '4px 4px 0 0 #000000',
                        }}
                        formatter={(val: unknown) => [`${val} of ${items.length} bottles`, 'Present in']}
                      />
                      <Bar dataKey="sharedBy" radius={[0, 3, 3, 0]} barSize={10}>
                        {accordMatrix.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.sharedBy >= 2 ? '#000000' : '#475569'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Stacked Spec Cards (avoid horizontal scroll on phones) */}
          <div className="space-y-4 md:hidden">
            {items.map((item) => {
              const wears = item.scento?.detail.wears
                ? [
                    ...item.scento.detail.wears.seasons,
                    ...item.scento.detail.wears.hours,
                  ].slice(0, 3)
                : [];
              const chars = item.scento?.detail.character_words.slice(0, 2) || [];
              const seasonLine = [...wears, ...chars].join(' · ');

              return (
                <article key={`mobile-${item.id}`} className="lg-panel rounded-[8px] p-3.5 text-black">
                  <div className="flex items-start gap-3 border-b-2 border-black pb-3">
                    <button
                      type="button"
                      onClick={() => onSelectFragrance(item)}
                      className="w-20 shrink-0"
                    >
                      <FragranceImageFrame
                        name={item.name}
                        brandName={item.brandName}
                        image={item.image}
                        size="card"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectFragrance(item)}
                          className="min-w-0 text-left"
                        >
                          <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.1em] text-[#475569]">
                            {item.brandName}
                          </p>
                          <h3 className="mt-0.5 font-display text-xl uppercase leading-none text-black">
                            {item.name}
                          </h3>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(item)}
                          aria-label={`Remove ${item.name} from comparison`}
                          className="lg-btn inline-flex h-7 w-7 shrink-0 items-center justify-center"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-1.5 font-mono-tabular text-[11px] font-normal text-[#475569]">
                        {[
                          item.releaseYear || '—',
                          item.gender,
                          item.ratingValue !== null
                            ? `${item.ratingValue.toFixed(2)} (${item.ratingCount.toLocaleString()})`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-3 space-y-2 text-xs">
                    {item.mainAccords.length > 0 && (
                      <div>
                        <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                          Main Accords
                        </dt>
                        <dd className="mt-0.5 font-normal capitalize text-black">
                          {item.mainAccords.join(' · ')}
                        </dd>
                      </div>
                    )}
                    {seasonLine && (
                      <div>
                        <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                          Season &amp; Character
                        </dt>
                        <dd className="mt-0.5 font-normal capitalize text-[#334155]">{seasonLine}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                        Top Notes
                      </dt>
                      <dd className="mt-0.5 font-normal text-[#334155]">{renderHighlightedNotes(item.topNotes)}</dd>
                    </div>
                    <div>
                      <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                        Heart Notes
                      </dt>
                      <dd className="mt-0.5 font-normal text-[#334155]">
                        {renderHighlightedNotes(item.middleNotes)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                        Base Notes
                      </dt>
                      <dd className="mt-0.5 font-normal text-[#334155]">{renderHighlightedNotes(item.baseNotes)}</dd>
                    </div>
                    <div>
                      <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                        Distinctive Notes
                      </dt>
                      <dd className="mt-0.5 font-normal text-[#334155]">
                        {uniqueNotesByBottle[item.id]?.slice(0, 6).join(', ') || '—'}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>

          {/* Crisp Side-by-Side Spec Sheet (Tablet & Desktop) */}
          <div className="lg-panel hidden overflow-x-auto rounded-[8px] text-black md:block">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-black bg-[#F8FAFC]">
                  <th className="w-44 p-4 align-top font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#475569]">
                    Specification
                  </th>
                  {items.map((item) => (
                    <th key={item.id} className="min-w-[180px] p-4 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectFragrance(item)}
                          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                        >
                          <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.12em] text-[#475569]">
                            {item.brandName}
                          </p>
                          <p className="mt-0.5 font-display text-lg uppercase text-black hover:underline">
                            {item.name}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(item)}
                          aria-label={`Remove ${item.name} from comparison`}
                          className="lg-btn inline-flex h-8 w-8 shrink-0 items-center justify-center text-black"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="mt-3 w-24">
                        <FragranceImageFrame
                          name={item.name}
                          brandName={item.brandName}
                          image={item.image}
                          size="card"
                        />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Release &amp; Audience</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 font-mono-tabular text-xs text-[var(--text-primary)]">
                      {item.releaseYear || '—'} ·{' '}
                      <span className="font-sans capitalize">{item.gender}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Concentration / Family</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-xs text-[var(--text-primary)]">
                      {item.scento?.detail.concentration || item.scento?.detail.family
                        ? [item.scento?.detail.concentration, item.scento?.detail.family]
                            .filter(Boolean)
                            .join(' · ')
                        : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Season &amp; Character</th>
                  {items.map((item) => {
                    const wears = item.scento?.detail.wears
                      ? [
                          ...item.scento.detail.wears.seasons,
                          ...item.scento.detail.wears.hours,
                        ].slice(0, 3)
                      : [];
                    const chars = item.scento?.detail.character_words.slice(0, 2) || [];
                    const line = [...wears, ...chars].join(' · ');
                    return (
                      <td key={item.id} className="p-4 text-xs capitalize text-[var(--text-secondary)]">
                        {line || '—'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Community Score</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 font-mono-tabular text-xs text-[var(--text-primary)]">
                      {item.ratingValue !== null
                        ? `${item.ratingValue.toFixed(2)} (${item.ratingCount.toLocaleString()})`
                        : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Main Accords</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-xs leading-relaxed text-[var(--text-primary)]">
                      {item.mainAccords.length > 0 ? item.mainAccords.join(' · ') : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Top Notes</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-xs text-[var(--text-secondary)]">
                      {renderHighlightedNotes(item.topNotes)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Heart Notes</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-xs text-[var(--text-secondary)]">
                      {renderHighlightedNotes(item.middleNotes)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Base Notes</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-xs text-[var(--text-secondary)]">
                      {renderHighlightedNotes(item.baseNotes)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Distinctive Notes</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {uniqueNotesByBottle[item.id]?.slice(0, 6).join(', ') || '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-xs font-medium text-[var(--text-secondary)]">Perfumers</th>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.perfumers.length > 0 ? item.perfumers.join(', ') : '—'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
