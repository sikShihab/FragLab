import { Check } from 'lucide-react';
import { useState } from 'react';
import finderBotanicalImg from '../assets/images/finder_raw_botanicals.webp';
import { fetchCatalogPage } from '../lib/api';
import type { Fragrance } from '../types/fragrance';
import {
  OCCASION_OPTIONS,
  STEP_LABELS,
  STYLE_OPTIONS,
  WEATHER_OPTIONS,
  scoreFinderCandidates,
  type FinderMatch,
} from './finder/finderConfig';
import { FinderResults } from './finder/FinderResults';
import { FinderStepper } from './finder/FinderStepper';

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

      setMatches(
        scoreFinderCandidates(Array.from(poolMap.values()), {
          selectedStyles,
          preferredNotes,
          avoidNotes,
          occasionId,
          weatherId,
        })
      );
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
      <div className="mx-auto max-w-[1320px] px-3.5 py-5 sm:px-6 sm:py-12 lg:px-8">
        {step <= 3 ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Brief & Botanical Reference */}
            <aside className="flex flex-col justify-between border-b-2 border-[#2E2E2E] pb-5 lg:col-span-4 lg:border-r-2 lg:border-b-0 lg:pr-10 lg:pb-0">
              <div>
                <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
                  Guided Matching
                </p>
                <h1
                  id="finder-heading"
                  className="mt-1.5 font-display text-3xl uppercase leading-[1.02] text-white sm:mt-2 sm:text-5xl [text-wrap:balance]"
                >
                  Finder
                </h1>
                <p className="mt-2 text-xs font-normal leading-relaxed text-[#E4E4E7] sm:mt-3 sm:text-sm">
                  Match climate, raw ingredients, and wearing context directly against the archive.
                </p>

                <ol className="mt-5 divide-y divide-[#2E2E2E] border-y border-[#2E2E2E] sm:mt-8">
                  {STEP_LABELS.map((label, idx) => {
                    const num = idx + 1;
                    const active = step === num;
                    const completed = step > num;
                    return (
                      <li key={label}>
                        <button
                          type="button"
                          onClick={() => setStep(num)}
                          className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors sm:py-3"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`font-mono-tabular text-xs ${
                                active
                                  ? 'font-semibold text-[#CCFF00]'
                                  : completed
                                  ? 'text-white'
                                  : 'text-[#A1A1AA]'
                              }`}
                            >
                              {String(num).padStart(2, '0')}
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                active ? 'text-white' : 'text-[#E4E4E7]'
                              }`}
                            >
                              {label}
                            </span>
                          </div>
                          {completed && (
                            <Check className="h-3.5 w-3.5 text-[#CCFF00]" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div className="lg-panel mt-5 rounded-[6px] p-3.5 text-xs text-black sm:mt-6 sm:rounded-[8px] sm:p-4">
                  <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.16em] text-[#475569]">
                    Current Brief
                  </p>
                  <dl className="mt-2.5 space-y-1.5 text-[#334155]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Climate</dt>
                      <dd className="text-right font-medium text-black">
                        {WEATHER_OPTIONS.find((w) => w.id === weatherId)?.label}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Families</dt>
                      <dd className="text-right font-medium capitalize text-black">
                        {selectedStyles.join(' · ')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Occasion</dt>
                      <dd className="text-right font-medium text-black">
                        {OCCASION_OPTIONS.find((o) => o.id === occasionId)?.label}
                      </dd>
                    </div>
                    {preferredNotes.length > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#475569]">Focus</dt>
                        <dd className="text-right font-medium text-black">
                          {preferredNotes.join(', ')}
                        </dd>
                      </div>
                    )}
                    {avoidNotes.length > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#475569]">Excluded</dt>
                        <dd className="text-right font-medium text-black">
                          {avoidNotes.join(', ')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              <div className="mt-8 hidden lg:block">
                <div className="overflow-hidden rounded-[8px] border-4 border-black bg-[var(--bg-surface)] shadow-[4px_4px_0_0_#000]">
                  <img
                    src={finderBotanicalImg}
                    alt="Raw dried vetiver root, crushed green cardamom pods, and natural resin tears on unbleached linen"
                    width={1280}
                    height={714}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="mt-2 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  fig. 03 — Dried botanicals &amp; resin reference
                </p>
              </div>
            </aside>

            <FinderStepper
              step={step}
              selectedStyles={selectedStyles}
              genderPref={genderPref}
              occasionId={occasionId}
              weatherId={weatherId}
              preferredNotes={preferredNotes}
              avoidNotes={avoidNotes}
              onSetStep={setStep}
              onToggleStyle={toggleStyle}
              onSetGenderPref={setGenderPref}
              onSetOccasionId={setOccasionId}
              onSetWeatherId={setWeatherId}
              onTogglePreferredNote={togglePreferredNote}
              onToggleAvoidNote={toggleAvoidNote}
              onSubmit={runFinder}
            />
          </div>
        ) : (
          <FinderResults
            selectedStyles={selectedStyles}
            weatherId={weatherId}
            avoidNotes={avoidNotes}
            loadingResults={loadingResults}
            resultsError={resultsError}
            matches={matches}
            onReset={resetFinder}
            onExploreDiscover={onExploreDiscover}
            onSelectFragrance={onSelectFragrance}
            isWishlisted={isWishlisted}
            isOnShelf={isOnShelf}
            isCompared={isCompared}
            onToggleWishlist={onToggleWishlist}
            onToggleShelf={onToggleShelf}
            onToggleCompare={onToggleCompare}
          />
        )}
      </div>
    </section>
  );
}
