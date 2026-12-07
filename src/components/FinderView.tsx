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
          category: 'all',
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
              category: 'all',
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
      className="min-h-[calc(100vh-68px)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {step <= totalSteps ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Ledger + Raw Botanical Photograph */}
            <aside className="flex flex-col justify-between border-b border-[var(--border-hairline)] pb-8 lg:col-span-4 lg:border-r lg:border-b-0 lg:pr-10 lg:pb-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                  Guided Consultation
                </p>
                <h1
                  id="finder-heading"
                  className="mt-2 font-display text-4xl font-semibold leading-[1.08] text-[var(--text-primary)] sm:text-5xl [text-wrap:balance]"
                >
                  Scent Finder
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Three concise steps matching climate, raw materials, and wearing setting against the indexed archive.
                </p>

                {/* Step Ledger */}
                <ol className="mt-8 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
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
                                  ? 'font-semibold text-[var(--accent-primary)]'
                                  : completed
                                  ? 'text-[var(--text-primary)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {String(num).padStart(2, '0')}
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {label}
                            </span>
                          </div>
                          {completed && (
                            <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>

                {/* Live Brief Preview Dossier */}
                <div className="lg-panel mt-6 rounded-2xl p-4 text-xs">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                    Live Brief
                  </p>
                  <dl className="mt-2.5 space-y-1.5 text-[var(--text-secondary)]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Climate</dt>
                      <dd className="text-right font-medium text-[var(--text-primary)]">
                        {WEATHER_OPTIONS.find((w) => w.id === weatherId)?.label}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Families</dt>
                      <dd className="text-right font-medium capitalize text-[var(--text-primary)]">
                        {selectedStyles.join(' · ')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Occasion</dt>
                      <dd className="text-right font-medium text-[var(--text-primary)]">
                        {OCCASION_OPTIONS.find((o) => o.id === occasionId)?.label}
                      </dd>
                    </div>
                    {preferredNotes.length > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--text-muted)]">Focus</dt>
                        <dd className="text-right font-medium text-[var(--accent-primary)]">
                          {preferredNotes.join(', ')}
                        </dd>
                      </div>
                    )}
                    {avoidNotes.length > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--text-muted)]">Excluded</dt>
                        <dd className="text-right font-medium text-[var(--text-primary)]">
                          {avoidNotes.join(', ')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              <div className="mt-8 hidden lg:block">
                <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <img
                    src={finderBotanicalImg}
                    alt="Raw dried vetiver root, crushed green cardamom pods, and natural resin tears arranged on unbleached linen"
                    className="aspect-[4/3] w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="mt-2 font-mono-tabular text-[11px] text-[var(--text-muted)]">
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
                  transition={{ duration: 0.2, ease: [0.25, 0.8, 0.25, 1] }}
                >
                  {step === 1 && (
                    <div className="space-y-9">
                      <div>
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                          Step 01 · Climate &amp; Families
                        </p>
                        <h2 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl [text-wrap:balance]">
                          What weather and scent families feel natural?
                        </h2>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                          Air &amp; Climate
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {WEATHER_OPTIONS.map((opt) => {
                            const active = weatherId === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setWeatherId(opt.id)}
                                aria-pressed={active}
                                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 ${
                                  active
                                    ? 'lg-panel border-[var(--accent-primary)] ring-1 ring-inset ring-[var(--accent-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 hover:border-[var(--border-hairline-strong)] hover:bg-[var(--bg-elevated)]'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold ${
                                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'
                                      }`}
                                    >
                                      {opt.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                                        active
                                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--lg-primary-text)]'
                                          : 'border-[var(--border-hairline-strong)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                            Primary Families (Pick 1 or 2)
                          </p>
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {selectedStyles.length} / 2 selected
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {STYLE_OPTIONS.map((style) => {
                            const active = selectedStyles.includes(style.id);
                            return (
                              <button
                                key={style.id}
                                type="button"
                                onClick={() => toggleStyle(style.id)}
                                aria-pressed={active}
                                className={`flex min-h-[118px] flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 ${
                                  active
                                    ? 'lg-panel border-[var(--accent-primary)] ring-1 ring-inset ring-[var(--accent-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 hover:border-[var(--border-hairline-strong)] hover:bg-[var(--bg-elevated)]'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold uppercase tracking-[0.12em] ${
                                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'
                                      }`}
                                    >
                                      {style.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                                        active
                                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--lg-primary-text)]'
                                          : 'border-[var(--border-hairline-strong)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                          Step 02 · Materials &amp; Audience
                        </p>
                        <h2 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl [text-wrap:balance]">
                          Preferred audience &amp; raw notes to bring forward
                        </h2>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                          Wearing Profile
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {PROFILE_OPTIONS.map((opt) => {
                            const active = genderPref === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setGenderPref(opt.id)}
                                aria-pressed={active}
                                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 ${
                                  active
                                    ? 'lg-panel border-[var(--accent-primary)] ring-1 ring-inset ring-[var(--accent-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 hover:border-[var(--border-hairline-strong)] hover:bg-[var(--bg-elevated)]'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold ${
                                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'
                                      }`}
                                    >
                                      {opt.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                                        active
                                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--lg-primary-text)]'
                                          : 'border-[var(--border-hairline-strong)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    {opt.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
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
                                className={`lg-pill min-h-[38px] px-4 py-1.5 text-xs font-medium ${
                                  wanted
                                    ? 'lg-btn-primary border-[var(--accent-primary)]'
                                    : 'lg-pill-idle'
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
                        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                          Step 03 · Setting &amp; Exclusions
                        </p>
                        <h2 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl [text-wrap:balance]">
                          Intended occasion &amp; notes to leave out
                        </h2>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                          Where You Will Wear It
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {OCCASION_OPTIONS.map((opt) => {
                            const active = occasionId === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setOccasionId(opt.id)}
                                aria-pressed={active}
                                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 ${
                                  active
                                    ? 'lg-panel border-[var(--accent-primary)] ring-1 ring-inset ring-[var(--accent-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 hover:border-[var(--border-hairline-strong)] hover:bg-[var(--bg-elevated)]'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs font-semibold ${
                                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'
                                      }`}
                                    >
                                      {opt.label}
                                    </span>
                                    <span
                                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                                        active
                                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--lg-primary-text)]'
                                          : 'border-[var(--border-hairline-strong)] text-transparent'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    {opt.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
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
                                className={`lg-pill min-h-[38px] px-4 py-1.5 text-xs font-medium ${
                                  excluded
                                    ? 'lg-pill-active border-[var(--text-primary)] text-[var(--text-primary)]'
                                    : 'lg-pill-idle'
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
              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-6">
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-primary)]">
                    {String(step).padStart(2, '0')} / {String(totalSteps).padStart(2, '0')}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">{STEP_LABELS[step - 1]}</span>
                </div>

                <div className="flex items-center gap-3">
                  {step > 1 && (
                    <button
                      type="button"
                      onClick={() => setStep((s) => Math.max(1, s - 1))}
                      className="lg-btn inline-flex min-h-[42px] items-center gap-1.5 px-5 py-2 text-xs font-medium"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  )}

                  {step < totalSteps ? (
                    <button
                      type="button"
                      onClick={() => setStep((s) => s + 1)}
                      className="lg-btn-primary inline-flex min-h-[42px] items-center gap-2 px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em]"
                    >
                      <span>Continue</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={runFinder}
                      className="lg-btn-primary inline-flex min-h-[42px] items-center gap-2 px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em]"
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
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                  Matched Shortlist
                </p>
                <h1 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-5xl">
                  Bottles Matched to Your Brief
                </h1>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Selected for{' '}
                  <span className="font-medium capitalize text-[var(--text-primary)]">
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
                  className="lg-btn inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-medium"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span>Refine Brief</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExploreDiscover(
                      STYLE_OPTIONS.find((s) => s.id === selectedStyles[0])?.accord || ''
                    )
                  }
                  className="lg-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-5 py-2 text-xs font-semibold uppercase tracking-[0.1em]"
                >
                  <span>Open in Archive</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {resultsError && (
              <div
                role="alert"
                className="mt-6 rounded-2xl border border-[#7A2E1D]/30 bg-[#FAF0EC] p-4 text-sm text-[#7A2E1D] dark:bg-[#3A1E18] dark:text-[#F5B8AA]"
              >
                {resultsError}
              </div>
            )}

            {loadingResults ? (
              <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n}>
                    <div className="aspect-[4/5] w-full animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
                    <div className="mt-3 h-3 w-20 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="mt-2 h-5 w-40 animate-pulse rounded bg-[var(--bg-surface)]" />
                  </div>
                ))}
              </div>
            ) : matches && matches.length === 0 ? (
              <div className="lg-panel mt-10 rounded-2xl py-14 px-6 text-center">
                <p className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  No catalog bottles matched every exclusion
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
                  Relax one excluded note or broaden your scent families to pull matching bottles.
                </p>
                <button
                  type="button"
                  onClick={resetFinder}
                  className="lg-btn-primary mt-6 inline-flex min-h-[40px] items-center gap-2 px-5 py-2 text-xs font-semibold uppercase tracking-wider"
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
                      className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                    >
                      <FragranceImageFrame
                        name={fragrance.name}
                        brandName={fragrance.brandName}
                        image={fragrance.image}
                        size="card"
                        interactiveTilt
                      />
                      <div className="mt-3.5 flex items-baseline justify-between gap-2">
                        <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                          {fragrance.brandName}
                        </p>
                        {fragrance.releaseYear && (
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {fragrance.releaseYear}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 line-clamp-2 font-display text-[1.25rem] font-semibold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
                        {fragrance.name}
                      </h2>
                    </button>

                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{reason}</p>

                    {(matchedTraits.length > 0 || fragrance.mainAccords.length > 0) && (
                      <p className="mt-2 truncate font-mono-tabular text-[11px] capitalize text-[var(--accent-primary)]">
                        {(matchedTraits.length > 0
                          ? matchedTraits
                          : fragrance.mainAccords.slice(0, 3)
                        ).join(' · ')}
                      </p>
                    )}

                    <div className="mt-auto flex items-center gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onToggleShelf(fragrance)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                          isOnShelf(fragrance.id)
                            ? 'lg-btn-primary'
                            : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        <span>{isOnShelf(fragrance.id) ? 'On Shelf' : 'Shelf'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(fragrance)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                          isWishlisted(fragrance.id)
                            ? 'lg-btn-primary'
                            : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Bookmark className="h-3 w-3" aria-hidden="true" />
                        <span>{isWishlisted(fragrance.id) ? 'Saved' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleCompare(fragrance)}
                        aria-label={`Compare ${fragrance.name}`}
                        className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                          isCompared(fragrance.id)
                            ? 'lg-btn-primary'
                            : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
