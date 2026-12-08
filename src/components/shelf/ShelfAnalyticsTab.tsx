import { BarChart3 } from 'lucide-react';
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
import { BOTANICAL_BAR_COLORS, type ShelfDiagnostics } from './shelfAnalytics';

interface ShelfAnalyticsTabProps {
  totalBottles: number;
  tierCount: number;
  wishlistCount: number;
  diagnostics: ShelfDiagnostics;
}

export function ShelfAnalyticsTab({
  totalBottles,
  tierCount,
  wishlistCount,
  diagnostics,
}: ShelfAnalyticsTabProps) {
  if (totalBottles === 0) {
    return (
      <div className="lg-panel rounded-[8px] py-14 px-6 text-center">
        <BarChart3 className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
          No bottles indexed on your shelf yet
        </h2>
        <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
          Collect fragrances to view accord distribution, wardrobe coverage, and top houses.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      <div className="lg-panel rounded-[8px] p-6 lg:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
              Collection Balance
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
              Wardrobe Accord Distribution
            </h2>
          </div>
          <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
            {totalBottles} {totalBottles === 1 ? 'bottle' : 'bottles'}
          </span>
        </div>

        {diagnostics.accordAnalytics.length > 0 && (
          <div className="mt-5 h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={diagnostics.accordAnalytics}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 0, bottom: 4 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 3"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-hairline-strong)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="accord"
                  width={108}
                  tick={{ fill: 'var(--text-primary)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,0.06)' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '3px solid #000000',
                    borderRadius: 4,
                    color: '#000000',
                    fontSize: 12,
                    fontFamily: 'Space Mono, monospace',
                    boxShadow: '4px 4px 0 0 #000000',
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={12}>
                  {diagnostics.accordAnalytics.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={BOTANICAL_BAR_COLORS[idx % BOTANICAL_BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="space-y-6 lg:col-span-5">
        <div className="border-t border-[var(--border-hairline)] pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
            Seasonal Assessment
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
            {diagnostics.balanceInsight}
          </p>
          {diagnostics.missingFamilies.length > 0 && (
            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">
                Unrepresented families:
              </span>{' '}
              {diagnostics.missingFamilies.join(' · ')}
            </p>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-4 border-y border-[var(--border-hairline)] py-5 text-xs">
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Top House
            </dt>
            <dd className="mt-1 truncate font-medium text-[var(--text-primary)]">
              {diagnostics.topHouse}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Most Worn
            </dt>
            <dd className="mt-1 truncate font-medium text-[var(--accent-primary)]">
              {diagnostics.mostWorn}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Shelf Tiers
            </dt>
            <dd className="mt-1 font-mono-tabular font-medium text-[var(--text-primary)]">
              {tierCount}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Wishlist Saved
            </dt>
            <dd className="mt-1 font-mono-tabular font-medium text-[var(--text-primary)]">
              {wishlistCount}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
