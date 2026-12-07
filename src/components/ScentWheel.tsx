import { ArrowRight, Orbit, RotateCcw, RotateCw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { fetchCatalogPage } from '../lib/api';
import type { Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { OlfactoryOrbit3D } from './three/OlfactoryOrbit3D';

export interface ScentFamilyNode {
  id: string;
  label: string;
  accordQuery: string;
  swatch: string;
  description: string;
  subfamilies: { name: string; noteQuery: string; hint: string }[];
  keyMaterials: { label: string; noteQuery: string }[];
}

const SCENT_FAMILIES: ScentFamilyNode[] = [
  {
    id: 'fresh',
    label: 'Fresh',
    accordQuery: 'fresh',
    swatch: '#0E857A',
    description: 'Snapped green stems, cool linen air, and clean skin musks.',
    subfamilies: [
      { name: 'Crisp Green', noteQuery: 'galbanum', hint: 'Fig leaf, petitgrain' },
      { name: 'Aldehydic', noteQuery: 'aldehydes', hint: 'Pressed linen, white musk' },
      { name: 'Tea & Leaf', noteQuery: 'green tea', hint: 'Steamed leaf, bamboo' },
    ],
    keyMaterials: [
      { label: 'Bergamot', noteQuery: 'bergamot' },
      { label: 'Fig Leaf', noteQuery: 'fig' },
      { label: 'Green Tea', noteQuery: 'green tea' },
      { label: 'White Musk', noteQuery: 'musk' },
    ],
  },
  {
    id: 'citrus',
    label: 'Citrus',
    accordQuery: 'citrus',
    swatch: '#D98A36',
    description: 'Cold-pressed rinds and bitter petitgrain for bright openings.',
    subfamilies: [
      { name: 'Bergamot', noteQuery: 'bergamot', hint: 'Calabrian peel' },
      { name: 'Yuzu & Peel', noteQuery: 'yuzu', hint: 'Mandarin, sharp yuzu' },
      { name: 'Neroli', noteQuery: 'neroli', hint: 'Orange blossom water' },
    ],
    keyMaterials: [
      { label: 'Bergamot', noteQuery: 'bergamot' },
      { label: 'Blood Orange', noteQuery: 'orange' },
      { label: 'Yuzu', noteQuery: 'yuzu' },
      { label: 'Neroli', noteQuery: 'neroli' },
    ],
  },
  {
    id: 'aquatic',
    label: 'Aquatic',
    accordQuery: 'aquatic',
    swatch: '#4FA8B8',
    description: 'Mineral sea salt, rain on dark stone, and transparent coastal air.',
    subfamilies: [
      { name: 'Salt Mist', noteQuery: 'sea salt', hint: 'Kelp, driftwood' },
      { name: 'Ozonic', noteQuery: 'calone', hint: 'Wet stone, rain' },
      { name: 'Ambergris', noteQuery: 'ambergris', hint: 'Mineral cedar, sage' },
    ],
    keyMaterials: [
      { label: 'Sea Salt', noteQuery: 'sea salt' },
      { label: 'Ambergris', noteQuery: 'ambergris' },
      { label: 'Water Lily', noteQuery: 'lotus' },
      { label: 'Driftwood', noteQuery: 'cedar' },
    ],
  },
  {
    id: 'aromatic',
    label: 'Aromatic',
    accordQuery: 'aromatic',
    swatch: '#5B8A72',
    description: 'Dry lavender, wild rosemary, clary sage, and fougère backbone.',
    subfamilies: [
      { name: 'Fougère', noteQuery: 'lavender', hint: 'Lavender, oakmoss' },
      { name: 'Herbal', noteQuery: 'sage', hint: 'Clary sage, rosemary' },
      { name: 'Juniper', noteQuery: 'juniper', hint: 'Gin botanicals, pine' },
    ],
    keyMaterials: [
      { label: 'Lavender', noteQuery: 'lavender' },
      { label: 'Clary Sage', noteQuery: 'sage' },
      { label: 'Rosemary', noteQuery: 'rosemary' },
      { label: 'Juniper Berry', noteQuery: 'juniper' },
    ],
  },
  {
    id: 'floral',
    label: 'Floral',
    accordQuery: 'floral',
    swatch: '#B4635E',
    description: 'Garden rosewater, powdery iris root, and nocturnal jasmine.',
    subfamilies: [
      { name: 'Rose', noteQuery: 'rose', hint: 'Damask rose, peony' },
      { name: 'White Floral', noteQuery: 'jasmine', hint: 'Jasmine, tuberose' },
      { name: 'Orris', noteQuery: 'iris', hint: 'Iris butter, violet' },
    ],
    keyMaterials: [
      { label: 'Damask Rose', noteQuery: 'rose' },
      { label: 'Jasmine', noteQuery: 'jasmine' },
      { label: 'Iris', noteQuery: 'iris' },
      { label: 'Tuberose', noteQuery: 'tuberose' },
    ],
  },
  {
    id: 'woody',
    label: 'Woody',
    accordQuery: 'woody',
    swatch: '#A85D2A',
    description: 'Dry pencil cedar, earthy vetiver root, and creamy sandalwood.',
    subfamilies: [
      { name: 'Vetiver', noteQuery: 'vetiver', hint: 'Haitian vetiver, cedar' },
      { name: 'Sandalwood', noteQuery: 'sandalwood', hint: 'Mysore creaminess' },
      { name: 'Oud & Woods', noteQuery: 'oud', hint: 'Agarwood, patchouli' },
    ],
    keyMaterials: [
      { label: 'Cedar', noteQuery: 'cedar' },
      { label: 'Vetiver', noteQuery: 'vetiver' },
      { label: 'Sandalwood', noteQuery: 'sandalwood' },
      { label: 'Patchouli', noteQuery: 'patchouli' },
    ],
  },
  {
    id: 'spicy',
    label: 'Spicy',
    accordQuery: 'warm spicy',
    swatch: '#D15B1D',
    description: 'Cracked green cardamom, saffron threads, pink pepper, and bark.',
    subfamilies: [
      { name: 'Cool Spice', noteQuery: 'cardamom', hint: 'Cardamom, pink pepper' },
      { name: 'Saffron', noteQuery: 'saffron', hint: 'Saffron, cinnamon' },
      { name: 'Rhizome', noteQuery: 'ginger', hint: 'Ginger, black pepper' },
    ],
    keyMaterials: [
      { label: 'Cardamom', noteQuery: 'cardamom' },
      { label: 'Saffron', noteQuery: 'saffron' },
      { label: 'Pink Pepper', noteQuery: 'pink pepper' },
      { label: 'Cinnamon', noteQuery: 'cinnamon' },
    ],
  },
  {
    id: 'amber',
    label: 'Amber',
    accordQuery: 'amber',
    swatch: '#C4712B',
    description: 'Labdanum resin, church incense tears, and golden benzoin.',
    subfamilies: [
      { name: 'Incense', noteQuery: 'frankincense', hint: 'Olibanum, myrrh' },
      { name: 'Labdanum', noteQuery: 'labdanum', hint: 'Cistus, warm suede' },
      { name: 'Benzoin', noteQuery: 'benzoin', hint: 'Siam benzoin, resin' },
    ],
    keyMaterials: [
      { label: 'Labdanum', noteQuery: 'labdanum' },
      { label: 'Incense', noteQuery: 'incense' },
      { label: 'Benzoin', noteQuery: 'benzoin' },
      { label: 'Myrrh', noteQuery: 'myrrh' },
    ],
  },
  {
    id: 'gourmand',
    label: 'Gourmand',
    accordQuery: 'sweet',
    swatch: '#8B5A3C',
    description: 'Toasted tonka bean, dark rum, roasted cacao, and cured vanilla.',
    subfamilies: [
      { name: 'Vanilla', noteQuery: 'vanilla', hint: 'Bourbon pod, tonka' },
      { name: 'Espresso', noteQuery: 'coffee', hint: 'Roasted bean, hazelnut' },
      { name: 'Spirit', noteQuery: 'rum', hint: 'Aged rum, cacao' },
    ],
    keyMaterials: [
      { label: 'Vanilla', noteQuery: 'vanilla' },
      { label: 'Tonka Bean', noteQuery: 'tonka' },
      { label: 'Praline', noteQuery: 'praline' },
      { label: 'Coffee', noteQuery: 'coffee' },
    ],
  },
];

interface ScentWheelProps {
  onSelectFragrance: (fragrance: Fragrance) => void;
  onExploreAccord: (accord: string, noteQuery?: string) => void;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArcWedge(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
) {
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, endAngle);
  const p3 = polarToCartesian(cx, cy, innerR, endAngle);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

export function ScentWheel({ onSelectFragrance, onExploreAccord }: ScentWheelProps) {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [activeIndex, setActiveIndex] = useState(5);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedNote, setSelectedNote] = useState<string>('');
  const [samples, setSamples] = useState<Fragrance[]>([]);
  const [sampleTotal, setSampleTotal] = useState(0);
  const [loadingSamples, setLoadingSamples] = useState(false);

  const activeFamily = SCENT_FAMILIES[activeIndex];
  const displayFamily = hoveredIndex !== null ? SCENT_FAMILIES[hoveredIndex] : activeFamily;

  const sliceDeg = 360 / SCENT_FAMILIES.length;
  const dialRotation = activeIndex * sliceDeg + sliceDeg / 2;

  useEffect(() => {
    const controller = new AbortController();
    setLoadingSamples(true);

    fetchCatalogPage(
      {
        q: '',
        brand: '',
        perfumer: '',
        country: '',
        gender: 'all',
        category: 'all',
        accord: activeFamily.accordQuery,
        note: selectedNote,
        notes: [],
        yearMin: '',
        yearMax: '',
        minRating: '',
        minVotes: '100',
        hasImage: true,
        sort: 'rating_count_desc',
        page: 1,
        pageSize: 4,
      },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          setSamples(res.items);
          setSampleTotal(res.total);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSamples(false);
      });

    return () => controller.abort();
  }, [activeFamily.accordQuery, selectedNote]);

  const handleSelectFamily = (idx: number) => {
    setActiveIndex(idx);
    setSelectedNote('');
  };

  return (
    <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
      {/* Left: 3D Olfactory Constellation OR 2D Dial */}
      <div className="flex flex-col items-center lg:col-span-5">
        <div className="mb-4 flex w-full items-center justify-between gap-2">
          <div className="lg-pill-track inline-flex items-center gap-1 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`lg-pill inline-flex items-center gap-1.5 px-3 py-1 font-medium ${
                viewMode === '3d' ? 'lg-pill-active text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Orbit className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>3D Orbit</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`lg-pill px-3 py-1 font-medium ${
                viewMode === '2d' ? 'lg-pill-active text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              2D Dial
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleSelectFamily((activeIndex - 1 + SCENT_FAMILIES.length) % SCENT_FAMILIES.length)
              }
              aria-label="Previous family"
              className="lg-btn inline-flex h-8 w-8 items-center justify-center"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {String(activeIndex + 1).padStart(2, '0')} / {String(SCENT_FAMILIES.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => handleSelectFamily((activeIndex + 1) % SCENT_FAMILIES.length)}
              aria-label="Next family"
              className="lg-btn inline-flex h-8 w-8 items-center justify-center"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {viewMode === '3d' ? (
          <div className="w-full">
            <OlfactoryOrbit3D
              mode="families"
              families={SCENT_FAMILIES}
              activeFamilyIndex={activeIndex}
              onSelectFamily={handleSelectFamily}
            />
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {SCENT_FAMILIES.map((fam, idx) => (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => handleSelectFamily(idx)}
                  className={`lg-pill px-2.5 py-1 text-[11px] font-medium ${
                    idx === activeIndex ? 'lg-btn-primary' : 'lg-pill-idle'
                  }`}
                >
                  {fam.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative w-full max-w-[360px]">
            <svg
              viewBox="0 0 400 400"
              className="h-auto w-full select-none"
              role="img"
              aria-label="Olfactory dial across nine fragrance families"
            >
              <circle
                cx={200}
                cy={200}
                r={186}
                fill="none"
                stroke="var(--border-hairline-strong)"
                strokeWidth={0.8}
              />
              <circle
                cx={200}
                cy={200}
                r={68}
                fill="var(--bg-elevated)"
                stroke="var(--border-hairline-strong)"
                strokeWidth={0.9}
              />

              {SCENT_FAMILIES.map((fam, idx) => {
                const startAngle = idx * sliceDeg;
                const endAngle = startAngle + sliceDeg;
                const midAngle = startAngle + sliceDeg / 2;
                const isSelected = idx === activeIndex;
                const isHovered = idx === hoveredIndex;
                const labelPt = polarToCartesian(200, 200, 126, midAngle);

                return (
                  <g
                    key={fam.id}
                    onClick={() => handleSelectFamily(idx)}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${fam.label}`}
                    aria-pressed={isSelected}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectFamily(idx);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <path
                      d={describeArcWedge(
                        200,
                        200,
                        72,
                        isSelected ? 176 : isHovered ? 172 : 168,
                        startAngle + 1,
                        endAngle - 1
                      )}
                      fill={fam.swatch}
                      fillOpacity={isSelected ? 0.88 : isHovered ? 0.5 : 0.25}
                      style={{ transition: 'all 220ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                    />
                    <text
                      x={labelPt.x}
                      y={labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="pointer-events-none font-display text-[12px] font-semibold"
                      fill={isSelected ? '#FAF7F0' : 'var(--text-primary)'}
                    >
                      {fam.label}
                    </text>
                  </g>
                );
              })}

              <motion.g
                animate={{ rotate: dialRotation }}
                transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                style={{ transformOrigin: '200px 200px' }}
                className="pointer-events-none"
              >
                <line
                  x1={200}
                  y1={142}
                  x2={200}
                  y2={125}
                  stroke="var(--accent-primary)"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              </motion.g>

              <text
                x={200}
                y={194}
                textAnchor="middle"
                fill="var(--text-primary)"
                className="font-display text-[20px] font-semibold"
              >
                {displayFamily.label}
              </text>
              <text
                x={200}
                y={214}
                textAnchor="middle"
                fill="var(--text-secondary)"
                className="font-mono-tabular text-[9.5px] uppercase tracking-[0.16em]"
              >
                {selectedNote || 'Family Index'}
              </text>
            </svg>
          </div>
        )}
      </div>

      {/* Right: Clean Family Folio & Live Matching Bottles */}
      <div className="min-w-0 lg:col-span-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeFamily.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <div className="pb-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="font-display text-3xl font-semibold text-[var(--text-primary)]">
                  {activeFamily.label}
                </h3>
                <button
                  type="button"
                  onClick={() => onExploreAccord(activeFamily.accordQuery, selectedNote || undefined)}
                  className="lg-btn inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold"
                >
                  <span>
                    Browse {activeFamily.label}
                    {selectedNote ? ` · ${selectedNote}` : ''}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 max-w-[56ch] text-sm text-[var(--text-secondary)]">
                {activeFamily.description}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
                {activeFamily.keyMaterials.map((mat) => {
                  const active = selectedNote === mat.noteQuery;
                  return (
                    <button
                      key={mat.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedNote(active ? '' : mat.noteQuery)}
                      className={`lg-pill px-3 py-1 font-medium ${
                        active ? 'lg-btn-primary' : 'lg-pill-idle'
                      }`}
                    >
                      {mat.label}
                    </button>
                  );
                })}
                {selectedNote && (
                  <button
                    type="button"
                    onClick={() => setSelectedNote('')}
                    aria-label="Clear note filter"
                    className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Borderless Surface Subfamilies */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {activeFamily.subfamilies.map((sub) => {
                const isSubActive = selectedNote === sub.noteQuery;
                return (
                  <button
                    key={sub.name}
                    type="button"
                    aria-pressed={isSubActive}
                    onClick={() => setSelectedNote(isSubActive ? '' : sub.noteQuery)}
                    className={`rounded-2xl px-3.5 py-3 text-left transition-colors ${
                      isSubActive
                        ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'bg-[var(--bg-surface)]/70 text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <p className="text-xs font-semibold">{sub.name}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{sub.hint}</p>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Live Bottles */}
        <div className="mt-6">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Live Matches · {activeFamily.label}
              {selectedNote ? ` / ${selectedNote}` : ''}
            </p>
            {!loadingSamples && sampleTotal > 0 && (
              <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                {sampleTotal.toLocaleString()}
              </span>
            )}
          </div>

          {loadingSamples ? (
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
              ))}
            </div>
          ) : samples.length === 0 ? (
            <div className="mt-3 py-4 text-xs text-[var(--text-secondary)]">
              No photographed entries for this combination.{' '}
              <button
                type="button"
                onClick={() => setSelectedNote('')}
                className="font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Show all {activeFamily.label}
              </button>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {samples.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectFragrance(item)}
                  className="group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                >
                  <FragranceImageFrame
                    name={item.name}
                    brandName={item.brandName}
                    image={item.image}
                    size="card"
                    interactiveTilt
                  />
                  <p className="mt-2 truncate font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                    {item.brandName}
                  </p>
                  <p className="truncate font-display text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                    {item.name}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
