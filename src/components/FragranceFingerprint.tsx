import { useMemo } from 'react';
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
  accentHex = '#8C5A32',
}: FragranceFingerprintProps) {
  const { radarData, pyramidStats } = useMemo(() => {
    const lowerAccords = fragrance.mainAccords.map((a) => a.toLowerCase());
    const lowerNotes = fragrance.allNotes.map((n) => n.toLowerCase());

    const data = AXES.map((def) => {
      let score = 12;
      lowerAccords.forEach((acc, idx) => {
        if (def.accordKeywords.some((k) => acc.includes(k))) {
          score += Math.max(18, 44 - idx * 6);
        }
      });

      const noteHits = def.noteKeywords.filter((k) =>
        lowerNotes.some((n) => n.includes(k))
      ).length;
      score += Math.min(28, noteHits * 9);

      return {
        axis: def.axis,
        score: Math.min(100, score),
      };
    });

    const topCount =
      fragrance.topNotes.length || scento?.detail.pyramid?.top?.length || 0;
    const heartCount =
      fragrance.middleNotes.length || scento?.detail.pyramid?.heart?.length || 0;
    const baseCount =
      fragrance.baseNotes.length || scento?.detail.pyramid?.base?.length || 0;
    const maxCount = Math.max(1, topCount, heartCount, baseCount);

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

  return (
    <div className="border-y border-[rgba(28,26,23,0.12)] py-5 text-[#1C1A17]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#8C5A32]">
            Formulation Balance Sheet
          </p>
          <h3 className="mt-1 font-display text-2xl font-semibold">
            Accord &amp; Note Proportion
          </h3>
        </div>
        <span className="font-mono-tabular text-[11px] text-[#8E867B]">
          {fragrance.mainAccords.length} accords · {fragrance.allNotes.length} notes
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
        <div className="h-[230px] w-full sm:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
              <PolarGrid stroke="rgba(28,26,23,0.14)" strokeDasharray="2 2" />
              <PolarAngleAxis
                dataKey="axis"
                tick={{
                  fill: '#635D54',
                  fontSize: 11,
                  fontFamily: 'Cormorant Garamond, Georgia, serif',
                }}
              />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FAF8F5',
                  borderColor: 'rgba(28,26,23,0.18)',
                  borderRadius: 2,
                  color: '#1C1A17',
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
                strokeWidth={1.5}
                fill={inkStroke}
                fillOpacity={0.14}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-3.5 sm:col-span-5">
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
            Pyramid Distribution
          </p>
          {pyramidStats.map((tier) => (
            <div key={tier.label}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#1C1A17]">{tier.label}</span>
                <span className="font-mono-tabular text-[#8C5A32]">
                  {tier.count > 0 ? `${tier.count}` : '—'}
                </span>
              </div>
              <div className="mt-1.5 h-[2px] w-full overflow-hidden bg-[rgba(28,26,23,0.12)]">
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
            <div className="border-t border-[rgba(28,26,23,0.1)] pt-2.5 text-xs">
              <span className="text-[#8E867B]">Concentration: </span>
              <span className="font-medium text-[#1C1A17]">{scento.detail.concentration}</span>
            </div>
          )}

          <p className="pt-1 text-[11px] leading-relaxed text-[#8E867B]">
            Plotted from listed accords and note-pyramid weight.
          </p>
        </div>
      </div>
    </div>
  );
}
