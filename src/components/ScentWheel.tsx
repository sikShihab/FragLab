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
    swatch: '#5A7665',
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
    swatch: '#B9873E',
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
    swatch: '#5E7C85',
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
    swatch: '#5F745B',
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
    swatch: '#9F6660',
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
    swatch: '#8C5A32',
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
    swatch: '#A45032',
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
    swatch: '#A66A38',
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
    swatch: '#7B543E',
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

export function ScentWheel({ onSelectFragrance, onExploreAccord }: ScentWheelProps) {
  const [activeIndex, setActiveIndex] = useState(5);
  const [selectedNote, setSelectedNote] = useState<string>('');
  const [samples, setSamples] = useState<Fragrance[]>([]);
  const [sampleTotal, setSampleTotal] = useState(0);
  const [loadingSamples, setLoadingSamples] = useState(false);

  const activeFamily = SCENT_FAMILIES[activeIndex];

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
    <div className="disruptor-surface grid grid-cols-1 items-start gap-10 text-black lg:grid-cols-12 lg:gap-12">
      {/* Left: Tactile 9-Family Interactive Matrix (zero inline SVG) */}
      <div className="flex flex-col lg:col-span-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em] text-[#475569]">
            Families ({String(activeIndex + 1).padStart(2, '0')}/{String(SCENT_FAMILIES.length).padStart(2, '0')})
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleSelectFamily((activeIndex - 1 + SCENT_FAMILIES.length) % SCENT_FAMILIES.length)
              }
              aria-label="Previous family"
              className="lg-btn inline-flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleSelectFamily((activeIndex + 1) % SCENT_FAMILIES.length)}
              aria-label="Next family"
              className="lg-btn inline-flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="listbox"
          aria-label="Select a fragrance family"
          className="grid grid-cols-3 gap-2 sm:gap-2.5"
        >
          {SCENT_FAMILIES.map((fam, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={fam.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelectFamily(idx)}
                className={`flex min-h-[70px] flex-col justify-between rounded-[6px] border-2 border-black p-2 text-left transition-all sm:min-h-[88px] sm:rounded-[8px] sm:border-4 sm:p-3 ${
                  isSelected
                    ? 'bg-[#CCFF00] text-black shadow-none translate-x-[2px] translate-y-[2px]'
                    : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00] sm:shadow-[4px_4px_0_0_#000]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-tabular text-[10px] font-bold text-[#475569]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded-[2px] border border-black"
                    style={{ backgroundColor: fam.swatch }}
                  />
                </div>
                <span className="font-display text-lg uppercase leading-none text-black sm:text-xl">
                  {fam.label}
                </span>
              </button>
            );
          })}
        </div>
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
                <h3 className="font-display text-3xl font-normal text-black">
                  {activeFamily.label}
                </h3>
                <button
                  type="button"
                  onClick={() => onExploreAccord(activeFamily.accordQuery, selectedNote || undefined)}
                  className="lg-btn inline-flex h-8 items-center gap-1.5 px-3 text-[10px] sm:h-9 sm:px-4 sm:text-xs"
                >
                  <span>
                    Browse {activeFamily.label}
                    {selectedNote ? ` · ${selectedNote}` : ''}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 max-w-[56ch] text-xs font-normal text-[#334155] sm:text-sm">
                {activeFamily.description}
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs sm:mt-4">
                {activeFamily.keyMaterials.map((mat) => {
                  const active = selectedNote === mat.noteQuery;
                  return (
                    <button
                      key={mat.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedNote(active ? '' : mat.noteQuery)}
                      className={`lg-pill min-h-[30px] px-2.5 py-1 text-[10px] font-medium sm:min-h-0 sm:px-3 sm:py-1 sm:text-xs ${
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
                    className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-[#475569] hover:text-black"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Subfamilies */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {activeFamily.subfamilies.map((sub) => {
                const isSubActive = selectedNote === sub.noteQuery;
                return (
                  <button
                    key={sub.name}
                    type="button"
                    aria-pressed={isSubActive}
                    onClick={() => setSelectedNote(isSubActive ? '' : sub.noteQuery)}
                    className={`rounded-[6px] border-2 border-black px-3 py-2.5 text-left transition-all sm:rounded-[8px] sm:border-4 sm:px-3.5 sm:py-3 ${
                      isSubActive
                        ? 'bg-[#CCFF00] text-black shadow-none translate-x-[2px] translate-y-[2px]'
                        : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00] sm:shadow-[4px_4px_0_0_#000]'
                    }`}
                  >
                    <p className="font-mono-tabular text-xs font-semibold uppercase text-black">{sub.name}</p>
                    <p className="mt-1 text-[11px] font-normal text-[#475569]">{sub.hint}</p>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Live Bottles */}
        <div className="mt-6">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              Matches · {activeFamily.label}
              {selectedNote ? ` / ${selectedNote}` : ''}
            </p>
            {!loadingSamples && sampleTotal > 0 && (
              <span className="font-mono-tabular text-[11px] font-bold text-[#475569]">
                {sampleTotal.toLocaleString()}
              </span>
            )}
          </div>

          {loadingSamples ? (
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-[8px] border-4 border-black bg-[#E4E4E7]" />
              ))}
            </div>
          ) : samples.length === 0 ? (
            <div className="mt-3 py-4 text-xs font-medium text-[#475569]">
              No photographed entries for this combination.{' '}
              <button
                type="button"
                onClick={() => setSelectedNote('')}
                className="font-bold text-black underline hover:bg-[#CCFF00]"
              >
                Show all {activeFamily.label}
              </button>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-4 sm:grid-cols-4">
              {samples.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectFragrance(item)}
                  className="group flex h-full flex-col rounded-[6px] border-2 border-black bg-white p-2 text-left text-black shadow-[3px_3px_0_0_#000] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black sm:rounded-[8px] sm:border-4 sm:p-2.5 sm:shadow-[4px_4px_0_0_#000]"
                >
                  <FragranceImageFrame
                    name={item.name}
                    brandName={item.brandName}
                    image={item.image}
                    size="card"
                    interactiveTilt
                  />
                  <p className="mt-2 truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.08em] text-[#475569]">
                    {item.brandName}
                  </p>
                  <p className="mt-0.5 line-clamp-2 font-display text-base uppercase leading-tight text-black group-hover:underline sm:truncate sm:text-lg">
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
