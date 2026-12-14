export type FurnitureCategory =
  | 'All'
  | 'Chairs'
  | 'Beds'
  | 'Tables'
  | 'Sofas'
  | 'Storage'
  | 'Desks';

export type BuiltinTreeSpeciesId =
  | 'narra'
  | 'molave'
  | 'kamagong'
  | 'yakal'
  | 'tanguile'
  | 'acacia'
  | 'gmelina'
  | 'kawayan';

export type TreeSpeciesId = string;

export type SortOption = 'featured' | 'rating-desc' | 'price-asc' | 'price-desc' | 'name-asc';

export type PaymentMethod = 'card' | 'ewallet' | 'bank_transfer' | 'cod';

export type SvgFurnitureVariant =
  | 'lounge-chair'
  | 'nightstand'
  | 'writing-desk'
  | 'bookshelf'
  | 'coffee-table'
  | 'bar-stool';

export interface TreeSpecies {
  id: TreeSpeciesId;
  name: string;
  botanical: string;
  origin: string;
  toneHex: string;
  grainHex: string;
  hardnessLbf: number;
  grainNote: string;
  priceMultiplier: number;
  aiVerified?: boolean;
  confidencePercent?: number;
  isCustom?: boolean;
  addedBySellerId?: string;
  addedByShopName?: string;
  verifiedAt?: string;
}

export interface AiSpeciesScanResult {
  predictedSpecies: string;
  scientificName: string;
  confidencePercent: number;
  suggestedToneHex: string;
  suggestedGrainHex: string;
  suggestedOrigin: string;
  estimatedHardnessLbf: number;
  hardnessAndGrainNotes: string;
  reasoning: string;
  isUnidentified: boolean;
  verified: boolean;
  verificationToken?: string;
  scannedAt?: string;
}

export interface CustomSpeciesInput {
  name: string;
  botanical: string;
  origin: string;
  toneHex: string;
  grainHex?: string;
  hardnessLbf: number;
  grainNote: string;
  priceMultiplier: number;
  verificationToken?: string;
}

export interface FurnitureProduct {
  id: string;
  sku: string;
  name: string;
  category: Exclude<FurnitureCategory, 'All'>;
  basePrice: number;
  dimensions: string;
  weightKg: number;
  description: string;
  defaultSpecies: TreeSpeciesId;
  availableSpecies: TreeSpeciesId[];
  imageUrl?: string;
  svgVariant?: SvgFurnitureVariant;
  inStockCount: number;
  leadTime: string;
  featuredRank: number;
  sellerId?: string;
  sellerName?: string;
  isShowcase?: boolean;
  is_showcase?: boolean;
  isSampleDisplay?: boolean;
  ratingSummary?: ProductRatingSummary;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorId?: string;
  authorName: string;
  rating: number;
  title?: string;
  comment: string;
  speciesId?: TreeSpeciesId;
  speciesName?: string;
  verifiedPurchase?: boolean;
  createdAt: string;
}

export interface ProductReviewInput {
  authorName: string;
  rating: number;
  title?: string;
  comment: string;
  speciesId?: TreeSpeciesId;
}

export interface ProductRatingSummary {
  averageRating: number;
  reviewCount: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface ProductFilterInput {
  category?: FurnitureCategory;
  species?: TreeSpeciesId | 'all';
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  sort?: SortOption;
}

export interface CartItemInput {
  productId: string;
  speciesId: TreeSpeciesId;
  quantity: number;
}

export interface PricedCartItem {
  productId: string;
  sku: string;
  name: string;
  category: Exclude<FurnitureCategory, 'All'>;
  speciesId: TreeSpeciesId;
  speciesName: string;
  speciesToneHex: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl?: string;
  svgVariant?: SvgFurnitureVariant;
  sellerId?: string;
  sellerName?: string;
}

export interface ShopQuoteBreakdown {
  sellerId: string;
  sellerName: string;
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
}

export interface CartQuote {
  items: PricedCartItem[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold: number;
  amountToFreeShipping: number;
  taxAmount: number;
  total: number;
  shopCount?: number;
  shopQuotes?: ShopQuoteBreakdown[];
}

export interface ShippingDetails {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  notes?: string;
}

export interface PaymentInput {
  method: PaymentMethod;
  cardHolder?: string;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvc?: string;
  walletProvider?: 'GCash' | 'Maya' | 'GrabPay';
  walletPhone?: string;
  bankName?: string;
  accountHolder?: string;
  transferReference?: string;
  codConfirmed?: boolean;
}

export interface CheckoutPayload {
  items: CartItemInput[];
  shipping: ShippingDetails;
  payment: PaymentInput;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export type UserRole = 'customer' | 'seller' | 'admin';

export function normalizeUserRole(raw: unknown): UserRole {
  if (raw === 'admin') return 'admin';
  if (raw === 'seller') return 'seller';
  return 'customer';
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  shopName?: string;
  avatarUrl?: string;
  authProvider?: 'google' | 'email';
  createdAt: string;
}

export type NotificationCategory = 'welcome' | 'order' | 'freight' | 'account';

export interface UserNotification {
  id: string;
  userId?: string;
  title: string;
  message: string;
  category: NotificationCategory;
  read: boolean;
  createdAt: string;
  orderNumber?: string;
}

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  role?: UserRole;
  shopName?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export type OrderFulfillmentStatus =
  | 'Confirmed'
  | 'Preparing Timber'
  | 'Packed for Freight'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export const ORDER_STATUS_STEPS: OrderFulfillmentStatus[] = [
  'Confirmed',
  'Preparing Timber',
  'Packed for Freight',
  'In Transit',
  'Out for Delivery',
  'Delivered',
];

export const ALL_ORDER_STATUSES: OrderFulfillmentStatus[] = [
  ...ORDER_STATUS_STEPS,
  'Cancelled',
];

export const PH_COURIERS = [
  'In-House Timber Fleet',
  'LBC Express Cargo',
  'AP Cargo Freight',
  'Transportify PH',
  'J&T Cargo',
] as const;

export interface ShipmentEvent {
  id: string;
  status: OrderFulfillmentStatus;
  location: string;
  note: string;
  timestamp: string;
  updatedBy: string;
}

export interface OrderShipment {
  courier: string;
  trackingNumber: string;
  estimatedDelivery: string;
  currentLocation: string;
  updatedAt: string;
  history: ShipmentEvent[];
}

export interface OrderRecord {
  orderNumber: string;
  userId?: string;
  sellerId?: string;
  sellerName?: string;
  createdAt: string;
  status: OrderFulfillmentStatus;
  paymentStatus: 'Paid' | 'Pending COD Collection';
  paymentMethod: PaymentMethod;
  paymentSummary: string;
  paymentReference: string;
  piiRedacted?: boolean;
  shipping: ShippingDetails;
  quote: CartQuote;
  shipment: OrderShipment;
}

export interface SellerProductInput {
  name: string;
  category: Exclude<FurnitureCategory, 'All'>;
  basePrice: number;
  inStockCount: number;
  dimensions: string;
  weightKg: number;
  leadTime: string;
  description: string;
  availableSpecies: TreeSpeciesId[];
  defaultSpecies: TreeSpeciesId;
  imageUrl?: string;
}

export interface ShipmentUpdateInput {
  status: OrderFulfillmentStatus;
  courier: string;
  trackingNumber: string;
  currentLocation: string;
  estimatedDelivery: string;
  note: string;
}

export const FREE_SHIPPING_THRESHOLD = 25000;
export const STANDARD_SHIPPING_FEE = 1200;
export const TAX_RATE = 0.12;

export function formatPeso(amount: number): string {
  return `₱${Math.round(amount).toLocaleString('en-PH')}`;
}

export const CATEGORIES: FurnitureCategory[] = [
  'All',
  'Chairs',
  'Beds',
  'Tables',
  'Sofas',
  'Storage',
  'Desks',
];

export const AI_VERIFICATION_CONFIDENCE_THRESHOLD = 70;

export const UNIDENTIFIED_SPECIES_BLOCK_MESSAGE =
  'Unidentified tree species cannot be added to the Shop. Please scan and verify the timber species using the AI Identifier first.';

export const TREE_SPECIES: TreeSpecies[] = [
  {
    id: 'narra',
    name: 'Narra',
    botanical: 'Pterocarpus indicus',
    origin: 'Luzon & Mindanao, PH',
    toneHex: '#A64B2A',
    grainHex: '#702D16',
    hardnessLbf: 1150,
    grainNote: 'National Philippine hardwood with warm golden-reddish hue and wavy ribbon grain.',
    priceMultiplier: 1.22,
    aiVerified: true,
    isCustom: false,
  },
  {
    id: 'molave',
    name: 'Molave',
    botanical: 'Vitex parviflora',
    origin: 'Visayas & Mindoro, PH',
    toneHex: '#B89364',
    grainHex: '#84633A',
    hardnessLbf: 1980,
    grainNote: 'Ultra-dense pale honey-olive timber prized for heirloom structural joinery.',
    priceMultiplier: 1.25,
    aiVerified: true,
    isCustom: false,
  },
  {
    id: 'kamagong',
    name: 'Kamagong',
    botanical: 'Diospyros blancoi',
    origin: 'Quezon & Bicol, PH',
    toneHex: '#3D2B24',
    grainHex: '#1E1410',
    hardnessLbf: 2420,
    grainNote: 'Philippine ironwood featuring dramatic dark ebony heartwood and warm umber streaks.',
    priceMultiplier: 1.3,
    aiVerified: true,
    isCustom: false,
  },
  {
    id: 'yakal',
    name: 'Yakal',
    botanical: 'Shorea astylosa',
    origin: 'Samar & Agusan, PH',
    toneHex: '#9A6E3B',
    grainHex: '#6B4A22',
    hardnessLbf: 1850,
    grainNote: 'Heavy golden-amber hardwood built to resist moisture and daily wear.',
    priceMultiplier: 1.15,
    aiVerified: true,
    isCustom: false,
  },
  {
    id: 'tanguile',
    name: 'Tanguile',
    botanical: 'Shorea polysperma',
    origin: 'Cordillera & Mindanao, PH',
    toneHex: '#8F4733',
    grainHex: '#5E2B1E',
    hardnessLbf: 920,
    grainNote: 'Red Lauan Philippine mahogany with rich russet tone and smooth interlocked grain.',
    priceMultiplier: 1.05,
    aiVerified: true,
    isCustom: false,
  },
  {
    id: 'acacia',
    name: 'Acacia',
    botanical: 'Samanea saman',
    origin: 'Pampanga & Batangas, PH',
    toneHex: '#7A5333',
    grainHex: '#4A2F1B',
    hardnessLbf: 1120,
    grainNote: 'Philippine Rain Tree showing warm caramel heartwood and creamy sapwood edges.',
    priceMultiplier: 1.0,
    aiVerified: true,
    isCustom: false,
  },
  {
    id: 'gmelina',
    name: 'Gmelina',
    botanical: 'Gmelina arborea',
    origin: 'Nueva Ecija & Caraga, PH',
    toneHex: '#DFC69B',
    grainHex: '#B39666',
    hardnessLbf: 780,
    grainNote: 'Creamy pale-blond plantation timber with clean, fine-textured grain.',
    priceMultiplier: 0.88,
    aiVerified: true,
    isCustom: false,
  },
  {
    id: 'kawayan',
    name: 'Kawayan',
    botanical: 'Bambusa blumeana',
    origin: 'Iloilo & Ilocos, PH',
    toneHex: '#D4B475',
    grainHex: '#9E7F43',
    hardnessLbf: 1380,
    grainNote: 'Laminated native Philippine spiny bamboo culms with crisp linear nodes.',
    priceMultiplier: 0.85,
    aiVerified: true,
    isCustom: false,
  },
];

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return null;
}

export function deriveGrainHexFromTone(toneHex: string): string {
  const normalized = normalizeHexColor(toneHex) ?? '#7A5333';
  const num = parseInt(normalized.slice(1), 16);
  const r = Math.max(0, Math.round(((num >> 16) & 255) * 0.64));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * 0.62));
  const b = Math.max(0, Math.round((num & 255) * 0.6));
  const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function createDynamicSpeciesSlug(
  name: string,
  existingSpecies: TreeSpecies[] = TREE_SPECIES
): string {
  const baseSlug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'timber';

  const existingIds = new Set(existingSpecies.map((s) => s.id.toLowerCase()));
  if (!existingIds.has(baseSlug)) {
    return baseSlug;
  }
  let counter = 2;
  while (existingIds.has(`${baseSlug}-${counter}`)) {
    counter += 1;
  }
  return `${baseSlug}-${counter}`;
}

export function evaluateAiSpeciesCandidate(raw: {
  predictedSpecies?: unknown;
  scientificName?: unknown;
  confidencePercent?: unknown;
  suggestedToneHex?: unknown;
  suggestedGrainHex?: unknown;
  suggestedOrigin?: unknown;
  estimatedHardnessLbf?: unknown;
  hardnessAndGrainNotes?: unknown;
  reasoning?: unknown;
  isUnidentified?: unknown;
}): AiSpeciesScanResult {
  const predictedRaw = typeof raw.predictedSpecies === 'string' ? raw.predictedSpecies.trim() : '';
  const scientificRaw = typeof raw.scientificName === 'string' ? raw.scientificName.trim() : '';
  const confidenceRaw = Number(raw.confidencePercent);
  const confidencePercent = Number.isFinite(confidenceRaw)
    ? Math.max(0, Math.min(100, Math.round(confidenceRaw)))
    : 0;

  const unidentifiedTextPattern = /\b(unidentified|unknown|indeterminate|inconclusive|none|n\/a|unclear|not\s+a?\s*wood|not\s+a?\s*tree)\b/i;
  const textLooksUnidentified =
    predictedRaw.length < 2 ||
    scientificRaw.length < 3 ||
    unidentifiedTextPattern.test(predictedRaw) ||
    unidentifiedTextPattern.test(scientificRaw);

  const isUnidentified =
    Boolean(raw.isUnidentified) ||
    textLooksUnidentified ||
    confidencePercent < AI_VERIFICATION_CONFIDENCE_THRESHOLD;

  const toneHex = normalizeHexColor(raw.suggestedToneHex) ?? '#8F5E51';
  const grainHex = normalizeHexColor(raw.suggestedGrainHex) ?? deriveGrainHexFromTone(toneHex);
  const originRaw = typeof raw.suggestedOrigin === 'string' ? raw.suggestedOrigin.trim() : '';
  const hardnessRaw = Number(raw.estimatedHardnessLbf);
  const estimatedHardnessLbf = Number.isFinite(hardnessRaw)
    ? Math.max(200, Math.min(4500, Math.round(hardnessRaw)))
    : 1150;
  const grainNotesRaw =
    typeof raw.hardnessAndGrainNotes === 'string' ? raw.hardnessAndGrainNotes.trim() : '';
  const reasoningRaw = typeof raw.reasoning === 'string' ? raw.reasoning.trim() : '';

  return {
    predictedSpecies: isUnidentified && predictedRaw.length === 0 ? 'Unidentified Specimen' : predictedRaw || 'Unidentified Specimen',
    scientificName: isUnidentified && scientificRaw.length === 0 ? 'Species Indeterminate' : scientificRaw || 'Species Indeterminate',
    confidencePercent,
    suggestedToneHex: toneHex,
    suggestedGrainHex: grainHex,
    suggestedOrigin: originRaw || 'Tropical Hardwood Belt',
    estimatedHardnessLbf,
    hardnessAndGrainNotes:
      grainNotesRaw ||
      (isUnidentified
        ? 'Grain rings, pore structure, or botanical markers were too indistinct to certify.'
        : 'Closed-to-interlocked hardwood grain suitable for fine joinery.'),
    reasoning:
      reasoningRaw ||
      (isUnidentified
        ? 'Specimen lacks clear timber grain, bark fissure, or foliage morphology at sufficient clarity.'
        : 'Matched surface pore pattern, heartwood hue, and botanical markers.'),
    isUnidentified,
    verified: !isUnidentified && confidencePercent >= AI_VERIFICATION_CONFIDENCE_THRESHOLD,
    scannedAt: new Date().toISOString(),
  };
}

export function validateCustomSpeciesInput(
  input: CustomSpeciesInput,
  existingSpecies: TreeSpecies[] = TREE_SPECIES
): ValidationResult {
  const errors: Record<string, string> = {};

  const name = (input.name ?? '').trim();
  const botanical = (input.botanical ?? '').trim();
  const origin = (input.origin ?? '').trim();
  const grainNote = (input.grainNote ?? '').trim();
  const unidentifiedRe = /\b(unidentified|unknown|indeterminate|inconclusive)\b/i;

  if (!input.verificationToken || input.verificationToken.trim().length < 16) {
    errors.verificationToken = UNIDENTIFIED_SPECIES_BLOCK_MESSAGE;
  }
  if (name.length < 2 || name.length > 48 || unidentifiedRe.test(name)) {
    errors.name = unidentifiedRe.test(name)
      ? UNIDENTIFIED_SPECIES_BLOCK_MESSAGE
      : 'Enter a verified common tree species name (2–48 characters).';
  } else if (existingSpecies.some((s) => s.name.trim().toLowerCase() === name.toLowerCase())) {
    errors.name = `${name} is already registered in the FurniCart timber library.`;
  }

  if (botanical.length < 4 || botanical.length > 80 || unidentifiedRe.test(botanical)) {
    errors.botanical = unidentifiedRe.test(botanical)
      ? UNIDENTIFIED_SPECIES_BLOCK_MESSAGE
      : 'Enter a valid botanical scientific name (e.g. Swietenia macrophylla).';
  }
  if (origin.length < 2 || origin.length > 80) {
    errors.origin = 'Enter the timber origin or harvest region.';
  }
  if (!normalizeHexColor(input.toneHex)) {
    errors.toneHex = 'Select a valid 6-digit hex wood color (e.g. #A64B2A).';
  }
  if (input.grainHex && !normalizeHexColor(input.grainHex)) {
    errors.grainHex = 'Grain hex color must be a valid 6-digit hex value.';
  }
  if (!Number.isFinite(input.hardnessLbf) || input.hardnessLbf < 200 || input.hardnessLbf > 4500) {
    errors.hardnessLbf = 'Janka hardness must be between 200 and 4,500 lbf.';
  }
  if (grainNote.length < 8 || grainNote.length > 320) {
    errors.grainNote = 'Enter a grain and hardness description (8–320 characters).';
  }
  if (
    !Number.isFinite(input.priceMultiplier) ||
    input.priceMultiplier < 0.5 ||
    input.priceMultiplier > 3.5
  ) {
    errors.priceMultiplier = 'Price multiplier must be between 0.50× and 3.50×.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const RAW_SAMPLE_PRODUCTS: FurnitureProduct[] = [
  {
    id: 'prod-kuro-dining-chair',
    sku: 'FC-CHR-101',
    name: 'Kuro Woven Cord Dining Chair',
    category: 'Chairs',
    basePrice: 6800,
    dimensions: '52 × 50 × 78 cm',
    weightKg: 6.4,
    description:
      'Steam-bent Philippine timber backrest paired with hand-laced matte black paper cord seating for long dining comfort.',
    defaultSpecies: 'acacia',
    availableSpecies: ['acacia', 'narra', 'tanguile', 'gmelina', 'kawayan'],
    imageUrl: '/src/assets/images/chair_sculpted_oak_1796118534633.jpg',
    inStockCount: 18,
    leadTime: 'Ready to ship',
    featuredRank: 1,
  },
  {
    id: 'prod-sora-dining-table',
    sku: 'FC-TBL-204',
    name: 'Sora Tapered 6-Seater Dining Table',
    category: 'Tables',
    basePrice: 34500,
    dimensions: '190 × 95 × 75 cm',
    weightKg: 48,
    description:
      'Beveled solid plank tabletop supported by splayed architectural legs and recessed apron joinery.',
    defaultSpecies: 'kamagong',
    availableSpecies: ['kamagong', 'narra', 'acacia', 'molave', 'yakal'],
    imageUrl: '/src/assets/images/table_walnut_dining_1796118535146.jpg',
    inStockCount: 7,
    leadTime: 'Ships in 4 days',
    featuredRank: 2,
  },
  {
    id: 'prod-komorebi-platform-bed',
    sku: 'FC-BED-301',
    name: 'Komorebi Low Platform Bed (Queen)',
    category: 'Beds',
    basePrice: 42000,
    dimensions: '216 × 166 × 88 cm',
    weightKg: 64,
    description:
      'Floating recessed plinth bed frame with wide plank headboard and silent mortise-and-tenon corner locks.',
    defaultSpecies: 'narra',
    availableSpecies: ['narra', 'molave', 'yakal', 'tanguile', 'acacia'],
    imageUrl: '/src/assets/images/bed_teak_platform_1796118534942.jpg',
    inStockCount: 5,
    leadTime: 'Ships in 5 days',
    featuredRank: 3,
  },
  {
    id: 'prod-nuvola-boucle-sofa',
    sku: 'FC-SOF-402',
    name: 'Nuvola Cream Boucle 3-Seater Sofa',
    category: 'Sofas',
    basePrice: 54000,
    dimensions: '224 × 92 × 79 cm',
    weightKg: 58,
    description:
      'Deep high-resilience cream boucle cushions anchored on an exposed solid timber rail and matte black legs.',
    defaultSpecies: 'acacia',
    availableSpecies: ['acacia', 'narra', 'molave', 'gmelina'],
    imageUrl: '/src/assets/images/sofa_cream_boucle_1796118535387.jpg',
    inStockCount: 4,
    leadTime: 'Ships in 6 days',
    featuredRank: 4,
  },
  {
    id: 'prod-kashi-slatted-credenza',
    sku: 'FC-STR-501',
    name: 'Kashi Slatted Media Credenza',
    category: 'Storage',
    basePrice: 28500,
    dimensions: '165 × 45 × 72 cm',
    weightKg: 42,
    description:
      'Smooth-gliding vertical timber tambour doors over adjustable interior shelves and powder-coated black steel base.',
    defaultSpecies: 'tanguile',
    availableSpecies: ['tanguile', 'narra', 'kamagong', 'acacia', 'yakal'],
    imageUrl: '/src/assets/images/credenza_mahogany_storage_1796118536554.jpg',
    inStockCount: 9,
    leadTime: 'Ready to ship',
    featuredRank: 5,
  },
  {
    id: 'prod-atelier-lounge-chair',
    sku: 'FC-CHR-108',
    name: 'Soraia Sculpted Timber Lounge Chair',
    category: 'Chairs',
    basePrice: 19500,
    dimensions: '74 × 80 × 76 cm',
    weightKg: 14.5,
    description:
      'Low-slung angled reading armchair with wide paddle armrests and removable cream wool-blend cushions.',
    defaultSpecies: 'kamagong',
    availableSpecies: ['kamagong', 'narra', 'acacia', 'tanguile', 'kawayan'],
    svgVariant: 'lounge-chair',
    inStockCount: 11,
    leadTime: 'Ready to ship',
    featuredRank: 6,
  },
  {
    id: 'prod-nori-bedside-nightstand',
    sku: 'FC-STR-509',
    name: 'Nori Rounded Edge Nightstand',
    category: 'Storage',
    basePrice: 8400,
    dimensions: '48 × 40 × 54 cm',
    weightKg: 12,
    description:
      'Compact bedside table with soft-close timber drawer, open book cubby, and recessed matte black pull.',
    defaultSpecies: 'gmelina',
    availableSpecies: ['gmelina', 'acacia', 'narra', 'tanguile', 'kawayan'],
    svgVariant: 'nightstand',
    inStockCount: 22,
    leadTime: 'Ready to ship',
    featuredRank: 7,
  },
  {
    id: 'prod-line-studio-desk',
    sku: 'FC-DSK-601',
    name: 'Line Architect Writing Desk',
    category: 'Desks',
    basePrice: 16800,
    dimensions: '140 × 68 × 75 cm',
    weightKg: 26,
    description:
      'Clean-lined solid wood work desk featuring a dual-compartment cable trough and two flush under-mount drawers.',
    defaultSpecies: 'acacia',
    availableSpecies: ['acacia', 'gmelina', 'narra', 'kawayan', 'yakal'],
    svgVariant: 'writing-desk',
    inStockCount: 14,
    leadTime: 'Ready to ship',
    featuredRank: 8,
  },
  {
    id: 'prod-tana-tall-bookshelf',
    sku: 'FC-STR-514',
    name: 'Tana 5-Tier Open Timber Bookcase',
    category: 'Storage',
    basePrice: 14200,
    dimensions: '90 × 36 × 182 cm',
    weightKg: 29,
    description:
      'Airy architectural shelving unit with solid timber uprights and chamfered shelves locked by brass pins.',
    defaultSpecies: 'yakal',
    availableSpecies: ['yakal', 'acacia', 'gmelina', 'kawayan', 'tanguile'],
    svgVariant: 'bookshelf',
    inStockCount: 10,
    leadTime: 'Ready to ship',
    featuredRank: 9,
  },
  {
    id: 'prod-monolith-coffee-table',
    sku: 'FC-TBL-212',
    name: 'Plinth Low Slab Coffee Table',
    category: 'Tables',
    basePrice: 11900,
    dimensions: '125 × 65 × 34 cm',
    weightKg: 21,
    description:
      'Minimalist low-profile living room centerpiece crafted from thick solid timber planks on twin recessed legs.',
    defaultSpecies: 'molave',
    availableSpecies: ['molave', 'acacia', 'narra', 'kamagong', 'gmelina'],
    svgVariant: 'coffee-table',
    inStockCount: 15,
    leadTime: 'Ready to ship',
    featuredRank: 10,
  },
  {
    id: 'prod-hako-counter-stool',
    sku: 'FC-CHR-115',
    name: 'Hako Saddle Counter Stool',
    category: 'Chairs',
    basePrice: 4900,
    dimensions: '42 × 36 × 66 cm',
    weightKg: 5.2,
    description:
      'Ergonomically dished solid wood seat with matte black steel footrest bar sized for kitchen islands.',
    defaultSpecies: 'kawayan',
    availableSpecies: ['kawayan', 'gmelina', 'acacia', 'tanguile', 'yakal'],
    svgVariant: 'bar-stool',
    inStockCount: 28,
    leadTime: 'Ready to ship',
    featuredRank: 11,
  },
  {
    id: 'prod-kyoto-canopy-bed',
    sku: 'FC-BED-308',
    name: 'Arden King Joinery Timber Bed',
    category: 'Beds',
    basePrice: 48500,
    dimensions: '220 × 198 × 98 cm',
    weightKg: 72,
    description:
      'Spacious king-sized hardwood bed frame with angled backrest slats and solid center support beam.',
    defaultSpecies: 'kamagong',
    availableSpecies: ['kamagong', 'narra', 'molave', 'yakal'],
    svgVariant: 'nightstand',
    inStockCount: 4,
    leadTime: 'Ships in 6 days',
    featuredRank: 12,
  },
];

export const PRODUCTS: FurnitureProduct[] = RAW_SAMPLE_PRODUCTS.map((product) => ({
  ...product,
  sellerId: 'studio',
  sellerName: 'Studio Sample Display',
  isShowcase: true,
  isSampleDisplay: true,
}));

export function isSampleDisplayProduct(
  product: Pick<FurnitureProduct, 'isShowcase' | 'is_showcase' | 'isSampleDisplay' | 'sellerId'>
): boolean {
  if (
    product.isShowcase === false ||
    product.is_showcase === false ||
    product.isSampleDisplay === false
  ) {
    return false;
  }
  if (
    product.isShowcase === true ||
    product.is_showcase === true ||
    product.isSampleDisplay === true
  ) {
    return true;
  }
  return product.sellerId === 'studio';
}

export function getSpeciesById(
  speciesId: TreeSpeciesId,
  allSpecies: TreeSpecies[] = TREE_SPECIES
): TreeSpecies {
  const found = allSpecies.find((s) => s.id === speciesId);
  return found ?? allSpecies[0] ?? TREE_SPECIES[0];
}

export function calculateVariantPrice(
  basePrice: number,
  speciesId: TreeSpeciesId,
  allSpecies: TreeSpecies[] = TREE_SPECIES
): number {
  const species = getSpeciesById(speciesId, allSpecies);
  return Math.round(basePrice * species.priceMultiplier);
}

export function getCatalogPriceBounds(
  products: FurnitureProduct[],
  allSpecies: TreeSpecies[] = TREE_SPECIES
): { min: number; max: number } {
  let min = Infinity;
  let max = 0;
  for (const product of products) {
    for (const speciesId of product.availableSpecies) {
      const price = calculateVariantPrice(product.basePrice, speciesId, allSpecies);
      if (price < min) min = price;
      if (price > max) max = price;
    }
  }
  return {
    min: Number.isFinite(min) ? min : 0,
    max: max > 0 ? max : 75000,
  };
}

export function filterAndSortProducts(
  products: FurnitureProduct[],
  filters: ProductFilterInput,
  allSpecies: TreeSpecies[] = TREE_SPECIES
): FurnitureProduct[] {
  const category = filters.category ?? 'All';
  const speciesFilter = filters.species ?? 'all';
  const search = (filters.search ?? '').trim().toLowerCase();
  const minPrice = filters.minPrice ?? 0;
  const maxPrice = filters.maxPrice ?? Number.MAX_SAFE_INTEGER;
  const sort = filters.sort ?? 'featured';

  const getDisplayPrice = (product: FurnitureProduct): number => {
    const activeSpecies =
      speciesFilter !== 'all' && product.availableSpecies.includes(speciesFilter)
        ? speciesFilter
        : product.defaultSpecies;
    return calculateVariantPrice(product.basePrice, activeSpecies, allSpecies);
  };

  const filtered = products.filter((product) => {
    if (category !== 'All' && product.category !== category) {
      return false;
    }

    if (speciesFilter !== 'all' && !product.availableSpecies.includes(speciesFilter)) {
      return false;
    }

    const price = getDisplayPrice(product);
    if (price < minPrice || price > maxPrice) {
      return false;
    }

    if (search.length > 0) {
      const speciesNames = product.availableSpecies
        .map((id) => getSpeciesById(id, allSpecies).name.toLowerCase())
        .join(' ');
      const haystack = `${product.name} ${product.category} ${product.description} ${product.sku} ${speciesNames}`.toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'rating-desc') {
      const aAvg = a.ratingSummary?.averageRating ?? 0;
      const bAvg = b.ratingSummary?.averageRating ?? 0;
      if (bAvg !== aAvg) return bAvg - aAvg;
      const aCount = a.ratingSummary?.reviewCount ?? 0;
      const bCount = b.ratingSummary?.reviewCount ?? 0;
      if (bCount !== aCount) return bCount - aCount;
      return a.featuredRank - b.featuredRank;
    }
    if (sort === 'price-asc') {
      return getDisplayPrice(a) - getDisplayPrice(b);
    }
    if (sort === 'price-desc') {
      return getDisplayPrice(b) - getDisplayPrice(a);
    }
    if (sort === 'name-asc') {
      return a.name.localeCompare(b.name);
    }
    const aShowcase = isSampleDisplayProduct(a) ? 1 : 0;
    const bShowcase = isSampleDisplayProduct(b) ? 1 : 0;
    if (aShowcase !== bShowcase) {
      return aShowcase - bShowcase;
    }
    return a.featuredRank - b.featuredRank;
  });
}

export function groupCartItemsBySeller(
  cartItems: CartItemInput[],
  products: FurnitureProduct[] = PRODUCTS
): Array<{ sellerId: string; sellerName: string; items: CartItemInput[] }> {
  const groups = new Map<string, { sellerId: string; sellerName: string; items: CartItemInput[] }>();

  for (const entry of cartItems) {
    if (entry.quantity <= 0 || !Number.isInteger(entry.quantity)) {
      continue;
    }
    const product = products.find((p) => p.id === entry.productId);
    if (!product || isSampleDisplayProduct(product)) {
      continue;
    }
    const sellerId = product.sellerId!;
    const sellerName = product.sellerName || 'FurniCart Seller';
    const existing = groups.get(sellerId);
    if (existing) {
      existing.items.push(entry);
    } else {
      groups.set(sellerId, { sellerId, sellerName, items: [entry] });
    }
  }

  return Array.from(groups.values());
}

function buildSingleShopQuote(
  cartItems: CartItemInput[],
  products: FurnitureProduct[],
  allSpecies: TreeSpecies[] = TREE_SPECIES
): {
  items: PricedCartItem[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
} {
  const items: PricedCartItem[] = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const entry of cartItems) {
    if (entry.quantity <= 0 || !Number.isInteger(entry.quantity)) {
      continue;
    }
    const product = products.find((p) => p.id === entry.productId);
    if (!product || isSampleDisplayProduct(product)) {
      continue;
    }
    const validSpeciesId = product.availableSpecies.includes(entry.speciesId)
      ? entry.speciesId
      : product.defaultSpecies;
    const species = getSpeciesById(validSpeciesId, allSpecies);
    const unitPrice = calculateVariantPrice(product.basePrice, validSpeciesId, allSpecies);
    const lineTotal = unitPrice * entry.quantity;

    subtotal += lineTotal;
    itemCount += entry.quantity;

    items.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      speciesId: validSpeciesId,
      speciesName: species.name,
      speciesToneHex: species.toneHex,
      quantity: entry.quantity,
      unitPrice,
      lineTotal,
      imageUrl: product.imageUrl,
      svgVariant: product.svgVariant,
      sellerId: product.sellerId,
      sellerName: product.sellerName,
    });
  }

  const shippingFee =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const taxAmount = Math.round(subtotal * TAX_RATE);
  const total = subtotal + shippingFee + taxAmount;

  return { items, itemCount, subtotal, shippingFee, taxAmount, total };
}

export function calculateCartTotals(
  cartItems: CartItemInput[],
  products: FurnitureProduct[] = PRODUCTS,
  allSpecies: TreeSpecies[] = TREE_SPECIES
): CartQuote {
  const sellerGroups = groupCartItemsBySeller(cartItems, products);
  if (sellerGroups.length === 0) {
    return {
      items: [],
      itemCount: 0,
      subtotal: 0,
      shippingFee: 0,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      amountToFreeShipping: FREE_SHIPPING_THRESHOLD,
      taxAmount: 0,
      total: 0,
      shopCount: 0,
      shopQuotes: [],
    };
  }

  const allItems: PricedCartItem[] = [];
  const shopQuotes: ShopQuoteBreakdown[] = [];
  let subtotal = 0;
  let shippingFee = 0;
  let taxAmount = 0;
  let total = 0;
  let itemCount = 0;

  for (const group of sellerGroups) {
    const q = buildSingleShopQuote(group.items, products, allSpecies);
    allItems.push(...q.items);
    subtotal += q.subtotal;
    shippingFee += q.shippingFee;
    taxAmount += q.taxAmount;
    total += q.total;
    itemCount += q.itemCount;
    shopQuotes.push({
      sellerId: group.sellerId,
      sellerName: group.sellerName,
      itemCount: q.itemCount,
      subtotal: q.subtotal,
      shippingFee: q.shippingFee,
      taxAmount: q.taxAmount,
      total: q.total,
    });
  }

  const remainingToFree = shopQuotes
    .filter((sq) => sq.subtotal < FREE_SHIPPING_THRESHOLD)
    .map((sq) => FREE_SHIPPING_THRESHOLD - sq.subtotal);
  const amountToFreeShipping =
    remainingToFree.length === 0 ? 0 : Math.min(...remainingToFree);

  return {
    items: allItems,
    itemCount,
    subtotal,
    shippingFee,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    amountToFreeShipping,
    taxAmount,
    total,
    shopCount: shopQuotes.length,
    shopQuotes,
  };
}

export function isValidLuhn(cardNumberDigits: string): boolean {
  if (!/^\d{13,19}$/.test(cardNumberDigits)) {
    return false;
  }
  let sum = 0;
  let shouldDouble = false;
  for (let i = cardNumberDigits.length - 1; i >= 0; i--) {
    let digit = Number(cardNumberDigits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function isValidExpiry(expiry: string): boolean {
  const match = expiry.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) {
    return false;
  }
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) {
    return false;
  }
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear) {
    return false;
  }
  if (year === currentYear && month < currentMonth) {
    return false;
  }
  return true;
}

export function validateCheckoutPayload(
  payload: CheckoutPayload,
  products: FurnitureProduct[] = PRODUCTS
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!payload.items || payload.items.length === 0) {
    errors.items = 'Your cart is empty.';
  } else {
    for (const item of payload.items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) {
        errors.items = `Product ${item.productId} is no longer available.`;
        break;
      }
      if (isSampleDisplayProduct(product)) {
        errors.items = `${product.name} is a sample display piece and cannot be ordered.`;
        break;
      }
      if (!product.availableSpecies.includes(item.speciesId)) {
        errors.items = `${product.name} is not available in the selected tree species.`;
        break;
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > product.inStockCount) {
        errors.items = `Requested quantity for ${product.name} exceeds available stock (${product.inStockCount}).`;
        break;
      }
    }
  }

  const s = payload.shipping;
  if (!s || !s.fullName || s.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }
  if (!s || !s.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  const phoneDigits = (s?.phone ?? '').replace(/\D/g, '');
  if (phoneDigits.length < 8 || phoneDigits.length > 15) {
    errors.phone = 'Please enter a valid contact phone number (8–15 digits).';
  }
  if (!s || !s.address || s.address.trim().length < 5) {
    errors.address = 'Please enter your complete street address.';
  }
  if (!s || !s.city || s.city.trim().length < 2) {
    errors.city = 'Please enter your city or municipality.';
  }
  if (!s || !s.postalCode || s.postalCode.trim().length < 3) {
    errors.postalCode = 'Please enter a valid postal or ZIP code.';
  }

  const p = payload.payment;
  if (!p || !['card', 'ewallet', 'bank_transfer', 'cod'].includes(p.method)) {
    errors.paymentMethod = 'Please choose a supported payment method.';
  } else if (p.method === 'card') {
    if (!p.cardHolder || p.cardHolder.trim().length < 2) {
      errors.cardHolder = 'Enter the name printed on the card.';
    }
    const digits = (p.cardNumber ?? '').replace(/\D/g, '');
    if (!isValidLuhn(digits)) {
      errors.cardNumber = 'Enter a valid card number.';
    }
    if (!p.cardExpiry || !isValidExpiry(p.cardExpiry)) {
      errors.cardExpiry = 'Enter a valid future expiry date (MM/YY).';
    }
    const cvcDigits = (p.cardCvc ?? '').replace(/\D/g, '');
    if (cvcDigits.length < 3 || cvcDigits.length > 4) {
      errors.cardCvc = 'Enter a 3 or 4 digit security code.';
    }
  } else if (p.method === 'ewallet') {
    if (!p.walletProvider) {
      errors.walletProvider = 'Select an e-wallet provider.';
    }
    const walletDigits = (p.walletPhone ?? '').replace(/\D/g, '');
    if (walletDigits.length < 10 || walletDigits.length > 13) {
      errors.walletPhone = 'Enter your registered e-wallet mobile number.';
    }
  } else if (p.method === 'bank_transfer') {
    if (!p.bankName || p.bankName.trim().length < 2) {
      errors.bankName = 'Select a bank for transfer.';
    }
    if (!p.accountHolder || p.accountHolder.trim().length < 2) {
      errors.accountHolder = 'Enter the sending account holder name.';
    }
    if (!p.transferReference || p.transferReference.trim().length < 4) {
      errors.transferReference = 'Enter a transfer reference number (at least 4 characters).';
    }
  } else if (p.method === 'cod') {
    if (!p.codConfirmed) {
      errors.codConfirmed = 'Please confirm Cash on Delivery inspection & payment terms.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSignUpInput(input: SignUpInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.fullName || input.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name (at least 2 characters).';
  }
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!input.password || input.password.trim().length < 8) {
    errors.password = 'Password must be at least 8 non-space characters.';
  } else if (input.password.length > 128) {
    errors.password = 'Password must be 128 characters or fewer.';
  }
  if (input.phone && input.phone.trim().length > 0) {
    const digits = input.phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      errors.phone = 'Enter a valid phone number (8–15 digits) or leave blank.';
    }
  }
  const role: UserRole = input.role === 'seller' ? 'seller' : 'customer';
  if (role === 'seller') {
    if (!input.shopName || input.shopName.trim().length < 2) {
      errors.shopName = 'Please enter your workshop or shop name (at least 2 characters).';
    } else if (input.shopName.trim().length > 60) {
      errors.shopName = 'Shop name must be 60 characters or fewer.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateLoginInput(input: LoginInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Please enter your account email address.';
  }
  if (!input.password || input.password.length === 0) {
    errors.password = 'Please enter your password.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const SAFE_RASTER_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

const PRIVATE_OR_LOCAL_IMAGE_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\]|::1)$/i;

export function validateProductImageUrl(value: unknown): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  if (value === undefined || value === null) {
    return { valid: true, normalized: undefined };
  }
  if (typeof value !== 'string') {
    return { valid: false, error: 'Image must be a valid URL or uploaded photo.' };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { valid: true, normalized: undefined };
  }
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return { valid: false, error: 'Image URL contains unsupported characters.' };
  }
  if (trimmed.startsWith('data:')) {
    if (trimmed.length > 900_000) {
      return {
        valid: false,
        error: 'Uploaded image is too large. Please choose a photo under 650 KB.',
      };
    }
    if (!SAFE_RASTER_DATA_URL_RE.test(trimmed)) {
      return {
        valid: false,
        error: 'Only PNG, JPG, or WebP photo uploads are supported.',
      };
    }
    return { valid: true, normalized: trimmed };
  }
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/images/')) {
    if (trimmed.length > 512 || trimmed.includes('..') || /\s/.test(trimmed)) {
      return { valid: false, error: 'Enter a valid local asset image path.' };
    }
    return { valid: true, normalized: trimmed };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: 'Image URL must be 2,048 characters or fewer.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) {
      return { valid: false, error: 'Image URL must not contain embedded credentials.' };
    }
    if (PRIVATE_OR_LOCAL_IMAGE_HOST_RE.test(parsed.hostname)) {
      return { valid: false, error: 'Enter a public http(s) image URL.' };
    }
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { valid: true, normalized: trimmed };
    }
  } catch {
    // fall through to invalid URL error
  }
  return {
    valid: false,
    error: 'Enter a valid http(s) image URL or upload a PNG, JPG, or WebP photo.',
  };
}

export function validateSellerProductInput(
  input: SellerProductInput,
  allSpecies: TreeSpecies[] = TREE_SPECIES
): ValidationResult {
  const errors: Record<string, string> = {};
  const validCategories = CATEGORIES.filter((c) => c !== 'All');
  const speciesById = new Map(allSpecies.map((s) => [s.id, s]));

  if (!input.name || input.name.trim().length < 3) {
    errors.name = 'Product name must be at least 3 characters.';
  }
  if (!validCategories.includes(input.category)) {
    errors.category = 'Please choose a valid furniture category.';
  }
  if (!Number.isFinite(input.basePrice) || input.basePrice < 500 || input.basePrice > 500000) {
    errors.basePrice = 'Base price must be between ₱500 and ₱500,000.';
  }
  if (!Number.isInteger(input.inStockCount) || input.inStockCount < 0 || input.inStockCount > 500) {
    errors.inStockCount = 'Stock quantity must be a whole number from 0 to 500.';
  }
  if (!input.dimensions || input.dimensions.trim().length < 3) {
    errors.dimensions = 'Enter product dimensions (e.g. 120 × 60 × 75 cm).';
  }
  if (!Number.isFinite(input.weightKg) || input.weightKg <= 0 || input.weightKg > 500) {
    errors.weightKg = 'Weight must be between 1 and 500 kg.';
  }
  if (!input.leadTime || input.leadTime.trim().length < 3) {
    errors.leadTime = 'Enter a dispatch lead time (e.g. Ready to ship).';
  }
  if (!input.description || input.description.trim().length < 10) {
    errors.description = 'Description must be at least 10 characters.';
  }

  const rawSpecies = input.availableSpecies ?? [];
  const hasUnverifiedSpecies = rawSpecies.some((id) => {
    const found = speciesById.get(id);
    return !found || found.aiVerified === false;
  });
  const filteredSpecies = rawSpecies.filter((id) => {
    const found = speciesById.get(id);
    return Boolean(found && found.aiVerified !== false);
  });

  if (hasUnverifiedSpecies) {
    errors.availableSpecies = UNIDENTIFIED_SPECIES_BLOCK_MESSAGE;
  } else if (filteredSpecies.length === 0) {
    errors.availableSpecies = 'Select at least one AI-verified tree species.';
  }

  const defaultFound = speciesById.get(input.defaultSpecies);
  if (
    !defaultFound ||
    defaultFound.aiVerified === false ||
    !filteredSpecies.includes(input.defaultSpecies)
  ) {
    errors.defaultSpecies = hasUnverifiedSpecies
      ? UNIDENTIFIED_SPECIES_BLOCK_MESSAGE
      : 'Default species must be one of the selected verified tree species.';
  }

  const imageCheck = validateProductImageUrl(input.imageUrl);
  if (!imageCheck.valid && imageCheck.error) {
    errors.imageUrl = imageCheck.error;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateShipmentUpdateInput(
  input: ShipmentUpdateInput,
  allowCancelled = false
): ValidationResult {
  const errors: Record<string, string> = {};
  const allowedStatuses = allowCancelled ? ALL_ORDER_STATUSES : ORDER_STATUS_STEPS;

  if (!allowedStatuses.includes(input.status)) {
    errors.status = 'Select a valid fulfillment stage.';
  }
  if (!input.courier || input.courier.trim().length < 2) {
    errors.courier = 'Select or enter a courier service.';
  }
  if (!input.trackingNumber || input.trackingNumber.trim().length < 4) {
    errors.trackingNumber = 'Enter a shipment tracking number (at least 4 characters).';
  }
  if (!input.currentLocation || input.currentLocation.trim().length < 2) {
    errors.currentLocation = 'Enter the current hub or workshop location.';
  }
  if (!input.estimatedDelivery || input.estimatedDelivery.trim().length < 3) {
    errors.estimatedDelivery = 'Enter an estimated delivery window.';
  }
  if (!input.note || input.note.trim().length < 4) {
    errors.note = 'Enter a brief shipment update note for the buyer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function summarizeSellerOrders(orders: OrderRecord[]): {
  totalOrders: number;
  toFulfillCount: number;
  inTransitCount: number;
  deliveredCount: number;
  grossRevenuePhp: number;
} {
  let toFulfillCount = 0;
  let inTransitCount = 0;
  let deliveredCount = 0;
  let grossRevenuePhp = 0;

  for (const order of orders) {
    if (order.status !== 'Cancelled') {
      grossRevenuePhp += order.quote.total;
    }
    if (
      order.status === 'Confirmed' ||
      order.status === 'Preparing Timber' ||
      order.status === 'Packed for Freight'
    ) {
      toFulfillCount += 1;
    } else if (order.status === 'In Transit' || order.status === 'Out for Delivery') {
      inTransitCount += 1;
    } else if (order.status === 'Delivered') {
      deliveredCount += 1;
    }
  }

  return {
    totalOrders: orders.length,
    toFulfillCount,
    inTransitCount,
    deliveredCount,
    grossRevenuePhp,
  };
}

export function canSellerManageOrder(
  order: OrderRecord,
  sellerId: string,
  products: FurnitureProduct[] = []
): boolean {
  if (!sellerId || sellerId === 'studio') {
    return false;
  }
  if (order.sellerId) {
    return order.sellerId === sellerId;
  }
  // Legacy fallback if an order predates order.sellerId:
  // Only allow if at least one item belongs to this seller and none belong to another seller.
  const itemSellerIds = order.quote.items
    .map((item) => {
      if (item.sellerId) return item.sellerId;
      return products.find((p) => p.id === item.productId)?.sellerId;
    })
    .filter((id): id is string => Boolean(id));

  return itemSellerIds.length > 0 && itemSellerIds.every((id) => id === sellerId);
}

export function filterOrdersForSeller(
  orders: OrderRecord[],
  sellerId: string,
  products: FurnitureProduct[] = []
): OrderRecord[] {
  return orders.filter((order) => canSellerManageOrder(order, sellerId, products));
}

export function createEmptyRatingSummary(): ProductRatingSummary {
  return {
    averageRating: 0,
    reviewCount: 0,
    breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  };
}

export function computeProductRatingSummary(
  reviews: ProductReview[],
  productId: string
): ProductRatingSummary {
  const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let count = 0;

  for (const rev of reviews) {
    if (rev.productId !== productId) continue;
    const star = Math.round(rev.rating) as 1 | 2 | 3 | 4 | 5;
    if (star < 1 || star > 5) continue;
    breakdown[star] += 1;
    sum += star;
    count += 1;
  }

  if (count === 0) {
    return createEmptyRatingSummary();
  }

  return {
    averageRating: Math.round((sum / count) * 10) / 10,
    reviewCount: count,
    breakdown,
  };
}

export function attachProductRatings(
  products: FurnitureProduct[],
  reviews: ProductReview[]
): FurnitureProduct[] {
  return products.map((product) => ({
    ...product,
    ratingSummary: computeProductRatingSummary(reviews, product.id),
  }));
}

export function getRatingBreakdownRows(
  summary: ProductRatingSummary
): Array<{ star: 5 | 4 | 3 | 2 | 1; count: number; percent: number }> {
  const stars: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];
  return stars.map((star) => {
    const count = summary.breakdown[star] ?? 0;
    const percent =
      summary.reviewCount > 0 ? Math.round((count / summary.reviewCount) * 100) : 0;
    return { star, count, percent };
  });
}

export function validateProductReviewInput(
  input: ProductReviewInput,
  availableSpecies?: TreeSpeciesId[],
  allSpecies: TreeSpecies[] = TREE_SPECIES
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.rating = 'Please select a star rating from 1 to 5.';
  }
  if (!input.authorName || input.authorName.trim().length < 2) {
    errors.authorName = 'Please enter your name (at least 2 characters).';
  } else if (input.authorName.trim().length > 60) {
    errors.authorName = 'Name must be 60 characters or fewer.';
  }
  if (input.title && input.title.trim().length > 80) {
    errors.title = 'Headline must be 80 characters or fewer.';
  }
  if (!input.comment || input.comment.trim().length < 10) {
    errors.comment = 'Please write at least 10 characters about this piece.';
  } else if (input.comment.trim().length > 600) {
    errors.comment = 'Review comment must be 600 characters or fewer.';
  }
  if (input.speciesId) {
    const validSpecies = availableSpecies ?? allSpecies.map((s) => s.id);
    if (!validSpecies.includes(input.speciesId)) {
      errors.speciesId = 'Select a valid tree species for this piece.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const [localPart, domainPart] = trimmed.split('@');
  if (!localPart || !domainPart) return trimmed;
  if (localPart.length <= 2) {
    return `${localPart[0] ?? '*'}*@${domainPart}`;
  }
  return `${localPart[0]}${'*'.repeat(Math.min(4, localPart.length - 2))}${localPart[localPart.length - 1]}@${domainPart}`;
}

export function validateLoginOtpCode(code: string): ValidationResult {
  const errors: Record<string, string> = {};
  const cleanCode = (code ?? '').trim();

  if (!/^\d{6}$/.test(cleanCode)) {
    errors.code = 'Enter the 6-digit verification code sent to your email.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
