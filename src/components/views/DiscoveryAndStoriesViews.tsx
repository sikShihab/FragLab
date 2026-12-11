import { ArrowRight } from 'lucide-react';
import type { AppView, Fragrance } from '../../types/fragrance';
import { ScentWheel } from '../ScentWheel';

const EDITORIAL_STUDIES = [
  {
    id: 'amber-resins',
    eyebrow: 'Material Study · Resins & Balsams',
    title: 'Labdanum, Benzoin & The Warmth of Amber Architecture',
    summary:
      'How resinous drydowns anchor high-projection evening compositions without relying solely on synthetic ethyl maltol sweetness.',
    accord: 'amber',
    notes: ['Labdanum', 'Benzoin', 'Vanilla', 'Myrrh'],
  },
  {
    id: 'citrus-structure',
    eyebrow: 'Volatility Study · Top-Note Craft',
    title: 'Bergamot, Neroli & Building Freshness That Endures',
    summary:
      'Pairing cold-pressed citrus peel with cedar, vetiver, and white musk so bright openings hold crisp structure past the first hour.',
    accord: 'citrus',
    notes: ['Bergamot', 'Neroli', 'Vetiver', 'White Musk'],
  },
  {
    id: 'wood-oud',
    eyebrow: 'Architectural Timber · East Meets West',
    title: 'Sandalwood, Dry Cedar & Contemporary Agarwood',
    summary:
      'Exploring mineral woods, smoked bark, and creamy Mysore-style sandalwood chords across heritage and modern niche houses.',
    accord: 'woody',
    notes: ['Sandalwood', 'Cedar', 'Oud', 'Cardamom'],
  },
  {
    id: 'iris-florals',
    eyebrow: 'Botanical Atelier · Powdery & Petalled',
    title: 'Orris Butter, Damask Rose & Chiaroscuro Florals',
    summary:
      'Moving past single-flower soliflores into shadowed, unisex botanical compositions tempered by suede, spice, and rooty iris.',
    accord: 'floral',
    notes: ['Iris', 'Rose', 'Jasmine', 'Suede'],
  },
];

export function ScentDiscoveryView({
  onSelectFragrance,
  onExploreAccord,
}: {
  onSelectFragrance: (fragrance: Fragrance) => void;
  onExploreAccord: (accord: string, noteQuery?: string) => void;
}) {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 text-[var(--text-primary)] sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 border-b border-[#2E2E2E] pb-5 sm:mb-8 sm:pb-6">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--accent-primary)]">
          Archive · Perfumery Organ
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-5xl">
          Accord Index
        </h1>
        <p className="mt-2 max-w-[62ch] text-xs font-normal leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          Navigate foundational fragrance families, isolate signature botanical materials, and inspect matching creations directly from the live archive.
        </p>
      </div>

      <ScentWheel onSelectFragrance={onSelectFragrance} onExploreAccord={onExploreAccord} />
    </div>
  );
}

export function EditorialStoriesView({
  onExploreAccord,
  onNavigate,
}: {
  onExploreAccord: (accord: string, noteQuery?: string) => void;
  onNavigate: (view: AppView) => void;
}) {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 text-[var(--text-primary)] sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-7 flex flex-col justify-between gap-4 border-b border-[#2E2E2E] pb-5 sm:mb-10 sm:flex-row sm:items-end sm:pb-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Archive · Material Monographs
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Olfactory Stories &amp; Material Studies
          </h1>
          <p className="mt-2 max-w-[62ch] text-xs font-normal leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            Architectural studies linking raw perfumery materials straight into filtered catalog exploration.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="lg-btn inline-flex min-h-[34px] w-fit items-center gap-1.5 px-3 text-[11px] font-semibold text-black sm:min-h-[40px] sm:gap-2 sm:px-4 sm:text-xs"
        >
          <span>Open Archive</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2 md:gap-y-10">
        {EDITORIAL_STUDIES.map((study) => (
          <article
            key={study.id}
            className="flex h-full flex-col justify-between border-t border-[#2E2E2E] pt-5 pb-3 sm:pt-6 sm:pb-4"
          >
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                {study.eyebrow}
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold leading-snug text-[var(--text-primary)] sm:text-3xl">
                {study.title}
              </h2>
              <p className="mt-2.5 text-xs font-normal leading-relaxed text-[var(--text-secondary)] sm:mt-3 sm:text-sm">
                {study.summary}
              </p>
              <p className="mt-3.5 text-xs font-normal text-[var(--text-muted)] sm:mt-4">
                Key materials:{' '}
                <span className="font-medium text-[var(--text-primary)]">
                  {study.notes.join(' · ')}
                </span>
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#2E2E2E] pt-3.5 sm:mt-6 sm:pt-4">
              <span className="text-xs font-normal capitalize text-[var(--text-muted)]">
                Family: {study.accord}
              </span>
              <button
                type="button"
                onClick={() => onExploreAccord(study.accord)}
                className="lg-btn inline-flex min-h-[32px] items-center gap-1.5 px-3 py-1 text-[10px] font-semibold text-black sm:min-h-[36px] sm:px-3.5 sm:py-1.5 sm:text-xs"
              >
                <span>Explore {study.accord} creations</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
