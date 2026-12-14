import crypto from 'node:crypto';
import {
  canSellerManageOrder,
  maskEmailAddress,
  type AuthUser,
  type FurnitureProduct,
  type OrderRecord,
} from './catalog.ts';

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxBuckets: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: { maxRequests: number; windowMs: number; maxBuckets?: number }) {
    this.maxRequests = Math.max(1, options.maxRequests);
    this.windowMs = Math.max(1000, options.windowMs);
    this.maxBuckets = Math.max(100, options.maxBuckets ?? 5000);
  }

  consume(key: string, now = Date.now()): RateLimitDecision {
    const normalizedKey = key.trim().toLowerCase() || 'anonymous';
    const cutoff = now - this.windowMs;
    const existing = this.buckets.get(normalizedKey) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - now);
      this.buckets.set(normalizedKey, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(now);
    this.buckets.set(normalizedKey, recent);

    if (this.buckets.size > this.maxBuckets) {
      this.prune(now);
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSeconds: 0,
    };
  }

  private prune(now: number): void {
    const cutoff = now - this.windowMs;
    for (const [bucketKey, timestamps] of this.buckets.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(bucketKey);
      } else {
        this.buckets.set(bucketKey, active);
      }
      if (this.buckets.size <= this.maxBuckets) {
        break;
      }
    }
    while (this.buckets.size > this.maxBuckets) {
      const firstKey = this.buckets.keys().next().value;
      if (firstKey === undefined) break;
      this.buckets.delete(firstKey);
    }
  }
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function timingSafeNormalizedMatch(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (!normA || !normB) return false;
  const hashA = crypto.createHash('sha256').update(normA, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(normB, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function maskPersonName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Customer';
  return parts
    .map((part) => {
      if (part.length <= 1) return '*';
      return `${part[0]}${'*'.repeat(Math.min(4, part.length - 1))}`;
    })
    .join(' ');
}

export function maskPaymentReference(ref: string): string {
  const trimmed = ref.trim();
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-3)}`;
}

export function canViewFullOrderDetails(
  order: OrderRecord,
  authUser: AuthUser | null,
  liveProducts: FurnitureProduct[],
  verificationEmail?: string
): boolean {
  if (authUser) {
    if (authUser.role === 'admin') {
      return true;
    }
    if (order.userId && order.userId === authUser.id) {
      return true;
    }
    if (timingSafeNormalizedMatch(authUser.email, order.shipping.email)) {
      return true;
    }
    if (
      authUser.role === 'seller' &&
      canSellerManageOrder(order, authUser.id, liveProducts)
    ) {
      return true;
    }
  }

  if (
    typeof verificationEmail === 'string' &&
    verificationEmail.trim().length > 0 &&
    timingSafeNormalizedMatch(verificationEmail, order.shipping.email)
  ) {
    return true;
  }

  return false;
}

export function redactOrderForPublicTracking(order: OrderRecord): OrderRecord {
  return {
    ...order,
    piiRedacted: true,
    paymentReference: maskPaymentReference(order.paymentReference),
    shipping: {
      fullName: maskPersonName(order.shipping.fullName),
      email: maskEmailAddress(order.shipping.email),
      phone: '••••',
      address: 'Verify checkout email or log in to view street address',
      city: order.shipping.city,
      postalCode: '••••',
      notes: undefined,
    },
  };
}

export function sanitizeOrderForRequester(
  order: OrderRecord,
  authUser: AuthUser | null,
  liveProducts: FurnitureProduct[],
  verificationEmail?: string
): OrderRecord {
  if (canViewFullOrderDetails(order, authUser, liveProducts, verificationEmail)) {
    return {
      ...order,
      piiRedacted: false,
    };
  }
  return redactOrderForPublicTracking(order);
}

const PLACEHOLDER_CREDENTIAL_PATTERN = /^(MY_|YOUR_|CHANGE_ME|REPLACE_)/i;
const GOOGLE_OAUTH_CLIENT_ID_PATTERN = /^[a-z0-9._-]+\.apps\.googleusercontent\.com$/i;

export interface ResolvedOAuthCredentials {
  clientId: string;
  clientSecret: string;
  configured: boolean;
}

export function resolveGoogleOAuthCredentials(
  env: Record<string, string | undefined>
): ResolvedOAuthCredentials {
  const isCleanValue = (val: string) =>
    val.length > 0 && !PLACEHOLDER_CREDENTIAL_PATTERN.test(val);
  const isValidGoogleClientId = (val: string) =>
    isCleanValue(val) && GOOGLE_OAUTH_CLIENT_ID_PATTERN.test(val);

  const pairs: Array<[string, string]> = [
    ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    ['CLIENT_ID', 'CLIENT_SECRET'],
    ['OAUTH_CLIENT_ID', 'OAUTH_CLIENT_SECRET'],
  ];

  for (const [idKey, secretKey] of pairs) {
    const idVal = env[idKey]?.trim() ?? '';
    const secretVal = env[secretKey]?.trim() ?? '';
    if (isValidGoogleClientId(idVal) && isCleanValue(secretVal)) {
      return {
        clientId: idVal,
        clientSecret: secretVal,
        configured: true,
      };
    }
  }

  return {
    clientId: '',
    clientSecret: '',
    configured: false,
  };
}

export function sanitizeOAuthOpenerOrigin(
  rawOrigin: string | undefined,
  fallbackOrigin: string
): string {
  if (!rawOrigin) return fallbackOrigin;
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.origin === fallbackOrigin) {
      return parsed.origin;
    }
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname.endsWith('.run.app')
    ) {
      return parsed.origin;
    }
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.origin;
    }
  } catch {
    return fallbackOrigin;
  }
  return fallbackOrigin;
}
