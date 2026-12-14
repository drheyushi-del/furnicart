import {
  TREE_SPECIES,
  isSampleDisplayProduct,
  normalizeHexColor,
  type AuthUser,
  type FurnitureProduct,
  type OrderFulfillmentStatus,
  type OrderRecord,
  type TreeSpecies,
  type UserRole,
  type ValidationResult,
} from './catalog.ts';

export interface AdminKpis {
  totalRevenuePhp: number;
  totalOrders: number;
  cancelledOrdersCount: number;
  activeListingsCount: number;
  totalSellerListingsCount: number;
  registeredSpeciesCount: number;
  totalUsersCount: number;
  sellersCount: number;
  adminsCount: number;
}

export interface AdminSpeciesInput {
  name: string;
  botanical: string;
  origin: string;
  toneHex: string;
  grainHex?: string;
  hardnessLbf: number;
  grainNote: string;
  priceMultiplier: number;
}

export function computeAdminKpis(
  orders: OrderRecord[],
  products: FurnitureProduct[],
  species: TreeSpecies[],
  users: AuthUser[]
): AdminKpis {
  let totalRevenuePhp = 0;
  let cancelledOrdersCount = 0;

  for (const order of orders) {
    if (order.status === 'Cancelled') {
      cancelledOrdersCount += 1;
    } else {
      totalRevenuePhp += order.quote.total;
    }
  }

  const sellerListings = products.filter((p) => !isSampleDisplayProduct(p));
  const activeListingsCount = sellerListings.filter((p) => p.inStockCount > 0).length;

  let sellersCount = 0;
  let adminsCount = 0;
  for (const user of users) {
    if (user.role === 'seller') sellersCount += 1;
    if (user.role === 'admin') adminsCount += 1;
  }

  return {
    totalRevenuePhp,
    totalOrders: orders.length,
    cancelledOrdersCount,
    activeListingsCount,
    totalSellerListingsCount: sellerListings.length,
    registeredSpeciesCount: species.length,
    totalUsersCount: users.length,
    sellersCount,
    adminsCount,
  };
}

export function filterAdminOrders(
  orders: OrderRecord[],
  query: string,
  statusFilter: OrderFulfillmentStatus | 'All' = 'All'
): OrderRecord[] {
  const q = query.trim().toLowerCase();
  return orders.filter((order) => {
    if (statusFilter !== 'All' && order.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      order.orderNumber,
      order.shipping.fullName,
      order.shipping.email,
      order.shipping.city,
      order.sellerName ?? '',
      order.shipment?.trackingNumber ?? '',
      order.shipment?.courier ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function filterAdminProducts(
  products: FurnitureProduct[],
  query: string,
  includeShowcase = false
): FurnitureProduct[] {
  const q = query.trim().toLowerCase();
  return products.filter((product) => {
    if (!includeShowcase && isSampleDisplayProduct(product)) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      product.name,
      product.sku,
      product.category,
      product.sellerName ?? '',
      product.description,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function validateAdminSpeciesInput(
  input: AdminSpeciesInput,
  existingSpecies: TreeSpecies[] = TREE_SPECIES,
  editingSpeciesId?: string
): ValidationResult {
  const errors: Record<string, string> = {};

  const name = (input.name ?? '').trim();
  const botanical = (input.botanical ?? '').trim();
  const origin = (input.origin ?? '').trim();
  const grainNote = (input.grainNote ?? '').trim();

  if (name.length < 2 || name.length > 48) {
    errors.name = 'Enter a tree species name (2–48 characters).';
  } else if (
    existingSpecies.some(
      (s) =>
        s.id !== editingSpeciesId &&
        s.name.trim().toLowerCase() === name.toLowerCase()
    )
  ) {
    errors.name = `${name} already exists in the tree species registry.`;
  }

  if (botanical.length < 4 || botanical.length > 80) {
    errors.botanical = 'Enter a valid botanical scientific name (4–80 characters).';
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
  if (
    !Number.isFinite(input.hardnessLbf) ||
    input.hardnessLbf < 200 ||
    input.hardnessLbf > 4500
  ) {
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

export function validateAdminUserRoleChange(params: {
  targetUserId: string;
  nextRole: unknown;
  shopName?: string;
  users: AuthUser[];
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (
    params.nextRole !== 'customer' &&
    params.nextRole !== 'seller' &&
    params.nextRole !== 'admin'
  ) {
    errors.role = 'Role must be customer, seller, or admin.';
    return { valid: false, errors };
  }

  const target = params.users.find((u) => u.id === params.targetUserId);
  if (!target) {
    errors.targetUserId = 'User account not found.';
    return { valid: false, errors };
  }

  if (target.role === 'admin' && params.nextRole !== 'admin') {
    const adminCount = params.users.filter((u) => u.role === 'admin').length;
    if (adminCount <= 1) {
      errors.role = 'Cannot demote the last remaining administrator.';
    }
  }

  if (params.nextRole === 'seller') {
    const cleanShop = (params.shopName ?? target.shopName ?? '').trim();
    if (cleanShop.length > 60) {
      errors.shopName = 'Workshop name must be 60 characters or fewer.';
    } else if (cleanShop.length > 0 && cleanShop.length < 2) {
      errors.shopName = 'Workshop name must be at least 2 characters.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function resolveConfiguredAdminEmails(rawEnv: string | undefined): Set<string> {
  if (!rawEnv || typeof rawEnv !== 'string') {
    return new Set();
  }
  const emails = rawEnv
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry));
  return new Set(emails);
}

export function isConfiguredAdminEmail(
  email: string,
  rawEnv: string | undefined = undefined
): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  return resolveConfiguredAdminEmails(rawEnv).has(clean);
}

export function resolveRoleBadgeLabel(role: UserRole): 'ADMIN' | 'SELLER' | 'CUSTOMER' {
  if (role === 'admin') return 'ADMIN';
  if (role === 'seller') return 'SELLER';
  return 'CUSTOMER';
}
