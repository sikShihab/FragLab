import { ArrowRight, Layers, Scale, Sparkles, Trash2, X } from 'lucide-react';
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
import { OlfactoryOrbit3D } from './three/OlfactoryOrbit3D';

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
                    ? 'font-semibold text-[#8C5A32] underline decoration-[#8C5A32]/45 underline-offset-2'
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
    <section aria-labelledby="compare-heading" className="text-[var(--text-primary)]">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Comparison &amp; Layering
          </p>
          <h1
            id="compare-heading"
            className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl"
          >
            Comparison Spec Sheet
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Weigh up to four formulations side by side — isolate shared vs. distinctive notes or test botanical layering pairs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {items.length >= 2 && (
            <div className="lg-pill-track inline-flex items-center gap-1 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('matrix')}
                className={`lg-pill px-3.5 py-1.5 text-xs font-medium ${
                  activeTab === 'matrix'
                    ? 'lg-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Spec Sheet
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('layering')}
                className={`lg-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium ${
                  activeTab === 'layering'
                    ? 'lg-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
              className="lg-btn inline-flex min-h-[38px] items-center gap-1.5 px-4 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="lg-panel rounded-2xl py-16 px-6 text-center">
          <Scale className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
            No fragrances staged for comparison
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
            Select Compare on up to four catalog entries to inspect shared notes, accord overlap, and layering compatibility.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="lg-btn-primary mt-6 inline-flex min-h-[42px] items-center gap-2 px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em]"
          >
            <span>Browse Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : activeTab === 'layering' && items.length >= 2 ? (
        <div className="border-t border-[var(--border-hairline)] pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                Layering Bench
              </p>
              <h2 className="mt-1 font-display text-3xl font-semibold text-[var(--text-primary)]">
                Compose a Two-Bottle Layer
              </h2>
            </div>
            {layeringAnalysis && (
              <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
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
            <div className="lg-panel mt-8 grid grid-cols-1 gap-8 rounded-2xl p-6 sm:p-8 lg:grid-cols-12">
              <div className="flex items-center justify-center gap-5 lg:col-span-5">
                <button
                  type="button"
                  onClick={() => onSelectFragrance(layeringAnalysis.baseItem)}
                  className="w-36 text-center"
                >
                  <FragranceImageFrame
                    name={layeringAnalysis.baseItem.name}
                    brandName={layeringAnalysis.baseItem.brandName}
                    image={layeringAnalysis.baseItem.image}
                    size="card"
                  />
                  <p className="mt-2 truncate font-display text-base font-semibold text-[var(--text-primary)]">
                    {layeringAnalysis.baseItem.name}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                    Base Layer
                  </p>
                </button>

                <Sparkles className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => onSelectFragrance(layeringAnalysis.topItem)}
                  className="w-36 text-center"
                >
                  <FragranceImageFrame
                    name={layeringAnalysis.topItem.name}
                    brandName={layeringAnalysis.topItem.brandName}
                    image={layeringAnalysis.topItem.image}
                    size="card"
                  />
                  <p className="mt-2 truncate font-display text-base font-semibold text-[var(--text-primary)]">
                    {layeringAnalysis.topItem.name}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                    Top Veil
                  </p>
                </button>
              </div>

              <div className="space-y-4 lg:col-span-7">
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {layeringAnalysis.guidance}
                </p>

                <dl className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                      Shared Bridge Notes
                    </dt>
                    <dd className="mt-1 text-[var(--text-primary)]">
                      {layeringAnalysis.bridgeNotes.length > 0
                        ? layeringAnalysis.bridgeNotes.join(' · ')
                        : 'No direct note overlap (pure contrast)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                      Shared Accords
                    </dt>
                    <dd className="mt-1 capitalize text-[var(--text-primary)]">
                      {layeringAnalysis.bridgeAccords.length > 0
                        ? layeringAnalysis.bridgeAccords.join(' · ')
                        : 'Contrasting accord families'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Anchor Contrasts ({layeringAnalysis.baseItem.name})
                    </dt>
                    <dd className="mt-1 text-[var(--text-secondary)]">
                      {layeringAnalysis.contrastNotesBase.join(', ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Veil Contrasts ({layeringAnalysis.topItem.name})
                    </dt>
                    <dd className="mt-1 text-[var(--text-secondary)]">
                      {layeringAnalysis.contrastNotesTop.join(', ') || '—'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Interactive 3D Harmonic Deck */}
          <div className="grid grid-cols-1 gap-8 pb-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <OlfactoryOrbit3D
                mode="compare"
                compareItems={items}
                onSelectCompareItem={onSelectFragrance}
              />
            </div>

            <div className="flex flex-col justify-between pt-2 lg:col-span-7">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                    Olfactory Overlap Summary
                  </h2>
                  {similarityPct !== null && (
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-primary)]">
                      {similarityPct}% shared note overlap
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-2.5 text-sm text-[var(--text-primary)]">
                  {sharedAccords.length > 0 ? (
                    <p>
                      <span className="font-medium text-[var(--text-secondary)]">Shared accords:</span>{' '}
                      <span className="capitalize">{sharedAccords.join(' · ')}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Select two or more creations to highlight shared accords.
                    </p>
                  )}

                  {sharedNotes.length > 0 ? (
                    <p>
                      <span className="font-medium text-[var(--text-secondary)]">Shared notes:</span>{' '}
                      <span className="capitalize text-[var(--accent-primary)]">{sharedNotes.join(' · ')}</span>
                    </p>
                  ) : items.length >= 2 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Minimal exact note overlap — contrasting olfactory structures.
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                <span className="text-[11px] text-[var(--text-secondary)]">Display matrix notes:</span>
                <div className="lg-pill-track inline-flex items-center gap-1 p-1 text-xs">
                  {(['all', 'shared', 'unique'] as HighlightFilter[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setHighlightMode(mode)}
                      className={`lg-pill px-3 py-1 capitalize ${
                        highlightMode === mode
                          ? 'lg-pill-active font-semibold text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {accordMatrix.length > 0 && (
              <div className="lg-panel rounded-2xl p-5 lg:col-span-12">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                    Accord Frequency Across Selection
                  </h2>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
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
                        cursor={{ fill: 'rgba(140,90,50,0.08)' }}
                        contentStyle={{
                          backgroundColor: 'var(--bg-elevated)',
                          border: '1px solid var(--border-hairline-strong)',
                          borderRadius: 12,
                          color: 'var(--text-primary)',
                          fontSize: 12,
                          boxShadow: 'var(--lg-shadow)',
                        }}
                        formatter={(val: unknown) => [`${val} of ${items.length} bottles`, 'Present in']}
                      />
                      <Bar dataKey="sharedBy" radius={[0, 4, 4, 0]} barSize={10}>
                        {accordMatrix.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.sharedBy >= 2 ? 'var(--accent-primary)' : 'var(--chart-ochre)'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Crisp Side-by-Side Spec Sheet */}
          <div className="lg-panel overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/55">
                  <th className="w-44 p-4 align-top text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Specification
                  </th>
                  {items.map((item) => (
                    <th key={item.id} className="min-w-[180px] p-4 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectFragrance(item)}
                          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        >
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                            {item.brandName}
                          </p>
                          <p className="mt-0.5 font-display text-lg font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]">
                            {item.name}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(item)}
                          aria-label={`Remove ${item.name} from comparison`}
                          className="lg-btn inline-flex h-7 w-7 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <X className="h-3.5 w-3.5" />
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
