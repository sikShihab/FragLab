import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { NotePyramidIcon } from '../icons/FragranceIcons';
import { AnimatePresence, motion } from 'motion/react';
import {
  AVOIDABLE_NOTES,
  OCCASION_OPTIONS,
  PREFERRED_NOTE_PICKS,
  PROFILE_OPTIONS,
  STEP_LABELS,
  STYLE_OPTIONS,
  WEATHER_OPTIONS,
} from './finderConfig';

interface FinderStepperProps {
  step: number;
  selectedStyles: string[];
  genderPref: string;
  occasionId: string;
  weatherId: string;
  preferredNotes: string[];
  avoidNotes: string[];
  onSetStep: (step: number) => void;
  onToggleStyle: (id: string) => void;
  onSetGenderPref: (id: string) => void;
  onSetOccasionId: (id: string) => void;
  onSetWeatherId: (id: string) => void;
  onTogglePreferredNote: (note: string) => void;
  onToggleAvoidNote: (note: string) => void;
  onSubmit: () => void;
}

export function FinderStepper({
  step,
  selectedStyles,
  genderPref,
  occasionId,
  weatherId,
  preferredNotes,
  avoidNotes,
  onSetStep,
  onToggleStyle,
  onSetGenderPref,
  onSetOccasionId,
  onSetWeatherId,
  onTogglePreferredNote,
  onToggleAvoidNote,
  onSubmit,
}: FinderStepperProps) {
  const totalSteps = 3;

  return (
    <div className="flex flex-col justify-between lg:col-span-8">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {step === 1 && (
            <div className="space-y-9">
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                  Step 01 · Climate &amp; Families
                </p>
                <h2 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl [text-wrap:balance]">
                  What weather and scent families feel natural?
                </h2>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                  Air &amp; Climate
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {WEATHER_OPTIONS.map((opt) => {
                    const active = weatherId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetWeatherId(opt.id)}
                        aria-pressed={active}
                        className={`flex flex-col justify-between rounded-[8px] border-4 border-black p-4 text-left transition-all duration-150 ${
                          active
                            ? 'bg-[#CCFF00] text-black translate-x-[2px] translate-y-[2px] shadow-none'
                            : 'bg-white text-black shadow-[4px_4px_0_0_#000] hover:bg-[#CCFF00]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-xs font-bold uppercase text-black">
                              {opt.label}
                            </span>
                            <span
                              className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-2 border-black ${
                                active ? 'bg-black text-[#CCFF00]' : 'bg-white text-transparent'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-medium leading-relaxed text-[#334155]">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                    Primary Families (Pick 1 or 2)
                  </p>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {selectedStyles.length} / 2 selected
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {STYLE_OPTIONS.map((style) => {
                    const active = selectedStyles.includes(style.id);
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => onToggleStyle(style.id)}
                        aria-pressed={active}
                        className={`flex min-h-[118px] flex-col justify-between rounded-[8px] border-4 border-black p-4 text-left transition-all duration-150 ${
                          active
                            ? 'bg-[#CCFF00] text-black translate-x-[2px] translate-y-[2px] shadow-none'
                            : 'bg-white text-black shadow-[4px_4px_0_0_#000] hover:bg-[#CCFF00]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-black">
                              {style.label}
                            </span>
                            <span
                              className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-2 border-black ${
                                active ? 'bg-black text-[#CCFF00]' : 'bg-white text-transparent'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-medium leading-relaxed text-[#334155]">
                            {style.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-9">
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                  Step 02 · Materials &amp; Audience
                </p>
                <h2 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl [text-wrap:balance]">
                  Preferred audience &amp; raw notes to bring forward
                </h2>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                  Wearing Profile
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {PROFILE_OPTIONS.map((opt) => {
                    const active = genderPref === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetGenderPref(opt.id)}
                        aria-pressed={active}
                        className={`flex flex-col justify-between rounded-[8px] border-4 border-black p-4 text-left transition-all duration-150 ${
                          active
                            ? 'bg-[#CCFF00] text-black translate-x-[2px] translate-y-[2px] shadow-none'
                            : 'bg-white text-black shadow-[4px_4px_0_0_#000] hover:bg-[#CCFF00]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-xs font-bold uppercase text-black">
                              {opt.label}
                            </span>
                            <span
                              className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-2 border-black ${
                                active ? 'bg-black text-[#CCFF00]' : 'bg-white text-transparent'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-medium leading-relaxed text-[#334155]">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                  Prioritize Raw Ingredients (Optional)
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 sm:gap-2">
                  {PREFERRED_NOTE_PICKS.map((note) => {
                    const wanted = preferredNotes.includes(note);
                    return (
                      <button
                        key={note}
                        type="button"
                        onClick={() => onTogglePreferredNote(note)}
                        aria-pressed={wanted}
                        className={`lg-pill min-h-[30px] px-2.5 py-1 text-[10px] font-medium sm:min-h-[38px] sm:px-4 sm:py-1.5 sm:text-xs ${
                          wanted ? 'lg-pill-active' : 'lg-pill-idle'
                        }`}
                      >
                        {wanted ? `+ ${note}` : note}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-9">
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                  Step 03 · Setting &amp; Exclusions
                </p>
                <h2 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl [text-wrap:balance]">
                  Intended occasion &amp; notes to leave out
                </h2>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                  Where You Will Wear It
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {OCCASION_OPTIONS.map((opt) => {
                    const active = occasionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetOccasionId(opt.id)}
                        aria-pressed={active}
                        className={`flex flex-col justify-between rounded-[8px] border-4 border-black p-4 text-left transition-all duration-150 ${
                          active
                            ? 'bg-[#CCFF00] text-black translate-x-[2px] translate-y-[2px] shadow-none'
                            : 'bg-white text-black shadow-[4px_4px_0_0_#000] hover:bg-[#CCFF00]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-xs font-bold uppercase text-black">
                              {opt.label}
                            </span>
                            <span
                              className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-2 border-black ${
                                active ? 'bg-black text-[#CCFF00]' : 'bg-white text-transparent'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-medium leading-relaxed text-[#334155]">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                  Notes to Exclude (Optional)
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 sm:gap-2">
                  {AVOIDABLE_NOTES.map((note) => {
                    const excluded = avoidNotes.includes(note);
                    return (
                      <button
                        key={note}
                        type="button"
                        onClick={() => onToggleAvoidNote(note)}
                        aria-pressed={excluded}
                        className={`lg-pill min-h-[30px] px-2.5 py-1 text-[10px] font-medium sm:min-h-[38px] sm:px-4 sm:py-1.5 sm:text-xs ${
                          excluded
                            ? 'border-2 border-black bg-[#CCFF00] text-black'
                            : 'lg-pill-idle'
                        }`}
                      >
                        {excluded ? `Exclude ${note}` : note}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Step Controls */}
      <div className="mt-6 flex flex-col gap-3 border-t-2 border-[#2E2E2E] pt-4 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:pt-6">
        <div className="flex items-center gap-3">
          <span className="font-mono-tabular text-xs font-semibold text-[#CCFF00]">
            {String(step).padStart(2, '0')} / {String(totalSteps).padStart(2, '0')}
          </span>
          <span className="text-xs font-normal text-[#E4E4E7]">{STEP_LABELS[step - 1]}</span>
        </div>

        <div className="flex w-full items-center gap-2.5 sm:w-auto sm:gap-3">
          {step > 1 && (
            <button
              type="button"
              onClick={() => onSetStep(Math.max(1, step - 1))}
              className="lg-btn inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 px-4 py-1.5 text-[11px] sm:min-h-[44px] sm:flex-initial sm:px-5 sm:py-2 sm:text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}

          {step < totalSteps ? (
            <button
              type="button"
              onClick={() => onSetStep(step + 1)}
              className="lg-btn-primary inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 px-4 py-1.5 text-[11px] sm:min-h-[44px] sm:flex-initial sm:gap-2 sm:px-6 sm:py-2 sm:text-xs"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSubmit}
              className="lg-btn-primary inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 px-4 py-1.5 text-[11px] sm:min-h-[44px] sm:flex-initial sm:gap-2 sm:px-6 sm:py-2 sm:text-xs"
            >
              <NotePyramidIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Pull Shortlist</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
