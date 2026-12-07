import { Menu, Search, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { FL_EASE, FL_SPRING, type ThemeMode } from '../lib/environments';
import type { AppView } from '../types/fragrance';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  onExploreRecentReleases: () => void;
  onOpenAuth: () => void;
  themeMode?: ThemeMode;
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
    label: 'Finder',
    activeViews: ['finder'],
  },
  {
    id: 'ask',
    label: 'Advisor',
    activeViews: ['ask'],
  },
  {
    id: 'shelf',
    label: 'Shelf',
    activeViews: ['shelf', 'wishlist', 'journal', 'profile', 'dashboard'],
  },
];

export function Header({
  activeView,
  onNavigate,
  onOpenPalette,
  onExploreRecentReleases,
  onOpenAuth,
  themeMode = 'warm',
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

  const logoSrc =
    themeMode === 'dark'
      ? '/assets/aistudio/fragrancelab-horizontal-white_e4f32a71.png'
      : '/assets/aistudio/fragrancelab-horizontal-dark_9cfaef60.png';

  return (
    <header className="sticky top-0 z-40 h-[66px] border-b border-[var(--border-hairline)] bg-[var(--header-bg)] backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="FragranceLab Home"
          className="inline-flex shrink-0 items-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
        >
          <img
            src={logoSrc}
            alt="FragranceLab"
            className="h-6 w-auto object-contain sm:h-7"
          />
        </button>

        <nav
          aria-label="Primary navigation"
          className="lg-pill-track hidden items-center gap-1 p-1 lg:flex"
        >
          {PRIMARY_LINKS.map((link) => {
            const isActive = link.activeViews.includes(activeView);
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`lg-pill relative inline-flex shrink-0 items-center px-4 py-1.5 text-[13px] font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="header-active-capsule"
                    transition={FL_SPRING}
                    className="lg-pill-active absolute inset-0 rounded-full"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{link.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open quick search"
            title="Search archive (⌘K)"
            className="lg-btn inline-flex h-9 shrink-0 items-center gap-2 px-3 text-xs text-[var(--text-secondary)] whitespace-nowrap hover:text-[var(--text-primary)] sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <Search className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span className="hidden md:inline">Search</span>
            <kbd className="font-mono-tabular text-[11px] text-[var(--text-muted)]">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={() => handleNav('shelf')}
            aria-label={`Shelf: ${shelfCount} bottles, ${wishlistCount} saved`}
            className="lg-btn hidden h-9 shrink-0 items-center gap-2.5 px-3.5 text-xs whitespace-nowrap sm:inline-flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <span className="font-medium text-[var(--text-primary)]">
              Shelf <span className="font-mono-tabular text-[var(--accent-primary)]">{shelfCount}</span>
            </span>
            <span className="h-3 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <span className="text-[var(--text-secondary)]">
              Saved <span className="font-mono-tabular text-[var(--text-primary)]">{wishlistCount}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={isAuthenticated ? () => handleNav('account') : onOpenAuth}
            aria-label={isAuthenticated ? 'Open account profile' : 'Sign in'}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
              activeView === 'account'
                ? 'lg-btn border-[var(--accent-primary)] text-[var(--accent-primary)]'
                : isAuthenticated
                ? 'lg-btn text-[var(--text-primary)]'
                : 'lg-btn-primary'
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
            className="lg-btn inline-flex h-9 w-9 shrink-0 items-center justify-center lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: FL_EASE }}
            className="lg-panel overflow-hidden border-x-0 border-t-0 px-4 py-5 lg:hidden"
          >
            <div className="mx-auto max-w-[1320px] space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {PRIMARY_LINKS.map((link) => {
                  const isActive = link.activeViews.includes(activeView);
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => handleNav(link.id)}
                      className={`lg-pill flex min-h-[44px] items-center justify-between px-4 text-left text-sm font-medium ${
                        isActive ? 'lg-pill-active text-[var(--text-primary)]' : 'lg-pill-idle'
                      }`}
                    >
                      <span>{link.label}</span>
                      {link.id === 'shelf' && (
                        <span className="font-mono-tabular text-xs text-[var(--accent-primary)]">
                          {shelfCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-hairline)] pt-3.5 text-xs text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => handleNav('discovery')}
                  className="py-1 hover:text-[var(--accent-primary)]"
                >
                  Scent Orbit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onExploreRecentReleases();
                  }}
                  className="py-1 hover:text-[var(--accent-primary)]"
                >
                  Trending Releases
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('compare')}
                  className="py-1 hover:text-[var(--accent-primary)]"
                >
                  Compare ({compareCount})
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('wishlist')}
                  className="py-1 hover:text-[var(--accent-primary)]"
                >
                  Saved ({wishlistCount})
                </button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
