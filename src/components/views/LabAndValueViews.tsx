import { ArrowRight, BarChart3, BookOpen, Fingerprint, Tag } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getFragranceAtmosphere } from '../../lib/atmosphere';
import type { ThemeMode } from '../../lib/environments';
import type {
  AppView,
  AuthMode,
  AuthUser,
  Fragrance,
  ShelfEntry,
  UserProfile,
} from '../../types/fragrance';
import { FragranceFingerprint } from '../FragranceFingerprint';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { LoginView } from '../LoginView';
import { ProfilePanel } from '../ProfilePanel';
import { CompareBottlesIcon } from '../icons/FragranceIcons';

const VALUE_CONCENTRATION_GUIDES = [
  { label: 'Extrait / Parfum', typicalConcentration: '20–30%', spraysPerMl: '~12 sprays/ml' },
  { label: 'Eau de Parfum', typicalConcentration: '15–20%', spraysPerMl: '~12 sprays/ml' },
  { label: 'Eau de Toilette', typicalConcentration: '5–15%', spraysPerMl: '~12 sprays/ml' },
];

const DISRUPTOR_BAR_COLORS = [
  '#000000',
  '#475569',
  '#121212',
  '#334155',
  '#000000',
  '#475569',
];

export function FingerprintLabView({
  shelf,
  compare,
  catalogSample,
  onNavigate,
}: {
  shelf: ShelfEntry[];
  compare: Fragrance[];
  catalogSample: Fragrance[];
  onNavigate: (view: AppView) => void;
}) {
  const candidates = useMemo(() => {
    const map = new Map<string, Fragrance>();
    for (const f of [...compare, ...shelf.map((s) => s.fragrance), ...catalogSample]) {
      if (!map.has(f.id)) map.set(f.id, f);
    }
    return Array.from(map.values()).slice(0, 12);
  }, [compare, shelf, catalogSample]);

  const [selectedId, setSelectedId] = useState<string>('');
  const activeFragrance =
    candidates.find((c) => c.id === selectedId) || candidates[0] || null;

  return (
    <div className="mx-auto max-w-[1380px] px-3.5 py-5 text-white sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-5 flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:border-b-4 sm:border-black sm:pb-6">
        <div>
          <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
            Structural Geometry
          </p>
          <h1 className="mt-1 font-display text-3xl uppercase leading-[0.9] text-white [text-shadow:4px_4px_0_#000] sm:mt-2 sm:text-6xl">
            Scent Fingerprint Lab
          </h1>
          <p className="mt-1.5 max-w-[60ch] text-xs font-normal text-[#E4E4E7] sm:mt-2 sm:text-sm">
            Inspect multi-axis accord geometry and pyramid density for any bottle in your shelf, comparison queue, or archive highlights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('compare')}
          className="lg-btn inline-flex min-h-[32px] self-start items-center gap-1.5 px-3 text-[10px] sm:min-h-[42px] sm:self-auto sm:gap-2 sm:px-4 sm:text-xs"
        >
          <CompareBottlesIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Open Comparison</span>
        </button>
      </div>

      {activeFragrance ? (
        <div className="space-y-5 sm:space-y-6">
          <div className="lg-panel flex flex-wrap items-center gap-2.5 px-3.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
            <label
              htmlFor="fingerprint-select"
              className="font-mono-tabular text-[11px] font-medium uppercase text-black sm:text-xs"
            >
              Inspect creation:
            </label>
            <select
              id="fingerprint-select"
              value={activeFragrance.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="lg-input h-9 min-w-[200px] flex-1 px-2.5 text-xs font-normal sm:h-10 sm:min-w-[260px] sm:px-3 sm:text-sm"
            >
              {candidates.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} — {f.brandName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <FragranceImageFrame
                name={activeFragrance.name}
                brandName={activeFragrance.brandName}
                image={activeFragrance.image}
                size="detail"
                cornerNote={getFragranceAtmosphere(activeFragrance).label}
              />
            </div>
            <div className="lg:col-span-7">
              <FragranceFingerprint
                fragrance={activeFragrance}
                scento={activeFragrance.scento}
                accentHex="#000000"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="lg-panel px-6 py-16 text-center">
          <Fingerprint className="mx-auto h-7 w-7 text-black" aria-hidden="true" />
          <p className="mt-3 font-display text-2xl uppercase text-black">
            Loading creations for fingerprint analysis...
          </p>
        </div>
      )}
    </div>
  );
}

export function DealIntelligenceView({
  onSearchCatalog,
}: {
  onSearchCatalog: (query: string) => void;
}) {
  const [bottlePrice, setBottlePrice] = useState('120');
  const [bottleMl, setBottleMl] = useState('100');

  const priceNum = Number.parseFloat(bottlePrice);
  const mlNum = Number.parseFloat(bottleMl);
  const perMl =
    Number.isFinite(priceNum) && Number.isFinite(mlNum) && mlNum > 0
      ? (priceNum / mlNum).toFixed(2)
      : '—';
  const per10Ml =
    Number.isFinite(priceNum) && Number.isFinite(mlNum) && mlNum > 0
      ? ((priceNum / mlNum) * 10).toFixed(2)
      : '—';

  return (
    <div className="mx-auto max-w-[1380px] px-3.5 py-5 text-white sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-5 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:border-b-4 sm:border-black sm:pb-6">
        <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
          Value Analysis
        </p>
        <h1 className="mt-1 font-display text-3xl uppercase leading-[0.9] text-white [text-shadow:4px_4px_0_#000] sm:mt-2 sm:text-6xl">
          Volume &amp; Value
        </h1>
        <p className="mt-1.5 max-w-[65ch] text-xs font-normal text-[#E4E4E7] sm:mt-2 sm:text-sm">
          Evaluate cost-per-millilitre on retail quotes you observe and jump directly to accessible houses in the catalog.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-12">
        <div className="lg-panel p-4 sm:p-6 lg:col-span-6">
          <div className="flex items-center gap-2 font-mono-tabular text-xs font-medium uppercase tracking-wider text-black">
            <Tag className="h-4 w-4" aria-hidden="true" />
            <span>Cost-Per-Millilitre Calculator</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-4">
            <label className="font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
              Observed Price
              <input
                type="number"
                min={0}
                value={bottlePrice}
                onChange={(e) => setBottlePrice(e.target.value)}
                className="lg-input mt-1 h-9 w-full px-3 font-mono-tabular text-sm font-medium sm:mt-1.5 sm:h-10"
              />
            </label>
            <label className="font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
              Volume (ml)
              <input
                type="number"
                min={1}
                value={bottleMl}
                onChange={(e) => setBottleMl(e.target.value)}
                className="lg-input mt-1 h-9 w-full px-3 font-mono-tabular text-sm font-medium sm:mt-1.5 sm:h-10"
              />
            </label>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 border-t-2 border-black pt-4 sm:mt-6 sm:border-t-4 sm:pt-5">
            <div>
              <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569] sm:text-[11px]">
                Cost / 1 ml
              </dt>
              <dd className="mt-1 font-mono-tabular text-2xl font-semibold text-black sm:text-3xl">
                {perMl}
              </dd>
            </div>
            <div>
              <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569] sm:text-[11px]">
                10 ml Equivalent
              </dt>
              <dd className="mt-1 inline-block rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-0.5 font-mono-tabular text-xl font-semibold text-black sm:text-2xl">
                {per10Ml}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg-panel p-4 sm:p-6 lg:col-span-6">
          <h2 className="font-display text-2xl uppercase text-black sm:text-3xl">
            Concentration &amp; Value Houses
          </h2>
          <div className="mt-3 divide-y-2 divide-black border-t-2 border-black sm:mt-4 sm:border-t-4">
            {VALUE_CONCENTRATION_GUIDES.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-2.5 text-xs text-black sm:py-3"
              >
                <span className="font-medium">{row.label}</span>
                <span className="font-mono-tabular font-normal text-[#475569]">
                  {row.typicalConcentration} · {row.spraysPerMl}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t-2 border-black pt-3.5 sm:mt-5 sm:border-t-4 sm:pt-4">
            <p className="font-mono-tabular text-[10px] font-medium uppercase text-[#475569] sm:text-[11px]">
              Browse houses:
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 sm:mt-2.5 sm:gap-2">
              {['Lattafa Perfumes', 'French Avenue', 'Afnan', 'Armaf', 'Lalique'].map((house) => (
                <button
                  key={house}
                  type="button"
                  onClick={() => onSearchCatalog(house)}
                  className="lg-pill lg-pill-idle px-2.5 py-1 text-[10px] sm:px-3 sm:py-1.5 sm:text-xs"
                >
                  {house}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CollectionAnalyticsView({
  shelf,
  onNavigate,
}: {
  shelf: ShelfEntry[];
  onNavigate: (view: AppView) => void;
}) {
  const accordData = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of shelf) {
      for (const a of s.fragrance.mainAccords.slice(0, 3)) {
        map.set(a, (map.get(a) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([accord, count]) => ({
        accord: accord.charAt(0).toUpperCase() + accord.slice(1),
        count,
      }));
  }, [shelf]);

  return (
    <div className="mx-auto max-w-[1380px] px-3.5 py-5 text-white sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-5 flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:border-b-4 sm:border-black sm:pb-6">
        <div>
          <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
            Wardrobe Breakdown
          </p>
          <h1 className="mt-1 font-display text-3xl uppercase leading-[0.9] text-white [text-shadow:4px_4px_0_#000] sm:mt-2 sm:text-6xl">
            Collection Analytics
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="lg-btn inline-flex min-h-[32px] self-start items-center gap-1.5 px-3 text-[10px] sm:min-h-[42px] sm:self-auto sm:gap-2 sm:px-4 sm:text-xs"
        >
          <span>Open Shelf</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {accordData.length === 0 ? (
        <div className="lg-panel px-6 py-16 text-center">
          <BarChart3 className="mx-auto h-7 w-7 text-black" aria-hidden="true" />
          <h2 className="mt-3 font-display text-3xl uppercase text-black">
            No wardrobe data yet
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[#475569]">
            Add creations to your shelf to inspect accord distribution.
          </p>
        </div>
      ) : (
        <div className="lg-panel p-6">
          <div className="flex items-baseline justify-between gap-2 border-b-4 border-black pb-4">
            <h2 className="font-display text-3xl uppercase text-black">
              Accords Across {shelf.length} Bottles
            </h2>
            <span className="rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[11px] font-bold uppercase text-black">
              Summary
            </span>
          </div>
          <div className="mt-4 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={accordData}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 0, bottom: 8 }}
              >
                <CartesianGrid horizontal={false} stroke="#CBD5E1" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#000000', fontSize: 11, fontWeight: 700 }}
                  axisLine={{ stroke: '#000000', strokeWidth: 2 }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="accord"
                  width={110}
                  tick={{ fill: '#000000', fontSize: 12, fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(204,255,0,0.28)' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '4px solid #000000',
                    borderRadius: 4,
                    color: '#000000',
                    fontSize: 12,
                    fontWeight: 700,
                    boxShadow: '4px 4px 0 #000000',
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={16}>
                  {accordData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={DISRUPTOR_BAR_COLORS[idx % DISRUPTOR_BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

export function AccountPortalBridgeView({
  user,
  profile,
  authMode,
  shelfCount,
  wishlistCount,
  totalWears,
  onNavigate,
  onAuthenticated,
  onSaveProfile,
  onSignOut,
}: {
  user: AuthUser | null;
  profile: UserProfile | null;
  authMode: AuthMode;
  shelfCount: number;
  wishlistCount: number;
  totalWears: number;
  totalFragrances?: number;
  themeMode?: ThemeMode;
  onChangeThemeMode?: (mode: ThemeMode) => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth?: (tab?: 'signin' | 'signup') => void;
  onAuthenticated: (user: AuthUser, profile: UserProfile | null) => Promise<void>;
  onSaveProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        | 'phone'
        | 'username'
        | 'displayName'
        | 'bio'
        | 'preferredClimate'
        | 'favoriteFamilies'
        | 'avatarUrl'
      >
    >
  ) => Promise<UserProfile | null>;
  onSignOut: () => Promise<void>;
}) {
  if (user) {
    return (
      <div className="mx-auto max-w-4xl px-3.5 py-4 text-white sm:px-6 sm:py-10">
        <div className="mb-4 flex items-end justify-between gap-3 border-b-2 border-[#2E2E2E] pb-3.5 sm:mb-7 sm:border-b-4 sm:border-black sm:pb-5">
          <div className="min-w-0">
            <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
              Profile
            </p>
            <h1 className="mt-0.5 font-display text-3xl uppercase leading-[0.9] text-white [text-shadow:4px_4px_0_#000] sm:mt-1 sm:text-5xl">
              Member Profile
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shelf')}
            className="lg-btn-primary inline-flex min-h-[32px] shrink-0 items-center gap-1.5 px-2.5 text-[10px] sm:min-h-[40px] sm:gap-2 sm:px-4 sm:text-xs"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Shelf</span>
          </button>
        </div>

        <ProfilePanel
          user={user}
          profile={profile}
          authMode={authMode}
          shelfCount={shelfCount}
          wishlistCount={wishlistCount}
          totalWears={totalWears}
          onSaveProfile={onSaveProfile}
          onSignOut={onSignOut}
        />
      </div>
    );
  }

  return (
    <LoginView
      authMode={authMode}
      onAuthenticated={onAuthenticated}
      onContinueAsGuest={() => onNavigate('shelf')}
    />
  );
}
