import { Command } from 'cmdk';
import {
  Bookmark,
  Building2,
  Compass,
  Flame,
  Home,
  Info,
  Search,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ComponentType } from 'react';
import { fetchCatalogPage } from '../lib/api';
import { FL_EASE, type ThemeMode } from '../lib/environments';
import type { AppView, CatalogCategory, Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import {
  CompareBottlesIcon,
  FragAskDropIcon,
  NotePyramidIcon,
  ShelfBottleIcon,
} from './icons/FragranceIcons';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (view: AppView) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onSearchCatalog: (query: string) => void;
  onSelectCategory?: (category: CatalogCategory) => void;
  catalogBrands?: { name: string; count: number }[];
  onSelectBrand: (brandName: string) => void;
  themeMode?: ThemeMode;
}

const DESTINATIONS: { id: AppView; label: string; subtitle: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Overview', subtitle: 'Trending, drops & lineage', icon: Home },
  { id: 'catalog', label: 'Archive', subtitle: 'Full catalog & filters', icon: Compass },
  { id: 'perfumers', label: 'Perfumers', subtitle: 'Portraits & complete perfumer portfolios', icon: Users },
  { id: 'houses', label: 'Houses', subtitle: 'Fragrance house logos & full catalogs', icon: Building2 },
  { id: 'finder', label: 'Finder', subtitle: 'Note & accord matching', icon: NotePyramidIcon },
  { id: 'ask', label: 'FragAsk', subtitle: 'Fragrance discovery, layering & shelf Q&A', icon: FragAskDropIcon },
  { id: 'shelf', label: 'Shelf', subtitle: 'Owned bottles, decants & wears', icon: ShelfBottleIcon },
  { id: 'wishlist', label: 'Next Buy', subtitle: 'Queued fragrances to buy', icon: Bookmark },
  { id: 'compare', label: 'Compare', subtitle: 'Side-by-side matrix', icon: CompareBottlesIcon },
  { id: 'about', label: 'About & Contact', subtitle: 'Founder, live archive stats & website mail', icon: Info },
];

const QUICK_CATEGORIES: { id: CatalogCategory; label: string }[] = [
  { id: 'trending', label: 'Trending' },
  { id: 'popular', label: 'Popular' },
  { id: 'og', label: 'OGs' },
  { id: 'dupe', label: 'Dupes' },
  { id: 'niche', label: 'Niche' },
  { id: 'designer', label: 'Designer' },
];

export function CommandPalette({
  open,
  onOpenChange,
  onNavigate,
  onSelectFragrance,
  onSearchCatalog,
  onSelectCategory,
  catalogBrands = [],
  onSelectBrand,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Fragrance[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetchCatalogPage(
        {
          q,
          brand: '',
          perfumer: '',
          country: '',
          gender: 'all',
          category: 'all',
          accord: '',
          note: '',
          notes: [],
          yearMin: '',
          yearMax: '',
          minRating: '',
          minVotes: '',
          hasImage: false,
          sort: 'rating_count_desc',
          page: 1,
          pageSize: 6,
        },
        controller.signal
      )
        .then((res) => {
          if (!controller.signal.aborted) setResults(res.items);
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const qLower = query.trim().toLowerCase();
  const filteredDestinations = qLower
    ? DESTINATIONS.filter(
        (d) =>
          d.label.toLowerCase().includes(qLower) || d.subtitle.toLowerCase().includes(qLower)
      )
    : DESTINATIONS;

  const matchedBrands = qLower
    ? catalogBrands
        .filter((b) => b.name.toLowerCase().includes(qLower))
        .slice(0, 4)
    : [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 px-3 pt-3 sm:px-4 sm:pt-[11vh]"
          onClick={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: FL_EASE }}
            className="lg-panel w-full max-w-2xl overflow-hidden text-black"
            onClick={(e) => e.stopPropagation()}
          >
            <Command label="Global fragrance search palette" shouldFilter={false}>
              <div className="flex items-center gap-2.5 border-b-4 border-black bg-[#CCFF00] px-3.5 py-3 sm:gap-3 sm:px-4 sm:py-3.5">
                <Search className="h-4 w-4 shrink-0 text-black" aria-hidden="true" />
                <Command.Input
                  autoFocus
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search fragrances, houses, notes, or jump..."
                  className="w-full bg-transparent font-mono-tabular text-xs font-bold uppercase text-black placeholder:text-[#334155] focus:outline-none sm:text-sm"
                />
                <kbd className="hidden rounded-[4px] border-2 border-black bg-white px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold text-black sm:inline-block">
                  ESC
                </kbd>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close search palette"
                  className="lg-btn inline-flex h-9 w-9 shrink-0 items-center justify-center sm:hidden"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <Command.List className="max-h-[68dvh] overflow-y-auto overscroll-contain p-3 text-sm sm:max-h-[58vh]">
                {loading && (
                  <div className="px-3 py-2 font-mono-tabular text-xs font-bold uppercase text-[#475569]">
                    Searching…
                  </div>
                )}

                {results.length > 0 && (
                  <Command.Group
                    heading="Matches"
                    className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono-tabular [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#475569]"
                  >
                    {results.map((item) => (
                      <Command.Item
                        key={item.id}
                        value={`frag-${item.id}`}
                        onSelect={() => {
                          onSelectFragrance(item);
                          onOpenChange(false);
                        }}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-[4px] border-2 border-transparent px-3 py-2 text-left transition-colors aria-selected:border-black aria-selected:bg-[#CCFF00] hover:border-black hover:bg-[#CCFF00]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="w-9 shrink-0">
                            <FragranceImageFrame
                              name={item.name}
                              brandName={item.brandName}
                              image={item.image}
                              size="thumb"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-display text-lg uppercase text-black">
                              {item.name}
                            </p>
                            <p className="truncate font-mono-tabular text-[11px] font-bold text-[#475569]">
                              {item.brandName}
                              {item.releaseYear ? ` · ${item.releaseYear}` : ''}
                              {item.classification?.inspiredBy
                                ? ` · Dupe of ${item.classification.inspiredBy.name}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        {item.ratingValue !== null && (
                          <span className="shrink-0 font-mono-tabular text-xs font-bold text-black">
                            {item.ratingValue.toFixed(2)} ★
                          </span>
                        )}
                      </Command.Item>
                    ))}
                    {query.trim() && (
                      <Command.Item
                        value={`search-all-${query}`}
                        onSelect={() => {
                          onSearchCatalog(query.trim());
                          onOpenChange(false);
                        }}
                        className="mt-1 flex cursor-pointer items-center gap-2 rounded-[4px] border-2 border-black bg-[#CCFF00] px-3 py-2 font-mono-tabular text-xs font-bold uppercase text-black"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Search Archive for “{query.trim()}”</span>
                      </Command.Item>
                    )}
                  </Command.Group>
                )}

                {matchedBrands.length > 0 && (
                  <Command.Group
                    heading="Houses"
                    className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono-tabular [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#475569]"
                  >
                    {matchedBrands.map((b) => (
                      <Command.Item
                        key={b.name}
                        value={`brand-${b.name}`}
                        onSelect={() => {
                          onSelectBrand(b.name);
                          onOpenChange(false);
                        }}
                        className="flex cursor-pointer items-center justify-between rounded-[4px] px-3 py-2 text-xs font-bold text-black aria-selected:bg-[#CCFF00] hover:bg-[#CCFF00]"
                      >
                        <span>{b.name}</span>
                        <span className="font-mono-tabular text-[#475569]">
                          {b.count.toLocaleString()}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {!qLower && onSelectCategory && (
                  <Command.Group
                    heading="Categories"
                    className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono-tabular [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#475569]"
                  >
                    <div className="flex flex-wrap gap-1.5 px-2.5 py-1">
                      {QUICK_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat.id);
                            onOpenChange(false);
                          }}
                          className="lg-pill lg-pill-idle inline-flex items-center gap-1 px-3 py-1 text-xs"
                        >
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          <span>{cat.label}</span>
                        </button>
                      ))}
                    </div>
                  </Command.Group>
                )}

                {filteredDestinations.length > 0 && (
                  <Command.Group
                    heading="Navigate"
                    className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono-tabular [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#475569]"
                  >
                    {filteredDestinations.map((dest) => {
                      const Icon = dest.icon;
                      return (
                        <Command.Item
                          key={dest.id}
                          value={`nav-${dest.id}`}
                          onSelect={() => {
                            onNavigate(dest.id);
                            onOpenChange(false);
                          }}
                          className="flex cursor-pointer items-center gap-3 rounded-[4px] border-2 border-transparent px-3 py-2.5 aria-selected:border-black aria-selected:bg-[#CCFF00] hover:border-black hover:bg-[#CCFF00]"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-black" aria-hidden="true" />
                          <div className="min-w-0">
                            <p
                              className={`font-mono-tabular text-xs font-bold text-black ${
                                dest.id === 'ask' ? '' : 'uppercase'
                              }`}
                            >
                              {dest.label}
                            </p>
                            <p className="truncate text-xs text-[#475569]">{dest.subtitle}</p>
                          </div>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                )}

                {!loading &&
                  results.length === 0 &&
                  matchedBrands.length === 0 &&
                  filteredDestinations.length === 0 && (
                    <div className="px-4 py-8 text-center text-xs font-bold text-[#475569]">
                      No matches found.
                    </div>
                  )}
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
