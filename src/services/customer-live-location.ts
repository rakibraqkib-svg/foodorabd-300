import type { CustomerLiveLocation } from '../types/marketplace.ts';
import {
  CUSTOMER_LIVE_LOCATION_TTL_MS,
  isCustomerLiveLocationFresh,
} from '../lib/customer-location.ts';

const liveCustomerLocations = new Map<number, CustomerLiveLocation>();

function pruneExpiredLocations(nowMs = Date.now()): void {
  if (liveCustomerLocations.size < 200) return;
  for (const [orderId, entry] of liveCustomerLocations.entries()) {
    if (!isCustomerLiveLocationFresh(entry, nowMs, CUSTOMER_LIVE_LOCATION_TTL_MS)) {
      liveCustomerLocations.delete(orderId);
    }
  }
}

export function setCustomerLiveLocation(
  orderId: number,
  coords: { lat: number; lng: number; accuracyMeters: number | null },
  nowMs = Date.now()
): CustomerLiveLocation {
  pruneExpiredLocations(nowMs);
  const entry: CustomerLiveLocation = {
    lat: coords.lat,
    lng: coords.lng,
    accuracyMeters: coords.accuracyMeters,
    updatedAt: new Date(nowMs).toISOString(),
  };
  liveCustomerLocations.set(orderId, entry);
  return entry;
}

export function getFreshCustomerLiveLocation(
  orderId: number,
  nowMs = Date.now()
): CustomerLiveLocation | null {
  const entry = liveCustomerLocations.get(orderId);
  if (!entry) return null;
  if (!isCustomerLiveLocationFresh(entry, nowMs, CUSTOMER_LIVE_LOCATION_TTL_MS)) {
    liveCustomerLocations.delete(orderId);
    return null;
  }
  return entry;
}

export function clearCustomerLiveLocation(orderId: number): boolean {
  return liveCustomerLocations.delete(orderId);
}
