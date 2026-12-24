import type { CustomerLiveLocation } from '../types/marketplace';
import { constantTimeEqualStrings, isValidCoordinatePair } from './order-security';

export const CUSTOMER_LIVE_LOCATION_TTL_MS = 15 * 60 * 1000;

export const CUSTOMER_LIVE_LOCATION_TERMINAL_STATUSES = new Set([
  'delivered',
  'cancelled',
  'rejected',
]);

export function roundCoordinate6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export function isCustomerLiveLocationTerminalStatus(status: string | null | undefined): boolean {
  return CUSTOMER_LIVE_LOCATION_TERMINAL_STATUSES.has(String(status || '').trim().toLowerCase());
}

export function sanitizeCustomerLiveLocationInput(input: {
  lat: unknown;
  lng: unknown;
  accuracy?: unknown;
}): { lat: number; lng: number; accuracyMeters: number | null } | null {
  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (!isValidCoordinatePair(lat, lng)) return null;

  let accuracyMeters: number | null = null;
  if (input.accuracy !== undefined && input.accuracy !== null && input.accuracy !== '') {
    const rawAcc = Number(input.accuracy);
    if (Number.isFinite(rawAcc) && rawAcc >= 0 && rawAcc <= 10000) {
      accuracyMeters = Math.round(rawAcc);
    }
  }

  return {
    lat: roundCoordinate6(lat),
    lng: roundCoordinate6(lng),
    accuracyMeters,
  };
}

export function isCustomerLiveLocationFresh(
  loc: CustomerLiveLocation | null | undefined,
  nowMs = Date.now(),
  ttlMs = CUSTOMER_LIVE_LOCATION_TTL_MS
): loc is CustomerLiveLocation {
  if (!loc) return false;
  if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return false;
  if (!isValidCoordinatePair(loc.lat, loc.lng)) return false;
  const updatedMs = Date.parse(loc.updatedAt);
  if (!Number.isFinite(updatedMs)) return false;
  return nowMs - updatedMs <= ttlMs && updatedMs - nowMs <= 60_000;
}

export function resolveCustomerDropoffTarget(
  order: { deliveryLat: number; deliveryLng: number },
  liveLoc: CustomerLiveLocation | null | undefined,
  nowMs = Date.now()
): {
  lat: number;
  lng: number;
  isLive: boolean;
  accuracyMeters: number | null;
  updatedAt: string | null;
} {
  if (isCustomerLiveLocationFresh(liveLoc, nowMs)) {
    return {
      lat: liveLoc.lat,
      lng: liveLoc.lng,
      isLive: true,
      accuracyMeters: typeof liveLoc.accuracyMeters === 'number' ? liveLoc.accuracyMeters : null,
      updatedAt: liveLoc.updatedAt,
    };
  }
  return {
    lat: order.deliveryLat,
    lng: order.deliveryLng,
    isLive: false,
    accuracyMeters: null,
    updatedAt: null,
  };
}

export function canShareCustomerLiveLocation(ctx: {
  userUid?: string | null;
  userRole?: string | null;
  userEmail?: string | null;
  providedToken?: string | null;
  orderCustomerUid?: string | null;
  orderCustomerEmail?: string | null;
  orderTrackingToken?: string | null;
}): boolean {
  const role = String(ctx.userRole || '').toLowerCase();
  if (role === 'admin' || role === 'super_admin') return true;
  if (ctx.userUid && ctx.orderCustomerUid && ctx.userUid === ctx.orderCustomerUid) {
    return true;
  }
  const userEmail = String(ctx.userEmail || '').trim().toLowerCase();
  const orderEmail = String(ctx.orderCustomerEmail || '').trim().toLowerCase();
  if (userEmail && orderEmail && userEmail === orderEmail) {
    return true;
  }
  const provided = String(ctx.providedToken || '').trim();
  const expected = String(ctx.orderTrackingToken || '').trim();
  if (provided && expected && constantTimeEqualStrings(provided, expected)) {
    return true;
  }
  return false;
}
