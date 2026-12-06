import { ArrowRight, RotateCcw, RotateCw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { fetchCatalogPage } from '../lib/api';
import type { Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';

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
    swatch: '#6C8070',
    description: 'Snapped green stems, cool linen air, and clean skin musks built for warm humidity.',
    subfamilies: [
      { name: 'Crisp Green', noteQuery: 'galbanum', hint: 'Crushed stem, fig leaf, petitgrain' },
      { name: 'Clean Aldehydic', noteQuery: 'aldehydes', hint: 'Pressed linen, pale iris, white musk' },
      { name: 'Tea & Botanical', noteQuery: 'green tea', hint: 'Steamed leaf, bamboo, mate' },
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
    swatch: '#B5894C',
    description: 'Cold-pressed rinds and bitter petitgrain prized for an immediate, sparkling first five minutes.',
    subfamilies: [
      { name: 'Bitter Bergamot', noteQuery: 'bergamot', hint: 'Calabrian peel, green petitgrain' },
      { name: 'Mandarin & Yuzu', noteQuery: 'yuzu', hint: 'Ripe mandarin pulp, sharp Japanese yuzu' },
      { name: 'Neroli Cologne', noteQuery: 'neroli', hint: 'Orange blossom water, dry lemon' },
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
    swatch: '#677A82',
    description: 'Mineral sea salt, rain on dark stone, and transparent coastal air without heavy syrup.',
    subfamilies: [
      { name: 'Salt & Driftwood', noteQuery: 'sea salt', hint: 'Sun-bleached wood, kelp, salt mist' },
      { name: 'Rain & Ozonic', noteQuery: 'calone', hint: 'Wet stone, rainwater, pale lotus' },
      { name: 'Coastal Woods', noteQuery: 'ambergris', hint: 'Mineral ambergris, dry cedar, sage' },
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
    swatch: '#6C8070',
    description: 'Dry lavender fields, wild rosemary, clary sage, and barbershop fougère backbone.',
    subfamilies: [
      { name: 'Lavender Fougère', noteQuery: 'lavender', hint: 'Mountain lavender, hay coumarin, moss' },
      { name: 'Mediterranean Herbs', noteQuery: 'sage', hint: 'Clary sage, rosemary, dry thyme' },
      { name: 'Juniper & Cypress', noteQuery: 'juniper', hint: 'Gin botanicals, cool pine, mint' },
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
    swatch: '#9E7370',
    description: 'From crisp garden rosewater to buttery iris root and heady nocturnal jasmine.',
    subfamilies: [
      { name: 'Velvet Rose', noteQuery: 'rose', hint: 'Damask rose, crushed stems, peony' },
      { name: 'White Floral', noteQuery: 'jasmine', hint: 'Sambac jasmine, tuberose, gardenia' },
      { name: 'Powdery Orris', noteQuery: 'iris', hint: 'Iris rhizome butter, violet leaf, mimosa' },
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
    swatch: '#8C5A32',
    description: 'Architectural timber spines uniting dry pencil-shaving cedar, earthy vetiver root, and creamy sandalwood.',
    subfamilies: [
      { name: 'Dry Cedar & Vetiver', noteQuery: 'vetiver', hint: 'Haitian vetiver root, dry cedarwood' },
      { name: 'Creamy Sandalwood', noteQuery: 'sandalwood', hint: 'Mysore sandalwood, lactonic guaiac' },
      { name: 'Smoky & Resinous Woods', noteQuery: 'oud', hint: 'Agarwood, birch tar, dark patchouli' },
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
    swatch: '#A66E3E',
    description: 'Cracked green cardamom pods, dusty saffron threads, bright pink pepper, and dry bark.',
    subfamilies: [
      { name: 'Cool Spice', noteQuery: 'cardamom', hint: 'Green cardamom, juniper, pink pepper' },
      { name: 'Saffron & Bark', noteQuery: 'saffron', hint: 'Saffron threads, Ceylon cinnamon, clove' },
      { name: 'Rhizome & Pepper', noteQuery: 'ginger', hint: 'Fresh ginger, crushed black pepper' },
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
    swatch: '#A66E3E',
    description: 'Slow-burning labdanum resin, church incense tears, and golden benzoin meant for cold night air.',
    subfamilies: [
      { name: 'Resinous Incense', noteQuery: 'frankincense', hint: 'Olibanum tears, myrrh, smoked benzoin' },
      { name: 'Balsamic Labdanum', noteQuery: 'labdanum', hint: 'Cistus resin, warm amber, worn suede' },
      { name: 'Ambergris & Benzoin', noteQuery: 'benzoin', hint: 'Siam benzoin, dry vanilla husk' },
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
    swatch: '#8C5A32',
    description: 'Unsweetened cacao nibs, toasted tonka bean, dark rum, and cured Madagascar vanilla pods.',
    subfamilies: [
      { name: 'Vanilla & Tonka', noteQuery: 'vanilla', hint: 'Bourbon vanilla husk, dry tonka bean' },
      { name: 'Espresso & Nut', noteQuery: 'coffee', hint: 'Roasted coffee, hazelnut, burnt sugar' },
      { name: 'Spirit & Cacao', noteQuery: 'rum', hint: 'Aged rum, dark cacao, dried plum' },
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
      {/* Left: Ink-and-Paper Botanical Scent Organ */}
      <div className="flex flex-col items-center lg:col-span-5">
        <div className="relative w-full max-w-[400px]">
          <svg
            viewBox="0 0 400 400"
            className="h-auto w-full select-none"
            role="img"
            aria-label="Archival olfactory chart across nine fragrance families"
          >
            <circle
              cx={200}
              cy={200}
              r={190}
              fill="none"
              stroke="rgba(28,26,23,0.16)"
              strokeWidth={0.8}
              strokeDasharray="2 3"
            />
            <circle
              cx={200}
              cy={200}
              r={182}
              fill="none"
              stroke="rgba(28,26,23,0.2)"
              strokeWidth={0.8}
            />
            {Array.from({ length: 36 }).map((_, tickIdx) => {
              const deg = tickIdx * 10;
              const inner = polarToCartesian(200, 200, tickIdx % 4 === 0 ? 178 : 182, deg);
              const outer = polarToCartesian(200, 200, 188, deg);
              return (
                <line
                  key={tickIdx}
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke="rgba(28,26,23,0.2)"
                  strokeWidth={tickIdx % 4 === 0 ? 1 : 0.6}
                />
              );
            })}

            {/* Inner paper hub */}
            <circle
              cx={200}
              cy={200}
              r={68}
              fill="#FAF8F5"
              stroke="rgba(28,26,23,0.24)"
              strokeWidth={0.9}
            />
            <circle
              cx={200}
              cy={200}
              r={63}
              fill="none"
              stroke="rgba(140,90,50,0.35)"
              strokeWidth={0.6}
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
                  aria-label={`Select ${fam.label} fragrance family`}
                  aria-pressed={isSelected}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectFamily(idx);
                    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                      e.preventDefault();
                      handleSelectFamily((idx + 1) % SCENT_FAMILIES.length);
                    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                      e.preventDefault();
                      handleSelectFamily((idx - 1 + SCENT_FAMILIES.length) % SCENT_FAMILIES.length);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {isHovered && !isSelected && (
                    <path
                      d={describeArcWedge(
                        200,
                        200,
                        172,
                        178,
                        startAngle + 1.5,
                        endAngle - 1.5
                      )}
                      fill="none"
                      stroke="#8C5A32"
                      strokeWidth={1.2}
                      strokeOpacity={0.65}
                    />
                  )}
                  <path
                    d={describeArcWedge(
                      200,
                      200,
                      72,
                      isSelected ? 176 : isHovered ? 173 : 170,
                      startAngle + 0.9,
                      endAngle - 0.9
                    )}
                    fill={fam.swatch}
                    fillOpacity={isSelected ? 0.8 : isHovered ? 0.48 : 0.2}
                    stroke={isSelected ? '#1C1A17' : 'rgba(28,26,23,0.2)'}
                    strokeWidth={isSelected ? 1.4 : 0.75}
                    style={{ transition: 'all 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />

                  <text
                    x={labelPt.x}
                    y={labelPt.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="pointer-events-none font-display text-[13px] font-semibold tracking-wide"
                    fill={isSelected ? '#FAF8F5' : '#1C1A17'}
                  >
                    {fam.label}
                  </text>
                </g>
              );
            })}

            {/* Delicate amber needle */}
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
                stroke="#8C5A32"
                strokeWidth={1.6}
                strokeLinecap="round"
              />
              <circle cx={200} cy={127} r={2.5} fill="#8C5A32" />
            </motion.g>

            {/* Center calligraphy label */}
            <text
              x={200}
              y={192}
              textAnchor="middle"
              className="font-display text-[21px] font-semibold fill-[#1C1A17]"
            >
              {displayFamily.label}
            </text>
            <text
              x={200}
              y={214}
              textAnchor="middle"
              className="font-mono-tabular text-[9.5px] uppercase tracking-[0.16em] fill-[#635D54]"
            >
              {selectedNote ? `Note · ${selectedNote}` : 'Family Index'}
            </text>
          </svg>
        </div>

        {/* Dial step controls */}
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              handleSelectFamily((activeIndex - 1 + SCENT_FAMILIES.length) % SCENT_FAMILIES.length)
            }
            aria-label="Rotate wheel counter-clockwise"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#F7F4EF] text-[#1C1A17] transition-colors hover:border-[#8C5A32] hover:text-[#8C5A32]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-tabular text-xs text-[#635D54]">
            {String(activeIndex + 1).padStart(2, '0')} / {String(SCENT_FAMILIES.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => handleSelectFamily((activeIndex + 1) % SCENT_FAMILIES.length)}
            aria-label="Rotate wheel clockwise"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#F7F4EF] text-[#1C1A17] transition-colors hover:border-[#8C5A32] hover:text-[#8C5A32]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Ink-and-Paper Family Folio & Live Matching Specimens */}
      <div className="min-w-0 lg:col-span-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeFamily.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <div className="border-b border-[rgba(28,26,23,0.12)] pb-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C5A32]">
                Selected Family
              </p>
              <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="font-display text-3xl font-semibold text-[#1C1A17] sm:text-4xl">
                  {activeFamily.label}
                </h3>
                <button
                  type="button"
                  onClick={() => onExploreAccord(activeFamily.accordQuery, selectedNote || undefined)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1A17] hover:text-[#8C5A32]"
                >
                  <span>
                    Browse {activeFamily.label}
                    {selectedNote ? ` · ${selectedNote}` : ''} in Archive
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[#635D54]">
                {activeFamily.description}
              </p>

              {/* Inline ingredient focus links */}
              <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs">
                <span className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8E867B]">
                  Key Materials:
                </span>
                {activeFamily.keyMaterials.map((mat) => {
                  const active = selectedNote === mat.noteQuery;
                  return (
                    <button
                      key={mat.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedNote(active ? '' : mat.noteQuery)}
                      className={`border-b pb-0.5 transition-colors ${
                        active
                          ? 'border-[#8C5A32] font-semibold text-[#8C5A32]'
                          : 'border-transparent text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]'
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
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8E867B] hover:text-[#1C1A17]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Unboxed Subfamilies Ledger */}
            <div className="mt-5">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
                Subfamilies
              </p>
              <div className="mt-2.5 grid grid-cols-1 divide-y divide-[rgba(28,26,23,0.1)] border-y border-[rgba(28,26,23,0.12)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {activeFamily.subfamilies.map((sub) => {
                  const isSubActive = selectedNote === sub.noteQuery;
                  return (
                    <button
                      key={sub.name}
                      type="button"
                      aria-pressed={isSubActive}
                      onClick={() => setSelectedNote(isSubActive ? '' : sub.noteQuery)}
                      className={`px-3.5 py-3 text-left transition-colors ${
                        isSubActive
                          ? 'bg-[#EFECE4] text-[#8C5A32]'
                          : 'bg-transparent text-[#1C1A17] hover:bg-[#EFECE4]/60'
                      }`}
                    >
                      <p className="text-xs font-semibold">{sub.name}</p>
                      <p className="mt-1 text-[11px] leading-snug text-[#635D54]">{sub.hint}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Borderless Matching Bottles */}
        <div className="mt-7">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
              Reference Bottles · {activeFamily.label}
              {selectedNote ? ` / ${selectedNote}` : ''}
            </p>
            {!loadingSamples && sampleTotal > 0 && (
              <span className="font-mono-tabular text-[11px] text-[#8E867B]">
                {sampleTotal.toLocaleString()} indexed
              </span>
            )}
          </div>

          {loadingSamples ? (
            <div className="mt-3 grid grid-cols-2 gap-5 sm:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-[2px] bg-[#EFECE4]" />
              ))}
            </div>
          ) : samples.length === 0 ? (
            <div className="mt-3 border-y border-[rgba(28,26,23,0.12)] py-4 text-xs text-[#635D54]">
              No photographed entries surfaced for this exact note combination.{' '}
              <button
                type="button"
                onClick={() => setSelectedNote('')}
                className="font-semibold text-[#8C5A32] hover:underline"
              >
                Show all {activeFamily.label} creations
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeFamily.id}-${selectedNote}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="mt-3 grid grid-cols-2 gap-5 sm:grid-cols-4"
              >
                {samples.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectFragrance(item)}
                    className="group text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5A32]"
                  >
                    <FragranceImageFrame
                      name={item.name}
                      brandName={item.brandName}
                      image={item.image}
                      size="card"
                      interactiveTilt
                    />
                    <p className="mt-2.5 truncate text-[10px] font-medium uppercase tracking-[0.14em] text-[#635D54]">
                      {item.brandName}
                    </p>
                    <p className="truncate font-display text-base font-semibold text-[#1C1A17] group-hover:text-[#8C5A32]">
                      {item.name}
                    </p>
                  </button>
                ))}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
