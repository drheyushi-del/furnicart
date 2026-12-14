import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS,
  calculateCartTotals,
  type AuthUser,
  type FurnitureProduct,
  type OrderRecord,
} from './catalog.ts';
import {
  SlidingWindowRateLimiter,
  canViewFullOrderDetails,
  isPlainObject,
  maskPersonName,
  redactOrderForPublicTracking,
  resolveGoogleOAuthCredentials,
  sanitizeOAuthOpenerOrigin,
  sanitizeOrderForRequester,
  timingSafeNormalizedMatch,
} from './security.ts';

const SELLER_CHAIR: FurnitureProduct = {
  ...PRODUCTS[0],
  id: 'seller-x-chair',
  sku: 'FC-CHR-900',
  sellerId: 'seller_owner',
  sellerName: 'Luzon Workshop',
  isShowcase: false,
  isSampleDisplay: false,
};

const SAMPLE_ORDER: OrderRecord = {
  orderNumber: 'FC-1055',
  userId: 'buyer_123',
  sellerId: 'seller_owner',
  sellerName: 'Luzon Workshop',
  createdAt: '2026-12-04T00:00:00Z',
  status: 'In Transit',
  paymentStatus: 'Paid',
  paymentMethod: 'card',
  paymentSummary: 'Visa ending in •••• 1111',
  paymentReference: 'PAY-ABC123',
  shipping: {
    fullName: 'Clara Mendoza',
    email: 'clara@example.ph',
    phone: '09171234567',
    address: '420 Katipunan Avenue, Loyola Heights',
    city: 'Quezon City',
    postalCode: '1108',
    notes: 'Gate code 4412',
  },
  quote: calculateCartTotals(
    [{ productId: SELLER_CHAIR.id, speciesId: 'narra', quantity: 1 }],
    [...PRODUCTS, SELLER_CHAIR]
  ),
  shipment: {
    courier: 'LBC Express Cargo',
    trackingNumber: 'LBC-1055',
    estimatedDelivery: '2–3 business days',
    currentLocation: 'Manila Hub',
    updatedAt: '2026-12-04T01:00:00Z',
    history: [],
  },
};

test('SlidingWindowRateLimiter blocks requests past threshold within window and resets after expiry', () => {
  const limiter = new SlidingWindowRateLimiter({ maxRequests: 3, windowMs: 10_000, maxBuckets: 100 });
  const t0 = 1_000_000;

  assert.equal(limiter.consume('ip:1.2.3.4', t0).allowed, true);
  assert.equal(limiter.consume('ip:1.2.3.4', t0 + 100).allowed, true);
  assert.equal(limiter.consume('ip:1.2.3.4', t0 + 200).allowed, true);

  const blocked = limiter.consume('ip:1.2.3.4', t0 + 300);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds >= 1);

  // Different key stays unaffected
  assert.equal(limiter.consume('ip:5.6.7.8', t0 + 300).allowed, true);

  // Window expires cleanly
  const afterWindow = limiter.consume('ip:1.2.3.4', t0 + 10_500);
  assert.equal(afterWindow.allowed, true);
});

test('Order PII redaction protects buyer address/phone from anonymous enumeration while preserving owner & email access', () => {
  const catalog = [...PRODUCTS, SELLER_CHAIR];

  // Anonymous request without email cannot see full street address or phone
  assert.equal(canViewFullOrderDetails(SAMPLE_ORDER, null, catalog), false);
  const redacted = redactOrderForPublicTracking(SAMPLE_ORDER);
  assert.equal(redacted.piiRedacted, true);
  assert.equal(redacted.shipping.phone, '••••');
  assert.equal(redacted.shipping.postalCode, '••••');
  assert.equal(redacted.shipping.notes, undefined);
  assert.doesNotMatch(redacted.shipping.address, /Katipunan/);
  assert.equal(redacted.shipping.city, 'Quezon City');
  assert.equal(redacted.shipment.trackingNumber, 'LBC-1055');

  // Matching guest email reveals full order details
  const withEmail = sanitizeOrderForRequester(SAMPLE_ORDER, null, catalog, 'CLARA@EXAMPLE.PH');
  assert.equal(withEmail.piiRedacted, false);
  assert.equal(withEmail.shipping.address, '420 Katipunan Avenue, Loyola Heights');
  assert.equal(withEmail.shipping.phone, '09171234567');

  // Mismatched email stays redacted
  const wrongEmail = sanitizeOrderForRequester(SAMPLE_ORDER, null, catalog, 'attacker@evil.ph');
  assert.equal(wrongEmail.piiRedacted, true);
  assert.equal(wrongEmail.shipping.phone, '••••');

  // Authenticated buyer and owning seller see full details
  const buyerUser: AuthUser = {
    id: 'buyer_123',
    fullName: 'Clara Mendoza',
    email: 'clara@example.ph',
    role: 'customer',
    createdAt: '2026-12-01T00:00:00Z',
  };
  const ownerSeller: AuthUser = {
    id: 'seller_owner',
    fullName: 'Mateo Reyes',
    email: 'mateo@craft.ph',
    role: 'seller',
    shopName: 'Luzon Workshop',
    createdAt: '2026-12-01T00:00:00Z',
  };
  const otherSeller: AuthUser = {
    ...ownerSeller,
    id: 'seller_other',
    email: 'other@craft.ph',
  };

  assert.equal(sanitizeOrderForRequester(SAMPLE_ORDER, buyerUser, catalog).piiRedacted, false);
  assert.equal(sanitizeOrderForRequester(SAMPLE_ORDER, ownerSeller, catalog).piiRedacted, false);
  assert.equal(sanitizeOrderForRequester(SAMPLE_ORDER, otherSeller, catalog).piiRedacted, true);
});

test('Helper checks guard non-plain objects, mask names, and compare normalized emails safely', () => {
  assert.equal(isPlainObject({ a: 1 }), true);
  assert.equal(isPlainObject(null), false);
  assert.equal(isPlainObject([1, 2]), false);
  assert.equal(isPlainObject('str'), false);

  assert.equal(maskPersonName('Clara Mendoza'), 'C**** M****');
  assert.equal(timingSafeNormalizedMatch(' Clara@Example.ph ', 'clara@example.ph'), true);
  assert.equal(timingSafeNormalizedMatch('a@b.ph', 'c@b.ph'), false);
});

test('resolveGoogleOAuthCredentials supports GOOGLE_CLIENT_* and CLIENT_* env vars and rejects placeholders', () => {
  const fromGoogle = resolveGoogleOAuthCredentials({
    GOOGLE_CLIENT_ID: '12345.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'GOCSPX-secret-value',
    CLIENT_ID: 'fallback-id',
    CLIENT_SECRET: 'fallback-secret',
  });
  assert.equal(fromGoogle.configured, true);
  assert.equal(fromGoogle.clientId, '12345.apps.googleusercontent.com');
  assert.equal(fromGoogle.clientSecret, 'GOCSPX-secret-value');

  const fromGeneric = resolveGoogleOAuthCredentials({
    CLIENT_ID: 'generic-id.apps.googleusercontent.com',
    CLIENT_SECRET: 'generic-secret',
  });
  assert.equal(fromGeneric.configured, true);
  assert.equal(fromGeneric.clientId, 'generic-id.apps.googleusercontent.com');
  assert.equal(fromGeneric.clientSecret, 'generic-secret');

  const placeholder = resolveGoogleOAuthCredentials({
    GOOGLE_CLIENT_ID: 'MY_GOOGLE_CLIENT_ID',
    GOOGLE_CLIENT_SECRET: 'YOUR_CLIENT_SECRET',
  });
  assert.equal(placeholder.configured, false);
  assert.equal(placeholder.clientId, '');

  const projectIdInsteadOfClientId = resolveGoogleOAuthCredentials({
    CLIENT_ID: 'peak-eon-516713-k8',
    CLIENT_SECRET: 'some-secret',
    GOOGLE_CLIENT_ID: '55903665-abc.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'GOCSPX-valid-secret',
  });
  assert.equal(projectIdInsteadOfClientId.configured, true);
  assert.equal(projectIdInsteadOfClientId.clientId, '55903665-abc.apps.googleusercontent.com');

  const onlyProjectId = resolveGoogleOAuthCredentials({
    GOOGLE_CLIENT_ID: 'peak-eon-516713-k8',
    GOOGLE_CLIENT_SECRET: 'some-secret',
  });
  assert.equal(onlyProjectId.configured, false);
});

test('sanitizeOAuthOpenerOrigin permits Cloud Run preview / localhost origins and blocks arbitrary external origins', () => {
  const fallback = 'https://ais-dev-example.run.app';
  assert.equal(
    sanitizeOAuthOpenerOrigin('https://ais-pre-example.run.app', fallback),
    'https://ais-pre-example.run.app'
  );
  assert.equal(
    sanitizeOAuthOpenerOrigin('http://localhost:3000', fallback),
    'http://localhost:3000'
  );
  assert.equal(
    sanitizeOAuthOpenerOrigin('https://evil-attacker.com', fallback),
    fallback
  );
});
