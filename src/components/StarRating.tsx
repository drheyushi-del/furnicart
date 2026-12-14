import { useState } from 'react';

interface StarRatingDisplayProps {
  rating: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
}

const SIZE_CLASSES: Record<NonNullable<StarRatingDisplayProps['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
};

const STAR_PATH =
  'M12 2.25l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.27l-5.88 3.09 1.12-6.55-4.76-4.64 6.58-.96L12 2.25z';

export function StarRatingDisplay({
  rating,
  size = 'sm',
  label,
}: StarRatingDisplayProps) {
  const clamped = Math.max(0, Math.min(5, rating));
  const sizeClass = SIZE_CLASSES[size];

  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={label ?? `${clamped.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const fillRatio = Math.max(0, Math.min(1, clamped - (starIndex - 1)));
        const percent = Math.round(fillRatio * 100);
        return (
          <span key={starIndex} className={`relative inline-block ${sizeClass} shrink-0`} aria-hidden="true">
            <svg viewBox="0 0 24 24" className={`${sizeClass} block`}>
              <path
                d={STAR_PATH}
                fill={percent === 100 ? '#4F2117' : 'none'}
                stroke={percent === 100 ? '#4F2117' : '#241714'}
                strokeOpacity={percent === 100 ? 1 : 0.28}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
            {percent > 0 && percent < 100 && (
              <span
                className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${percent}%` }}
              >
                <svg viewBox="0 0 24 24" className={`${sizeClass} block max-w-none`}>
                  <path
                    d={STAR_PATH}
                    fill="#4F2117"
                    stroke="#4F2117"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

interface StarRatingPickerProps {
  value: number;
  onChange: (rating: number) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Exceptional',
};

export function StarRatingPicker({ value, onChange }: StarRatingPickerProps) {
  const [hoverRating, setHoverRating] = useState(0);
  const active = hoverRating || value;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label="Star rating"
        className="inline-flex items-center gap-1"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= active;
          const selected = star === value;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
              onClick={() => onChange(star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#4F2117] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path
                  d={STAR_PATH}
                  fill={filled ? '#4F2117' : 'transparent'}
                  stroke={filled ? '#4F2117' : '#6E554B'}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          );
        })}
      </div>
      <span className="text-xs font-medium text-[#241714]/75">
        {active > 0 ? `${active}/5 · ${RATING_LABELS[active]}` : 'Select a star rating'}
      </span>
    </div>
  );
}
