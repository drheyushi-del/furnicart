import bedTeakPlatformImg from '../assets/images/bed_teak_platform_1796118534942.jpg';
import chairSculptedOakImg from '../assets/images/chair_sculpted_oak_1796118534633.jpg';
import credenzaMahoganyStorageImg from '../assets/images/credenza_mahogany_storage_1796118536554.jpg';
import heroFurnicartLivingImg from '../assets/images/hero_furnicart_living_1796118534419.jpg';
import sofaCreamBoucleImg from '../assets/images/sofa_cream_boucle_1796118535387.jpg';
import tableWalnutDiningImg from '../assets/images/table_walnut_dining_1796118535146.jpg';
import {
  mapAssetKeyFromPath,
  type BundledFurnitureAssetKey,
} from '../shared/media.ts';

export const BUNDLED_FURNITURE_IMAGES: Record<BundledFurnitureAssetKey, string> = {
  'chair_sculpted_oak_1796118534633.jpg': chairSculptedOakImg,
  'bed_teak_platform_1796118534942.jpg': bedTeakPlatformImg,
  'table_walnut_dining_1796118535146.jpg': tableWalnutDiningImg,
  'sofa_cream_boucle_1796118535387.jpg': sofaCreamBoucleImg,
  'credenza_mahogany_storage_1796118536554.jpg': credenzaMahoganyStorageImg,
  'hero_furnicart_living_1796118534419.jpg': heroFurnicartLivingImg,
};

export const CATEGORY_ASSET_URLS = {
  Chairs: chairSculptedOakImg,
  Beds: bedTeakPlatformImg,
  Tables: tableWalnutDiningImg,
  Sofas: sofaCreamBoucleImg,
  Storage: credenzaMahoganyStorageImg,
  ShowcaseBanner: heroFurnicartLivingImg,
} as const;

export function getBundledFurnitureAsset(key: BundledFurnitureAssetKey): string {
  return BUNDLED_FURNITURE_IMAGES[key];
}

export function resolveBundledImageUrl(rawUrl?: string | null): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  const key = mapAssetKeyFromPath(trimmed);
  if (key) {
    return BUNDLED_FURNITURE_IMAGES[key];
  }
  return trimmed;
}
