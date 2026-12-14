import type {
  FurnitureCategory,
  FurnitureProduct,
  SvgFurnitureVariant,
  TreeSpeciesId,
} from './catalog.ts';

export type Furniture3DKind =
  | 'dining-chair'
  | 'dining-table'
  | 'platform-bed'
  | 'boucle-sofa'
  | 'credenza'
  | 'lounge-chair'
  | 'nightstand'
  | 'writing-desk'
  | 'bookshelf'
  | 'coffee-table'
  | 'bar-stool'
  | 'king-bed';

export type CameraPresetId = 'three-quarter' | 'front' | 'side' | 'top';

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  {
    id: 'three-quarter',
    label: '3/4 View',
    position: [2.95, 1.76, 3.05],
    target: [0, 0.72, 0],
  },
  {
    id: 'front',
    label: 'Front',
    position: [0, 0.95, 2.95],
    target: [0, 0.56, 0],
  },
  {
    id: 'side',
    label: 'Side',
    position: [2.95, 0.95, 0],
    target: [0, 0.56, 0],
  },
  {
    id: 'top',
    label: 'Top',
    position: [0.01, 3.1, 0.65],
    target: [0, 0.48, 0],
  },
];

export function getCameraPreset(id: CameraPresetId): CameraPresetConfig {
  return CAMERA_PRESETS.find((preset) => preset.id === id) ?? CAMERA_PRESETS[0];
}

const PRODUCT_ID_TO_3D_KIND: Record<string, Furniture3DKind> = {
  'prod-kuro-dining-chair': 'dining-chair',
  'prod-sora-dining-table': 'dining-table',
  'prod-komorebi-platform-bed': 'platform-bed',
  'prod-nuvola-boucle-sofa': 'boucle-sofa',
  'prod-kashi-slatted-credenza': 'credenza',
  'prod-atelier-lounge-chair': 'lounge-chair',
  'prod-nori-bedside-nightstand': 'nightstand',
  'prod-line-studio-desk': 'writing-desk',
  'prod-tana-tall-bookshelf': 'bookshelf',
  'prod-monolith-coffee-table': 'coffee-table',
  'prod-hako-counter-stool': 'bar-stool',
  'prod-kyoto-canopy-bed': 'king-bed',
};

export function resolveFurniture3DKind(
  product: Pick<FurnitureProduct, 'id' | 'category' | 'svgVariant' | 'name'>
): Furniture3DKind {
  if (product.id && PRODUCT_ID_TO_3D_KIND[product.id]) {
    return PRODUCT_ID_TO_3D_KIND[product.id];
  }

  const variant: SvgFurnitureVariant | undefined = product.svgVariant;
  if (variant) {
    return variant;
  }

  const nameLower = product.name.toLowerCase();
  if (nameLower.includes('stool')) return 'bar-stool';
  if (nameLower.includes('coffee')) return 'coffee-table';
  if (nameLower.includes('nightstand') || nameLower.includes('bedside')) return 'nightstand';
  if (nameLower.includes('bookcase') || nameLower.includes('bookshelf') || nameLower.includes('shelf')) {
    return 'bookshelf';
  }
  if (nameLower.includes('credenza') || nameLower.includes('sideboard') || nameLower.includes('cabinet')) {
    return 'credenza';
  }
  if (nameLower.includes('king')) return 'king-bed';
  if (nameLower.includes('lounge')) return 'lounge-chair';

  const byCategory: Record<Exclude<FurnitureCategory, 'All'>, Furniture3DKind> = {
    Chairs: 'lounge-chair',
    Beds: 'platform-bed',
    Tables: 'dining-table',
    Sofas: 'boucle-sofa',
    Storage: 'credenza',
    Desks: 'writing-desk',
  };

  return byCategory[product.category] ?? 'lounge-chair';
}

export function getExplodedLayersForKind(kind: Furniture3DKind): string[] {
  switch (kind) {
    case 'dining-chair':
      return ['01. Steam-Bent Backrest', '02. Woven Cord Seat', '03. Timber Apron', '04. Tapered Legs'];
    case 'lounge-chair':
      return ['01. Wool Boucle Cushions', '02. Paddle Armrests', '03. Brass Joinery Pins', '04. Angled Timber Frame'];
    case 'dining-table':
      return ['01. Ceramic Centerpiece', '02. Solid Timber Planks', '03. Recessed Apron Rail', '04. Splayed Legs'];
    case 'coffee-table':
      return ['01. Tabletop Accent', '02. Thick Timber Slab', '03. Mortise Stretchers', '04. Twin Plinth Base'];
    case 'platform-bed':
    case 'king-bed':
      return ['01. Linen Mattress & Pillows', '02. Plank Headboard', '03. Floating Side Rails', '04. Recessed Plinth'];
    case 'boucle-sofa':
      return ['01. Boucle Back & Seat Cushions', '02. Timber Rail & Armrests', '03. Center Support Beam', '04. Matte Black Legs'];
    case 'credenza':
      return ['01. Sculptural Top Accent', '02. Tambour Slatted Doors', '03. Solid Timber Carcass', '04. Steel Plinth Frame'];
    case 'nightstand':
      return ['01. Ceramic Bedside Lamp', '02. Soft-Close Drawer', '03. Rounded Timber Case', '04. Tapered Base'];
    case 'writing-desk':
      return ['01. Desk Folio & Accent', '02. Solid Slab Top', '03. Dual Under-Mount Drawers', '04. A-Frame Legs'];
    case 'bookshelf':
      return ['01. Brass Lock Pins', '02. Chamfered Timber Shelves', '03. Studio Books & Objects', '04. Vertical Uprights'];
    case 'bar-stool':
      return ['01. Dished Saddle Seat', '02. Brass Tenon Wedges', '03. Matte Steel Footrest', '04. Splayed Timber Legs'];
  }
}

export interface HeroShowcaseItem {
  productId: string;
  label: string;
  subtitle: string;
  defaultSpecies: TreeSpeciesId;
}

export const HERO_3D_SHOWCASE_ITEMS: HeroShowcaseItem[] = [
  {
    productId: 'prod-atelier-lounge-chair',
    label: 'Lounge Chair',
    subtitle: 'Soraia Sculpted Timber',
    defaultSpecies: 'narra',
  },
  {
    productId: 'prod-nuvola-boucle-sofa',
    label: 'Boucle Sofa',
    subtitle: 'Nuvola 3-Seater',
    defaultSpecies: 'acacia',
  },
  {
    productId: 'prod-sora-dining-table',
    label: 'Dining Table',
    subtitle: 'Sora 6-Seater Slab',
    defaultSpecies: 'kamagong',
  },
  {
    productId: 'prod-komorebi-platform-bed',
    label: 'Platform Bed',
    subtitle: 'Komorebi Low Plinth',
    defaultSpecies: 'molave',
  },
  {
    productId: 'prod-kashi-slatted-credenza',
    label: 'Credenza',
    subtitle: 'Kashi Tambour Console',
    defaultSpecies: 'tanguile',
  },
];

export type ScrollStoryActId = 'silhouette' | 'chassis' | 'tactile' | 'exploded';

export interface ScrollStoryAct {
  id: ScrollStoryActId;
  index: 0 | 1 | 2 | 3;
  stepLabel: string;
  navLabel: string;
  kicker: string;
  frameLabel: string;
  headline: string;
  description: string;
  targetProgress: number;
}

export const SCROLL_STORY_ACTS: ScrollStoryAct[] = [
  {
    id: 'silhouette',
    index: 0,
    stepLabel: '01',
    navLabel: 'Silhouette',
    kicker: 'Caraga Architectural Series · 01',
    frameLabel: 'Frame 001',
    headline: 'Solid Timber. Dissected in 3D.',
    description:
      'Scroll downward to scrub through 180 precision joinery frames—revealing hand-mortised Mindanaon hardwood, woven solihiya cane, and turned brass hardware.',
    targetProgress: 0.02,
  },
  {
    id: 'chassis',
    index: 1,
    stepLabel: '02',
    navLabel: 'Chassis',
    kicker: 'Stage 02 · Structural Chassis',
    frameLabel: 'Frame 050',
    headline: 'Solid Mindanaon Hardwood & Mortise Joinery',
    description:
      'Kiln-dried to 8% moisture equilibrium in Butuan City. Five-axis CNC-milled haunched tenons interlock at 0.05mm tolerance without exposed steel screws.',
    targetProgress: 0.34,
  },
  {
    id: 'tactile',
    index: 2,
    stepLabel: '03',
    navLabel: 'Tactile Core',
    kicker: 'Stage 03 · Tactile Core',
    frameLabel: 'Frame 105',
    headline: 'Hand-Woven Solihiya & Turned Brass Pins',
    description:
      'Sun-cured Palawan rattan lattice tensioned inside a sculpted timber frame, anchored by solid brushed brass dowels and full-grain saddle cushions.',
    targetProgress: 0.66,
  },
  {
    id: 'exploded',
    index: 3,
    stepLabel: '04',
    navLabel: 'Exploded 100%',
    kicker: 'Stage 04 · Full Exploded Architecture (100%)',
    frameLabel: 'Frame 180',
    headline: 'Precision Sub-Assemblies. Zero Compromise.',
    description:
      'Every component is individually numbered, hand-sanded to 600-grit, and serviceable for generations.',
    targetProgress: 0.94,
  },
];

export interface ScrollStoryState {
  progress: number;
  frameIndex: number;
  activeActIndex: 0 | 1 | 2 | 3;
  explodeFactor: number;
  turntableYaw: number;
  elevationOffset: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Pure scrollytelling timeline calculator mapping normalized scroll progress (0..1)
 * to 180-frame index, active 4-stage milestone, exploded joinery factor (0..1), and 3D turntable yaw.
 */
export function computeScrollStoryState(rawProgress: number): ScrollStoryState {
  const progress = clamp01(rawProgress);
  const frameIndex = Math.min(180, Math.max(1, Math.round(progress * 179) + 1));

  let activeActIndex: 0 | 1 | 2 | 3 = 0;
  if (progress >= 0.83) {
    activeActIndex = 3;
  } else if (progress >= 0.53) {
    activeActIndex = 2;
  } else if (progress >= 0.23) {
    activeActIndex = 1;
  }

  // Progressive 4-stage explode curve (0.00 -> 1.00):
  // 0.00 -> 0.16 : assembled hero silhouette (0.00)
  // 0.16 -> 0.50 : Stage 2 structural chassis opens (0.00 -> 0.45)
  // 0.50 -> 0.80 : Stage 3 tactile cushions & pins lift (0.45 -> 0.86)
  // 0.80 -> 0.92 : Stage 4 full exploded architecture (0.86 -> 1.00)
  // 0.92 -> 1.00 : holds cleanly at 1.00 for inspection
  let explodeFactor = 0;
  if (progress <= 0.16) {
    explodeFactor = 0;
  } else if (progress <= 0.5) {
    const t = smoothstep01((progress - 0.16) / (0.5 - 0.16));
    explodeFactor = t * 0.45;
  } else if (progress <= 0.8) {
    const t = smoothstep01((progress - 0.5) / (0.8 - 0.5));
    explodeFactor = 0.45 + t * 0.41;
  } else if (progress <= 0.92) {
    const t = smoothstep01((progress - 0.8) / (0.92 - 0.8));
    explodeFactor = 0.86 + t * 0.14;
  } else {
    explodeFactor = 1;
  }

  // Smooth orbital sweep (~205 deg) across the 4 scroll milestones
  const turntableYaw = smoothstep01(progress) * (Math.PI * 1.14);

  // Subtle architectural buoyancy while exploded
  const elevationOffset = explodeFactor * 0.04;

  return {
    progress,
    frameIndex,
    activeActIndex,
    explodeFactor: Math.round(explodeFactor * 1000) / 1000,
    turntableYaw: Math.round(turntableYaw * 1000) / 1000,
    elevationOffset: Math.round(elevationOffset * 1000) / 1000,
  };
}


