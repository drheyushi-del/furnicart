import { useEffect, useState } from 'react';
import { Box, Heart, Plus } from 'lucide-react';
import {
  TREE_SPECIES,
  calculateVariantPrice,
  formatPeso,
  getSpeciesById,
  isSampleDisplayProduct,
  type FurnitureProduct,
  type TreeSpecies,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { StarRatingDisplay } from './StarRating.tsx';

interface ProductCardProps {
  product: FurnitureProduct;
  treeSpecies?: TreeSpecies[];
  globalSpeciesFilter: TreeSpeciesId | 'all';
  isSaved: boolean;
  onToggleSaved: (productId: string) => void;
  onInspect: (product: FurnitureProduct, selectedSpecies: TreeSpeciesId, focusReviews?: boolean) => void;
  onQuickAdd: (product: FurnitureProduct, selectedSpecies: TreeSpeciesId) => void;
}

export function ProductCard({
  product,
  treeSpecies = TREE_SPECIES,
  globalSpeciesFilter,
  isSaved,
  onToggleSaved,
  onInspect,
  onQuickAdd,
}: ProductCardProps) {
  const [selectedSpecies, setSelectedSpecies] = useState<TreeSpeciesId>(
    globalSpeciesFilter !== 'all' && product.availableSpecies.includes(globalSpeciesFilter)
      ? globalSpeciesFilter
      : product.defaultSpecies
  );

  useEffect(() => {
    if (globalSpeciesFilter !== 'all' && product.availableSpecies.includes(globalSpeciesFilter)) {
      setSelectedSpecies(globalSpeciesFilter);
    }
  }, [globalSpeciesFilter, product.availableSpecies]);

  const activeSpeciesObj = getSpeciesById(selectedSpecies, treeSpecies);
  const price = calculateVariantPrice(product.basePrice, selectedSpecies, treeSpecies);
  const isDisplayOnly = isSampleDisplayProduct(product);
  const averageRating = product.ratingSummary?.averageRating ?? 0;
  const reviewCount = product.ratingSummary?.reviewCount ?? 0;

  return (
    <article className="atelier-card group flex flex-col overflow-hidden rounded-3xl hover:-translate-y-1">
      {/* 4:3 Image / Architectural Vector Frame with Floating Save Button */}
      <div className="relative overflow-hidden bg-[#EFE7D8]">
        <button
          type="button"
          onClick={() => onInspect(product, selectedSpecies)}
          aria-label={`View details for ${product.name}`}
          className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F2117]"
        >
          <ProductVisual
            name={product.name}
            imageUrl={product.imageUrl}
            svgVariant={product.svgVariant}
            species={activeSpeciesObj}
            className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleSaved(product.id)}
          aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
          aria-pressed={isSaved}
          className={`absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors sm:h-9 sm:w-9 cursor-pointer ${
            isSaved
              ? 'border-[#4F2117] bg-[#4F2117] text-[#F7F3EA]'
              : 'border-[#241714]/15 bg-[#FBF8F1] text-[#241714] hover:border-[#4F2117] hover:text-[#4F2117]'
          }`}
        >
          <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
        <div>
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#241714]/60">
            <span className="truncate">
              {product.category} · {product.dimensions}
            </span>
            <span
              className={`shrink-0 tabular-nums ${
                isDisplayOnly ? 'font-semibold text-[#4F2117]' : ''
              }`}
            >
              {isDisplayOnly
                ? 'Display Showcase'
                : product.inStockCount > 0
                  ? `${product.inStockCount} left`
                  : 'Out of stock'}
            </span>
          </div>

          <h3 className="mt-2 font-display text-2xl font-medium leading-snug text-[#241714]">
            <button
              type="button"
              onClick={() => onInspect(product, selectedSpecies)}
              className="text-left transition-colors hover:text-[#4F2117] cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onInspect(product, selectedSpecies, true)}
              aria-label={
                reviewCount > 0
                  ? `${averageRating.toFixed(1)} out of 5 stars from ${reviewCount} reviews for ${product.name}`
                  : `No reviews yet for ${product.name}. View reviews`
              }
              className="inline-flex min-h-[30px] items-center gap-1.5 text-xs text-[#241714]/75 transition-colors hover:text-[#4F2117] cursor-pointer"
            >
              <StarRatingDisplay rating={averageRating} size="xs" />
              <span className="font-mono font-semibold text-[#241714] tabular-nums">
                {reviewCount > 0 ? averageRating.toFixed(1) : '0.0'}
              </span>
              <span className="text-[#241714]/60">
                ({reviewCount === 0
                  ? 'No reviews yet'
                  : `${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'}`})
              </span>
            </button>
          </div>

          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#241714]/72 sm:text-sm">
            {product.description}
          </p>

          {/* Interactive Philippine Tree Species Swatch Switcher */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[10px] tracking-wider text-[#241714]/55 uppercase">
                Timber
              </span>
              <span className="font-medium text-[#241714]">{activeSpeciesObj.name}</span>
            </div>
            <div
              className="mt-1.5 flex flex-wrap items-center gap-1 sm:mt-2 sm:gap-1.5"
              role="group"
              aria-label={`Choose tree species for ${product.name}`}
            >
              {product.availableSpecies.map((speciesId) => {
                const sp = getSpeciesById(speciesId, treeSpecies);
                const isSelected = selectedSpecies === speciesId;
                return (
                  <button
                    key={speciesId}
                    type="button"
                    onClick={() => setSelectedSpecies(speciesId)}
                    aria-label={`${sp.name} wood for ${product.name}`}
                    aria-pressed={isSelected}
                    title={`${sp.name} (${sp.origin})`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform sm:h-7 sm:w-7 cursor-pointer"
                  >
                    <span
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        isSelected
                          ? 'scale-110 border-[#241714] ring-2 ring-[#4F2117] ring-offset-2 ring-offset-[#F7F3EA]'
                          : 'border-[#241714]/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sp.toneHex }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Price & Actions */}
        <div className="mt-4 flex flex-col gap-3 border-t border-[#241714]/12 pt-3.5 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:pt-4">
          <div className="flex items-baseline justify-between gap-2 sm:block">
            <p className="font-mono text-lg font-semibold text-[#241714] tabular-nums">
              {formatPeso(price)}
            </p>
            <p className="text-[11px] text-[#241714]/60">
              {isDisplayOnly
                ? 'Display showcase · Not orderable'
                : `${product.leadTime}${product.sellerName ? ` · ${product.sellerName}` : ''}`}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onInspect(product, selectedSpecies)}
              aria-label={`Inspect ${product.name} in 3D`}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[#241714]/16 bg-[#FBF8F1] px-3.5 text-xs font-semibold text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] whitespace-nowrap sm:h-9 sm:min-h-0 sm:flex-initial cursor-pointer"
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              <span>3D View</span>
            </button>
            {isDisplayOnly ? (
              <button
                type="button"
                disabled
                aria-label={`${product.name} is a display showcase piece and cannot be ordered`}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full border border-[#241714]/14 bg-[#E4D9C6] px-3.5 text-xs font-semibold text-[#241714]/60 cursor-not-allowed whitespace-nowrap sm:h-9 sm:min-h-0 sm:flex-initial"
              >
                Display Showcase
              </button>
            ) : (
              <button
                type="button"
                disabled={product.inStockCount <= 0}
                onClick={() => onQuickAdd(product, selectedSpecies)}
                aria-label={`Add ${product.name} in ${activeSpeciesObj.name} to cart`}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#4F2117] px-4 text-xs font-semibold text-[#F7F3EA] shadow-md shadow-[#4F2117]/20 transition-colors hover:bg-[#3B170F] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap sm:h-9 sm:min-h-0 sm:flex-initial cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
