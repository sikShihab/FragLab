import { motion } from 'motion/react';
import type { PyramidTier } from './detailHelpers';

interface NoteDistributionChartProps {
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  allNotes: string[];
  hoveredTier: PyramidTier;
  onHoverTier: (tier: PyramidTier) => void;
}

interface TierDatum {
  key: Exclude<PyramidTier, null>;
  label: string;
  timing: string;
  count: number;
  pct: number;
  barPct: number;
  fillClass: string;
  segmentTextClass: string;
  swatchClass: string;
}

const CHART_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function getPyramidProfileSummary(
  topCount: number,
  midCount: number,
  baseCount: number
): string {
  const total = topCount + midCount + baseCount;
  if (total === 0) return 'Unlayered formula';
  const topRatio = topCount / total;
  const midRatio = midCount / total;
  const baseRatio = baseCount / total;

  if (baseRatio >= 0.44 && baseCount > topCount) return 'Base-anchored longevity';
  if (topRatio >= 0.44 && topCount > baseCount) return 'Bright top-heavy opening';
  if (midRatio >= 0.44 && midCount >= topCount && midCount >= baseCount) {
    return 'Heart-driven core';
  }
  return 'Balanced pyramid architecture';
}

export function NoteDistributionChart({
  topNotes,
  middleNotes,
  baseNotes,
  allNotes,
  hoveredTier,
  onHoverTier,
}: NoteDistributionChartProps) {
  const topCount = topNotes.length;
  const midCount = middleNotes.length;
  const baseCount = baseNotes.length;
  const layeredTotal = topCount + midCount + baseCount;

  if (layeredTotal === 0 && allNotes.length === 0) {
    return null;
  }

  if (layeredTotal === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: CHART_EASE }}
        aria-label="Note breakdown chart"
        className="mt-5 rounded-[8px] border-2 border-black bg-[#F4F4F5] p-3.5 text-black sm:p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.14em] text-black">
            Note Distribution
          </h3>
          <span className="font-mono-tabular text-[11px] font-normal text-[#475569]">
            {allNotes.length} {allNotes.length === 1 ? 'note' : 'notes'} · Linear accord
          </span>
        </div>
        <div className="mt-2.5 flex h-5 w-full overflow-hidden rounded-[4px] border-2 border-black bg-white">
          <motion.div
            initial={{ opacity: 0, scaleX: 0 }}
            animate={{ opacity: 1, scaleX: 1 }}
            transition={{ duration: 0.36, delay: 0.08, ease: CHART_EASE }}
            style={{ transformOrigin: 'left center' }}
            className="flex h-full w-full items-center justify-between bg-[#CCFF00] px-2.5 font-mono-tabular text-[10px] font-bold uppercase text-black"
          >
            <span>Unified Composition</span>
            <span>100%</span>
          </motion.div>
        </div>
      </motion.div>
    );
  }

  const maxTierCount = Math.max(1, topCount, midCount, baseCount);
  const topPct = Math.round((topCount / layeredTotal) * 100);
  const midPct = Math.round((midCount / layeredTotal) * 100);
  const basePct = Math.max(0, 100 - topPct - midPct);

  const tiers: TierDatum[] = [
    {
      key: 'top',
      label: 'Top Notes',
      timing: 'Opening · 0–30m',
      count: topCount,
      pct: topPct,
      barPct: topCount > 0 ? Math.max(8, Math.round((topCount / maxTierCount) * 100)) : 0,
      fillClass: 'bg-[#CCFF00]',
      segmentTextClass: 'text-black',
      swatchClass: 'bg-[#CCFF00]',
    },
    {
      key: 'heart',
      label: 'Middle Notes',
      timing: 'Core · 30m–4h',
      count: midCount,
      pct: midPct,
      barPct: midCount > 0 ? Math.max(8, Math.round((midCount / maxTierCount) * 100)) : 0,
      fillClass: 'bg-[#18181B]',
      segmentTextClass: 'text-white',
      swatchClass: 'bg-[#18181B]',
    },
    {
      key: 'base',
      label: 'Base Notes',
      timing: 'Drydown · 4h+',
      count: baseCount,
      pct: basePct,
      barPct: baseCount > 0 ? Math.max(8, Math.round((baseCount / maxTierCount) * 100)) : 0,
      fillClass: 'bg-[#52525B]',
      segmentTextClass: 'text-white',
      swatchClass: 'bg-[#52525B]',
    },
  ];

  const profileSummary = getPyramidProfileSummary(topCount, midCount, baseCount);

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: CHART_EASE }}
      aria-label="Top, middle, and base note distribution chart"
      className="mt-5 rounded-[8px] border-2 border-black bg-[#F4F4F5] p-3.5 text-black sm:p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.14em] text-black">
            Note Distribution
          </h3>
          <p className="mt-0.5 text-[11px] font-normal text-[#475569]">
            {profileSummary}
          </p>
        </div>
        <span className="font-mono-tabular text-[11px] font-normal text-[#475569]">
          {layeredTotal} layered {layeredTotal === 1 ? 'note' : 'notes'}
        </span>
      </div>

      {/* 100% Stacked Volatility Proportion Strip */}
      <div
        role="img"
        aria-label={`Top ${topPct}%, Middle ${midPct}%, Base ${basePct}%`}
        className="mt-3 flex h-6 w-full overflow-hidden rounded-[4px] border-2 border-black bg-white"
      >
        {tiers.map((tier, idx) => {
          if (tier.count === 0) return null;
          const active = hoveredTier === tier.key;
          const dimmed = hoveredTier !== null && !active;
          return (
            <motion.button
              key={tier.key}
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: dimmed ? 0.45 : 1 }}
              transition={{
                duration: 0.28,
                delay: hoveredTier === null ? idx * 0.08 : 0,
                ease: CHART_EASE,
              }}
              onMouseEnter={() => onHoverTier(tier.key)}
              onMouseLeave={() => onHoverTier(null)}
              onClick={() => onHoverTier(active ? null : tier.key)}
              title={`${tier.label}: ${tier.count} (${tier.pct}%)`}
              style={{ width: `${tier.pct}%` }}
              className={`flex h-full items-center justify-center border-r border-black/30 last:border-r-0 font-mono-tabular text-[10px] font-bold ${
                tier.fillClass
              } ${tier.segmentTextClass}`}
            >
              {tier.pct >= 14 ? `${tier.pct}%` : ''}
            </motion.button>
          );
        })}
      </div>

      {/* Individual Proportional Tier Bars */}
      <div className="mt-3.5 space-y-2.5">
        {tiers.map((tier, idx) => {
          const active = hoveredTier === tier.key;
          const dimmed = hoveredTier !== null && !active;
          return (
            <motion.button
              key={tier.key}
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: dimmed ? 0.55 : 1, y: 0 }}
              transition={{
                duration: 0.28,
                delay: hoveredTier === null ? 0.06 + idx * 0.09 : 0,
                ease: CHART_EASE,
              }}
              onMouseEnter={() => onHoverTier(tier.key)}
              onMouseLeave={() => onHoverTier(null)}
              onClick={() => onHoverTier(active ? null : tier.key)}
              className={`grid w-full grid-cols-12 items-center gap-2 rounded-[4px] px-1.5 py-1 text-left transition-colors hover:bg-white ${
                active ? 'bg-white ring-1 ring-black' : ''
              }`}
            >
              <div className="col-span-5 flex min-w-0 items-center gap-2 sm:col-span-4">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-[2px] border border-black ${tier.swatchClass}`}
                />
                <div className="min-w-0">
                  <p className="truncate font-mono-tabular text-[11px] font-medium text-black">
                    {tier.label}
                  </p>
                  <p className="hidden truncate text-[10px] font-normal text-[#475569] sm:block">
                    {tier.timing}
                  </p>
                </div>
              </div>

              <div className="col-span-4 sm:col-span-5">
                <div className="h-2.5 w-full overflow-hidden rounded-[3px] border border-black/30 bg-white">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: 0.36,
                      delay: 0.1 + idx * 0.09,
                      ease: CHART_EASE,
                    }}
                    className={`h-full border-r border-black/40 ${tier.fillClass}`}
                    style={{ width: `${tier.barPct}%`, transformOrigin: 'left center' }}
                  />
                </div>
              </div>

              <div className="col-span-3 text-right font-mono-tabular text-[11px] text-black">
                <span className="font-medium">{tier.count}</span>
                <span className="ml-1 text-[10px] font-normal text-[#475569]">
                  ({tier.pct}%)
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </motion.section>
  );
}
