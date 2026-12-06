import { Command } from 'cmdk';
import {
  Bookmark,
  Compass,
  Home,
  Layers,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { fetchCatalogPage } from '../lib/api';
import { FL_EASE } from '../lib/environments';
import type { AppView, Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (view: AppView) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onSearchCatalog: (query: string) => void;
  onOpenSync: () => void;
  catalogBrands?: { name: string; count: number }[];
  onSelectBrand: (brandName: string) => void;
}

const DESTINATIONS: { id: AppView; label: string; subtitle: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Editorial Home', subtitle: 'Overview, scent wheel & studio highlights', icon: Home },
  { id: 'catalog', label: 'Archive', subtitle: 'Full catalog search, families & perfumers', icon: Compass },
  { id: 'finder', label: 'Scent Finder', subtitle: '3-step guided olfactory consultation', icon: Wand2 },
  { id: 'ask', label: 'Perfumer AI', subtitle: 'Candid scent advice with count limits', icon: Sparkles },
  { id: 'shelf', label: 'My Shelf', subtitle: 'Owned bottles, decants, wishlist & journal', icon: Layers },
  { id: 'wishlist', label: 'Sampling Wishlist', subtitle: 'Saved bottles & boutique testing notes', icon: Bookmark },
  { id: 'compare', label: 'Comparison Sheet', subtitle: 'Side-by-side matrix & layering studio', icon: Scale },
];

const QUICK_ACCORD_JUMPS = ['Woody', 'Citrus', 'Amber', 'Floral', 'Oud', 'Fresh'];

export function CommandPalette({
  open,
  onOpenChange,
  onNavigate,
  onSelectFragrance,
  onSearchCatalog,
  onOpenSync,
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
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#1C1A17]/40 px-4 pt-[11vh] backdrop-blur-[2px]"
          onClick={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18, ease: FL_EASE }}
            className="w-full max-w-2xl overflow-hidden rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] text-[#1C1A17]"
            onClick={(e) => e.stopPropagation()}
          >
        <Command label="Global fragrance command palette" shouldFilter={false}>
          <div className="flex items-center gap-3 border-b border-[rgba(28,26,23,0.12)] px-4 py-3.5">
            <img
              src="/assets/aistudio/fragrancelab-symbol-dark_f7682df2.png"
              alt=""
              aria-hidden="true"
              className="h-5 w-5 shrink-0 object-contain opacity-85"
            />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Search fragrances, houses, notes, or jump to a view..."
              className="w-full bg-transparent text-sm text-[#1C1A17] placeholder:text-[#8E867B] focus:outline-none"
            />
            <kbd className="hidden rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#EFECE4] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[#635D54] sm:inline-block">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[58vh] overflow-y-auto p-2.5 text-sm">
            {loading && (
              <div className="px-3 py-2 text-xs text-[#635D54]">Searching archive...</div>
            )}

            {results.length > 0 && (
              <Command.Group
                heading="Archive Matches"
                className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#8C5A32]"
              >
                {results.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={`frag-${item.id}`}
                    onSelect={() => {
                      onSelectFragrance(item);
                      onOpenChange(false);
                    }}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-[2px] px-3 py-2 text-left transition-colors aria-selected:bg-[#EFECE4] hover:bg-[#EFECE4]"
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
                        <p className="truncate font-display text-base font-semibold text-[#1C1A17]">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-[#635D54]">
                          {item.brandName}
                          {item.releaseYear ? ` · ${item.releaseYear}` : ''}
                          {item.mainAccords.length > 0
                            ? ` · ${item.mainAccords.slice(0, 2).join(', ')}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    {item.ratingValue !== null && (
                      <span className="shrink-0 font-mono-tabular text-xs text-[#8C5A32]">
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
                    className="mt-1 flex cursor-pointer items-center gap-2 rounded-[2px] px-3 py-2 text-xs font-medium text-[#8C5A32] aria-selected:bg-[#EFECE4] hover:bg-[#EFECE4]"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>See all Archive results for “{query.trim()}”</span>
                  </Command.Item>
                )}
              </Command.Group>
            )}

            {matchedBrands.length > 0 && (
              <Command.Group
                heading="Perfume Houses"
                className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#8C5A32]"
              >
                {matchedBrands.map((b) => (
                  <Command.Item
                    key={b.name}
                    value={`brand-${b.name}`}
                    onSelect={() => {
                      onSelectBrand(b.name);
                      onOpenChange(false);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-[2px] px-3 py-2 text-xs aria-selected:bg-[#EFECE4] hover:bg-[#EFECE4]"
                  >
                    <span className="font-medium text-[#1C1A17]">{b.name}</span>
                    <span className="font-mono-tabular text-[#635D54]">
                      {b.count.toLocaleString()} entries
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {!qLower && (
              <Command.Group
                heading="Olfactory Families"
                className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#8E867B]"
              >
                <div className="flex flex-wrap gap-3 px-2.5 py-1">
                  {QUICK_ACCORD_JUMPS.map((acc) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => {
                        onSearchCatalog(acc);
                        onOpenChange(false);
                      }}
                      className="border-b border-[rgba(28,26,23,0.18)] pb-0.5 text-xs font-medium text-[#635D54] transition-colors hover:border-[#8C5A32] hover:text-[#8C5A32]"
                    >
                      {acc}
                    </button>
                  ))}
                </div>
              </Command.Group>
            )}

            {filteredDestinations.length > 0 && (
              <Command.Group
                heading="Navigate"
                className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#8E867B]"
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
                      className="flex cursor-pointer items-center gap-3 rounded-[2px] px-3 py-2.5 aria-selected:bg-[#EFECE4] hover:bg-[#EFECE4]"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#8C5A32]" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1C1A17]">{dest.label}</p>
                        <p className="truncate text-xs text-[#635D54]">{dest.subtitle}</p>
                      </div>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            <Command.Group
              heading="Archive Actions"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-[#8E867B]"
            >
              <Command.Item
                value="action-sync-releases"
                onSelect={() => {
                  onOpenChange(false);
                  onOpenSync();
                }}
                className="flex cursor-pointer items-center gap-3 rounded-[2px] px-3 py-2.5 aria-selected:bg-[#EFECE4] hover:bg-[#EFECE4]"
              >
                <RefreshCw className="h-4 w-4 shrink-0 text-[#8C5A32]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium text-[#1C1A17]">Sync 2025–2026 Releases</p>
                  <p className="text-xs text-[#635D54]">
                    Pull newly released fragrances or index missing titles
                  </p>
                </div>
              </Command.Item>
            </Command.Group>

            {!loading &&
              results.length === 0 &&
              matchedBrands.length === 0 &&
              filteredDestinations.length === 0 && (
                <div className="px-4 py-8 text-center text-xs text-[#635D54]">
                  No matches found. Broaden your query in the Archive.
                </div>
              )}
          </Command.List>

          <div className="flex items-center justify-between border-t border-[rgba(28,26,23,0.12)] bg-[#EFECE4] px-4 py-2 text-[11px] text-[#635D54]">
            <span>↑↓ Navigate · ↵ Select · ESC Close</span>
            <span className="font-mono-tabular text-[#8C5A32]">⌘K</span>
          </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
