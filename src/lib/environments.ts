import type { AppView, EnvironmentKey } from '../types/fragrance';

export type ThemeMode = 'warm' | 'light' | 'dark';

export interface EnvironmentConfig {
  key: EnvironmentKey;
  label: string;
  tagline: string;
  isDark: boolean;
  shellClass: string;
  headerClass: string;
  footerClass: string;
}

export const FL_EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];
export const FL_SPRING = { type: 'spring' as const, stiffness: 420, damping: 32 };
export const FL_VIEWPORT_ONCE = { once: true, amount: 0.12 } as const;

const DISRUPTOR_ENVIRONMENT: Omit<EnvironmentConfig, 'key' | 'label' | 'tagline'> = {
  isDark: true,
  shellClass: 'bg-[#121212] text-white',
  headerClass: 'border-b-4 border-black bg-white text-black',
  footerClass: 'border-t-8 border-black bg-black text-white',
};

export const ENVIRONMENTS: Record<EnvironmentKey, EnvironmentConfig> = {
  discover: {
    key: 'discover',
    label: 'Archive',
    tagline: 'Fragrance Archive & Discovery',
    ...DISRUPTOR_ENVIRONMENT,
  },
  my_world: {
    key: 'my_world',
    label: 'Shelf',
    tagline: 'Wardrobe & Wear Logs',
    ...DISRUPTOR_ENVIRONMENT,
  },
  intelligence: {
    key: 'intelligence',
    label: 'Compare',
    tagline: 'Side-by-Side Comparison & Accord Balance',
    ...DISRUPTOR_ENVIRONMENT,
  },
  concierge: {
    key: 'concierge',
    label: 'FragAsk',
    tagline: 'FragAsk & Scent Finder',
    ...DISRUPTOR_ENVIRONMENT,
  },
  account: {
    key: 'account',
    label: 'Profile',
    tagline: 'Preferences & Wardrobe',
    ...DISRUPTOR_ENVIRONMENT,
  },
};

export function getEnvironmentForView(view: AppView): EnvironmentConfig {
  switch (view) {
    case 'home':
    case 'catalog':
    case 'discovery':
    case 'stories':
    case 'perfumers':
    case 'houses':
    case 'about':
      return ENVIRONMENTS.discover;
    case 'dashboard':
    case 'shelf':
    case 'wishlist':
    case 'journal':
    case 'profile':
      return ENVIRONMENTS.my_world;
    case 'compare':
    case 'fingerprint':
    case 'deals':
    case 'analytics':
      return ENVIRONMENTS.intelligence;
    case 'ask':
    case 'finder':
      return ENVIRONMENTS.concierge;
    case 'account':
    case 'login':
      return ENVIRONMENTS.account;
  }
}

export const ALL_APP_VIEWS: AppView[] = [
  'home',
  'catalog',
  'discovery',
  'stories',
  'perfumers',
  'houses',
  'about',
  'dashboard',
  'shelf',
  'wishlist',
  'journal',
  'profile',
  'compare',
  'fingerprint',
  'deals',
  'analytics',
  'ask',
  'finder',
  'account',
  'login',
];

export const THEME_STORAGE_KEY = 'fragrancelab_theme_mode';

export function applyThemeMode(_mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'theme-light');
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', '#121212');
  }
}
