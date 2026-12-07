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

export const FL_EASE: [number, number, number, number] = [0.25, 0.8, 0.25, 1];
export const FL_SPRING = { type: 'spring' as const, stiffness: 360, damping: 34 };
export const FL_VIEWPORT_ONCE = { once: true, amount: 0.16 } as const;

const ADAPTIVE_ENVIRONMENT: Omit<EnvironmentConfig, 'key' | 'label' | 'tagline'> = {
  isDark: false,
  shellClass: 'bg-[var(--bg-canvas)] text-[var(--text-primary)]',
  headerClass: 'border-[var(--border-hairline)] bg-[var(--header-bg)] text-[var(--text-primary)]',
  footerClass: 'border-[var(--border-hairline)] bg-[var(--footer-bg)] text-[var(--text-secondary)]',
};

export const ENVIRONMENTS: Record<EnvironmentKey, EnvironmentConfig> = {
  discover: {
    key: 'discover',
    label: 'Archive',
    tagline: 'Editorial Archive & Scent Discovery',
    ...ADAPTIVE_ENVIRONMENT,
  },
  my_world: {
    key: 'my_world',
    label: 'My Shelf',
    tagline: 'Curated Wardrobe & Wear Notes',
    ...ADAPTIVE_ENVIRONMENT,
  },
  intelligence: {
    key: 'intelligence',
    label: 'Comparison',
    tagline: 'Side-by-Side Specs & Accord Balance',
    ...ADAPTIVE_ENVIRONMENT,
  },
  concierge: {
    key: 'concierge',
    label: 'Consultation',
    tagline: 'Perfumer Archivist & Scent Finder',
    ...ADAPTIVE_ENVIRONMENT,
  },
  account: {
    key: 'account',
    label: 'Account',
    tagline: 'Preferences & Archive Sync',
    ...ADAPTIVE_ENVIRONMENT,
  },
};

export function getEnvironmentForView(view: AppView): EnvironmentConfig {
  switch (view) {
    case 'home':
    case 'catalog':
    case 'discovery':
    case 'stories':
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
      return ENVIRONMENTS.account;
  }
}

export const ALL_APP_VIEWS: AppView[] = [
  'home',
  'catalog',
  'discovery',
  'stories',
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
];

export const THEME_STORAGE_KEY = 'fragrancelab_theme_mode';

export function applyThemeMode(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'theme-light');
  if (mode === 'dark') {
    root.classList.add('dark');
  } else if (mode === 'light') {
    root.classList.add('theme-light');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      mode === 'dark' ? '#0C0E12' : mode === 'light' ? '#F2F4F7' : '#F4EFE4'
    );
  }
}
