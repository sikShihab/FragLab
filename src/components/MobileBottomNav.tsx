import { Bookmark, Compass, Home } from 'lucide-react';
import type { ComponentType } from 'react';
import { getPathForView } from '../lib/seo';
import type { AppView } from '../types/fragrance';
import { FragAskDropIcon, ShelfBottleIcon } from './icons/FragranceIcons';

interface MobileBottomNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  nextBuyCount?: number;
}

const MOBILE_NAV_ITEMS: {
  id: AppView;
  label: string;
  icon: ComponentType<{ className?: string }>;
  activeViews: AppView[];
}[] = [
  {
    id: 'home',
    label: 'Home',
    icon: Home,
    activeViews: ['home'],
  },
  {
    id: 'catalog',
    label: 'Archive',
    icon: Compass,
    activeViews: [
      'catalog',
      'discovery',
      'stories',
      'perfumers',
      'houses',
      'finder',
      'compare',
      'fingerprint',
      'deals',
      'analytics',
    ],
  },
  {
    id: 'ask',
    label: 'FragAsk',
    icon: FragAskDropIcon,
    activeViews: ['ask'],
  },
  {
    id: 'shelf',
    label: 'Shelf',
    icon: ShelfBottleIcon,
    activeViews: ['shelf', 'journal', 'profile', 'dashboard'],
  },
  {
    id: 'wishlist',
    label: 'Next Buy',
    icon: Bookmark,
    activeViews: ['wishlist'],
  },
];

export function MobileBottomNav({
  activeView,
  onNavigate,
  nextBuyCount = 0,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#2A2A2A] bg-[#121212]/95 text-white backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid h-14 max-w-[640px] grid-cols-5">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.activeViews.includes(activeView);
          return (
            <a
              key={item.id}
              href={getPathForView(item.id)}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate(item.id);
                }
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 px-1 font-mono-tabular text-[10px] font-bold tracking-[0.01em] transition-colors ${
                active ? 'text-[#c8f500]' : 'text-[#A1A1AA] hover:text-white active:text-[#c8f500]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2px] w-7 rounded-full bg-[#c8f500]"
                />
              )}
              <div className="relative flex h-5 items-center justify-center">
                <Icon className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
                {item.id === 'wishlist' && nextBuyCount > 0 && (
                  <span className="absolute -right-3 -top-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#c8f500] px-1 text-[9px] font-bold leading-[14px] text-black">
                    {nextBuyCount > 99 ? '99+' : nextBuyCount}
                  </span>
                )}
              </div>
              <span className="whitespace-nowrap leading-none">{item.label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
