export type BundledFurnitureAssetKey =
  | 'chair_sculpted_oak_1796118534633.jpg'
  | 'bed_teak_platform_1796118534942.jpg'
  | 'table_walnut_dining_1796118535146.jpg'
  | 'sofa_cream_boucle_1796118535387.jpg'
  | 'credenza_mahogany_storage_1796118536554.jpg'
  | 'hero_furnicart_living_1796118534419.jpg';

const BUNDLED_ASSET_KEYS: ReadonlySet<string> = new Set<BundledFurnitureAssetKey>([
  'chair_sculpted_oak_1796118534633.jpg',
  'bed_teak_platform_1796118534942.jpg',
  'table_walnut_dining_1796118535146.jpg',
  'sofa_cream_boucle_1796118535387.jpg',
  'credenza_mahogany_storage_1796118536554.jpg',
  'hero_furnicart_living_1796118534419.jpg',
]);

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function sanitizeSvgText(input: string, maxLen = 36): string {
  return input
    .replace(/[<>&"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Extracts a known bundled asset key from legacy `/src/assets/images/<file>`
 * or `/images/<file>` paths so Vite-imported module URLs can replace fragile paths.
 */
export function mapAssetKeyFromPath(rawPath?: string | null): BundledFurnitureAssetKey | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed) return null;
  const cleanPath = trimmed.split('?')[0]?.split('#')[0] ?? '';
  const basename = cleanPath.slice(cleanPath.lastIndexOf('/') + 1);
  if (BUNDLED_ASSET_KEYS.has(basename)) {
    return basename as BundledFurnitureAssetKey;
  }
  return null;
}

/**
 * Builds a deterministic, warm cream-and-timber inline SVG data URI used whenever
 * an external or local <img> fails to load.
 */
export function buildTimberPlaceholderDataUri(
  label = 'FurniCart Timber',
  toneHex = '#8B4A2B',
  grainHex = '#4F2117'
): string {
  const safeLabel = sanitizeSvgText(label) || 'FurniCart Timber';
  const safeTone = HEX_COLOR_RE.test(toneHex) ? toneHex : '#8B4A2B';
  const safeGrain = HEX_COLOR_RE.test(grainHex) ? grainHex : '#4F2117';

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" role="img" aria-label="FurniCart Timber Placeholder">',
    '<defs>',
    '<pattern id="g" width="48" height="48" patternUnits="userSpaceOnUse">',
    '<path d="M 48 0 L 0 0 0 48" fill="none" stroke="#4F2117" stroke-opacity="0.06" stroke-width="1"/>',
    '</pattern>',
    '</defs>',
    '<rect width="640" height="480" fill="#EFE7D8"/>',
    '<rect width="640" height="480" fill="url(#g)"/>',
    '<circle cx="320" cy="212" r="98" fill="#FBF8F1" stroke="#4F2117" stroke-opacity="0.22" stroke-width="2"/>',
    `<circle cx="320" cy="212" r="72" fill="${safeTone}" fill-opacity="0.18" stroke="${safeGrain}" stroke-opacity="0.45" stroke-width="2"/>`,
    `<path d="M266 238 L254 274 M374 238 L386 274 M254 218 L386 218 L374 238 L266 238 Z" fill="${safeTone}" stroke="#241714" stroke-width="3" stroke-linejoin="round"/>`,
    `<path d="M274 218 L284 166 L356 166 L366 218" fill="none" stroke="${safeGrain}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    '<rect x="292" y="182" width="56" height="22" rx="6" fill="#FBF8F1" stroke="#241714" stroke-width="2.5"/>',
    `<text x="320" y="348" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#241714">${safeLabel}</text>`,
    '<text x="320" y="376" text-anchor="middle" font-family="monospace" font-size="11" letter-spacing="3" fill="#4F2117">SOLID TIMBER ATELIER</text>',
    '</svg>',
  ].join('');

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function resolveSafeImageSrc(
  primaryUrl: string | undefined,
  bundledResolver: (key: BundledFurnitureAssetKey) => string,
  fallbackUrl?: string,
  placeholderLabel?: string
): string {
  const mappedKey = mapAssetKeyFromPath(primaryUrl);
  if (mappedKey) {
    return bundledResolver(mappedKey);
  }
  if (typeof primaryUrl === 'string' && primaryUrl.trim().length > 0) {
    return primaryUrl.trim();
  }
  const fallbackKey = mapAssetKeyFromPath(fallbackUrl);
  if (fallbackKey) {
    return bundledResolver(fallbackKey);
  }
  if (typeof fallbackUrl === 'string' && fallbackUrl.trim().length > 0) {
    return fallbackUrl.trim();
  }
  return buildTimberPlaceholderDataUri(placeholderLabel);
}
