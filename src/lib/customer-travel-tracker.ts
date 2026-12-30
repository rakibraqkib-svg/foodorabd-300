export interface CustomerTravelPoint {
  lat: number;
  lng: number;
  timestampMs: number;
  accuracyMeters?: number | null;
  speedMps?: number | null;
  headingDeg?: number | null;
}

export type CustomerMovementState = 'waiting' | 'stationary' | 'moving' | 'meeting_nearby';

export interface CustomerTravelSummary {
  trail: CustomerTravelPoint[];
  pointCount: number;
  totalDistanceMeters: number;
  currentSpeedKmh: number;
  averageSpeedKmh: number;
  elapsedSeconds: number;
  headingDeg: number | null;
  movementState: CustomerMovementState;
  distanceToRiderMeters: number | null;
  etaToRiderMinutes: number | null;
  isMeetingNearby: boolean;
  startedAtMs: number | null;
  lastUpdatedMs: number | null;
}

export const CUSTOMER_TRAVEL_MAX_POINTS = 120;
export const CUSTOMER_TRAVEL_MIN_MOVE_METERS = 5;
export const CUSTOMER_TRAVEL_MAX_ACCURACY_METERS = 150;
export const CUSTOMER_TRAVEL_MAX_SPEED_MPS = 40; // ~144 km/h hard cap to reject GPS spikes
export const CUSTOMER_MEETING_NEARBY_METERS = 120;
export const CUSTOMER_MOVING_SPEED_THRESHOLD_KMH = 1.8;

const EARTH_RADIUS_METERS = 6_371_000;
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function isValidTravelCoord(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

export function haversineDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function calculateTravelBearingDeg(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function getCompassLabel(
  headingDeg: number | null | undefined,
  lang: 'en' | 'bn' = 'en'
): { short: string; arrow: string } {
  if (typeof headingDeg !== 'number' || !Number.isFinite(headingDeg)) {
    return { short: lang === 'bn' ? 'স্থির' : 'Still', arrow: '•' };
  }
  const normalized = ((headingDeg % 360) + 360) % 360;
  const sectors = [
    { shortEn: 'N', shortBn: 'উত্তর', arrow: '↑' },
    { shortEn: 'NE', shortBn: 'উত্তর-পূর্ব', arrow: '↗' },
    { shortEn: 'E', shortBn: 'পূর্ব', arrow: '→' },
    { shortEn: 'SE', shortBn: 'দক্ষিণ-পূর্ব', arrow: '↘' },
    { shortEn: 'S', shortBn: 'দক্ষিণ', arrow: '↓' },
    { shortEn: 'SW', shortBn: 'দক্ষিণ-পশ্চিম', arrow: '↙' },
    { shortEn: 'W', shortBn: 'পশ্চিম', arrow: '←' },
    { shortEn: 'NW', shortBn: 'উত্তর-পশ্চিম', arrow: '↖' },
  ];
  const idx = Math.round(normalized / 45) % 8;
  const sector = sectors[idx];
  return {
    short: lang === 'bn' ? sector.shortBn : sector.shortEn,
    arrow: sector.arrow,
  };
}

/**
 * Appends a raw GPS reading to the customer travel trail with jitter and spike filtering.
 */
export function appendCustomerTravelPoint(
  existing: CustomerTravelPoint[],
  incoming: {
    lat: number;
    lng: number;
    timestampMs?: number;
    accuracyMeters?: number | null;
    speedMps?: number | null;
    headingDeg?: number | null;
  },
  options?: {
    minMoveMeters?: number;
    maxAccuracyMeters?: number;
    maxPoints?: number;
  }
): CustomerTravelPoint[] {
  const lat = Number(incoming.lat);
  const lng = Number(incoming.lng);
  if (!isValidTravelCoord(lat, lng)) return existing;

  const accuracy =
    typeof incoming.accuracyMeters === 'number' && Number.isFinite(incoming.accuracyMeters)
      ? Math.max(0, Math.round(incoming.accuracyMeters))
      : null;
  const maxAccuracy = options?.maxAccuracyMeters ?? CUSTOMER_TRAVEL_MAX_ACCURACY_METERS;
  if (accuracy !== null && accuracy > maxAccuracy) {
    return existing;
  }

  const timestampMs =
    typeof incoming.timestampMs === 'number' && Number.isFinite(incoming.timestampMs)
      ? Math.round(incoming.timestampMs)
      : Date.now();

  const speedMps =
    typeof incoming.speedMps === 'number' &&
    Number.isFinite(incoming.speedMps) &&
    incoming.speedMps >= 0 &&
    incoming.speedMps <= CUSTOMER_TRAVEL_MAX_SPEED_MPS
      ? Math.round(incoming.speedMps * 100) / 100
      : null;

  const headingDeg =
    typeof incoming.headingDeg === 'number' && Number.isFinite(incoming.headingDeg)
      ? Math.round(((incoming.headingDeg % 360) + 360) % 360)
      : null;

  const normalizedPoint: CustomerTravelPoint = {
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    timestampMs,
    accuracyMeters: accuracy,
    speedMps,
    headingDeg,
  };

  if (existing.length === 0) {
    return [normalizedPoint];
  }

  const prev = existing[existing.length - 1];
  const distMeters = haversineDistanceMeters(prev, normalizedPoint);
  const dtSeconds = Math.max(0.5, (timestampMs - prev.timestampMs) / 1000);
  const minMove = options?.minMoveMeters ?? CUSTOMER_TRAVEL_MIN_MOVE_METERS;

  // Reject impossible teleportation GPS glitches
  if (timestampMs > prev.timestampMs && distMeters / dtSeconds > CUSTOMER_TRAVEL_MAX_SPEED_MPS) {
    return existing;
  }

  // Ignore micro-jitter while stationary, but refresh latest speed/timestamp cleanly
  if (distMeters < minMove) {
    const next = existing.slice();
    next[next.length - 1] = {
      ...prev,
      timestampMs: Math.max(prev.timestampMs, normalizedPoint.timestampMs),
      accuracyMeters: normalizedPoint.accuracyMeters ?? prev.accuracyMeters,
      speedMps: normalizedPoint.speedMps !== null ? normalizedPoint.speedMps : prev.speedMps,
      headingDeg: normalizedPoint.headingDeg !== null ? normalizedPoint.headingDeg : prev.headingDeg,
    };
    return next;
  }

  const derivedHeading =
    normalizedPoint.headingDeg !== null
      ? normalizedPoint.headingDeg
      : Math.round(calculateTravelBearingDeg(prev, normalizedPoint));

  const next = [
    ...existing,
    {
      ...normalizedPoint,
      headingDeg: derivedHeading,
    },
  ];
  const maxPoints = options?.maxPoints ?? CUSTOMER_TRAVEL_MAX_POINTS;
  if (next.length <= maxPoints) return next;
  // Preserve origin point + most recent trail points
  return [next[0], ...next.slice(next.length - (maxPoints - 1))];
}

/**
 * Computes live travel distance, speed, heading, elapsed time, and rider meeting ETA.
 */
export function computeCustomerTravelSummary(
  trail: CustomerTravelPoint[],
  options?: {
    riderCoords?: { lat: number; lng: number } | null;
    riderSpeedKmh?: number | null;
    nowMs?: number;
  }
): CustomerTravelSummary {
  if (!trail || trail.length === 0) {
    return {
      trail: [],
      pointCount: 0,
      totalDistanceMeters: 0,
      currentSpeedKmh: 0,
      averageSpeedKmh: 0,
      elapsedSeconds: 0,
      headingDeg: null,
      movementState: 'waiting',
      distanceToRiderMeters: null,
      etaToRiderMinutes: null,
      isMeetingNearby: false,
      startedAtMs: null,
      lastUpdatedMs: null,
    };
  }

  let totalDistanceMeters = 0;
  for (let i = 1; i < trail.length; i++) {
    totalDistanceMeters += haversineDistanceMeters(trail[i - 1], trail[i]);
  }
  totalDistanceMeters = Math.round(totalDistanceMeters);

  const first = trail[0];
  const last = trail[trail.length - 1];
  const nowMs = options?.nowMs ?? last.timestampMs;
  const elapsedSeconds = Math.max(
    0,
    Math.round((Math.max(last.timestampMs, nowMs) - first.timestampMs) / 1000)
  );

  // Instantaneous speed: prefer GPS reading if fresh, otherwise last segment displacement speed
  let currentSpeedKmh = 0;
  const staleSinceLastPingSec = Math.max(0, (nowMs - last.timestampMs) / 1000);
  if (staleSinceLastPingSec <= 25) {
    if (typeof last.speedMps === 'number' && Number.isFinite(last.speedMps)) {
      currentSpeedKmh = last.speedMps * 3.6;
    } else if (trail.length >= 2) {
      const prev = trail[trail.length - 2];
      const segDist = haversineDistanceMeters(prev, last);
      const segSec = Math.max(1, (last.timestampMs - prev.timestampMs) / 1000);
      currentSpeedKmh = (segDist / segSec) * 3.6;
    }
  }
  currentSpeedKmh = Math.min(120, Math.max(0, Math.round(currentSpeedKmh * 10) / 10));

  const averageSpeedKmh =
    elapsedSeconds >= 5 && totalDistanceMeters >= 5
      ? Math.min(120, Math.round(((totalDistanceMeters / elapsedSeconds) * 3.6) * 10) / 10)
      : 0;

  let headingDeg: number | null =
    typeof last.headingDeg === 'number' && Number.isFinite(last.headingDeg)
      ? last.headingDeg
      : null;
  if (headingDeg === null && trail.length >= 2) {
    headingDeg = Math.round(calculateTravelBearingDeg(trail[trail.length - 2], last));
  }

  let distanceToRiderMeters: number | null = null;
  let etaToRiderMinutes: number | null = null;
  let isMeetingNearby = false;

  if (
    options?.riderCoords &&
    isValidTravelCoord(options.riderCoords.lat, options.riderCoords.lng)
  ) {
    distanceToRiderMeters = Math.round(haversineDistanceMeters(last, options.riderCoords));
    isMeetingNearby = distanceToRiderMeters <= CUSTOMER_MEETING_NEARBY_METERS;
    if (isMeetingNearby) {
      etaToRiderMinutes = 1;
    } else {
      const effectiveClosingSpeedKmh = Math.max(
        6,
        Math.min(
          45,
          (typeof options.riderSpeedKmh === 'number' && options.riderSpeedKmh > 2
            ? options.riderSpeedKmh
            : 18) + (currentSpeedKmh >= CUSTOMER_MOVING_SPEED_THRESHOLD_KMH ? Math.min(currentSpeedKmh, 15) * 0.5 : 0)
        )
      );
      const etaMin = Math.ceil((distanceToRiderMeters / 1000 / effectiveClosingSpeedKmh) * 60);
      etaToRiderMinutes = Math.max(1, Math.min(180, etaMin));
    }
  }

  let movementState: CustomerMovementState = 'stationary';
  if (isMeetingNearby) {
    movementState = 'meeting_nearby';
  } else if (trail.length < 2 && currentSpeedKmh < CUSTOMER_MOVING_SPEED_THRESHOLD_KMH) {
    movementState = 'waiting';
  } else if (currentSpeedKmh >= CUSTOMER_MOVING_SPEED_THRESHOLD_KMH) {
    movementState = 'moving';
  }

  return {
    trail,
    pointCount: trail.length,
    totalDistanceMeters,
    currentSpeedKmh,
    averageSpeedKmh,
    elapsedSeconds,
    headingDeg,
    movementState,
    distanceToRiderMeters,
    etaToRiderMinutes,
    isMeetingNearby,
    startedAtMs: first.timestampMs,
    lastUpdatedMs: last.timestampMs,
  };
}

export function formatTravelDistance(meters: number, lang: 'en' | 'bn'): string {
  const safe = Math.max(0, Math.round(meters));
  if (safe < 1000) {
    return lang === 'bn' ? `${toBengaliDigits(safe)} মিটার` : `${safe} m`;
  }
  const km = (safe / 1000).toFixed(2);
  return lang === 'bn' ? `${toBengaliDigits(km)} কিমি` : `${km} km`;
}

export function formatTravelSpeed(speedKmh: number, lang: 'en' | 'bn'): string {
  const safe = Math.max(0, speedKmh);
  const label = safe >= 10 ? String(Math.round(safe)) : safe.toFixed(1);
  return lang === 'bn' ? `${toBengaliDigits(label)} কিমি/ঘণ্টা` : `${label} km/h`;
}

export function formatTravelDuration(elapsedSeconds: number, lang: 'en' | 'bn'): string {
  const safe = Math.max(0, Math.floor(elapsedSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return lang === 'bn' ? toBengaliDigits(formatted) : formatted;
}

export function customerTravelStorageKey(orderId: number): string {
  return `foodron_customer_travel_trail_v1_${orderId}`;
}

export function loadPersistedCustomerTravelTrail(orderId: number): CustomerTravelPoint[] {
  if (typeof window === 'undefined' || !Number.isInteger(orderId) || orderId <= 0) return [];
  try {
    const raw = window.localStorage.getItem(customerTravelStorageKey(orderId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    // Discard trails older than 3 hours
    const maxAgeMs = 3 * 60 * 60 * 1000;
    return parsed
      .filter(
        (pt): pt is CustomerTravelPoint =>
          Boolean(pt) &&
          typeof pt.lat === 'number' &&
          typeof pt.lng === 'number' &&
          typeof pt.timestampMs === 'number' &&
          isValidTravelCoord(pt.lat, pt.lng) &&
          now - pt.timestampMs <= maxAgeMs
      )
      .slice(-CUSTOMER_TRAVEL_MAX_POINTS);
  } catch {
    return [];
  }
}

export function savePersistedCustomerTravelTrail(
  orderId: number,
  trail: CustomerTravelPoint[]
): void {
  if (typeof window === 'undefined' || !Number.isInteger(orderId) || orderId <= 0) return;
  try {
    if (trail.length === 0) {
      window.localStorage.removeItem(customerTravelStorageKey(orderId));
    } else {
      window.localStorage.setItem(
        customerTravelStorageKey(orderId),
        JSON.stringify(trail.slice(-CUSTOMER_TRAVEL_MAX_POINTS))
      );
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearPersistedCustomerTravelTrail(orderId: number): void {
  if (typeof window === 'undefined' || !Number.isInteger(orderId) || orderId <= 0) return;
  try {
    window.localStorage.removeItem(customerTravelStorageKey(orderId));
  } catch {
    // Ignore
  }
}
