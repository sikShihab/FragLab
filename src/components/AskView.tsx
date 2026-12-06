import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  Layers,
  RotateCcw,
  Scale,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { askOlfactoryAdvisor } from '../lib/api';
import type {
  AskHistoryTurn,
  AskResponse,
  Fragrance,
  ShelfEntry,
  WishlistEntry,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';

interface AskViewProps {
  shelf: ShelfEntry[];
  wishlist: WishlistEntry[];
  compare: Fragrance[];
  onSearchCatalog: (query: string) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
}

interface ConversationTurn {
  id: string;
  prompt: string;
  response: AskResponse;
}

const STARTER_PROMPTS = [
  'Dry woody scents for humid heat',
  "Something similar to Terre d'Hermès but less sharp",
  'Suggest 3 crisp bergamot & vetiver bottles for daily wear',
  'Warm amber and spice for cold nights without vanilla',
];

const WEATHER_CONTEXTS = ['Any weather', 'Hot & humid', 'Mild spring', 'Crisp autumn', 'Cold winter'];
const OCCASION_CONTEXTS = ['Any occasion', 'Daily & Office', 'Evening & Date', 'Casual & Weekend', 'Signature'];
const GENDER_CONTEXTS = [
  { id: 'all', label: 'All' },
  { id: 'unisex', label: 'Unisex' },
  { id: 'women', label: 'Women' },
  { id: 'men', label: 'Men' },
];
const LIMIT_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: 'Auto' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 5, label: '5' },
  { value: 8, label: '8' },
  { value: 10, label: '10' },
  { value: 12, label: '12' },
];
const EXCLUDE_NOTE_OPTIONS = ['Oud', 'Vanilla', 'Rose', 'Leather', 'Patchouli'];

export function AskView({
  shelf,
  wishlist,
  compare,
  onSearchCatalog,
  onSelectFragrance,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
}: AskViewProps) {
  const [question, setQuestion] = useState('');
  const [limitOverride, setLimitOverride] = useState<number | null>(null);
  const [weatherContext, setWeatherContext] = useState('Any weather');
  const [occasionContext, setOccasionContext] = useState('Any occasion');
  const [genderContext, setGenderContext] = useState('all');
  const [excludedNotes, setExcludedNotes] = useState<string[]>([]);
  const [includePersonalContext, setIncludePersonalContext] = useState(true);
  const [constraintsOpen, setConstraintsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [turns, setTurns] = useState<ConversationTurn[]>([]);

  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (turns.length > 0 && !loading) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [turns.length, loading]);

  const toggleExcluded = (note: string) => {
    setExcludedNotes((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
    );
  };

  const activeConstraintCount =
    (limitOverride !== null ? 1 : 0) +
    (genderContext !== 'all' ? 1 : 0) +
    (weatherContext !== 'Any weather' ? 1 : 0) +
    (occasionContext !== 'Any occasion' ? 1 : 0) +
    excludedNotes.length;

  const constraintSummaryParts = [
    limitOverride !== null ? `Limit ${limitOverride}` : 'Auto limit',
    genderContext !== 'all' ? genderContext : null,
    weatherContext !== 'Any weather' ? weatherContext : null,
    occasionContext !== 'Any occasion' ? occasionContext : null,
    excludedNotes.length > 0 ? `No ${excludedNotes.join(', ')}` : null,
  ].filter(Boolean);

  const submitQuery = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setErrorMsg(null);
    setQuestion('');

    const history: AskHistoryTurn[] = turns.slice(-4).flatMap((t) => [
      { role: 'user' as const, text: t.prompt },
      { role: 'advisor' as const, text: t.response.answer.summary },
    ]);

    try {
      const response = await askOlfactoryAdvisor({
        question: trimmed,
        limit: limitOverride,
        occasion: occasionContext,
        weather: weatherContext,
        gender: genderContext,
        excludedNotes,
        history,
        shelfNames: includePersonalContext
          ? shelf.map((s) => `${s.fragrance.name} (${s.fragrance.brandName})`)
          : [],
        wishlistNames: includePersonalContext
          ? wishlist.map((w) => `${w.fragrance.name} (${w.fragrance.brandName})`)
          : [],
        compareNames: includePersonalContext
          ? compare.map((c) => `${c.name} (${c.brandName})`)
          : [],
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          prompt: trimmed,
          response,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Perfumer AI.');
      setQuestion(trimmed);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitQuery(question);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (question.trim() && !loading) {
        submitQuery(question);
      }
    }
  };

  return (
    <section
      aria-labelledby="advisor-heading"
      className="min-h-[calc(100vh-68px)] bg-[#F7F4EF] text-[#1C1A17]"
    >
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <header className="border-b border-[rgba(28,26,23,0.12)] pb-8">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#8C5A32]">
            Olfactory Consultation
          </p>
          <h1
            id="advisor-heading"
            className="mt-2 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl [text-wrap:balance]"
          >
            Perfumer AI
          </h1>
          <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-[#635D54]">
            Ask for any exact bottle count, compare against a benchmark scent, or filter by weather and exclusions—grounded directly in indexed note pyramids.
          </p>
        </header>

        {/* Quiet Editorial Prompt Composer */}
        <form
          onSubmit={handleSubmit}
          className="mt-8 border-b border-[rgba(28,26,23,0.12)] pb-8"
        >
          <label htmlFor="advisor-question" className="sr-only">
            What olfactory direction are you looking for?
          </label>
          <textarea
            id="advisor-question"
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you want to wear — e.g., Suggest 4 dry vetiver and bergamot scents for humid heat, nothing sweet..."
            className="w-full resize-none rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] p-4 text-sm leading-relaxed text-[#1C1A17] placeholder:text-[#8E867B] focus:border-[#8C5A32] focus:outline-none"
          />

          {/* Progressive Disclosure Bar for Constraints */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              aria-expanded={constraintsOpen}
              onClick={() => setConstraintsOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#635D54] transition-colors hover:text-[#1C1A17]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
              <span>Refine constraints</span>
              <span className="font-mono-tabular text-[11px] text-[#8E867B]">
                ({constraintSummaryParts.join(' · ')})
              </span>
              {activeConstraintCount > 0 && (
                <span className="font-mono-tabular text-[11px] font-semibold text-[#8C5A32]">
                  [{activeConstraintCount}]
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  constraintsOpen ? 'rotate-180 text-[#8C5A32]' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#635D54] hover:text-[#1C1A17]">
              <input
                type="checkbox"
                checked={includePersonalContext}
                onChange={(e) => setIncludePersonalContext(e.target.checked)}
                className="h-3.5 w-3.5 rounded-[2px] accent-[#8C5A32]"
              />
              <span>
                Shelf ({shelf.length}) &amp; Wishlist ({wishlist.length}) aware
              </span>
            </label>
          </div>

          {constraintsOpen && (
            <div className="mt-4 grid grid-cols-1 gap-5 border-t border-[rgba(28,26,23,0.12)] pt-5 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#635D54]">
                    Suggestion Limit
                  </p>
                  <span className="text-[11px] text-[#8E867B]">
                    {limitOverride === null ? 'Auto-detected (default 5)' : `Max ${limitOverride} bottles`}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {LIMIT_OPTIONS.map((opt) => {
                    const active = limitOverride === opt.value;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setLimitOverride(opt.value)}
                        className={`min-w-[36px] rounded-[2px] border px-2.5 py-1 font-mono-tabular text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                            : 'border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#635D54]">
                  Audience Profile
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {GENDER_CONTEXTS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGenderContext(g.id)}
                      className={`rounded-[2px] border px-3 py-1 text-[11px] font-medium transition-colors ${
                        genderContext === g.id
                          ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                          : 'border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#635D54]">
                  Climate Context
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {WEATHER_CONTEXTS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWeatherContext(w)}
                      className={`rounded-[2px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        weatherContext === w
                          ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                          : 'border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#635D54]">
                  Occasion &amp; Exclude Notes
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {OCCASION_CONTEXTS.map((occ) => (
                    <button
                      key={occ}
                      type="button"
                      onClick={() => setOccasionContext(occ)}
                      className={`rounded-[2px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        occasionContext === occ
                          ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                          : 'border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]'
                      }`}
                    >
                      {occ}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {EXCLUDE_NOTE_OPTIONS.map((note) => {
                    const active = excludedNotes.includes(note);
                    return (
                      <button
                        key={note}
                        type="button"
                        onClick={() => toggleExcluded(note)}
                        className={`rounded-[2px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[#1C1A17] bg-[#1C1A17] text-[#FAF8F5]'
                            : 'border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]'
                        }`}
                      >
                        {active ? `No ${note}` : `Avoid ${note}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTurns([]);
                  setErrorMsg(null);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-3.5 py-2 text-xs font-medium text-[#635D54] transition-colors hover:border-[#8C5A32] hover:text-[#1C1A17]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Thread</span>
              </button>
            )}

            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[2px] bg-[#8C5A32] px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] transition-colors hover:bg-[#734826] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? 'Reviewing Formulae...' : 'Consult Archive'}</span>
            </button>
          </div>
        </form>

        {/* Quiet Hairline Starter Queries */}
        {turns.length === 0 && (
          <div className="mt-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8E867B]">
              Starter Prompts
            </p>
            <div className="mt-3 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitQuery(prompt)}
                  className="group flex items-baseline justify-between gap-4 border-t border-[rgba(28,26,23,0.12)] py-3.5 text-left text-xs leading-relaxed text-[#1C1A17] transition-colors hover:text-[#8C5A32]"
                >
                  <span>{prompt}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[#8E867B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#8C5A32]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-6 rounded-[2px] border border-[rgba(122,46,29,0.3)] bg-[#FAF0EC] px-4 py-3 text-xs leading-relaxed text-[#7A2E1D]"
          >
            {errorMsg}
          </div>
        )}

        {/* Editorial Q&A Thread */}
        {turns.length > 0 && (
          <div className="mt-10 space-y-12">
            {turns.map((turn) => {
              const effectiveLimit = turn.response.requestedLimit ?? 5;
              const displaySuggestions = (turn.response.answer.suggestions || []).slice(
                0,
                effectiveLimit
              );
              const displayCatalogItems = (turn.response.matchedCatalogItems || []).slice(
                0,
                effectiveLimit
              );

              return (
                <motion.div
                  key={turn.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-8 border-b border-[rgba(28,26,23,0.12)] pb-12 last:border-b-0"
                >
                  {/* Prompt Header */}
                  <div className="border-b border-[rgba(28,26,23,0.1)] pb-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8E867B]">
                      Inquiry
                    </p>
                    <p className="mt-1 font-display text-2xl font-semibold text-[#1C1A17]">
                      {turn.prompt}
                    </p>
                  </div>

                  {/* Honest Mode / Price Notice */}
                  {(turn.response.notice || turn.response.priceNotice) && (
                    <p className="rounded-[2px] border border-[rgba(28,26,23,0.12)] bg-[#EFECE4]/65 px-4 py-2.5 text-xs leading-relaxed text-[#635D54]">
                      {[turn.response.notice, turn.response.priceNotice].filter(Boolean).join(' ')}
                    </p>
                  )}

                  {/* Editorial Advisor Notes */}
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-display text-2xl font-semibold text-[#1C1A17] sm:text-3xl">
                        {turn.response.source === 'gemini'
                          ? 'Perfumer’s Bench Notes'
                          : 'Archive Shortlist'}
                      </h2>
                      <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#8C5A32]">
                        Limit · {effectiveLimit}{' '}
                        {effectiveLimit === 1 ? 'bottle' : 'bottles'}
                      </span>
                    </div>

                    <p className="mt-3 max-w-[68ch] text-sm leading-relaxed text-[#1C1A17]">
                      {turn.response.answer.summary}
                    </p>

                    {turn.response.answer.recommendedNotes &&
                      turn.response.answer.recommendedNotes.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[rgba(28,26,23,0.1)] pt-3.5 text-xs">
                          <span className="text-[11px] uppercase tracking-wider text-[#8E867B]">
                            Explore notes:
                          </span>
                          {turn.response.answer.recommendedNotes.map((note) => (
                            <button
                              key={note}
                              type="button"
                              onClick={() => onSearchCatalog(note)}
                              className="inline-flex items-center gap-1 capitalize text-[#8C5A32] underline decoration-[#8C5A32]/35 underline-offset-4 transition-colors hover:text-[#1C1A17] hover:decoration-[#1C1A17]"
                            >
                              <Search className="h-3 w-3" aria-hidden="true" />
                              <span>{note}</span>
                            </button>
                          ))}
                        </div>
                      )}
                  </div>

                  {/* Matched Catalog Bottles */}
                  {displayCatalogItems.length > 0 && (
                    <div>
                      <div className="flex items-baseline justify-between gap-2 border-b border-[rgba(28,26,23,0.12)] pb-2.5">
                        <h3 className="font-display text-xl font-semibold text-[#1C1A17]">
                          Matched Creations
                        </h3>
                        <span className="font-mono-tabular text-[11px] text-[#635D54]">
                          {displayCatalogItems.length} of {effectiveLimit} requested
                        </span>
                      </div>

                      <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2">
                        {displayCatalogItems.map((item) => {
                          const matchingRationale = displaySuggestions.find(
                            (s) => s.name.toLowerCase() === item.name.toLowerCase()
                          )?.rationale;

                          return (
                            <article
                              key={item.id}
                              className="flex flex-col justify-between border-b border-[rgba(28,26,23,0.1)] pb-6"
                            >
                              <div>
                                <button
                                  type="button"
                                  onClick={() => onSelectFragrance(item)}
                                  className="group flex w-full items-start gap-4 text-left"
                                >
                                  <div className="w-20 shrink-0">
                                    <FragranceImageFrame
                                      name={item.name}
                                      brandName={item.brandName}
                                      image={item.image}
                                      size="thumb"
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8C5A32]">
                                      {item.brandName}
                                    </p>
                                    <p className="mt-0.5 truncate font-display text-xl font-semibold text-[#1C1A17] transition-colors group-hover:text-[#8C5A32]">
                                      {item.name}
                                    </p>
                                    <p className="mt-1 truncate font-mono-tabular text-[11px] text-[#635D54]">
                                      {[
                                        item.releaseYear,
                                        item.gender,
                                        item.ratingValue !== null
                                          ? `${item.ratingValue.toFixed(2)} ★`
                                          : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                  </div>
                                </button>

                                {matchingRationale && (
                                  <p className="mt-3 text-xs leading-relaxed text-[#635D54]">
                                    {matchingRationale}
                                  </p>
                                )}

                                {item.mainAccords.length > 0 && (
                                  <p className="mt-2 truncate font-mono-tabular text-[11px] capitalize text-[#8C5A32]">
                                    {item.mainAccords.slice(0, 3).join(' · ')}
                                  </p>
                                )}
                              </div>

                              <div className="mt-4 flex flex-wrap items-center gap-3 pt-2 text-[11px]">
                                <button
                                  type="button"
                                  onClick={() => onToggleShelf(item)}
                                  className={`inline-flex items-center gap-1 font-medium transition-colors ${
                                    isOnShelf(item.id)
                                      ? 'text-[#8C5A32]'
                                      : 'text-[#635D54] hover:text-[#1C1A17]'
                                  }`}
                                >
                                  <Layers className="h-3 w-3" aria-hidden="true" />
                                  <span>{isOnShelf(item.id) ? 'On Shelf' : 'Shelf'}</span>
                                </button>
                                <span className="text-[#8E867B]/50" aria-hidden="true">
                                  ·
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onToggleWishlist(item)}
                                  className={`inline-flex items-center gap-1 font-medium transition-colors ${
                                    isWishlisted(item.id)
                                      ? 'text-[#8C5A32]'
                                      : 'text-[#635D54] hover:text-[#1C1A17]'
                                  }`}
                                >
                                  <Bookmark className="h-3 w-3" aria-hidden="true" />
                                  <span>{isWishlisted(item.id) ? 'Saved' : 'Save'}</span>
                                </button>
                                <span className="text-[#8E867B]/50" aria-hidden="true">
                                  ·
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onToggleCompare(item)}
                                  className={`inline-flex items-center gap-1 font-medium transition-colors ${
                                    isCompared(item.id)
                                      ? 'text-[#8C5A32]'
                                      : 'text-[#635D54] hover:text-[#1C1A17]'
                                  }`}
                                >
                                  <Scale className="h-3 w-3" aria-hidden="true" />
                                  <span>{isCompared(item.id) ? 'Compared' : 'Compare'}</span>
                                </button>
                                <span className="text-[#8E867B]/50" aria-hidden="true">
                                  ·
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSearchCatalog(
                                      item.mainAccords[0]
                                        ? `${item.mainAccords[0]} ${item.allNotes[0] || ''}`.trim()
                                        : item.brandName
                                    )
                                  }
                                  className="inline-flex items-center gap-1 font-medium text-[#8E867B] transition-colors hover:text-[#8C5A32]"
                                >
                                  <Search className="h-3 w-3" aria-hidden="true" />
                                  <span>Similar</span>
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Additional AI Directions */}
                  {turn.response.source === 'gemini' &&
                    displaySuggestions.filter(
                      (s) =>
                        !displayCatalogItems.some(
                          (c) => c.name.toLowerCase() === s.name.toLowerCase()
                        )
                    ).length > 0 && (
                      <div>
                        <h3 className="font-display text-xl font-semibold text-[#1C1A17]">
                          Further Directions to Sample
                        </h3>
                        <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
                          {displaySuggestions
                            .filter(
                              (s) =>
                                !displayCatalogItems.some(
                                  (c) => c.name.toLowerCase() === s.name.toLowerCase()
                                )
                            )
                            .map((sug, idx) => (
                              <div
                                key={`${sug.name}-${idx}`}
                                className="flex flex-col justify-between border-t border-[rgba(28,26,23,0.12)] pt-4"
                              >
                                <div>
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8C5A32]">
                                    {sug.brand}
                                  </p>
                                  <h4 className="mt-0.5 font-display text-xl font-semibold text-[#1C1A17]">
                                    {sug.name}
                                  </h4>
                                  <p className="mt-2 text-xs leading-relaxed text-[#635D54]">
                                    {sug.rationale}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onSearchCatalog(sug.searchQuery || sug.name)}
                                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C5A32] hover:underline"
                                >
                                  <span>Search in Archive</span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Quiet Loading State */}
        {loading && (
          <div className="mt-8 border-t border-[rgba(28,26,23,0.14)] pt-6">
            <div className="flex items-center gap-2 text-xs font-medium text-[#8C5A32]">
              <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
              <span>Consulting the FragranceLab archive &amp; balancing accords...</span>
            </div>
            <div className="mt-3 h-3 w-3/4 animate-pulse bg-[#EFECE4]" />
            <div className="mt-2 h-3 w-1/2 animate-pulse bg-[#EFECE4]" />
          </div>
        )}

        <div ref={threadEndRef} />
      </div>
    </section>
  );
}
