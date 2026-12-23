import type { Lang } from '../types/marketplace';
import {
  getDhakaLocalTimeMinutes,
  resolveScheduleWindowMinutes,
} from './foodron-directory-logic';

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

export type OfferCountdownSource = 'coupon_expiry' | 'store_closing' | 'daily_window';

export interface OfferRestaurantScheduleLike {
  openingTime?: string | null;
  closingTime?: string | null;
  openingHours?: string | null;
}

export interface ResolvedOfferEnd {
  endsAtMs: number;
  isExplicitExpiry: boolean;
  source: OfferCountdownSource;
}

export interface FormattedOfferRemainingTime {
  remainingMs: number;
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
  isUrgent: boolean;
  labelText: string;
  compactText: string;
  fullText: string;
}

function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function isCouponExpired(
  expiresAt: string | Date | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!expiresAt) return false;
  const parsed = expiresAt instanceof Date ? expiresAt.getTime() : Date.parse(String(expiresAt));
  return Number.isFinite(parsed) && parsed <= nowMs;
}

export function getDhakaEndOfDayTimestamp(nowMs: number = Date.now()): number {
  const dhakaDate = new Date(nowMs + DHAKA_OFFSET_MS);
  const endDhakaUtc = Date.UTC(
    dhakaDate.getUTCFullYear(),
    dhakaDate.getUTCMonth(),
    dhakaDate.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return endDhakaUtc - DHAKA_OFFSET_MS;
}

export function computeStoreClosingTimestamp(
  restaurant: OfferRestaurantScheduleLike,
  nowMs: number = Date.now()
): number | null {
  const nowDate = new Date(nowMs);
  const schedule = resolveScheduleWindowMinutes(restaurant, nowDate);
  const { openingMins, closingMins } = schedule;
  if (openingMins === closingMins) return null;

  const dhakaDate = new Date(nowMs + DHAKA_OFFSET_MS);
  const dhakaMidnightMs =
    Date.UTC(
      dhakaDate.getUTCFullYear(),
      dhakaDate.getUTCMonth(),
      dhakaDate.getUTCDate(),
      0,
      0,
      0,
      0
    ) - DHAKA_OFFSET_MS;

  const currentDhakaMins = getDhakaLocalTimeMinutes(nowDate);

  if (closingMins > openingMins) {
    if (currentDhakaMins < closingMins) {
      return dhakaMidnightMs + closingMins * 60 * 1000;
    }
    return null;
  }

  // Overnight window (e.g., 09:30 to 02:00 next day)
  if (currentDhakaMins < closingMins) {
    return dhakaMidnightMs + closingMins * 60 * 1000;
  }
  if (currentDhakaMins >= openingMins) {
    return dhakaMidnightMs + (24 * 60 + closingMins) * 60 * 1000;
  }
  return null;
}

export function resolveOfferEndsAtMs(params: {
  expiresAt?: string | Date | null;
  restaurant?: OfferRestaurantScheduleLike | null;
  nowMs?: number;
}): ResolvedOfferEnd {
  const nowMs = params.nowMs ?? Date.now();
  if (params.expiresAt) {
    const parsed =
      params.expiresAt instanceof Date
        ? params.expiresAt.getTime()
        : Date.parse(String(params.expiresAt));
    if (Number.isFinite(parsed)) {
      return {
        endsAtMs: parsed,
        isExplicitExpiry: true,
        source: 'coupon_expiry',
      };
    }
  }

  if (params.restaurant) {
    const closingTs = computeStoreClosingTimestamp(params.restaurant, nowMs);
    if (closingTs !== null && closingTs > nowMs) {
      return {
        endsAtMs: closingTs,
        isExplicitExpiry: false,
        source: 'store_closing',
      };
    }
  }

  return {
    endsAtMs: getDhakaEndOfDayTimestamp(nowMs),
    isExplicitExpiry: false,
    source: 'daily_window',
  };
}

export function formatOfferRemainingTime(
  endsAtMs: number,
  nowMs: number,
  lang: Lang,
  source: OfferCountdownSource = 'daily_window'
): FormattedOfferRemainingTime {
  const isBn = lang === 'bn';
  const remainingMs = Math.max(0, endsAtMs - nowMs);
  const isExpired = remainingMs <= 0;
  const totalSeconds = isExpired ? 0 : Math.max(1, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const isUrgent = !isExpired && totalSeconds <= 3600;

  const labelText =
    source === 'store_closing'
      ? isBn
        ? 'আজকের বাকি'
        : 'Ends Today'
      : isBn
      ? 'সময় বাকি'
      : 'Time Left';

  if (isExpired) {
    const expiredText = isBn ? 'মেয়াদ শেষ' : 'Expired';
    return {
      remainingMs: 0,
      totalSeconds: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isExpired: true,
      isUrgent: false,
      labelText,
      compactText: expiredText,
      fullText: expiredText,
    };
  }

  const compactText =
    days >= 1
      ? isBn
        ? `${toBnDigits(days)}দি ${toBnDigits(pad2(hours))}ঘ ${toBnDigits(pad2(minutes))}মি`
        : `${days}d ${pad2(hours)}h ${pad2(minutes)}m`
      : isBn
      ? `${toBnDigits(pad2(hours))}ঘ ${toBnDigits(pad2(minutes))}মি ${toBnDigits(pad2(seconds))}সে`
      : `${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`;

  const fullText = isBn ? `${compactText} বাকি` : `${compactText} left`;

  return {
    remainingMs,
    totalSeconds,
    days,
    hours,
    minutes,
    seconds,
    isExpired: false,
    isUrgent,
    labelText,
    compactText,
    fullText,
  };
}

export function toDateTimeLocalInputValue(isoString?: string | null): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function fromDateTimeLocalInputValue(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}
