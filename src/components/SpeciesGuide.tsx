import { CheckCircle2, ScanSearch } from 'lucide-react';
import { TREE_SPECIES, type TreeSpecies, type TreeSpeciesId } from '../shared/catalog.ts';

interface SpeciesGuideProps {
  treeSpecies?: TreeSpecies[];
  activeSpecies: TreeSpeciesId | 'all';
  onFilterBySpecies: (speciesId: TreeSpeciesId) => void;
  onOpenAiScanner?: () => void;
}

export function SpeciesGuide({
  treeSpecies = TREE_SPECIES,
  activeSpecies,
  onFilterBySpecies,
  onOpenAiScanner,
}: SpeciesGuideProps) {
  return (
    <section
      id="species-guide"
      className="scroll-mt-24 border-t border-[#241714]/12 bg-[#EFE7D8]/75 py-12 text-[#241714] sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="reveal-up">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div>
              <span className="font-mono text-xs tracking-[0.22em] text-[#4F2117] uppercase">
                Material Index
              </span>
              <h2 className="mt-1 font-display text-3xl font-medium tracking-tight text-[#241714] sm:whitespace-nowrap sm:text-4xl">
                Philippine Timber Directory
              </h2>
            </div>
            <span aria-hidden="true" className="hidden h-px flex-1 bg-[#241714]/15 sm:block" />
            <div className="ml-auto flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs font-semibold tracking-wider text-[#4F2117] uppercase whitespace-nowrap">
                {treeSpecies.length} Verified Species
              </span>
              {onOpenAiScanner && (
                <button
                  type="button"
                  onClick={onOpenAiScanner}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#4F2117] px-4 py-2 text-xs font-semibold text-[#F7F3EA] shadow-md shadow-[#4F2117]/20 transition-colors hover:bg-[#3B170F] whitespace-nowrap cursor-pointer"
                >
                  <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Scan & Identify Timber (AI)</span>
                </button>
              )}
            </div>
          </div>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#241714]/72">
            Every furniture frame on FurniCart lets you select from kiln-dried Philippine hardwood and
            AI-verified custom timber species, each with its own natural hue, Janka hardness, and
            grain pattern.
          </p>
        </div>

        <div className="reveal-up no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:mt-8 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
          {treeSpecies.map((sp) => {
            const isSelected = activeSpecies === sp.id;
            const multiplierPct = Math.round((sp.priceMultiplier - 1) * 100);
            const priceLabel =
              multiplierPct === 0
                ? 'Base Price'
                : multiplierPct > 0
                  ? `+${multiplierPct}% Timber`
                  : `${multiplierPct}% Timber`;

            return (
              <div
                key={sp.id}
                className={`atelier-card flex w-[76vw] max-w-[290px] shrink-0 snap-start flex-col justify-between rounded-2xl p-5 sm:w-auto sm:max-w-none ${
                  isSelected ? 'border-[#4F2117] ring-2 ring-[#4F2117]/35' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="h-10 w-10 rounded-xl border border-[#241714]/15 shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${sp.toneHex} 0%, ${sp.grainHex} 100%)`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="text-right">
                      <span className="block font-mono text-xs font-medium text-[#4F2117] tabular-nums">
                        {priceLabel}
                      </span>
                      {sp.isCustom && sp.aiVerified && (
                        <span className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#2E5D46]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>AI Verified {sp.confidencePercent ? `${sp.confidencePercent}%` : ''}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-xl font-medium text-[#241714]">
                    {sp.name}
                  </h3>
                  <p className="text-xs italic text-[#241714]/60">
                    {sp.botanical} · {sp.origin}
                  </p>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#241714]/78">{sp.grainNote}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#241714]/12 pt-3">
                  <span className="font-mono text-[11px] text-[#241714]/65 tabular-nums">
                    {sp.hardnessLbf.toLocaleString()} lbf Janka
                  </span>
                  <button
                    type="button"
                    onClick={() => onFilterBySpecies(sp.id)}
                    className="inline-flex min-h-[36px] items-center text-xs font-semibold text-[#4F2117] transition-colors hover:text-[#241714] cursor-pointer"
                  >
                    Filter pieces →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
