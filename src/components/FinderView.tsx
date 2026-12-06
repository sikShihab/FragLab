import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Layers,
  RotateCcw,
  Scale,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import finderBotanicalImg from '../assets/images/finder_raw_botanicals_1796581271384.jpg';
import { fetchCatalogPage } from '../lib/api';
import type { Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';

interface FinderViewProps {
  onSelectFragrance: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
  onExploreDiscover: (accord: string) => void;
}

interface StyleOption {
  id: string;
  label: string;
  accord: string;
  description: string;
}

const STYLE_OPTIONS: StyleOption[] = [
  { id: 'fresh', label: 'Fresh', accord: 'fresh', description: 'Crisp herbs, green leaves & airy lift' },
  { id: 'citrus', label: 'Citrus', accord: 'citrus', description: 'Sunlit bergamot, neroli & bright peel' },
  { id: 'woody', label: 'Woody', accord: 'woody', description: 'Dry cedar, vetiver & creamy sandalwood' },
  { id: 'amber', label: 'Amber', accord: 'amber', description: 'Resinous labdanum, incense & warm depth' },
  { id: 'gourmand', label: 'Gourmand', accord: 'sweet', description: 'Madagascar vanilla, tonka & roasted cacao' },
  { id: 'floral', label: 'Floral', accord: 'floral', description: 'Velvet rose, iris butter & jasmine petals' },
  { id: 'spicy', label: 'Spicy', accord: 'warm spicy', description: 'Crushed cardamom, saffron & pink pepper' },
  { id: 'aquatic', label: 'Aquatic', accord: 'aquatic', description: 'Sea mineral spray, ozonic breeze & salt' },
];

const PROFILE_OPTIONS = [
  { id: 'all', label: 'Open to All', description: 'Consider feminine, masculine & unisex creations' },
  { id: 'unisex', label: 'Shared & Unisex', description: 'Balanced compositions worn without gender bounds' },
  { id: 'women', label: 'Feminine-Leaning', description: 'Classically composed women’s & luminous florals' },
  { id: 'men', label: 'Masculine-Leaning', description: 'Structured fougères, woods & tailored spices' },
];

const OCCASION_OPTIONS = [
  {
    id: 'office',
    label: 'Daily & Office',
    description: 'Polished, breathable composure suited for close quarters',
    boostNotes: ['bergamot', 'cedar', 'vetiver', 'iris', 'white musk', 'lavender'],
    preferAccord: 'aromatic',
  },
  {
    id: 'evening',
    label: 'Evening & Black Tie',
    description: 'Sculptural presence tailored for night air and formal settings',
    boostNotes: ['amber', 'vanilla', 'oud', 'leather', 'rose', 'tonka', 'incense'],
    preferAccord: 'amber',
  },
  {
    id: 'leisure',
    label: 'Weekend & Casual',
    description: 'Effortless texture you can wear outdoors or on sunlit afternoons',
    boostNotes: ['mandarin', 'fig', 'neroli', 'sage', 'sandalwood', 'cardamom'],
    preferAccord: 'fresh',
  },
  {
    id: 'signature',
    label: 'Distinctive Signature',
    description: 'Layered compositions with recognisable character and versatility',
    boostNotes: ['cardamom', 'sandalwood', 'bergamot', 'ambroxan', 'patchouli'],
    preferAccord: 'woody',
  },
];

const WEATHER_OPTIONS = [
  {
    id: 'hot',
    label: 'Warm & Humid',
    description: 'Radiant citrus, marine mineral & transparent greens',
    boostNotes: ['lemon', 'bergamot', 'sea salt', 'neroli', 'mint', 'ginger', 'grapefruit'],
  },
  {
    id: 'mild',
    label: 'Spring & Mild Days',
    description: 'Blooming florals, tea leaves & supple soft woods',
    boostNotes: ['jasmine', 'rose', 'iris', 'violet', 'tea', 'musk', 'cedar'],
  },
  {
    id: 'autumn',
    label: 'Crisp Autumn',
    description: 'Dry roots, warm spice, roasted woods & soft leather',
    boostNotes: ['vetiver', 'cardamom', 'cinnamon', 'patchouli', 'cypress', 'guaiac wood'],
  },
  {
    id: 'winter',
    label: 'Cold Winter Nights',
    description: 'Resins, smoked woods, bourbon vanilla & spiced warmth',
    boostNotes: ['vanilla', 'amber', 'benzoin', 'tobacco', 'oud', 'praline', 'tonka bean'],
  },
];

const AVOIDABLE_NOTES = ['Oud', 'Vanilla', 'Rose', 'Leather', 'Patchouli', 'Lavender', 'Jasmine', 'Coconut'];
const PREFERRED_NOTE_PICKS = ['Bergamot', 'Sandalwood', 'Cardamom', 'Iris', 'Fig', 'Cedar', 'Vetiver', 'Sea Salt'];

const STEP_LABELS = [
  'Atmosphere & Weather',
  'Materials & Audience',
  'Occasion & Exclusions',
];

interface FinderMatch {
  fragrance: Fragrance;
  reason: string;
  matchedTraits: string[];
}

export function FinderView({
  onSelectFragrance,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
  onExploreDiscover,
}: FinderViewProps) {
  const [step, setStep] = useState(1);
  const [selectedStyles, setSelectedStyles] = useState<string[]>(['woody']);
  const [genderPref, setGenderPref] = useState<string>('all');
  const [occasionId, setOccasionId] = useState<string>('signature');
  const [weatherId, setWeatherId] = useState<string>('autumn');
  const [preferredNotes, setPreferredNotes] = useState<string[]>([]);
  const [avoidNotes, setAvoidNotes] = useState<string[]>([]);

  const [loadingResults, setLoadingResults] = useState(false);
  const [resultsError, setResultsError] = useState<string | null>(null);
  const [matches, setMatches] = useState<FinderMatch[] | null>(null);

  const totalSteps = 3;

  const toggleStyle = (id: string) => {
    setSelectedStyles((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const togglePreferredNote = (note: string) => {
    setPreferredNotes((prev) =>
      prev.includes(note) ? prev.filter((item) => item !== note) : [...prev, note]
    );
    setAvoidNotes((prev) => prev.filter((item) => item !== note));
  };

  const toggleAvoidNote = (note: string) => {
    setAvoidNotes((prev) =>
      prev.includes(note) ? prev.filter((item) => item !== note) : [...prev, note]
    );
    setPreferredNotes((prev) => prev.filter((item) => item !== note));
  };

  const runFinder = async () => {
    setLoadingResults(true);
    setResultsError(null);
    setStep(4);

    try {
      const styleConfigs = STYLE_OPTIONS.filter((s) => selectedStyles.includes(s.id));
      const occasion = OCCASION_OPTIONS.find((o) => o.id === occasionId) || OCCASION_OPTIONS[3];
      const weather = WEATHER_OPTIONS.find((w) => w.id === weatherId) || WEATHER_OPTIONS[2];

      const primaryAccord = styleConfigs[0]?.accord || occasion.preferAccord;
      const secondaryAccord = styleConfigs[1]?.accord || '';

      const [primaryRes, secondaryRes] = await Promise.all([
        fetchCatalogPage({
          q: '',
          brand: '',
          perfumer: '',
          country: '',
          gender: genderPref,
          accord: primaryAccord,
          note: '',
          notes: [],
          yearMin: '',
          yearMax: '',
          minRating: '',
          minVotes: '50',
          hasImage: true,
          sort: 'rating_count_desc',
          page: 1,
          pageSize: 36,
        }),
        secondaryAccord
          ? fetchCatalogPage({
              q: '',
              brand: '',
              perfumer: '',
              country: '',
              gender: genderPref,
              accord: secondaryAccord,
              note: '',
              notes: [],
              yearMin: '',
              yearMax: '',
              minRating: '',
              minVotes: '50',
              hasImage: true,
              sort: 'rating_count_desc',
              page: 1,
              pageSize: 24,
            })
          : Promise.resolve(null),
      ]);

      const poolMap = new Map<string, Fragrance>();
      for (const f of [...primaryRes.items, ...(secondaryRes?.items || [])]) {
        if (!poolMap.has(f.id)) poolMap.set(f.id, f);
      }

      const avoidLower = avoidNotes.map((n) => n.toLowerCase());
      const desiredAccords = styleConfigs.map((s) => s.accord.toLowerCase());
      const climateNotes = weather.boostNotes;
      const occasionNotes = occasion.boostNotes;

      const scored: FinderMatch[] = [];

      for (const f of poolMap.values()) {
        const lowerNotes = f.allNotes.map((n) => n.toLowerCase());
        const lowerAccords = f.mainAccords.map((a) => a.toLowerCase());

        if (avoidLower.some((bad) => lowerNotes.some((n) => n.includes(bad)))) {
          continue;
        }

        const matchedTraits: string[] = [];

        for (const acc of desiredAccords) {
          if (lowerAccords.some((a) => a.includes(acc))) {
            matchedTraits.push(`${acc} accord`);
          }
        }

        const preferredHits = preferredNotes.filter((pn) =>
          lowerNotes.some((n) => n.includes(pn.toLowerCase()))
        );
        if (preferredHits.length > 0) {
          matchedTraits.push(...preferredHits);
        }

        const weatherNoteHits = climateNotes.filter((wn) => lowerNotes.some((n) => n.includes(wn)));
        if (weatherNoteHits.length > 0) {
          matchedTraits.push(...weatherNoteHits.slice(0, 2));
        }

        const occasionHits = occasionNotes.filter((on) => lowerNotes.some((n) => n.includes(on)));
        if (occasionHits.length > 0) {
          matchedTraits.push(...occasionHits.slice(0, 1));
        }

        const uniqueTraits = Array.from(new Set(matchedTraits)).slice(0, 4);
        const reasonParts: string[] = [];
        if (f.mainAccords.length > 0) {
          reasonParts.push(`Built on ${f.mainAccords.slice(0, 3).join(', ')} accords`);
        }
        if (weatherNoteHits.length > 0) {
          reasonParts.push(
            `featuring ${weatherNoteHits.slice(0, 2).join(' and ')} suited to ${weather.label.toLowerCase()}`
          );
        } else if (f.allNotes.length > 0) {
          reasonParts.push(`highlighting ${f.allNotes.slice(0, 3).join(', ')}`);
        }
        if (avoidNotes.length > 0) {
          reasonParts.push('free of your excluded notes');
        }

        scored.push({
          fragrance: f,
          reason: `${reasonParts.join(', ')}.`,
          matchedTraits: uniqueTraits,
        });
      }

      scored.sort((a, b) => {
        const scoreDiff = b.matchedTraits.length - a.matchedTraits.length;
        if (scoreDiff !== 0) return scoreDiff;
        return b.fragrance.ratingCount - a.fragrance.ratingCount;
      });

      setMatches(scored.slice(0, 8));
    } catch (err) {
      setResultsError(err instanceof Error ? err.message : 'Unable to query catalog matches.');
    } finally {
      setLoadingResults(false);
    }
  };

  const resetFinder = () => {
    setStep(1);
    setMatches(null);
    setResultsError(null);
  };

  return (
    <section
      aria-labelledby="finder-heading"
      className="min-h-[calc(100vh-68px)] bg-[#F7F4EF] text-[#1C1A17]"
    >
      <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {step <= totalSteps ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Ledger + Raw Botanical Photograph */}
            <aside className="flex flex-col justify-between border-b border-[rgba(28,26,23,0.12)] pb-8 lg:col-span-4 lg:border-r lg:border-b-0 lg:pr-10 lg:pb-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
                  Guided Consultation
                </p>
                <h1
                  id="finder-heading"
                  className="mt-2 font-display text-4xl font-semibold leading-[1.08] text-[#1C1A17] sm:text-5xl [text-wrap:balance]"
                >
                  Scent Finder
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[#635D54]">
                  Three concise steps matching climate, raw materials, and wearing setting against the indexed archive.
                </p>

                {/* Step Ledger */}
                <ol className="mt-8 divide-y divide-[rgba(28,26,23,0.1)] border-y border-[rgba(28,26,23,0.12)]">
                  {STEP_LABELS.map((label, idx) => {
                    const num = idx + 1;
                    const active = step === num;
                    const completed = step > num;
                    return (
                      <li key={label}>
                        <button
                          type="button"
                          onClick={() => setStep(num)}
                          className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`font-mono-tabular text-xs ${
                                active
                                  ? 'font-semibold text-[#8C5A32]'
                                  : completed
                                  ? 'text-[#1C1A17]'
                                  : 'text-[#8E867B]'
                              }`}
                            >
                              {String(num).padStart(2, '0')}
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                active ? 'text-[#1C1A17]' : 'text-[#635D54]'
                              }`}
                            >
                              {label}
                            </span>
                          </div>
                          {completed && (
                            <Check className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>

                {/* Live Brief Preview Dossier */}
                <div className="mt-6 rounded-[2px] border border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] p-4 text-xs">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#8C5A32]">
                    Live Brief
                  </p>
                  <dl className="mt-2.5 space-y-1.5 text-[#635D54]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#8E867B]">Climate</dt>
                      <dd className="text-right font-medium text-[#1C1A17]">
                        {WEATHER_OPTIONS.find((w) => w.id === weatherId)?.label}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#8E867B]">Families</dt>
                      <dd className="text-right font-medium capitalize text-[#1C1A17]">
                        {selectedStyles.join(' · ')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#8E867B]">Occasion</dt>
                      <dd className="text-right font-medium text-[#1C1A17]">
                        {OCCASION_OPTIONS.find((o) => o.id === occasionId)?.label}
                      </dd>
                    </div>
                    {preferredNotes.length > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#8E867B]">Focus</dt>
                        <dd className="text-right font-medium text-[#8C5A32]">
                          {preferredNotes.join(', ')}
                        </dd>
                      </div>
                    )}
                    {avoidNotes.length > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#8E867B]">Excluded</dt>
                        <dd className="text-right font-medium text-[#1C1A17]">
                          {avoidNotes.join(', ')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              <div className="mt-8 hidden lg:block">
                <div className="overflow-hidden rounded-[2px] bg-[#EFECE4]">
                  <img
                    src={finderBotanicalImg}
                    alt="Raw dried vetiver root, crushed green cardamom pods, and natural resin tears arranged on unbleached linen"
                    className="aspect-[4/3] w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="mt-2 font-mono-tabular text-[11px] text-[#8E867B]">
                  fig. 03 — Dried botanicals &amp; resin reference
                </p>
              </div>
            </aside>

            {/* Right Interactive Step Body */}
            <div className="flex flex-col justify-between lg:col-span-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {step === 1 && (
                    <div className="space-y-9">
                      <div>
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#8C5A32]">
                          Step 01 · Climate &amp; Families
                        </p>
                        <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#1C1A17] sm:text-4xl [text-wrap:balance]">
                          What weather and scent families feel natural?
                        </h2>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#635D54]">
                          Air &amp; Climate
                        </p>
                        <div className="mt-3 grid grid-cols-1 border-t border-l border-[rgba(28,26,23,0.12)] sm:grid-cols-2 lg:grid-cols-4">
                          {WEATHER_OPTIONS.map((opt) => {
                            const active = weatherId === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setWeatherId(opt.id)}
                                aria-pressed={active}
                                className={`flex flex-col justify-between border-r border-b border-[rgba(28,26,23,0.12)] p-4 text-left transition-colors ${
                                  active
                                    ? 'bg-[#FAF8F5] ring-1 ring-inset ring-[#8C5A32]'
                                    : 'bg-transparent hover:bg-[#EFECE4]/60'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold ${
                                        active ? 'text-[#8C5A32]' : 'text-[#1C1A17]'
                                      }`}
                                    >
                                      {opt.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-[2px] border ${
                                        active
                                          ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                                          : 'border-[rgba(28,26,23,0.22)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[#635D54]">
                                    {opt.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#635D54]">
                            Primary Families (Pick 1 or 2)
                          </p>
                          <span className="font-mono-tabular text-[11px] text-[#8E867B]">
                            {selectedStyles.length} / 2 selected
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 border-t border-l border-[rgba(28,26,23,0.12)] sm:grid-cols-4">
                          {STYLE_OPTIONS.map((style) => {
                            const active = selectedStyles.includes(style.id);
                            return (
                              <button
                                key={style.id}
                                type="button"
                                onClick={() => toggleStyle(style.id)}
                                aria-pressed={active}
                                className={`flex min-h-[118px] flex-col justify-between border-r border-b border-[rgba(28,26,23,0.12)] p-4 text-left transition-colors ${
                                  active
                                    ? 'bg-[#FAF8F5] ring-1 ring-inset ring-[#8C5A32]'
                                    : 'bg-transparent hover:bg-[#EFECE4]/60'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold uppercase tracking-[0.12em] ${
                                        active ? 'text-[#8C5A32]' : 'text-[#1C1A17]'
                                      }`}
                                    >
                                      {style.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-[2px] border ${
                                        active
                                          ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                                          : 'border-[rgba(28,26,23,0.22)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[#635D54]">
                                    {style.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-9">
                      <div>
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#8C5A32]">
                          Step 02 · Materials &amp; Audience
                        </p>
                        <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#1C1A17] sm:text-4xl [text-wrap:balance]">
                          Preferred audience &amp; raw notes to bring forward
                        </h2>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#635D54]">
                          Wearing Profile
                        </p>
                        <div className="mt-3 grid grid-cols-1 border-t border-l border-[rgba(28,26,23,0.12)] sm:grid-cols-2 lg:grid-cols-4">
                          {PROFILE_OPTIONS.map((opt) => {
                            const active = genderPref === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setGenderPref(opt.id)}
                                aria-pressed={active}
                                className={`flex flex-col justify-between border-r border-b border-[rgba(28,26,23,0.12)] p-4 text-left transition-colors ${
                                  active
                                    ? 'bg-[#FAF8F5] ring-1 ring-inset ring-[#8C5A32]'
                                    : 'bg-transparent hover:bg-[#EFECE4]/60'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold ${
                                        active ? 'text-[#8C5A32]' : 'text-[#1C1A17]'
                                      }`}
                                    >
                                      {opt.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-[2px] border ${
                                        active
                                          ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                                          : 'border-[rgba(28,26,23,0.22)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[#635D54]">
                                    {opt.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#635D54]">
                          Prioritize Raw Ingredients (Optional)
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {PREFERRED_NOTE_PICKS.map((note) => {
                            const wanted = preferredNotes.includes(note);
                            return (
                              <button
                                key={note}
                                type="button"
                                onClick={() => togglePreferredNote(note)}
                                aria-pressed={wanted}
                                className={`min-h-[38px] rounded-[2px] border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                                  wanted
                                    ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                                    : 'border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] text-[#1C1A17] hover:border-[#8C5A32]'
                                }`}
                              >
                                {wanted ? `+ ${note}` : note}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-9">
                      <div>
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#8C5A32]">
                          Step 03 · Setting &amp; Exclusions
                        </p>
                        <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#1C1A17] sm:text-4xl [text-wrap:balance]">
                          Intended occasion &amp; notes to leave out
                        </h2>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#635D54]">
                          Where You Will Wear It
                        </p>
                        <div className="mt-3 grid grid-cols-1 border-t border-l border-[rgba(28,26,23,0.12)] sm:grid-cols-2 lg:grid-cols-4">
                          {OCCASION_OPTIONS.map((opt) => {
                            const active = occasionId === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setOccasionId(opt.id)}
                                aria-pressed={active}
                                className={`flex flex-col justify-between border-r border-b border-[rgba(28,26,23,0.12)] p-4 text-left transition-colors ${
                                  active
                                    ? 'bg-[#FAF8F5] ring-1 ring-inset ring-[#8C5A32]'
                                    : 'bg-transparent hover:bg-[#EFECE4]/60'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold ${
                                        active ? 'text-[#8C5A32]' : 'text-[#1C1A17]'
                                      }`}
                                    >
                                      {opt.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-[2px] border ${
                                        active
                                          ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                                          : 'border-[rgba(28,26,23,0.22)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[#635D54]">
                                    {opt.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#635D54]">
                          Notes to Exclude (Optional)
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {AVOIDABLE_NOTES.map((note) => {
                            const excluded = avoidNotes.includes(note);
                            return (
                              <button
                                key={note}
                                type="button"
                                onClick={() => toggleAvoidNote(note)}
                                aria-pressed={excluded}
                                className={`min-h-[38px] rounded-[2px] border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                                  excluded
                                    ? 'border-[#1C1A17] bg-[#1C1A17] text-[#FAF8F5]'
                                    : 'border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] text-[#635D54] hover:border-[#1C1A17] hover:text-[#1C1A17]'
                                }`}
                              >
                                {excluded ? `Exclude ${note}` : note}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Step Controls */}
              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(28,26,23,0.12)] pt-6">
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-xs font-semibold text-[#8C5A32]">
                    {String(step).padStart(2, '0')} / {String(totalSteps).padStart(2, '0')}
                  </span>
                  <span className="text-xs text-[#635D54]">{STEP_LABELS[step - 1]}</span>
                </div>

                <div className="flex items-center gap-3">
                  {step > 1 && (
                    <button
                      type="button"
                      onClick={() => setStep((s) => Math.max(1, s - 1))}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-4 py-2 text-xs font-medium text-[#1C1A17] hover:border-[#8C5A32]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  )}

                  {step < totalSteps ? (
                    <button
                      type="button"
                      onClick={() => setStep((s) => s + 1)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] hover:bg-[#734826]"
                    >
                      <span>Continue</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={runFinder}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] hover:bg-[#734826]"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pull Shortlist</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
                  Matched Shortlist
                </p>
                <h1 className="mt-1.5 font-display text-3xl font-semibold text-[#1C1A17] sm:text-5xl">
                  Bottles Matched to Your Brief
                </h1>
                <p className="mt-2 text-sm text-[#635D54]">
                  Selected for{' '}
                  <span className="font-medium capitalize text-[#1C1A17]">
                    {selectedStyles.join(' & ')}
                  </span>{' '}
                  · {WEATHER_OPTIONS.find((w) => w.id === weatherId)?.label}
                  {avoidNotes.length > 0 ? ` · Excluding ${avoidNotes.join(', ')}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={resetFinder}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-4 py-2 text-xs font-medium text-[#1C1A17] hover:border-[#8C5A32]"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                  <span>Refine Brief</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExploreDiscover(
                      STYLE_OPTIONS.find((s) => s.id === selectedStyles[0])?.accord || ''
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] bg-[#8C5A32] px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#FAF8F5] hover:bg-[#734826]"
                >
                  <span>Open in Archive</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {resultsError && (
              <div
                role="alert"
                className="mt-6 rounded-[2px] border border-[rgba(122,46,29,0.3)] bg-[#FAF0EC] p-4 text-sm text-[#7A2E1D]"
              >
                {resultsError}
              </div>
            )}

            {loadingResults ? (
              <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n}>
                    <div className="aspect-[4/5] w-full animate-pulse rounded-[2px] bg-[#EFECE4]" />
                    <div className="mt-3 h-3 w-20 animate-pulse bg-[#EFECE4]" />
                    <div className="mt-2 h-5 w-40 animate-pulse bg-[#EFECE4]" />
                  </div>
                ))}
              </div>
            ) : matches && matches.length === 0 ? (
              <div className="mt-10 border-y border-[rgba(28,26,23,0.12)] py-14 text-center">
                <p className="font-display text-2xl font-semibold text-[#1C1A17]">
                  No catalog bottles matched every exclusion
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#635D54]">
                  Relax one excluded note or broaden your scent families to pull matching bottles.
                </p>
                <button
                  type="button"
                  onClick={resetFinder}
                  className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#FAF8F5] hover:bg-[#734826]"
                >
                  Adjust Brief
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {(matches || []).map(({ fragrance, reason, matchedTraits }) => (
                  <article key={fragrance.id} className="group flex flex-col">
                    <button
                      type="button"
                      onClick={() => onSelectFragrance(fragrance)}
                      className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5A32]"
                    >
                      <FragranceImageFrame
                        name={fragrance.name}
                        brandName={fragrance.brandName}
                        image={fragrance.image}
                        size="card"
                        interactiveTilt
                      />
                      <div className="mt-3.5 flex items-baseline justify-between gap-2">
                        <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[#635D54]">
                          {fragrance.brandName}
                        </p>
                        {fragrance.releaseYear && (
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[#8E867B]">
                            {fragrance.releaseYear}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 line-clamp-2 font-display text-[1.25rem] font-semibold leading-snug text-[#1C1A17] transition-colors group-hover:text-[#8C5A32]">
                        {fragrance.name}
                      </h2>
                    </button>

                    <p className="mt-2 text-xs leading-relaxed text-[#635D54]">{reason}</p>

                    {(matchedTraits.length > 0 || fragrance.mainAccords.length > 0) && (
                      <p className="mt-2 truncate font-mono-tabular text-[11px] capitalize text-[#8C5A32]">
                        {(matchedTraits.length > 0
                          ? matchedTraits
                          : fragrance.mainAccords.slice(0, 3)
                        ).join(' · ')}
                      </p>
                    )}

                    <div className="mt-auto flex items-center gap-3 border-t border-[rgba(28,26,23,0.1)] pt-3 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onToggleShelf(fragrance)}
                        className={`inline-flex items-center gap-1 font-medium transition-colors ${
                          isOnShelf(fragrance.id)
                            ? 'text-[#8C5A32]'
                            : 'text-[#635D54] hover:text-[#1C1A17]'
                        }`}
                      >
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        <span>{isOnShelf(fragrance.id) ? 'On Shelf' : 'Shelf'}</span>
                      </button>
                      <span className="text-[#8E867B]/50" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(fragrance)}
                        className={`inline-flex items-center gap-1 font-medium transition-colors ${
                          isWishlisted(fragrance.id)
                            ? 'text-[#8C5A32]'
                            : 'text-[#635D54] hover:text-[#1C1A17]'
                        }`}
                      >
                        <Bookmark className="h-3 w-3" aria-hidden="true" />
                        <span>{isWishlisted(fragrance.id) ? 'Saved' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleCompare(fragrance)}
                        aria-label={`Compare ${fragrance.name}`}
                        className={`ml-auto inline-flex items-center gap-1 font-medium transition-colors ${
                          isCompared(fragrance.id)
                            ? 'text-[#8C5A32]'
                            : 'text-[#635D54] hover:text-[#1C1A17]'
                        }`}
                      >
                        <Scale className="h-3 w-3" aria-hidden="true" />
                        <span>{isCompared(fragrance.id) ? 'Compared' : 'Compare'}</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
