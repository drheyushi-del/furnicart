import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trees,
  Truck,
  X,
} from 'lucide-react';
import {
  PRODUCTS,
  TREE_SPECIES,
  calculateVariantPrice,
  formatPeso,
  getSpeciesById,
  type FurnitureProduct,
  type TreeSpecies,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import {
  CAMERA_PRESETS,
  HERO_3D_SHOWCASE_ITEMS,
  SCROLL_STORY_ACTS,
  computeScrollStoryState,
  getExplodedLayersForKind,
  resolveFurniture3DKind,
  type CameraPresetId,
} from '../shared/studio3d.ts';
import type { Furniture3DCanvasHandle } from './Furniture3DCanvas.tsx';

const LazyFurniture3DCanvas = lazy(() =>
  import('./Furniture3DCanvas.tsx').then((m) => ({ default: m.Furniture3DCanvas }))
);

interface HeroProps {
  products: FurnitureProduct[];
  treeSpecies?: TreeSpecies[];
  modalOpen: boolean;
  selectedSpecies: TreeSpeciesId;
  onSelectSpecies: (speciesId: TreeSpeciesId) => void;
  onBrowseCatalog: () => void;
  onConfigureShop?: () => void;
  onExploreSpecies: () => void;
  onInspectShowcasePiece: (product: FurnitureProduct, speciesId: TreeSpeciesId) => void;
}

export function Hero({
  products,
  treeSpecies = TREE_SPECIES,
  modalOpen,
  selectedSpecies,
  onSelectSpecies,
  onBrowseCatalog,
  onConfigureShop,
  onExploreSpecies,
  onInspectShowcasePiece,
}: HeroProps) {
  const [selectedShowcaseIndex, setSelectedShowcaseIndex] = useState(0);
  const [explodePercent, setExplodePercent] = useState(0);
  const [scrollSyncEnabled, setScrollSyncEnabled] = useState(true);
  const [activeActIndex, setActiveActIndex] = useState<0 | 1 | 2 | 3>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('three-quarter');
  const [autoRotate, setAutoRotate] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const hudExplodeRef = useRef<HTMLSpanElement | null>(null);
  const explodeInputRef = useRef<HTMLInputElement | null>(null);
  const explodeValueRef = useRef<HTMLSpanElement | null>(null);
  const canvasRef = useRef<Furniture3DCanvasHandle | null>(null);
  const scrollSyncRef = useRef(scrollSyncEnabled);
  const lastActRef = useRef<0 | 1 | 2 | 3>(0);
  const latestScrollPctRef = useRef(0);

  useEffect(() => {
    scrollSyncRef.current = scrollSyncEnabled;
  }, [scrollSyncEnabled]);

  const activeShowcase = HERO_3D_SHOWCASE_ITEMS[selectedShowcaseIndex] ?? HERO_3D_SHOWCASE_ITEMS[0];

  const activeProduct = useMemo(() => {
    return (
      products.find((p) => p.id === activeShowcase.productId) ??
      PRODUCTS.find((p) => p.id === activeShowcase.productId) ??
      PRODUCTS[0]
    );
  }, [products, activeShowcase.productId]);

  const activeKind = useMemo(() => resolveFurniture3DKind(activeProduct), [activeProduct]);
  const activeSpeciesObj = getSpeciesById(selectedSpecies, treeSpecies);
  const activePrice = calculateVariantPrice(activeProduct.basePrice, selectedSpecies, treeSpecies);
  const layerNames = useMemo(() => getExplodedLayersForKind(activeKind), [activeKind]);

  const syncStageFromScroll = useCallback(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;

    const rect = trackEl.getBoundingClientRect();
    const headerOffset = 64;
    const stickyHeight = Math.max(window.innerHeight - headerOffset, 1);
    const totalScrollable = Math.max(trackEl.offsetHeight - stickyHeight, 1);
    const scrolled = Math.min(Math.max(headerOffset - rect.top, 0), totalScrollable);
    const progress = scrolled / totalScrollable;

    if (railFillRef.current) {
      railFillRef.current.style.transform = `scaleY(${Math.max(0.03, progress).toFixed(4)})`;
    }

    const story = computeScrollStoryState(progress);

    if (story.activeActIndex !== lastActRef.current) {
      lastActRef.current = story.activeActIndex;
      setActiveActIndex(story.activeActIndex);
    }

    if (scrollSyncRef.current) {
      canvasRef.current?.setScrollPose(
        story.explodeFactor,
        story.turntableYaw,
        story.elevationOffset
      );
      const pctNum = story.explodeFactor * 100;
      const roundedPct = Math.round(pctNum);
      latestScrollPctRef.current = roundedPct;

      if (hudExplodeRef.current) {
        hudExplodeRef.current.textContent = `${pctNum.toFixed(1)}%`;
      }
      if (explodeInputRef.current) {
        explodeInputRef.current.value = String(roundedPct);
      }
      if (explodeValueRef.current) {
        explodeValueRef.current.textContent = `${roundedPct}%`;
      }
    }
  }, []);

  useEffect(() => {
    let rafPending = false;
    const onScroll = () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        syncStageFromScroll();
      });
    };

    syncStageFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [syncStageFromScroll]);

  const handleJumpToAct = (targetProgress: number) => {
    const trackEl = trackRef.current;
    if (!trackEl) return;
    setScrollSyncEnabled(true);
    scrollSyncRef.current = true;

    const headerOffset = 64;
    const trackTop = window.scrollY + trackEl.getBoundingClientRect().top;
    const stickyHeight = Math.max(window.innerHeight - headerOffset, 1);
    const totalScrollable = Math.max(trackEl.offsetHeight - stickyHeight, 1);
    const targetY = Math.round(trackTop - headerOffset + targetProgress * totalScrollable);
    window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
  };

  const handleResumeScrollSync = () => {
    setScrollSyncEnabled(true);
    scrollSyncRef.current = true;
    syncStageFromScroll();
  };

  const handleManualExplodeChange = (nextPct: number) => {
    setScrollSyncEnabled(false);
    scrollSyncRef.current = false;
    setExplodePercent(nextPct);
    if (hudExplodeRef.current) {
      hudExplodeRef.current.textContent = `${nextPct.toFixed(1)}%`;
    }
  };

  const handleSelectShowcase = (idx: number) => {
    const nextItem = HERO_3D_SHOWCASE_ITEMS[idx] ?? HERO_3D_SHOWCASE_ITEMS[0];
    setSelectedShowcaseIndex(idx);
    onSelectSpecies(nextItem.defaultSpecies);
  };

  return (
    <section id="top" className="relative bg-[#F7F3EA]">
      {/* 4-Stage Sticky Scroll-Scrubbed 3D Joinery Stage (Warm Parchment / Roasted Espresso / Deep Mahogany) */}
      <div
        ref={trackRef}
        id="scrub-stage"
        data-testid="hero-scrollytelling-track"
        className="relative h-[280vh] w-full bg-[#F7F3EA] lg:h-[340vh]"
      >
        <div
          id="sticky-viewport"
          className="sticky top-16 flex h-[calc(100svh-4rem)] min-h-[560px] w-full flex-col justify-between overflow-hidden pt-3 pb-20 sm:pt-5 md:block md:py-0"
        >
          {/* Architectural Parchment Drafting Grid Layer (echoing the woodcut seal sheet) */}
          <div
            aria-hidden="true"
            className="atelier-draft-grid pointer-events-none absolute inset-0"
            style={{
              maskImage:
                'radial-gradient(ellipse 84% 78% at 58% 48%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 55%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 84% 78% at 58% 48%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 55%, transparent 100%)',
            }}
          />

          {/* Subtle Radial Warm Parchment & Chestnut Studio Vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 60% 48%, rgba(143, 94, 81, 0.08) 0%, rgba(247, 243, 234, 0.2) 58%, rgba(232, 221, 202, 0.72) 100%)',
            }}
          />

          {/* Interactive 3D WebGL Viewport */}
          <div
            data-testid="hero-3d-stage"
            className="relative z-10 h-[25svh] min-h-[165px] w-full shrink-0 md:absolute md:inset-y-0 md:right-0 md:left-[18%] md:h-full md:w-[82%]"
          >
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center">
                  <div className="rounded-full border border-[#4F2117]/15 bg-[#FBF8F1]/90 px-4 py-2 font-mono text-[11px] tracking-widest text-[#4F2117] uppercase">
                    Loading 3D Timber Stage...
                  </div>
                </div>
              }
            >
              <LazyFurniture3DCanvas
                ref={canvasRef}
                kind={activeKind}
                speciesId={selectedSpecies}
                species={activeSpeciesObj}
                explodeFactor={scrollSyncEnabled ? undefined : explodePercent / 100}
                cameraPreset={cameraPreset}
                autoRotate={autoRotate}
                stageTheme="ivory"
                paused={modalOpen}
                ariaLabel={`Interactive 3D view of ${activeProduct.name} crafted in ${activeSpeciesObj.name}`}
              />
            </Suspense>
          </div>

          {/* Transparent Floating Stage Telemetry (Layers, Dimensions, Price, Expansion & Specimen) */}
          <div
            data-testid="hero-transparent-hud"
            className="pointer-events-none hidden sm:flex absolute right-6 top-4 z-20 items-center gap-4 bg-transparent px-1 py-1 font-mono text-[11px] lg:right-10 lg:top-5"
          >
            <div className="hidden text-right lg:block">
              <span className="block text-[9px] tracking-[0.2em] text-[#241714]/50 uppercase">
                4 Timber Layers
              </span>
              <span className="font-semibold text-[#241714] tabular-nums">
                {activeProduct.dimensions} · {formatPeso(activePrice)}
              </span>
            </div>
            <div className="hidden h-6 w-px bg-[#4F2117]/20 lg:block" aria-hidden="true" />
            <div className="text-right">
              <span className="block text-[9px] tracking-[0.2em] text-[#241714]/50 uppercase">
                Expansion
              </span>
              <span ref={hudExplodeRef} className="font-semibold text-[#4F2117] tabular-nums">
                {scrollSyncEnabled
                  ? `${latestScrollPctRef.current.toFixed(1)}%`
                  : `${explodePercent.toFixed(1)}%`}
              </span>
            </div>
            <div className="h-6 w-px bg-[#4F2117]/20" aria-hidden="true" />
            <div>
              <span className="block text-[9px] tracking-[0.2em] text-[#241714]/50 uppercase">
                Specimen
              </span>
              <span className="font-semibold text-[#241714] uppercase">{activeShowcase.label}</span>
            </div>
          </div>

          {/* Left Vertical Scroll Progress Rail + Stage Jumpers (md+) */}
          <div className="pointer-events-auto absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center gap-2.5 md:flex lg:left-7">
            <span className="font-mono text-[10px] tracking-widest text-[#241714]/50">00</span>
            <div className="relative h-36 w-[2px] overflow-hidden rounded-full bg-[#241714]/14">
              <div
                ref={railFillRef}
                className="h-full w-full origin-top rounded-full bg-[#4F2117] transition-transform duration-75"
                style={{ transform: 'scaleY(0.03)' }}
              />
            </div>
            <span className="font-mono text-[10px] tracking-widest text-[#4F2117]">04</span>
            <div className="mt-1 flex flex-col gap-1.5" role="tablist" aria-label="3D Stage Milestones">
              {SCROLL_STORY_ACTS.map((act) => {
                const active = activeActIndex === act.index;
                return (
                  <button
                    key={act.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Jump to ${act.navLabel}`}
                    title={`${act.stepLabel} · ${act.navLabel}`}
                    onClick={() => handleJumpToAct(act.targetProgress)}
                    className={`h-2.5 w-2.5 rounded-full border transition-all cursor-pointer ${
                      active
                        ? 'scale-125 border-[#4F2117] bg-[#4F2117]'
                        : 'border-[#241714]/35 bg-[#F7F3EA] hover:border-[#4F2117]'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* 4 MILESTONE CALLOUTS */}
          <div className="pointer-events-none relative z-20 mx-auto w-full max-w-7xl flex-1 px-4 sm:px-10 md:absolute md:inset-0 md:flex md:items-center md:px-14 lg:px-16">
            {/* MILESTONE 1 (0% – 23%): Hero Headline & Primary CTAs */}
            {activeActIndex === 0 && (
              <div className="atelier-stage-enter pointer-events-auto max-w-md py-1 md:max-w-[440px] md:py-0">
                <div className="mb-3 flex items-center gap-3 sm:mb-4">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.22em] text-[#4F2117] uppercase sm:text-[11px]">
                    {SCROLL_STORY_ACTS[0].kicker}
                  </span>
                  <span aria-hidden="true" className="h-px w-10 bg-[#4F2117]/30" />
                </div>

                <h1
                  className="font-display text-4xl leading-[0.94] font-medium tracking-tight text-[#241714] sm:text-5xl lg:text-[68px]"
                  style={{ textWrap: 'balance' }}
                >
                  {activeShowcase.label}.
                  <span className="mt-1 block font-normal italic text-[#4F2117]">
                    Dissected in 3D.
                  </span>
                </h1>

                <p className="mt-3 max-w-sm text-xs leading-relaxed font-light text-[#241714]/76 sm:mt-4 sm:text-[15px]">
                  {SCROLL_STORY_ACTS[0].description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3">
                  <button
                    type="button"
                    onClick={onBrowseCatalog}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#4F2117] px-5.5 py-2.5 text-xs font-semibold tracking-wide text-[#F7F3EA] shadow-lg shadow-[#4F2117]/22 transition-colors hover:bg-[#3B170F] whitespace-nowrap cursor-pointer"
                  >
                    <span>Explore Collection</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onExploreSpecies}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-4.5 py-2.5 text-xs font-semibold text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] whitespace-nowrap cursor-pointer"
                  >
                    <span>Wood Species</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleJumpToAct(SCROLL_STORY_ACTS[1].targetProgress)}
                  className="mt-4 hidden items-center gap-3 font-mono text-[11px] tracking-[0.18em] text-[#241714]/72 uppercase transition-colors hover:text-[#4F2117] sm:inline-flex cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#4F2117]/45 text-[#4F2117]">
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>Scroll to Explode Architecture</span>
                </button>
              </div>
            )}

            {/* MILESTONE 2 (23% – 53%): Solid Mindanaon Hardwood & Joinery */}
            {activeActIndex === 1 && (
              <div className="atelier-stage-enter pointer-events-auto flex w-full justify-start">
                <div className="atelier-hud max-w-md rounded-3xl p-5 sm:p-8">
                  <div className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-[0.2em] text-[#4F2117] uppercase">
                    <span>{SCROLL_STORY_ACTS[1].kicker}</span>
                    <span className="text-[#8F5E51]">{SCROLL_STORY_ACTS[1].frameLabel}</span>
                  </div>
                  <h2 className="font-display text-2xl leading-tight font-medium text-[#241714] sm:text-4xl">
                    {SCROLL_STORY_ACTS[1].headline}
                  </h2>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#241714]/75 sm:mt-3 sm:text-sm">
                    {SCROLL_STORY_ACTS[1].description}
                  </p>
                  <div className="mt-3 hidden grid-cols-2 gap-1.5 font-mono text-[10px] text-[#241714]/80 sm:grid">
                    {layerNames.map((layer) => (
                      <span key={layer} className="truncate">
                        {layer}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3.5 grid grid-cols-2 gap-3 border-t border-[#241714]/12 pt-3 font-mono text-[11px] sm:mt-4 sm:pt-4">
                    <div>
                      <span className="block text-[9px] text-[#241714]/50 uppercase">
                        Janka Hardness
                      </span>
                      <span className="font-semibold text-[#241714] tabular-nums">
                        {activeSpeciesObj.hardnessLbf.toLocaleString()} lbf
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] text-[#241714]/50 uppercase">
                        Active Timber
                      </span>
                      <span className="font-semibold text-[#4F2117]">{activeSpeciesObj.name}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MILESTONE 3 (53% – 83%): Tactile Core & Brass Hardware */}
            {activeActIndex === 2 && (
              <div className="atelier-stage-enter pointer-events-auto flex w-full justify-end">
                <div className="atelier-hud max-w-md rounded-3xl p-5 text-left sm:p-8">
                  <div className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-[0.2em] text-[#4F2117] uppercase">
                    <span>{SCROLL_STORY_ACTS[2].kicker}</span>
                    <span className="text-[#8F5E51]">{SCROLL_STORY_ACTS[2].frameLabel}</span>
                  </div>
                  <h2 className="font-display text-2xl leading-tight font-medium text-[#241714] sm:text-4xl">
                    {SCROLL_STORY_ACTS[2].headline}
                  </h2>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#241714]/75 sm:mt-3 sm:text-sm">
                    {SCROLL_STORY_ACTS[2].description}
                  </p>
                  <div className="mt-3.5 grid grid-cols-2 gap-3 border-t border-[#241714]/12 pt-3 font-mono text-[11px] sm:mt-4 sm:pt-4">
                    <div>
                      <span className="block text-[9px] text-[#241714]/50 uppercase">
                        Weave Pattern
                      </span>
                      <span className="font-semibold text-[#241714]">Octagonal Solihiya</span>
                    </div>
                    <div>
                      <span className="block text-[9px] text-[#241714]/50 uppercase">
                        Hardware Alloy
                      </span>
                      <span className="font-semibold text-[#4F2117]">C36000 Brushed Brass</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MILESTONE 4 (83% – 100%): Full Exploded Architecture + Spec Telemetry */}
            {activeActIndex === 3 && (
              <div className="atelier-stage-enter pointer-events-auto flex w-full flex-col items-start justify-between gap-3 md:mt-auto md:mb-24 md:flex-row md:items-end">
                <div className="atelier-hud max-w-lg rounded-3xl border border-[#4F2117]/30 p-5 sm:p-7">
                  <div className="mb-1.5 flex items-center gap-3 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#4F2117] uppercase">
                    <span>{SCROLL_STORY_ACTS[3].kicker}</span>
                    <span aria-hidden="true" className="h-px w-8 bg-[#4F2117]/30" />
                  </div>
                  <h2 className="font-display text-2xl leading-tight font-medium text-[#241714] sm:text-4xl">
                    {SCROLL_STORY_ACTS[3].headline}
                  </h2>
                  <p className="mt-2 text-xs text-[#241714]/75 sm:text-sm">
                    {SCROLL_STORY_ACTS[3].description}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onConfigureShop ?? onBrowseCatalog}
                      className="rounded-full bg-[#4F2117] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#F7F3EA] shadow-lg shadow-[#4F2117]/22 transition-colors hover:bg-[#3B170F] cursor-pointer"
                    >
                      Configure & Shop Collection ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToAct(0)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#241714]/15 bg-[#FBF8F1] px-4 py-2.5 font-mono text-xs text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reassemble (0%)</span>
                    </button>
                  </div>
                </div>

                {/* Exploded Spec Telemetry Card */}
                <div className="atelier-hud hidden shrink-0 grid-cols-3 gap-4 rounded-2xl p-4 font-mono text-[11px] sm:grid">
                  <div>
                    <span className="block text-[9px] text-[#241714]/50 uppercase">Modules</span>
                    <span className="font-semibold text-[#241714]">4 Timber Layers</span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-[#241714]/50 uppercase">Dimensions</span>
                    <span className="font-semibold text-[#241714]">{activeProduct.dimensions}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-[#241714]/50 uppercase">
                      {activeSpeciesObj.name} Price
                    </span>
                    <span className="font-semibold text-[#4F2117] tabular-nums">
                      {formatPeso(activePrice)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Collapsible 3D Studio Control Panel (Piece Switcher, Explode Slider, Camera Presets) */}
          {studioOpen && (
            <div className="atelier-stage-enter pointer-events-auto absolute bottom-32 left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 rounded-3xl atelier-hud p-4 sm:p-5 lg:bottom-20">
              <div className="flex items-center justify-between gap-2 border-b border-[#241714]/12 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#4F2117] uppercase">
                    3D Studio Controls
                  </span>
                  <span className="font-mono text-[11px] text-[#241714]/60">
                    {activeShowcase.subtitle}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {!scrollSyncEnabled && (
                    <button
                      type="button"
                      onClick={handleResumeScrollSync}
                      className="rounded-full border border-[#4F2117]/40 bg-[#EFE3DC] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#4F2117] hover:bg-[#4F2117] hover:text-[#F7F3EA] cursor-pointer"
                    >
                      Sync Scroll
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAutoRotate((prev) => !prev)}
                    aria-pressed={autoRotate}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      autoRotate
                        ? 'border-[#4F2117] bg-[#4F2117] text-[#F7F3EA]'
                        : 'border-[#241714]/16 bg-[#F7F3EA] text-[#241714]'
                    }`}
                  >
                    <RotateCw className="h-3 w-3" aria-hidden="true" />
                    <span>Orbit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioOpen(false)}
                    aria-label="Close studio controls"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#241714]/15 bg-[#F7F3EA] text-[#241714] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
                {/* 5 Furniture Specimen Tabs */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto sm:col-span-5">
                  {HERO_3D_SHOWCASE_ITEMS.map((item, idx) => {
                    const active = idx === selectedShowcaseIndex;
                    return (
                      <button
                        key={item.productId}
                        type="button"
                        onClick={() => handleSelectShowcase(idx)}
                        aria-pressed={active}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#241714] text-[#F7F3EA]'
                            : 'border border-[#241714]/14 bg-[#F7F3EA] text-[#241714]/75 hover:border-[#4F2117]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Exploded Layers Slider */}
                <div className="sm:col-span-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="hero-explode-slider" className="font-medium text-[#241714]">
                      Explode Joinery
                    </label>
                    <span
                      ref={explodeValueRef}
                      className="font-mono font-semibold text-[#4F2117] tabular-nums"
                    >
                      {scrollSyncEnabled ? latestScrollPctRef.current : explodePercent}%
                    </span>
                  </div>
                  <input
                    ref={explodeInputRef}
                    id="hero-explode-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={scrollSyncEnabled ? latestScrollPctRef.current : explodePercent}
                    onChange={(e) => handleManualExplodeChange(Number(e.target.value))}
                    className="furni-range mt-1 w-full"
                  />
                </div>

                {/* Camera Angle Presets */}
                <div className="flex items-center justify-start gap-1 sm:col-span-4 sm:justify-end">
                  {CAMERA_PRESETS.map((preset) => {
                    const active = cameraPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setCameraPreset(preset.id)}
                        aria-pressed={active}
                        className={`rounded-lg border px-2.5 py-1 text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'border-[#4F2117] bg-[#4F2117] text-[#F7F3EA]'
                            : 'border-[#241714]/14 bg-[#F7F3EA] text-[#241714]/80 hover:border-[#4F2117]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Interactive Timber Species Switcher & Studio Action Bar */}
          <div className="pointer-events-none relative z-30 mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-3 sm:flex-row sm:px-8 md:absolute md:inset-x-0 md:bottom-16 lg:bottom-5">
            {/* Live Philippine Wood-Species Switcher */}
            <div className="atelier-hud pointer-events-auto no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5">
              <span className="hidden px-2.5 font-mono text-[10px] tracking-[0.18em] text-[#241714]/55 uppercase sm:inline">
                Timber
              </span>
              {treeSpecies.map((sp) => {
                const selected = sp.id === selectedSpecies;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => onSelectSpecies(sp.id)}
                    aria-label={`Switch 3D wood to ${sp.name}`}
                    aria-pressed={selected}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all cursor-pointer sm:px-3 sm:py-1.5 ${
                      selected
                        ? 'bg-[#4F2117] text-[#F7F3EA] shadow-md shadow-[#4F2117]/22'
                        : 'text-[#241714]/80 hover:bg-[#241714]/8 hover:text-[#241714]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#241714]/30"
                      style={{ backgroundColor: sp.toneHex }}
                      aria-hidden="true"
                    />
                    <span>{sp.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Studio Controls + Specs + Shop Jump */}
            <div className="atelier-hud pointer-events-auto flex items-center gap-1.5 rounded-full p-1.5">
              <button
                type="button"
                onClick={() => setStudioOpen((prev) => !prev)}
                aria-expanded={studioOpen}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                  studioOpen
                    ? 'bg-[#4F2117] text-[#F7F3EA]'
                    : 'bg-[#241714]/6 text-[#241714] hover:bg-[#241714]/12'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onInspectShowcasePiece(activeProduct, selectedSpecies)}
                className="rounded-full bg-[#241714]/6 px-3 py-1.5 font-mono text-[11px] text-[#241714] transition-colors hover:bg-[#241714]/12 cursor-pointer"
              >
                Specs & Reviews
              </button>
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="rounded-full bg-[#241714] px-4 py-1.5 text-xs font-semibold text-[#F7F3EA] transition-colors hover:bg-[#4F2117] cursor-pointer"
              >
                Shop ↓
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Storefront Guarantee Strip */}
      <div className="relative z-20 border-y border-[#241714]/12 bg-[#EFE7D8]/90">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-y divide-[#241714]/10 sm:grid-cols-4 sm:divide-y-0">
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6">
            <Truck className="h-4 w-4 shrink-0 text-[#4F2117]" strokeWidth={1.8} aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#241714]">Free Freight</p>
              <p className="text-[11px] text-[#241714]/65">Orders Over ₱25,000</p>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6">
            <Trees className="h-4 w-4 shrink-0 text-[#4F2117]" strokeWidth={1.8} aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#241714]">{treeSpecies.length} Verified Woods</p>
              <p className="text-[11px] text-[#241714]/65">Narra, Kamagong & AI Custom</p>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[#4F2117]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[#241714]">PH Gateways</p>
              <p className="text-[11px] text-[#241714]/65">Card, GCash, Bank & COD</p>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6">
            <Sparkles
              className="h-4 w-4 shrink-0 text-[#4F2117]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[#241714]">Interactive 3D</p>
              <p className="text-[11px] text-[#241714]/65">Exploded Timber Joinery</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
