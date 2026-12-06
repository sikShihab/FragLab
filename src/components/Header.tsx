import { Menu, Search, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { FL_EASE } from '../lib/environments';
import type { AppView } from '../types/fragrance';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  onExploreRecentReleases: () => void;
  onOpenAuth: () => void;
  isAuthenticated?: boolean;
  userDisplayName?: string | null;
  wishlistCount: number;
  shelfCount: number;
  compareCount: number;
}

const PRIMARY_LINKS: { id: AppView; label: string; activeViews: AppView[] }[] = [
  {
    id: 'catalog',
    label: 'Archive',
    activeViews: ['catalog', 'discovery', 'stories', 'compare', 'fingerprint', 'deals', 'analytics'],
  },
  {
    id: 'finder',
    label: 'Scent Finder',
    activeViews: ['finder'],
  },
  {
    id: 'ask',
    label: 'Perfumer AI',
    activeViews: ['ask'],
  },
  {
    id: 'shelf',
    label: 'My Shelf',
    activeViews: ['shelf', 'wishlist', 'journal', 'profile', 'dashboard'],
  },
];

export function Header({
  activeView,
  onNavigate,
  onOpenPalette,
  onExploreRecentReleases,
  onOpenAuth,
  isAuthenticated = false,
  userDisplayName = null,
  wishlistCount,
  shelfCount,
  compareCount,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNav = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  const compactAccountLabel = isAuthenticated
    ? (userDisplayName || 'Account').trim().slice(0, 14)
    : 'Sign In';

  return (
    <header className="sticky top-0 z-40 h-[68px] border-b border-[rgba(28,26,23,0.12)] bg-[#F7F4EF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="FragranceLab Home"
          className="inline-flex shrink-0 items-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5A32]"
        >
          <img
            src="/assets/aistudio/fragrancelab-horizontal-dark_9cfaef60.png"
            alt="FragranceLab"
            className="h-6 w-auto object-contain sm:h-7"
          />
        </button>

        {/* Zone 2: Four Clean Single-Line Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex xl:gap-8">
          {PRIMARY_LINKS.map((link) => {
            const isActive = link.activeViews.includes(activeView);
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`relative inline-flex shrink-0 items-center py-2 text-[13px] font-medium tracking-[0.02em] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5A32] ${
                  isActive
                    ? 'text-[#1C1A17]'
                    : 'text-[#635D54] hover:text-[#1C1A17]'
                }`}
              >
                <span>{link.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="header-active-underline"
                    transition={{ type: 'spring', stiffness: 440, damping: 36 }}
                    className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#8C5A32]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search Trigger, Shelf Counter & Account Control */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open quick search"
            title="Search archive (⌘K)"
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] px-2.5 text-xs text-[#635D54] whitespace-nowrap transition-colors hover:border-[#8C5A32] hover:text-[#1C1A17] sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32]"
          >
            <Search className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
            <span className="hidden md:inline">Search</span>
            <kbd className="font-mono-tabular text-[11px] text-[#8E867B]">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={() => handleNav('shelf')}
            aria-label={`My Shelf: ${shelfCount} bottles, ${wishlistCount} saved`}
            className="hidden h-9 shrink-0 items-center gap-2.5 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] px-3 text-xs whitespace-nowrap transition-colors hover:border-[#8C5A32] sm:inline-flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32]"
          >
            <span className="font-medium text-[#1C1A17]">
              Shelf{' '}
              <span className="font-mono-tabular text-[#8C5A32]">{shelfCount}</span>
            </span>
            <span className="h-3 w-px bg-[rgba(28,26,23,0.14)]" aria-hidden="true" />
            <span className="text-[#635D54]">
              Saved{' '}
              <span className="font-mono-tabular text-[#1C1A17]">{wishlistCount}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={isAuthenticated ? () => handleNav('account') : onOpenAuth}
            aria-label={isAuthenticated ? 'Open collector profile & account' : 'Sign in to FragranceLab'}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[2px] border px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32] ${
              activeView === 'account'
                ? 'border-[#8C5A32] bg-[#EFECE4] text-[#8C5A32]'
                : isAuthenticated
                ? 'border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] text-[#1C1A17] hover:border-[#8C5A32]'
                : 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5] hover:bg-[#734826]'
            }`}
          >
            <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{compactAccountLabel}</span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] text-[#1C1A17] lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: FL_EASE }}
            className="overflow-hidden border-b border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] px-4 py-5 lg:hidden"
          >
            <div className="mx-auto max-w-[1320px] space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {PRIMARY_LINKS.map((link) => {
                  const isActive = link.activeViews.includes(activeView);
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => handleNav(link.id)}
                      className={`flex min-h-[44px] items-center justify-between rounded-[2px] border px-3.5 text-left text-sm font-medium transition-colors ${
                        isActive
                          ? 'border-[#8C5A32] bg-[#EFECE4] text-[#1C1A17]'
                          : 'border-[rgba(28,26,23,0.12)] bg-[#F7F4EF] text-[#635D54] hover:text-[#1C1A17]'
                      }`}
                    >
                      <span>{link.label}</span>
                      {link.id === 'shelf' && (
                        <span className="font-mono-tabular text-xs text-[#8C5A32]">
                          {shelfCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[rgba(28,26,23,0.12)] pt-3.5 text-xs text-[#635D54]">
                <button
                  type="button"
                  onClick={() => handleNav('discovery')}
                  className="py-1 hover:text-[#8C5A32]"
                >
                  Scent Wheel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onExploreRecentReleases();
                  }}
                  className="py-1 hover:text-[#8C5A32]"
                >
                  2025–2026 Releases
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('compare')}
                  className="py-1 hover:text-[#8C5A32]"
                >
                  Compare ({compareCount})
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('wishlist')}
                  className="py-1 hover:text-[#8C5A32]"
                >
                  Wishlist ({wishlistCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (isAuthenticated) handleNav('account');
                    else onOpenAuth();
                  }}
                  className="py-1 font-medium text-[#8C5A32] hover:underline"
                >
                  {isAuthenticated ? 'Collector Profile' : 'Sign In / Join'}
                </button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
