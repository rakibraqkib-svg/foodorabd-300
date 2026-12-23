import React, { useEffect, useState } from 'react';

export const OFFICIAL_FOODRON_LOGO_URL =
  '/src/assets/images/foodron_own_fd_crest_1796800110217.jpg';
export const ALTERNATE_FOODRON_WING_LOGO_URL =
  '/src/assets/images/foodron_own_f_wing_1796800110233.jpg';
export const ALTERNATE_FOODRON_MONOGRAM_LOGO_URL =
  '/src/assets/images/foodron_pro_monogram_f_1796799668055.jpg';

interface BrandLogoProps {
  brandPrefix?: string;
  brandSuffix?: string;
  accentColor?: string;
  logoUrl?: string;
  variant?: 'header' | 'footer' | 'modal' | 'preview';
  tone?: 'light' | 'dark' | 'brand';
  subtitle?: string;
  className?: string;
}

export function FoodronEmblemSvg({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="128" height="128" rx="30" fill="#E21B70" />
      <circle cx="64" cy="24" r="5" fill="#FFFFFF" />
      <path
        d="M36 49C36 33.5 48.5 24 64 24C79.5 24 92 33.5 92 49H36Z"
        fill="#FFFFFF"
      />
      <path
        d="M30 53H98C98 59.5 93 64 86.5 64H56.5L53.5 72H81C81 78 76.2 82.5 70 82.5H49.5L43 102H30L43 64H36.5C32.5 64 30 60 30 53Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function BrandLogo({
  brandPrefix = 'foodron',
  brandSuffix = 'bd',
  accentColor = '#E21B70',
  logoUrl = OFFICIAL_FOODRON_LOGO_URL,
  variant = 'header',
  tone = 'light',
  subtitle,
  className = '',
}: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const trimmedUrl = (logoUrl || '').trim();
  const resolvedUrl =
    !trimmedUrl ||
    trimmedUrl === '/foodora-icon.svg' ||
    trimmedUrl === '/foodron-logo.svg' ||
    trimmedUrl === '/src/assets/images/foodron_logo_bowl_pin_1796797243973.jpg' ||
    trimmedUrl === '/src/assets/images/foodron_pro_panda_chef_1796799667612.jpg'
      ? OFFICIAL_FOODRON_LOGO_URL
      : trimmedUrl;

  const iconSizeClass =
    variant === 'header'
      ? 'w-6 h-6 min-[380px]:w-8 min-[380px]:h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-lg min-[380px]:rounded-xl'
      : variant === 'modal'
        ? 'w-11 h-11 rounded-xl'
        : variant === 'preview'
          ? 'w-12 h-12 rounded-xl'
          : 'w-9 h-9 rounded-xl';

  const textSizeClass =
    variant === 'header'
      ? 'text-[14.5px] min-[380px]:text-[18px] sm:text-[21px] lg:text-[23px]'
      : variant === 'modal'
        ? 'text-[22px]'
        : variant === 'preview'
          ? 'text-lg'
          : 'text-lg';

  return (
    <span className={`inline-flex items-center gap-1 min-[380px]:gap-1.5 sm:gap-2.5 shrink-0 ${className}`}>
      <span
        className={`${iconSizeClass} shrink-0 overflow-hidden ${
          tone === 'brand'
            ? 'shadow-[0_4px_14px_rgba(0,0,0,0.2)] ring-2 ring-white/45'
            : 'shadow-[0_3px_12px_rgba(226,27,112,0.28)] ring-1 ring-[#E21B70]/15'
        } inline-flex items-center justify-center bg-[#E21B70] transition-transform duration-200 group-hover:scale-105`}
      >
        {!imgFailed ? (
          <img
            src={resolvedUrl}
            alt={`${brandPrefix}${brandSuffix} Logo`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.03]"
          />
        ) : (
          <FoodronEmblemSvg className="w-full h-full" />
        )}
      </span>

      <span className="inline-flex flex-col text-left leading-none">
        <span
          style={tone === 'brand' ? undefined : { color: accentColor }}
          className={`${textSizeClass} ${
            tone === 'brand' ? 'text-white' : ''
          } font-extrabold tracking-[-0.04em] leading-none whitespace-nowrap`}
        >
          {brandPrefix}
          <span
            className={`${
              tone === 'brand'
                ? 'text-white/85'
                : tone === 'dark'
                ? 'text-white'
                : 'text-[#181A20]'
            } font-extrabold`}
          >
            {brandSuffix}
          </span>
        </span>
        {subtitle && (
          <span
            className={`text-[11px] font-medium ${
              tone === 'brand'
                ? 'text-white/85'
                : tone === 'dark'
                ? 'text-neutral-300'
                : 'text-neutral-500'
            } tracking-tight mt-0.5 whitespace-nowrap`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
