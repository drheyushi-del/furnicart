import { ArrowRight } from 'lucide-react';
import { getSpeciesById, type FurnitureCategory } from '../shared/catalog.ts';
import { CATEGORY_ASSET_URLS } from '../utils/furnitureAssets.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { SafeImage } from './SafeImage.tsx';

interface CategoryStripProps {
  activeCategory: FurnitureCategory;
  onSelectCategory: (category: FurnitureCategory) => void;
}

const CATEGORY_CARDS: Array<{
  category: Exclude<FurnitureCategory, 'All'>;
  label: string;
  imageUrl?: string;
  svgVariant?: 'writing-desk';
}> = [
  {
    category: 'Chairs',
    label: 'Chairs',
    imageUrl: CATEGORY_ASSET_URLS.Chairs,
  },
  {
    category: 'Beds',
    label: 'Beds',
    imageUrl: CATEGORY_ASSET_URLS.Beds,
  },
  {
    category: 'Tables',
    label: 'Tables',
    imageUrl: CATEGORY_ASSET_URLS.Tables,
  },
  {
    category: 'Sofas',
    label: 'Sofas',
    imageUrl: CATEGORY_ASSET_URLS.Sofas,
  },
  {
    category: 'Storage',
    label: 'Storage',
    imageUrl: CATEGORY_ASSET_URLS.Storage,
  },
  {
    category: 'Desks',
    label: 'Desks',
    svgVariant: 'writing-desk',
  },
];

export function CategoryStrip({ activeCategory, onSelectCategory }: CategoryStripProps) {
  const deskSpecies = getSpeciesById('narra');

  return (
    <section
      id="category-strip"
      aria-labelledby="shop-by-category-heading"
      className="scroll-mt-24 mx-auto max-w-7xl px-4 pt-10 pb-2 sm:px-6 sm:pt-14 sm:pb-4"
    >
      <div className="reveal-up flex flex-wrap items-center gap-x-4 gap-y-2">
        <div>
          <span className="font-mono text-[10px] tracking-[0.22em] text-[#4F2117] uppercase">
            Architectural Silhouettes
          </span>
          <h2
            id="shop-by-category-heading"
            className="mt-1 font-display text-3xl font-medium tracking-tight text-[#241714] sm:whitespace-nowrap sm:text-4xl"
          >
            Shop by Category
          </h2>
        </div>
        <span aria-hidden="true" className="hidden h-px flex-1 bg-[#241714]/14 sm:block" />
        <button
          type="button"
          onClick={() => onSelectCategory('All')}
          className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold tracking-wider text-[#241714] uppercase transition-colors hover:text-[#4F2117] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>View All</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="reveal-up no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
        {CATEGORY_CARDS.map((card) => {
          const isSelected = activeCategory === card.category;
          return (
            <button
              key={card.category}
              type="button"
              onClick={() => onSelectCategory(card.category)}
              aria-pressed={isSelected}
              className="group flex w-28 shrink-0 snap-start flex-col items-center text-center sm:w-auto cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F2117]"
            >
              <div
                className={`aspect-square w-full overflow-hidden rounded-2xl border bg-[#EFE7D8] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[0_14px_30px_rgba(36,23,20,0.12)] ${
                  isSelected
                    ? 'border-[#4F2117] ring-2 ring-[#4F2117]/30'
                    : 'border-[#241714]/14 group-hover:border-[#4F2117]/60'
                }`}
              >
                {card.imageUrl ? (
                  <SafeImage
                    src={card.imageUrl}
                    fallbackLabel={card.label}
                    alt={`${card.label} category furniture`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <ProductVisual
                    name="Writing Desk"
                    svgVariant={card.svgVariant}
                    species={deskSpecies}
                    className="h-full w-full"
                  />
                )}
              </div>
              <span
                className={`mt-2 text-sm font-medium transition-colors sm:mt-2.5 ${
                  isSelected
                    ? 'font-semibold text-[#4F2117]'
                    : 'text-[#241714] group-hover:text-[#4F2117]'
                }`}
              >
                {card.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
