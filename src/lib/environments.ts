import type { AppView, EnvironmentKey } from '../types/fragrance';

export interface EnvironmentConfig {
  key: EnvironmentKey;
  label: string;
  tagline: string;
  isDark: boolean;
  shellClass: string;
  headerClass: string;
  footerClass: string;
}

export const FL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const FL_SPRING = { type: 'spring' as const, stiffness: 320, damping: 32 };
export const FL_VIEWPORT_ONCE = { once: true, amount: 0.16 } as const;

const UNIFIED_PAPER_ENVIRONMENT: Omit<EnvironmentConfig, 'key' | 'label' | 'tagline'> = {
  isDark: false,
  shellClass: 'bg-[#F7F4EF] text-[#1C1A17]',
  headerClass: 'border-[rgba(28,26,23,0.12)] bg-[#F7F4EF]/95 text-[#1C1A17]',
  footerClass: 'border-[rgba(28,26,23,0.12)] bg-[#EFECE4]/70 text-[#635D54]',
};

export const ENVIRONMENTS: Record<EnvironmentKey, EnvironmentConfig> = {
  discover: {
    key: 'discover',
    label: 'Archive',
    tagline: 'Editorial Archive & Scent Discovery',
    ...UNIFIED_PAPER_ENVIRONMENT,
  },
  my_world: {
    key: 'my_world',
    label: 'My Shelf',
    tagline: 'Curated Wardrobe & Wear Notes',
    ...UNIFIED_PAPER_ENVIRONMENT,
  },
  intelligence: {
    key: 'intelligence',
    label: 'Comparison',
    tagline: 'Side-by-Side Specs & Accord Balance',
    ...UNIFIED_PAPER_ENVIRONMENT,
  },
  concierge: {
    key: 'concierge',
    label: 'Consultation',
    tagline: 'Perfumer Archivist & Scent Finder',
    ...UNIFIED_PAPER_ENVIRONMENT,
  },
  account: {
    key: 'account',
    label: 'Account',
    tagline: 'Preferences & Archive Sync',
    ...UNIFIED_PAPER_ENVIRONMENT,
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
