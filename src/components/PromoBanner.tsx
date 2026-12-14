import { ArrowRight } from 'lucide-react';
import { CATEGORY_ASSET_URLS } from '../utils/furnitureAssets.ts';
import { SafeImage } from './SafeImage.tsx';

interface PromoBannerProps {
  onExploreSpecies: () => void;
  onFilterNarra: () => void;
}

export function PromoBanner({ onExploreSpecies, onFilterNarra }: PromoBannerProps) {
  return (
    <section className="scroll-mt-24 mx-auto max-w-7xl px-4 pb-10 pt-2 sm:px-6 sm:pb-14 sm:pt-4">
      <div className="reveal-up atelier-card relative overflow-hidden rounded-3xl">
        <div className="grid grid-cols-1 items-center lg:grid-cols-12">
          {/* Left Editorial Copy */}
          <div className="relative z-10 p-6 sm:p-10 lg:col-span-6 lg:p-12">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-semibold tracking-[0.2em] text-[#4F2117] uppercase">
                Butuan & Caraga Joinery
              </span>
              <span aria-hidden="true" className="h-px w-12 bg-[#241714]/20" />
            </div>

            <h2
              className="mt-3.5 font-display text-3xl leading-[1.08] font-medium tracking-tight text-[#241714] sm:mt-4 sm:text-4xl lg:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Crafted in Native Narra, Molave & Kamagong
            </h2>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#241714]/72 sm:text-base">
              Pick the exact kiln-dried Philippine hardwood for your room and watch every peso
              price update immediately across chairs, beds, and dining tables.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
              <button
                type="button"
                onClick={onExploreSpecies}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#4F2117] px-6 py-3 text-xs font-semibold tracking-wide text-[#F7F3EA] shadow-lg shadow-[#4F2117]/20 transition-colors hover:bg-[#3B170F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore Wood Species</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onFilterNarra}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-5 py-3 text-xs font-semibold text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Shop Narra Pieces
              </button>
            </div>
          </div>

          {/* Right Studio Architectural Living Room Showcase */}
          <div className="relative h-64 overflow-hidden sm:h-80 lg:col-span-6 lg:h-[360px]">
            <SafeImage
              src={CATEGORY_ASSET_URLS.ShowcaseBanner}
              fallbackSrc={CATEGORY_ASSET_URLS.Storage}
              fallbackLabel="FurniCart Living Room Showcase"
              alt="FurniCart Architectural Living Room Showcase featuring solid timber lounge chair, cream sofa, and oak coffee table"
              className="h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 hidden w-28 bg-gradient-to-r from-[#EFE7D8] to-transparent lg:block"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
