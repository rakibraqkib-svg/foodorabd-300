import React, { useId } from 'react';
import type { SearchDiscoveryIconKey } from '../lib/search-logic';

interface SearchDiscoveryIconProps {
  name: SearchDiscoveryIconKey;
  className?: string;
}

/**
 * Glossy 3D-shaded layered SVG category icons tailored to the Foodron BD
 * `#E21B70` brand palette. Uses React.useId() so gradient/filter IDs never
 * collide when desktop and mobile search bars coexist in the DOM.
 */
export function SearchDiscoveryIcon({
  name,
  className = 'w-12 h-12',
}: SearchDiscoveryIconProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (suffix: string) => `fd-${uid}-${suffix}`;

  switch (name) {
    case 'offers':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('off-grad')} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF5F9E" />
              <stop offset="55%" stopColor="#E21B70" />
              <stop offset="100%" stopColor="#B81056" />
            </linearGradient>
            <filter id={id('soft-shadow')} x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#B81056" floodOpacity="0.28" />
            </filter>
          </defs>
          <path
            filter={`url(#${id('soft-shadow')})`}
            d="M32 6l4.6 5.2 6.8-1.4 1.6 6.7 6.8 1.5-1.5 6.7 5.2 4.6-4.1 5.5 1.8 6.6-6.2 2.9-.8 6.8-6.8-.1-3.9 5.6-5.7-3.8-5.7 3.8-3.9-5.6-6.8.1-.8-6.8-6.2-2.9 1.8-6.6L8.5 29.3l5.2-4.6-1.5-6.7 6.8-1.5 1.6-6.7 6.8 1.4L32 6z"
            fill={`url(#${id('off-grad')})`}
          />
          <path
            d="M20 22c3-5 11-9 18-8"
            stroke="#FFFFFF"
            strokeOpacity="0.35"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="24.5" cy="24.5" r="4.5" stroke="#FFFFFF" strokeWidth="3.6" />
          <circle cx="39.5" cy="39.5" r="4.5" stroke="#FFFFFF" strokeWidth="3.6" />
          <path d="M40 22L24 42" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
        </svg>
      );

    case 'highly_rated':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('hr-bubble')} x1="18" y1="12" x2="54" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF7BB0" />
              <stop offset="100%" stopColor="#E21B70" />
            </linearGradient>
            <linearGradient id={id('hr-star')} x1="12" y1="24" x2="34" y2="52" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE169" />
              <stop offset="100%" stopColor="#F5A600" />
            </linearGradient>
          </defs>
          <rect x="20" y="12" width="36" height="28" rx="9" fill={`url(#${id('hr-bubble')})`} />
          <path d="M44 39l6 9-11-7h5z" fill="#D21565" />
          <rect x="27" y="21" width="22" height="3.8" rx="1.9" fill="#FFFFFF" fillOpacity="0.92" />
          <rect x="27" y="28.5" width="16" height="3.8" rx="1.9" fill="#FFFFFF" fillOpacity="0.72" />
          <path
            d="M21 26l3.4 7.1 7.8 1-5.7 5.4 1.4 7.8-6.9-3.8-6.9 3.8 1.4-7.8-5.7-5.4 7.8-1L21 26z"
            fill={`url(#${id('hr-star')})`}
            stroke="#FFF4BD"
            strokeWidth="1"
          />
          <circle cx="14" cy="18" r="2.6" fill="#FFD13B" />
          <circle cx="11" cy="28" r="1.8" fill="#FFB800" />
        </svg>
      );

    case 'super_restaurants':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('sr-gold')} x1="16" y1="8" x2="48" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE873" />
              <stop offset="55%" stopColor="#FFBC1F" />
              <stop offset="100%" stopColor="#EA9500" />
            </linearGradient>
            <linearGradient id={id('sr-rib')} x1="20" y1="36" x2="44" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF5F9E" />
              <stop offset="100%" stopColor="#E21B70" />
            </linearGradient>
          </defs>
          <path d="M23 36l-5 20 8.5-4.5L31 57l3-19" fill={`url(#${id('sr-rib')})`} />
          <path d="M41 36l5 20-8.5-4.5L33 57l-3-19" fill="#D41666" />
          <circle cx="32" cy="25" r="17" fill={`url(#${id('sr-gold')})`} />
          <circle cx="32" cy="25" r="13" stroke="#FFF1A8" strokeWidth="2" />
          <path
            d="M32 16l2.8 5.8 6.4.8-4.7 4.4 1.2 6.4-5.7-3.1-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L32 16z"
            fill="#FFF7C8"
          />
        </svg>
      );

    case 'supermarket':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('sm-cart')} x1="14" y1="24" x2="50" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF6BA6" />
              <stop offset="100%" stopColor="#E21B70" />
            </linearGradient>
          </defs>
          <rect x="29" y="13" width="12" height="19" rx="2" fill="#E3F2FD" stroke="#B6DCFA" strokeWidth="1" />
          <path d="M29 18l6-5 6 5" fill="#90CAF9" />
          <rect x="31" y="21" width="8" height="4" rx="1" fill="#64B5F6" fillOpacity="0.6" />
          <ellipse cx="42" cy="25" rx="4.5" ry="9" transform="rotate(24 42 25)" fill="#F5A641" />
          <circle cx="24" cy="26" r="6.5" fill="#FF4B3A" />
          <path d="M24 19c1 2 2.5 2 3.5 1" stroke="#34A853" strokeWidth="2" strokeLinecap="round" />
          <path d="M10 21h6l5 22h24l5-16H17.5" stroke={`url(#${id('sm-cart')})`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 27h30l-4.2 14.5H21.2L18 27z" fill={`url(#${id('sm-cart')})`} fillOpacity="0.92" />
          <path d="M24 31v7M32 31v7M40 31v7" stroke="#FFE1EE" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="50" r="4" fill="#E21B70" stroke="#FFB3D1" strokeWidth="1.5" />
          <circle cx="42" cy="50" r="4" fill="#E21B70" stroke="#FFB3D1" strokeWidth="1.5" />
        </svg>
      );

    case 'household':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('hh-body')} x1="20" y1="22" x2="46" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF7BB0" />
              <stop offset="100%" stopColor="#DC176A" />
            </linearGradient>
          </defs>
          <path d="M28 11h11l3 5-3 2h-8v6h-4V11h1z" fill="#E5E7EB" />
          <rect x="21" y="10" width="9" height="6" rx="2" fill="#F9A825" />
          <path d="M27 17l-6 5" stroke="#D1D5DB" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="25" y="21" width="9" height="6" rx="2" fill="#F3F4F6" />
          <path
            d="M29.5 26C24 26 20 31.5 20 38v12a5 5 0 005 5h14a5 5 0 005-5V36c0-5-5-10-14.5-10z"
            fill={`url(#${id('hh-body')})`}
          />
          <path d="M26 32c-2 3-2 9-2 15" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
          <circle cx="38" cy="40" r="2.2" fill="#FFE0EE" fillOpacity="0.7" />
        </svg>
      );

    case 'convenience':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('cv-wall')} x1="14" y1="28" x2="50" y2="52" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE1EA" />
              <stop offset="100%" stopColor="#F9A8C7" />
            </linearGradient>
          </defs>
          <path d="M12 22l5-9h30l5 9H12z" fill="#E21B70" />
          <rect x="12" y="22" width="40" height="7" rx="2" fill="#FF5C9B" />
          <path d="M12 22h8l-1 7h-7v-7zM28 22h8l-1 7h-7v-7zM44 22h8v7h-8v-7z" fill="#FFFFFF" fillOpacity="0.82" />
          <rect x="14" y="29" width="36" height="23" rx="3" fill={`url(#${id('cv-wall')})`} />
          <rect x="19" y="36" width="11" height="16" rx="2" fill="#C4135E" />
          <rect x="21" y="38" width="7" height="8" rx="1" fill="#BAE6FD" />
          <rect x="34" y="36" width="12" height="10" rx="2" fill="#BAE6FD" stroke="#FFFFFF" strokeWidth="1.5" />
          <rect x="12" y="51" width="40" height="3.5" rx="1.5" fill="#BE185D" fillOpacity="0.4" />
        </svg>
      );

    case 'beauty':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('bt-tip')} x1="26" y1="10" x2="38" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF7BB0" />
              <stop offset="100%" stopColor="#E21B70" />
            </linearGradient>
            <linearGradient id={id('bt-case')} x1="22" y1="32" x2="42" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4B5563" />
              <stop offset="50%" stopColor="#1F2937" />
              <stop offset="100%" stopColor="#111827" />
            </linearGradient>
          </defs>
          <path d="M26 28V16c0-4 12-9 12-3v15H26z" fill={`url(#${id('bt-tip')})`} />
          <ellipse cx="32" cy="14" rx="5.5" ry="2.6" transform="rotate(-18 32 14)" fill="#FFA6CA" />
          <rect x="24" y="27" width="16" height="10" rx="2" fill="#E5E7EB" />
          <rect x="27" y="28" width="3" height="8" fill="#FFFFFF" fillOpacity="0.7" />
          <rect x="22" y="36" width="20" height="18" rx="3" fill={`url(#${id('bt-case')})`} />
          <rect x="26" y="38" width="3" height="14" rx="1" fill="#FFFFFF" fillOpacity="0.18" />
        </svg>
      );

    case 'electronics':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('el-case')} x1="18" y1="8" x2="46" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F3F4F6" />
              <stop offset="50%" stopColor="#D1D5DB" />
              <stop offset="100%" stopColor="#9CA3AF" />
            </linearGradient>
          </defs>
          <rect x="19" y="8" width="26" height="48" rx="7" fill={`url(#${id('el-case')})`} stroke="#FFFFFF" strokeWidth="1.5" />
          <rect x="22" y="11" width="20" height="42" rx="5" fill="#E5E7EB" />
          <rect x="24" y="14" width="12" height="10" rx="3" fill="#CBD5E1" />
          <circle cx="27.5" cy="19" r="2.6" fill="#334155" />
          <circle cx="33" cy="17.5" r="1.4" fill="#64748B" />
          <circle cx="32" cy="36" r="6" fill="#E21B70" fillOpacity="0.16" />
          <circle cx="32" cy="36" r="3" fill="#E21B70" />
        </svg>
      );

    case 'health':
    case 'pharmacy':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('ph-bottle')} x1="22" y1="18" x2="44" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A16207" />
              <stop offset="100%" stopColor="#713F12" />
            </linearGradient>
            <linearGradient id={id('ph-pink')} x1="12" y1="26" x2="32" y2="52" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF7BB0" />
              <stop offset="100%" stopColor="#E21B70" />
            </linearGradient>
          </defs>
          <rect x="28" y="13" width="16" height="6" rx="2" fill="#F59E0B" />
          <rect x="26" y="19" width="20" height="28" rx="5" fill={`url(#${id('ph-bottle')})`} />
          <rect x="14" y="29" width="14" height="20" rx="3" fill={`url(#${id('ph-pink')})`} />
          <circle cx="34" cy="40" r="8" fill="#FF7BB0" />
          <path d="M28 40h3l1.5-3.5L35 44l1.8-4H40" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="48" cy="44" r="5" fill="#FBBF24" />
        </svg>
      );

    case 'bakery':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M18 35h28l-3 17a3 3 0 01-3 2.5H24a3 3 0 01-3-2.5L18 35z" fill="#D9B382" />
          <path d="M24 36l1.5 17M32 36v17M40 36l-1.5 17" stroke="#BA905E" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M15 35c0-6 5-10 10-10 1-5 5-9 7-9s6 4 7 9c5 0 10 4 10 10H15z"
            fill="#FFF7FA"
            stroke="#F3DCE5"
            strokeWidth="1.2"
          />
          <circle cx="32" cy="14" r="4.5" fill="#E11D48" />
          <path d="M32 10c1-3 4-4 6-3" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" />
          <rect x="23" y="26" width="4" height="1.8" rx="0.9" transform="rotate(-25 23 26)" fill="#F59E0B" />
          <rect x="37" y="28" width="4" height="1.8" rx="0.9" transform="rotate(20 37 28)" fill="#E21B70" />
          <rect x="30" y="29" width="3.5" height="1.8" rx="0.9" fill="#3B82F6" />
        </svg>
      );

    case 'kacha_bazar':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M14 29h36l-4 20a4 4 0 01-4 3H22a4 4 0 01-4-3l-4-20z" fill="#16A34A" />
          <circle cx="25" cy="25" r="7" fill="#EF4444" />
          <ellipse cx="38" cy="24" rx="6" ry="8" transform="rotate(20 38 24)" fill="#F97316" />
          <path d="M26 16c2-4 7-5 10-2" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" />
          <path d="M20 36h24" stroke="#BBF7D0" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'fast_delivery':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M36 8L14 35h16l-4 21 24-28H34l2-20z" fill="#FFBC1F" stroke="#FFF1A8" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M10 24h10M8 32h7" stroke="#E21B70" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'biriyani':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M12 31h40c0 12-9 21-20 21s-20-9-20-21z" fill="#E21B70" />
          <ellipse cx="32" cy="31" rx="20" ry="6" fill="#FDE68A" />
          <circle cx="26" cy="29" r="3" fill="#B45309" />
          <circle cx="37" cy="30" r="2.8" fill="#DC2626" />
          <path d="M24 20c0-3 3-3 3-6M33 19c0-3 3-3 3-6M41 21c0-3 2-3 2-5" stroke="#9CA3AF" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'burger':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M14 29c0-10 8-16 18-16s18 6 18 16H14z" fill="#F59E0B" />
          <circle cx="26" cy="20" r="1.5" fill="#FEF3C7" />
          <circle cx="34" cy="18" r="1.5" fill="#FEF3C7" />
          <circle cx="40" cy="23" r="1.5" fill="#FEF3C7" />
          <rect x="12" y="29" width="40" height="5" rx="2.5" fill="#22C55E" />
          <rect x="13" y="34" width="38" height="7" rx="3" fill="#78350F" />
          <path d="M18 34h28l-6 5-6-3-6 3-10-5z" fill="#FACC15" />
          <rect x="14" y="42" width="36" height="8" rx="4" fill="#D97706" />
        </svg>
      );

    case 'pizza':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 10L53 47c-13 8-29 8-42 0L32 10z" fill="#FACC15" />
          <path d="M11 47c13 8 29 8 42 0l-3-6c-11 6-25 6-36 0l-3 6z" fill="#D97706" />
          <circle cx="30" cy="29" r="3.6" fill="#E11D48" />
          <circle cx="38" cy="36" r="3.6" fill="#E11D48" />
          <circle cx="25" cy="38" r="3.2" fill="#E11D48" />
        </svg>
      );

    case 'coffee':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M18 24h24v16a12 12 0 01-24 0V24z" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
          <path d="M42 28h5a5 5 0 010 10h-5" stroke="#E21B70" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="30" cy="24" rx="11" ry="3" fill="#92400E" />
          <path d="M25 18c0-3 2.5-3 2.5-6M33 17c0-3 2.5-3 2.5-6" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'snacks':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M19 26h26l-3 24H22l-3-24z" fill="#E21B70" />
          <rect x="21" y="13" width="4" height="16" rx="2" fill="#FACC15" />
          <rect x="27" y="10" width="4" height="19" rx="2" fill="#FDE047" />
          <rect x="33" y="11" width="4" height="18" rx="2" fill="#FACC15" />
          <rect x="39" y="14" width="4" height="15" rx="2" fill="#FBBF24" />
        </svg>
      );

    case 'takeaway':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M22 22V18a10 10 0 0120 0v4" stroke="#E21B70" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M16 22h32l-3 28a4 4 0 01-4 3.5H23a4 4 0 01-4-3.5L16 22z" fill="#FF6BA6" />
          <circle cx="32" cy="37" r="6" fill="#FFFFFF" fillOpacity="0.9" />
          <path d="M29.5 37l1.8 1.8 3.5-3.6" stroke="#E21B70" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
