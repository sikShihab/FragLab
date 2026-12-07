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
import type { ThemeMode } from '../lib/environments';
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
import { FragranceSpecimen3D } from './three/FragranceSpecimen3D';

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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-[var(--border-hairline)] pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
          Archive · Perfumery Organ
        </p>
        <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
          Interactive Scent Wheel
        </h1>
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[var(--text-secondary)]">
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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Archive · Material Monographs
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Olfactory Stories &amp; Material Studies
          </h1>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[var(--text-secondary)]">
            Architectural studies linking raw perfumery materials straight into filtered catalog exploration.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="lg-btn inline-flex min-h-[40px] items-center gap-2 px-4 text-xs font-semibold"
        >
          <span>Open Archive</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2">
        {EDITORIAL_STUDIES.map((study) => (
          <article
            key={study.id}
            className="flex flex-col justify-between border-t border-[var(--border-hairline)] pt-6 pb-4"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                {study.eyebrow}
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold leading-snug text-[var(--text-primary)] sm:text-3xl">
                {study.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{study.summary}</p>
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                Key materials:{' '}
                <span className="font-medium text-[var(--text-primary)]">{study.notes.join(' · ')}</span>
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[var(--border-hairline)] pt-4">
              <span className="text-xs capitalize text-[var(--text-muted)]">Family: {study.accord}</span>
              <button
                type="button"
                onClick={() => onExploreAccord(study.accord)}
                className="lg-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Personal Index
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Wardrobe Overview
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Your collected bottles, sampling queue, wear cadence, and recurring signature accords.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="lg-btn-primary inline-flex min-h-[40px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.12em]"
        >
          <span>Open My Shelf</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="lg-panel grid grid-cols-1 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Shelf</span>
            <Layers className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[var(--text-primary)]">
            {shelf.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Collected bottles &amp; decants</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wishlist')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Wishlist</span>
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[var(--text-primary)]">
            {wishlist.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Saved for sampling</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Wear Journal</span>
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[var(--text-primary)]">
            {totalWears}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Logged wear entries</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Dominant Accord</span>
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 truncate font-display text-2xl font-semibold capitalize text-[var(--text-primary)]">
            {topSignature || 'Uncharted'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {compare.length} staged in comparison
          </p>
        </button>
      </div>

      {shelf.length > 0 && (
        <div className="mt-10 pt-2">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Recent Shelf Additions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shelf')}
              className="lg-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary)]"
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
                <p className="mt-2 truncate text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  {entry.fragrance.brandName}
                </p>
                <p className="truncate font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Olfactory Diary
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Wear Journal
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            A chronological record of the fragrances you wear across seasons and occasions.
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
          {events.length} logged {events.length === 1 ? 'wear' : 'wears'}
        </span>
      </div>

      {shelf.length === 0 ? (
        <div className="lg-panel rounded-2xl py-16 px-6 text-center">
          <Clock className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Add bottles to begin logging wears
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
            Once fragrances are on your shelf, log wears directly here or from My Shelf.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="lg-btn-primary mt-6 inline-flex min-h-[42px] items-center gap-2 px-6 text-xs font-semibold uppercase tracking-[0.14em]"
          >
            <span>Explore Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="border-t border-[var(--border-hairline)] pt-5 lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Quick Log from Shelf
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Record today&apos;s wear in one tap.
            </p>
            <div className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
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
                    <p className="truncate font-display text-base font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]">
                      {entry.fragrance.name}
                    </p>
                    <p className="truncate font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                      {entry.fragrance.brandName} · {entry.wearCount || 0} wears
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLogWear(entry.fragrance.id)}
                    className="lg-btn inline-flex h-8 shrink-0 items-center gap-1 px-3 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Log</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-5 lg:col-span-7">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Wear Timeline
            </h2>
            {events.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No wears logged yet. Select any bottle on the left to record your first entry.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {events.slice(0, 25).map((ev, idx) => (
                  <li
                    key={`${ev.fragrance.id}-${ev.timestamp}-${idx}`}
                    className="flex items-center justify-between gap-4 py-3 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFragrance(ev.fragrance)}
                      className="min-w-0 text-left hover:text-[var(--accent-primary)]"
                    >
                      <span className="font-semibold text-[var(--text-primary)]">{ev.fragrance.name}</span>{' '}
                      <span className="text-[var(--text-secondary)]">— {ev.fragrance.brandName}</span>
                    </button>
                    <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Olfactory Identity
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Scent Profile
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Derived from your collected bottles and sampling wishlist to reveal recurring accords, notes, and preferred houses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('finder')}
          className="lg-btn-primary inline-flex min-h-[40px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.12em]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refine with Finder</span>
        </button>
      </div>

      {topAccords.length === 0 ? (
        <div className="lg-panel rounded-2xl py-16 px-6 text-center">
          <Compass className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Your olfactory profile is uncharted
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
            Save or collect at least one fragrance to generate your personal accord &amp; ingredient signature.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t border-[var(--border-hairline)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Signature Accords
            </h2>
            <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
              {topAccords.map(([acc, count]) => (
                <li key={acc} className="flex items-center justify-between py-2.5">
                  <button
                    type="button"
                    onClick={() => onExploreAccord(acc)}
                    className="capitalize text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                  >
                    {acc}
                  </button>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Recurring Ingredients
            </h2>
            <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
              {topNotes.map(([note, count]) => (
                <li key={note} className="flex items-center justify-between py-2.5">
                  <span className="capitalize text-[var(--text-primary)]">{note}</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Preferred Houses
            </h2>
            <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
              {topHouses.map(([house, count]) => (
                <li key={house} className="flex items-center justify-between py-2.5">
                  <span className="truncate text-[var(--text-primary)]">{house}</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{count}</span>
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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Structural Geometry
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Scent Fingerprint Lab
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Inspect multi-axis accord geometry and pyramid density for any bottle in your shelf, comparison queue, or archive highlights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('compare')}
          className="lg-btn inline-flex min-h-[40px] items-center gap-2 px-4 text-xs font-semibold"
        >
          <Scale className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>Open Comparison</span>
        </button>
      </div>

      {activeFragrance ? (
        <div className="space-y-6">
          <div className="lg-panel flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
            <label htmlFor="fingerprint-select" className="text-xs font-medium text-[var(--text-secondary)]">
              Inspect creation:
            </label>
            <select
              id="fingerprint-select"
              value={activeFragrance.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="lg-input h-10 min-w-[260px] flex-1 px-3 text-sm"
            >
              {candidates.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} — {f.brandName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <FragranceSpecimen3D fragrance={activeFragrance} />
            </div>
            <div className="lg:col-span-7">
              <FragranceFingerprint
                fragrance={activeFragrance}
                scento={activeFragrance.scento}
                accentHex={getFragranceAtmosphere(activeFragrance).accentHex}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="lg-panel rounded-2xl py-16 px-6 text-center">
          <Fingerprint className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <p className="mt-3 font-display text-2xl text-[var(--text-primary)]">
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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-[var(--border-hairline)] pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
          Honest Value Analysis
        </p>
        <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
          Volume &amp; Value Ledger
        </h1>
        <p className="mt-2 max-w-[65ch] text-sm text-[var(--text-secondary)]">
          FragranceLab does not invent or scrape fabricated retail prices. Evaluate true cost-per-millilitre on quotes you observe and explore verified houses from the archive.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg-panel rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            <Tag className="h-4 w-4" aria-hidden="true" />
            <span>Cost-Per-Millilitre Calculator</span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <label className="text-xs text-[var(--text-secondary)]">
              Observed Price (USD / local unit)
              <input
                type="number"
                min={0}
                value={bottlePrice}
                onChange={(e) => setBottlePrice(e.target.value)}
                className="lg-input mt-1.5 h-10 w-full px-3 font-mono-tabular text-sm"
              />
            </label>
            <label className="text-xs text-[var(--text-secondary)]">
              Bottle Volume (ml)
              <input
                type="number"
                min={1}
                value={bottleMl}
                onChange={(e) => setBottleMl(e.target.value)}
                className="lg-input mt-1.5 h-10 w-full px-3 font-mono-tabular text-sm"
              />
            </label>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--border-hairline)] pt-5">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Cost / 1 ml</dt>
              <dd className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
                {perMl}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Equivalent 10 ml Decant
              </dt>
              <dd className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
                {per10Ml}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-6 lg:col-span-6">
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            Concentration &amp; Value Houses
          </h2>
          <div className="mt-4 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
            {VALUE_CONCENTRATION_GUIDES.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-3 text-xs"
              >
                <span className="font-semibold text-[var(--text-primary)]">{row.label}</span>
                <span className="font-mono-tabular text-[var(--text-secondary)]">
                  {row.typicalConcentration} · {row.spraysPerMl}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
            <p className="text-xs text-[var(--text-secondary)]">Explore accessible houses in the archive:</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {['Lattafa Perfumes', 'French Avenue', 'Afnan', 'Armaf', 'Lalique'].map((house) => (
                <button
                  key={house}
                  type="button"
                  onClick={() => onSearchCatalog(house)}
                  className="lg-pill lg-pill-idle px-3 py-1 text-xs font-medium"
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
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Wardrobe Diagnostics
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Collection Analytics
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="lg-btn inline-flex min-h-[40px] items-center gap-2 px-4 text-xs font-semibold"
        >
          <span>Open My Shelf</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {accordData.length === 0 ? (
        <div className="lg-panel rounded-2xl py-16 px-6 text-center">
          <BarChart3 className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
            No wardrobe data to chart yet
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
            Add creations to your shelf to inspect accord balance and wardrobe concentration.
          </p>
        </div>
      ) : (
        <div className="lg-panel rounded-2xl p-6">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Accord Distribution Across {shelf.length} Bottles
            </h2>
            <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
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
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-hairline-strong)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="accord"
                  width={110}
                  tick={{ fill: 'var(--text-primary)', fontSize: 12 }}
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
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={12}>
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
  themeMode = 'warm',
  onChangeThemeMode,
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
  themeMode?: ThemeMode;
  onChangeThemeMode?: (mode: ThemeMode) => void;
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
  const appearanceControl = onChangeThemeMode ? (
    <div className="lg-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5 text-xs">
      <div>
        <p className="font-semibold text-[var(--text-primary)]">Environment Surface</p>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Switch between Warm Alabaster, Studio Light, and Obsidian Dark glass.
        </p>
      </div>
      <div className="lg-pill-track inline-flex items-center gap-1 p-1">
        {(['warm', 'light', 'dark'] as ThemeMode[]).map((mode) => {
          const active = themeMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeThemeMode(mode)}
              className={`lg-pill px-3 py-1 text-xs font-medium capitalize ${
                active
                  ? 'lg-pill-active text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {mode}
            </button>
          );
        })}
      </div>
    </div>
  ) : null;

  if (user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-[var(--text-primary)] sm:px-6 sm:py-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Account &amp; Dossier
            </p>
            <h1 className="mt-1 font-display text-4xl font-semibold text-[var(--text-primary)]">
              Collector Profile
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('shelf')}
              className="lg-btn inline-flex min-h-[38px] items-center gap-2 px-4 text-xs font-semibold"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Open My Shelf</span>
            </button>
          </div>
        </div>

        {appearanceControl}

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
    <div className="mx-auto max-w-xl px-4 py-14 text-[var(--text-primary)] sm:px-6">
      {appearanceControl}
      <div className="lg-panel rounded-3xl p-7 sm:p-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
          Collector Account
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
          Preserve Your Perfume Archive
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          Sign in or create an individual collector account so your owned bottles, decants, batch codes, wear logs, and sampling wishlist stay safely persisted in the database—even after you sign out.
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 p-4 text-xs">
          <div>
            <dt className="uppercase tracking-wider text-[var(--text-muted)]">Guest Shelf</dt>
            <dd className="mt-1 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
              {shelfCount}
            </dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-[var(--text-muted)]">Guest Wishlist</dt>
            <dd className="mt-1 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
              {wishlistCount}
            </dd>
          </div>
        </dl>

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('signin')}
            className="lg-btn-primary inline-flex min-h-[42px] items-center gap-2 px-6 text-xs font-semibold uppercase tracking-[0.12em]"
          >
            <span>Sign In</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="lg-btn inline-flex min-h-[42px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.12em]"
          >
            <span>Create Account</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shelf')}
            className="inline-flex min-h-[42px] items-center gap-2 px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <span>Open My Shelf</span>
          </button>
        </div>
      </div>
    </div>
  );
}
