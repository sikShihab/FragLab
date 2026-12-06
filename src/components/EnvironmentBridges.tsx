import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bookmark,
  Clock,
  Compass,
  Fingerprint,
  Layers,
  Plus,
  Scale,
  Sparkles,
  Tag,
} from 'lucide-react';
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
import { getFragranceAtmosphere } from '../lib/atmosphere';
import type {
  AppView,
  AuthMode,
  AuthUser,
  Fragrance,
  ShelfEntry,
  UserProfile,
  WishlistEntry,
} from '../types/fragrance';
import { FragranceFingerprint } from './FragranceFingerprint';
import { FragranceImageFrame } from './FragranceImageFrame';
import { ProfilePanel } from './ProfilePanel';
import { ScentWheel } from './ScentWheel';

interface EnvironmentBridgeProps {
  shelf: ShelfEntry[];
  wishlist: WishlistEntry[];
  compare: Fragrance[];
  catalogSample: Fragrance[];
  onNavigate: (view: AppView) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onExploreAccord: (accord: string, noteQuery?: string) => void;
  onSearchCatalog: (query: string) => void;
  onLogWear: (id: string) => void;
}

const EDITORIAL_STUDIES = [
  {
    id: 'amber-resins',
    eyebrow: 'Material Study · Resins & Balsams',
    title: 'Labdanum, Benzoin & The Warmth of Amber Architecture',
    summary:
      'How resinous drydowns anchor high-projection evening compositions without relying solely on synthetic ethyl maltol sweetness.',
    accord: 'amber',
    notes: ['Labdanum', 'Benzoin', 'Vanilla', 'Myrrh'],
  },
  {
    id: 'citrus-structure',
    eyebrow: 'Volatility Study · Top-Note Craft',
    title: 'Bergamot, Neroli & Building Freshness That Endures',
    summary:
      'Pairing cold-pressed citrus peel with cedar, vetiver, and white musk so bright openings hold crisp structure past the first hour.',
    accord: 'citrus',
    notes: ['Bergamot', 'Neroli', 'Vetiver', 'White Musk'],
  },
  {
    id: 'wood-oud',
    eyebrow: 'Architectural Timber · East Meets West',
    title: 'Sandalwood, Dry Cedar & Contemporary Agarwood',
    summary:
      'Exploring mineral woods, smoked bark, and creamy Mysore-style sandalwood chords across heritage and modern niche houses.',
    accord: 'woody',
    notes: ['Sandalwood', 'Cedar', 'Oud', 'Cardamom'],
  },
  {
    id: 'iris-florals',
    eyebrow: 'Botanical Atelier · Powdery & Petalled',
    title: 'Orris Butter, Damask Rose & Chiaroscuro Florals',
    summary:
      'Moving past single-flower soliflores into shadowed, unisex botanical compositions tempered by suede, spice, and rooty iris.',
    accord: 'floral',
    notes: ['Iris', 'Rose', 'Jasmine', 'Suede'],
  },
];

const VALUE_CONCENTRATION_GUIDES = [
  { label: 'Extrait / Parfum', typicalConcentration: '20–30%', spraysPerMl: '~12 sprays/ml' },
  { label: 'Eau de Parfum', typicalConcentration: '15–20%', spraysPerMl: '~12 sprays/ml' },
  { label: 'Eau de Toilette', typicalConcentration: '5–15%', spraysPerMl: '~12 sprays/ml' },
];

const BOTANICAL_BAR_COLORS = ['#8C5A32', '#6C8070', '#B5894C', '#677A82', '#A66E3E', '#9E7370'];

export function ScentDiscoveryView({
  onSelectFragrance,
  onExploreAccord,
}: Pick<EnvironmentBridgeProps, 'onSelectFragrance' | 'onExploreAccord'>) {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-[rgba(28,26,23,0.12)] pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
          Archive · Perfumery Organ
        </p>
        <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
          Interactive Scent Wheel
        </h1>
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#635D54]">
          Navigate foundational fragrance families, isolate signature botanical materials, and inspect matching creations directly from the live archive.
        </p>
      </div>

      <ScentWheel onSelectFragrance={onSelectFragrance} onExploreAccord={onExploreAccord} />
    </div>
  );
}

export function EditorialStoriesView({
  onExploreAccord,
  onNavigate,
}: Pick<EnvironmentBridgeProps, 'onExploreAccord' | 'onNavigate'>) {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
            Archive · Material Monographs
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
            Olfactory Stories &amp; Material Studies
          </h1>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#635D54]">
            Architectural studies linking raw perfumery materials straight into filtered catalog exploration.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-4 text-xs font-semibold text-[#1C1A17] transition-colors hover:border-[#8C5A32] hover:text-[#8C5A32]"
        >
          <span>Open Archive</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2">
        {EDITORIAL_STUDIES.map((study) => (
          <article
            key={study.id}
            className="flex flex-col justify-between border-t border-[rgba(28,26,23,0.14)] pt-6 pb-4"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C5A32]">
                {study.eyebrow}
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold leading-snug text-[#1C1A17] sm:text-3xl">
                {study.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#635D54]">{study.summary}</p>
              <p className="mt-4 text-xs text-[#8E867B]">
                Key materials:{' '}
                <span className="font-medium text-[#1C1A17]">{study.notes.join(' · ')}</span>
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[rgba(28,26,23,0.1)] pt-4">
              <span className="text-xs capitalize text-[#8E867B]">Family: {study.accord}</span>
              <button
                type="button"
                onClick={() => onExploreAccord(study.accord)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1A17] hover:text-[#8C5A32]"
              >
                <span>Explore {study.accord} creations</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function PersonalDashboardView({
  shelf,
  wishlist,
  compare,
  onNavigate,
  onSelectFragrance,
}: Pick<EnvironmentBridgeProps, 'shelf' | 'wishlist' | 'compare' | 'onNavigate' | 'onSelectFragrance'>) {
  const totalWears = shelf.reduce((acc, s) => acc + (s.wearCount || 0), 0);
  const topSignature = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of shelf) {
      for (const acc of entry.fragrance.mainAccords.slice(0, 3)) {
        counts.set(acc, (counts.get(acc) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }, [shelf]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
            Personal Index
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
            Wardrobe Overview
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[#635D54]">
            Your collected bottles, sampling queue, wear cadence, and recurring signature accords.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F5] transition-colors hover:bg-[#734826]"
        >
          <span>Open My Shelf</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[rgba(28,26,23,0.1)] border-y border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="px-5 py-6 text-left transition-colors hover:bg-[#EFECE4]/60"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#8C5A32]">
            <span>Shelf</span>
            <Layers className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[#1C1A17]">
            {shelf.length}
          </p>
          <p className="mt-1 text-xs text-[#635D54]">Collected bottles &amp; decants</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wishlist')}
          className="px-5 py-6 text-left transition-colors hover:bg-[#EFECE4]/60"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#8C5A32]">
            <span>Wishlist</span>
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[#1C1A17]">
            {wishlist.length}
          </p>
          <p className="mt-1 text-xs text-[#635D54]">Saved for sampling</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="px-5 py-6 text-left transition-colors hover:bg-[#EFECE4]/60"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#8C5A32]">
            <span>Wear Journal</span>
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[#1C1A17]">
            {totalWears}
          </p>
          <p className="mt-1 text-xs text-[#635D54]">Logged wear entries</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="px-5 py-6 text-left transition-colors hover:bg-[#EFECE4]/60"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#8C5A32]">
            <span>Dominant Accord</span>
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 truncate font-display text-2xl font-semibold capitalize text-[#1C1A17]">
            {topSignature || 'Uncharted'}
          </p>
          <p className="mt-1 text-xs text-[#635D54]">
            {compare.length} staged in comparison
          </p>
        </button>
      </div>

      {shelf.length > 0 && (
        <div className="mt-10 pt-2">
          <div className="flex items-center justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-4">
            <h2 className="font-display text-2xl font-semibold text-[#1C1A17]">
              Recent Shelf Additions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shelf')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C5A32] hover:underline"
            >
              <span>Open My Shelf</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-6 sm:grid-cols-4 lg:grid-cols-6">
            {shelf.slice(0, 6).map((entry) => (
              <button
                key={entry.fragrance.id}
                type="button"
                onClick={() => onSelectFragrance(entry.fragrance)}
                className="group text-left"
              >
                <FragranceImageFrame
                  name={entry.fragrance.name}
                  brandName={entry.fragrance.brandName}
                  image={entry.fragrance.image}
                  size="card"
                />
                <p className="mt-2 truncate text-[10px] font-semibold uppercase tracking-wider text-[#8C5A32]">
                  {entry.fragrance.brandName}
                </p>
                <p className="truncate font-display text-base font-semibold text-[#1C1A17] group-hover:text-[#8C5A32]">
                  {entry.fragrance.name}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function WearJournalView({
  shelf,
  onSelectFragrance,
  onLogWear,
  onNavigate,
}: Pick<EnvironmentBridgeProps, 'shelf' | 'onSelectFragrance' | 'onLogWear' | 'onNavigate'>) {
  const events = useMemo(() => {
    const rows: Array<{ fragrance: Fragrance; timestamp: string }> = [];
    for (const entry of shelf) {
      for (const ts of entry.wearLog || []) {
        rows.push({ fragrance: entry.fragrance, timestamp: ts });
      }
    }
    rows.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return rows;
  }, [shelf]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
            Olfactory Diary
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
            Wear Journal
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[#635D54]">
            A chronological record of the fragrances you wear across seasons and occasions.
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-medium text-[#8C5A32]">
          {events.length} logged {events.length === 1 ? 'wear' : 'wears'}
        </span>
      </div>

      {shelf.length === 0 ? (
        <div className="border-y border-[rgba(28,26,23,0.12)] py-16 text-center">
          <Clock className="mx-auto h-7 w-7 text-[#8C5A32]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[#1C1A17]">
            Add bottles to begin logging wears
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[#635D54]">
            Once fragrances are on your shelf, log wears directly here or from My Shelf.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] hover:bg-[#734826]"
          >
            <span>Explore Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="border-t border-[rgba(28,26,23,0.12)] pt-5 lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-[#1C1A17]">
              Quick Log from Shelf
            </h2>
            <p className="mt-1 text-xs text-[#635D54]">
              Record today&apos;s wear in one tap.
            </p>
            <div className="mt-4 divide-y divide-[rgba(28,26,23,0.1)] border-y border-[rgba(28,26,23,0.12)]">
              {shelf.map((entry) => (
                <div
                  key={entry.fragrance.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectFragrance(entry.fragrance)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate font-display text-base font-semibold text-[#1C1A17] hover:text-[#8C5A32]">
                      {entry.fragrance.name}
                    </p>
                    <p className="truncate font-mono-tabular text-[11px] text-[#635D54]">
                      {entry.fragrance.brandName} · {entry.wearCount || 0} wears
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLogWear(entry.fragrance.id)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-2.5 text-xs font-medium text-[#1C1A17] hover:border-[#8C5A32] hover:text-[#8C5A32]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                    <span>Log</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[rgba(28,26,23,0.12)] pt-5 lg:col-span-7">
            <h2 className="font-display text-2xl font-semibold text-[#1C1A17]">
              Wear Timeline
            </h2>
            {events.length === 0 ? (
              <p className="mt-4 text-sm text-[#635D54]">
                No wears logged yet. Select any bottle on the left to record your first entry.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[rgba(28,26,23,0.1)] border-y border-[rgba(28,26,23,0.12)]">
                {events.slice(0, 25).map((ev, idx) => (
                  <li
                    key={`${ev.fragrance.id}-${ev.timestamp}-${idx}`}
                    className="flex items-center justify-between gap-4 py-3 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFragrance(ev.fragrance)}
                      className="min-w-0 text-left hover:text-[#8C5A32]"
                    >
                      <span className="font-semibold text-[#1C1A17]">{ev.fragrance.name}</span>{' '}
                      <span className="text-[#635D54]">— {ev.fragrance.brandName}</span>
                    </button>
                    <span className="shrink-0 font-mono-tabular text-[11px] text-[#8E867B]">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ScentProfileView({
  shelf,
  wishlist,
  onExploreAccord,
  onNavigate,
}: Pick<EnvironmentBridgeProps, 'shelf' | 'wishlist' | 'onExploreAccord' | 'onNavigate'>) {
  const { topAccords, topNotes, topHouses } = useMemo(() => {
    const accMap = new Map<string, number>();
    const noteMap = new Map<string, number>();
    const houseMap = new Map<string, number>();
    for (const item of [...shelf.map((s) => s.fragrance), ...wishlist.map((w) => w.fragrance)]) {
      houseMap.set(item.brandName, (houseMap.get(item.brandName) || 0) + 1);
      for (const a of item.mainAccords.slice(0, 4)) accMap.set(a, (accMap.get(a) || 0) + 1);
      for (const n of item.allNotes.slice(0, 8)) noteMap.set(n, (noteMap.get(n) || 0) + 1);
    }
    return {
      topAccords: Array.from(accMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6),
      topNotes: Array.from(noteMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8),
      topHouses: Array.from(houseMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
    };
  }, [shelf, wishlist]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
            Olfactory Identity
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
            Scent Profile
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[#635D54]">
            Derived from your collected bottles and sampling wishlist to reveal recurring accords, notes, and preferred houses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('finder')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F5] hover:bg-[#734826]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refine with Finder</span>
        </button>
      </div>

      {topAccords.length === 0 ? (
        <div className="border-y border-[rgba(28,26,23,0.12)] py-16 text-center">
          <Compass className="mx-auto h-7 w-7 text-[#8C5A32]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[#1C1A17]">
            Your olfactory profile is uncharted
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[#635D54]">
            Save or collect at least one fragrance to generate your personal accord &amp; ingredient signature.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t border-[rgba(28,26,23,0.14)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8C5A32]">
              Signature Accords
            </h2>
            <ul className="mt-4 divide-y divide-[rgba(28,26,23,0.1)] text-sm">
              {topAccords.map(([acc, count]) => (
                <li key={acc} className="flex items-center justify-between py-2.5">
                  <button
                    type="button"
                    onClick={() => onExploreAccord(acc)}
                    className="capitalize text-[#1C1A17] hover:text-[#8C5A32]"
                  >
                    {acc}
                  </button>
                  <span className="font-mono-tabular text-xs text-[#8E867B]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[rgba(28,26,23,0.14)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8C5A32]">
              Recurring Ingredients
            </h2>
            <ul className="mt-4 divide-y divide-[rgba(28,26,23,0.1)] text-sm">
              {topNotes.map(([note, count]) => (
                <li key={note} className="flex items-center justify-between py-2.5">
                  <span className="capitalize text-[#1C1A17]">{note}</span>
                  <span className="font-mono-tabular text-xs text-[#8E867B]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[rgba(28,26,23,0.14)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8C5A32]">
              Preferred Houses
            </h2>
            <ul className="mt-4 divide-y divide-[rgba(28,26,23,0.1)] text-sm">
              {topHouses.map(([house, count]) => (
                <li key={house} className="flex items-center justify-between py-2.5">
                  <span className="truncate text-[#1C1A17]">{house}</span>
                  <span className="font-mono-tabular text-xs text-[#8E867B]">{count}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export function FingerprintLabView({
  shelf,
  compare,
  catalogSample,
  onNavigate,
}: Pick<EnvironmentBridgeProps, 'shelf' | 'compare' | 'catalogSample' | 'onNavigate'>) {
  const candidates = useMemo(() => {
    const map = new Map<string, Fragrance>();
    for (const f of [...compare, ...shelf.map((s) => s.fragrance), ...catalogSample]) {
      if (!map.has(f.id)) map.set(f.id, f);
    }
    return Array.from(map.values()).slice(0, 12);
  }, [compare, shelf, catalogSample]);

  const [selectedId, setSelectedId] = useState<string>('');
  const activeFragrance =
    candidates.find((c) => c.id === selectedId) || candidates[0] || null;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
            Structural Geometry
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
            Scent Fingerprint Lab
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[#635D54]">
            Inspect multi-axis accord geometry and pyramid density for any bottle in your shelf, comparison queue, or archive highlights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('compare')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-4 text-xs font-semibold text-[#1C1A17] hover:border-[#8C5A32]"
        >
          <Scale className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
          <span>Open Comparison</span>
        </button>
      </div>

      {activeFragrance ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3 border-y border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] px-4 py-3">
            <label htmlFor="fingerprint-select" className="text-xs font-medium text-[#635D54]">
              Inspect creation:
            </label>
            <select
              id="fingerprint-select"
              value={activeFragrance.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="h-10 min-w-[260px] flex-1 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#F7F4EF] px-3 text-sm text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
            >
              {candidates.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} — {f.brandName}
                </option>
              ))}
            </select>
          </div>

          <FragranceFingerprint
            fragrance={activeFragrance}
            scento={activeFragrance.scento}
            accentHex={getFragranceAtmosphere(activeFragrance).accentHex}
          />
        </div>
      ) : (
        <div className="border-y border-[rgba(28,26,23,0.12)] py-16 text-center">
          <Fingerprint className="mx-auto h-7 w-7 text-[#8C5A32]" aria-hidden="true" />
          <p className="mt-3 font-display text-2xl text-[#1C1A17]">
            Loading catalog creations for fingerprint analysis...
          </p>
        </div>
      )}
    </div>
  );
}

export function DealIntelligenceView({
  onSearchCatalog,
}: Pick<EnvironmentBridgeProps, 'onSearchCatalog'>) {
  const [bottlePrice, setBottlePrice] = useState('120');
  const [bottleMl, setBottleMl] = useState('100');

  const priceNum = Number.parseFloat(bottlePrice);
  const mlNum = Number.parseFloat(bottleMl);
  const perMl =
    Number.isFinite(priceNum) && Number.isFinite(mlNum) && mlNum > 0
      ? (priceNum / mlNum).toFixed(2)
      : '—';
  const per10Ml =
    Number.isFinite(priceNum) && Number.isFinite(mlNum) && mlNum > 0
      ? ((priceNum / mlNum) * 10).toFixed(2)
      : '—';

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-[rgba(28,26,23,0.12)] pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
          Honest Value Analysis
        </p>
        <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
          Volume &amp; Value Ledger
        </h1>
        <p className="mt-2 max-w-[65ch] text-sm text-[#635D54]">
          FragranceLab does not invent or scrape fabricated retail prices. Evaluate true cost-per-millilitre on quotes you observe and explore verified houses from the archive.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="rounded-[2px] border border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] p-6 lg:col-span-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8C5A32]">
            <Tag className="h-4 w-4" aria-hidden="true" />
            <span>Cost-Per-Millilitre Calculator</span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <label className="text-xs text-[#635D54]">
              Observed Price (USD / local unit)
              <input
                type="number"
                min={0}
                value={bottlePrice}
                onChange={(e) => setBottlePrice(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#F7F4EF] px-3 font-mono-tabular text-sm text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
              />
            </label>
            <label className="text-xs text-[#635D54]">
              Bottle Volume (ml)
              <input
                type="number"
                min={1}
                value={bottleMl}
                onChange={(e) => setBottleMl(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#F7F4EF] px-3 font-mono-tabular text-sm text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
              />
            </label>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[rgba(28,26,23,0.12)] pt-5">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[#8E867B]">Cost / 1 ml</dt>
              <dd className="mt-1 font-mono-tabular text-2xl font-semibold text-[#8C5A32]">
                {perMl}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[#8E867B]">
                Equivalent 10 ml Decant
              </dt>
              <dd className="mt-1 font-mono-tabular text-2xl font-semibold text-[#1C1A17]">
                {per10Ml}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border-t border-[rgba(28,26,23,0.14)] pt-6 lg:col-span-6">
          <h2 className="font-display text-2xl font-semibold text-[#1C1A17]">
            Concentration &amp; Value Houses
          </h2>
          <div className="mt-4 divide-y divide-[rgba(28,26,23,0.1)] border-t border-[rgba(28,26,23,0.12)]">
            {VALUE_CONCENTRATION_GUIDES.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-3 text-xs"
              >
                <span className="font-semibold text-[#1C1A17]">{row.label}</span>
                <span className="font-mono-tabular text-[#635D54]">
                  {row.typicalConcentration} · {row.spraysPerMl}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-[rgba(28,26,23,0.12)] pt-4">
            <p className="text-xs text-[#635D54]">Explore accessible houses in the archive:</p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2">
              {['Lattafa Perfumes', 'French Avenue', 'Afnan', 'Armaf', 'Lalique'].map((house) => (
                <button
                  key={house}
                  type="button"
                  onClick={() => onSearchCatalog(house)}
                  className="text-xs font-medium text-[#1C1A17] underline decoration-[#8C5A32]/40 underline-offset-4 transition-colors hover:text-[#8C5A32] hover:decoration-[#8C5A32]"
                >
                  {house}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CollectionAnalyticsView({
  shelf,
  onNavigate,
}: Pick<EnvironmentBridgeProps, 'shelf' | 'onNavigate'>) {
  const accordData = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of shelf) {
      for (const a of s.fragrance.mainAccords.slice(0, 3)) {
        map.set(a, (map.get(a) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([accord, count]) => ({
        accord: accord.charAt(0).toUpperCase() + accord.slice(1),
        count,
      }));
  }, [shelf]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[#1C1A17] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
            Wardrobe Diagnostics
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl">
            Collection Analytics
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-4 text-xs font-semibold text-[#1C1A17] hover:border-[#8C5A32]"
        >
          <span>Open My Shelf</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {accordData.length === 0 ? (
        <div className="border-y border-[rgba(28,26,23,0.12)] py-16 text-center">
          <BarChart3 className="mx-auto h-7 w-7 text-[#8C5A32]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[#1C1A17]">
            No wardrobe data to chart yet
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[#635D54]">
            Add creations to your shelf to inspect accord balance and wardrobe concentration.
          </p>
        </div>
      ) : (
        <div className="rounded-[2px] border border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] p-6">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[#1C1A17]">
              Accord Distribution Across {shelf.length} Bottles
            </h2>
            <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#8E867B]">
              Archival Ledger
            </span>
          </div>
          <div className="mt-4 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={accordData}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="rgba(28,26,23,0.1)"
                  strokeDasharray="2 3"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#635D54', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(28,26,23,0.14)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="accord"
                  width={110}
                  tick={{ fill: '#1C1A17', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(140,90,50,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#FAF8F5',
                    border: '1px solid rgba(28,26,23,0.18)',
                    borderRadius: 2,
                    color: '#1C1A17',
                    fontSize: 12,
                    boxShadow: 'none',
                  }}
                />
                <Bar dataKey="count" radius={0} barSize={12}>
                  {accordData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={BOTANICAL_BAR_COLORS[idx % BOTANICAL_BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

export function AccountPortalBridgeView({
  user,
  profile,
  authMode,
  shelfCount,
  wishlistCount,
  totalWears,
  onNavigate,
  onOpenAuth,
  onSaveProfile,
  onSignOut,
}: {
  user: AuthUser | null;
  profile: UserProfile | null;
  authMode: AuthMode;
  shelfCount: number;
  wishlistCount: number;
  totalWears: number;
  onNavigate: (view: AppView) => void;
  onOpenAuth: (tab?: 'signin' | 'signup') => void;
  onSaveProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        'username' | 'displayName' | 'bio' | 'preferredClimate' | 'favoriteFamilies' | 'avatarUrl'
      >
    >
  ) => Promise<UserProfile | null>;
  onSignOut: () => Promise<void>;
}) {
  if (user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-[#1C1A17] sm:px-6 sm:py-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
              Account &amp; Dossier
            </p>
            <h1 className="mt-1 font-display text-4xl font-semibold text-[#1C1A17]">
              Collector Profile
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('shelf')}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-4 text-xs font-semibold text-[#1C1A17] hover:border-[#8C5A32]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
              <span>Open My Shelf</span>
            </button>
          </div>
        </div>

        <ProfilePanel
          user={user}
          profile={profile}
          authMode={authMode}
          shelfCount={shelfCount}
          wishlistCount={wishlistCount}
          totalWears={totalWears}
          onSaveProfile={onSaveProfile}
          onSignOut={onSignOut}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-14 text-[#1C1A17] sm:px-6">
      <div className="rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] p-7 sm:p-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
          Collector Account
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#1C1A17] sm:text-4xl">
          Preserve Your Perfume Archive
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#635D54]">
          Sign in or create an individual collector account so your owned bottles, decants, batch codes, wear logs, and sampling wishlist stay safely persisted in the database—even after you sign out.
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-3 border-y border-[rgba(28,26,23,0.12)] bg-[#EFECE4]/60 p-4 text-xs">
          <div>
            <dt className="uppercase tracking-wider text-[#8E867B]">Guest Shelf</dt>
            <dd className="mt-1 font-mono-tabular text-lg font-semibold text-[#1C1A17]">
              {shelfCount}
            </dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-[#8E867B]">Guest Wishlist</dt>
            <dd className="mt-1 font-mono-tabular text-lg font-semibold text-[#1C1A17]">
              {wishlistCount}
            </dd>
          </div>
        </dl>

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('signin')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F5] hover:bg-[#734826]"
          >
            <span>Sign In</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-5 text-xs font-semibold uppercase tracking-[0.12em] text-[#1C1A17] hover:border-[#8C5A32]"
          >
            <span>Create Account</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shelf')}
            className="inline-flex min-h-[42px] items-center gap-2 px-3 text-xs font-medium text-[#635D54] hover:text-[#1C1A17]"
          >
            <span>Open My Shelf</span>
          </button>
        </div>
      </div>
    </div>
  );
}
