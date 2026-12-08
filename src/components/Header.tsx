import { Menu, Search, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AppView } from '../types/fragrance';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  onExploreRecentReleases: () => void;
  onOpenAuth: () => void;
  isAuthenticated?: boolean;
  userDisplayName?: string | null;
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
  isAuthenticated = false,
  userDisplayName = null,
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
    ? (userDisplayName || 'Profile').trim().slice(0, 14)
    : 'Join / Sign In';

  return (
    <header className="sticky top-0 z-40 h-[72px] border-b-4 border-black bg-white text-black">
      <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="FragranceLab Home"
          className="group inline-flex shrink-0 items-center whitespace-nowrap rounded-[4px] py-1 pr-1 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
        >
          <img
            src="/assets/aistudio/fragrancelab-horizontal-dark_9cfaef60.png"
            alt="FragranceLab"
            className="h-8 w-auto object-contain sm:h-9"
          />
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-2 lg:flex"
        >
          {PRIMARY_LINKS.map((link) => {
            const isActive = link.activeViews.includes(activeView);
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`inline-flex h-10 shrink-0 items-center rounded-[4px] border-4 px-4 font-mono-tabular text-xs font-bold uppercase tracking-[0.1em] whitespace-nowrap transition-all ${
                  isActive
                    ? 'border-black bg-[#CCFF00] text-black shadow-[4px_4px_0_0_#000]'
                    : 'border-transparent bg-transparent text-black hover:border-black hover:bg-black hover:text-[#CCFF00]'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open quick search"
            title="Search archive (⌘K)"
            className="lg-btn inline-flex h-10 shrink-0 items-center gap-2 px-3 text-xs whitespace-nowrap sm:px-3.5"
          >
            <Search className="h-3.5 w-3.5 text-black" aria-hidden="true" />
            <span className="hidden md:inline">Search</span>
            <kbd className="font-mono-tabular text-[10px] text-[#475569]">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={isAuthenticated ? () => handleNav('account') : onOpenAuth}
            aria-label={isAuthenticated ? 'Open member profile' : 'Join or sign in'}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs whitespace-nowrap ${
              activeView === 'account'
                ? 'lg-btn bg-black text-[#CCFF00]'
                : isAuthenticated
                ? 'lg-btn'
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
            className="lg-btn inline-flex h-10 w-10 shrink-0 items-center justify-center lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-b-4 border-black bg-white px-4 py-5 text-black shadow-[0_8px_0_0_#000] lg:hidden"
        >
          <div className="mx-auto max-w-[1380px] space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {PRIMARY_LINKS.map((link) => {
                const isActive = link.activeViews.includes(activeView);
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => handleNav(link.id)}
                    className={`flex min-h-[44px] items-center justify-between rounded-[8px] border-4 border-black px-4 font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] ${
                      isActive ? 'bg-[#CCFF00] text-black' : 'bg-white text-black shadow-[4px_4px_0_0_#000]'
                    }`}
                  >
                    <span>{link.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t-4 border-black pt-3.5 font-mono-tabular text-xs font-bold uppercase">
              <button
                type="button"
                onClick={() => handleNav('discovery')}
                className="py-1 hover:bg-[#CCFF00]"
              >
                Accord Index
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onExploreRecentReleases();
                }}
                className="py-1 hover:bg-[#CCFF00]"
              >
                Trending Releases
              </button>
              <button
                type="button"
                onClick={() => handleNav('compare')}
                className="py-1 hover:bg-[#CCFF00]"
              >
                Compare
              </button>
              <button
                type="button"
                onClick={() => handleNav('wishlist')}
                className="py-1 hover:bg-[#CCFF00]"
              >
                Wishlist
              </button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
