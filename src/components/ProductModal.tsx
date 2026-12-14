import { Suspense, lazy, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Box,
  Check,
  Image as ImageIcon,
  Layers,
  MessageSquarePlus,
  Minus,
  Plus,
  RotateCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  TREE_SPECIES,
  calculateVariantPrice,
  createEmptyRatingSummary,
  formatPeso,
  getRatingBreakdownRows,
  getSpeciesById,
  isSampleDisplayProduct,
  validateProductImageUrl,
  validateProductReviewInput,
  type AuthUser,
  type FurnitureProduct,
  type ProductRatingSummary,
  type ProductReview,
  type TreeSpecies,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import {
  CAMERA_PRESETS,
  getExplodedLayersForKind,
  resolveFurniture3DKind,
  type CameraPresetId,
} from '../shared/studio3d.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { StarRatingDisplay, StarRatingPicker } from './StarRating.tsx';

const LazyFurniture3DCanvas = lazy(() =>
  import('./Furniture3DCanvas.tsx').then((m) => ({ default: m.Furniture3DCanvas }))
);

interface ProductModalProps {
  product: FurnitureProduct | null;
  treeSpecies?: TreeSpecies[];
  initialSpecies: TreeSpeciesId;
  focusReviews?: boolean;
  authUser: AuthUser | null;
  authToken: string | null;
  onClose: () => void;
  onAddToCart: (product: FurnitureProduct, speciesId: TreeSpeciesId, quantity: number) => void;
  onRatingUpdated?: (productId: string, summary: ProductRatingSummary) => void;
}

export function ProductModal({
  product,
  treeSpecies = TREE_SPECIES,
  initialSpecies,
  focusReviews = false,
  authUser,
  authToken,
  onClose,
  onAddToCart,
  onRatingUpdated,
}: ProductModalProps) {
  const [selectedSpecies, setSelectedSpecies] = useState<TreeSpeciesId>(initialSpecies);
  const [quantity, setQuantity] = useState(1);

  const [viewMode, setViewMode] = useState<'3d' | 'photo'>('3d');
  const [explodePercent, setExplodePercent] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('three-quarter');
  const [autoRotate, setAutoRotate] = useState(false);

  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [ratingSummary, setRatingSummary] = useState<ProductRatingSummary>(
    createEmptyRatingSummary()
  );
  const [loadingReviews, setLoadingReviews] = useState(false);

  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSpecies, setReviewSpecies] = useState<TreeSpeciesId | ''>('');
  const [reviewErrors, setReviewErrors] = useState<Record<string, string>>({});
  const [reviewSubmitError, setReviewSubmitError] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSavedMessage, setReviewSavedMessage] = useState('');

  const reviewsSectionRef = useRef<HTMLElement | null>(null);

  const productId = product?.id ?? null;

  useEffect(() => {
    if (!product) return;
    const nextSpecies = product.availableSpecies.includes(initialSpecies)
      ? initialSpecies
      : product.defaultSpecies;
    setSelectedSpecies(nextSpecies);
    setQuantity(1);
    setViewMode('3d');
    setExplodePercent(0);
    setCameraPreset('three-quarter');
    setAutoRotate(false);
    setRatingSummary(product.ratingSummary ?? createEmptyRatingSummary());
    setReviews([]);
    setShowReviewForm(false);
    setReviewRating(5);
    setReviewAuthor(authUser?.fullName ?? '');
    setReviewTitle('');
    setReviewComment('');
    setReviewSpecies(nextSpecies);
    setReviewErrors({});
    setReviewSubmitError('');
    setReviewSavedMessage('');

    let cancelled = false;
    setLoadingReviews(true);
    fetch(`/api/products/${encodeURIComponent(product.id)}/reviews`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { summary?: ProductRatingSummary; reviews?: ProductReview[] } | null) => {
        if (cancelled || !data) return;
        if (data.summary) setRatingSummary(data.summary);
        if (Array.isArray(data.reviews)) setReviews(data.reviews);
      })
      .catch(() => {
        // Keep cached ratingSummary from product if request fails
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });

    if (focusReviews) {
      window.setTimeout(() => {
        reviewsSectionRef.current?.scrollIntoView({ block: 'start' });
      }, 60);
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, initialSpecies, focusReviews, authUser?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  const activeKind = useMemo(
    () => (product ? resolveFurniture3DKind(product) : 'lounge-chair'),
    [product]
  );
  const layerNames = useMemo(() => getExplodedLayersForKind(activeKind), [activeKind]);

  if (!product) return null;

  const activeSpecies = getSpeciesById(selectedSpecies, treeSpecies);
  const unitPrice = calculateVariantPrice(product.basePrice, selectedSpecies, treeSpecies);
  const totalPrice = unitPrice * quantity;
  const isDisplayOnly = isSampleDisplayProduct(product);
  const breakdownRows = getRatingBreakdownRows(ratingSummary);
  const isSellerAccount = authUser?.role === 'seller';
  const hasPhoto = Boolean(validateProductImageUrl(product.imageUrl).normalized);

  const scrollToReviews = () => {
    reviewsSectionRef.current?.scrollIntoView({ block: 'start' });
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    setReviewSubmitError('');
    setReviewSavedMessage('');

    const authorName = authUser ? authUser.fullName : reviewAuthor;
    const speciesVal = reviewSpecies === '' ? undefined : reviewSpecies;

    const validation = validateProductReviewInput(
      {
        authorName,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
        speciesId: speciesVal,
      },
      product.availableSpecies,
      treeSpecies
    );

    if (!validation.valid) {
      setReviewErrors(validation.errors);
      return;
    }

    setReviewErrors({});
    setSubmittingReview(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const res = await fetch(`/api/products/${encodeURIComponent(product.id)}/reviews`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          authorName: authorName.trim(),
          rating: reviewRating,
          title: reviewTitle.trim(),
          comment: reviewComment.trim(),
          speciesId: speciesVal,
        }),
      });

      const data = (await res.json()) as {
        summary?: ProductRatingSummary;
        reviews?: ProductReview[];
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok) {
        if (data.errors) setReviewErrors(data.errors);
        setReviewSubmitError(data.error ?? 'Could not submit your review. Please try again.');
        return;
      }

      if (data.summary) {
        setRatingSummary(data.summary);
        onRatingUpdated?.(product.id, data.summary);
      }
      if (Array.isArray(data.reviews)) {
        setReviews(data.reviews);
      }

      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      setShowReviewForm(false);
      setReviewSavedMessage('Thank you! Your review has been published.');
    } catch {
      setReviewSubmitError('Network error submitting review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#241714]/72 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-[#241714]/15 bg-[#F7F3EA] shadow-2xl sm:max-h-[92vh] sm:rounded-3xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-3.5 top-3.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#241714]/15 bg-[#FBF8F1] text-[#241714] transition-colors hover:bg-[#241714] hover:text-[#F7F3EA] sm:right-4 sm:top-4 sm:h-10 sm:w-10 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Interactive 3D Spatial Inspector Column */}
          <div className="flex flex-col justify-between border-b border-[#241714]/10 bg-[#EFE7D8] p-4 text-[#241714] sm:p-6 lg:col-span-6 lg:border-b-0 lg:border-r lg:p-7">
            <div>
              {/* Top Mode & Orbit Bar */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-full border border-[#241714]/15 bg-[#FBF8F1] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    aria-pressed={viewMode === '3d'}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer ${
                      viewMode === '3d'
                        ? 'bg-[#4F2117] text-[#F7F3EA]'
                        : 'text-[#241714]/70 hover:text-[#241714]'
                    }`}
                  >
                    <Box className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>3D Studio</span>
                  </button>
                  {hasPhoto && (
                    <button
                      type="button"
                      onClick={() => setViewMode('photo')}
                      aria-pressed={viewMode === 'photo'}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer ${
                        viewMode === 'photo'
                          ? 'bg-[#241714] text-[#F7F3EA]'
                          : 'text-[#241714]/70 hover:text-[#241714]'
                      }`}
                    >
                      <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Photo</span>
                    </button>
                  )}
                </div>

                {viewMode === '3d' && (
                  <button
                    type="button"
                    onClick={() => setAutoRotate((prev) => !prev)}
                    aria-pressed={autoRotate}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      autoRotate
                        ? 'border-[#4F2117] bg-[#EFE3DC] text-[#3B170F]'
                        : 'border-[#241714]/15 bg-[#FBF8F1] text-[#241714]/75 hover:text-[#241714]'
                    }`}
                  >
                    <RotateCw className="h-3 w-3" aria-hidden="true" />
                    <span>Auto-Orbit</span>
                  </button>
                )}
              </div>

              {/* 3D Canvas or Photo Surface */}
              {viewMode === '3d' ? (
                <div
                  data-testid="modal-3d-viewer"
                  className="overflow-hidden rounded-2xl border border-[#241714]/12 bg-[#F7F3EA]"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 44%, rgba(143, 94, 81, 0.14), transparent 70%)',
                  }}
                >
                  <div className="h-[250px] w-full sm:h-[290px]">
                    <Suspense
                      fallback={
                        <div className="flex h-full w-full items-center justify-center">
                          <span className="rounded-full border border-[#241714]/14 bg-[#FBF8F1] px-3.5 py-1.5 font-mono text-[11px] text-[#4F2117]">
                            Loading 3D Joinery...
                          </span>
                        </div>
                      }
                    >
                      <LazyFurniture3DCanvas
                        kind={activeKind}
                        speciesId={selectedSpecies}
                        species={activeSpecies}
                        explodeFactor={explodePercent / 100}
                        cameraPreset={cameraPreset}
                        autoRotate={autoRotate}
                        stageTheme="ivory"
                        ariaLabel={`Interactive 3D view of ${product.name} in ${activeSpecies.name}`}
                      />
                    </Suspense>
                  </div>

                  {/* Camera Presets & Explode Joinery Bar */}
                  <div className="border-t border-[#241714]/10 bg-[#FBF8F1] px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#241714]">
                        <Layers className="h-3.5 w-3.5 text-[#4F2117]" aria-hidden="true" />
                        <span>Explode Joinery Layers</span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#4F2117] tabular-nums">
                        {explodePercent}%
                      </span>
                    </div>

                    <input
                      aria-label="Explode joinery layers"
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={explodePercent}
                      onChange={(e) => setExplodePercent(Number(e.target.value))}
                      className="furni-range mt-1.5 w-full"
                    />

                    {explodePercent >= 15 && (
                      <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] font-mono text-[#241714]/70">
                        {layerNames.map((layer) => (
                          <span key={layer} className="truncate">
                            {layer}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#241714]/10 pt-2.5">
                      <span className="font-mono text-[10px] tracking-wider text-[#241714]/55 uppercase">
                        Camera
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {CAMERA_PRESETS.map((preset) => {
                          const active = cameraPreset === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setCameraPreset(preset.id)}
                              aria-pressed={active}
                              className={`rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#4F2117] bg-[#4F2117] text-[#F7F3EA]'
                                  : 'border-[#241714]/12 bg-[#F7F3EA] text-[#241714]/75 hover:border-[#241714]/35 hover:text-[#241714]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <ProductVisual
                  name={product.name}
                  imageUrl={product.imageUrl}
                  svgVariant={product.svgVariant}
                  species={activeSpecies}
                  className="aspect-[4/3] w-full rounded-2xl border border-[#241714]/12"
                />
              )}
            </div>

            <div className="mt-4 rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4">
              <div className="flex items-center gap-3">
                <span
                  className="h-8 w-8 shrink-0 rounded-full border border-[#241714]/25"
                  style={{ backgroundColor: activeSpecies.toneHex }}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-[#241714]">
                    {activeSpecies.name}{' '}
                    <span className="font-normal italic text-[#241714]/65">
                      ({activeSpecies.botanical})
                    </span>
                  </p>
                  <p className="text-xs text-[#241714]/65">
                    Origin: {activeSpecies.origin} · Janka {activeSpecies.hardnessLbf.toLocaleString()} lbf
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-[#241714]/80">
                {activeSpecies.grainNote}
              </p>
            </div>
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="flex flex-col justify-between p-4 sm:p-6 lg:col-span-6 lg:p-8">
            <div>
              <p className="font-mono text-xs font-medium text-[#241714]/60">
                {product.category} <span aria-hidden="true">·</span> {product.sku}
              </p>

              <h2
                id="product-modal-title"
                className="mt-2 font-display text-3xl font-semibold leading-tight text-[#241714]"
              >
                {product.name}
              </h2>

              {/* Aggregated Rating Badge inside ProductModal */}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={scrollToReviews}
                  className="inline-flex items-center gap-2 rounded-full border border-[#241714]/12 bg-[#FBF8F1] px-3 py-1 text-xs transition-colors hover:border-[#4F2117] cursor-pointer"
                >
                  <StarRatingDisplay rating={ratingSummary.averageRating} size="xs" />
                  <span className="font-mono font-semibold text-[#241714] tabular-nums">
                    {ratingSummary.reviewCount > 0
                      ? ratingSummary.averageRating.toFixed(1)
                      : '0.0'}
                  </span>
                  <span className="text-[#241714]/60">
                    ·{' '}
                    {ratingSummary.reviewCount === 0
                      ? 'No reviews yet'
                      : `${ratingSummary.reviewCount} ${ratingSummary.reviewCount === 1 ? 'review' : 'reviews'}`}
                  </span>
                </button>
              </div>

              <div className="mt-3 flex items-baseline gap-3">
                <p className="font-mono text-2xl font-semibold text-[#241714] tabular-nums">
                  {formatPeso(unitPrice)}
                </p>
                <span className="text-xs text-[#241714]/65">
                  {isDisplayOnly
                    ? 'Display Showcase · Not orderable'
                    : `${product.leadTime} · ${product.inStockCount} in stock${product.sellerName ? ` · ${product.sellerName}` : ''}`}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#241714]/80">{product.description}</p>

              <div className="mt-4 grid grid-cols-2 gap-3 border-y border-[#241714]/10 py-3 text-xs">
                <div>
                  <span className="text-[#241714]/60">Dimensions</span>
                  <p className="mt-0.5 font-mono font-medium text-[#241714]">{product.dimensions}</p>
                </div>
                <div>
                  <span className="text-[#241714]/60">Weight</span>
                  <p className="mt-0.5 font-mono font-medium text-[#241714] tabular-nums">
                    {product.weightKg} kg
                  </p>
                </div>
              </div>

              {/* Tree Species Choice */}
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#241714]">
                    Choose Tree Species
                  </span>
                  <span className="text-xs font-medium text-[#4F2117]">
                    {activeSpecies.name}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {product.availableSpecies.map((speciesId) => {
                    const sp = getSpeciesById(speciesId, treeSpecies);
                    const variantPrice = calculateVariantPrice(product.basePrice, speciesId, treeSpecies);
                    const isSelected = selectedSpecies === speciesId;
                    return (
                      <button
                        key={speciesId}
                        type="button"
                        onClick={() => setSelectedSpecies(speciesId)}
                        className={`flex items-center justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#4F2117] bg-[#EFE3DC] ring-1 ring-[#4F2117]'
                            : 'border-[#241714]/12 bg-[#FBF8F1] hover:border-[#241714]/35'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-5 w-5 shrink-0 rounded-full border border-[#241714]/25"
                            style={{ backgroundColor: sp.toneHex }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#241714]">
                              {sp.name}
                            </p>
                            <p className="truncate text-[11px] text-[#241714]/60">{sp.origin}</p>
                          </div>
                        </div>
                        <div className="ml-2 flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-xs font-semibold text-[#241714] tabular-nums">
                            {formatPeso(variantPrice)}
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 text-[#4F2117]" aria-hidden="true" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quantity & Add to Cart (or Sample Display Notice) */}
            {isDisplayOnly ? (
              <div className="mt-6 flex flex-col gap-3 border-t border-[#241714]/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-[#241714]/75">
                  <strong className="font-semibold text-[#241714]">Display Showcase:</strong>{' '}
                  This studio showcase piece is for wood & size reference and cannot be ordered.
                  Browse Seller-published pieces to add to cart and check out.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] shrink-0 rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-5 py-2.5 text-xs font-semibold text-[#241714] hover:border-[#241714] cursor-pointer"
                >
                  Close Showcase
                </button>
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-3 border-t border-[#241714]/10 pt-5 sm:flex-row sm:items-center">
                <div className="flex items-center justify-between rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-2 py-1 sm:w-36">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#241714] hover:bg-[#E4D9C6] sm:h-8 sm:w-8 cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-sm font-semibold text-[#241714] tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.inStockCount, q + 1))}
                    aria-label="Increase quantity"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#241714] hover:bg-[#E4D9C6] sm:h-8 sm:w-8 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.inStockCount <= 0}
                  onClick={() => {
                    onAddToCart(product, selectedSpecies, quantity);
                    onClose();
                  }}
                  className="min-h-[44px] w-full rounded-full bg-[#4F2117] px-5 py-3 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[#3B170F] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap sm:w-auto sm:flex-1 cursor-pointer"
                >
                  Add to Cart · {formatPeso(totalPrice)}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Customer Ratings & Reviews Section */}
        <section
          ref={reviewsSectionRef}
          id="product-reviews-section"
          aria-label="Customer ratings and reviews"
          className="border-t border-[#241714]/12 bg-[#EFE7D8] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 lg:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[#4F2117] uppercase">
                Ratings & Reviews
              </p>
              <h3 className="mt-0.5 font-display text-2xl font-semibold text-[#241714]">
                Piece Feedback for {product.name}
              </h3>
            </div>

            {!isSellerAccount && (
              <button
                type="button"
                onClick={() => {
                  setReviewSavedMessage('');
                  setShowReviewForm((prev) => !prev);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#241714] px-4 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:bg-[#4F2117] whitespace-nowrap cursor-pointer"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showReviewForm ? 'Cancel Review' : 'Write a Review'}</span>
              </button>
            )}
          </div>

          {reviewSavedMessage && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl border border-[#4F2117]/30 bg-[#EFE3DC] px-4 py-3 text-xs font-medium text-[#241714]"
            >
              <Check className="h-4 w-4 text-[#4F2117]" aria-hidden="true" />
              <span>{reviewSavedMessage}</span>
            </div>
          )}

          {isSellerAccount && (
            <p className="mt-3 rounded-xl border border-[#241714]/12 bg-[#FBF8F1] px-4 py-2.5 text-xs text-[#241714]/75">
              Seller accounts manage listings & shipments and cannot submit product reviews.
            </p>
          )}

          {/* Aggregated Rating Summary + 5-Star Breakdown */}
          <div className="mt-5 grid grid-cols-1 gap-6 rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-5 md:grid-cols-12">
            <div className="flex flex-col justify-center md:col-span-4 md:border-r md:border-[#241714]/10 md:pr-6">
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="modal-average-rating"
                  className="font-mono text-4xl font-bold text-[#241714] tabular-nums"
                >
                  {ratingSummary.reviewCount > 0 ? ratingSummary.averageRating.toFixed(1) : '0.0'}
                </span>
                <span className="text-xs font-medium text-[#241714]/60">out of 5</span>
              </div>
              <div className="mt-2">
                <StarRatingDisplay rating={ratingSummary.averageRating} size="md" />
              </div>
              <p className="mt-2 text-xs text-[#241714]/60">
                {ratingSummary.reviewCount === 0
                  ? 'No customer ratings yet'
                  : `Based on ${ratingSummary.reviewCount} ${ratingSummary.reviewCount === 1 ? 'review' : 'reviews'}`}
              </p>
            </div>

            <div className="space-y-2 md:col-span-8 md:pl-2">
              {breakdownRows.map((row) => (
                <div key={row.star} className="flex items-center gap-3 text-xs">
                  <span className="w-9 shrink-0 font-mono font-semibold text-[#241714] tabular-nums">
                    {row.star} ★
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E4D9C6]">
                    <div
                      className="h-full rounded-full bg-[#4F2117] transition-all duration-300"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right font-mono text-[#241714]/60 tabular-nums">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Write a Review Form */}
          {showReviewForm && !isSellerAccount && (
            <form
              onSubmit={handleSubmitReview}
              noValidate
              className="mt-5 space-y-4 rounded-2xl border border-[#4F2117]/35 bg-[#FBF8F1] p-5"
            >
              <p className="font-display text-lg font-semibold text-[#241714]">
                Rate & Review {product.name}
              </p>

              {reviewSubmitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#9e3b2b]/40 bg-[#f9ece8] px-4 py-2.5 text-xs font-medium text-[#241714]"
                >
                  {reviewSubmitError}
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-[#241714]">Your Rating</span>
                <div className="mt-1.5">
                  <StarRatingPicker value={reviewRating} onChange={setReviewRating} />
                </div>
                {reviewErrors.rating && (
                  <p className="mt-1 text-xs text-[#9e3b2b]">{reviewErrors.rating}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {!authUser && (
                  <div>
                    <label
                      htmlFor="review-author-name"
                      className="block text-xs font-medium text-[#241714]"
                    >
                      Your Name
                    </label>
                    <input
                      id="review-author-name"
                      type="text"
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder="Clara Mendoza"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/50 px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                    {reviewErrors.authorName && (
                      <p className="mt-1 text-xs text-[#9e3b2b]">{reviewErrors.authorName}</p>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="review-species-select"
                    className="block text-xs font-medium text-[#241714]"
                  >
                    Wood Species <span className="text-[#241714]/55">(optional)</span>
                  </label>
                  <select
                    id="review-species-select"
                    value={reviewSpecies}
                    onChange={(e) => setReviewSpecies(e.target.value as TreeSpeciesId | '')}
                    className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/50 px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                  >
                    <option value="">General review</option>
                    {product.availableSpecies.map((spId) => {
                      const sp = getSpeciesById(spId, treeSpecies);
                      return (
                        <option key={spId} value={spId}>
                          {sp.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className={authUser ? '' : 'sm:col-span-2'}>
                  <label
                    htmlFor="review-title-input"
                    className="block text-xs font-medium text-[#241714]"
                  >
                    Headline <span className="text-[#241714]/55">(optional)</span>
                  </label>
                  <input
                    id="review-title-input"
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Solid joinery & rich timber grain"
                    className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/50 px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                  />
                  {reviewErrors.title && (
                    <p className="mt-1 text-xs text-[#9e3b2b]">{reviewErrors.title}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-comment-input"
                  className="block text-xs font-medium text-[#241714]"
                >
                  Your Review
                </label>
                <textarea
                  id="review-comment-input"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share how the timber finish, dimensions, and craftsmanship feel in your space..."
                  className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/50 px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                />
                {reviewErrors.comment && (
                  <p className="mt-1 text-xs text-[#9e3b2b]">{reviewErrors.comment}</p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReviewForm(false)}
                  className="rounded-full border border-[#241714]/20 bg-[#F7F3EA] px-4 py-2 text-xs font-semibold text-[#241714] hover:border-[#241714] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="rounded-full bg-[#4F2117] px-5 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:bg-[#3B170F] disabled:opacity-60 cursor-pointer"
                >
                  {submittingReview ? 'Publishing...' : 'Submit Review'}
                </button>
              </div>
            </form>
          )}

          {/* Review Feed */}
          <div className="mt-5">
            {loadingReviews ? (
              <p className="py-6 text-center text-xs text-[#241714]/60">Loading product reviews...</p>
            ) : reviews.length === 0 ? (
              <div className="rounded-2xl border border-[#241714]/10 bg-[#FBF8F1] px-5 py-8 text-center">
                <p className="text-sm font-medium text-[#241714]">No reviews yet for this piece</p>
                <p className="mt-1 text-xs text-[#241714]/60">
                  Be the first to rate the craftsmanship, wood finish, and comfort.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {reviews.map((rev) => (
                  <li
                    key={rev.id}
                    className="rounded-2xl border border-[#241714]/10 bg-[#FBF8F1] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StarRatingDisplay rating={rev.rating} size="xs" />
                        <span className="text-xs font-semibold text-[#241714]">
                          {rev.authorName}
                        </span>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EFE3DC] px-2 py-0.5 text-[10px] font-semibold text-[#3B170F]">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            <span>Verified Buyer</span>
                          </span>
                        )}
                        {rev.speciesName && (
                          <span className="rounded-full border border-[#241714]/12 bg-[#F7F3EA] px-2 py-0.5 text-[10px] font-medium text-[#241714]/75">
                            {rev.speciesName}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-[#241714]/55">
                        {new Date(rev.createdAt).toLocaleDateString('en-PH', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    {rev.title && (
                      <p className="mt-2 text-sm font-semibold text-[#241714]">{rev.title}</p>
                    )}
                    <p className="mt-1 text-xs leading-relaxed text-[#241714]/80">{rev.comment}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
