import { useEffect, useState } from 'react';
import {
  validateProductImageUrl,
  type SvgFurnitureVariant,
  type TreeSpecies,
} from '../shared/catalog.ts';
import { resolveBundledImageUrl } from '../utils/furnitureAssets.ts';

interface ProductVisualProps {
  name: string;
  imageUrl?: string;
  svgVariant?: SvgFurnitureVariant;
  species: TreeSpecies;
  className?: string;
}

export function ProductVisual({
  name,
  imageUrl,
  svgVariant,
  species,
  className = '',
}: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const safeImageCheck = validateProductImageUrl(imageUrl);
  const safeImageSrc = safeImageCheck.valid
    ? resolveBundledImageUrl(safeImageCheck.normalized)
    : undefined;

  if (safeImageSrc && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#EFE7D8] ${className}`}>
        <img
          src={safeImageSrc}
          alt={`${name} in ${species.name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#EFE7D8] ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${species.toneHex}33, transparent 70%)`,
        }}
      />
      <FurnitureIllustration
        variant={svgVariant ?? 'lounge-chair'}
        tone={species.toneHex}
        grain={species.grainHex}
      />
    </div>
  );
}

function FurnitureIllustration({
  variant,
  tone,
  grain,
}: {
  variant: SvgFurnitureVariant;
  tone: string;
  grain: string;
}) {
  const ink = '#241714';
  const cream = '#FBF8F1';

  switch (variant) {
    case 'lounge-chair':
      return (
        <svg viewBox="0 0 320 240" className="h-4/5 w-4/5" aria-hidden="true">
          <ellipse cx="160" cy="204" rx="88" ry="10" fill={ink} fillOpacity="0.08" />
          {/* Back legs & angled frame */}
          <path d="M98 118 L82 198 L94 198 L108 130 Z" fill={grain} stroke={ink} strokeWidth="2" />
          <path d="M214 134 L228 198 L216 198 L202 142 Z" fill={grain} stroke={ink} strokeWidth="2" />
          {/* Cream cushion backrest & seat */}
          <rect
            x="98"
            y="62"
            width="92"
            height="72"
            rx="12"
            transform="rotate(-10 144 98)"
            fill={cream}
            stroke={ink}
            strokeWidth="2.2"
          />
          <rect
            x="104"
            y="124"
            width="112"
            height="30"
            rx="10"
            fill={cream}
            stroke={ink}
            strokeWidth="2.2"
          />
          {/* Sculpted wood armrest & rail */}
          <path
            d="M84 106 Q142 98 220 112 L222 124 Q144 114 86 118 Z"
            fill={tone}
            stroke={ink}
            strokeWidth="2"
          />
          <rect x="96" y="152" width="124" height="12" rx="4" fill={tone} stroke={ink} strokeWidth="2" />
          {/* Front legs */}
          <path d="M104 164 L96 202 L108 202 L116 164 Z" fill={tone} stroke={ink} strokeWidth="2" />
          <path d="M206 164 L214 202 L202 202 L194 164 Z" fill={tone} stroke={ink} strokeWidth="2" />
        </svg>
      );

    case 'nightstand':
      return (
        <svg viewBox="0 0 320 240" className="h-4/5 w-4/5" aria-hidden="true">
          <ellipse cx="160" cy="202" rx="76" ry="9" fill={ink} fillOpacity="0.08" />
          {/* Legs */}
          <rect x="98" y="158" width="10" height="40" rx="3" fill={grain} stroke={ink} strokeWidth="2" />
          <rect x="212" y="158" width="10" height="40" rx="3" fill={grain} stroke={ink} strokeWidth="2" />
          {/* Main cabinet */}
          <rect x="86" y="72" width="148" height="90" rx="10" fill={tone} stroke={ink} strokeWidth="2.2" />
          {/* Drawer */}
          <rect x="98" y="84" width="124" height="32" rx="4" fill={cream} fillOpacity="0.25" stroke={ink} strokeWidth="1.8" />
          <rect x="142" y="97" width="36" height="5" rx="2.5" fill={ink} />
          {/* Open cubby */}
          <rect x="98" y="124" width="124" height="26" rx="4" fill={grain} stroke={ink} strokeWidth="1.8" />
          {/* Ceramic accent lamp */}
          <rect x="184" y="42" width="24" height="30" rx="4" fill="#4F2117" stroke={ink} strokeWidth="1.8" />
          <path d="M178 42 L214 42 L208 24 L184 24 Z" fill={cream} stroke={ink} strokeWidth="1.8" />
        </svg>
      );

    case 'writing-desk':
      return (
        <svg viewBox="0 0 320 240" className="h-4/5 w-4/5" aria-hidden="true">
          <ellipse cx="160" cy="198" rx="112" ry="10" fill={ink} fillOpacity="0.08" />
          {/* Tapered legs */}
          <path d="M64 108 L54 194 L66 194 L76 108 Z" fill={grain} stroke={ink} strokeWidth="2" />
          <path d="M256 108 L266 194 L254 194 L244 108 Z" fill={grain} stroke={ink} strokeWidth="2" />
          <path d="M90 108 L86 184 L96 184 L100 108 Z" fill={grain} stroke={ink} strokeWidth="2" />
          <path d="M230 108 L234 184 L224 184 L220 108 Z" fill={grain} stroke={ink} strokeWidth="2" />
          {/* Tabletop */}
          <rect x="50" y="84" width="220" height="16" rx="4" fill={tone} stroke={ink} strokeWidth="2.2" />
          {/* Dual drawers */}
          <rect x="64" y="100" width="92" height="24" rx="2" fill={tone} stroke={ink} strokeWidth="2" />
          <rect x="164" y="100" width="92" height="24" rx="2" fill={tone} stroke={ink} strokeWidth="2" />
          <circle cx="110" cy="112" r="3" fill={ink} />
          <circle cx="210" cy="112" r="3" fill={ink} />
          {/* Desk lamp / book */}
          <rect x="78" y="74" width="44" height="10" rx="2" fill="#4F2117" stroke={ink} strokeWidth="1.8" />
          <rect x="206" y="64" width="32" height="20" rx="2" fill={cream} stroke={ink} strokeWidth="1.8" />
        </svg>
      );

    case 'bookshelf':
      return (
        <svg viewBox="0 0 320 240" className="h-4/5 w-4/5" aria-hidden="true">
          <ellipse cx="160" cy="212" rx="84" ry="8" fill={ink} fillOpacity="0.08" />
          {/* Vertical uprights */}
          <rect x="88" y="32" width="12" height="176" rx="3" fill={grain} stroke={ink} strokeWidth="2" />
          <rect x="220" y="32" width="12" height="176" rx="3" fill={grain} stroke={ink} strokeWidth="2" />
          {/* 4 Shelves */}
          {[46, 90, 134, 178].map((y) => (
            <rect key={y} x="82" y={y} width="156" height="10" rx="3" fill={tone} stroke={ink} strokeWidth="2" />
          ))}
          {/* Books & decor */}
          <rect x="110" y="60" width="12" height="30" rx="1.5" fill={ink} />
          <rect x="124" y="64" width="10" height="26" rx="1.5" fill="#4F2117" />
          <rect x="136" y="58" width="11" height="32" rx="1.5" fill={cream} stroke={ink} strokeWidth="1.5" />
          <circle cx="192" cy="122" r="11" fill="#4F2117" stroke={ink} strokeWidth="1.8" />
          <rect x="112" y="150" width="52" height="28" rx="3" fill={cream} stroke={ink} strokeWidth="1.8" />
        </svg>
      );

    case 'coffee-table':
      return (
        <svg viewBox="0 0 320 240" className="h-4/5 w-4/5" aria-hidden="true">
          <ellipse cx="160" cy="186" rx="108" ry="10" fill={ink} fillOpacity="0.08" />
          {/* Twin plinth legs */}
          <rect x="86" y="132" width="26" height="48" rx="4" fill={grain} stroke={ink} strokeWidth="2" />
          <rect x="208" y="132" width="26" height="48" rx="4" fill={grain} stroke={ink} strokeWidth="2" />
          {/* Thick slab top */}
          <rect x="54" y="108" width="212" height="24" rx="6" fill={tone} stroke={ink} strokeWidth="2.2" />
          {/* Grain lines */}
          <path d="M72 117 Q140 113 246 119" stroke={grain} strokeWidth="1.6" fill="none" />
          <path d="M84 124 Q170 128 232 122" stroke={grain} strokeWidth="1.4" fill="none" />
          {/* Bowl & book */}
          <rect x="92" y="96" width="54" height="12" rx="2" fill={cream} stroke={ink} strokeWidth="1.8" />
          <path d="M188 94 A16 14 0 0 0 220 94 Z" fill="#4F2117" stroke={ink} strokeWidth="1.8" />
        </svg>
      );

    case 'bar-stool':
      return (
        <svg viewBox="0 0 320 240" className="h-4/5 w-4/5" aria-hidden="true">
          <ellipse cx="160" cy="206" rx="60" ry="8" fill={ink} fillOpacity="0.08" />
          {/* Splayed legs */}
          <path d="M122 86 L104 202 L115 202 L133 86 Z" fill={grain} stroke={ink} strokeWidth="2" />
          <path d="M198 86 L216 202 L205 202 L187 86 Z" fill={grain} stroke={ink} strokeWidth="2" />
          <path d="M142 86 L136 190 L145 190 L151 86 Z" fill={tone} stroke={ink} strokeWidth="2" />
          <path d="M178 86 L184 190 L175 190 L169 86 Z" fill={tone} stroke={ink} strokeWidth="2" />
          {/* Matte black steel footrest */}
          <rect x="110" y="156" width="100" height="7" rx="3.5" fill={ink} />
          {/* Dished saddle seat */}
          <path
            d="M104 72 Q160 84 216 72 L212 90 Q160 96 108 90 Z"
            fill={tone}
            stroke={ink}
            strokeWidth="2.2"
          />
        </svg>
      );
  }
}
