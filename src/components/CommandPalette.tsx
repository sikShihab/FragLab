import { Command } from 'cmdk';
import {
  Bookmark,
  Compass,
  Flame,
  Home,
  Layers,
  Scale,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { fetchCatalogPage } from '../lib/api';
import { FL_EASE, type ThemeMode } from '../lib/environments';
import type { AppView, CatalogCategory, Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';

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

const DESTINATIONS: { id: AppView; label: string; subtitle: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home Stage', subtitle: '3D showcase, trending & OG/dupe discovery', icon: Home },
  { id: 'catalog', label: 'Archive', subtitle: 'Full catalog, smart sorting & category filters', icon: Compass },
  { id: 'finder', label: 'Scent Finder', subtitle: '3-step guided olfactory consultation', icon: Wand2 },
  { id: 'ask', label: 'Perfumer Advisor', subtitle: 'Direct scent advice from your archive', icon: Sparkles },
  { id: 'shelf', label: 'My Shelf', subtitle: 'Owned bottles, decants, saved & journal', icon: Layers },
  { id: 'wishlist', label: 'Saved Queue', subtitle: 'Wishlist & boutique testing notes', icon: Bookmark },
  { id: 'compare', label: 'Compare 3D', subtitle: 'Side-by-side matrix & harmonic layering', icon: Scale },
];

const QUICK_CATEGORIES: { id: CatalogCategory; label: string }[] = [
  { id: 'trending', label: 'Trending' },
  { id: 'popular', label: 'Popular' },
  { id: 'og', label: 'OG Blueprints' },
  { id: 'dupe', label: 'Tracked Dupes' },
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
  themeMode = 'warm',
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

  const symbolSrc =
    themeMode === 'dark'
      ? '/assets/aistudio/fragrancelab-symbol-white_28626509.png'
      : '/assets/aistudio/fragrancelab-symbol-dark_f7682df2.png';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--backdrop-scrim)] px-4 pt-[11vh] backdrop-blur-[6px]"
          onClick={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.2, ease: FL_EASE }}
            className="lg-panel w-full max-w-2xl overflow-hidden rounded-2xl text-[var(--text-primary)]"
            onClick={(e) => e.stopPropagation()}
          >
            <Command label="Global fragrance command palette" shouldFilter={false}>
              <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
                <img
                  src={symbolSrc}
                  alt=""
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 object-contain opacity-85"
                />
                <Command.Input
                  autoFocus
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search fragrances, houses, notes, or jump..."
                  className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <kbd className="hidden rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)] sm:inline-block">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[58vh] overflow-y-auto p-2.5 text-sm">
                {loading && (
                  <div className="px-3 py-2 text-xs text-[var(--text-secondary)]">Searching…</div>
                )}

                {results.length > 0 && (
                  <Command.Group
                    heading="Matches"
                    className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[var(--accent-primary)]"
                  >
                    {results.map((item) => (
                      <Command.Item
                        key={item.id}
                        value={`frag-${item.id}`}
                        onSelect={() => {
                          onSelectFragrance(item);
                          onOpenChange(false);
                        }}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors aria-selected:bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)]"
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
                            <p className="truncate font-display text-base font-semibold text-[var(--text-primary)]">
                              {item.name}
                            </p>
                            <p className="truncate text-xs text-[var(--text-secondary)]">
                              {item.brandName}
                              {item.releaseYear ? ` · ${item.releaseYear}` : ''}
                              {item.classification?.inspiredBy
                                ? ` · Dupe of ${item.classification.inspiredBy.name}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        {item.ratingValue !== null && (
                          <span className="shrink-0 font-mono-tabular text-xs text-[var(--accent-primary)]">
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
                        className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--accent-primary)] aria-selected:bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)]"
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
                    className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[var(--accent-primary)]"
                  >
                    {matchedBrands.map((b) => (
                      <Command.Item
                        key={b.name}
                        value={`brand-${b.name}`}
                        onSelect={() => {
                          onSelectBrand(b.name);
                          onOpenChange(false);
                        }}
                        className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs aria-selected:bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)]"
                      >
                        <span className="font-medium text-[var(--text-primary)]">{b.name}</span>
                        <span className="font-mono-tabular text-[var(--text-secondary)]">
                          {b.count.toLocaleString()}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {!qLower && onSelectCategory && (
                  <Command.Group
                    heading="Collections &amp; Lineage"
                    className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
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
                          className="lg-pill lg-pill-idle inline-flex items-center gap-1 px-3 py-1 text-xs font-medium"
                        >
                          <Flame className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                          <span>{cat.label}</span>
                        </button>
                      ))}
                    </div>
                  </Command.Group>
                )}

                {filteredDestinations.length > 0 && (
                  <Command.Group
                    heading="Navigate"
                    className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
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
                          className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 aria-selected:bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)]"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)]">{dest.label}</p>
                            <p className="truncate text-xs text-[var(--text-secondary)]">{dest.subtitle}</p>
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
                    <div className="px-4 py-8 text-center text-xs text-[var(--text-secondary)]">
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
