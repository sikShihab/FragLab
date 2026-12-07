import { useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { Fragrance, ScentoPortrait } from '../types/fragrance';

interface FragranceFingerprintProps {
  fragrance: Fragrance;
  scento?: ScentoPortrait | null;
  accentHex?: string;
  tone?: 'light' | 'dark';
}

const AXES: {
  axis: string;
  accordKeywords: string[];
  noteKeywords: string[];
}[] = [
  {
    axis: 'Fresh / Citrus',
    accordKeywords: ['citrus', 'fresh', 'aquatic', 'green', 'aromatic', 'marine', 'ozonic', 'aldehydic'],
    noteKeywords: ['bergamot', 'lemon', 'lime', 'neroli', 'mandarin', 'grapefruit', 'mint', 'sea salt', 'tea'],
  },
  {
    axis: 'Floral',
    accordKeywords: ['floral', 'white floral', 'yellow floral', 'rose', 'iris', 'powdery'],
    noteKeywords: ['rose', 'jasmine', 'iris', 'tuberose', 'violet', 'peony', 'neroli', 'lavender', 'ylang'],
  },
  {
    axis: 'Woody / Earth',
    accordKeywords: ['woody', 'earthy', 'mossy', 'patchouli', 'conifer'],
    noteKeywords: ['cedar', 'sandalwood', 'vetiver', 'patchouli', 'oakmoss', 'cypress', 'pine', 'guaiac'],
  },
  {
    axis: 'Spicy',
    accordKeywords: ['warm spicy', 'fresh spicy', 'soft spicy'],
    noteKeywords: ['cardamom', 'pepper', 'saffron', 'cinnamon', 'nutmeg', 'ginger', 'clove', 'coriander'],
  },
  {
    axis: 'Amber / Smoke',
    accordKeywords: ['amber', 'balsamic', 'smoky', 'oud', 'leather', 'musky', 'animalic'],
    noteKeywords: ['amber', 'oud', 'agarwood', 'incense', 'labdanum', 'benzoin', 'myrrh', 'leather', 'musk'],
  },
  {
    axis: 'Sweet / Bean',
    accordKeywords: ['sweet', 'vanilla', 'fruity', 'caramel', 'honey', 'nutty', 'lactonic'],
    noteKeywords: ['vanilla', 'tonka', 'praline', 'caramel', 'cacao', 'coffee', 'honey', 'almond', 'rum'],
  },
];

export function FragranceFingerprint({
  fragrance,
  scento,
  accentHex = '#D15B1D',
}: FragranceFingerprintProps) {
  const [focusedAxis, setFocusedAxis] = useState<string | null>(null);

  const { radarData, pyramidStats } = useMemo(() => {
    const lowerAccords = fragrance.mainAccords.map((a) => a.toLowerCase());

    const data = AXES.map((def) => {
      let score = 12;
      const matchedAccords: string[] = [];
      fragrance.mainAccords.forEach((origAcc, idx) => {
        const acc = origAcc.toLowerCase();
        if (def.accordKeywords.some((k) => acc.includes(k))) {
          score += Math.max(18, 44 - idx * 6);
          matchedAccords.push(origAcc);
        }
      });

      const matchedNotes = fragrance.allNotes.filter((origNote) =>
        def.noteKeywords.some((k) => origNote.toLowerCase().includes(k))
      );
      score += Math.min(28, matchedNotes.length * 9);

      return {
        axis: def.axis,
        score: Math.min(100, score),
        matchedAccords: Array.from(new Set(matchedAccords)),
        matchedNotes: Array.from(new Set(matchedNotes)),
      };
    });

    const topCount =
      fragrance.topNotes.length || scento?.detail.pyramid?.top?.length || 0;
    const heartCount =
      fragrance.middleNotes.length || scento?.detail.pyramid?.heart?.length || 0;
    const baseCount =
      fragrance.baseNotes.length || scento?.detail.pyramid?.base?.length || 0;
    const maxCount = Math.max(1, topCount, heartCount, baseCount);

    // keep lowerAccords referenced cleanly if empty
    void lowerAccords;

    return {
      radarData: data,
      pyramidStats: [
        { label: 'Top', count: topCount, pct: Math.round((topCount / maxCount) * 100) },
        { label: 'Heart', count: heartCount, pct: Math.round((heartCount / maxCount) * 100) },
        { label: 'Base', count: baseCount, pct: Math.round((baseCount / maxCount) * 100) },
      ],
    };
  }, [fragrance, scento]);

  const inkStroke = accentHex === '#8C5A32' || !accentHex ? '#8C5A32' : accentHex;
  const activeAxisDetail =
    radarData.find((d) => d.axis === focusedAxis) ||
    [...radarData].sort((a, b) => b.score - a.score)[0];

  return (
    <div className="border-y border-[var(--border-hairline)] py-5 text-[var(--text-primary)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            Formulation Balance Sheet
          </p>
          <h3 className="mt-1 font-display text-2xl font-semibold">
            Accord &amp; Note Proportion
          </h3>
        </div>
        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
          {fragrance.mainAccords.length} accords · {fragrance.allNotes.length} notes
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
        <div className="h-[230px] w-full sm:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
              <PolarGrid stroke="var(--border-hairline)" strokeDasharray="2 2" />
              <PolarAngleAxis
                dataKey="axis"
                tick={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'Cormorant Garamond, Georgia, serif',
                }}
              />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline-strong)',
                  borderRadius: 12,
                  color: 'var(--text-primary)',
                  fontSize: 11,
                  fontFamily: 'IBM Plex Mono, monospace',
                  boxShadow: 'none',
                }}
                formatter={(val: unknown) => [`${val} / 100`, 'Index']}
              />
              <Radar
                name={fragrance.name}
                dataKey="score"
                stroke={inkStroke}
                strokeWidth={1.6}
                fill={inkStroke}
                fillOpacity={0.18}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-3.5 sm:col-span-5">
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Pyramid Distribution
          </p>
          {pyramidStats.map((tier) => (
            <div key={tier.label}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-primary)]">{tier.label}</span>
                <span className="font-mono-tabular text-[var(--accent-primary)]">
                  {tier.count > 0 ? `${tier.count}` : '—'}
                </span>
              </div>
              <div className="mt-1.5 h-[2px] w-full overflow-hidden bg-[var(--border-hairline)]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${tier.count > 0 ? Math.max(12, tier.pct) : 0}%`,
                    backgroundColor: inkStroke,
                  }}
                />
              </div>
            </div>
          ))}

          {scento?.detail.concentration && (
            <div className="border-t border-[var(--border-hairline)] pt-2.5 text-xs">
              <span className="text-[var(--text-muted)]">Concentration: </span>
              <span className="font-medium text-[var(--text-primary)]">{scento.detail.concentration}</span>
            </div>
          )}

          <p className="pt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
            Select any axis below to inspect contributing accords and raw materials.
          </p>
        </div>
      </div>

      {/* Interactive Axis Inspector */}
      <div className="mt-4 border-t border-[var(--border-hairline)] pt-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {radarData.map((row) => {
            const selected = activeAxisDetail?.axis === row.axis;
            return (
              <button
                key={row.axis}
                type="button"
                onMouseEnter={() => setFocusedAxis(row.axis)}
                onClick={() => setFocusedAxis(row.axis)}
                className={`flex flex-col rounded-xl border px-3 py-2 text-left transition-colors ${
                  selected
                    ? 'lg-panel border-[var(--accent-primary)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/65 text-[var(--text-secondary)] hover:border-[var(--accent-primary)]'
                }`}
              >
                <span className="truncate text-[10px] font-medium uppercase tracking-wider">
                  {row.axis}
                </span>
                <span className="mt-0.5 font-mono-tabular text-xs font-semibold text-[var(--accent-primary)]">
                  {row.score}
                </span>
              </button>
            );
          })}
        </div>

        {activeAxisDetail && (
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span>
              <span className="font-semibold text-[var(--text-primary)]">{activeAxisDetail.axis}:</span>{' '}
              {activeAxisDetail.matchedNotes.length > 0
                ? `Anchored by ${activeAxisDetail.matchedNotes.slice(0, 5).join(', ')}`
                : activeAxisDetail.matchedAccords.length > 0
                ? `Driven by ${activeAxisDetail.matchedAccords.join(', ')}`
                : 'Background trace only in listed notes'}
            </span>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {activeAxisDetail.score} / 100
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
