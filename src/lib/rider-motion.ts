import type { DeliveryVehicleMode } from './marketplace-logic';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface RouteDistanceIndex {
  points: LatLngPoint[];
  cumulativeMeters: number[];
  totalMeters: number;
}

export interface VehicleOrientation {
  facingRight: boolean;
  tiltDeg: number;
}

export type CompassDirectionCode = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface CompassDirectionMeta {
  code: CompassDirectionCode;
  arrow: string;
  labelEn: string;
  labelBn: string;
  bearingDeg: number;
}

export interface AnimatedVehicleSnapshot {
  lat: number;
  lng: number;
  bearingDeg: number;
  facingRight: boolean;
  tiltDeg: number;
  progress01: number;
  isMoving: boolean;
  speedKmh: number;
}

const EARTH_RADIUS_M = 6371000;

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(Math.max(0, h))));
}

export function computeBearingDegrees(from: LatLngPoint, to: LatLngPoint): number {
  if (
    Math.abs(from.lat - to.lat) < 1e-8 &&
    Math.abs(from.lng - to.lng) < 1e-8
  ) {
    return 90; // Default upright East-facing direction
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const deg = (toDeg(Math.atan2(y, x)) + 360) % 360;
  return Number.isFinite(deg) ? deg : 90;
}

/**
 * Keeps side-profile delivery vehicle icons upright:
 * - Facing East (0..180 deg) -> facingRight = true
 * - Facing West (180..360 deg) -> facingRight = false (mirrored horizontally)
 * - Slight natural pitch tilt (-10..+10 deg) for North/South climbs
 */
export function getVehicleVisualOrientation(bearingDeg: number): VehicleOrientation {
  const normalized = ((bearingDeg % 360) + 360) % 360;
  const facingRight = normalized <= 180;
  const rad = (normalized * Math.PI) / 180;
  // cos(bearing): +1 = North (upward), -1 = South (downward)
  const northComponent = Math.cos(rad);
  // Subtle tilt capped at ±10deg
  const rawTilt = facingRight ? -northComponent * 10 : northComponent * 10;
  const tiltDeg = Math.round(Math.max(-10, Math.min(10, rawTilt)) * 10) / 10;
  return { facingRight, tiltDeg };
}

const COMPASS_SECTORS: Array<{
  code: CompassDirectionCode;
  arrow: string;
  labelEn: string;
  labelBn: string;
}> = [
  { code: 'N', arrow: '↑', labelEn: 'North', labelBn: 'উত্তর দিকে' },
  { code: 'NE', arrow: '↗', labelEn: 'North-East', labelBn: 'উত্তর-পূর্ব দিকে' },
  { code: 'E', arrow: '→', labelEn: 'East', labelBn: 'পূর্ব দিকে' },
  { code: 'SE', arrow: '↘', labelEn: 'South-East', labelBn: 'দক্ষিণ-পূর্ব দিকে' },
  { code: 'S', arrow: '↓', labelEn: 'South', labelBn: 'দক্ষিণ দিকে' },
  { code: 'SW', arrow: '↙', labelEn: 'South-West', labelBn: 'দক্ষিণ-পশ্চিম দিকে' },
  { code: 'W', arrow: '←', labelEn: 'West', labelBn: 'পশ্চিম দিকে' },
  { code: 'NW', arrow: '↖', labelEn: 'North-West', labelBn: 'উত্তর-পশ্চিম দিকে' },
];

export function getCompassDirectionMeta(bearingDeg: number): CompassDirectionMeta {
  const safe = Number.isFinite(bearingDeg) ? bearingDeg : 90;
  const normalized = ((Math.round(safe) % 360) + 360) % 360;
  const idx = Math.floor(((normalized + 22.5) % 360) / 45);
  const sector = COMPASS_SECTORS[idx] || COMPASS_SECTORS[2];
  return {
    code: sector.code,
    arrow: sector.arrow,
    labelEn: sector.labelEn,
    labelBn: sector.labelBn,
    bearingDeg: normalized,
  };
}

/**
 * Interpolates between two compass bearings along the shortest angular arc
 * (e.g., 350deg -> 10deg steps +20deg instead of -340deg).
 */
export function smoothBearingDegrees(
  prevDeg: number,
  nextDeg: number,
  factor = 0.22
): number {
  const a = ((prevDeg % 360) + 360) % 360;
  const b = ((nextDeg % 360) + 360) % 360;
  let delta = b - a;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  const clamped = Math.max(0, Math.min(1, factor));
  return ((a + delta * clamped) % 360 + 360) % 360;
}

export function easeInOutCubic(t01: number): number {
  const t = Math.max(0, Math.min(1, t01));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function interpolateLatLng(
  from: LatLngPoint,
  to: LatLngPoint,
  t01: number,
  eased = true
): LatLngPoint {
  const t = eased ? easeInOutCubic(t01) : Math.max(0, Math.min(1, t01));
  return {
    lat: from.lat + (to.lat - from.lat) * t,
    lng: from.lng + (to.lng - from.lng) * t,
  };
}

export function buildRouteCumulativeDistances(path: LatLngPoint[]): RouteDistanceIndex {
  const clean = (path || []).filter(
    (pt) => Number.isFinite(pt?.lat) && Number.isFinite(pt?.lng)
  );
  if (clean.length === 0) {
    return { points: [], cumulativeMeters: [], totalMeters: 0 };
  }
  const cumulativeMeters: number[] = [0];
  let total = 0;
  for (let i = 1; i < clean.length; i++) {
    total += haversineMeters(clean[i - 1], clean[i]);
    cumulativeMeters.push(total);
  }
  return { points: clean, cumulativeMeters, totalMeters: total };
}

export function samplePointAlongRoute(
  pathOrIndex: LatLngPoint[] | RouteDistanceIndex,
  progress01: number
): { lat: number; lng: number; bearingDeg: number; progress01: number } | null {
  const idx = Array.isArray(pathOrIndex)
    ? buildRouteCumulativeDistances(pathOrIndex)
    : pathOrIndex;

  if (idx.points.length === 0) return null;
  if (idx.points.length === 1 || idx.totalMeters <= 0.5) {
    const p = idx.points[0];
    const next = idx.points[idx.points.length - 1];
    return {
      lat: p.lat,
      lng: p.lng,
      bearingDeg: computeBearingDegrees(p, next),
      progress01: Math.max(0, Math.min(1, progress01)),
    };
  }

  const clamped = Math.max(0, Math.min(1, progress01));
  const targetMeters = clamped * idx.totalMeters;

  for (let i = 1; i < idx.points.length; i++) {
    const segEnd = idx.cumulativeMeters[i];
    if (targetMeters <= segEnd || i === idx.points.length - 1) {
      const segStart = idx.cumulativeMeters[i - 1];
      const segLen = Math.max(0.001, segEnd - segStart);
      const localT = Math.max(0, Math.min(1, (targetMeters - segStart) / segLen));
      const a = idx.points[i - 1];
      const b = idx.points[i];
      return {
        lat: a.lat + (b.lat - a.lat) * localT,
        lng: a.lng + (b.lng - a.lng) * localT,
        bearingDeg: computeBearingDegrees(a, b),
        progress01: clamped,
      };
    }
  }

  const last = idx.points[idx.points.length - 1];
  const prev = idx.points[idx.points.length - 2];
  return {
    lat: last.lat,
    lng: last.lng,
    bearingDeg: computeBearingDegrees(prev, last),
    progress01: 1,
  };
}

export function projectPointOntoRoute(
  point: LatLngPoint,
  pathOrIndex: LatLngPoint[] | RouteDistanceIndex
): { progress01: number; distanceMeters: number } {
  const idx = Array.isArray(pathOrIndex)
    ? buildRouteCumulativeDistances(pathOrIndex)
    : pathOrIndex;

  if (idx.points.length === 0) {
    return { progress01: 0, distanceMeters: 0 };
  }
  if (idx.points.length === 1 || idx.totalMeters <= 0.5) {
    return {
      progress01: 0,
      distanceMeters: haversineMeters(point, idx.points[0]),
    };
  }

  let bestDistance = Infinity;
  let bestCumulative = 0;

  // Approximate planar projection scaled by cos(lat) for segment clamping
  const cosLat = Math.max(0.2, Math.cos((point.lat * Math.PI) / 180));

  for (let i = 1; i < idx.points.length; i++) {
    const a = idx.points[i - 1];
    const b = idx.points[i];
    const ax = a.lng * cosLat;
    const ay = a.lat;
    const bx = b.lng * cosLat;
    const by = b.lat;
    const px = point.lng * cosLat;
    const py = point.lat;

    const abx = bx - ax;
    const aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    const t =
      abLenSq > 1e-14
        ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq))
        : 0;
    const proj: LatLngPoint = {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };
    const d = haversineMeters(point, proj);
    if (d < bestDistance) {
      bestDistance = d;
      const segStart = idx.cumulativeMeters[i - 1];
      const segEnd = idx.cumulativeMeters[i];
      bestCumulative = segStart + (segEnd - segStart) * t;
    }
  }

  return {
    progress01: Math.max(0, Math.min(1, bestCumulative / idx.totalMeters)),
    distanceMeters: Number.isFinite(bestDistance) ? bestDistance : 0,
  };
}

export function shouldCruiseRiderAlongRoute(status?: string): boolean {
  const s = String(status || '').trim().toLowerCase();
  return s === 'rider_assigned' || s === 'picked_up' || s === 'on_the_way';
}

export function shouldHideOverlappingSecondaryPin(params: {
  animateRiderVehicle?: boolean;
  riderPoint?: LatLngPoint | null;
  secondaryPoint?: LatLngPoint | null;
  status?: string;
  overlapThresholdMeters?: number;
}): boolean {
  const {
    animateRiderVehicle,
    riderPoint,
    secondaryPoint,
    status,
    overlapThresholdMeters = 400,
  } = params;
  if (!animateRiderVehicle || !riderPoint || !secondaryPoint) return false;
  if (
    !Number.isFinite(riderPoint.lat) ||
    !Number.isFinite(riderPoint.lng) ||
    !Number.isFinite(secondaryPoint.lat) ||
    !Number.isFinite(secondaryPoint.lng)
  ) {
    return false;
  }
  const s = String(status || '').trim().toLowerCase();
  if (s === 'picked_up' || s === 'on_the_way' || s === 'delivered') {
    return true;
  }
  return haversineMeters(riderPoint, secondaryPoint) < overlapThresholdMeters;
}

export function getDefaultCruiseSpeedKmh(
  vehicleMode: DeliveryVehicleMode,
  status?: string
): number {
  const base =
    vehicleMode === 'car'
      ? 26
      : vehicleMode === 'auto'
      ? 21
      : vehicleMode === 'bicycle'
      ? 14
      : vehicleMode === 'walking'
      ? 5
      : 24;
  return String(status || '').toLowerCase() === 'rider_assigned'
    ? Math.max(5, Math.round(base * 0.9))
    : base;
}

export interface ComputeVehicleSnapshotParams {
  anchorPoint: LatLngPoint;
  targetPoint: LatLngPoint;
  routeIndex?: RouteDistanceIndex | null;
  status?: string;
  vehicleMode: DeliveryVehicleMode;
  cruiseEnabled: boolean;
  cruiseElapsedMs: number;
  gpsTweenFrom?: LatLngPoint | null;
  gpsTweenElapsedMs?: number;
  gpsTweenDurationMs?: number;
}

/**
 * Computes the delivery vehicle's exact visual position, heading, and moving state
 * for the current animation frame without causing React re-renders.
 */
export function computeAnimatedVehicleSnapshot(
  params: ComputeVehicleSnapshotParams
): AnimatedVehicleSnapshot {
  const {
    anchorPoint,
    targetPoint,
    routeIndex,
    status,
    vehicleMode,
    cruiseEnabled,
    cruiseElapsedMs,
    gpsTweenFrom,
    gpsTweenElapsedMs = 0,
    gpsTweenDurationMs = 1350,
  } = params;

  const speedKmh = getDefaultCruiseSpeedKmh(vehicleMode, status);
  const s = String(status || '').trim().toLowerCase();
  if (s === 'delivered' || s === 'cancelled') {
    const bearingDeg = computeBearingDegrees(anchorPoint, targetPoint);
    const { facingRight, tiltDeg } = getVehicleVisualOrientation(bearingDeg);
    return {
      lat: anchorPoint.lat,
      lng: anchorPoint.lng,
      bearingDeg,
      facingRight,
      tiltDeg,
      progress01: s === 'delivered' ? 1 : 0,
      isMoving: false,
      speedKmh: 0,
    };
  }

  // 1. Active smooth glide between previous displayed coordinate and newly arrived GPS coordinate
  if (
    gpsTweenFrom &&
    gpsTweenElapsedMs >= 0 &&
    gpsTweenElapsedMs < gpsTweenDurationMs &&
    haversineMeters(gpsTweenFrom, anchorPoint) > 1.5
  ) {
    const t = Math.max(0, Math.min(1, gpsTweenElapsedMs / gpsTweenDurationMs));
    const pos = interpolateLatLng(gpsTweenFrom, anchorPoint, t, true);
    const bearingDeg = computeBearingDegrees(gpsTweenFrom, anchorPoint);
    const { facingRight, tiltDeg } = getVehicleVisualOrientation(bearingDeg);
    const progress01 =
      routeIndex && routeIndex.totalMeters > 10
        ? projectPointOntoRoute(pos, routeIndex).progress01
        : Math.max(0.05, Math.min(0.95, t * 0.5));
    return {
      lat: pos.lat,
      lng: pos.lng,
      bearingDeg,
      facingRight,
      tiltDeg,
      progress01,
      isMoving: true,
      speedKmh,
    };
  }

  // 2. Smooth road-following cruise along the route polyline between GPS pings
  const fallbackIndex =
    routeIndex && routeIndex.points.length >= 2 && routeIndex.totalMeters >= 35
      ? routeIndex
      : buildRouteCumulativeDistances([anchorPoint, targetPoint]);

  const anchorProjection = projectPointOntoRoute(anchorPoint, fallbackIndex);
  const startProgress =
    anchorProjection.distanceMeters <= 120 ? anchorProjection.progress01 : 0;

  if (
    cruiseEnabled &&
    shouldCruiseRiderAlongRoute(status) &&
    fallbackIndex.totalMeters >= 45 &&
    startProgress < 0.92
  ) {
    // Advance smoothly across a realistic ~42% approach window over ~24 seconds
    // so the user watches the vehicle glide street-by-street along corners without jumping.
    const maxCruiseEnd = Math.min(0.95, startProgress + 0.55);
    const span = Math.max(0, maxCruiseEnd - startProgress);
    const durationMs = Math.max(15000, Math.min(38000, span * 72000));
    const rawRatio = Math.max(0, Math.min(1, cruiseElapsedMs / durationMs));
    // Gentle ease-out so vehicle glides steadily and slows naturally near end of stretch
    const easedRatio = 1 - Math.pow(1 - rawRatio, 1.35);
    const currentProgress = startProgress + span * easedRatio;
    const sampled = samplePointAlongRoute(fallbackIndex, currentProgress);
    if (sampled) {
      const { facingRight, tiltDeg } = getVehicleVisualOrientation(sampled.bearingDeg);
      const stillCruising = rawRatio < 0.995;
      return {
        lat: sampled.lat,
        lng: sampled.lng,
        bearingDeg: sampled.bearingDeg,
        facingRight,
        tiltDeg,
        progress01: sampled.progress01,
        isMoving: stillCruising,
        speedKmh: stillCruising ? speedKmh : 0,
      };
    }
  }

  // 3. Standby / idle at anchor GPS facing destination
  const bearingDeg = computeBearingDegrees(anchorPoint, targetPoint);
  const { facingRight, tiltDeg } = getVehicleVisualOrientation(bearingDeg);
  return {
    lat: anchorPoint.lat,
    lng: anchorPoint.lng,
    bearingDeg,
    facingRight,
    tiltDeg,
    progress01: startProgress,
    isMoving: false,
    speedKmh: 0,
  };
}

export interface VendorMapOrderLike {
  id: number;
  orderNumber: string;
  restaurantId: number;
  restaurantName: string;
  customerName: string;
  deliveryArea: string;
  deliveryLat: number;
  deliveryLng: number;
  status: string;
  riderUid?: string | null;
  riderName?: string | null;
}

export interface VendorMapRiderLike {
  id: number;
  uid: string;
  fullName: string;
  vehicleType?: string | null;
  isOwnRider?: boolean;
  isAvailable: boolean;
  currentLat: number;
  currentLng: number;
}

export interface VendorMapStoreLike {
  id: number;
  name: string;
  nameBn?: string;
  lat: number;
  lng: number;
}

export interface VendorLiveMapState {
  trackableOrders: VendorMapOrderLike[];
  focusedOrder: VendorMapOrderLike | null;
  focusedRider: VendorMapRiderLike | null;
  storeForMap: VendorMapStoreLike | null;
  center: LatLngPoint | null;
  pinType: 'user' | 'vendor';
  markerLabel: string;
  userName?: string;
  restaurantName?: string;
  secondaryPoint?: { lat: number; lng: number; label: string };
  riderPoint?: { lat: number; lng: number; label: string };
  riderTarget?: LatLngPoint;
  riderVehicleType?: string | null;
  animateRiderVehicle: boolean;
  cruiseAlongRoute: boolean;
  trackingStatus?: string;
  extraRiders: Array<{
    id: number;
    label: string;
    lat: number;
    lng: number;
    isAvailable: boolean;
    selected?: boolean;
  }>;
}

function getOrderTrackPriority(ord: VendorMapOrderLike): number {
  const s = String(ord.status || '').toLowerCase();
  const hasRider = Boolean(ord.riderUid);
  if (s === 'on_the_way') return hasRider ? 0 : 3;
  if (s === 'picked_up') return hasRider ? 1 : 4;
  if (s === 'rider_assigned') return hasRider ? 2 : 5;
  if (hasRider) return 6;
  if (s === 'ready') return 7;
  if (s === 'preparing' || s === 'accepted') return 8;
  return 9;
}

export function resolveVendorLiveMapState(params: {
  orders: VendorMapOrderLike[];
  riders: VendorMapRiderLike[];
  liveCoordsByRiderUid?: Record<string, LatLngPoint>;
  selectedOrderId?: number | null;
  selectedRiderId?: number | null;
  activeStore?: VendorMapStoreLike | null;
  stores?: VendorMapStoreLike[];
}): VendorLiveMapState {
  const {
    orders,
    riders,
    liveCoordsByRiderUid = {},
    selectedOrderId,
    selectedRiderId,
    activeStore = null,
    stores = [],
  } = params;

  const getLiveRiderCoords = (r: VendorMapRiderLike): LatLngPoint => {
    const live = liveCoordsByRiderUid[r.uid];
    if (live && Number.isFinite(live.lat) && Number.isFinite(live.lng)) {
      return { lat: live.lat, lng: live.lng };
    }
    return { lat: Number(r.currentLat), lng: Number(r.currentLng) };
  };

  const trackableOrders = orders
    .filter((o) => !['delivered', 'cancelled'].includes(String(o.status || '').toLowerCase()))
    .slice()
    .sort((a, b) => {
      const diff = getOrderTrackPriority(a) - getOrderTrackPriority(b);
      return diff !== 0 ? diff : b.id - a.id;
    });

  const prioritizedActiveOrders = trackableOrders.filter(
    (o) => Boolean(o.riderUid) || shouldCruiseRiderAlongRoute(o.status)
  );

  const focusedOrder =
    (selectedOrderId
      ? trackableOrders.find((o) => o.id === selectedOrderId) || null
      : null) ||
    prioritizedActiveOrders[0] ||
    null;

  const storeForMap =
    (focusedOrder
      ? stores.find((s) => s.id === focusedOrder.restaurantId) || activeStore
      : activeStore || stores[0]) || null;

  const assignedRider = focusedOrder?.riderUid
    ? riders.find((r) => r.uid === focusedOrder.riderUid) || null
    : null;

  const fallbackRider =
    (selectedRiderId ? riders.find((r) => r.id === selectedRiderId) || null : null) ||
    riders.find((r) => r.isOwnRider && r.isAvailable) ||
    riders.find((r) => r.isOwnRider) ||
    riders.find((r) => r.isAvailable) ||
    riders[0] ||
    null;

  const focusedRider = assignedRider || (!focusedOrder ? fallbackRider : null);

  let riderPoint: { lat: number; lng: number; label: string } | undefined;
  if (focusedRider) {
    const coords = getLiveRiderCoords(focusedRider);
    if (Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
      const cleanName = focusedRider.fullName.replace(/\s+\d{7,}$/, '').trim();
      riderPoint = {
        lat: coords.lat,
        lng: coords.lng,
        label: focusedOrder
          ? `${cleanName} (Live)`
          : `${cleanName} (${focusedRider.isAvailable ? 'Online' : 'Standby'})`,
      };
    }
  } else if (focusedOrder?.riderUid) {
    const live = liveCoordsByRiderUid[focusedOrder.riderUid];
    const lat = live && Number.isFinite(live.lat) ? live.lat : storeForMap?.lat;
    const lng = live && Number.isFinite(live.lng) ? live.lng : storeForMap?.lng;
    if (typeof lat === 'number' && Number.isFinite(lat) && typeof lng === 'number' && Number.isFinite(lng)) {
      const labelName = (focusedOrder.riderName || 'Rider').replace(/\s+\d{7,}$/, '').trim();
      riderPoint = { lat, lng, label: `${labelName} (Live)` };
    }
  }

  const extraRiders = riders
    .filter((r) => (!focusedRider || r.id !== focusedRider.id) && (r.isOwnRider || r.isAvailable))
    .slice(0, 12)
    .map((r) => {
      const coords = getLiveRiderCoords(r);
      return {
        id: r.id,
        label: r.fullName,
        lat: coords.lat,
        lng: coords.lng,
        isAvailable: r.isAvailable,
      };
    })
    .filter((er) => Number.isFinite(er.lat) && Number.isFinite(er.lng));

  if (focusedOrder) {
    const isPickup = String(focusedOrder.status || '').toLowerCase() === 'rider_assigned';
    const riderTarget =
      isPickup && storeForMap
        ? { lat: storeForMap.lat, lng: storeForMap.lng }
        : { lat: focusedOrder.deliveryLat, lng: focusedOrder.deliveryLng };

    return {
      trackableOrders,
      focusedOrder,
      focusedRider,
      storeForMap,
      center: { lat: focusedOrder.deliveryLat, lng: focusedOrder.deliveryLng },
      pinType: 'user',
      markerLabel: `${focusedOrder.customerName} (${focusedOrder.deliveryArea})`,
      userName: focusedOrder.customerName,
      restaurantName: storeForMap?.name || focusedOrder.restaurantName,
      secondaryPoint: storeForMap
        ? {
            lat: storeForMap.lat,
            lng: storeForMap.lng,
            label: storeForMap.name,
          }
        : undefined,
      riderPoint,
      riderTarget,
      riderVehicleType: focusedRider?.vehicleType || 'Motorbike',
      animateRiderVehicle: Boolean(riderPoint),
      cruiseAlongRoute: Boolean(riderPoint) && shouldCruiseRiderAlongRoute(focusedOrder.status),
      trackingStatus: focusedOrder.status,
      extraRiders,
    };
  }

  if (storeForMap) {
    return {
      trackableOrders,
      focusedOrder: null,
      focusedRider,
      storeForMap,
      center: { lat: storeForMap.lat, lng: storeForMap.lng },
      pinType: 'vendor',
      markerLabel: storeForMap.name,
      restaurantName: storeForMap.name,
      riderPoint,
      riderTarget: { lat: storeForMap.lat, lng: storeForMap.lng },
      riderVehicleType: focusedRider?.vehicleType || 'Motorbike',
      animateRiderVehicle: Boolean(riderPoint),
      cruiseAlongRoute: false,
      trackingStatus: focusedRider?.isAvailable ? 'ready' : 'confirmed',
      extraRiders,
    };
  }

  return {
    trackableOrders,
    focusedOrder: null,
    focusedRider,
    storeForMap: null,
    center: riderPoint ? { lat: riderPoint.lat, lng: riderPoint.lng } : null,
    pinType: 'vendor',
    markerLabel: riderPoint?.label || 'Store Map',
    riderPoint,
    riderVehicleType: focusedRider?.vehicleType || 'Motorbike',
    animateRiderVehicle: Boolean(riderPoint),
    cruiseAlongRoute: false,
    extraRiders,
  };
}

