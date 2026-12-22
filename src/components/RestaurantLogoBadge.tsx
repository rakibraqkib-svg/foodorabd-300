import React, { useEffect, useState } from 'react';
import { resolveRestaurantLogo } from '../lib/restaurant-logo';

interface RestaurantLogoBadgeProps {
  slug?: string | null;
  name: string;
  logoUrl?: string | null;
  className?: string;
  sizeClassName?: string;
}

export function RestaurantLogoBadge({
  slug,
  name,
  logoUrl,
  className = '',
  sizeClassName = 'w-10 h-10 sm:w-11 sm:h-11',
}: RestaurantLogoBadgeProps) {
  const resolved = resolveRestaurantLogo({ slug, name, logoUrl });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved.src]);

  const showImage = Boolean(resolved.src) && !imgFailed;

  return (
    <div
      className={`${sizeClassName} rounded-xl border-2 border-white shadow-[0_4px_12px_rgba(15,23,42,0.22)] overflow-hidden flex items-center justify-center shrink-0 select-none ${className}`}
      style={
        showImage
          ? { backgroundColor: resolved.bgColor }
          : { backgroundColor: resolved.bgColor, color: resolved.textColor }
      }
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={resolved.src!}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${resolved.zoom ? 'scale-[1.12]' : ''}`}
        />
      ) : (
        <span className="font-black text-xs sm:text-[13px] tracking-tight leading-none">
          {resolved.initials}
        </span>
      )}
    </div>
  );
}
