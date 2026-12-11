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
      <div className="lg-panel rounded-[8px] px-5 py-12 text-center text-black sm:px-6 sm:py-14">
        <BarChart3 className="mx-auto h-7 w-7 text-black" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-normal text-black">
          No bottles indexed on your shelf yet
        </h2>
        <p className="mx-auto mt-2 max-w-[46ch] text-sm font-normal text-[#475569]">
          Collect fragrances to view accord distribution, wardrobe coverage, and top houses.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-12">
      <div className="lg-panel rounded-[8px] p-4 text-black sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.14em] text-[#475569]">
              Collection Balance
            </p>
            <h2 className="mt-1 font-display text-xl font-normal text-black sm:text-2xl">
              Wardrobe Accord Distribution
            </h2>
          </div>
          <span className="font-mono-tabular text-xs font-normal text-[#475569]">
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
                  stroke="#CBD5E1"
                  strokeDasharray="2 3"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#334155', fontSize: 11 }}
                  axisLine={{ stroke: '#000000' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="accord"
                  width={108}
                  tick={{ fill: '#000000', fontSize: 12 }}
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

      <div className="lg-panel flex flex-col justify-between space-y-5 rounded-[8px] p-4 text-black sm:p-6 lg:col-span-5">
        <div>
          <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.14em] text-[#475569]">
            Seasonal Assessment
          </p>
          <p className="mt-2 text-sm font-normal leading-relaxed text-black">
            {diagnostics.balanceInsight}
          </p>
          {diagnostics.missingFamilies.length > 0 && (
            <p className="mt-3 text-xs font-normal text-[#334155]">
              <span className="font-medium text-black">
                Unrepresented families:
              </span>{' '}
              {diagnostics.missingFamilies.join(' · ')}
            </p>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-4 border-t-2 border-black pt-4 text-xs">
          <div>
            <dt className="text-[11px] font-normal uppercase tracking-wider text-[#475569]">
              Top House
            </dt>
            <dd className="mt-1 truncate font-medium text-black">
              {diagnostics.topHouse}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-normal uppercase tracking-wider text-[#475569]">
              Most Worn
            </dt>
            <dd className="mt-1 truncate font-medium text-black">
              {diagnostics.mostWorn}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-normal uppercase tracking-wider text-[#475569]">
              Shelf Tiers
            </dt>
            <dd className="mt-1 font-mono-tabular font-medium text-black">
              {tierCount}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-normal uppercase tracking-wider text-[#475569]">
              Wishlist Saved
            </dt>
            <dd className="mt-1 font-mono-tabular font-medium text-black">
              {wishlistCount}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
