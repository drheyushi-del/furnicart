import { useEffect, useState } from 'react';

interface UserAvatarProps {
  src?: string | null;
  fullName: string;
  sizeClass?: string;
  fallbackClassName?: string;
  imageClassName?: string;
}

export function UserAvatar({
  src,
  fullName,
  sizeClass = 'h-6 w-6 text-[10px]',
  fallbackClassName = 'bg-[#4F2117] text-[#F7F3EA]',
  imageClassName = 'border border-[#4F2117]/25 object-cover',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'FC';

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={fullName}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`shrink-0 rounded-full ${sizeClass} ${imageClassName}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-mono font-semibold ${sizeClass} ${fallbackClassName}`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
