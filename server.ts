import 'dotenv/config';
import dotenv from 'dotenv';
import express, { type Request } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  ALL_ORDER_STATUSES,
  CATEGORIES,
  ORDER_STATUS_STEPS,
  PH_COURIERS,
  PRODUCTS,
  TREE_SPECIES,
  UNIDENTIFIED_SPECIES_BLOCK_MESSAGE,
  attachProductRatings,
  calculateCartTotals,
  canSellerManageOrder,
  computeProductRatingSummary,
  createDynamicSpeciesSlug,
  deriveGrainHexFromTone,
  evaluateAiSpeciesCandidate,
  filterAndSortProducts,
  filterOrdersForSeller,
  formatPeso,
  getCatalogPriceBounds,
  getSpeciesById,
  groupCartItemsBySeller,
  isSampleDisplayProduct,
  maskEmailAddress,
  normalizeHexColor,
  normalizeUserRole,
  summarizeSellerOrders,
  validateCheckoutPayload,
  validateCustomSpeciesInput,
  validateLoginInput,
  validateLoginOtpCode,
  validateProductImageUrl,
  validateProductReviewInput,
  validateSellerProductInput,
  validateShipmentUpdateInput,
  validateSignUpInput,
  type AiSpeciesScanResult,
  type AuthUser,
  type CartItemInput,
  type CheckoutPayload,
  type CustomSpeciesInput,
  type FurnitureCategory,
  type FurnitureProduct,
  type LoginInput,
  type OrderRecord,
  type ProductReview,
  type ProductReviewInput,
  type SellerProductInput,
  type ShipmentUpdateInput,
  type SignUpInput,
  type SortOption,
  type SvgFurnitureVariant,
  type TreeSpecies,
  type TreeSpeciesId,
  type UserNotification,
  type UserRole,
} from './src/shared/catalog.ts';
import {
  computeAdminKpis,
  isConfiguredAdminEmail,
  validateAdminSpeciesInput,
  validateAdminUserRoleChange,
  type AdminSpeciesInput,
} from './src/shared/admin.ts';
import {
  SlidingWindowRateLimiter,
  isPlainObject,
  resolveGoogleOAuthCredentials,
  sanitizeOAuthOpenerOrigin,
  sanitizeOrderForRequester,
} from './src/shared/security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'furnicart-store.json');

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_FALLBACK_SECRET;
}

interface StoredUser extends AuthUser {
  passwordHash: string;
  tokenVersion?: number;
  roleManuallySet?: boolean;
}

interface StoredLoginOtp {
  jti: string;
  email: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

interface ProductOverride {
  basePrice?: number;
  inStockCount?: number;
  leadTime?: string;
  imageUrl?: string | null;
}

interface StoreData {
  nextOrderSeq: number;
  stockByProductId: Record<string, number>;
  customSpecies: TreeSpecies[];
  speciesOverrides: Record<string, Partial<TreeSpecies>>;
  deletedSpeciesIds: string[];
  customProducts: FurnitureProduct[];
  productOverrides: Record<string, ProductOverride>;
  orders: OrderRecord[];
  users: StoredUser[];
  notifications: UserNotification[];
  reviews: ProductReview[];
  loginOtps: Record<string, StoredLoginOtp>;
}

function backfillOrderShipment(order: OrderRecord): OrderRecord {
  if (order.shipment && Array.isArray(order.shipment.history)) {
    return order;
  }
  const suffix = order.orderNumber.replace(/^FC-/i, '');
  return {
    ...order,
    shipment: {
      courier: 'In-House Timber Fleet',
      trackingNumber: `FC-TRK-${suffix}`,
      estimatedDelivery: '3–5 business days',
      currentLocation: 'Manila Timber Workshop',
      updatedAt: order.createdAt,
      history: [
        {
          id: `evt_${suffix}`,
          status: order.status ?? 'Confirmed',
          location: 'Manila Timber Workshop',
          note: 'Order received and queued for timber preparation.',
          timestamp: order.createdAt,
          updatedBy: 'FurniCart Timber Studio',
        },
      ],
    },
  };
}

function ensureStore(): StoreData {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path configuration');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initialStock: Record<string, number> = {};
    for (const p of PRODUCTS) {
      initialStock[p.id] = p.inStockCount;
    }
    const initialData: StoreData = {
      nextOrderSeq: 1001,
      stockByProductId: initialStock,
      customSpecies: [],
      speciesOverrides: {},
      deletedSpeciesIds: [],
      customProducts: [],
      productOverrides: {},
      orders: [],
      users: [],
      notifications: [],
      reviews: [],
      loginOtps: {},
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initialData, null, 2), 'utf-8');
    return initialData;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const customSpecies = Array.isArray(parsed.customSpecies)
      ? parsed.customSpecies.filter(
          (sp): sp is TreeSpecies =>
            Boolean(sp && typeof sp.id === 'string' && typeof sp.name === 'string' && sp.aiVerified !== false)
        )
      : [];
    const speciesOverrides =
      parsed.speciesOverrides && typeof parsed.speciesOverrides === 'object'
        ? parsed.speciesOverrides
        : {};
    const deletedSpeciesIds = Array.isArray(parsed.deletedSpeciesIds)
      ? parsed.deletedSpeciesIds.filter((id): id is string => typeof id === 'string')
      : [];
    const customProducts = Array.isArray(parsed.customProducts) ? parsed.customProducts : [];
    const stockByProductId: Record<string, number> = {
      ...(parsed.stockByProductId && typeof parsed.stockByProductId === 'object'
        ? parsed.stockByProductId
        : {}),
    };
    for (const p of [...PRODUCTS, ...customProducts]) {
      const saved = stockByProductId[p.id];
      stockByProductId[p.id] = typeof saved === 'number' && saved >= 0 ? saved : p.inStockCount;
    }
    const users = Array.isArray(parsed.users)
      ? parsed.users.map((u) => ({
          ...u,
          role: normalizeUserRole(u.role),
          tokenVersion: typeof u.tokenVersion === 'number' ? u.tokenVersion : 0,
        }))
      : [];
    const orders = Array.isArray(parsed.orders)
      ? parsed.orders.map((o) => backfillOrderShipment(o))
      : [];
    return {
      nextOrderSeq: typeof parsed.nextOrderSeq === 'number' ? parsed.nextOrderSeq : 1001,
      stockByProductId,
      customSpecies,
      speciesOverrides,
      deletedSpeciesIds,
      customProducts,
      productOverrides:
        parsed.productOverrides && typeof parsed.productOverrides === 'object'
          ? parsed.productOverrides
          : {},
      orders,
      users,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      loginOtps:
        parsed.loginOtps && typeof parsed.loginOtps === 'object' ? parsed.loginOtps : {},
    };
  } catch {
    const fallbackStock: Record<string, number> = {};
    for (const p of PRODUCTS) {
      fallbackStock[p.id] = p.inStockCount;
    }
    return {
      nextOrderSeq: 1001,
      stockByProductId: fallbackStock,
      customSpecies: [],
      speciesOverrides: {},
      deletedSpeciesIds: [],
      customProducts: [],
      productOverrides: {},
      orders: [],
      users: [],
      notifications: [],
      reviews: [],
      loginOtps: {},
    };
  }
}

function pruneExpiredLoginOtps(store: StoreData, now = Date.now()): void {
  for (const [uid, record] of Object.entries(store.loginOtps)) {
    if (!record || typeof record.expiresAt !== 'number' || record.expiresAt < now) {
      delete store.loginOtps[uid];
    }
  }
}

function saveStore(data: StoreData): void {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path configuration');
  }
  pruneExpiredLoginOtps(data);
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `furnicart-store.${process.pid}.tmp.json`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function createSessionToken(userId: string, tokenVersion = 0): string {
  const payload = {
    sub: userId,
    ver: tokenVersion,
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function hashLoginOtp(userId: string, jti: string, code: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`login-otp:${userId}:${jti}:${code}`)
    .digest('hex');
}

function createLoginChallengeToken(userId: string, jti: string, expiresAt: number): string {
  const payload = { sub: userId, jti, exp: expiresAt };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`login-challenge:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyLoginChallengeToken(
  token: string
): { sub: string; jti: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`login-challenge:${encoded}`)
    .digest('base64url');

  try {
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.jti !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return { sub: decoded.sub, jti: decoded.jti, exp: decoded.exp };
  } catch {
    return null;
  }
}

function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: normalizeUserRole(user.role),
    shopName: user.shopName,
    avatarUrl: user.avatarUrl,
    authProvider: user.authProvider,
    createdAt: user.createdAt,
  };
}

function getAllSpecies(store: StoreData): TreeSpecies[] {
  const deletedSet = new Set(store.deletedSpeciesIds ?? []);
  const overrides = store.speciesOverrides ?? {};

  const applyOverride = (sp: TreeSpecies): TreeSpecies => {
    const ov = overrides[sp.id];
    if (!ov) return sp;
    return {
      ...sp,
      ...ov,
      id: sp.id,
    };
  };

  const builtin = TREE_SPECIES.filter((sp) => !deletedSet.has(sp.id)).map(applyOverride);
  const custom = store.customSpecies.filter((sp) => !deletedSet.has(sp.id)).map(applyOverride);
  const merged = [...builtin, ...custom];
  return merged.length > 0 ? merged : [...TREE_SPECIES];
}

function createSpeciesVerificationToken(scan: AiSpeciesScanResult): string {
  const payload = {
    verified: true,
    species: scan.predictedSpecies,
    scientific: scan.scientificName,
    confidence: scan.confidencePercent,
    toneHex: scan.suggestedToneHex,
    exp: Date.now() + 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`species-ai-verified:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySpeciesVerificationToken(
  token: string
): { verified: boolean; confidencePercent: number; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`species-ai-verified:${encoded}`)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      verified?: boolean;
      confidence?: number;
      exp?: number;
    };
    if (
      decoded.verified !== true ||
      typeof decoded.confidence !== 'number' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return { verified: true, confidencePercent: decoded.confidence, exp: decoded.exp };
  } catch {
    return null;
  }
}

function createGoogleOAuthState(
  role: UserRole,
  shopName?: string,
  openerOrigin?: string
): string {
  const payload = {
    role,
    shopName: shopName?.trim() || '',
    openerOrigin: openerOrigin || '',
    nonce: crypto.randomBytes(8).toString('hex'),
    exp: Date.now() + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`google-oauth-state:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyGoogleOAuthState(
  state: string
): { role: UserRole; shopName?: string; openerOrigin?: string } | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`google-oauth-state:${encoded}`)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      role?: UserRole;
      shopName?: string;
      openerOrigin?: string;
      exp?: number;
    };
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return {
      role: decoded.role === 'seller' ? 'seller' : 'customer',
      shopName: decoded.shopName || undefined,
      openerOrigin: decoded.openerOrigin || undefined,
    };
  } catch {
    return null;
  }
}

const OAUTH_ENV_KEYS = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'CLIENT_ID',
  'CLIENT_SECRET',
  'OAUTH_CLIENT_ID',
  'OAUTH_CLIENT_SECRET',
] as const;

function getServerGoogleOAuthCredentials() {
  const mergedEnv: Record<string, string | undefined> = { ...process.env };
  const dotEnvPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(dotEnvPath)) {
    try {
      const parsed = dotenv.parse(fs.readFileSync(dotEnvPath, 'utf-8'));
      for (const key of OAUTH_ENV_KEYS) {
        const val = parsed[key]?.trim();
        if (val) {
          mergedEnv[key] = val;
        }
      }
    } catch {
      // Fall back to runtime process.env if .env cannot be parsed
    }
  }
  return resolveGoogleOAuthCredentials(mergedEnv);
}

function resolveAppBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.headers['x-forwarded-host']?.toString().split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function escapeJsonForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function applyConfiguredAdminPromotion(user: StoredUser): boolean {
  if (user.roleManuallySet || user.role === 'admin') {
    return false;
  }
  if (isConfiguredAdminEmail(user.email, process.env.ADMIN_EMAILS)) {
    user.role = 'admin';
    return true;
  }
  return false;
}

function upsertGoogleAccount(
  store: StoreData,
  profile: {
    email: string;
    fullName: string;
    avatarUrl?: string;
    role: UserRole;
    shopName?: string;
  }
): { userRecord: StoredUser; isNewAccount: boolean } {
  const normalizedEmail = profile.email.trim().toLowerCase();
  const existing = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (existing) {
    existing.authProvider = 'google';
    if (profile.avatarUrl) {
      existing.avatarUrl = profile.avatarUrl;
    }
    if (profile.fullName.trim().length >= 2 && existing.fullName !== profile.fullName.trim()) {
      existing.fullName = profile.fullName.trim().slice(0, 80);
    }
    applyConfiguredAdminPromotion(existing);
    saveStore(store);
    return { userRecord: existing, isNewAccount: false };
  }

  const nowIso = new Date().toISOString();
  const requestedRole: UserRole = profile.role === 'seller' ? 'seller' : 'customer';
  const role: UserRole = isConfiguredAdminEmail(normalizedEmail, process.env.ADMIN_EMAILS)
    ? 'admin'
    : requestedRole;
  const newUser: StoredUser = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    fullName: profile.fullName.trim().slice(0, 80),
    email: normalizedEmail,
    phone: '',
    role,
    shopName:
      role === 'seller'
        ? (profile.shopName?.trim() || `${profile.fullName.trim().split(/\s+/)[0]} Timber Workshop`).slice(0, 60)
        : undefined,
    avatarUrl: profile.avatarUrl,
    authProvider: 'google',
    createdAt: nowIso,
    passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
  };

  const firstName = newUser.fullName.split(/\s+/)[0] || 'there';
  store.users.push(newUser);
  store.notifications.unshift({
    id: `notif_${crypto.randomBytes(6).toString('hex')}`,
    userId: newUser.id,
    title:
      role === 'admin'
        ? `FurniCart Admin Access Active`
        : role === 'seller'
          ? `Google Seller Workshop Active · ${newUser.shopName}`
          : `Welcome to FurniCart, ${firstName}!`,
    message:
      role === 'admin'
        ? 'Your Google administrator account is active with full marketplace oversight.'
        : role === 'seller'
          ? 'Your Google Seller account is ready. Use the AI Tree Species Identifier to verify and publish timber listings.'
          : 'Your Google account is connected. Explore native Philippine hardwoods, add seller furniture to cart, and track live orders.',
    category: 'welcome',
    read: false,
    createdAt: nowIso,
  });
  if (store.notifications.length > 400) {
    store.notifications = store.notifications.slice(0, 400);
  }
  saveStore(store);
  return { userRecord: newUser, isNewAccount: true };
}

function authenticateRequest(req: Request, store: StoreData): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  try {
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub?: string;
      ver?: number;
      exp?: number;
    };
    if (!decoded.sub || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    const found = store.users.find((u) => u.id === decoded.sub);
    if (!found) return null;
    const currentVer = typeof found.tokenVersion === 'number' ? found.tokenVersion : 0;
    const tokenVer = typeof decoded.ver === 'number' ? decoded.ver : 0;
    if (tokenVer !== currentVer) return null;
    return toPublicUser(found);
  } catch {
    return null;
  }
}

function getUserNotifications(store: StoreData, userId: string): UserNotification[] {
  return store.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 50);
}

function getLiveProducts(store: StoreData): FurnitureProduct[] {
  const studioProducts: FurnitureProduct[] = PRODUCTS.map((p) => ({
    ...p,
    sellerId: 'studio',
    sellerName: 'Studio Sample Display',
    isShowcase: true,
    isSampleDisplay: true,
  }));

  const customProducts: FurnitureProduct[] = store.customProducts.map((p) => {
    const ov = store.productOverrides[p.id];
    const resolvedImage =
      ov?.imageUrl === null ? undefined : typeof ov?.imageUrl === 'string' ? ov.imageUrl : p.imageUrl;
    return {
      ...p,
      basePrice: typeof ov?.basePrice === 'number' ? ov.basePrice : p.basePrice,
      leadTime: typeof ov?.leadTime === 'string' ? ov.leadTime : p.leadTime,
      inStockCount: store.stockByProductId[p.id] ?? ov?.inStockCount ?? p.inStockCount,
      imageUrl: resolvedImage,
      isShowcase: false,
      isSampleDisplay: false,
    };
  });

  return attachProductRatings([...customProducts, ...studioProducts], store.reviews);
}

function getSellerProducts(store: StoreData, sellerId: string): FurnitureProduct[] {
  return getLiveProducts(store).filter(
    (p) => !isSampleDisplayProduct(p) && p.sellerId === sellerId
  );
}

function defaultSvgForCategory(category: Exclude<FurnitureCategory, 'All'>): SvgFurnitureVariant {
  switch (category) {
    case 'Chairs':
      return 'lounge-chair';
    case 'Tables':
      return 'coffee-table';
    case 'Beds':
      return 'nightstand';
    case 'Sofas':
      return 'lounge-chair';
    case 'Storage':
      return 'bookshelf';
    case 'Desks':
      return 'writing-desk';
    default:
      return 'lounge-chair';
  }
}

function detectCardBrand(digits: string): string {
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length <= 4) return clean;
  return `•••• ${clean.slice(-4)}`;
}

function getClientIp(req: Request): string {
  const ip = typeof req.ip === 'string' ? req.ip.trim() : '';
  return ip || 'local';
}

const authSignUpLimiter = new SlidingWindowRateLimiter({ maxRequests: 10, windowMs: 10 * 60 * 1000 });
const authLoginLimiter = new SlidingWindowRateLimiter({ maxRequests: 15, windowMs: 5 * 60 * 1000 });
const authAccountLimiter = new SlidingWindowRateLimiter({ maxRequests: 8, windowMs: 5 * 60 * 1000 });
const authOtpVerifyLimiter = new SlidingWindowRateLimiter({ maxRequests: 15, windowMs: 5 * 60 * 1000 });
const authOtpResendLimiter = new SlidingWindowRateLimiter({ maxRequests: 6, windowMs: 5 * 60 * 1000 });
const reviewLimiter = new SlidingWindowRateLimiter({ maxRequests: 12, windowMs: 5 * 60 * 1000 });
const orderLimiter = new SlidingWindowRateLimiter({ maxRequests: 20, windowMs: 5 * 60 * 1000 });
const aiSpeciesLimiter = new SlidingWindowRateLimiter({ maxRequests: 25, windowMs: 5 * 60 * 1000 });

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (
      req.path.startsWith('/api/auth') ||
      req.path.startsWith('/api/orders') ||
      req.path.startsWith('/api/seller') ||
      req.path.startsWith('/api/admin') ||
      req.path.startsWith('/api/notifications') ||
      req.path.startsWith('/api/species') ||
      req.path.startsWith('/api/ai')
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.use(express.json({ limit: '4096kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'furnicart-api' });
  });

  // Authentication Routes
  app.post('/api/auth/signup', (req, res) => {
    const ipDecision = authSignUpLimiter.consume(`signup:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many sign-up attempts. Please wait a few minutes before trying again.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid sign-up request payload.' });
      return;
    }

    const body = req.body as Partial<SignUpInput>;
    const requestedRole: UserRole = body?.role === 'seller' ? 'seller' : 'customer';
    const payload: SignUpInput = {
      fullName: typeof body?.fullName === 'string' ? body.fullName : '',
      email: typeof body?.email === 'string' ? body.email : '',
      password: typeof body?.password === 'string' ? body.password : '',
      phone: typeof body?.phone === 'string' ? body.phone : '',
      role: requestedRole,
      shopName: typeof body?.shopName === 'string' ? body.shopName : '',
    };

    const validation = validateSignUpInput(payload);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check your registration details.',
        errors: validation.errors,
      });
      return;
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const role: UserRole = isConfiguredAdminEmail(normalizedEmail, process.env.ADMIN_EMAILS)
      ? 'admin'
      : requestedRole;
    const store = ensureStore();
    if (store.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please log in instead.',
        errors: { email: 'Email is already registered.' },
      });
      return;
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      fullName: payload.fullName.trim().slice(0, 80),
      email: normalizedEmail,
      phone: payload.phone ? payload.phone.trim().slice(0, 24) : '',
      role,
      shopName: role === 'seller' && payload.shopName ? payload.shopName.trim().slice(0, 60) : undefined,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(payload.password),
    };

    const firstName = newUser.fullName.split(/\s+/)[0] || 'there';
    const welcomeNotification: UserNotification = {
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: newUser.id,
      title:
        role === 'admin'
          ? `Welcome, Administrator ${firstName}`
          : role === 'seller'
            ? `Welcome to Seller Center, ${firstName}!`
            : `Welcome to FurniCart, ${firstName}!`,
      message:
        role === 'admin'
          ? 'Your administrator profile is verified with access to the FurniCart Admin Control Panel.'
          : role === 'seller'
            ? `${newUser.shopName ?? 'Your workshop'} is active. Manage listings, inventory, and customer shipment trackers here.`
            : 'Your account is ready. Your timber orders, freight updates, and receipts will appear here.',
      category: 'welcome',
      read: false,
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    store.notifications.unshift(welcomeNotification);
    saveStore(store);

    const token = createSessionToken(newUser.id, newUser.tokenVersion ?? 0);
    const user = toPublicUser(newUser);
    res.status(201).json({
      token,
      user,
      notifications: getUserNotifications(store, newUser.id),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ipDecision = authLoginLimiter.consume(`login-ip:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many login attempts from this connection. Please try again shortly.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid login payload.' });
      return;
    }

    const body = req.body as Partial<LoginInput>;
    const payload: LoginInput = {
      email: typeof body?.email === 'string' ? body.email : '',
      password: typeof body?.password === 'string' ? body.password : '',
    };

    const validation = validateLoginInput(payload);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please enter a valid email and password.',
        errors: validation.errors,
      });
      return;
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const acctDecision = authAccountLimiter.consume(`login-acct:${normalizedEmail}`);
    if (!acctDecision.allowed) {
      res.setHeader('Retry-After', String(acctDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many login attempts for this account. Please wait a few minutes and try again.',
      });
      return;
    }

    const store = ensureStore();
    const existing = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!existing || !verifyPassword(payload.password, existing.passwordHash)) {
      res.status(401).json({
        error: 'Invalid email or password.',
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const jti = crypto.randomBytes(8).toString('hex');
    const expiresAt = Date.now() + 5 * 60 * 1000;
    const nowIso = new Date().toISOString();
    const maskedEmail = maskEmailAddress(existing.email);

    store.loginOtps[existing.id] = {
      jti,
      email: existing.email.toLowerCase(),
      codeHash: hashLoginOtp(existing.id, jti, code),
      expiresAt,
      attempts: 0,
      createdAt: nowIso,
    };

    store.notifications.unshift({
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: existing.id,
      title: 'Login Verification Code Sent',
      message: `A 6-digit one-time verification code was sent to ${maskedEmail} for sign-in.`,
      category: 'account',
      read: false,
      createdAt: nowIso,
    });
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }
    saveStore(store);

    const challengeToken = createLoginChallengeToken(existing.id, jti, expiresAt);
    res.json({
      requiresOtp: true,
      challengeToken,
      maskedEmail,
      expiresInSeconds: 300,
      deliveryChannel: 'preview',
      previewCode: code,
    });
  });

  app.post('/api/auth/login/resend-otp', (req, res) => {
    const ipDecision = authOtpResendLimiter.consume(`resend:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many verification code requests. Please wait a moment before resending.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid verification request.' });
      return;
    }
    const body = req.body as { challengeToken?: unknown };
    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken : '';
    const parsedChallenge = verifyLoginChallengeToken(challengeToken);
    if (!parsedChallenge) {
      res.status(401).json({
        error: 'Your verification session expired. Please log in again with your password.',
      });
      return;
    }

    const store = ensureStore();
    const existing = store.users.find((u) => u.id === parsedChallenge.sub);
    if (!existing) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    const activeRecord = store.loginOtps[existing.id];
    if (!activeRecord || activeRecord.jti !== parsedChallenge.jti) {
      res.status(401).json({
        error: 'Verification challenge is no longer active. Please log in again.',
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const nextJti = crypto.randomBytes(8).toString('hex');
    const expiresAt = Date.now() + 5 * 60 * 1000;
    const nowIso = new Date().toISOString();
    const maskedEmail = maskEmailAddress(existing.email);

    store.loginOtps[existing.id] = {
      jti: nextJti,
      email: existing.email.toLowerCase(),
      codeHash: hashLoginOtp(existing.id, nextJti, code),
      expiresAt,
      attempts: 0,
      createdAt: nowIso,
    };

    store.notifications.unshift({
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: existing.id,
      title: 'New Login Verification Code Sent',
      message: `A new 6-digit verification code was sent to ${maskedEmail}.`,
      category: 'account',
      read: false,
      createdAt: nowIso,
    });
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }
    saveStore(store);

    const nextChallengeToken = createLoginChallengeToken(existing.id, nextJti, expiresAt);
    res.json({
      sent: true,
      challengeToken: nextChallengeToken,
      maskedEmail,
      expiresInSeconds: 300,
      deliveryChannel: 'preview',
      previewCode: code,
    });
  });

  app.post('/api/auth/login/verify-otp', (req, res) => {
    const ipDecision = authOtpVerifyLimiter.consume(`verify:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many verification attempts. Please wait a few minutes and try again.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid verification payload.' });
      return;
    }
    const body = req.body as { challengeToken?: unknown; code?: unknown };
    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken : '';
    const code = typeof body?.code === 'string' ? body.code : '';

    const parsedChallenge = verifyLoginChallengeToken(challengeToken);
    if (!parsedChallenge) {
      res.status(401).json({
        error: 'Your verification session expired. Please enter your email and password again.',
      });
      return;
    }

    const validation = validateLoginOtpCode(code);
    if (!validation.valid) {
      res.status(400).json({
        error: validation.errors.code ?? 'Please enter the 6-digit verification code.',
        errors: validation.errors,
      });
      return;
    }

    const store = ensureStore();
    const existing = store.users.find((u) => u.id === parsedChallenge.sub);
    if (!existing) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    const otpRecord = store.loginOtps[existing.id];
    if (
      !otpRecord ||
      otpRecord.jti !== parsedChallenge.jti ||
      otpRecord.expiresAt < Date.now()
    ) {
      delete store.loginOtps[existing.id];
      saveStore(store);
      res.status(400).json({
        error: 'Your verification code has expired. Please request a new code or log in again.',
        errors: { code: 'Verification code expired.' },
      });
      return;
    }

    if (otpRecord.attempts >= 5) {
      delete store.loginOtps[existing.id];
      saveStore(store);
      res.status(429).json({
        error: 'Too many incorrect verification attempts. Please log in again with your password.',
        errors: { code: 'Too many incorrect attempts.' },
      });
      return;
    }

    const candidateBuf = Buffer.from(
      hashLoginOtp(existing.id, otpRecord.jti, code.trim()),
      'hex'
    );
    const expectedBuf = Buffer.from(otpRecord.codeHash, 'hex');
    const matches =
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf);

    if (!matches) {
      otpRecord.attempts += 1;
      saveStore(store);
      const remaining = Math.max(0, 5 - otpRecord.attempts);
      res.status(400).json({
        error: `Incorrect verification code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
        errors: { code: 'Incorrect 6-digit verification code.' },
      });
      return;
    }

    delete store.loginOtps[existing.id];
    applyConfiguredAdminPromotion(existing);
    saveStore(store);

    const token = createSessionToken(existing.id, existing.tokenVersion ?? 0);
    const user = toPublicUser(existing);
    res.json({
      token,
      user,
      notifications: getUserNotifications(store, existing.id),
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const store = ensureStore();
    const auth = authenticateRequest(req, store);
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const stored = store.users.find((u) => u.id === auth.id);
    if (stored && applyConfiguredAdminPromotion(stored)) {
      saveStore(store);
    }
    const publicUser = stored ? toPublicUser(stored) : auth;
    const notifications = getUserNotifications(store, publicUser.id);
    const hasAdmin = store.users.some((u) => u.role === 'admin');
    res.json({
      user: publicUser,
      unreadCount: notifications.filter((n) => !n.read).length,
      canBootstrapAdmin: !hasAdmin,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (user) {
      const storedUser = store.users.find((u) => u.id === user.id);
      if (storedUser) {
        storedUser.tokenVersion = (storedUser.tokenVersion ?? 0) + 1;
      }
      delete store.loginOtps[user.id];
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // Google Sign-In / OAuth Routes
  app.get('/api/auth/google/config', (req, res) => {
    const { configured } = getServerGoogleOAuthCredentials();
    const baseUrl = resolveAppBaseUrl(req);
    res.json({
      oauthConfigured: configured,
      callbackUrl: `${baseUrl}/auth/callback`,
    });
  });

  app.get('/api/auth/google/url', (req, res) => {
    const { clientId, configured } = getServerGoogleOAuthCredentials();
    if (!configured) {
      res.status(503).json({
        error:
          'Google OAuth Client ID and Client Secret are not configured.',
      });
      return;
    }
    const role: UserRole = req.query.role === 'seller' ? 'seller' : 'customer';
    const shopName = typeof req.query.shopName === 'string' ? req.query.shopName.slice(0, 60) : undefined;
    const baseUrl = resolveAppBaseUrl(req);
    const redirectUri = `${baseUrl}/auth/callback`;
    const openerOrigin = sanitizeOAuthOpenerOrigin(
      typeof req.query.origin === 'string' ? req.query.origin : undefined,
      baseUrl
    );
    const state = createGoogleOAuthState(role, shopName, openerOrigin);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'online',
      prompt: 'select_account',
      state,
    });
    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      callbackUrl: redirectUri,
    });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const { clientId, clientSecret, configured } = getServerGoogleOAuthCredentials();
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const stateRaw = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthErr = typeof req.query.error === 'string' ? req.query.error : '';
    const baseUrl = resolveAppBaseUrl(req);
    const parsedState = stateRaw ? verifyGoogleOAuthState(stateRaw) : null;
    const targetOrigin = sanitizeOAuthOpenerOrigin(parsedState?.openerOrigin, baseUrl);

    const sendPopupResult = (payload: Record<string, unknown>) => {
      const safeJson = escapeJsonForInlineScript(payload);
      const safeTargetOrigin = escapeJsonForInlineScript(targetOrigin);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><link rel="icon" type="image/png" href="/favicon-32x32.png" /><title>FurniCart Google Sign-In</title></head>
<body style="font-family:sans-serif;background:#F7F3EA;color:#241714;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
  <p>Completing FurniCart Google authentication...</p>
  <script>
    (function () {
      var payload = ${safeJson};
      var targetOrigin = ${safeTargetOrigin};
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(payload, targetOrigin);
      }
      window.close();
    })();
  </script>
</body>
</html>`);
    };

    if (oauthErr || !code) {
      sendPopupResult({
        type: 'GOOGLE_OAUTH_ERROR',
        error: oauthErr
          ? `Google sign-in returned "${oauthErr}". Check your Google OAuth consent screen or Client ID settings.`
          : 'Google sign-in was cancelled or denied.',
      });
      return;
    }

    if (!parsedState || !configured) {
      sendPopupResult({
        type: 'GOOGLE_OAUTH_ERROR',
        error: !configured
          ? 'Google OAuth Client ID and Client Secret are missing or incomplete.'
          : 'Invalid or expired Google OAuth session state.',
      });
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: `${baseUrl}/auth/callback`,
          grant_type: 'authorization_code',
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        const oauthCode = tokenJson.error || 'token_exchange_failed';
        sendPopupResult({
          type: 'GOOGLE_OAUTH_ERROR',
          error: `Google OAuth verification failed (${oauthCode}). Verify GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET and authorized redirect URI.`,
        });
        return;
      }

      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const profile = (await profileRes.json()) as {
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };
      if (!profileRes.ok || !profile.email) {
        sendPopupResult({
          type: 'GOOGLE_OAUTH_ERROR',
          error: 'Could not read Google account profile.',
        });
        return;
      }

      const store = ensureStore();
      const { userRecord } = upsertGoogleAccount(store, {
        email: profile.email,
        fullName: profile.name || profile.email.split('@')[0] || 'FurniCart User',
        avatarUrl: typeof profile.picture === 'string' ? profile.picture : undefined,
        role: parsedState.role,
        shopName: parsedState.shopName,
      });

      const token = createSessionToken(userRecord.id, userRecord.tokenVersion ?? 0);
      sendPopupResult({
        type: 'GOOGLE_OAUTH_SUCCESS',
        token,
        user: toPublicUser(userRecord),
        notifications: getUserNotifications(store, userRecord.id),
      });
    } catch {
      sendPopupResult({
        type: 'GOOGLE_OAUTH_ERROR',
        error: 'Network error while completing Google sign-in.',
      });
    }
  });

  app.post('/api/auth/google', (req, res) => {
    const ipDecision = authLoginLimiter.consume(`google:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many Google sign-in attempts. Please wait a moment before trying again.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid Google sign-in payload.' });
      return;
    }
    const body = req.body as {
      email?: unknown;
      fullName?: unknown;
      avatarUrl?: unknown;
      role?: unknown;
      shopName?: unknown;
    };

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const role: UserRole = body.role === 'seller' ? 'seller' : 'customer';
    const shopName = typeof body.shopName === 'string' ? body.shopName.trim() : '';
    const rawAvatar = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : '';
    const errors: Record<string, string> = {};

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please select or enter a valid Google email address.';
    }
    if (fullName.length < 2 || fullName.length > 80) {
      errors.fullName = 'Please enter your Google profile name (at least 2 characters).';
    }
    if (role === 'seller' && shopName.length > 0 && shopName.length < 2) {
      errors.shopName = 'Workshop name must be at least 2 characters.';
    }

    let safeAvatar: string | undefined;
    if (rawAvatar.length > 0) {
      const check = validateProductImageUrl(rawAvatar);
      if (check.valid) {
        safeAvatar = check.normalized;
      }
    }

    if (Object.keys(errors).length > 0) {
      res.status(400).json({
        error: 'Please check your Google account profile details.',
        errors,
      });
      return;
    }

    const store = ensureStore();
    const { userRecord, isNewAccount } = upsertGoogleAccount(store, {
      email,
      fullName,
      avatarUrl: safeAvatar,
      role,
      shopName: role === 'seller' ? shopName || undefined : undefined,
    });

    const token = createSessionToken(userRecord.id, userRecord.tokenVersion ?? 0);
    res.json({
      token,
      user: toPublicUser(userRecord),
      notifications: getUserNotifications(store, userRecord.id),
      isNewAccount,
    });
  });

  // Notification Routes
  app.get('/api/notifications', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Please log in to view saved notifications.' });
      return;
    }
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    });
  });

  app.patch('/api/notifications/:id/read', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const notif = store.notifications.find((n) => n.id === req.params.id && n.userId === user.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    notif.read = true;
    saveStore(store);
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    });
  });

  app.post('/api/notifications/read-all', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    for (const notif of store.notifications) {
      if (notif.userId === user.id) {
        notif.read = true;
      }
    }
    saveStore(store);
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: 0,
    });
  });

  app.delete('/api/notifications/:id', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const before = store.notifications.length;
    store.notifications = store.notifications.filter(
      (n) => !(n.id === req.params.id && n.userId === user.id)
    );
    if (store.notifications.length === before) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    saveStore(store);
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    });
  });

  // Catalog & Verified Tree Species Routes
  app.get('/api/catalog', (_req, res) => {
    const store = ensureStore();
    const allSpecies = getAllSpecies(store);
    const products = getLiveProducts(store);
    res.json({
      categories: CATEGORIES,
      treeSpecies: allSpecies,
      products,
      priceBounds: getCatalogPriceBounds(products, allSpecies),
    });
  });

  app.get('/api/species', (_req, res) => {
    const store = ensureStore();
    res.json({
      treeSpecies: getAllSpecies(store),
    });
  });

  app.post('/api/ai/identify-species', async (req, res) => {
    const ipDecision = aiSpeciesLimiter.consume(`ai-species:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many AI identification scans right now. Please wait a minute and try again.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid AI timber scan request.' });
      return;
    }

    const body = req.body as {
      imageDataUrl?: unknown;
      imageBase64?: unknown;
      mimeType?: unknown;
      specimenPart?: unknown;
      regionHint?: unknown;
      notes?: unknown;
    };

    let mimeType = '';
    let base64Data = '';

    const rawDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';
    const dataUrlMatch = rawDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (dataUrlMatch) {
      mimeType = dataUrlMatch[1] === 'image/jpg' ? 'image/jpeg' : dataUrlMatch[1];
      base64Data = dataUrlMatch[2];
    } else if (typeof body.imageBase64 === 'string' && typeof body.mimeType === 'string') {
      const normalizedMime = body.mimeType.trim().toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : body.mimeType.trim().toLowerCase();
      const cleanedBase64 = body.imageBase64.trim().replace(/\s+/g, '');
      if (
        (normalizedMime === 'image/png' ||
          normalizedMime === 'image/jpeg' ||
          normalizedMime === 'image/webp') &&
        /^[A-Za-z0-9+/=]+$/.test(cleanedBase64) &&
        cleanedBase64.length > 0
      ) {
        mimeType = normalizedMime;
        base64Data = cleanedBase64;
      }
    }

    if (!mimeType || !base64Data) {
      res.status(400).json({
        error: 'Please upload or capture a PNG, JPG, or WebP photo of lumber grain, bark, or leaves.',
      });
      return;
    }
    if (base64Data.length > 3_500_000) {
      res.status(413).json({
        error: 'Image file is too large for analysis. Please upload a photo under 2.5 MB.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in AI Studio Secrets.',
      });
      return;
    }

    const specimenPart =
      typeof body.specimenPart === 'string' && body.specimenPart.trim().length > 0
        ? body.specimenPart.trim().slice(0, 60)
        : 'Raw lumber grain, bark, or leaves';
    const rawHint =
      typeof body.notes === 'string' && body.notes.trim().length > 0
        ? body.notes.trim()
        : typeof body.regionHint === 'string' && body.regionHint.trim().length > 0
          ? body.regionHint.trim()
          : '';
    const regionHint = rawHint.length > 0 ? rawHint.slice(0, 120) : 'Philippines / Tropical Asia';

    const extractGeminiErrorInfo = (err: unknown): { statusCode: number; message: string; transient: boolean } => {
      const rawMessage = err instanceof Error ? err.message : String(err ?? 'AI analysis failed');
      let parsedMessage = rawMessage;
      let code = 502;
      let statusLabel = '';

      const jsonMatch = rawMessage.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]) as {
            error?: { code?: unknown; message?: unknown; status?: unknown };
            code?: unknown;
            message?: unknown;
            status?: unknown;
          };
          const inner = parsed.error ?? parsed;
          if (typeof inner.message === 'string' && inner.message.trim().length > 0) {
            parsedMessage = inner.message.trim();
          }
          if (typeof inner.code === 'number') {
            code = inner.code;
          }
          if (typeof inner.status === 'string') {
            statusLabel = inner.status.toUpperCase();
          }
        } catch {
          // Keep original rawMessage fallback if JSON parsing fails
        }
      }

      const combined = `${statusLabel} ${parsedMessage}`.toLowerCase();
      const transient =
        code === 503 ||
        code === 429 ||
        statusLabel === 'UNAVAILABLE' ||
        statusLabel === 'RESOURCE_EXHAUSTED' ||
        combined.includes('high demand') ||
        combined.includes('temporarily unavailable') ||
        combined.includes('overloaded');

      return {
        statusCode: transient ? 503 : 502,
        message: parsedMessage.replace(/\s+/g, ' ').trim(),
        transient,
      };
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const maxAttempts = 2;
      let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let lastErr: unknown = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: base64Data,
                  },
                },
                {
                  text: [
                    `Inspect this uploaded photograph for FurniCart architectural timber certification.`,
                    `Specimen context provided: ${specimenPart}. Harvest origin hint: ${regionHint}.`,
                    `Identify the tree/wood species using botanical morphology, heartwood/sapwood tone, pore arrangement, medullary rays, bark texture, or leaf venation.`,
                    `CRITICAL VERIFICATION RULE: If the image does NOT clearly depict identifiable tree bark, leaves, foliage, or raw/milled wood grain (e.g. blank wall, human face, plastic object, cartoon, blurry indistinct texture, synthetic laminate), or if the species cannot be confidently identified, set isUnidentified=true, predictedSpecies="Unidentified", scientificName="Species Indeterminate", and confidencePercent below 45.`,
                    `Only set isUnidentified=false and confidencePercent >= 70 when distinctive natural wood/tree traits clearly support a real tree species.`,
                  ].join(' '),
                },
              ],
            },
            config: {
              systemInstruction:
                'You are a master dendrologist and Philippine/tropical wood anatomist certifying hardwood timber specimens for FurniCart. Respond strictly in structured JSON.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  predictedSpecies: {
                    type: Type.STRING,
                    description: 'Common tree/timber name (e.g., Narra, Palawan Ipil, Mahogany, or "Unidentified")',
                  },
                  scientificName: {
                    type: Type.STRING,
                    description: 'Botanical Latin binomial (e.g., Pterocarpus indicus, or "Species Indeterminate")',
                  },
                  confidencePercent: {
                    type: Type.NUMBER,
                    description: 'Identification confidence integer from 0 to 100',
                  },
                  isUnidentified: {
                    type: Type.BOOLEAN,
                    description: 'True if the photo is not real tree/wood material or cannot be reliably identified',
                  },
                  suggestedToneHex: {
                    type: Type.STRING,
                    description: 'Representative heartwood 6-digit hex color code like #A64B2A',
                  },
                  suggestedGrainHex: {
                    type: Type.STRING,
                    description: 'Darker latewood grain vein 6-digit hex color code like #702D16',
                  },
                  suggestedOrigin: {
                    type: Type.STRING,
                    description: 'Primary Philippine or tropical provenance region',
                  },
                  estimatedHardnessLbf: {
                    type: Type.NUMBER,
                    description: 'Estimated Janka hardness in lbf (integer 300-4000)',
                  },
                  hardnessAndGrainNotes: {
                    type: Type.STRING,
                    description: 'Concise artisan summary of grain pattern, density, and joinery character',
                  },
                  reasoning: {
                    type: Type.STRING,
                    description: 'Brief visual botanical/grain evidence explaining the classification',
                  },
                },
                required: [
                  'predictedSpecies',
                  'scientificName',
                  'confidencePercent',
                  'isUnidentified',
                  'suggestedToneHex',
                  'suggestedGrainHex',
                  'suggestedOrigin',
                  'estimatedHardnessLbf',
                  'hardnessAndGrainNotes',
                  'reasoning',
                ],
              },
            },
          });
          break;
        } catch (attemptErr) {
          lastErr = attemptErr;
          const info = extractGeminiErrorInfo(attemptErr);
          if (!info.transient || attempt === maxAttempts) {
            throw attemptErr;
          }
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }

      if (!response) {
        throw lastErr ?? new Error('AI analysis unavailable');
      }

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({
          error: 'AI Timber Identifier returned an empty analysis. Please try another photo.',
        });
        return;
      }

      const parsedJson = JSON.parse(rawText) as Record<string, unknown>;
      const evaluated = evaluateAiSpeciesCandidate(parsedJson);
      const scan: AiSpeciesScanResult = evaluated.verified
        ? {
            ...evaluated,
            verificationToken: createSpeciesVerificationToken(evaluated),
          }
        : evaluated;

      res.json({ scan });
    } catch (err) {
      const info = extractGeminiErrorInfo(err);
      if (info.transient) {
        res.status(503).json({
          error:
            'AI Species Identifier is temporarily busy due to high model demand. Please click Identify Species again in a few seconds.',
        });
        return;
      }
      res.status(502).json({
        error: `Could not complete AI timber analysis: ${info.message}`,
      });
    }
  });

  app.post('/api/species', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please sign in with a Seller Google account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({
        error: 'Only Seller accounts can register AI-verified tree species.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid tree species registration payload.' });
      return;
    }

    const body = req.body as Partial<CustomSpeciesInput>;
    const payload: CustomSpeciesInput = {
      name: typeof body.name === 'string' ? body.name : '',
      botanical: typeof body.botanical === 'string' ? body.botanical : '',
      origin: typeof body.origin === 'string' ? body.origin : '',
      toneHex: typeof body.toneHex === 'string' ? body.toneHex : '',
      grainHex: typeof body.grainHex === 'string' ? body.grainHex : undefined,
      hardnessLbf: Number(body.hardnessLbf),
      grainNote: typeof body.grainNote === 'string' ? body.grainNote : '',
      priceMultiplier: Number(body.priceMultiplier),
      verificationToken: typeof body.verificationToken === 'string' ? body.verificationToken : '',
    };

    const allSpecies = getAllSpecies(store);
    const validation = validateCustomSpeciesInput(payload, allSpecies);
    const verifiedToken = payload.verificationToken
      ? verifySpeciesVerificationToken(payload.verificationToken)
      : null;

    if (!verifiedToken || !verifiedToken.verified) {
      res.status(400).json({
        error: UNIDENTIFIED_SPECIES_BLOCK_MESSAGE,
        errors: {
          ...validation.errors,
          verificationToken: UNIDENTIFIED_SPECIES_BLOCK_MESSAGE,
        },
      });
      return;
    }

    if (!validation.valid) {
      res.status(400).json({
        error:
          validation.errors.verificationToken ??
          validation.errors.name ??
          'Please verify every field before publishing this timber species.',
        errors: validation.errors,
      });
      return;
    }

    const toneHex = normalizeHexColor(payload.toneHex) ?? '#8F5E51';
    const grainHex = normalizeHexColor(payload.grainHex) ?? deriveGrainHexFromTone(toneHex);
    const nowIso = new Date().toISOString();

    const newSpecies: TreeSpecies = {
      id: createDynamicSpeciesSlug(payload.name, allSpecies),
      name: payload.name.trim().slice(0, 48),
      botanical: payload.botanical.trim().slice(0, 80),
      origin: payload.origin.trim().slice(0, 80),
      toneHex,
      grainHex,
      hardnessLbf: Math.round(payload.hardnessLbf),
      grainNote: payload.grainNote.trim().slice(0, 320),
      priceMultiplier: Math.round(payload.priceMultiplier * 100) / 100,
      aiVerified: true,
      confidencePercent: verifiedToken.confidencePercent,
      isCustom: true,
      addedBySellerId: seller.id,
      addedByShopName: seller.shopName || seller.fullName,
      verifiedAt: nowIso,
    };

    store.customSpecies.push(newSpecies);
    saveStore(store);

    res.status(201).json({
      species: newSpecies,
      treeSpecies: getAllSpecies(store),
    });
  });

  app.delete('/api/species/:id', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller || seller.role !== 'seller') {
      res.status(403).json({ error: 'Seller authentication required.' });
      return;
    }
    const spId = req.params.id;
    const match = store.customSpecies.find((s) => s.id === spId);
    if (!match) {
      res.status(404).json({ error: 'Custom tree species not found or is a protected native base species.' });
      return;
    }
    if (match.addedBySellerId && match.addedBySellerId !== seller.id) {
      res.status(403).json({ error: 'You can only remove custom species registered by your shop.' });
      return;
    }
    store.customSpecies = store.customSpecies.filter((s) => s.id !== spId);
    for (const prod of store.customProducts) {
      if (prod.availableSpecies.includes(spId)) {
        const filtered = prod.availableSpecies.filter((id) => id !== spId);
        prod.availableSpecies = filtered.length > 0 ? filtered : ['narra'];
        if (!prod.availableSpecies.includes(prod.defaultSpecies)) {
          prod.defaultSpecies = prod.availableSpecies[0];
        }
      }
    }
    saveStore(store);
    res.json({ treeSpecies: getAllSpecies(store) });
  });

  app.get('/api/products', (req, res) => {
    const store = ensureStore();
    const allSpecies = getAllSpecies(store);
    const products = getLiveProducts(store);

    const categoryRaw = typeof req.query.category === 'string' ? req.query.category : 'All';
    const category = CATEGORIES.includes(categoryRaw as FurnitureCategory)
      ? (categoryRaw as FurnitureCategory)
      : 'All';

    const speciesRaw = typeof req.query.species === 'string' ? req.query.species : 'all';
    const speciesValid =
      speciesRaw === 'all' || allSpecies.some((s) => s.id === speciesRaw);
    const species = speciesValid ? (speciesRaw as TreeSpeciesId | 'all') : 'all';

    const minPrice =
      typeof req.query.minPrice === 'string' && req.query.minPrice !== ''
        ? Math.max(0, Number(req.query.minPrice) || 0)
        : 0;
    const maxPrice =
      typeof req.query.maxPrice === 'string' && req.query.maxPrice !== ''
        ? Math.max(0, Number(req.query.maxPrice) || 999999)
        : 999999;

    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : '';
    const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const sort: SortOption = ['featured', 'rating-desc', 'price-asc', 'price-desc', 'name-asc'].includes(sortRaw)
      ? (sortRaw as SortOption)
      : 'featured';

    const filtered = filterAndSortProducts(
      products,
      {
        category,
        species,
        minPrice,
        maxPrice,
        search,
        sort,
      },
      allSpecies
    );

    res.json({
      products: filtered,
      totalCount: filtered.length,
    });
  });

  // Product Reviews & Star-Rating Routes
  app.get('/api/products/:id/reviews', (req, res) => {
    const store = ensureStore();
    const products = getLiveProducts(store);
    const product = products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Furniture product not found.' });
      return;
    }
    const reviews = store.reviews
      .filter((r) => r.productId === product.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    res.json({
      productId: product.id,
      summary: computeProductRatingSummary(store.reviews, product.id),
      reviews,
    });
  });

  app.post('/api/products/:id/reviews', (req, res) => {
    const ipDecision = reviewLimiter.consume(`review:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many review submissions. Please wait a moment and try again.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid review payload.' });
      return;
    }

    const store = ensureStore();
    const products = getLiveProducts(store);
    const product = products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Furniture product not found.' });
      return;
    }

    const authUser = authenticateRequest(req, store);
    if (authUser?.role === 'seller') {
      res.status(403).json({
        error: 'Seller accounts cannot submit product reviews. Switch to a Customer account to review furniture.',
      });
      return;
    }

    const body = req.body as Partial<ProductReviewInput>;
    const payload: ProductReviewInput = {
      authorName: authUser
        ? authUser.fullName
        : typeof body?.authorName === 'string'
          ? body.authorName
          : '',
      rating: Number(body?.rating),
      title: typeof body?.title === 'string' ? body.title : '',
      comment: typeof body?.comment === 'string' ? body.comment : '',
      speciesId:
        typeof body?.speciesId === 'string' && body.speciesId.trim().length > 0
          ? (body.speciesId.trim() as TreeSpeciesId)
          : undefined,
    };

    const allSpecies = getAllSpecies(store);
    const validation = validateProductReviewInput(payload, product.availableSpecies, allSpecies);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check your review details.',
        errors: validation.errors,
      });
      return;
    }

    const verifiedPurchase = Boolean(
      authUser &&
        store.orders.some(
          (o) =>
            o.userId === authUser.id &&
            o.quote.items.some((item) => item.productId === product.id)
        )
    );

    const speciesObj = payload.speciesId ? getSpeciesById(payload.speciesId, allSpecies) : undefined;
    const nowIso = new Date().toISOString();
    const review: ProductReview = {
      id: `rev_${crypto.randomBytes(6).toString('hex')}`,
      productId: product.id,
      authorId: authUser?.id,
      authorName: payload.authorName.trim().slice(0, 60),
      rating: payload.rating,
      title: payload.title?.trim() ? payload.title.trim().slice(0, 80) : undefined,
      comment: payload.comment.trim().slice(0, 600),
      speciesId: payload.speciesId,
      speciesName: speciesObj?.name,
      verifiedPurchase,
      createdAt: nowIso,
    };

    store.reviews.unshift(review);
    if (store.reviews.length > 500) {
      store.reviews = store.reviews.slice(0, 500);
    }

    if (product.sellerId && product.sellerId !== 'studio') {
      const owningSeller = store.users.find(
        (u) => u.role === 'seller' && u.id === product.sellerId
      );
      if (owningSeller) {
        store.notifications.unshift({
          id: `notif_${crypto.randomBytes(6).toString('hex')}`,
          userId: owningSeller.id,
          title: `New ${review.rating}★ Review · ${product.name}`,
          message: `${review.authorName}: "${review.comment.slice(0, 90)}${review.comment.length > 90 ? '...' : ''}"`,
          category: 'account',
          read: false,
          createdAt: nowIso,
        });
        if (store.notifications.length > 400) {
          store.notifications = store.notifications.slice(0, 400);
        }
      }
    }

    saveStore(store);

    const reviews = store.reviews
      .filter((r) => r.productId === product.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    res.status(201).json({
      review,
      summary: computeProductRatingSummary(store.reviews, product.id),
      reviews,
    });
  });

  app.post('/api/checkout/quote', (req, res) => {
    const body = req.body as { items?: unknown };
    if (!body || !Array.isArray(body.items)) {
      res.status(400).json({ error: 'Invalid cart items array.' });
      return;
    }

    const sanitizedItems: CartItemInput[] = body.items
      .filter(
        (entry): entry is CartItemInput =>
          typeof entry === 'object' &&
          entry !== null &&
          typeof (entry as CartItemInput).productId === 'string' &&
          typeof (entry as CartItemInput).speciesId === 'string' &&
          typeof (entry as CartItemInput).quantity === 'number'
      )
      .slice(0, 50);

    const store = ensureStore();
    const allSpecies = getAllSpecies(store);
    const products = getLiveProducts(store);
    const quote = calculateCartTotals(sanitizedItems, products, allSpecies);
    res.json({ quote });
  });

  app.post('/api/orders', (req, res) => {
    const ipDecision = orderLimiter.consume(`order:${getClientIp(req)}`);
    if (!ipDecision.allowed) {
      res.setHeader('Retry-After', String(ipDecision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many checkout attempts. Please wait a few minutes before retrying.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }
    const payload = req.body as unknown as CheckoutPayload;

    const store = ensureStore();
    const allSpecies = getAllSpecies(store);
    const authUser = authenticateRequest(req, store);
    if (!authUser) {
      res.status(401).json({
        error: 'Please sign in with Google before placing an order.',
      });
      return;
    }
    if (authUser.role === 'seller') {
      res.status(403).json({
        error: 'Seller accounts cannot place buyer orders. Log out or switch to a Customer account to buy furniture.',
      });
      return;
    }

    const products = getLiveProducts(store);
    const validation = validateCheckoutPayload(payload, products);

    if (!validation.valid) {
      res.status(400).json({
        error: 'Please review the highlighted checkout fields.',
        errors: validation.errors,
      });
      return;
    }

    const fullQuote = calculateCartTotals(payload.items, products, allSpecies);
    const sellerGroups = groupCartItemsBySeller(payload.items, products);
    if (fullQuote.items.length === 0 || fullQuote.total <= 0 || sellerGroups.length === 0) {
      res.status(400).json({ error: 'Your cart contains no valid orderable seller furniture.' });
      return;
    }

    // Aggregate requested quantity per productId across cart entries and check stock atomically
    const qtyByProductId = new Map<string, number>();
    for (const item of fullQuote.items) {
      qtyByProductId.set(item.productId, (qtyByProductId.get(item.productId) ?? 0) + item.quantity);
    }
    for (const [productId, requestedQty] of qtyByProductId.entries()) {
      const product = products.find((p) => p.id === productId);
      const current = store.stockByProductId[productId] ?? product?.inStockCount ?? 0;
      if (current < requestedQty) {
        res.status(409).json({
          error: `Insufficient stock for ${product?.name ?? productId}. Available: ${current}.`,
        });
        return;
      }
    }
    for (const [productId, requestedQty] of qtyByProductId.entries()) {
      const current = store.stockByProductId[productId] ?? 0;
      store.stockByProductId[productId] = current - requestedQty;
    }

    const refSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    let paymentStatus: OrderRecord['paymentStatus'] = 'Paid';
    let paymentSummary = '';
    let paymentReference = `PAY-${refSuffix}`;

    if (payload.payment.method === 'card') {
      const digits = (payload.payment.cardNumber ?? '').replace(/\D/g, '');
      const brand = detectCardBrand(digits);
      paymentSummary = `${brand} ending in •••• ${digits.slice(-4)}`;
    } else if (payload.payment.method === 'ewallet') {
      const provider = payload.payment.walletProvider ?? 'GCash';
      const masked = maskPhone(payload.payment.walletPhone ?? '');
      paymentSummary = `${provider} (${masked})`;
    } else if (payload.payment.method === 'bank_transfer') {
      paymentSummary = `${payload.payment.bankName?.trim()} Transfer`;
      paymentReference = payload.payment.transferReference?.trim().toUpperCase() || paymentReference;
    } else {
      paymentStatus = 'Pending COD Collection';
      paymentSummary = 'Cash on Delivery';
      paymentReference = `COD-${refSuffix}`;
    }

    const nowIso = new Date().toISOString();
    const createdOrders: OrderRecord[] = [];
    const customerNotifications: UserNotification[] = [];

    for (const group of sellerGroups) {
      const groupQuote = calculateCartTotals(group.items, products, allSpecies);
      const orderNumber = `FC-${store.nextOrderSeq}`;
      store.nextOrderSeq += 1;

      const order: OrderRecord = {
        orderNumber,
        userId: authUser?.id,
        sellerId: group.sellerId,
        sellerName: group.sellerName,
        createdAt: nowIso,
        status: 'Confirmed',
        paymentStatus,
        paymentMethod: payload.payment.method,
        paymentSummary,
        paymentReference,
        shipping: {
          fullName: payload.shipping.fullName.trim(),
          email: payload.shipping.email.trim(),
          phone: payload.shipping.phone.trim(),
          address: payload.shipping.address.trim(),
          city: payload.shipping.city.trim(),
          postalCode: payload.shipping.postalCode.trim(),
          notes: payload.shipping.notes ? payload.shipping.notes.trim().slice(0, 300) : '',
        },
        quote: groupQuote,
        shipment: {
          courier: 'In-House Timber Fleet',
          trackingNumber: `FC-TRK-${orderNumber.replace('FC-', '')}`,
          estimatedDelivery: '3–5 business days',
          currentLocation: `${group.sellerName} Workshop`,
          updatedAt: nowIso,
          history: [
            {
              id: `evt_${crypto.randomBytes(4).toString('hex')}`,
              status: 'Confirmed',
              location: `${group.sellerName} Workshop`,
              note: `Order received by ${group.sellerName} and queued for timber preparation.`,
              timestamp: nowIso,
              updatedBy: group.sellerName,
            },
          ],
        },
      };

      createdOrders.push(order);
      store.orders.unshift(order);

      const orderNotification: UserNotification = {
        id: `notif_${crypto.randomBytes(6).toString('hex')}`,
        userId: authUser?.id,
        title: `Order ${orderNumber} Confirmed`,
        message: `${group.sellerName} · ${groupQuote.itemCount} ${groupQuote.itemCount === 1 ? 'piece' : 'pieces'} · ${formatPeso(groupQuote.total)} (${paymentSummary}).`,
        category: 'order',
        read: false,
        createdAt: nowIso,
        orderNumber,
      };
      customerNotifications.push(orderNotification);
      if (authUser) {
        store.notifications.unshift(orderNotification);
      }

      // Notify ONLY the owning seller whose products were ordered
      const owningSeller = store.users.find(
        (u) => u.role === 'seller' && u.id === group.sellerId
      );
      if (owningSeller) {
        store.notifications.unshift({
          id: `notif_${crypto.randomBytes(6).toString('hex')}`,
          userId: owningSeller.id,
          title: `New Order ${orderNumber}`,
          message: `${order.shipping.fullName} (${order.shipping.city}) ordered ${groupQuote.itemCount} ${groupQuote.itemCount === 1 ? 'piece' : 'pieces'} · ${formatPeso(groupQuote.total)}.`,
          category: 'order',
          read: false,
          createdAt: nowIso,
          orderNumber,
        });
      }
    }

    if (store.orders.length > 100) {
      store.orders = store.orders.slice(0, 100);
    }
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }
    saveStore(store);

    res.status(201).json({
      order: createdOrders[0],
      orders: createdOrders,
      notification: customerNotifications[0],
    });
  });

  app.get('/api/orders', (req, res) => {
    const store = ensureStore();
    const authUser = authenticateRequest(req, store);
    const liveProducts = getLiveProducts(store);
    const orderNumberQuery =
      typeof req.query.orderNumber === 'string' ? req.query.orderNumber.trim().toUpperCase() : '';
    const verificationEmail =
      typeof req.query.email === 'string' ? req.query.email.trim().slice(0, 120) : '';

    if (orderNumberQuery) {
      const requestedTokens = orderNumberQuery
        .split(/[,\s]+/)
        .map((t) => t.trim())
        .filter((t) => /^FC-\d{1,8}$/i.test(t))
        .slice(0, 5);
      if (requestedTokens.length === 0) {
        res.json({ orders: [] });
        return;
      }
      const matched = store.orders
        .filter((o) => requestedTokens.includes(o.orderNumber.toUpperCase()))
        .map((o) => sanitizeOrderForRequester(o, authUser, liveProducts, verificationEmail));
      res.json({ orders: matched });
      return;
    }

    if (authUser) {
      const userOrders = store.orders
        .filter((o) => o.userId === authUser.id)
        .slice(0, 25)
        .map((o) => sanitizeOrderForRequester(o, authUser, liveProducts));
      res.json({ orders: userOrders });
      return;
    }

    res.json({ orders: [] });
  });

  app.get('/api/orders/:orderNumber', (req, res) => {
    const store = ensureStore();
    const authUser = authenticateRequest(req, store);
    const liveProducts = getLiveProducts(store);
    const target = req.params.orderNumber.trim().toUpperCase();
    const verificationEmail =
      typeof req.query.email === 'string' ? req.query.email.trim().slice(0, 120) : '';
    const found = store.orders.find((o) => o.orderNumber.toUpperCase() === target);
    if (!found) {
      res.status(404).json({ error: `Order ${target} not found.` });
      return;
    }
    res.json({
      order: sanitizeOrderForRequester(found, authUser, liveProducts, verificationEmail),
    });
  });

  // Seller Center Routes (Strict RBAC + Per-Seller Resource Isolation)
  app.get('/api/seller/overview', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (user.role !== 'seller') {
      res.status(403).json({ error: 'Seller account required to access Seller Center.' });
      return;
    }
    const liveProducts = getLiveProducts(store);
    const sellerProducts = getSellerProducts(store, user.id);
    const sellerOrders = filterOrdersForSeller(store.orders, user.id, liveProducts);
    res.json({
      products: sellerProducts,
      orders: sellerOrders,
      summary: summarizeSellerOrders(sellerOrders),
      statuses: ORDER_STATUS_STEPS,
    });
  });

  app.post('/api/seller/products', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can create furniture listings.' });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid product listing payload.' });
      return;
    }

    const body = req.body as Partial<SellerProductInput>;
    const uniqueSpecies = Array.isArray(body?.availableSpecies)
      ? Array.from(new Set(body.availableSpecies.filter((s): s is TreeSpeciesId => typeof s === 'string')))
      : [];
    const payload: SellerProductInput = {
      name: typeof body?.name === 'string' ? body.name : '',
      category: typeof body?.category === 'string' ? (body.category as Exclude<FurnitureCategory, 'All'>) : 'Chairs',
      basePrice: Number(body?.basePrice),
      inStockCount: Number(body?.inStockCount),
      dimensions: typeof body?.dimensions === 'string' ? body.dimensions : '',
      weightKg: Number(body?.weightKg),
      leadTime: typeof body?.leadTime === 'string' ? body.leadTime : '',
      description: typeof body?.description === 'string' ? body.description : '',
      availableSpecies: uniqueSpecies,
      defaultSpecies: typeof body?.defaultSpecies === 'string' ? (body.defaultSpecies as TreeSpeciesId) : 'narra',
      imageUrl: typeof body?.imageUrl === 'string' ? body.imageUrl : undefined,
    };

    const allSpecies = getAllSpecies(store);
    const validation = validateSellerProductInput(payload, allSpecies);
    if (!validation.valid) {
      res.status(400).json({
        error:
          validation.errors.availableSpecies ??
          validation.errors.defaultSpecies ??
          'Please check the product listing details.',
        errors: validation.errors,
      });
      return;
    }

    const imageCheck = validateProductImageUrl(payload.imageUrl);
    const id = crypto.randomUUID();
    const skuPrefix = payload.category.slice(0, 3).toUpperCase();
    const skuNum = 700 + store.customProducts.length + 1;
    const newProduct: FurnitureProduct = {
      id,
      sku: `FC-${skuPrefix}-${skuNum}`,
      name: payload.name.trim().slice(0, 90),
      category: payload.category,
      basePrice: Math.round(payload.basePrice),
      dimensions: payload.dimensions.trim().slice(0, 60),
      weightKg: Math.round(payload.weightKg * 10) / 10,
      description: payload.description.trim().slice(0, 400),
      defaultSpecies: payload.defaultSpecies,
      availableSpecies: uniqueSpecies,
      imageUrl: imageCheck.normalized,
      svgVariant: defaultSvgForCategory(payload.category),
      inStockCount: payload.inStockCount,
      leadTime: payload.leadTime.trim().slice(0, 40),
      featuredRank: 0,
      sellerId: seller.id,
      sellerName: seller.shopName || seller.fullName,
      isShowcase: false,
      isSampleDisplay: false,
    };

    store.customProducts.unshift(newProduct);
    store.stockByProductId[newProduct.id] = newProduct.inStockCount;
    saveStore(store);

    res.status(201).json({
      product: newProduct,
      products: getSellerProducts(store, seller.id),
    });
  });

  app.patch('/api/seller/products/:id', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can edit published furniture.' });
      return;
    }

    const productId = req.params.id;
    const customMatch = store.customProducts.find((p) => p.id === productId);
    const studioMatch = PRODUCTS.find((p) => p.id === productId);

    if (!customMatch) {
      if (studioMatch) {
        res.status(403).json({
          error: 'Sample studio display pieces cannot be edited. Publish your own furniture listing to edit it.',
        });
        return;
      }
      res.status(404).json({ error: 'Furniture listing not found.' });
      return;
    }
    if (customMatch.sellerId !== seller.id) {
      res.status(403).json({ error: 'You can only edit furniture published by your own seller account.' });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid listing update payload.' });
      return;
    }

    const body = req.body as Partial<SellerProductInput> & { imageUrl?: unknown };
    const currentStock = store.stockByProductId[productId] ?? customMatch.inStockCount;

    let nextImageUrl: string | undefined = customMatch.imageUrl;
    if (body.imageUrl !== undefined) {
      if (body.imageUrl === null || (typeof body.imageUrl === 'string' && body.imageUrl.trim() === '')) {
        nextImageUrl = undefined;
      } else {
        const imgCheck = validateProductImageUrl(body.imageUrl);
        if (!imgCheck.valid) {
          res.status(400).json({
            error: imgCheck.error ?? 'Invalid product image.',
            errors: { imageUrl: imgCheck.error ?? 'Invalid product image.' },
          });
          return;
        }
        nextImageUrl = imgCheck.normalized;
      }
    }

    const uniqueSpecies = Array.isArray(body.availableSpecies)
      ? Array.from(new Set(body.availableSpecies.filter((s): s is TreeSpeciesId => typeof s === 'string')))
      : customMatch.availableSpecies;

    const merged: SellerProductInput = {
      name: typeof body.name === 'string' ? body.name : customMatch.name,
      category:
        typeof body.category === 'string'
          ? (body.category as Exclude<FurnitureCategory, 'All'>)
          : customMatch.category,
      basePrice: body.basePrice !== undefined ? Number(body.basePrice) : customMatch.basePrice,
      inStockCount: body.inStockCount !== undefined ? Number(body.inStockCount) : currentStock,
      dimensions: typeof body.dimensions === 'string' ? body.dimensions : customMatch.dimensions,
      weightKg: body.weightKg !== undefined ? Number(body.weightKg) : customMatch.weightKg,
      leadTime: typeof body.leadTime === 'string' ? body.leadTime : customMatch.leadTime,
      description: typeof body.description === 'string' ? body.description : customMatch.description,
      availableSpecies: uniqueSpecies,
      defaultSpecies:
        typeof body.defaultSpecies === 'string'
          ? (body.defaultSpecies as TreeSpeciesId)
          : customMatch.defaultSpecies,
      imageUrl: nextImageUrl,
    };

    const allSpecies = getAllSpecies(store);
    const validation = validateSellerProductInput(merged, allSpecies);
    if (!validation.valid) {
      res.status(400).json({
        error:
          validation.errors.availableSpecies ??
          validation.errors.defaultSpecies ??
          'Please check the edited furniture details.',
        errors: validation.errors,
      });
      return;
    }

    customMatch.name = merged.name.trim().slice(0, 90);
    customMatch.category = merged.category;
    customMatch.basePrice = Math.round(merged.basePrice);
    customMatch.inStockCount = merged.inStockCount;
    customMatch.dimensions = merged.dimensions.trim().slice(0, 60);
    customMatch.weightKg = Math.round(merged.weightKg * 10) / 10;
    customMatch.leadTime = merged.leadTime.trim().slice(0, 40);
    customMatch.description = merged.description.trim().slice(0, 400);
    customMatch.availableSpecies = merged.availableSpecies;
    customMatch.defaultSpecies = merged.defaultSpecies;
    customMatch.svgVariant = defaultSvgForCategory(merged.category);
    customMatch.sellerName = seller.shopName || seller.fullName;
    customMatch.isShowcase = false;
    customMatch.isSampleDisplay = false;
    if (nextImageUrl) {
      customMatch.imageUrl = nextImageUrl;
    } else {
      delete customMatch.imageUrl;
    }

    store.stockByProductId[productId] = merged.inStockCount;
    delete store.productOverrides[productId];
    saveStore(store);

    const sellerProducts = getSellerProducts(store, seller.id);
    const updatedProduct = sellerProducts.find((p) => p.id === productId);
    res.json({ product: updatedProduct, products: sellerProducts });
  });

  app.delete('/api/seller/products/:id', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can remove listings.' });
      return;
    }

    const productId = req.params.id;
    const customMatch = store.customProducts.find((p) => p.id === productId);
    if (!customMatch) {
      res.status(403).json({
        error: 'Sample display pieces cannot be deleted.',
      });
      return;
    }
    if (customMatch.sellerId !== seller.id) {
      res.status(403).json({ error: 'You can only remove your own shop listings.' });
      return;
    }

    store.customProducts = store.customProducts.filter((p) => p.id !== productId);
    delete store.stockByProductId[productId];
    delete store.productOverrides[productId];
    saveStore(store);

    res.json({ deletedProductId: productId, products: getSellerProducts(store, seller.id) });
  });

  app.patch('/api/seller/orders/:orderNumber/shipment', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can update order shipments.' });
      return;
    }

    const targetOrderNum = req.params.orderNumber.trim().toUpperCase();
    const order = store.orders.find((o) => o.orderNumber.toUpperCase() === targetOrderNum);
    if (!order) {
      res.status(404).json({ error: `Order ${targetOrderNum} not found.` });
      return;
    }

    const liveProducts = getLiveProducts(store);
    if (!canSellerManageOrder(order, seller.id, liveProducts)) {
      res.status(403).json({
        error: 'You can only manage shipments for orders containing your own shop products.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid shipment update payload.' });
      return;
    }

    const body = req.body as Partial<ShipmentUpdateInput>;
    const payload: ShipmentUpdateInput = {
      status: typeof body?.status === 'string' ? (body.status as OrderRecord['status']) : order.status,
      courier: typeof body?.courier === 'string' ? body.courier : order.shipment.courier,
      trackingNumber:
        typeof body?.trackingNumber === 'string' ? body.trackingNumber : order.shipment.trackingNumber,
      currentLocation:
        typeof body?.currentLocation === 'string'
          ? body.currentLocation
          : order.shipment.currentLocation,
      estimatedDelivery:
        typeof body?.estimatedDelivery === 'string'
          ? body.estimatedDelivery
          : order.shipment.estimatedDelivery,
      note: typeof body?.note === 'string' ? body.note : '',
    };

    const validation = validateShipmentUpdateInput(payload);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check the shipment tracker details.',
        errors: validation.errors,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const sellerActor = seller.shopName || seller.fullName;

    order.status = payload.status;
    if (payload.status === 'Delivered' && order.paymentMethod === 'cod') {
      order.paymentStatus = 'Paid';
    }
    order.shipment = {
      courier: payload.courier.trim().slice(0, 60),
      trackingNumber: payload.trackingNumber.trim().toUpperCase().slice(0, 40),
      currentLocation: payload.currentLocation.trim().slice(0, 80),
      estimatedDelivery: payload.estimatedDelivery.trim().slice(0, 60),
      updatedAt: nowIso,
      history: [
        {
          id: `evt_${crypto.randomBytes(4).toString('hex')}`,
          status: payload.status,
          location: payload.currentLocation.trim().slice(0, 80),
          note: payload.note.trim().slice(0, 220),
          timestamp: nowIso,
          updatedBy: sellerActor,
        },
        ...(order.shipment?.history ?? []),
      ],
    };

    if (order.userId) {
      store.notifications.unshift({
        id: `notif_${crypto.randomBytes(6).toString('hex')}`,
        userId: order.userId,
        title: `Shipment Update · ${order.orderNumber}`,
        message: `${order.status} via ${order.shipment.courier} (${order.shipment.trackingNumber}) — ${order.shipment.currentLocation}.`,
        category: 'freight',
        read: false,
        createdAt: nowIso,
        orderNumber: order.orderNumber,
      });
      if (store.notifications.length > 400) {
        store.notifications = store.notifications.slice(0, 400);
      }
    }

    saveStore(store);

    const sellerOrders = filterOrdersForSeller(store.orders, seller.id, liveProducts);
    res.json({
      order,
      orders: sellerOrders,
      summary: summarizeSellerOrders(sellerOrders),
    });
  });

  // Admin Control Panel Routes (Strict Server-Side RBAC: role === 'admin' ONLY)
  const requireAdmin = (req: Request, res: express.Response, store: StoreData): AuthUser | null => {
    const authUser = authenticateRequest(req, store);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }
    if (authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required.' });
      return null;
    }
    return authUser;
  };

  app.post('/api/admin/bootstrap', (req, res) => {
    const decision = authAccountLimiter.consume(`admin-bootstrap:${getClientIp(req)}`);
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({ error: 'Too many attempts. Please try again shortly.' });
      return;
    }
    const store = ensureStore();
    const authUser = authenticateRequest(req, store);
    if (!authUser) {
      res.status(401).json({ error: 'Sign in first before initializing an administrator.' });
      return;
    }
    const hasAdmin = store.users.some((u) => u.role === 'admin');
    if (hasAdmin) {
      res.status(403).json({
        error: 'An administrator account already exists. Ask an existing admin to promote your account.',
      });
      return;
    }
    const target = store.users.find((u) => u.id === authUser.id);
    if (!target) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    target.role = 'admin';
    target.roleManuallySet = true;
    store.notifications.unshift({
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: target.id,
      title: 'Administrator Access Granted',
      message: 'You are now the initial FurniCart Marketplace Administrator.',
      category: 'account',
      read: false,
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({ user: toPublicUser(target) });
  });

  app.get('/api/admin/overview', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const liveProducts = getLiveProducts(store);
    const allSpecies = getAllSpecies(store);
    const publicUsers = store.users.map(toPublicUser);
    const kpis = computeAdminKpis(store.orders, liveProducts, allSpecies, publicUsers);

    res.json({
      kpis,
      orders: store.orders,
      products: liveProducts,
      species: allSpecies,
      users: publicUsers,
      statuses: ALL_ORDER_STATUSES,
      couriers: PH_COURIERS,
    });
  });

  app.patch('/api/admin/orders/:orderNumber', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const targetOrderNum = req.params.orderNumber.trim().toUpperCase();
    const order = store.orders.find((o) => o.orderNumber.toUpperCase() === targetOrderNum);
    if (!order) {
      res.status(404).json({ error: `Order ${targetOrderNum} not found.` });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid order dispatch payload.' });
      return;
    }

    const body = req.body as Partial<ShipmentUpdateInput>;
    const nextStatus =
      typeof body.status === 'string' ? (body.status as OrderRecord['status']) : order.status;
    const defaultCancelNote = 'Order cancelled by FurniCart Administrator.';
    const payload: ShipmentUpdateInput = {
      status: nextStatus,
      courier:
        typeof body.courier === 'string' && body.courier.trim().length > 0
          ? body.courier
          : order.shipment.courier,
      trackingNumber:
        typeof body.trackingNumber === 'string' && body.trackingNumber.trim().length > 0
          ? body.trackingNumber
          : order.shipment.trackingNumber,
      currentLocation:
        typeof body.currentLocation === 'string' && body.currentLocation.trim().length > 0
          ? body.currentLocation
          : order.shipment.currentLocation,
      estimatedDelivery:
        typeof body.estimatedDelivery === 'string' && body.estimatedDelivery.trim().length > 0
          ? body.estimatedDelivery
          : nextStatus === 'Cancelled'
            ? 'Cancelled'
            : order.shipment.estimatedDelivery,
      note:
        typeof body.note === 'string' && body.note.trim().length > 0
          ? body.note
          : nextStatus === 'Cancelled'
            ? defaultCancelNote
            : `Order marked ${nextStatus} by Administrator.`,
    };

    const validation = validateShipmentUpdateInput(payload, true);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check the dispatch and status details.',
        errors: validation.errors,
      });
      return;
    }

    const wasCancelled = order.status === 'Cancelled';
    const nowCancelled = payload.status === 'Cancelled';
    if (!wasCancelled && nowCancelled) {
      for (const item of order.quote.items) {
        if (store.customProducts.some((p) => p.id === item.productId)) {
          const currentStock = store.stockByProductId[item.productId] ?? 0;
          store.stockByProductId[item.productId] = currentStock + item.quantity;
        }
      }
    }

    const nowIso = new Date().toISOString();
    order.status = payload.status;
    if (payload.status === 'Delivered' && order.paymentMethod === 'cod') {
      order.paymentStatus = 'Paid';
    }
    order.shipment = {
      courier: payload.courier.trim().slice(0, 60),
      trackingNumber: payload.trackingNumber.trim().toUpperCase().slice(0, 40),
      currentLocation: payload.currentLocation.trim().slice(0, 80),
      estimatedDelivery: payload.estimatedDelivery.trim().slice(0, 60),
      updatedAt: nowIso,
      history: [
        {
          id: `evt_${crypto.randomBytes(4).toString('hex')}`,
          status: payload.status,
          location: payload.currentLocation.trim().slice(0, 80),
          note: payload.note.trim().slice(0, 220),
          timestamp: nowIso,
          updatedBy: `${admin.fullName} (Admin)`,
        },
        ...(order.shipment?.history ?? []),
      ],
    };

    if (order.userId) {
      store.notifications.unshift({
        id: `notif_${crypto.randomBytes(6).toString('hex')}`,
        userId: order.userId,
        title:
          payload.status === 'Cancelled'
            ? `Order Cancelled · ${order.orderNumber}`
            : `Order Update · ${order.orderNumber}`,
        message: `${order.status} — ${order.shipment.history[0].note}`,
        category: payload.status === 'Cancelled' ? 'order' : 'freight',
        read: false,
        createdAt: nowIso,
        orderNumber: order.orderNumber,
      });
    }
    if (order.sellerId && order.sellerId !== 'studio') {
      store.notifications.unshift({
        id: `notif_${crypto.randomBytes(6).toString('hex')}`,
        userId: order.sellerId,
        title: `Admin Updated Order · ${order.orderNumber}`,
        message: `Order ${order.orderNumber} set to ${order.status}.`,
        category: 'order',
        read: false,
        createdAt: nowIso,
        orderNumber: order.orderNumber,
      });
    }
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }

    saveStore(store);

    const liveProducts = getLiveProducts(store);
    const allSpecies = getAllSpecies(store);
    const publicUsers = store.users.map(toPublicUser);
    res.json({
      order,
      orders: store.orders,
      kpis: computeAdminKpis(store.orders, liveProducts, allSpecies, publicUsers),
    });
  });

  app.patch('/api/admin/products/:id', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const productId = req.params.id;
    const customMatch = store.customProducts.find((p) => p.id === productId);
    if (!customMatch) {
      const isShowcase = PRODUCTS.some((p) => p.id === productId);
      res.status(isShowcase ? 403 : 404).json({
        error: isShowcase
          ? 'Built-in studio showcase items are read-only.'
          : 'Seller furniture listing not found.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid product update payload.' });
      return;
    }

    const body = req.body as Partial<SellerProductInput> & { imageUrl?: unknown };
    const currentStock = store.stockByProductId[productId] ?? customMatch.inStockCount;
    let nextImageUrl: string | undefined = customMatch.imageUrl;
    if (body.imageUrl !== undefined) {
      if (body.imageUrl === null || (typeof body.imageUrl === 'string' && body.imageUrl.trim() === '')) {
        nextImageUrl = undefined;
      } else {
        const imgCheck = validateProductImageUrl(body.imageUrl);
        if (!imgCheck.valid) {
          res.status(400).json({
            error: imgCheck.error ?? 'Invalid product image.',
            errors: { imageUrl: imgCheck.error ?? 'Invalid product image.' },
          });
          return;
        }
        nextImageUrl = imgCheck.normalized;
      }
    }

    const uniqueSpecies = Array.isArray(body.availableSpecies)
      ? Array.from(new Set(body.availableSpecies.filter((s): s is TreeSpeciesId => typeof s === 'string')))
      : customMatch.availableSpecies;

    const merged: SellerProductInput = {
      name: typeof body.name === 'string' ? body.name : customMatch.name,
      category:
        typeof body.category === 'string'
          ? (body.category as Exclude<FurnitureCategory, 'All'>)
          : customMatch.category,
      basePrice: body.basePrice !== undefined ? Number(body.basePrice) : customMatch.basePrice,
      inStockCount: body.inStockCount !== undefined ? Number(body.inStockCount) : currentStock,
      dimensions: typeof body.dimensions === 'string' ? body.dimensions : customMatch.dimensions,
      weightKg: body.weightKg !== undefined ? Number(body.weightKg) : customMatch.weightKg,
      leadTime: typeof body.leadTime === 'string' ? body.leadTime : customMatch.leadTime,
      description: typeof body.description === 'string' ? body.description : customMatch.description,
      availableSpecies: uniqueSpecies,
      defaultSpecies:
        typeof body.defaultSpecies === 'string'
          ? (body.defaultSpecies as TreeSpeciesId)
          : customMatch.defaultSpecies,
      imageUrl: nextImageUrl,
    };

    const allSpecies = getAllSpecies(store);
    const validation = validateSellerProductInput(merged, allSpecies);
    if (!validation.valid) {
      res.status(400).json({
        error:
          validation.errors.availableSpecies ??
          validation.errors.defaultSpecies ??
          'Please verify the furniture listing fields.',
        errors: validation.errors,
      });
      return;
    }

    customMatch.name = merged.name.trim().slice(0, 90);
    customMatch.category = merged.category;
    customMatch.basePrice = Math.round(merged.basePrice);
    customMatch.inStockCount = merged.inStockCount;
    customMatch.dimensions = merged.dimensions.trim().slice(0, 60);
    customMatch.weightKg = Math.round(merged.weightKg * 10) / 10;
    customMatch.leadTime = merged.leadTime.trim().slice(0, 40);
    customMatch.description = merged.description.trim().slice(0, 400);
    customMatch.availableSpecies = merged.availableSpecies;
    customMatch.defaultSpecies = merged.defaultSpecies;
    customMatch.svgVariant = defaultSvgForCategory(merged.category);
    customMatch.isShowcase = false;
    customMatch.isSampleDisplay = false;
    if (nextImageUrl) {
      customMatch.imageUrl = nextImageUrl;
    } else {
      delete customMatch.imageUrl;
    }

    store.stockByProductId[productId] = merged.inStockCount;
    delete store.productOverrides[productId];
    saveStore(store);

    const liveProducts = getLiveProducts(store);
    const publicUsers = store.users.map(toPublicUser);
    res.json({
      product: liveProducts.find((p) => p.id === productId),
      products: liveProducts,
      kpis: computeAdminKpis(store.orders, liveProducts, allSpecies, publicUsers),
    });
  });

  app.delete('/api/admin/products/:id', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const productId = req.params.id;
    const customMatch = store.customProducts.find((p) => p.id === productId);
    if (!customMatch) {
      const isShowcase = PRODUCTS.some((p) => p.id === productId);
      res.status(isShowcase ? 403 : 404).json({
        error: isShowcase
          ? 'Built-in studio showcase pieces cannot be deleted.'
          : 'Seller furniture listing not found.',
      });
      return;
    }

    store.customProducts = store.customProducts.filter((p) => p.id !== productId);
    delete store.stockByProductId[productId];
    delete store.productOverrides[productId];

    if (customMatch.sellerId && customMatch.sellerId !== 'studio') {
      store.notifications.unshift({
        id: `notif_${crypto.randomBytes(6).toString('hex')}`,
        userId: customMatch.sellerId,
        title: `Listing Removed · ${customMatch.name}`,
        message: `Administrator ${admin.fullName} removed listing "${customMatch.name}" (${customMatch.sku}) from the marketplace.`,
        category: 'account',
        read: false,
        createdAt: new Date().toISOString(),
      });
      if (store.notifications.length > 400) {
        store.notifications = store.notifications.slice(0, 400);
      }
    }

    saveStore(store);

    const liveProducts = getLiveProducts(store);
    const allSpecies = getAllSpecies(store);
    const publicUsers = store.users.map(toPublicUser);
    res.json({
      deletedProductId: productId,
      products: liveProducts,
      kpis: computeAdminKpis(store.orders, liveProducts, allSpecies, publicUsers),
    });
  });

  app.post('/api/admin/species', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid tree species payload.' });
      return;
    }

    const body = req.body as Partial<AdminSpeciesInput>;
    const payload: AdminSpeciesInput = {
      name: typeof body.name === 'string' ? body.name : '',
      botanical: typeof body.botanical === 'string' ? body.botanical : '',
      origin: typeof body.origin === 'string' ? body.origin : '',
      toneHex: typeof body.toneHex === 'string' ? body.toneHex : '',
      grainHex: typeof body.grainHex === 'string' ? body.grainHex : undefined,
      hardnessLbf: Number(body.hardnessLbf),
      grainNote: typeof body.grainNote === 'string' ? body.grainNote : '',
      priceMultiplier: Number(body.priceMultiplier),
    };

    const allSpecies = getAllSpecies(store);
    const validation = validateAdminSpeciesInput(payload, allSpecies);
    if (!validation.valid) {
      res.status(400).json({
        error: validation.errors.name ?? 'Please check the tree species fields.',
        errors: validation.errors,
      });
      return;
    }

    const toneHex = normalizeHexColor(payload.toneHex) ?? '#8F5E51';
    const grainHex = normalizeHexColor(payload.grainHex) ?? deriveGrainHexFromTone(toneHex);
    const nowIso = new Date().toISOString();

    const newSpecies: TreeSpecies = {
      id: createDynamicSpeciesSlug(payload.name, [...TREE_SPECIES, ...store.customSpecies]),
      name: payload.name.trim().slice(0, 48),
      botanical: payload.botanical.trim().slice(0, 80),
      origin: payload.origin.trim().slice(0, 80),
      toneHex,
      grainHex,
      hardnessLbf: Math.round(payload.hardnessLbf),
      grainNote: payload.grainNote.trim().slice(0, 320),
      priceMultiplier: Math.round(payload.priceMultiplier * 100) / 100,
      aiVerified: true,
      isCustom: true,
      addedByShopName: 'FurniCart Admin Registry',
      verifiedAt: nowIso,
    };

    store.deletedSpeciesIds = store.deletedSpeciesIds.filter((id) => id !== newSpecies.id);
    store.customSpecies.push(newSpecies);
    saveStore(store);

    const updatedSpecies = getAllSpecies(store);
    const liveProducts = getLiveProducts(store);
    const publicUsers = store.users.map(toPublicUser);
    res.status(201).json({
      species: newSpecies,
      treeSpecies: updatedSpecies,
      kpis: computeAdminKpis(store.orders, liveProducts, updatedSpecies, publicUsers),
    });
  });

  app.patch('/api/admin/species/:id', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const spId = req.params.id;
    const allSpecies = getAllSpecies(store);
    const existing = allSpecies.find((s) => s.id === spId);
    if (!existing) {
      res.status(404).json({ error: 'Tree species not found.' });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid tree species update payload.' });
      return;
    }

    const body = req.body as Partial<AdminSpeciesInput>;
    const payload: AdminSpeciesInput = {
      name: typeof body.name === 'string' ? body.name : existing.name,
      botanical: typeof body.botanical === 'string' ? body.botanical : existing.botanical,
      origin: typeof body.origin === 'string' ? body.origin : existing.origin,
      toneHex: typeof body.toneHex === 'string' ? body.toneHex : existing.toneHex,
      grainHex: typeof body.grainHex === 'string' ? body.grainHex : existing.grainHex,
      hardnessLbf: body.hardnessLbf !== undefined ? Number(body.hardnessLbf) : existing.hardnessLbf,
      grainNote: typeof body.grainNote === 'string' ? body.grainNote : existing.grainNote,
      priceMultiplier:
        body.priceMultiplier !== undefined ? Number(body.priceMultiplier) : existing.priceMultiplier,
    };

    const validation = validateAdminSpeciesInput(payload, allSpecies, spId);
    if (!validation.valid) {
      res.status(400).json({
        error: validation.errors.name ?? 'Please check the updated tree species fields.',
        errors: validation.errors,
      });
      return;
    }

    const toneHex = normalizeHexColor(payload.toneHex) ?? existing.toneHex;
    const grainHex = normalizeHexColor(payload.grainHex) ?? deriveGrainHexFromTone(toneHex);
    const patch: Partial<TreeSpecies> = {
      name: payload.name.trim().slice(0, 48),
      botanical: payload.botanical.trim().slice(0, 80),
      origin: payload.origin.trim().slice(0, 80),
      toneHex,
      grainHex,
      hardnessLbf: Math.round(payload.hardnessLbf),
      grainNote: payload.grainNote.trim().slice(0, 320),
      priceMultiplier: Math.round(payload.priceMultiplier * 100) / 100,
    };

    const customIdx = store.customSpecies.findIndex((s) => s.id === spId);
    if (customIdx >= 0) {
      store.customSpecies[customIdx] = {
        ...store.customSpecies[customIdx],
        ...patch,
      };
      delete store.speciesOverrides[spId];
    } else {
      store.speciesOverrides[spId] = {
        ...store.speciesOverrides[spId],
        ...patch,
      };
    }

    saveStore(store);

    const updatedSpecies = getAllSpecies(store);
    const liveProducts = getLiveProducts(store);
    const publicUsers = store.users.map(toPublicUser);
    res.json({
      species: updatedSpecies.find((s) => s.id === spId),
      treeSpecies: updatedSpecies,
      kpis: computeAdminKpis(store.orders, liveProducts, updatedSpecies, publicUsers),
    });
  });

  app.delete('/api/admin/species/:id', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const spId = req.params.id;
    const currentSpecies = getAllSpecies(store);
    const existing = currentSpecies.find((s) => s.id === spId);
    if (!existing) {
      res.status(404).json({ error: 'Tree species not found.' });
      return;
    }
    if (currentSpecies.length <= 1) {
      res.status(400).json({
        error: 'Cannot delete the last remaining tree species in the catalog.',
      });
      return;
    }

    const customMatch = store.customSpecies.some((s) => s.id === spId);
    if (customMatch) {
      store.customSpecies = store.customSpecies.filter((s) => s.id !== spId);
      delete store.speciesOverrides[spId];
    } else {
      if (!store.deletedSpeciesIds.includes(spId)) {
        store.deletedSpeciesIds.push(spId);
      }
      delete store.speciesOverrides[spId];
    }

    const updatedSpecies = getAllSpecies(store);
    const fallbackSpeciesId = updatedSpecies[0]?.id ?? 'narra';
    for (const prod of store.customProducts) {
      if (prod.availableSpecies.includes(spId) || prod.defaultSpecies === spId) {
        const filtered = prod.availableSpecies.filter((id) => id !== spId);
        prod.availableSpecies = filtered.length > 0 ? filtered : [fallbackSpeciesId];
        if (!prod.availableSpecies.includes(prod.defaultSpecies)) {
          prod.defaultSpecies = prod.availableSpecies[0];
        }
      }
    }

    saveStore(store);

    const liveProducts = getLiveProducts(store);
    const publicUsers = store.users.map(toPublicUser);
    res.json({
      deletedSpeciesId: spId,
      treeSpecies: updatedSpecies,
      products: liveProducts,
      kpis: computeAdminKpis(store.orders, liveProducts, updatedSpecies, publicUsers),
    });
  });

  app.patch('/api/admin/users/:id/role', (req, res) => {
    const store = ensureStore();
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const targetId = req.params.id;
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid user role payload.' });
      return;
    }

    const body = req.body as { role?: unknown; shopName?: unknown };
    const nextRole = body.role;
    const rawShopName = typeof body.shopName === 'string' ? body.shopName.trim() : undefined;

    const publicUsers = store.users.map(toPublicUser);
    const validation = validateAdminUserRoleChange({
      targetUserId: targetId,
      nextRole,
      shopName: rawShopName,
      users: publicUsers,
    });
    if (!validation.valid) {
      res.status(validation.errors.targetUserId ? 404 : 400).json({
        error:
          validation.errors.role ??
          validation.errors.shopName ??
          validation.errors.targetUserId ??
          'Unable to update user role.',
        errors: validation.errors,
      });
      return;
    }

    const target = store.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const validatedRole = normalizeUserRole(nextRole);
    target.role = validatedRole;
    target.roleManuallySet = true;
    if (validatedRole === 'seller') {
      const fallbackShop = `${target.fullName.split(/\s+/)[0] || 'Timber'} Workshop`;
      target.shopName = (rawShopName || target.shopName || fallbackShop).slice(0, 60);
    } else {
      delete target.shopName;
    }

    store.notifications.unshift({
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: target.id,
      title: `Account Role Updated · ${validatedRole.toUpperCase()}`,
      message:
        validatedRole === 'admin'
          ? 'An administrator granted you FurniCart Admin Control Panel access.'
          : validatedRole === 'seller'
            ? `Your account role is now Seller (${target.shopName}). You can publish listings and verify timber.`
            : 'Your account role has been updated to Customer.',
      category: 'account',
      read: false,
      createdAt: new Date().toISOString(),
    });
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }

    saveStore(store);

    const updatedUsers = store.users.map(toPublicUser);
    const liveProducts = getLiveProducts(store);
    const allSpecies = getAllSpecies(store);
    res.json({
      user: toPublicUser(target),
      users: updatedUsers,
      kpis: computeAdminKpis(store.orders, liveProducts, allSpecies, updatedUsers),
    });
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      const errObj = err as { type?: string; status?: number };
      if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
        res.status(413).json({ error: 'Request payload is too large. Please use a smaller image.' });
        return;
      }
      if (errObj?.type === 'entity.parse.failed' || errObj?.status === 400) {
        res.status(400).json({ error: 'Malformed JSON request body.' });
        return;
      }
      res.status(500).json({ error: 'Unexpected server error. Please try again.' });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`FurniCart server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FurniCart server:', err);
  process.exit(1);
});
