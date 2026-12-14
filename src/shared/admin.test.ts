import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS,
  TREE_SPECIES,
  normalizeUserRole,
  validateShipmentUpdateInput,
  type AuthUser,
  type FurnitureProduct,
  type OrderRecord,
} from './catalog.ts';
import {
  computeAdminKpis,
  filterAdminOrders,
  filterAdminProducts,
  isConfiguredAdminEmail,
  resolveRoleBadgeLabel,
  validateAdminSpeciesInput,
  validateAdminUserRoleChange,
} from './admin.ts';

const SAMPLE_USERS: AuthUser[] = [
  {
    id: 'usr_admin1',
    fullName: 'Elena Vance',
    email: 'elena@furnicart.ph',
    role: 'admin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'usr_seller1',
    fullName: 'Mateo Reyes',
    email: 'mateo@timber.ph',
    role: 'seller',
    shopName: 'Pampanga Timber Craft',
    createdAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'usr_buyer1',
    fullName: 'Clara Mendoza',
    email: 'clara@buyer.ph',
    role: 'customer',
    createdAt: '2026-01-03T00:00:00.000Z',
  },
];

const SAMPLE_SELLER_PRODUCT: FurnitureProduct = {
  ...PRODUCTS[0],
  id: 'uuid-seller-item-1',
  sku: 'FC-CHR-701',
  name: 'Baan Mangkono Dining Chair',
  sellerId: 'usr_seller1',
  sellerName: 'Pampanga Timber Craft',
  isShowcase: false,
  isSampleDisplay: false,
  inStockCount: 4,
};

function makeOrder(
  orderNumber: string,
  status: OrderRecord['status'],
  total: number,
  customerName = 'Clara Mendoza',
  sellerName = 'Pampanga Timber Craft'
): OrderRecord {
  return {
    orderNumber,
    userId: 'usr_buyer1',
    sellerId: 'usr_seller1',
    sellerName,
    createdAt: '2026-02-01T09:00:00.000Z',
    status,
    paymentStatus: 'Paid',
    paymentMethod: 'card',
    paymentSummary: 'Visa •••• 4242',
    paymentReference: 'PAY-123',
    shipping: {
      fullName: customerName,
      email: 'clara@buyer.ph',
      phone: '09171234567',
      address: '123 Acacia St',
      city: 'Makati City',
      postalCode: '1200',
    },
    quote: {
      items: [],
      itemCount: 1,
      subtotal: total,
      shippingFee: 0,
      freeShippingThreshold: 25000,
      amountToFreeShipping: 0,
      taxAmount: 0,
      total,
      shopCount: 1,
      shopQuotes: [],
    },
    shipment: {
      courier: 'In-House Timber Fleet',
      trackingNumber: `FC-TRK-${orderNumber.replace('FC-', '')}`,
      estimatedDelivery: '3-5 business days',
      currentLocation: 'Manila Workshop',
      updatedAt: '2026-02-01T09:00:00.000Z',
      history: [],
    },
  };
}

describe('Admin KPI and Marketplace Rules', () => {
  it('computes accurate marketplace KPIs excluding cancelled order revenue', () => {
    const orders: OrderRecord[] = [
      makeOrder('FC-1001', 'Confirmed', 18000),
      makeOrder('FC-1002', 'Delivered', 32000),
      makeOrder('FC-1003', 'Cancelled', 15000),
    ];
    const products: FurnitureProduct[] = [
      ...PRODUCTS,
      SAMPLE_SELLER_PRODUCT,
      { ...SAMPLE_SELLER_PRODUCT, id: 'uuid-oos', inStockCount: 0 },
    ];
    const kpis = computeAdminKpis(orders, products, TREE_SPECIES, SAMPLE_USERS);

    assert.equal(kpis.totalRevenuePhp, 50000);
    assert.equal(kpis.totalOrders, 3);
    assert.equal(kpis.cancelledOrdersCount, 1);
    assert.equal(kpis.activeListingsCount, 1);
    assert.equal(kpis.totalSellerListingsCount, 2);
    assert.equal(kpis.registeredSpeciesCount, TREE_SPECIES.length);
    assert.equal(kpis.totalUsersCount, 3);
    assert.equal(kpis.sellersCount, 1);
    assert.equal(kpis.adminsCount, 1);
  });

  it('filters orders by order number, workshop, customer, and status', () => {
    const orders = [
      makeOrder('FC-1001', 'Confirmed', 18000, 'Clara Mendoza', 'Pampanga Timber Craft'),
      makeOrder('FC-1002', 'Cancelled', 24000, 'Juan Dela Cruz', 'Cebu Joinery'),
    ];
    assert.equal(filterAdminOrders(orders, 'Cebu', 'All').length, 1);
    assert.equal(filterAdminOrders(orders, 'fc-1001', 'All').length, 1);
    assert.equal(filterAdminOrders(orders, '', 'Cancelled')[0]?.orderNumber, 'FC-1002');
  });

  it('filters out showcase items by default unless includeShowcase is true', () => {
    const products = [...PRODUCTS, SAMPLE_SELLER_PRODUCT];
    const sellerOnly = filterAdminProducts(products, '', false);
    assert.equal(sellerOnly.length, 1);
    assert.equal(sellerOnly[0]?.id, 'uuid-seller-item-1');

    const withShowcase = filterAdminProducts(products, 'Mangkono', true);
    assert.equal(withShowcase.length, 1);
    assert.equal(filterAdminProducts(products, '', true).length, products.length);
  });

  it('validates new and edited tree species without flagging self-edits as duplicates', () => {
    const invalid = validateAdminSpeciesInput(
      {
        name: 'Narra',
        botanical: 'Pterocarpus indicus',
        origin: 'Luzon',
        toneHex: 'not-hex',
        hardnessLbf: 100,
        grainNote: 'short',
        priceMultiplier: 9.0,
      },
      TREE_SPECIES
    );
    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.name);
    assert.ok(invalid.errors.toneHex);
    assert.ok(invalid.errors.hardnessLbf);
    assert.ok(invalid.errors.grainNote);
    assert.ok(invalid.errors.priceMultiplier);

    const selfEdit = validateAdminSpeciesInput(
      {
        name: 'Narra',
        botanical: 'Pterocarpus indicus',
        origin: 'Luzon & Mindanao, PH',
        toneHex: '#A64B2A',
        hardnessLbf: 1200,
        grainNote: 'Golden-reddish Philippine hardwood with interlocked ribbon grain.',
        priceMultiplier: 1.25,
      },
      TREE_SPECIES,
      'narra'
    );
    assert.equal(selfEdit.valid, true);
  });

  it('prevents demoting the last remaining admin while allowing normal role transitions', () => {
    const demoteLast = validateAdminUserRoleChange({
      targetUserId: 'usr_admin1',
      nextRole: 'customer',
      users: SAMPLE_USERS,
    });
    assert.equal(demoteLast.valid, false);
    assert.match(demoteLast.errors.role ?? '', /last remaining administrator/i);

    const promoteCustomer = validateAdminUserRoleChange({
      targetUserId: 'usr_buyer1',
      nextRole: 'seller',
      shopName: 'Makati Artisans',
      users: SAMPLE_USERS,
    });
    assert.equal(promoteCustomer.valid, true);

    const twoAdmins: AuthUser[] = [
      ...SAMPLE_USERS,
      { ...SAMPLE_USERS[2], role: 'admin' },
    ];
    const demoteWithBackup = validateAdminUserRoleChange({
      targetUserId: 'usr_admin1',
      nextRole: 'seller',
      shopName: 'Manila Timber Co',
      users: twoAdmins,
    });
    assert.equal(demoteWithBackup.valid, true);
  });

  it('supports Cancelled status in admin shipment validation and normalizes admin role safely', () => {
    assert.equal(normalizeUserRole('admin'), 'admin');
    assert.equal(normalizeUserRole('seller'), 'seller');
    assert.equal(normalizeUserRole('unknown'), 'customer');
    assert.equal(resolveRoleBadgeLabel('admin'), 'ADMIN');

    assert.equal(
      isConfiguredAdminEmail('Admin@Furnicart.ph', 'one@x.com, admin@furnicart.ph'),
      true
    );
    assert.equal(
      isConfiguredAdminEmail('user@x.com', 'admin@furnicart.ph'),
      false
    );

    const sellerCheck = validateShipmentUpdateInput(
      {
        status: 'Cancelled',
        courier: 'In-House Timber Fleet',
        trackingNumber: 'FC-TRK-1001',
        currentLocation: 'Manila Hub',
        estimatedDelivery: 'Cancelled',
        note: 'Cancelled by customer service.',
      },
      false
    );
    assert.equal(sellerCheck.valid, false);

    const adminCheck = validateShipmentUpdateInput(
      {
        status: 'Cancelled',
        courier: 'In-House Timber Fleet',
        trackingNumber: 'FC-TRK-1001',
        currentLocation: 'Manila Hub',
        estimatedDelivery: 'Cancelled',
        note: 'Cancelled by marketplace administrator.',
      },
      true
    );
    assert.equal(adminCheck.valid, true);
  });
});
