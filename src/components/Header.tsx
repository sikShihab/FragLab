import { Bookmark, Info, LogOut, Search, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isSafeAvatarUrl } from '../lib/api';
import { getPathForView } from '../lib/seo';
import type { AppView } from '../types/fragrance';
import { CompareBottlesIcon, ShelfBottleIcon } from './icons/FragranceIcons';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  onOpenAuth: () => void;
  onSignOut?: () => void;
  isAuthenticated?: boolean;
  userDisplayName?: string | null;
  userUsername?: string | null;
  userAvatarUrl?: string | null;
  userFallbackLabel?: string | null;
  nextBuyCount?: number;
}

const PRIMARY_LINKS: { id: AppView; label: string; activeViews: AppView[] }[] = [
  {
    id: 'catalog',
    label: 'Archive',
    activeViews: [
      'catalog',
      'discovery',
      'stories',
      'perfumers',
      'houses',
      'compare',
      'fingerprint',
      'deals',
      'analytics',
    ],
  },
  {
    id: 'finder',
    label: 'Finder',
    activeViews: ['finder'],
  },
  {
    id: 'ask',
    label: 'FragAsk',
    activeViews: ['ask'],
  },
  {
    id: 'shelf',
    label: 'Shelf',
    activeViews: ['shelf', 'journal', 'profile', 'dashboard'],
  },
  {
    id: 'wishlist',
    label: 'Next Buy',
    activeViews: ['wishlist'],
  },
  {
    id: 'about',
    label: 'About',
    activeViews: ['about'],
  },
];

function getCompactInitials(source: string): string {
  const parts = source.trim().replace(/^@/, '').split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.replace(/^@/, '').slice(0, 2).toUpperCase() || 'FL';
}

function resolveProfileLabel(
  displayName: string | null | undefined,
  username: string | null | undefined,
  fallback: string | null | undefined
): { label: string; handle: string | null; initials: string } {
  const cleanName = displayName?.trim() || '';
  const cleanHandle = username?.trim().replace(/^@+/, '') || '';
  const handleTag = cleanHandle ? `@${cleanHandle}` : null;
  const cleanFallback = fallback?.trim() || 'Profile';
  const label = cleanName || handleTag || cleanFallback;

  return {
    label,
    handle: handleTag,
    initials: getCompactInitials(cleanName || cleanHandle || cleanFallback),
  };
}

export function Header({
  activeView,
  onNavigate,
  onOpenPalette,
  onOpenAuth,
  onSignOut,
  isAuthenticated = false,
  userDisplayName = null,
  userUsername = null,
  userAvatarUrl = null,
  userFallbackLabel = null,
  nextBuyCount = 0,
}: HeaderProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userAvatarUrl]);

  useEffect(() => {
    setMenuOpen(false);
  }, [activeView, isAuthenticated]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, view: AppView) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      onNavigate(view);
    }
  };

  const trimmedAvatar = userAvatarUrl?.trim() || '';
  const safeAvatar =
    isAuthenticated && !avatarFailed && trimmedAvatar && isSafeAvatarUrl(trimmedAvatar)
      ? trimmedAvatar
      : null;

  const { label: profileLabel, handle: profileHandle, initials } = resolveProfileLabel(
    userDisplayName,
    userUsername,
    userFallbackLabel
  );

  const navigateFromMenu = (view: AppView) => {
    setMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 h-14 border-b-4 border-black bg-white/95 text-black backdrop-blur-md sm:h-[72px]">
      <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <a
          href={getPathForView('home')}
          onClick={(e) => handleLinkClick(e, 'home')}
          aria-label="FragranceLab Home"
          className="group inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-[4px] py-1 pr-1 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
        >
          <img
            src="/assets/aistudio/fragrancelab-horizontal-dark_9cfaef60.png"
            alt="FragranceLab"
            width={467}
            height={128}
            className="h-6 w-auto object-contain sm:h-9"
          />
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex xl:gap-2"
        >
          {PRIMARY_LINKS.map((link) => {
            const isActive = link.activeViews.includes(activeView);
            return (
              <a
                key={link.id}
                href={getPathForView(link.id)}
                onClick={(e) => handleLinkClick(e, link.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex h-10 shrink-0 items-center rounded-[4px] border-4 px-2.5 xl:px-3.5 font-mono-tabular text-xs font-bold tracking-[0.05em] whitespace-nowrap transition-all ${
                  link.id === 'ask' ? '' : 'uppercase'
                } ${
                  isActive
                    ? 'border-black bg-[#CCFF00] text-black shadow-[4px_4px_0_0_#000]'
                    : 'border-transparent bg-transparent text-black hover:border-black hover:bg-black hover:text-[#CCFF00]'
                }`}
              >
                {link.label}
                {link.id === 'wishlist' && nextBuyCount > 0 ? ` (${nextBuyCount})` : ''}
              </a>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <a
            href={getPathForView('about')}
            onClick={(e) => handleLinkClick(e, 'about')}
            aria-current={activeView === 'about' ? 'page' : undefined}
            className={`inline-flex h-8 shrink-0 items-center rounded-[4px] px-2 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap lg:hidden ${
              activeView === 'about'
                ? 'border-2 border-black bg-[#CCFF00] text-black'
                : 'text-black hover:underline underline-offset-4'
            }`}
          >
            About
          </a>

          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open quick search"
            title="Search archive (⌘K)"
            className="lg-btn inline-flex h-8 w-8 shrink-0 items-center justify-center gap-2 text-xs whitespace-nowrap sm:h-10 sm:w-auto sm:px-3.5"
          >
            <Search className="h-3.5 w-3.5 text-black" aria-hidden="true" />
            <span className="hidden md:inline">Search</span>
            <kbd className="desktop-shortcut-only hidden font-mono-tabular text-[10px] text-[#475569] md:inline">⌘K</kbd>
          </button>

          {isAuthenticated ? (
            <div ref={menuContainerRef} className="relative">
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                title={profileLabel}
                aria-label={`Open account menu for ${profileLabel}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className={`lg-btn inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden p-0 sm:h-10 sm:w-10 ${
                  activeView === 'account' || menuOpen
                    ? 'ring-2 ring-[#CCFF00] ring-offset-2 ring-offset-white'
                    : ''
                }`}
              >
                {safeAvatar ? (
                  <img
                    src={safeAvatar}
                    alt={profileLabel}
                    width={40}
                    height={40}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`flex h-full w-full items-center justify-center font-mono-tabular text-[10px] font-semibold sm:text-xs sm:font-bold ${
                      activeView === 'account' || menuOpen
                        ? 'bg-black text-[#CCFF00]'
                        : 'bg-[#CCFF00] text-black'
                    }`}
                  >
                    {initials}
                  </span>
                )}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account navigation"
                  className="absolute right-0 top-[calc(100%+10px)] z-50 w-60 rounded-[8px] border-4 border-black bg-white p-2 text-black shadow-[6px_6px_0_0_#000]"
                >
                  <div className="flex items-center gap-2.5 border-b-2 border-black px-2 pb-2.5 pt-1">
                    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-[4px] border-2 border-black bg-[#CCFF00]">
                      {safeAvatar ? (
                        <img
                          src={safeAvatar}
                          alt=""
                          aria-hidden="true"
                          width={36}
                          height={36}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-full w-full items-center justify-center font-mono-tabular text-xs font-bold text-black"
                        >
                          {initials}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base uppercase leading-tight text-black">
                        {profileLabel}
                      </p>
                      {profileHandle && (
                        <p className="truncate font-mono-tabular text-[11px] font-bold text-[#475569]">
                          {profileHandle}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-1.5 space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateFromMenu('account')}
                      className={`flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left font-mono-tabular text-xs font-bold uppercase transition-colors ${
                        activeView === 'account'
                          ? 'bg-[#CCFF00] text-black'
                          : 'text-black hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Profile &amp; Account</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateFromMenu('shelf')}
                      className={`flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left font-mono-tabular text-xs font-bold uppercase transition-colors ${
                        activeView === 'shelf'
                          ? 'bg-[#CCFF00] text-black'
                          : 'text-black hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <ShelfBottleIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>My Shelf</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateFromMenu('wishlist')}
                      className={`flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-2 text-left font-mono-tabular text-xs font-bold uppercase transition-colors ${
                        activeView === 'wishlist'
                          ? 'bg-[#CCFF00] text-black'
                          : 'text-black hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Next Buy</span>
                      </span>
                      {nextBuyCount > 0 && (
                        <span className="font-mono-tabular text-[11px] text-[#475569]">
                          {nextBuyCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateFromMenu('compare')}
                      className={`flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left font-mono-tabular text-xs font-bold uppercase transition-colors ${
                        activeView === 'compare'
                          ? 'bg-[#CCFF00] text-black'
                          : 'text-black hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <CompareBottlesIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Compare Matrix</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateFromMenu('about')}
                      className={`flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left font-mono-tabular text-xs font-bold uppercase transition-colors ${
                        activeView === 'about'
                          ? 'bg-[#CCFF00] text-black'
                          : 'text-black hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>About &amp; Contact</span>
                    </button>
                  </div>

                  {onSignOut && (
                    <div className="mt-1.5 border-t-2 border-black pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onSignOut();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left font-mono-tabular text-xs font-bold uppercase text-black transition-colors hover:bg-black hover:text-[#CCFF00]"
                      >
                        <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label="Join or sign in"
              className="lg-btn-primary inline-flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-[10px] whitespace-nowrap sm:h-10 sm:px-3.5 sm:text-xs"
            >
              <User className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="sm:hidden">Sign In</span>
              <span className="hidden sm:inline">Join / Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

