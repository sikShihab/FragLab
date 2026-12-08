import {
  ArrowRight,
  Bookmark,
  Download,
  LayoutGrid,
  Layers,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ThemeMode } from '../lib/environments';
import type {
  AuthUser,
  Fragrance,
  ShelfEntry,
  UserProfile,
  WishlistEntry,
} from '../types/fragrance';
import { exportCollectionAsCsv, exportCollectionAsJson } from '../utils/exportCollection';
import { WishlistView } from './WishlistView';
import { ShelfAnalyticsTab } from './shelf/ShelfAnalyticsTab';
import { ShelfGalleryGrid } from './shelf/ShelfGalleryGrid';
import { ShelfJournalTab } from './shelf/ShelfJournalTab';
import { ShelfLedgerGrid } from './shelf/ShelfLedgerGrid';
import { computeShelfDiagnostics } from './shelf/shelfAnalytics';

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

  const fullBottles = entries.filter((e) => e.format === 'Full Bottle').length;
  const decantsCount = entries.filter(
    (e) => e.format === 'Decant' || e.format === 'Sample'
  ).length;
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
        (a.fragrance.mainAccords[0] || 'zzz').localeCompare(
          b.fragrance.mainAccords[0] || 'zzz'
        )
      );
    } else if (sortBy === 'rating') {
      copy.sort((a, b) => (b.personalRating || 0) - (a.personalRating || 0));
    } else if (sortBy === 'season') {
      copy.sort((a, b) => (a.occasion || 'zzz').localeCompare(b.occasion || 'zzz'));
    }
    return copy;
  }, [entries, activeTab, tierFilter, sortBy]);

  const diagnostics = useMemo(() => computeShelfDiagnostics(entries), [entries]);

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
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Bottles
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                {fullBottles}
              </dd>
            </div>
            <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Decants &amp; Vials
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                {decantsCount}
              </dd>
            </div>
            <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Wishlist
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                {wishlistEntries.length}
              </dd>
            </div>
            <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Wears
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--accent-primary)]">
                {totalWears}
              </dd>
            </div>
            {diagnostics.avgRating !== '—' && (
              <>
                <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Avg Rating
                  </dt>
                  <dd className="mt-0.5 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                    {diagnostics.avgRating} ★
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>

        <div className="lg-panel mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] px-4 py-3 text-xs">
          {authUser ? (
            <>
              <div className="flex items-center gap-2 text-[var(--text-primary)]">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[var(--chart-sage)]"
                  aria-hidden="true"
                />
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
                      ? 'Updating wardrobe…'
                      : 'Wardrobe synced to your account'}
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(entries.length > 0 || wishlistEntries.length > 0) && (
                  <>
                    <button
                      type="button"
                      onClick={() => exportCollectionAsCsv(entries, wishlistEntries)}
                      className="lg-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportCollectionAsJson(entries, wishlistEntries)}
                      className="lg-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>JSON</span>
                    </button>
                  </>
                )}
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
              </div>
            </>
          ) : (
            <>
              <p className="text-[var(--text-secondary)]">
                Browsing as guest. Sign in or create an account to persist your bottles, decants, batch codes, and wishlist across sign-outs.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {(entries.length > 0 || wishlistEntries.length > 0) && (
                  <button
                    type="button"
                    onClick={() => exportCollectionAsCsv(entries, wishlistEntries)}
                    className="lg-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Export CSV</span>
                  </button>
                )}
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
              </div>
            </>
          )}
        </div>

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
            <ShelfJournalTab
              entries={entries}
              recentWearJournal={diagnostics.recentWearJournal}
              onSelectFragrance={onSelectFragrance}
              onLogWear={onLogWear}
              onBrowseCatalog={onBrowseCatalog}
            />
          </div>
        ) : activeTab === 'analytics' ? (
          <div className="pt-8">
            <ShelfAnalyticsTab
              totalBottles={entries.length}
              tierCount={availableTiers.length}
              wishlistCount={wishlistEntries.length}
              diagnostics={diagnostics}
            />
          </div>
        ) : (
          <div className="pt-8">
            {entries.length === 0 ? (
              <div className="lg-panel rounded-[8px] py-16 px-6 text-center">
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
                  Collect fragrances from the Archive or Finder to group them onto custom shelves, record batch or wear notes, and track wears.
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
                  <div className="lg-panel rounded-[8px] py-12 px-6 text-center">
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
                  <ShelfGalleryGrid
                    shelves={shelves}
                    allowCustomReorder={
                      sortBy === 'custom' && tierFilter === 'all' && activeTab === 'owned'
                    }
                    onSelectFragrance={onSelectFragrance}
                    onRenameShelfTier={onRenameShelfTier}
                    onReorderShelf={onReorderShelf}
                    onMoveRelative={moveRelative}
                    onLogWear={onLogWear}
                  />
                ) : (
                  <ShelfLedgerGrid
                    entries={filteredAndSortedEntries}
                    onSelectFragrance={onSelectFragrance}
                    onUpdateEntry={onUpdateEntry}
                    onLogWear={onLogWear}
                    onToggleCompare={onToggleCompare}
                    isCompared={isCompared}
                    onRemove={onRemove}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
