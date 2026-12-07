import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bookmark,
  Check,
  Clock,
  GripVertical,
  LayoutGrid,
  Layers,
  Pencil,
  Plus,
  Scale,
  ShieldCheck,
  Star,
  Trash2,
  User,
  X,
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
  AuthUser,
  Fragrance,
  ShelfEntry,
  UserProfile,
  WishlistEntry,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { WishlistView } from './WishlistView';

interface ShelfViewProps {
  entries: ShelfEntry[];
  wishlistEntries?: WishlistEntry[];
  authUser?: AuthUser | null;
  authProfile?: UserProfile | null;
  syncingCollection?: boolean;
  themeMode?: ThemeMode;
  onOpenAuth?: () => void;
  onOpenAccount?: () => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onUpdateEntry: (
    id: string,
    patch: Partial<
      Pick<
        ShelfEntry,
        | 'format'
        | 'personalRating'
        | 'occasion'
        | 'batchCode'
        | 'wearNotes'
        | 'shelfName'
        | 'wearCount'
        | 'wearLog'
      >
    >
  ) => void;
  onLogWear: (id: string) => void;
  onRenameShelfTier: (fromName: string, toName: string) => void;
  onReorderShelf: (fromId: string, toId: string) => void;
  onRemove: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
  isCompared: (id: string) => boolean;
  onBrowseCatalog: () => void;
  onUpdateWishlistNote?: (id: string, note: string) => void;
  onMoveWishlistToShelf?: (fragrance: Fragrance) => void;
  onToggleWishlist?: (fragrance: Fragrance) => void;
}

type ShelfSectionTab = 'owned' | 'decants' | 'wishlist' | 'journal' | 'analytics';
type ShelfDisplayMode = 'gallery' | 'ledger';
type ShelfSort = 'custom' | 'brand' | 'family' | 'rating' | 'season';

const CORE_FAMILY_TARGETS = [
  { id: 'citrus', label: 'Citrus' },
  { id: 'fresh', label: 'Fresh' },
  { id: 'aquatic', label: 'Aquatic' },
  { id: 'floral', label: 'Floral' },
  { id: 'woody', label: 'Woody' },
  { id: 'amber', label: 'Amber' },
  { id: 'spicy', label: 'Spicy' },
  { id: 'gourmand', label: 'Gourmand' },
];

const FRESH_ACCORDS = new Set([
  'citrus',
  'fresh',
  'aquatic',
  'green',
  'aromatic',
  'marine',
  'ozonic',
  'floral',
  'white floral',
  'fresh spicy',
]);

const WARM_ACCORDS = new Set([
  'amber',
  'vanilla',
  'sweet',
  'woody',
  'warm spicy',
  'oud',
  'leather',
  'tobacco',
  'balsamic',
  'smoky',
  'gourmand',
]);

const BOTANICAL_BAR_COLORS = ['#8C5A32', '#6C8070', '#B5894C', '#677A82', '#A66E3E', '#9E7370'];

export function ShelfView({
  entries,
  wishlistEntries = [],
  authUser = null,
  authProfile = null,
  syncingCollection = false,
  themeMode = 'warm',
  onOpenAuth,
  onOpenAccount,
  onSelectFragrance,
  onUpdateEntry,
  onLogWear,
  onRenameShelfTier,
  onReorderShelf,
  onRemove,
  onToggleCompare,
  isCompared,
  onBrowseCatalog,
  onUpdateWishlistNote,
  onMoveWishlistToShelf,
  onToggleWishlist,
}: ShelfViewProps) {
  const [activeTab, setActiveTab] = useState<ShelfSectionTab>('owned');
  const [displayMode, setDisplayMode] = useState<ShelfDisplayMode>('gallery');
  const [sortBy, setSortBy] = useState<ShelfSort>('custom');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [editingShelf, setEditingShelf] = useState<string | null>(null);
  const [shelfDraft, setShelfDraft] = useState('');

  const fullBottles = entries.filter((e) => e.format === 'Full Bottle').length;
  const decantsCount = entries.filter((e) => e.format === 'Decant' || e.format === 'Sample').length;
  const totalWears = entries.reduce((sum, e) => sum + (e.wearCount || 0), 0);

  const availableTiers = useMemo(() => {
    const names = new Set<string>();
    for (const e of entries) {
      names.add(e.shelfName?.trim() || 'Signature Tier');
    }
    return Array.from(names);
  }, [entries]);

  const filteredAndSortedEntries = useMemo(() => {
    const filtered = entries.filter((entry) => {
      if (activeTab === 'decants' && entry.format === 'Full Bottle') return false;
      const shelfLabel = entry.shelfName?.trim() || 'Signature Tier';
      if (tierFilter !== 'all' && shelfLabel !== tierFilter) return false;
      return true;
    });

    const copy = [...filtered];
    if (sortBy === 'brand') {
      copy.sort((a, b) => a.fragrance.brandName.localeCompare(b.fragrance.brandName));
    } else if (sortBy === 'family') {
      copy.sort((a, b) =>
        (a.fragrance.mainAccords[0] || 'zzz').localeCompare(b.fragrance.mainAccords[0] || 'zzz')
      );
    } else if (sortBy === 'rating') {
      copy.sort((a, b) => (b.personalRating || 0) - (a.personalRating || 0));
    } else if (sortBy === 'season') {
      copy.sort((a, b) => (a.occasion || 'zzz').localeCompare(b.occasion || 'zzz'));
    }
    return copy;
  }, [entries, activeTab, tierFilter, sortBy]);

  const {
    accordAnalytics,
    balanceInsight,
    topHouse,
    mostWorn,
    avgRating,
    missingFamilies,
    recentWearJournal,
  } = useMemo(() => {
    const counts = new Map<string, number>();
    const houseCounts = new Map<string, number>();
    const atmosphereKeys = new Set<string>();
    let freshHits = 0;
    let warmHits = 0;

    for (const e of entries) {
      houseCounts.set(
        e.fragrance.brandName,
        (houseCounts.get(e.fragrance.brandName) || 0) + 1
      );
      atmosphereKeys.add(getFragranceAtmosphere(e.fragrance).key);
      for (const acc of e.fragrance.mainAccords.slice(0, 3)) {
        const key = acc.toLowerCase();
        counts.set(key, (counts.get(key) || 0) + 1);
        if (FRESH_ACCORDS.has(key)) freshHits += 1;
        if (WARM_ACCORDS.has(key)) warmHits += 1;
      }
    }

    const analytics = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([accord, count]) => ({
        accord: accord.charAt(0).toUpperCase() + accord.slice(1),
        count,
      }));

    const totalProfile = freshHits + warmHits;
    const warmPct = totalProfile > 0 ? Math.round((warmHits / totalProfile) * 100) : 50;
    const freshPct = totalProfile > 0 ? 100 - warmPct : 50;

    let insight = 'Add a few bottles to inspect seasonal accord coverage across your shelf.';
    if (entries.length > 0) {
      if (warmPct >= 70) {
        insight = `Leans ${warmPct}% warm and resinous. A dry citrus, green, or mineral composition would balance humid-weather wear.`;
      } else if (freshPct >= 70) {
        insight = `Leans ${freshPct}% fresh and luminous. Consider an amber, dry spice, or resinous extrait for cold evenings.`;
      } else {
        insight = `Balanced wardrobe profile (${freshPct}% fresh/luminous · ${warmPct}% warm/woody) across seasonal conditions.`;
      }
    }

    const sortedHouses = Array.from(houseCounts.entries()).sort((a, b) => b[1] - a[1]);
    const topHouseResult = sortedHouses[0] ? `${sortedHouses[0][0]} (${sortedHouses[0][1]})` : '—';

    const mostWornEntry = [...entries]
      .filter((e) => (e.wearCount || 0) > 0)
      .sort((a, b) => (b.wearCount || 0) - (a.wearCount || 0))[0];

    const ratedEntries = entries.filter((e) => typeof e.personalRating === 'number');
    const avgRatingResult =
      ratedEntries.length > 0
        ? (
            ratedEntries.reduce((s, e) => s + (e.personalRating || 0), 0) / ratedEntries.length
          ).toFixed(1)
        : '—';

    const missing = CORE_FAMILY_TARGETS.filter(
      (fam) =>
        !atmosphereKeys.has(fam.id) &&
        !Array.from(counts.keys()).some((acc) => acc.includes(fam.id))
    ).map((f) => f.label);

    const journalEvents: Array<{ fragrance: Fragrance; timestamp: string }> = [];
    for (const e of entries) {
      for (const ts of e.wearLog || []) {
        journalEvents.push({ fragrance: e.fragrance, timestamp: ts });
      }
    }
    journalEvents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return {
      accordAnalytics: analytics,
      balanceInsight: insight,
      topHouse: topHouseResult,
      mostWorn: mostWornEntry
        ? `${mostWornEntry.fragrance.name} (${mostWornEntry.wearCount})`
        : 'None logged yet',
      avgRating: avgRatingResult,
      missingFamilies: missing,
      recentWearJournal: journalEvents,
    };
  }, [entries]);

  const shelves = useMemo(() => {
    const map = new Map<string, ShelfEntry[]>();
    for (const entry of filteredAndSortedEntries) {
      const shelfLabel = entry.shelfName?.trim() || 'Signature Tier';
      if (!map.has(shelfLabel)) map.set(shelfLabel, []);
      map.get(shelfLabel)!.push(entry);
    }
    return Array.from(map.entries());
  }, [filteredAndSortedEntries]);

  const moveRelative = (id: string, delta: -1 | 1) => {
    const idx = entries.findIndex((e) => e.fragrance.id === id);
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= entries.length) return;
    onReorderShelf(id, entries[targetIdx].fragrance.id);
  };

  return (
    <section
      aria-labelledby="shelf-heading"
      className="min-h-[calc(100vh-68px)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
        {/* Editorial Shelf Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[var(--border-hairline)] pb-7 lg:flex-row lg:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Curated Wardrobe
            </p>
            <h1
              id="shelf-heading"
              className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl"
            >
              My Shelf
            </h1>
            <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
              Organize full bottles, track decants and sampling wishlists, keep wear notes, and inspect your accord balance.
            </p>
          </div>

          <dl className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-[var(--text-secondary)]">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Bottles</dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                {fullBottles}
              </dd>
            </div>
            <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Decants &amp; Vials</dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                {decantsCount}
              </dd>
            </div>
            <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Wishlist</dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                {wishlistEntries.length}
              </dd>
            </div>
            <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Wears</dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--accent-primary)]">
                {totalWears}
              </dd>
            </div>
            {avgRating !== '—' && (
              <>
                <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Avg Rating</dt>
                  <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                    {avgRating} ★
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>

        {/* Collector Account Sync Strip */}
        <div className="lg-panel mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
          {authUser ? (
            <>
              <div className="flex items-center gap-2 text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--chart-sage)]" aria-hidden="true" />
                <span>
                  <span className="font-semibold">
                    {authProfile?.displayName || authUser.email.split('@')[0]}
                  </span>
                  {authProfile?.username ? (
                    <span className="ml-1.5 font-mono-tabular text-[var(--text-secondary)]">
                      @{authProfile.username}
                    </span>
                  ) : null}
                  <span className="mx-2 text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--text-secondary)]">
                    {syncingCollection
                      ? 'Syncing wardrobe with database…'
                      : 'Saved to your account across sign-outs'}
                  </span>
                </span>
              </div>
              {onOpenAccount && (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="lg-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 font-semibold text-[var(--accent-primary)]"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Collector Profile</span>
                </button>
              )}
            </>
          ) : (
            <>
              <p className="text-[var(--text-secondary)]">
                Browsing as guest. Sign in or create an account to persist your bottles, decants, batch codes, and wishlist across sign-outs.
              </p>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="lg-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 font-semibold text-[var(--accent-primary)]"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign In / Sync Shelf</span>
                </button>
              )}
            </>
          )}
        </div>

        {/* Liquid Glass Section Tabs */}
        <div className="mt-5 border-b border-[var(--border-hairline)] pb-4">
          <div
            role="tablist"
            aria-label="Shelf sections"
            className="lg-pill-track inline-flex max-w-full items-center gap-1 overflow-x-auto p-1 no-scrollbar"
          >
            {(
              [
                { id: 'owned', label: `Owned (${entries.length})` },
                { id: 'decants', label: `Decants (${decantsCount})` },
                { id: 'wishlist', label: `Wishlist (${wishlistEntries.length})` },
                { id: 'journal', label: `Wear Journal (${totalWears})` },
                { id: 'analytics', label: 'Wardrobe Analytics' },
              ] as Array<{ id: ShelfSectionTab; label: string }>
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`lg-pill whitespace-nowrap shrink-0 px-3.5 py-1.5 text-xs font-semibold tracking-[0.04em] ${
                    selected
                      ? 'lg-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab: Wishlist */}
        {activeTab === 'wishlist' ? (
          <div className="pt-8">
            <WishlistView
              embedded
              entries={wishlistEntries}
              onSelectFragrance={onSelectFragrance}
              onUpdateNote={onUpdateWishlistNote || (() => {})}
              onMoveToShelf={onMoveWishlistToShelf || (() => {})}
              onRemove={onToggleWishlist || (() => {})}
              onToggleCompare={onToggleCompare}
              isCompared={isCompared}
              onBrowseCatalog={onBrowseCatalog}
            />
          </div>
        ) : activeTab === 'journal' ? (
          <div className="pt-8">
            {entries.length === 0 ? (
              <div className="lg-panel rounded-2xl py-14 px-6 text-center">
                <Clock className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Add bottles to begin logging wears
                </h2>
                <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
                  Collect fragrances from the Archive to record daily wears and seasonal rotation notes.
                </p>
                <button
                  type="button"
                  onClick={onBrowseCatalog}
                  className="lg-btn-primary mt-6 inline-flex min-h-[42px] items-center gap-2 px-6 text-xs font-semibold uppercase tracking-[0.14em]"
                >
                  <span>Browse Archive</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    Quick Log
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Tap any bottle to record today&apos;s wear.
                  </p>
                  <div className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                    {entries.map((entry) => (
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
                          className="lg-btn inline-flex h-8 shrink-0 items-center gap-1 px-3.5 text-xs font-medium"
                        >
                          <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                          <span>Log Wear</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    Wear Timeline
                  </h2>
                  {recentWearJournal.length === 0 ? (
                    <p className="mt-4 text-sm text-[var(--text-secondary)]">
                      No wears logged yet. Use Quick Log on the left or Log Wear on any shelf bottle.
                    </p>
                  ) : (
                    <ul className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                      {recentWearJournal.slice(0, 30).map((ev, idx) => (
                        <li
                          key={`${ev.fragrance.id}-${ev.timestamp}-${idx}`}
                          className="flex items-center justify-between gap-4 py-3 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectFragrance(ev.fragrance)}
                            className="min-w-0 text-left hover:text-[var(--accent-primary)]"
                          >
                            <span className="font-semibold text-[var(--text-primary)]">
                              {ev.fragrance.name}
                            </span>{' '}
                            <span className="text-[var(--text-secondary)]">— {ev.fragrance.brandName}</span>
                          </button>
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {new Date(ev.timestamp).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : activeTab === 'analytics' ? (
          <div className="pt-8">
            {entries.length === 0 ? (
              <div className="lg-panel rounded-2xl py-14 px-6 text-center">
                <BarChart3 className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
                  No bottles indexed on your shelf yet
                </h2>
                <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
                  Collect fragrances to view accord distribution, wardrobe coverage, and top houses.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                <div className="lg-panel rounded-2xl p-6 lg:col-span-7">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                        Collection Balance
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
                        Wardrobe Accord Distribution
                      </h2>
                    </div>
                    <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {entries.length} {entries.length === 1 ? 'bottle' : 'bottles'}
                    </span>
                  </div>

                  {accordAnalytics.length > 0 && (
                    <div className="mt-5 h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={accordAnalytics}
                          layout="vertical"
                          margin={{ top: 4, right: 20, left: 0, bottom: 4 }}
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
                            width={108}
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
                            {accordAnalytics.map((_, idx) => (
                              <Cell
                                key={idx}
                                fill={BOTANICAL_BAR_COLORS[idx % BOTANICAL_BAR_COLORS.length]}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="space-y-6 lg:col-span-5">
                  <div className="border-t border-[var(--border-hairline)] pt-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                      Seasonal Assessment
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">{balanceInsight}</p>
                    {missingFamilies.length > 0 && (
                      <p className="mt-3 text-xs text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-primary)]">Unrepresented families:</span>{' '}
                        {missingFamilies.join(' · ')}
                      </p>
                    )}
                  </div>

                  <dl className="grid grid-cols-2 gap-4 border-y border-[var(--border-hairline)] py-5 text-xs">
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        Top House
                      </dt>
                      <dd className="mt-1 truncate font-medium text-[var(--text-primary)]">{topHouse}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        Most Worn
                      </dt>
                      <dd className="mt-1 truncate font-medium text-[var(--accent-primary)]">{mostWorn}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        Shelf Tiers
                      </dt>
                      <dd className="mt-1 font-mono-tabular font-medium text-[var(--text-primary)]">
                        {availableTiers.length}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        Wishlist Saved
                      </dt>
                      <dd className="mt-1 font-mono-tabular font-medium text-[var(--text-primary)]">
                        {wishlistEntries.length}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Tabs: Owned & Decants */
          <div className="pt-8">
            {entries.length === 0 ? (
              <div className="lg-panel rounded-2xl py-16 px-6 text-center">
                <img
                  src={
                    themeMode === 'dark'
                      ? '/assets/aistudio/fragrancelab-symbol-white_28626509.png'
                      : '/assets/aistudio/fragrancelab-symbol-dark_f7682df2.png'
                  }
                  alt=""
                  aria-hidden="true"
                  className="mx-auto h-11 w-11 object-contain opacity-80"
                />
                <h2 className="mt-5 font-display text-3xl font-semibold text-[var(--text-primary)]">
                  Your shelf is awaiting its first bottle
                </h2>
                <p className="mx-auto mt-2.5 max-w-[48ch] text-sm leading-relaxed text-[var(--text-secondary)]">
                  Collect fragrances from the Archive or Scent Finder to group them onto custom shelves, record batch or wear notes, and track wears.
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={onBrowseCatalog}
                    className="lg-btn-primary inline-flex min-h-[42px] items-center gap-2 px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em]"
                  >
                    <span>Browse Archive</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {wishlistEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('wishlist')}
                      className="lg-btn inline-flex min-h-[42px] items-center gap-2 px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em]"
                    >
                      <Bookmark className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                      <span>View Wishlist ({wishlistEntries.length})</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Liquid Glass Shelf Toolbar */}
                <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-4 lg:flex-row lg:items-center">
                  <div className="lg-pill-track inline-flex flex-wrap items-center gap-1 p-1">
                    <button
                      type="button"
                      onClick={() => setDisplayMode('gallery')}
                      className={`lg-pill inline-flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-medium whitespace-nowrap ${
                        displayMode === 'gallery'
                          ? 'lg-pill-active text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Gallery Shelf</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisplayMode('ledger')}
                      className={`lg-pill inline-flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-medium whitespace-nowrap ${
                        displayMode === 'ledger'
                          ? 'lg-pill-active text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ledger &amp; Notes</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    {availableTiers.length > 1 && (
                      <select
                        aria-label="Filter by shelf tier"
                        value={tierFilter}
                        onChange={(e) => setTierFilter(e.target.value)}
                        className="lg-input h-9 px-3 text-xs"
                      >
                        <option value="all">All Shelves ({availableTiers.length})</option>
                        {availableTiers.map((tier) => (
                          <option key={tier} value={tier}>
                            {tier}
                          </option>
                        ))}
                      </select>
                    )}

                    <select
                      id="cabinet-sort"
                      aria-label="Sort shelf"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as ShelfSort)}
                      className="lg-input h-9 px-3 text-xs"
                    >
                      <option value="custom">Sort: Custom Order</option>
                      <option value="brand">Sort: House (A–Z)</option>
                      <option value="family">Sort: Primary Accord</option>
                      <option value="rating">Sort: Personal Rating</option>
                      <option value="season">Sort: Season / Note</option>
                    </select>
                  </div>
                </div>

                {filteredAndSortedEntries.length === 0 ? (
                  <div className="lg-panel rounded-2xl py-12 px-6 text-center">
                    <p className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                      {activeTab === 'decants'
                        ? 'No decants or sample vials recorded yet'
                        : 'No bottles match the selected shelf tier'}
                    </p>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">
                      {activeTab === 'decants'
                        ? 'Switch any bottle format to Decant or Sample in Ledger & Notes.'
                        : 'Reset the shelf filter to view all collected bottles.'}
                    </p>
                    {tierFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setTierFilter('all')}
                        className="lg-btn mt-4 inline-flex min-h-[36px] items-center px-4 text-xs font-medium"
                      >
                        Reset Tier Filter
                      </button>
                    )}
                  </div>
                ) : displayMode === 'gallery' ? (
                  <div className="space-y-12">
                    {shelves.map(([shelfTitle, shelfItems]) => {
                      const isRenaming = editingShelf === shelfTitle;
                      return (
                        <div key={shelfTitle}>
                          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
                            {isRenaming ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  onRenameShelfTier(shelfTitle, shelfDraft);
                                  setEditingShelf(null);
                                }}
                                className="flex items-center gap-2"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={shelfDraft}
                                  onChange={(e) => setShelfDraft(e.target.value)}
                                  aria-label="Custom shelf name"
                                  className="lg-input h-9 px-3 text-sm"
                                />
                                <button
                                  type="submit"
                                  aria-label="Save shelf name"
                                  className="lg-btn-primary inline-flex h-9 w-9 items-center justify-center"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Cancel rename"
                                  onClick={() => setEditingShelf(null)}
                                  className="lg-btn inline-flex h-9 w-9 items-center justify-center text-[var(--text-secondary)]"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </form>
                            ) : (
                              <div className="flex items-center gap-2.5">
                                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                                  {shelfTitle}
                                </h2>
                                <button
                                  type="button"
                                  aria-label={`Rename ${shelfTitle}`}
                                  onClick={() => {
                                    setEditingShelf(shelfTitle);
                                    setShelfDraft(shelfTitle);
                                  }}
                                  className="lg-btn inline-flex h-7 w-7 items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}

                            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                              {shelfItems.length}{' '}
                              {shelfItems.length === 1 ? 'bottle' : 'bottles'}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-8">
                            {shelfItems.map((entry) => (
                              <article
                                key={entry.fragrance.id}
                                draggable={sortBy === 'custom'}
                                onDragStart={() => setDraggedId(entry.fragrance.id)}
                                onDragOver={(e) => {
                                  if (sortBy === 'custom') e.preventDefault();
                                }}
                                onDrop={() => {
                                  if (sortBy === 'custom' && draggedId) {
                                    onReorderShelf(draggedId, entry.fragrance.id);
                                    setDraggedId(null);
                                  }
                                }}
                                className="group flex flex-col"
                              >
                                <button
                                  type="button"
                                  onClick={() => onSelectFragrance(entry.fragrance)}
                                  aria-label={`Inspect ${entry.fragrance.name} by ${entry.fragrance.brandName}`}
                                  className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                                >
                                  <FragranceImageFrame
                                    name={entry.fragrance.name}
                                    brandName={entry.fragrance.brandName}
                                    image={entry.fragrance.image}
                                    size="card"
                                    interactiveTilt
                                  />
                                  <p className="mt-3 truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                                    {entry.fragrance.brandName}
                                  </p>
                                  <p className="mt-0.5 truncate font-display text-lg font-semibold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
                                    {entry.fragrance.name}
                                  </p>
                                </button>

                                <p className="mt-1 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                                  {entry.format}
                                  {entry.batchCode ? ` · #${entry.batchCode}` : ''}
                                  {entry.personalRating ? ` · ${entry.personalRating}/5 ★` : ''}
                                  {entry.wearCount ? ` · ${entry.wearCount} wears` : ''}
                                </p>
                                {(entry.wearNotes || entry.occasion) && (
                                  <p className="mt-1 truncate text-xs italic text-[var(--text-secondary)]">
                                    {entry.wearNotes || entry.occasion}
                                  </p>
                                )}

                                <div className="mt-2.5 flex items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2.5">
                                  {sortBy === 'custom' && tierFilter === 'all' && activeTab === 'owned' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => moveRelative(entry.fragrance.id, -1)}
                                        aria-label={`Move ${entry.fragrance.name} left`}
                                        className="lg-btn inline-flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                      >
                                        <ArrowLeft className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => moveRelative(entry.fragrance.id, 1)}
                                        aria-label={`Move ${entry.fragrance.name} right`}
                                        className="lg-btn inline-flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                      >
                                        <ArrowRight className="h-3 w-3" />
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onLogWear(entry.fragrance.id)}
                                    className="lg-btn inline-flex h-7 items-center gap-1 px-3 text-[11px] font-medium"
                                  >
                                    <Plus className="h-3 w-3 text-[var(--accent-primary)]" />
                                    <span>Log Wear</span>
                                  </button>
                                </div>
                              </article>
                            ))}
                          </div>

                          {sortBy === 'custom' && tierFilter === 'all' && activeTab === 'owned' && (
                            <p className="mt-5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                              <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                Drag bottles or use arrow buttons to arrange shelf order; open Ledger &amp; Notes to edit formats, ratings, or wear notes.
                              </span>
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Ledger & Notes Edit Grid */
                  <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
                    {filteredAndSortedEntries.map((entry) => (
                      <article
                        key={entry.fragrance.id}
                        className="flex flex-col gap-5 border-t border-[var(--border-hairline)] pt-5 sm:flex-row"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectFragrance(entry.fragrance)}
                          className="w-28 shrink-0 self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        >
                          <FragranceImageFrame
                            name={entry.fragrance.name}
                            brandName={entry.fragrance.brandName}
                            image={entry.fragrance.image}
                            size="card"
                          />
                        </button>

                        <div className="flex flex-1 flex-col justify-between">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                              {entry.fragrance.brandName}
                            </p>
                            <button
                              type="button"
                              onClick={() => onSelectFragrance(entry.fragrance)}
                              className="mt-0.5 text-left font-display text-2xl font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                            >
                              {entry.fragrance.name}
                            </button>

                            <div className="mt-3 grid grid-cols-2 gap-2.5">
                              <label className="text-[11px] text-[var(--text-secondary)]">
                                Format
                                <select
                                  value={entry.format}
                                  onChange={(e) =>
                                    onUpdateEntry(entry.fragrance.id, {
                                      format: e.target.value as ShelfEntry['format'],
                                    })
                                  }
                                  className="lg-input mt-1 h-9 w-full px-2.5 text-xs"
                                >
                                  <option value="Full Bottle">Full Bottle</option>
                                  <option value="Decant">Decant</option>
                                  <option value="Sample">Sample</option>
                                </select>
                              </label>

                              <label className="text-[11px] text-[var(--text-secondary)]">
                                Personal Rating
                                <select
                                  value={entry.personalRating ?? ''}
                                  onChange={(e) =>
                                    onUpdateEntry(entry.fragrance.id, {
                                      personalRating: e.target.value
                                        ? Number(e.target.value)
                                        : null,
                                    })
                                  }
                                  className="lg-input mt-1 h-9 w-full px-2.5 font-mono-tabular text-xs"
                                >
                                  <option value="">Unrated</option>
                                  <option value="5">5 / 5 — Signature</option>
                                  <option value="4">4 / 5 — Love</option>
                                  <option value="3">3 / 5 — Enjoy</option>
                                  <option value="2">2 / 5 — Seldom</option>
                                  <option value="1">1 / 5 — Archive</option>
                                </select>
                              </label>
                            </div>

                            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <label className="text-[11px] text-[var(--text-secondary)]">
                                Shelf Tier
                                <input
                                  type="text"
                                  value={entry.shelfName ?? 'Signature Tier'}
                                  onChange={(e) =>
                                    onUpdateEntry(entry.fragrance.id, {
                                      shelfName: e.target.value,
                                    })
                                  }
                                  placeholder="Shelf tier..."
                                  className="lg-input mt-1 h-9 w-full px-3 text-xs"
                                />
                              </label>

                              <label className="text-[11px] text-[var(--text-secondary)]">
                                Batch Code
                                <input
                                  type="text"
                                  value={entry.batchCode ?? ''}
                                  onChange={(e) =>
                                    onUpdateEntry(entry.fragrance.id, {
                                      batchCode: e.target.value,
                                    })
                                  }
                                  placeholder="e.g. A34 · 2024"
                                  className="lg-input mt-1 h-9 w-full px-3 font-mono-tabular text-xs"
                                />
                              </label>
                            </div>

                            <label className="mt-2.5 block text-[11px] text-[var(--text-secondary)]">
                              Wear Notes
                              <input
                                type="text"
                                value={entry.wearNotes ?? entry.occasion ?? ''}
                                onChange={(e) =>
                                  onUpdateEntry(entry.fragrance.id, {
                                    wearNotes: e.target.value,
                                    occasion: e.target.value,
                                  })
                                }
                                placeholder="Autumn evenings, 3 sprays, drydown notes..."
                                className="lg-input mt-1 h-9 w-full px-3 text-xs"
                              />
                            </label>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
                            <button
                              type="button"
                              onClick={() => onLogWear(entry.fragrance.id)}
                              className="lg-btn inline-flex min-h-[34px] items-center gap-1 px-3.5 text-xs font-medium"
                            >
                              <Star className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                              <span>Wear ({entry.wearCount || 0})</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleCompare(entry.fragrance)}
                              className={`inline-flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-medium ${
                                isCompared(entry.fragrance.id)
                                  ? 'lg-btn-primary'
                                  : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isCompared(entry.fragrance.id) ? 'Compared' : 'Compare'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onRemove(entry.fragrance)}
                              aria-label={`Remove ${entry.fragrance.name} from shelf`}
                              className="ml-auto inline-flex min-h-[34px] items-center gap-1 px-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
