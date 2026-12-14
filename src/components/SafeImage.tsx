import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { buildTimberPlaceholderDataUri } from '../shared/media.ts';
import { resolveBundledImageUrl } from '../utils/furnitureAssets.ts';

interface SafeImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallbackSrc?: string;
  fallbackLabel?: string;
  toneHex?: string;
  grainHex?: string;
}

export function SafeImage({
  src,
  fallbackSrc,
  fallbackLabel,
  toneHex,
  grainHex,
  alt,
  onError,
  ...rest
}: SafeImageProps) {
  const primaryResolved = resolveBundledImageUrl(src);
  const secondaryResolved = resolveBundledImageUrl(fallbackSrc);
  const svgFallback = buildTimberPlaceholderDataUri(fallbackLabel || alt || 'FurniCart', toneHex, grainHex);

  const [currentSrc, setCurrentSrc] = useState<string>(
    primaryResolved || secondaryResolved || svgFallback
  );
  const [fallbackStage, setFallbackStage] = useState<0 | 1 | 2>(
    primaryResolved ? 0 : secondaryResolved ? 1 : 2
  );

  useEffect(() => {
    const nextPrimary = resolveBundledImageUrl(src);
    const nextSecondary = resolveBundledImageUrl(fallbackSrc);
    if (nextPrimary) {
      setCurrentSrc(nextPrimary);
      setFallbackStage(0);
    } else if (nextSecondary) {
      setCurrentSrc(nextSecondary);
      setFallbackStage(1);
    } else {
      setCurrentSrc(svgFallback);
      setFallbackStage(2);
    }
  }, [src, fallbackSrc, svgFallback]);

  return (
    <img
      {...rest}
      src={currentSrc}
      alt={alt}
      referrerPolicy={rest.referrerPolicy ?? 'no-referrer'}
      onError={(e) => {
        if (fallbackStage === 0 && secondaryResolved) {
          setFallbackStage(1);
          setCurrentSrc(secondaryResolved);
        } else if (fallbackStage < 2) {
          setFallbackStage(2);
          setCurrentSrc(svgFallback);
        }
        onError?.(e);
      }}
    />
  );
}
