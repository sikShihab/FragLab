import type { AppView, Fragrance } from '../types/fragrance';

export const VIEW_PATHS: Record<AppView, string> = {
  home: '/',
  catalog: '/archive',
  finder: '/finder',
  ask: '/fragai',
  shelf: '/shelf',
  wishlist: '/next-buy',
  compare: '/compare',
  discovery: '/accords',
  stories: '/stories',
  dashboard: '/overview',
  journal: '/journal',
  profile: '/scent-profile',
  fingerprint: '/fingerprint',
  deals: '/value',
  analytics: '/analytics',
  perfumers: '/perfumers',
  houses: '/houses',
  about: '/about',
  account: '/profile',
  login: '/login',
};

const PATH_TO_VIEW = new Map<string, AppView>(
  (Object.entries(VIEW_PATHS) as Array<[AppView, string]>).map(([view, p]) => [p, view])
);

const ROUTE_META: Record<
  AppView,
  { title: string; description: string; keywords: string }
> = {
  home: {
    title: 'FragranceLab — Fragrance Archive, Dupes & FragAsk',
    description:
      'Discover trending perfumes, note pyramids, OG-to-dupe lineage, live launches, FragAsk scent pairing, and your personal fragrance shelf.',
    keywords:
      'fragrance archive, perfume database, perfume dupes, fragrance finder, FragAsk, perfume shelf, scent notes',
  },
  catalog: {
    title: 'Fragrance Archive — Search 24,000+ Perfumes | FragranceLab',
    description:
      'Filter 24,000+ fragrances by accord, note pyramid, perfumer, house, concentration, strength, and OG-to-dupe lineage.',
    keywords:
      'perfume archive, filter fragrances by note, niche perfume database, designer fragrance catalog, perfume dupes list',
  },
  finder: {
    title: 'Scent Finder — Match Climate, Occasion & Notes | FragranceLab',
    description:
      'Answer four quick scent questions about climate, occasion, and ingredients to pull tailored perfume matches from the archive.',
    keywords: 'perfume finder, scent recommender, signature fragrance quiz, note matcher',
  },
  ask: {
    title: 'FragAsk — Fragrance Discovery, Layering & Shelf Q&A | FragranceLab',
    description:
      'FragAsk helps with fragrance discovery, dupe matching, layering combos, and personalised shelf recommendations.',
    keywords: 'FragAsk, perfume layering guide, shelf-aware fragrance advice, perfume pairing',
  },
  shelf: {
    title: 'My Shelf — Bottles, Decants & Wear Log | FragranceLab',
    description:
      'Organize owned bottles and decants on custom tiers, track wear counts, record batch codes, and view your accord balance.',
    keywords: 'perfume collection tracker, fragrance shelf, decant organizer, perfume wear log',
  },
  wishlist: {
    title: 'Next Buy List — Priority Perfume Wishlist | FragranceLab',
    description:
      'Rank perfumes you want to buy next by priority and bottle size, then compare or consult FragAsk before purchasing.',
    keywords: 'perfume wishlist, next buy fragrance list, sample first fragrances',
  },
  compare: {
    title: 'Compare Perfumes — Notes & Layering Matrix | FragranceLab',
    description:
      'Compare up to four fragrances side by side for shared notes, accord overlap, distinctive ingredients, and layering harmony.',
    keywords: 'compare perfumes, fragrance note overlap, perfume layering matrix',
  },
  discovery: {
    title: 'Accord Index — Explore Fragrance Families | FragranceLab',
    description:
      'Browse nine fragrance families from Woody and Amber to Citrus and Floral, filter key materials, and inspect matching bottles.',
    keywords: 'fragrance families, scent wheel, olfactory accord index, perfumery notes',
  },
  stories: {
    title: 'Olfactory Stories & Material Studies | FragranceLab',
    description:
      'Concise material studies exploring labdanum resins, cold-pressed bergamot, cedar timber, and powdery orris across the archive.',
    keywords: 'perfume material studies, fragrance ingredients guide, perfumery notes',
  },
  dashboard: {
    title: 'Wardrobe Overview — Shelf & Queue Stats | FragranceLab',
    description:
      'Overview of your collected perfume bottles, Next Buy list count, wear cadence, and dominant fragrance accord.',
    keywords: 'fragrance wardrobe dashboard, perfume stats',
  },
  journal: {
    title: 'Wear Journal — Daily Fragrance Log | FragranceLab',
    description:
      'Tap to log today’s fragrance wear and browse your chronological scent wearing timeline.',
    keywords: 'perfume wear log, scent diary, fragrance rotation tracker',
  },
  profile: {
    title: 'Scent Profile — Top Accords & Houses | FragranceLab',
    description:
      'See the recurring accords, signature notes, and perfume houses defining your personal wardrobe.',
    keywords: 'olfactory profile, signature accords, favorite perfume notes',
  },
  fingerprint: {
    title: 'Fingerprint Lab — Accord Geometry | FragranceLab',
    description:
      'Visualize multi-axis accord geometry and note pyramid density across bottles in your wardrobe.',
    keywords: 'fragrance fingerprint, accord chart, perfume geometry',
  },
  deals: {
    title: 'Volume & Value — Cost Per Millilitre Calculator | FragranceLab',
    description:
      'Calculate fragrance cost per millilitre and per 10ml decant across retail bottle prices and concentrations.',
    keywords: 'perfume cost per ml calculator, fragrance value calculator',
  },
  analytics: {
    title: 'Collection Analytics — Accord Distribution | FragranceLab',
    description:
      'Analyze accord distribution across all bottles and decants stored on your FragranceLab shelf.',
    keywords: 'perfume collection analytics, accord breakdown chart',
  },
  perfumers: {
    title: 'Master Perfumers & Noses — Complete Portfolios | FragranceLab',
    description:
      'Browse perfume creators with studio portraits, signature accords, collaborating houses, and every fragrance composed in the archive.',
    keywords: 'master perfumers, perfume noses, fragrance creators, Alberto Morillas, Francis Kurkdjian, Dominique Ropion',
  },
  houses: {
    title: 'Perfume Houses & Brands — Logos & Catalogs | FragranceLab',
    description:
      'Explore designer, niche, artisanal, and inspired fragrance houses with house emblems, country heritage, collaborating perfumers, and full catalogs.',
    keywords: 'perfume houses, fragrance brands, niche perfume brands, designer perfume houses',
  },
  about: {
    title: 'About FragranceLab — Founder, Archive Stats & Contact | FragranceLab',
    description:
      'Learn about FragranceLab, built independently by Imrul Kayes Shihab, inspect live archive stats, browse top perfumes and brands, and reach out.',
    keywords: 'about FragranceLab, fragrance archive creator, perfume database contact, Imrul Kayes Shihab',
  },
  account: {
    title: 'Member Profile — Account & Preferences | FragranceLab',
    description:
      'Manage your FragranceLab member profile, preferred wearing climate, favorite fragrance families, and synced shelf.',
    keywords: 'FragranceLab profile, collector preferences',
  },
  login: {
    title: 'Sign In — Sync Your Shelf | FragranceLab',
    description:
      'Sign in or create a FragranceLab account to sync your perfume shelf, wear logs, and Next Buy list across devices.',
    keywords: 'FragranceLab login, sync perfume collection',
  },
};

export function getPathForView(view: AppView): string {
  return VIEW_PATHS[view] || '/';
}

export function slugifyFragment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function buildFragrancePath(fragrance: Pick<Fragrance, 'id' | 'name' | 'brandName'>): string {
  const slug = slugifyFragment(`${fragrance.brandName}-${fragrance.name}`) || 'fragrance';
  return `/fragrance/${slug}--${encodeURIComponent(fragrance.id)}`;
}

export function parseLocationRoute(): {
  view: AppView;
  fragranceId: string | null;
  perfumer: string | null;
  house: string | null;
} {
  if (typeof window === 'undefined') {
    return { view: 'home', fragranceId: null, perfumer: null, house: null };
  }

  const params = new URLSearchParams(window.location.search);
  const queryFragranceId = params.get('fragrance')?.trim() || null;
  const queryPerfumer = params.get('perfumer')?.trim() || null;
  const queryHouse = params.get('house')?.trim() || null;
  const queryView = params.get('view') as AppView | null;

  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';

  if (rawPath.startsWith('/fragrance/')) {
    const segment = decodeURIComponent(rawPath.slice('/fragrance/'.length));
    const sepIdx = segment.lastIndexOf('--');
    const extractedId = sepIdx >= 0 ? segment.slice(sepIdx + 2) : segment;
    return {
      view: queryView && queryView in VIEW_PATHS ? queryView : 'catalog',
      fragranceId: extractedId || queryFragranceId,
      perfumer: queryPerfumer,
      house: queryHouse,
    };
  }

  if (rawPath === '/fragask') {
    return { view: 'ask', fragranceId: queryFragranceId, perfumer: queryPerfumer, house: queryHouse };
  }

  const matchedView = PATH_TO_VIEW.get(rawPath);
  if (matchedView) {
    return {
      view: matchedView,
      fragranceId: queryFragranceId,
      perfumer: matchedView === 'perfumers' ? queryPerfumer : null,
      house: matchedView === 'houses' ? queryHouse : null,
    };
  }

  if (queryView && queryView in VIEW_PATHS) {
    return {
      view: queryView,
      fragranceId: queryFragranceId,
      perfumer: queryPerfumer,
      house: queryHouse,
    };
  }

  return { view: 'home', fragranceId: queryFragranceId, perfumer: queryPerfumer, house: queryHouse };
}

function upsertMeta(attrName: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let tag = document.head.querySelector(`meta[${attrName}="${key}"]`) as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertRouteJsonLd(payload: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;
  const id = 'fragrancelab-route-schema';
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function applyRouteSeo({
  view,
  fragrance,
}: {
  view: AppView;
  fragrance: Fragrance | null;
}): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const origin = window.location.origin;
  const baseMeta = ROUTE_META[view] || ROUTE_META.home;

  const path = fragrance ? buildFragrancePath(fragrance) : getPathForView(view);
  const canonicalUrl = `${origin}${path === '/' ? '/' : path}`;

  const title = fragrance
    ? `${fragrance.name} by ${fragrance.brandName} — Notes & Dupes | FragranceLab`
    : baseMeta.title;

  const noteList = fragrance?.allNotes.slice(0, 5).join(', ');
  const description = fragrance
    ? `${fragrance.name} by ${fragrance.brandName}${
        fragrance.releaseYear ? ` (${fragrance.releaseYear})` : ''
      }. ${noteList ? `Key notes: ${noteList}. ` : ''}Inspect pyramid, accords, and dupe lineage on FragranceLab.`
    : baseMeta.description;

  const keywords = fragrance
    ? `${fragrance.name}, ${fragrance.brandName}, ${fragrance.mainAccords.slice(0, 4).join(', ')}, perfume notes, FragranceLab`
    : baseMeta.keywords;

  const ogImage = fragrance?.image?.imageUrl || `${origin}/og-image.jpg`;

  document.title = title;
  upsertMeta('name', 'description', description.slice(0, 160));
  upsertMeta('name', 'keywords', keywords);
  upsertMeta('name', 'robots', 'index, follow, max-image-preview:large');

  const verificationToken = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION as string | undefined;
  if (verificationToken?.trim()) {
    upsertMeta('name', 'google-site-verification', verificationToken.trim());
  }

  upsertCanonical(canonicalUrl);

  upsertMeta('property', 'og:type', fragrance ? 'product' : 'website');
  upsertMeta('property', 'og:site_name', 'FragranceLab');
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description.slice(0, 160));
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImage);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description.slice(0, 160));
  upsertMeta('name', 'twitter:image', ogImage);

  const breadcrumbs = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
  ];
  if (view !== 'home' || fragrance) {
    breadcrumbs.push({
      '@type': 'ListItem',
      position: 2,
      name: baseMeta.title.split('—')[0].trim(),
      item: `${origin}${getPathForView(view)}`,
    });
  }
  if (fragrance) {
    breadcrumbs.push({
      '@type': 'ListItem',
      position: breadcrumbs.length + 1,
      name: `${fragrance.brandName} ${fragrance.name}`,
      item: canonicalUrl,
    });
  }

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs,
    },
  ];

  if (fragrance) {
    const productNode: Record<string, unknown> = {
      '@type': 'Product',
      name: fragrance.name,
      brand: { '@type': 'Brand', name: fragrance.brandName },
      description:
        fragrance.description ||
        `${fragrance.name} by ${fragrance.brandName} with ${fragrance.mainAccords.slice(0, 3).join(', ')} accords.`,
      url: canonicalUrl,
      category: 'Fragrance & Perfume',
    };
    if (fragrance.image?.imageUrl) {
      productNode.image = fragrance.image.imageUrl;
    }
    if (fragrance.ratingValue !== null && fragrance.ratingCount > 0) {
      productNode.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Number(fragrance.ratingValue.toFixed(2)),
        bestRating: 5,
        worstRating: 1,
        ratingCount: fragrance.ratingCount,
      };
    }
    graph.push(productNode);
  } else {
    graph.push({
      '@type': view === 'catalog' ? 'CollectionPage' : 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      isPartOf: { '@type': 'WebSite', name: 'FragranceLab', url: `${origin}/` },
    });
  }

  upsertRouteJsonLd({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}
