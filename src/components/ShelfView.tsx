import {
  ArrowRight,
  Bookmark,
  Download,
  LayoutGrid,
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
import { ShelfBottleIcon } from './icons/FragranceIcons';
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
  onUpdateWishlistEntry?: (
    id: string,
    patch: Partial<Pick<WishlistEntry, 'note' | 'priority' | 'targetFormat'>>
  ) => void;
  onMoveWishlistToShelf?: (fragrance: Fragrance) => void;
  onToggleWishlist?: (fragrance: Fragrance) => void;
  onConsultNextBuy?: () => void;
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
  onUpdateWishlistEntry,
  onMoveWishlistToShelf,
  onToggleWishlist,
  onConsultNextBuy,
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
      className="min-h-[calc(100dvh-56px)] bg-[var(--bg-canvas)] text-[var(--text-primary)] sm:min-h-[calc(100dvh-72px)]"
    >
      <div className="mx-auto max-w-[1320px] px-3.5 py-4 sm:px-6 sm:py-9 lg:px-8">
        <div className="flex flex-col justify-between gap-3 border-b border-[#2E2E2E] pb-3.5 sm:gap-5 sm:pb-6 lg:flex-row lg:items-end lg:pb-7">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
              Wardrobe
            </p>
            <h1
              id="shelf-heading"
              className="mt-0.5 font-display text-3xl font-normal text-white sm:mt-1 sm:text-5xl"
            >
              My Shelf
            </h1>
            <p className="mt-1 hidden max-w-[44ch] text-sm font-normal text-[#D4D4D8] sm:block">
              Track bottles, decants, wear counts &amp; accord balance.
            </p>
          </div>

          <dl className="grid grid-cols-4 gap-2 text-xs text-[var(--text-secondary)] sm:flex sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-3">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] sm:text-[11px]">
                Bottles
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                {fullBottles}
              </dd>
            </div>
            <div className="hidden h-7 w-px bg-[var(--border-hairline)] sm:block" aria-hidden="true" />
            <div>
              <dt className="truncate text-[10px] uppercase tracking-wider text-[var(--text-muted)] sm:text-[11px]">
                Decants
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                {decantsCount}
              </dd>
            </div>
            <div className="hidden h-7 w-px bg-[var(--border-hairline)] sm:block" aria-hidden="true" />
            <div>
              <dt className="truncate text-[10px] uppercase tracking-wider text-[var(--text-muted)] sm:text-[11px]">
                Next Buy
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                {wishlistEntries.length}
              </dd>
            </div>
            <div className="hidden h-7 w-px bg-[var(--border-hairline)] sm:block" aria-hidden="true" />
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] sm:text-[11px]">
                Wears
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--accent-primary)] sm:text-lg">
                {totalWears}
              </dd>
            </div>
            {diagnostics.avgRating !== '—' && (
              <>
                <div className="hidden h-7 w-px bg-[var(--border-hairline)] sm:block" aria-hidden="true" />
                <div className="hidden sm:block">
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

        <div className="lg-panel mt-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-[6px] px-3 py-2 text-xs sm:mt-5 sm:flex-nowrap sm:gap-3 sm:rounded-[8px] sm:px-4 sm:py-2.5">
          {authUser ? (
            <>
              <div className="flex min-w-0 flex-1 items-center gap-1.5 text-black sm:gap-2">
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-[#3F6212] sm:h-4 sm:w-4"
                  aria-hidden="true"
                />
                <span className="min-w-0 truncate font-normal">
                  <span className="font-medium">
                    {authProfile?.displayName || authUser.email.split('@')[0]}
                  </span>
                  {authProfile?.username ? (
                    <span className="ml-1 font-mono-tabular text-[11px] font-normal text-[#475569]">
                      @{authProfile.username}
                    </span>
                  ) : null}
                  <span className="hidden text-[#475569] sm:inline">
                    {' · '}
                    {syncingCollection
                      ? 'Updating wardrobe…'
                      : 'Wardrobe synced to your account'}
                  </span>
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {(entries.length > 0 || wishlistEntries.length > 0) && (
                  <>
                    <button
                      type="button"
                      onClick={() => exportCollectionAsCsv(entries, wishlistEntries)}
                      className="lg-btn inline-flex h-7 items-center gap-1 px-2 text-[10px] font-medium text-black sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs"
                    >
                      <Download className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      <span>
                        <span className="hidden sm:inline">Export </span>CSV
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportCollectionAsJson(entries, wishlistEntries)}
                      className="lg-btn inline-flex h-7 items-center gap-1 px-2 text-[10px] font-medium text-black sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs"
                    >
                      <Download className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      <span>JSON</span>
                    </button>
                  </>
                )}
                {onOpenAccount && (
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="lg-btn inline-flex h-7 items-center gap-1 px-2 text-[10px] font-medium text-black sm:h-9 sm:gap-1.5 sm:px-3.5 sm:text-xs"
                  >
                    <User className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span>
                      <span className="hidden sm:inline">Collector </span>Profile
                    </span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="min-w-0 flex-1 truncate text-[11px] font-normal text-[#475569] sm:text-xs">
                <span className="sm:hidden">Guest mode — sync anytime.</span>
                <span className="hidden sm:inline">
                  Guest mode — sign in to sync bottles across devices.
                </span>
              </p>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {(entries.length > 0 || wishlistEntries.length > 0) && (
                  <button
                    type="button"
                    onClick={() => exportCollectionAsCsv(entries, wishlistEntries)}
                    className="lg-btn inline-flex h-7 items-center gap-1 px-2 text-[10px] font-medium text-black sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs"
                  >
                    <Download className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span>
                      <span className="hidden sm:inline">Export </span>CSV
                    </span>
                  </button>
                )}
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="lg-btn inline-flex h-7 items-center gap-1 px-2 text-[10px] font-medium text-black sm:h-9 sm:gap-1.5 sm:px-3.5 sm:text-xs"
                  >
                    <User className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span>
                      Sign In<span className="hidden sm:inline"> / Sync Shelf</span>
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="mt-3 border-b border-[#2E2E2E] pb-3 sm:mt-5 sm:pb-4">
          <div
            role="tablist"
            aria-label="Shelf sections"
            className="lg-pill-track flex w-full items-center gap-1 overflow-x-auto p-1 no-scrollbar sm:inline-flex sm:w-auto"
          >
            {(
              [
                { id: 'owned', label: `Owned (${entries.length})` },
                { id: 'decants', label: `Decants (${decantsCount})` },
                { id: 'wishlist', label: `Next Buy (${wishlistEntries.length})` },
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
                  className={`lg-pill whitespace-nowrap shrink-0 px-2.5 py-1 text-[10px] font-medium tracking-[0.04em] sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    selected
                      ? 'lg-pill-active text-black'
                      : 'text-[#475569] hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'wishlist' ? (
          <div className="pt-4 sm:pt-7">
            <WishlistView
              embedded
              entries={wishlistEntries}
              onSelectFragrance={onSelectFragrance}
              onUpdateNote={onUpdateWishlistNote || (() => {})}
              onUpdateEntry={onUpdateWishlistEntry}
              onMoveToShelf={onMoveWishlistToShelf || (() => {})}
              onRemove={onToggleWishlist || (() => {})}
              onToggleCompare={onToggleCompare}
              isCompared={isCompared}
              onBrowseCatalog={onBrowseCatalog}
              onConsultNextBuy={onConsultNextBuy}
            />
          </div>
        ) : activeTab === 'journal' ? (
          <div className="pt-4 sm:pt-7">
            <ShelfJournalTab
              entries={entries}
              recentWearJournal={diagnostics.recentWearJournal}
              onSelectFragrance={onSelectFragrance}
              onLogWear={onLogWear}
              onBrowseCatalog={onBrowseCatalog}
            />
          </div>
        ) : activeTab === 'analytics' ? (
          <div className="pt-4 sm:pt-7">
            <ShelfAnalyticsTab
              totalBottles={entries.length}
              tierCount={availableTiers.length}
              wishlistCount={wishlistEntries.length}
              diagnostics={diagnostics}
            />
          </div>
        ) : (
          <div className="pt-4 sm:pt-7">
            {entries.length === 0 ? (
              <div className="lg-panel rounded-[8px] py-16 px-6 text-center">
                <img
                  src={
                    themeMode === 'dark'
                      ? '/assets/aistudio/fragrancelab-symbol-white_28626509.png'
                      : '/assets/aistudio/fragrancelab-symbol-dark_f7682df2.png'
                  }
                  alt=""
                  width={149}
                  height={160}
                  aria-hidden="true"
                  className="mx-auto h-11 w-auto object-contain opacity-80"
                />
                <h2 className="mt-4 font-display text-3xl font-semibold text-[var(--text-primary)]">
                  Your shelf is empty
                </h2>
                <p className="mx-auto mt-2 max-w-[38ch] text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                  Add bottles from the Archive or Finder to start your wardrobe.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:mt-7 sm:gap-3">
                  <button
                    type="button"
                    onClick={onBrowseCatalog}
                    className="lg-btn-primary inline-flex min-h-[36px] items-center gap-1.5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] sm:min-h-[42px] sm:gap-2 sm:px-6 sm:py-2 sm:text-xs"
                  >
                    <span>Browse Archive</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {wishlistEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('wishlist')}
                      className="lg-btn inline-flex min-h-[36px] items-center gap-1.5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-black sm:min-h-[42px] sm:gap-2 sm:px-5 sm:py-2 sm:text-xs"
                    >
                      <Bookmark className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                      <span>View Next Buy ({wishlistEntries.length})</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-5 sm:space-y-8">
                <div className="flex flex-col justify-between gap-2.5 border-b border-[#2E2E2E] pb-3 sm:gap-4 sm:pb-4 lg:flex-row lg:items-center">
                  <div className="lg-pill-track flex w-full items-center gap-1 overflow-x-auto p-1 no-scrollbar sm:inline-flex sm:w-fit">
                    <button
                      type="button"
                      onClick={() => setDisplayMode('gallery')}
                      className={`lg-pill inline-flex min-h-[30px] flex-1 items-center justify-center gap-1.5 px-2.5 text-[10px] font-medium whitespace-nowrap sm:min-h-[34px] sm:flex-initial sm:px-3.5 sm:text-xs ${
                        displayMode === 'gallery'
                          ? 'lg-pill-active text-black'
                          : 'text-[#475569] hover:text-black'
                      }`}
                    >
                      <ShelfBottleIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Gallery Shelf</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisplayMode('ledger')}
                      className={`lg-pill inline-flex min-h-[30px] flex-1 items-center justify-center gap-1.5 px-2.5 text-[10px] font-medium whitespace-nowrap sm:min-h-[34px] sm:flex-initial sm:px-3.5 sm:text-xs ${
                        displayMode === 'ledger'
                          ? 'lg-pill-active text-black'
                          : 'text-[#475569] hover:text-black'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ledger &amp; Notes</span>
                    </button>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 text-xs sm:w-auto sm:gap-2.5">
                    {availableTiers.length > 1 && (
                      <select
                        aria-label="Filter by shelf tier"
                        value={tierFilter}
                        onChange={(e) => setTierFilter(e.target.value)}
                        className="lg-input h-8 flex-1 px-2.5 text-xs font-normal sm:h-9 sm:flex-initial sm:px-3"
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
                      className="lg-input h-8 flex-1 px-2.5 text-xs font-normal sm:h-9 sm:flex-initial sm:px-3"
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
