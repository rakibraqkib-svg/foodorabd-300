import React, { useEffect, useState } from 'react';
import type { Lang, RiderRecord } from '../types/marketplace';

const AVATAR_GRADIENTS = [
  'from-[#E21B70] to-[#9D174D]',
  'from-emerald-600 to-teal-700',
  'from-sky-600 to-indigo-700',
  'from-amber-500 to-orange-600',
  'from-violet-600 to-purple-700',
  'from-rose-500 to-pink-700',
];

function getInitials(name: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'RD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getGradientForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

export function getRiderActiveStatusMeta(
  rider: Pick<RiderRecord, 'status' | 'isAvailable'>,
  hasActiveOrder: boolean,
  lang: Lang
) {
  if (rider.status === 'suspended') {
    return {
      key: 'suspended' as const,
      label: lang === 'bn' ? 'সাসপেন্ডেড' : 'Suspended',
      dotCls: 'bg-red-500',
      pulse: false,
      badgeCls: 'bg-red-50 text-red-700 border border-red-200',
    };
  }
  if (rider.status === 'pending') {
    return {
      key: 'pending' as const,
      label: lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending',
      dotCls: 'bg-amber-500',
      pulse: false,
      badgeCls: 'bg-amber-50 text-amber-800 border border-amber-200',
    };
  }
  if (hasActiveOrder) {
    return {
      key: 'delivering' as const,
      label: lang === 'bn' ? 'ডেলিভারিতে' : 'On Delivery',
      dotCls: 'bg-[#E21B70]',
      pulse: true,
      badgeCls: 'bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/30',
    };
  }
  if (rider.isAvailable) {
    return {
      key: 'online' as const,
      label: lang === 'bn' ? 'অনলাইন' : 'Online',
      dotCls: 'bg-emerald-500',
      pulse: true,
      badgeCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    };
  }
  return {
    key: 'offline' as const,
    label: lang === 'bn' ? 'অফলাইন' : 'Offline',
    dotCls: 'bg-neutral-400',
    pulse: false,
    badgeCls: 'bg-neutral-100 text-neutral-600 border border-neutral-200',
  };
}

export function formatRelativeGpsPing(iso: string | undefined, lang: Lang): string {
  if (!iso) return lang === 'bn' ? 'GPS তথ্য নেই' : 'No ping yet';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return lang === 'bn' ? 'GPS তথ্য নেই' : 'No ping yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 30) return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  if (diffSec < 60) return lang === 'bn' ? `${diffSec} সে. আগে` : `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return lang === 'bn' ? `${min} মি. আগে` : `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return lang === 'bn' ? `${hrs} ঘ. আগে` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return lang === 'bn' ? `${days} দিন আগে` : `${days}d ago`;
}

interface RiderAvatarBadgeProps {
  name: string;
  avatarUrl?: string;
  status: string;
  isAvailable: boolean;
  hasActiveOrder?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  xs: { box: 'w-5 h-5 rounded-full text-[9px]', dot: 'w-2 h-2 border-[1.5px] -right-0.5 -bottom-0.5' },
  sm: { box: 'w-9 h-9 rounded-xl text-xs', dot: 'w-2.5 h-2.5 border-2 -right-0.5 -bottom-0.5' },
  md: { box: 'w-11 h-11 rounded-xl text-sm', dot: 'w-3 h-3 border-2 -right-0.5 -bottom-0.5' },
  lg: { box: 'w-14 h-14 rounded-2xl text-base', dot: 'w-3.5 h-3.5 border-2 -right-0.5 -bottom-0.5' },
  xl: { box: 'w-16 h-16 rounded-2xl text-lg', dot: 'w-4 h-4 border-2 -right-0.5 -bottom-0.5' },
};

export function RiderAvatarBadge({
  name,
  avatarUrl,
  status,
  isAvailable,
  hasActiveOrder = false,
  size = 'md',
}: RiderAvatarBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanUrl = typeof avatarUrl === 'string' ? avatarUrl.trim() : '';

  useEffect(() => {
    setImgFailed(false);
  }, [cleanUrl]);

  const showImage = Boolean(cleanUrl) && !imgFailed;
  const meta = getRiderActiveStatusMeta({ status, isAvailable }, hasActiveOrder, 'en');
  const dims = SIZE_MAP[size];

  return (
    <div className="relative inline-flex shrink-0">
      {showImage ? (
        <img
          src={cleanUrl}
          alt={name}
          onError={() => setImgFailed(true)}
          className={`${dims.box} object-cover border border-neutral-200 bg-neutral-100`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${dims.box} bg-gradient-to-br ${getGradientForName(
            name
          )} text-white font-extrabold flex items-center justify-center shadow-xs select-none`}
        >
          {getInitials(name)}
        </div>
      )}
      <span
        title={meta.label}
        className={`absolute ${dims.dot} rounded-full border-white ${meta.dotCls} ${
          meta.pulse ? 'animate-pulse' : ''
        }`}
      />
    </div>
  );
}
