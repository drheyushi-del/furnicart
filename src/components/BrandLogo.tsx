interface BrandLogoProps {
  variant?: 'header' | 'compact' | 'footer';
  className?: string;
}

function TimberJoinerySealSvg({ className = 'h-full w-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="FurniCart timber joinery circular emblem"
    >
      {/* Warm Parchment Seal Disc */}
      <circle cx="60" cy="60" r="57" fill="#FBF8F1" stroke="#4F2117" strokeWidth="4.5" />
      <circle cx="60" cy="60" r="49" fill="none" stroke="#8F5E51" strokeWidth="1.5" strokeOpacity="0.65" />

      {/* Solid Hardwood Heartwood Core + Subtle Tree Growth Rings */}
      <circle cx="60" cy="60" r="35" fill="#4F2117" />
      <circle cx="60" cy="60" r="28" fill="none" stroke="#C59A8B" strokeWidth="1.2" strokeOpacity="0.45" />
      <circle cx="60" cy="60" r="20" fill="none" stroke="#C59A8B" strokeWidth="1.1" strokeOpacity="0.38" />
      <circle cx="60" cy="60" r="11" fill="none" stroke="#C59A8B" strokeWidth="1" strokeOpacity="0.35" />

      {/* Crisp Sculpted Lounge-Chair Cart & Mortise-Tenon Joinery Silhouette */}
      <path
        d="M36 62 L63 66 L74 42 L84 42"
        fill="none"
        stroke="#FBF8F1"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M36 62 C36 55 44 54 55 56 L61 65"
        fill="#C59A8B"
        fillOpacity="0.32"
        stroke="#FBF8F1"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M65 60 L71 46 C73 43 76 43 77 46"
        fill="none"
        stroke="#FBF8F1"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Lower Joinery Rail & Twin Casters */}
      <path
        d="M41 75 L73 75 L78 60"
        fill="none"
        stroke="#FBF8F1"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="46" cy="83" r="4.2" fill="#FBF8F1" />
      <circle cx="46" cy="83" r="1.7" fill="#4F2117" />
      <circle cx="69" cy="83" r="4.2" fill="#FBF8F1" />
      <circle cx="69" cy="83" r="1.7" fill="#4F2117" />

      {/* Cardinal Joinery Studs */}
      <circle cx="15" cy="60" r="2.2" fill="#4F2117" />
      <circle cx="105" cy="60" r="2.2" fill="#4F2117" />
    </svg>
  );
}

export function BrandLogo({ variant = 'header', className = '' }: BrandLogoProps) {
  if (variant === 'footer') {
    return (
      <div
        className={`inline-flex shrink-0 items-center gap-3 rounded-full border border-[#F7F3EA]/20 bg-[#F7F3EA] p-1.5 pr-4 shadow-md ${className}`}
      >
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full sm:h-14 sm:w-14">
          <TimberJoinerySealSvg className="h-full w-full select-none" />
        </div>
        <div className="leading-none">
          <span className="block font-display text-xl font-semibold tracking-tight text-[#241714]">
            FurniCart
          </span>
          <span className="mt-1 block font-mono text-[9px] font-semibold tracking-[0.22em] text-[#4F2117] uppercase">
            Since 2026
          </span>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div
        className={`inline-flex shrink-0 items-center rounded-full border border-[#4F2117]/20 bg-[#FBF8F1] p-0.5 shadow-xs ${className}`}
      >
        <div className="relative h-8 w-8 overflow-hidden rounded-full">
          <TimberJoinerySealSvg className="h-full w-full select-none" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex shrink-0 items-center rounded-full border border-[#4F2117]/22 bg-[#FBF8F1] p-0.5 shadow-xs transition-transform duration-300 group-hover:scale-[1.04] ${className}`}
    >
      <div className="relative h-9 w-9 overflow-hidden rounded-full sm:h-10 sm:w-10">
        <TimberJoinerySealSvg className="h-full w-full select-none" />
      </div>
    </div>
  );
}
