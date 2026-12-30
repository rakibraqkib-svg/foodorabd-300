import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowUpDown,
  Bike,
  ChevronDown,
  ChevronUp,
  Clock,
  CornerUpRight,
  Crosshair,
  ExternalLink,
  Info,
  Layers,
  LocateFixed,
  MapPin,
  Maximize2,
  Navigation,
  Radio,
  Satellite,
  Wifi,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { BANGLADESH_AREAS, DHAKA_AREAS } from '../lib/i18n';
import {
  classifyGoogleMapsErrorMessage,
  computeMapRouteTelemetry,
  DELIVERY_VEHICLE_MODES,
  formatCompactPinOfferTag,
  formatDirectionStepDistance,
  formatDurationEstimate,
  getDeliveryVehicleMeta,
  hashMapKeyFingerprint,
  isGoogleMapsCooldownActive,
  matchCanonicalAreaFromHints,
  normalizeDeliveryVehicleMode,
  resolveMapPinAppearance,
  resolveNearestAreaFromList,
  summarizeTrafficCongestion,
  type DeliveryVehicleMode,
  type LiveRouteTrafficSummary,
  type RouteDirectionStep,
  type TrafficSeverity,
} from '../lib/marketplace-logic';
import {
  buildRouteCumulativeDistances,
  computeAnimatedVehicleSnapshot,
  getCompassDirectionMeta,
  haversineMeters,
  shouldHideOverlappingSecondaryPin,
  smoothBearingDegrees,
  type LatLngPoint,
  type RouteDistanceIndex,
} from '../lib/rider-motion';
import type { Lang } from '../types/marketplace';

const GMP_BLOCK_KEY = 'foodora_gmp_quota_blocked_until';
const GMP_BLOCK_KEY_HASH = 'foodora_gmp_quota_key_hash';
const MAP_PREF_KEY = 'foodora_preferred_map_mode';
const GOOGLE_MAP_LIBRARIES = ['places', 'marker', 'routes'];
const FIT_BOUNDS_PADDING = { top: 82, right: 48, bottom: 52, left: 48 };

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatOverlayZoneShortCode(zoneCode: string, lang: Lang): string {
  if (zoneCode.startsWith('RIDER-')) {
    return lang === 'bn' ? 'রাইডার এরিয়া' : 'Rider Area';
  }
  if (zoneCode.startsWith('REST-')) {
    return lang === 'bn' ? 'স্টোর এরিয়া' : 'Store Area';
  }
  return zoneCode.replace('ZONE ', 'Z');
}

function formatEditableZoneDisplay(
  editableZoneCode: string,
  riderZones: { zoneCode: string; zoneName: string; zoneNameBn: string }[] | undefined,
  lang: Lang
): string {
  const matched = riderZones?.find((z) => z.zoneCode === editableZoneCode);
  if (matched) {
    return lang === 'bn' ? matched.zoneNameBn : matched.zoneName;
  }
  if (editableZoneCode.startsWith('RIDER-')) {
    return lang === 'bn' ? 'রাইডার এরিয়া' : 'Rider Area';
  }
  if (editableZoneCode.startsWith('REST-')) {
    return lang === 'bn' ? 'রেস্টুরেন্ট এরিয়া' : 'Store Area';
  }
  return editableZoneCode;
}

function isGoogleMapsBlockedInSession(apiKey?: string): boolean {
  if (typeof window === 'undefined') return false;
  const currentKeyHash = hashMapKeyFingerprint(apiKey || '');
  try {
    const storedHash =
      localStorage.getItem(GMP_BLOCK_KEY_HASH) ||
      sessionStorage.getItem(GMP_BLOCK_KEY_HASH) ||
      '';
    if (storedHash && currentKeyHash && storedHash !== currentKeyHash) {
      // Key changed (e.g., upgraded to billed Cloud key) — clear stale cooldown immediately
      setGoogleMapsBlockedInSession(false);
      return false;
    }
    if ((window as unknown as { __foodoraGmpBlocked?: boolean }).__foodoraGmpBlocked) {
      return true;
    }
    const sessionUntil = sessionStorage.getItem(GMP_BLOCK_KEY);
    const localUntil = localStorage.getItem(GMP_BLOCK_KEY);
    return (
      isGoogleMapsCooldownActive({
        blockedUntil: sessionUntil,
        storedKeyHash: storedHash,
        currentKeyHash,
      }) ||
      isGoogleMapsCooldownActive({
        blockedUntil: localUntil,
        storedKeyHash: storedHash,
        currentKeyHash,
      })
    );
  } catch {
    return Boolean((window as unknown as { __foodoraGmpBlocked?: boolean }).__foodoraGmpBlocked);
  }
}

function setGoogleMapsBlockedInSession(
  blocked: boolean,
  kind: 'quota' | 'auth' = 'auth',
  apiKey?: string
) {
  if (typeof window === 'undefined') return;
  const win = window as unknown as {
    __foodoraGmpBlocked?: boolean;
    __foodoraGmpBlockKind?: 'quota' | 'auth';
  };
  win.__foodoraGmpBlocked = blocked;
  if (blocked) {
    win.__foodoraGmpBlockKind = kind;
  } else {
    delete win.__foodoraGmpBlockKind;
  }
  try {
    if (blocked) {
      const ttl = kind === 'quota' ? 12 * 60 * 60 * 1000 : 30 * 60 * 1000;
      const until = String(Date.now() + ttl);
      const keyHash = hashMapKeyFingerprint(apiKey || '');
      sessionStorage.setItem(GMP_BLOCK_KEY, until);
      if (keyHash) sessionStorage.setItem(GMP_BLOCK_KEY_HASH, keyHash);
      if (kind === 'quota') {
        localStorage.setItem(GMP_BLOCK_KEY, until);
        if (keyHash) localStorage.setItem(GMP_BLOCK_KEY_HASH, keyHash);
      }
    } else {
      sessionStorage.removeItem(GMP_BLOCK_KEY);
      sessionStorage.removeItem(GMP_BLOCK_KEY_HASH);
      localStorage.removeItem(GMP_BLOCK_KEY);
      localStorage.removeItem(GMP_BLOCK_KEY_HASH);
    }
  } catch {
    // ignore
  }
}

function getPreferredMapMode(): 'google' | 'osm' | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = localStorage.getItem(MAP_PREF_KEY);
    return v === 'osm' || v === 'google' ? v : null;
  } catch {
    return null;
  }
}

function setPreferredMapMode(mode: 'google' | 'osm') {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MAP_PREF_KEY, mode);
  } catch {
    // ignore
  }
}

export interface ExtraRiderMapPin {
  id: number;
  label: string;
  lat: number;
  lng: number;
  isAvailable: boolean;
  selected?: boolean;
}

export interface RiderZoneMapOverlay {
  zoneCode: string;
  zoneName: string;
  zoneNameBn: string;
  zoneLabel: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  deliveryFee: number;
  approvedCount: number;
  onlineCount: number;
  pendingCount: number;
  hasActiveCoverage: boolean;
  isEnabled?: boolean;
  isCustom?: boolean;
}

export interface NearbyRestaurantMapPin {
  id: number;
  name: string;
  nameBn?: string;
  slug: string;
  cuisine: string;
  area: string;
  lat: number;
  lng: number;
  rating: number;
  deliveryTimeMin: number;
  deliveryFee: number;
  distanceKm?: number;
  isOpen: boolean;
  discountPct?: number;
  offerBadge?: string | null;
  couponCode?: string | null;
  hasActiveRiderZone?: boolean;
  showAreaLabel?: boolean;
}

class GoogleMapErrorBoundary extends React.Component<
  { children: React.ReactNode; onCrash: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onCrash: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onCrash();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

interface DhakaMapPickerProps {
  mapsApiKey: string;
  lang: Lang;
  center: { lat: number; lng: number };
  markerLabel?: string;
  pinType?: 'user' | 'vendor';
  userName?: string;
  restaurantName?: string;
  secondaryPoint?: { lat: number; lng: number; label: string };
  originPoint?: { lat: number; lng: number; label: string } | null;
  riderPoint?: { lat: number; lng: number; label: string };
  riderTarget?: { lat: number; lng: number };
  riderVehicleType?: string | null;
  animateRiderVehicle?: boolean;
  cruiseRiderAlongRoute?: boolean;
  onVehicleProgressChange?: (info: {
    progress01: number;
    isMoving: boolean;
    speedKmh: number;
    bearingDeg: number;
  }) => void;
  liveDistanceKm?: number | null;
  liveEtaMinutes?: number | null;
  trackingStatus?: string;
  customerTrail?: Array<{ lat: number; lng: number }>;
  customerHeadingDeg?: number | null;
  telemetryBadgeClassName?: string;
  followControlsClassName?: string;
  extraRiders?: ExtraRiderMapPin[];
  onSelectRiderPin?: (riderId: number) => void;
  riderZones?: RiderZoneMapOverlay[];
  showRiderZones?: boolean;
  selectedZoneCode?: string | null;
  onSelectZoneOverlay?: (zone: RiderZoneMapOverlay) => void;
  editableZoneCode?: string | null;
  onMoveEditableZone?: (payload: { zoneCode: string; lat: number; lng: number }) => void;
  nearbyRestaurants?: NearbyRestaurantMapPin[];
  selectedRestaurantId?: number | null;
  onSelectRestaurantPin?: (restaurantId: number) => void;
  showPinLabels?: boolean;
  fitMode?: 'default' | 'dhaka_zones' | 'nearby';
  disableInteractiveOriginLine?: boolean;
  hideUserMarker?: boolean;
  hidePositioningControls?: boolean;
  interactive?: boolean;
  enableInteractivePointRoute?: boolean;
  onSwapInteractiveRoute?: () => void;
  onClearInteractiveRoute?: () => void;
  onQuickGps?: () => void;
  locatingGps?: boolean;
  showTraffic?: boolean;
  showDirectionsSummary?: boolean;
  showVehicleSelector?: boolean;
  onRouteSummary?: (summary: LiveRouteTrafficSummary | null) => void;
  heightClass?: string;
  onViewportCenterChange?: (coords: { lat: number; lng: number }) => void;
  onSelectLocation?: (coords: {
    lat: number;
    lng: number;
    areaName?: string;
    displayName?: string;
  }) => void;
}

function VehicleModeIcon({
  mode,
  className = 'w-3.5 h-3.5',
}: {
  mode: DeliveryVehicleMode;
  className?: string;
}) {
  if (mode === 'bicycle') {
    return <Bike className={className} />;
  }
  if (mode === 'motorbike') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <circle cx="5.5" cy="17" r="3" />
        <circle cx="18.5" cy="17" r="3" />
        <path d="M5.5 17H11l3-6h3.5l1 3" />
        <path d="M12 11l-1.5-3H8" />
        <path d="M15 7h3" />
      </svg>
    );
  }
  if (mode === 'auto') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <path d="M5 16V9a4 4 0 0 1 4-4h6l3 5v6H5Z" />
        <circle cx="7.5" cy="17.5" r="2" />
        <circle cx="16.5" cy="17.5" r="2" />
        <path d="M9 10h6" />
      </svg>
    );
  }
  if (mode === 'car') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <path d="M5 11l2-5h10l2 5" />
        <rect x="3" y="11" width="18" height="6" rx="2" />
        <circle cx="7" cy="17.5" r="1.5" />
        <circle cx="17" cy="17.5" r="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="4.5" r="1.5" />
      <path d="M12 8v5l3 3.5" />
      <path d="M12 11l-3 5.5" />
      <path d="M9.5 9.5l5 1" />
    </svg>
  );
}

function DeliveryVehicleSideSvg({
  mode,
  className = 'w-6 h-6',
}: {
  mode: DeliveryVehicleMode;
  className?: string;
}) {
  if (mode === 'bicycle') {
    return (
      <svg viewBox="0 0 36 28" fill="none" className={className} aria-hidden="true">
        <circle cx="9" cy="20" r="5" stroke="#ffffff" strokeWidth="2.2" fill="#065F46" />
        <circle cx="27" cy="20" r="5" stroke="#ffffff" strokeWidth="2.2" fill="#065F46" />
        <path d="M9 20l6-8h7l5 8M15 12l2-4h-3M22 12l2-3h3" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="6" y="7" width="7" height="5" rx="1.2" fill="#E21B70" stroke="#ffffff" strokeWidth="1.2" />
      </svg>
    );
  }
  if (mode === 'auto') {
    return (
      <svg viewBox="0 0 36 28" fill="none" className={className} aria-hidden="true">
        <path d="M6 19V10a5 5 0 0 1 5-5h9l6 6v8H6z" fill="#10B981" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M18 7h3l4 4h-7V7z" fill="#A7F3D0" />
        <circle cx="10" cy="21" r="3.4" fill="#111827" stroke="#ffffff" strokeWidth="1.8" />
        <circle cx="26" cy="21" r="3.4" fill="#111827" stroke="#ffffff" strokeWidth="1.8" />
        <rect x="8" y="10" width="7" height="5" rx="1" fill="#E21B70" />
      </svg>
    );
  }
  if (mode === 'car') {
    return (
      <svg viewBox="0 0 36 28" fill="none" className={className} aria-hidden="true">
        <path d="M7 14l3.5-6h12l4.5 6" fill="#059669" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="4" y="13.5" width="28" height="7" rx="2.5" fill="#10B981" stroke="#ffffff" strokeWidth="1.8" />
        <circle cx="10.5" cy="21" r="3.2" fill="#111827" stroke="#ffffff" strokeWidth="1.8" />
        <circle cx="25.5" cy="21" r="3.2" fill="#111827" stroke="#ffffff" strokeWidth="1.8" />
        <rect x="13" y="5" width="7" height="3.2" rx="1" fill="#E21B70" stroke="#ffffff" strokeWidth="1" />
      </svg>
    );
  }
  // Default: Food Delivery Motorbike / Scooter with pink hot-box on rear rack
  return (
    <svg viewBox="0 0 38 28" fill="none" className={className} aria-hidden="true">
      <circle cx="9.5" cy="20.5" r="4.3" fill="#111827" stroke="#ffffff" strokeWidth="2" />
      <circle cx="28.5" cy="20.5" r="4.3" fill="#111827" stroke="#ffffff" strokeWidth="2" />
      <rect x="4.5" y="7" width="9" height="7" rx="1.6" fill="#E21B70" stroke="#ffffff" strokeWidth="1.4" />
      <path d="M13.5 14h6l4-5h3.5l2 5.5-2.5 4.5H12.5" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.5" cy="6.5" r="2" fill="#FDE68A" />
      <path d="M29.5 12l3.5-1" stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function buildDeliveryVehicleSvgString(mode: DeliveryVehicleMode): string {
  if (mode === 'bicycle') {
    return '<svg width="24" height="19" viewBox="0 0 36 28" fill="none"><circle cx="9" cy="20" r="5" stroke="#fff" stroke-width="2.2" fill="#065F46"/><circle cx="27" cy="20" r="5" stroke="#fff" stroke-width="2.2" fill="#065F46"/><path d="M9 20l6-8h7l5 8M15 12l2-4h-3M22 12l2-3h3" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="6" y="7" width="7" height="5" rx="1.2" fill="#E21B70" stroke="#fff" stroke-width="1.2"/></svg>';
  }
  if (mode === 'auto') {
    return '<svg width="24" height="19" viewBox="0 0 36 28" fill="none"><path d="M6 19V10a5 5 0 0 1 5-5h9l6 6v8H6z" fill="#10B981" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="M18 7h3l4 4h-7V7z" fill="#A7F3D0"/><circle cx="10" cy="21" r="3.4" fill="#111827" stroke="#fff" stroke-width="1.8"/><circle cx="26" cy="21" r="3.4" fill="#111827" stroke="#fff" stroke-width="1.8"/><rect x="8" y="10" width="7" height="5" rx="1" fill="#E21B70"/></svg>';
  }
  if (mode === 'car') {
    return '<svg width="24" height="19" viewBox="0 0 36 28" fill="none"><path d="M7 14l3.5-6h12l4.5 6" fill="#059669" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><rect x="4" y="13.5" width="28" height="7" rx="2.5" fill="#10B981" stroke="#fff" stroke-width="1.8"/><circle cx="10.5" cy="21" r="3.2" fill="#111827" stroke="#fff" stroke-width="1.8"/><circle cx="25.5" cy="21" r="3.2" fill="#111827" stroke="#fff" stroke-width="1.8"/><rect x="13" y="5" width="7" height="3.2" rx="1" fill="#E21B70" stroke="#fff" stroke-width="1"/></svg>';
  }
  return '<svg width="26" height="20" viewBox="0 0 38 28" fill="none"><circle cx="9.5" cy="20.5" r="4.3" fill="#111827" stroke="#fff" stroke-width="2"/><circle cx="28.5" cy="20.5" r="4.3" fill="#111827" stroke="#fff" stroke-width="2"/><rect x="4.5" y="7" width="9" height="7" rx="1.6" fill="#E21B70" stroke="#fff" stroke-width="1.4"/><path d="M13.5 14h6l4-5h3.5l2 5.5-2.5 4.5H12.5" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23.5" cy="6.5" r="2" fill="#FDE68A"/><path d="M29.5 12l3.5-1" stroke="#FDE047" stroke-width="1.8" stroke-linecap="round"/></svg>';
}

function buildAnimatedLeafletRiderHtml(
  label: string,
  vehicleMode: DeliveryVehicleMode,
  lang: Lang,
  facingRight: boolean,
  tiltDeg: number,
  bearingDeg: number,
  isMoving: boolean
): string {
  const shortLabel = label.replace(/\s*\((Live|Standby|স্ট্যান্ডবাই)\)$/i, '').trim();
  const dir = getCompassDirectionMeta(bearingDeg);
  const statusTag = isMoving
    ? lang === 'bn'
      ? `চলছে ${dir.arrow}`
      : `Moving ${dir.arrow}`
    : lang === 'bn'
    ? `প্রস্তুত ${dir.arrow}`
    : `Ready ${dir.arrow}`;
  const flipScale = facingRight ? 1 : -1;
  const normalizedBearing = ((Math.round(bearingDeg) % 360) + 360) % 360;
  return `
    <div data-testid="map-rider-vehicle-marker" data-moving="${isMoving ? 'true' : 'false'}" data-bearing="${normalizedBearing}" data-direction="${dir.code}" style="transform:translate(-50%,-56%);display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:58px;height:58px;">
        <span class="rider-halo-pulse" style="position:absolute;inset:7px;border-radius:9999px;background:rgba(16,185,129,0.34);"></span>
        <div data-vehicle-heading="1" style="position:absolute;inset:0;pointer-events:none;transform:rotate(${normalizedBearing}deg);transition:transform 140ms linear;">
          <div style="position:absolute;top:1px;left:50%;transform:translateX(-50%);width:22px;height:20px;background:linear-gradient(to top, rgba(16,185,129,0.0), rgba(226,27,112,0.38));clip-path:polygon(50% 0%, 100% 100%, 0% 100%);opacity:${isMoving ? 0.95 : 0.45};"></div>
          <svg width="16" height="14" viewBox="0 0 16 14" style="position:absolute;top:-2px;left:50%;transform:translateX(-50%);filter:drop-shadow(0 1px 2px rgba(0,0,0,0.45));">
            <path d="M8 0.8L14.6 12.2L8 9.2L1.4 12.2Z" fill="#E21B70" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round" />
          </svg>
        </div>
        <div class="${isMoving ? 'rider-vehicle-bob' : ''}" style="position:relative;width:38px;height:38px;border-radius:9999px;background:#059669;border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(5,150,105,0.45);display:flex;align-items:center;justify-content:center;">
          <div data-vehicle-orient="1" style="display:flex;align-items:center;justify-content:center;transform:scaleX(${flipScale}) rotate(${tiltDeg}deg);transition:transform 180ms ease-out;">
            ${buildDeliveryVehicleSvgString(vehicleMode)}
          </div>
        </div>
      </div>
      <div style="margin-top:-6px;display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:9999px;background:#111827;color:#ffffff;border:1.5px solid #ffffff;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.32);">
        <span data-vehicle-dot="1" style="width:6px;height:6px;border-radius:9999px;background:${isMoving ? '#34D399' : '#FBBF24'};display:inline-block;"></span>
        <span>${escapeHtml(shortLabel)}</span>
        <span data-vehicle-status="1" style="color:${isMoving ? '#6EE7B7' : '#FDE68A'};font-size:9px;">· ${escapeHtml(statusTag)}</span>
      </div>
    </div>
  `;
}

function getTrafficBadgeClasses(severity?: TrafficSeverity): {
  pill: string;
  dot: string;
} {
  if (severity === 'heavy') {
    return {
      pill: 'bg-red-50 text-red-700 border-red-200',
      dot: 'bg-red-600',
    };
  }
  if (severity === 'moderate') {
    return {
      pill: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500',
    };
  }
  return {
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-600',
  };
}

function MapLiveTelemetryBadge({
  lang,
  distanceKm,
  etaMinutes,
  trafficSummary,
  vehicleMode = 'motorbike',
  className,
}: {
  lang: Lang;
  distanceKm: number;
  etaMinutes: number;
  trafficSummary?: LiveRouteTrafficSummary | null;
  vehicleMode?: DeliveryVehicleMode;
  className?: string;
}) {
  const sev = trafficSummary?.trafficSeverity;
  const badgeColors = getTrafficBadgeClasses(sev);
  const shortTrafficText =
    sev === 'heavy'
      ? lang === 'bn'
        ? 'জ্যাম'
        : 'Jam'
      : sev === 'moderate'
      ? lang === 'bn'
        ? 'ধীর'
        : 'Slow'
      : lang === 'bn'
      ? 'ফাঁকা'
      : 'Clear';

  return (
    <div
      data-testid="map-live-distance-eta"
      className={`pointer-events-none z-[420] inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-xs border border-[#E21B70]/35 px-3 py-1 shadow-md text-[11px] font-bold text-[#2E3138] tabular-nums ${
        className || 'absolute top-2.5 right-14'
      }`}
    >
      <span className="inline-flex items-center gap-1 text-[#2E3138]">
        <VehicleModeIcon mode={vehicleMode} className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
        <span>
          {distanceKm.toFixed(1)} {lang === 'bn' ? 'কিমি' : 'km'}
        </span>
      </span>
      <span className="text-neutral-300">·</span>
      <span className="inline-flex items-center gap-1 text-[#E21B70]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>~{formatDurationEstimate(etaMinutes, lang)}</span>
      </span>
      {trafficSummary && (
        <>
          <span className="text-neutral-300">·</span>
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-extrabold ${badgeColors.pill}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${badgeColors.dot}`} />
            <span>{shortTrafficText}</span>
          </span>
        </>
      )}
    </div>
  );
}

interface MapPolylineLike {
  setMap: (map: unknown) => void;
  setOptions: (opts: Record<string, unknown>) => void;
}

const MAJOR_BD_CITY_NAMES = new Set([
  'Dhaka',
  'Gulshan 2',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  "Cox's Bazar",
]);

function isPointInsideDhakaMetro(lat: number, lng: number): boolean {
  return lat >= 23.66 && lat <= 23.92 && lng >= 90.28 && lng <= 90.52;
}

function MapPinMarkerBadge({
  label,
  role,
}: {
  label: string;
  role: 'user' | 'vendor' | 'origin';
}) {
  if (role === 'origin') {
    return (
      <div
        tabIndex={0}
        aria-label={label}
        className="map-hover-pin cursor-pointer select-none outline-none"
      >
        <span className="map-hover-pin-label px-2 py-0.5 rounded-full border border-[#1D4ED8] bg-[#1A73E8] text-white text-[10px] font-bold shadow-md leading-tight">
          {label}
        </span>
        <span className="relative flex items-center justify-center w-6 h-6">
          <span className="absolute inset-0 rounded-full bg-[#3B82F6]/25" />
          <span className="relative w-3.5 h-3.5 rounded-full bg-[#1A73E8] border-2 border-white shadow-md" />
        </span>
      </div>
    );
  }
  const isVendor = role === 'vendor';
  return (
    <div
      tabIndex={0}
      aria-label={label}
      className="map-hover-pin cursor-pointer select-none outline-none"
    >
      <span
        className={`map-hover-pin-label px-2.5 py-1 rounded-md border text-white text-[11px] font-bold shadow-lg leading-tight ${
          isVendor ? 'bg-[#111827] border-black' : 'bg-[#DC2626] border-[#991B1B]'
        }`}
      >
        {label}
      </span>
      <svg
        width="28"
        height="36"
        viewBox="0 0 28 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-md transition-transform duration-150 hover:scale-110"
      >
        <path
          d="M14 1.5C7.09644 1.5 1.5 7.09644 1.5 14C1.5 23.25 14 34.5 14 34.5C14 34.5 26.5 23.25 26.5 14C26.5 7.09644 20.9036 1.5 14 1.5Z"
          fill={isVendor ? '#111827' : '#DC2626'}
          stroke={isVendor ? '#000000' : '#991B1B'}
          strokeWidth="2"
        />
        <circle cx="14" cy="13.5" r="4.8" fill="#FFFFFF" />
      </svg>
    </div>
  );
}

function TrafficLayerOverlay({ enabled }: { enabled: boolean }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const layerRef = useRef<{ setMap: (m: unknown) => void } | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    const TrafficLayerCtor = (
      mapsLib as unknown as {
        TrafficLayer?: new () => { setMap: (m: unknown) => void };
      }
    ).TrafficLayer;
    if (!TrafficLayerCtor) return;
    if (!layerRef.current) {
      layerRef.current = new TrafficLayerCtor();
    }
    layerRef.current.setMap(enabled ? map : null);
    return () => {
      layerRef.current?.setMap(null);
    };
  }, [map, mapsLib, enabled]);

  return null;
}

function getSpeedColorHex(speed?: string | null): string {
  const upper = String(speed || '').toUpperCase();
  if (upper === 'TRAFFIC_JAM') return '#DC2626';
  if (upper === 'SLOW') return '#F59E0B';
  if (upper === 'NORMAL') return '#1A73E8';
  return '#1A73E8';
}

function extractLatLngPoint(raw: any): { lat: number; lng: number } | null {
  if (!raw) return null;
  const lat = typeof raw.lat === 'function' ? raw.lat() : raw.lat;
  const lng = typeof raw.lng === 'function' ? raw.lng() : raw.lng;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return { lat, lng };
  }
  return null;
}

function RouteOverlay({
  origin,
  destination,
  vehicleMode = 'motorbike',
  skipFitBounds = false,
  isSecondaryContext = false,
  onRouteSummary,
  onRouteMidpoint,
  onRoutePath,
}: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  vehicleMode?: DeliveryVehicleMode;
  skipFitBounds?: boolean;
  isSecondaryContext?: boolean;
  onRouteSummary?: (summary: LiveRouteTrafficSummary | null) => void;
  onRouteMidpoint?: (pt: { lat: number; lng: number } | null) => void;
  onRoutePath?: (path: LatLngPoint[]) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');
  const polylinesRef = useRef<MapPolylineLike[]>([]);
  const onRouteSummaryRef = useRef(onRouteSummary);
  onRouteSummaryRef.current = onRouteSummary;
  const onRouteMidpointRef = useRef(onRouteMidpoint);
  onRouteMidpointRef.current = onRouteMidpoint;
  const onRoutePathRef = useRef(onRoutePath);
  onRoutePathRef.current = onRoutePath;

  const originLat = origin.lat;
  const originLng = origin.lng;
  const destLat = destination.lat;
  const destLng = destination.lng;
  const vehicleMeta = getDeliveryVehicleMeta(vehicleMode);

  useEffect(() => {
    if (!map) return;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    if (!isSecondaryContext) onRouteMidpointRef.current?.(null);

    if (
      Math.abs(originLat - destLat) < 0.00012 &&
      Math.abs(originLng - destLng) < 0.00012
    ) {
      return;
    }

    let cancelled = false;

    const applyOsrmFallback = () => {
      apiFetch<{
        route: {
          distanceKm: number;
          drivingMinutes: number;
          coordinates?: Array<{ lat: number; lng: number }>;
          steps?: RouteDirectionStep[];
          trafficSummary?: LiveRouteTrafficSummary;
        };
      }>(
        `/api/free/route?fromLat=${originLat}&fromLng=${originLng}&toLat=${destLat}&toLng=${destLng}&steps=1&mode=${vehicleMode}`
      )
        .then((res) => {
          if (cancelled || !map) return;
          const r = res.route;
          if (!isSecondaryContext && r.trafficSummary) {
            onRouteSummaryRef.current?.(r.trafficSummary);
          }
          const PolylineCtor = (
            mapsLib as unknown as {
              Polyline?: new (opts: Record<string, unknown>) => MapPolylineLike;
            }
          )?.Polyline;
          if (PolylineCtor && r.coordinates && r.coordinates.length > 1) {
            const sev = r.trafficSummary?.trafficSeverity;
            const mainColor = isSecondaryContext
              ? '#E21B70'
              : sev === 'heavy'
              ? '#DC2626'
              : sev === 'moderate'
              ? '#F59E0B'
              : '#1D4ED8';
            const created: MapPolylineLike[] = [];
            if (!isSecondaryContext) {
              created.push(
                new PolylineCtor({
                  path: r.coordinates,
                  geodesic: true,
                  strokeColor: '#1E3A8A',
                  strokeOpacity: 0.32,
                  strokeWeight: 9,
                  zIndex: 2,
                  map,
                })
              );
            }
            created.push(
              new PolylineCtor({
                path: r.coordinates,
                geodesic: true,
                strokeColor: mainColor,
                strokeOpacity: isSecondaryContext ? 0.45 : 0.94,
                strokeWeight: isSecondaryContext ? 4 : 6,
                zIndex: isSecondaryContext ? 1 : 4,
                map,
              })
            );
            polylinesRef.current = created;
            if (!isSecondaryContext) {
              const mid = r.coordinates[Math.floor(r.coordinates.length / 2)];
              onRouteMidpointRef.current?.(mid || null);
              onRoutePathRef.current?.(r.coordinates);
            }
          }
        })
        .catch(() => {});
    };

    const RouteCls = (
      routesLib as unknown as {
        Route?: { computeRoutes: (req: unknown) => Promise<{ routes: any[] }> };
      }
    )?.Route;

    if (!RouteCls || typeof RouteCls.computeRoutes !== 'function') {
      applyOsrmFallback();
      return () => {
        cancelled = true;
        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];
      };
    }

    const renderPrimaryRoute = (primary: any, routeMatchesVehicle: boolean) => {
      if (cancelled) return;
      const speedPaths = Array.isArray(primary.speedPaths)
        ? (primary.speedPaths as Array<{ path?: any[]; speed?: string }>)
        : [];
      const speedLevels = speedPaths
        .map((sp) => sp.speed)
        .filter((s): s is string => Boolean(s));

      const createdLines: MapPolylineLike[] = [];
      const PolylineCtor = (
        mapsLib as unknown as {
          Polyline?: new (opts: Record<string, unknown>) => MapPolylineLike;
        }
      )?.Polyline;

      if (!isSecondaryContext && PolylineCtor && Array.isArray(primary.path) && primary.path.length > 1) {
        createdLines.push(
          new PolylineCtor({
            path: primary.path,
            geodesic: true,
            strokeColor: '#1E3A8A',
            strokeOpacity: 0.34,
            strokeWeight: 9,
            zIndex: 2,
            map,
          })
        );
      }

      if (typeof primary.createPolylines === 'function') {
        const lines = primary.createPolylines() as MapPolylineLike[];
        lines.forEach((p, idx) => {
          if (isSecondaryContext) {
            p.setOptions({
              strokeColor: '#E21B70',
              strokeOpacity: 0.42,
              strokeWeight: 4,
              zIndex: 1,
            });
          } else if (speedPaths.length > 0 && speedPaths[idx]?.speed) {
            p.setOptions({
              strokeColor: getSpeedColorHex(speedPaths[idx].speed),
              strokeOpacity: 0.96,
              strokeWeight: 6,
              zIndex: speedPaths[idx].speed === 'TRAFFIC_JAM' ? 6 : 4,
            });
          } else {
            p.setOptions({
              strokeColor: '#1D4ED8',
              strokeOpacity: 0.94,
              strokeWeight: 6,
              zIndex: 4,
            });
          }
          p.setMap(map);
          createdLines.push(p);
        });
      }
      polylinesRef.current = createdLines;

      if (!isSecondaryContext) {
        const pathArr = Array.isArray(primary.path) ? primary.path : [];
        const extractedPath = pathArr
          .map((pt: unknown) => extractLatLngPoint(pt))
          .filter((pt: LatLngPoint | null): pt is LatLngPoint => Boolean(pt));
        if (extractedPath.length > 1) {
          onRoutePathRef.current?.(extractedPath);
        }
        const midPt = pathArr.length > 0 ? extractLatLngPoint(pathArr[Math.floor(pathArr.length / 2)]) : null;
        onRouteMidpointRef.current?.(
          midPt || {
            lat: (originLat + destLat) / 2,
            lng: (originLng + destLng) / 2,
          }
        );
      }

      if (primary.viewport && !skipFitBounds) {
        (map as unknown as { fitBounds: (b: unknown, padding?: unknown) => void }).fitBounds(
          primary.viewport,
          FIT_BOUNDS_PADDING
        );
      }

      if (!isSecondaryContext) {
        const steps: RouteDirectionStep[] = (primary.legs || [])
          .flatMap((leg: any) =>
            (leg.steps || []).map((st: any) => ({
              instruction: String(st.instructions || st.maneuver || '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim(),
              distanceMeters: Number(st.distanceMeters || 0),
              durationSeconds: Math.round(Number(st.staticDurationMillis || 0) / 1000),
              maneuver: st.maneuver ? String(st.maneuver) : undefined,
            }))
          )
          .filter((s: RouteDirectionStep) => s.instruction.length > 0);

        const durationSec = Math.round(
          Number(primary.durationMillis || primary.staticDurationMillis || 0) / 1000
        );
        const staticDurationSec = Math.round(
          Number(primary.staticDurationMillis || primary.durationMillis || 0) / 1000
        );

        const summary = summarizeTrafficCongestion({
          distanceMeters: Number(primary.distanceMeters || 0),
          durationSeconds: durationSec,
          staticDurationSeconds: staticDurationSec,
          speedLevels,
          steps,
          source: 'google_routes',
          vehicleMode,
          routeMatchesVehicle,
        });
        onRouteSummaryRef.current?.(summary);
      }
    };

    const requestTrafficDrivingRoute = () => {
      const fullRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING',
        routingPreference: 'TRAFFIC_AWARE',
        extraComputations: ['TRAFFIC_ON_POLYLINE'],
        fields: [
          'path',
          'viewport',
          'distanceMeters',
          'durationMillis',
          'staticDurationMillis',
          'speedPaths',
          'legs',
        ],
      };

      const drivingMatch =
        vehicleMeta.googleTravelMode === 'DRIVING';

      const handleRouteErrorAndCheckQuota = (err: unknown): boolean => {
        const msg =
          err instanceof Error
            ? `${err.message} ${err.stack || ''}`
            : String((err as { message?: string; status?: string })?.message || err || '');
        const kind = classifyGoogleMapsErrorMessage(msg);
        if (kind) {
          window.dispatchEvent(
            new CustomEvent(kind === 'quota' ? 'gmp-quota-exceeded' : 'gm_authFailure')
          );
          if (!cancelled) applyOsrmFallback();
          return true;
        }
        return false;
      };

      return RouteCls.computeRoutes(fullRequest)
        .then(({ routes }) => {
          if (cancelled) return;
          if (routes && routes.length > 0) {
            renderPrimaryRoute(routes[0], drivingMatch);
          } else {
            applyOsrmFallback();
          }
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (handleRouteErrorAndCheckQuota(err)) return;
          RouteCls.computeRoutes({
            origin: { lat: originLat, lng: originLng },
            destination: { lat: destLat, lng: destLng },
            travelMode: 'DRIVING',
            routingPreference: 'TRAFFIC_AWARE',
            fields: ['path', 'viewport', 'distanceMeters', 'durationMillis', 'staticDurationMillis', 'legs'],
          })
            .then(({ routes }) => {
              if (cancelled) return;
              if (routes && routes.length > 0) {
                renderPrimaryRoute(routes[0], drivingMatch);
              } else {
                applyOsrmFallback();
              }
            })
            .catch((err2: unknown) => {
              if (cancelled) return;
              if (handleRouteErrorAndCheckQuota(err2)) return;
              applyOsrmFallback();
            });
        });
    };

    if (vehicleMeta.googleTravelMode === 'BICYCLING' || vehicleMeta.googleTravelMode === 'WALKING') {
      RouteCls.computeRoutes({
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: vehicleMeta.googleTravelMode,
        fields: ['path', 'viewport', 'distanceMeters', 'durationMillis', 'staticDurationMillis', 'legs'],
      })
        .then(({ routes }) => {
          if (cancelled) return;
          if (routes && routes.length > 0) {
            renderPrimaryRoute(routes[0], true);
          } else {
            void requestTrafficDrivingRoute();
          }
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          const msg =
            err instanceof Error
              ? `${err.message} ${err.stack || ''}`
              : String((err as { message?: string })?.message || err || '');
          const kind = classifyGoogleMapsErrorMessage(msg);
          if (kind) {
            window.dispatchEvent(
              new CustomEvent(kind === 'quota' ? 'gmp-quota-exceeded' : 'gm_authFailure')
            );
            applyOsrmFallback();
            return;
          }
          void requestTrafficDrivingRoute();
        });
    } else {
      void requestTrafficDrivingRoute();
    }

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [
    map,
    routesLib,
    mapsLib,
    originLat,
    originLng,
    destLat,
    destLng,
    vehicleMode,
    vehicleMeta.googleTravelMode,
    skipFitBounds,
    isSecondaryContext,
  ]);

  return null;
}

function AnimatedGoogleRiderMarker({
  riderPoint,
  targetPoint,
  routePath,
  vehicleMode,
  status,
  cruiseEnabled,
  followRider,
  lang,
  onProgressChange,
}: {
  riderPoint: { lat: number; lng: number; label: string };
  targetPoint: LatLngPoint;
  routePath: LatLngPoint[];
  vehicleMode: DeliveryVehicleMode;
  status?: string;
  cruiseEnabled: boolean;
  followRider: boolean;
  lang: Lang;
  onProgressChange?: (info: {
    progress01: number;
    isMoving: boolean;
    speedKmh: number;
    bearingDeg: number;
  }) => void;
}) {
  const map = useMap();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const rootElRef = useRef<HTMLDivElement | null>(null);
  const orientElRef = useRef<HTMLDivElement | null>(null);
  const headingElRef = useRef<HTMLDivElement | null>(null);
  const coneElRef = useRef<HTMLDivElement | null>(null);
  const bobElRef = useRef<HTMLDivElement | null>(null);
  const statusElRef = useRef<HTMLSpanElement | null>(null);
  const dotElRef = useRef<HTMLSpanElement | null>(null);

  const currentPosRef = useRef<LatLngPoint>({ lat: riderPoint.lat, lng: riderPoint.lng });
  const smoothBearingRef = useRef<number | null>(null);
  const tweenFromRef = useRef<LatLngPoint | null>(null);
  const tweenStartMsRef = useRef<number>(0);
  const prevAnchorRef = useRef<LatLngPoint>({ lat: riderPoint.lat, lng: riderPoint.lng });
  const cruiseStartMsRef = useRef<number>(performance.now());
  const lastPanMsRef = useRef<number>(0);
  const lastProgressEmitMsRef = useRef<number>(0);
  const onProgressRef = useRef(onProgressChange);
  onProgressRef.current = onProgressChange;

  const routeIndexRef = useRef<RouteDistanceIndex | null>(null);
  useEffect(() => {
    routeIndexRef.current =
      routePath.length >= 2 ? buildRouteCumulativeDistances(routePath) : null;
  }, [routePath]);

  useEffect(() => {
    const movedMeters = haversineMeters(prevAnchorRef.current, riderPoint);
    if (movedMeters > 1.5) {
      tweenFromRef.current = { ...currentPosRef.current };
      tweenStartMsRef.current = performance.now();
      cruiseStartMsRef.current = performance.now();
      prevAnchorRef.current = { lat: riderPoint.lat, lng: riderPoint.lng };
    }
  }, [riderPoint.lat, riderPoint.lng]);

  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      const snap = computeAnimatedVehicleSnapshot({
        anchorPoint: { lat: riderPoint.lat, lng: riderPoint.lng },
        targetPoint,
        routeIndex: routeIndexRef.current,
        status,
        vehicleMode,
        cruiseEnabled,
        cruiseElapsedMs: now - cruiseStartMsRef.current,
        gpsTweenFrom: tweenFromRef.current,
        gpsTweenElapsedMs: tweenFromRef.current ? now - tweenStartMsRef.current : 0,
      });

      currentPosRef.current = { lat: snap.lat, lng: snap.lng };
      const nextBearing =
        smoothBearingRef.current === null
          ? snap.bearingDeg
          : smoothBearingDegrees(smoothBearingRef.current, snap.bearingDeg, 0.24);
      smoothBearingRef.current = nextBearing;
      const dirMeta = getCompassDirectionMeta(nextBearing);

      if (marker) {
        marker.position = { lat: snap.lat, lng: snap.lng };
      }
      if (rootElRef.current) {
        rootElRef.current.dataset.lat = snap.lat.toFixed(5);
        rootElRef.current.dataset.lng = snap.lng.toFixed(5);
        rootElRef.current.dataset.moving = snap.isMoving ? 'true' : 'false';
        rootElRef.current.dataset.bearing = String(dirMeta.bearingDeg);
        rootElRef.current.dataset.direction = dirMeta.code;
      }
      if (headingElRef.current) {
        headingElRef.current.style.transform = `rotate(${nextBearing.toFixed(1)}deg)`;
      }
      if (coneElRef.current) {
        coneElRef.current.style.opacity = snap.isMoving ? '0.95' : '0.45';
      }
      if (orientElRef.current) {
        orientElRef.current.style.transform = `scaleX(${snap.facingRight ? 1 : -1}) rotate(${snap.tiltDeg}deg)`;
      }
      if (bobElRef.current) {
        bobElRef.current.classList.toggle('rider-vehicle-bob', snap.isMoving);
      }
      if (dotElRef.current) {
        dotElRef.current.style.backgroundColor = snap.isMoving ? '#34D399' : '#FBBF24';
      }
      if (statusElRef.current) {
        statusElRef.current.textContent = snap.isMoving
          ? lang === 'bn'
            ? `· চলছে ${dirMeta.arrow}`
            : `· Moving ${dirMeta.arrow}`
          : lang === 'bn'
          ? `· প্রস্তুত ${dirMeta.arrow}`
          : `· Ready ${dirMeta.arrow}`;
        statusElRef.current.style.color = snap.isMoving ? '#6EE7B7' : '#FDE68A';
      }

      if (followRider && map && now - lastPanMsRef.current > 650) {
        lastPanMsRef.current = now;
        map.panTo({ lat: snap.lat, lng: snap.lng });
      }

      if (now - lastProgressEmitMsRef.current > 450) {
        lastProgressEmitMsRef.current = now;
        onProgressRef.current?.({
          progress01: snap.progress01,
          isMoving: snap.isMoving,
          speedKmh: snap.speedKmh,
          bearingDeg: nextBearing,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    marker,
    map,
    riderPoint.lat,
    riderPoint.lng,
    targetPoint.lat,
    targetPoint.lng,
    status,
    vehicleMode,
    cruiseEnabled,
    followRider,
    lang,
  ]);

  const shortLabel = riderPoint.label
    .replace(/\s*\((Live|Standby|স্ট্যান্ডবাই)\)$/i, '')
    .trim();

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: riderPoint.lat, lng: riderPoint.lng }}
      title={riderPoint.label}
      zIndex={120}
    >
      <div
        ref={rootElRef}
        data-testid="map-rider-vehicle-marker"
        className="flex flex-col items-center pointer-events-auto select-none"
      >
        <div className="relative flex items-center justify-center w-[58px] h-[58px]">
          <span className="rider-halo-pulse absolute inset-[7px] rounded-full bg-emerald-500/35" />
          <div
            ref={headingElRef}
            data-testid="map-rider-heading-arrow"
            className="pointer-events-none absolute inset-0"
          >
            <div
              ref={coneElRef}
              style={{
                position: 'absolute',
                top: 1,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 22,
                height: 20,
                background:
                  'linear-gradient(to top, rgba(16,185,129,0), rgba(226,27,112,0.38))',
                clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)',
              }}
            />
            <svg
              width="16"
              height="14"
              viewBox="0 0 16 14"
              style={{
                position: 'absolute',
                top: -2,
                left: '50%',
                transform: 'translateX(-50%)',
                filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.45))',
              }}
              aria-hidden="true"
            >
              <path
                d="M8 0.8L14.6 12.2L8 9.2L1.4 12.2Z"
                fill="#E21B70"
                stroke="#ffffff"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div
            ref={bobElRef}
            className="relative w-9 h-9 rounded-full bg-emerald-600 border-2 border-white shadow-lg flex items-center justify-center"
          >
            <div
              ref={orientElRef}
              className="flex items-center justify-center transition-transform duration-150 ease-out"
            >
              <DeliveryVehicleSideSvg mode={vehicleMode} className="w-6 h-5" />
            </div>
          </div>
        </div>
        <div className="-mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#111827] text-white border border-white text-[10px] font-extrabold whitespace-nowrap shadow-md">
          <span
            ref={dotElRef}
            className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block"
          />
          <span>{shortLabel}</span>
          <span ref={statusElRef} className="text-[9px] text-emerald-300">
            · {lang === 'bn' ? 'চলছে ↗' : 'Moving ↗'}
          </span>
        </div>
      </div>
    </AdvancedMarker>
  );
}

function TrackingBoundsAndRiderVector({
  center,
  secondaryPoint,
  riderPoint,
  riderTarget,
  hideFallbackLine = false,
}: {
  center: { lat: number; lng: number };
  secondaryPoint?: { lat: number; lng: number };
  riderPoint?: { lat: number; lng: number };
  riderTarget?: { lat: number; lng: number };
  hideFallbackLine?: boolean;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');
  const riderLineRef = useRef<MapPolylineLike | null>(null);
  const fittedKeyRef = useRef<string>('');

  const cLat = center.lat;
  const cLng = center.lng;
  const sLat = secondaryPoint?.lat;
  const sLng = secondaryPoint?.lng;
  const rLat = riderPoint?.lat;
  const rLng = riderPoint?.lng;
  const tLat = riderTarget?.lat ?? cLat;
  const tLng = riderTarget?.lng ?? cLng;

  useEffect(() => {
    if (!map || !mapsLib || typeof rLat !== 'number' || typeof rLng !== 'number' || hideFallbackLine) {
      if (riderLineRef.current) {
        riderLineRef.current.setMap(null);
        riderLineRef.current = null;
      }
      return;
    }

    const PolylineCtor = (
      mapsLib as unknown as {
        Polyline?: new (opts: Record<string, unknown>) => MapPolylineLike;
      }
    ).Polyline;
    if (!PolylineCtor) return;

    const path = [
      { lat: rLat, lng: rLng },
      { lat: tLat, lng: tLng },
    ];

    if (!riderLineRef.current) {
      riderLineRef.current = new PolylineCtor({
        path,
        geodesic: true,
        strokeColor: '#1D4ED8',
        strokeOpacity: 0.55,
        strokeWeight: 3,
        map,
      });
    } else {
      riderLineRef.current.setOptions({ path, map });
    }

    return () => {
      if (riderLineRef.current) {
        riderLineRef.current.setMap(null);
        riderLineRef.current = null;
      }
    };
  }, [map, mapsLib, rLat, rLng, tLat, tLng, hideFallbackLine]);

  useEffect(() => {
    if (!map || !coreLib || typeof rLat !== 'number' || typeof rLng !== 'number') return;

    const LatLngBoundsCtor = (
      coreLib as unknown as {
        LatLngBounds?: new () => {
          extend: (pt: { lat: number; lng: number }) => void;
        };
      }
    ).LatLngBounds;
    if (!LatLngBoundsCtor) return;

    const endpointKey = `${cLat.toFixed(4)},${cLng.toFixed(4)}|${sLat?.toFixed(4) ?? ''},${sLng?.toFixed(4) ?? ''}|hasRider`;
    const currentBounds = map.getBounds();
    const riderOutsideView =
      currentBounds && typeof currentBounds.contains === 'function'
        ? !currentBounds.contains({ lat: rLat, lng: rLng })
        : false;

    if (
      fittedKeyRef.current !== endpointKey ||
      (riderOutsideView && !(typeof sLat !== 'number' && typeof tLat !== 'number' && cLat === rLat && cLng === rLng))
    ) {
      if (typeof sLat !== 'number' && typeof tLat !== 'number' && Math.abs(cLat - rLat) < 0.0001 && Math.abs(cLng - rLng) < 0.0001) {
        fittedKeyRef.current = endpointKey;
        return;
      }
      const bounds = new LatLngBoundsCtor();
      bounds.extend({ lat: cLat, lng: cLng });
      bounds.extend({ lat: rLat, lng: rLng });
      if (typeof sLat === 'number' && typeof sLng === 'number') {
        bounds.extend({ lat: sLat, lng: sLng });
      }
      (map as unknown as { fitBounds: (b: unknown, padding?: unknown) => void }).fitBounds(
        bounds,
        FIT_BOUNDS_PADDING
      );
      fittedKeyRef.current = endpointKey;
    }
  }, [map, coreLib, cLat, cLng, sLat, sLng, rLat, rLng]);

  return null;
}

function MapCenterSync({
  center,
  skipPanRef,
  disabled = false,
}: {
  center: { lat: number; lng: number };
  skipPanRef: React.MutableRefObject<{ lat: number; lng: number } | null>;
  disabled?: boolean;
}) {
  const map = useMap();
  const prevRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!map || disabled) return;
    if (
      skipPanRef.current &&
      Math.abs(skipPanRef.current.lat - center.lat) < 1e-6 &&
      Math.abs(skipPanRef.current.lng - center.lng) < 1e-6
    ) {
      skipPanRef.current = null;
      prevRef.current = { lat: center.lat, lng: center.lng };
      return;
    }
    if (
      prevRef.current &&
      prevRef.current.lat === center.lat &&
      prevRef.current.lng === center.lng
    ) {
      return;
    }
    prevRef.current = { lat: center.lat, lng: center.lng };
    map.panTo(center);
  }, [map, center.lat, center.lng, skipPanRef, disabled]);

  return null;
}

function GoogleNearbyBoundsSync({
  enabled,
  center,
  nearbyRestaurants,
  skipPanRef,
}: {
  enabled: boolean;
  center: { lat: number; lng: number };
  nearbyRestaurants?: NearbyRestaurantMapPin[];
  skipPanRef: React.MutableRefObject<{ lat: number; lng: number } | null>;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const fittedRef = useRef<string>('');
  const nearbySignature = (nearbyRestaurants || [])
    .map((r) => `${r.id}:${r.lat.toFixed(3)},${r.lng.toFixed(3)}`)
    .join('|');

  useEffect(() => {
    if (!enabled || !map || !coreLib) return;
    if (
      skipPanRef.current &&
      Math.abs(skipPanRef.current.lat - center.lat) < 1e-6 &&
      Math.abs(skipPanRef.current.lng - center.lng) < 1e-6
    ) {
      return;
    }

    const key = `nearby:${center.lat.toFixed(4)},${center.lng.toFixed(4)}:${nearbySignature}`;
    if (fittedRef.current === key) return;

    const LatLngBoundsCtor = (
      coreLib as unknown as {
        LatLngBounds?: new () => { extend: (pt: { lat: number; lng: number }) => void };
      }
    ).LatLngBounds;

    const pts = (nearbyRestaurants || [])
      .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng))
      .slice(0, 12);

    if (LatLngBoundsCtor && pts.length > 0) {
      const bounds = new LatLngBoundsCtor();
      bounds.extend({ lat: center.lat, lng: center.lng });
      pts.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
      (map as unknown as { fitBounds: (b: unknown, padding?: unknown) => void }).fitBounds(
        bounds,
        { top: 48, right: 40, bottom: 48, left: 40 }
      );
    } else {
      map.panTo(center);
      const z = map.getZoom?.() ?? 13;
      if (z < 13) map.setZoom?.(14);
    }
    fittedRef.current = key;
  }, [enabled, map, coreLib, center.lat, center.lng, nearbySignature, nearbyRestaurants, skipPanRef]);

  return null;
}

function GoogleRiderZonesOverlay({
  riderZones,
  showRiderZones,
  selectedZoneCode,
  editableZoneCode,
  onSelectZoneOverlay,
  onMoveEditableZone,
  fitMode,
  riderPoint,
}: {
  riderZones?: RiderZoneMapOverlay[];
  showRiderZones?: boolean;
  selectedZoneCode?: string | null;
  editableZoneCode?: string | null;
  onSelectZoneOverlay?: (zone: RiderZoneMapOverlay) => void;
  onMoveEditableZone?: (payload: { zoneCode: string; lat: number; lng: number }) => void;
  fitMode?: 'default' | 'dhaka_zones' | 'nearby';
  riderPoint?: { lat: number; lng: number; label: string };
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const circlesRef = useRef<Array<{ setMap: (m: unknown) => void }>>([]);
  const onSelectRef = useRef(onSelectZoneOverlay);
  const onMoveRef = useRef(onMoveEditableZone);
  const fittedRef = useRef<string>('');
  onSelectRef.current = onSelectZoneOverlay;
  onMoveRef.current = onMoveEditableZone;

  useEffect(() => {
    circlesRef.current.forEach((c) => c.setMap(null));
    circlesRef.current = [];
    if (!map || !mapsLib || !showRiderZones || !riderZones || riderZones.length === 0) {
      return;
    }

    const CircleCtor = (
      mapsLib as unknown as {
        Circle?: new (opts: Record<string, unknown>) => {
          setMap: (m: unknown) => void;
          addListener?: (
            ev: string,
            cb: (e: { latLng?: { lat: () => number; lng: () => number } }) => void
          ) => void;
        };
      }
    ).Circle;
    if (!CircleCtor) return;

    const created = riderZones.map((z) => {
      const isFocused = editableZoneCode === z.zoneCode || selectedZoneCode === z.zoneCode;
      const isDisabled = z.isEnabled === false;
      const strokeColor = isFocused
        ? '#E21B70'
        : isDisabled
        ? '#6B7280'
        : z.hasActiveCoverage
        ? '#059669'
        : '#D97706';
      const fillColor = isFocused
        ? '#E21B70'
        : isDisabled
        ? '#9CA3AF'
        : z.hasActiveCoverage
        ? '#10B981'
        : '#F59E0B';
      const circle = new CircleCtor({
        map,
        center: { lat: z.lat, lng: z.lng },
        radius: Math.max(400, z.radiusMeters || 2400),
        strokeColor,
        strokeOpacity: isFocused ? 0.95 : 0.72,
        strokeWeight: isFocused ? 2.5 : 1.5,
        fillColor,
        fillOpacity: isFocused ? 0.2 : isDisabled ? 0.08 : 0.13,
        clickable: true,
        zIndex: isFocused ? 20 : 10,
      });
      circle.addListener?.('click', (ev) => {
        if (editableZoneCode && onMoveRef.current && ev?.latLng) {
          onMoveRef.current({
            zoneCode: editableZoneCode,
            lat: ev.latLng.lat(),
            lng: ev.latLng.lng(),
          });
          return;
        }
        onSelectRef.current?.(z);
      });
      return circle;
    });

    circlesRef.current = created;

    const LatLngBoundsCtor =
      (
        coreLib as unknown as {
          LatLngBounds?: new () => { extend: (pt: { lat: number; lng: number }) => void };
        }
      )?.LatLngBounds ||
      (
        typeof window !== 'undefined'
          ? (
              window as unknown as {
                google?: {
                  maps?: {
                    LatLngBounds?: new () => { extend: (pt: { lat: number; lng: number }) => void };
                  };
                };
              }
            ).google?.maps?.LatLngBounds
          : undefined
      );

    if (fitMode === 'dhaka_zones' && LatLngBoundsCtor) {
      const zoneCodesKey = editableZoneCode
        ? `${editableZoneCode}|${riderZones.map((z) => `${z.zoneCode}:${z.radiusMeters}`).join('|')}`
        : `${riderZones.map((z) => `${z.zoneCode}:${z.lat.toFixed(3)},${z.lng.toFixed(3)}:${z.radiusMeters}`).join('|')}|${riderPoint ? `${riderPoint.lat.toFixed(2)},${riderPoint.lng.toFixed(2)}` : ''}`;
      if (fittedRef.current !== zoneCodesKey) {
        const bounds = new LatLngBoundsCtor();
        riderZones.forEach((z) => {
          const radiusM = Math.max(500, z.radiusMeters || 1800);
          const dLat = radiusM / 111320;
          const dLng = dLat / Math.max(0.2, Math.cos((z.lat * Math.PI) / 180));
          bounds.extend({ lat: z.lat + dLat, lng: z.lng + dLng });
          bounds.extend({ lat: z.lat - dLat, lng: z.lng - dLng });
        });
        if (!editableZoneCode && riderPoint && riderZones.length === 1) {
          const distDeg = Math.hypot(riderPoint.lat - riderZones[0].lat, riderPoint.lng - riderZones[0].lng);
          if (distDeg < 0.25) {
            bounds.extend({ lat: riderPoint.lat, lng: riderPoint.lng });
          }
        }
        const padding =
          riderZones.length === 1
            ? { top: 44, right: 32, bottom: 44, left: 32 }
            : FIT_BOUNDS_PADDING;
        (map as unknown as { fitBounds: (b: unknown, padding?: unknown) => void }).fitBounds(
          bounds,
          padding
        );
        fittedRef.current = zoneCodesKey;
      }
    }

    return () => {
      created.forEach((c) => c.setMap(null));
      circlesRef.current = [];
    };
  }, [map, mapsLib, coreLib, riderZones, showRiderZones, selectedZoneCode, editableZoneCode, fitMode, riderPoint?.lat, riderPoint?.lng]);

  return null;
}

function GoogleMapPinButton({
  children,
  onSelect,
  className,
  testId,
  slug,
  ariaLabel,
}: {
  children: React.ReactNode;
  onSelect: () => void;
  className: string;
  testId: string;
  slug: string;
  ariaLabel: string;
}) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const el = btnRef.current;
    if (!el) return;
    let pendingDown: { x: number; y: number } | null = null;

    const handleWindowPointerUp = (ev: PointerEvent) => {
      if (!pendingDown) return;
      const dist = Math.hypot(ev.clientX - pendingDown.x, ev.clientY - pendingDown.y);
      pendingDown = null;
      window.removeEventListener('pointerup', handleWindowPointerUp, true);
      window.removeEventListener('pointercancel', handleWindowCancel, true);
      if (dist <= 6) {
        onSelectRef.current();
      }
    };

    const handleWindowCancel = () => {
      pendingDown = null;
      window.removeEventListener('pointerup', handleWindowPointerUp, true);
      window.removeEventListener('pointercancel', handleWindowCancel, true);
    };

    const handlePointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      ev.stopPropagation();
      pendingDown = { x: ev.clientX, y: ev.clientY };
      window.addEventListener('pointerup', handleWindowPointerUp, true);
      window.addEventListener('pointercancel', handleWindowCancel, true);
    };

    const stopBubble = (e: Event) => e.stopPropagation();
    el.addEventListener('pointerdown', handlePointerDown);
    el.addEventListener('mousedown', stopBubble);
    el.addEventListener('touchstart', stopBubble, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', handlePointerDown);
      el.removeEventListener('mousedown', stopBubble);
      el.removeEventListener('touchstart', stopBubble);
      window.removeEventListener('pointerup', handleWindowPointerUp, true);
      window.removeEventListener('pointercancel', handleWindowCancel, true);
    };
  }, []);

  return (
    <button
      ref={btnRef}
      type="button"
      data-testid={testId}
      data-restaurant-slug={slug}
      aria-label={ariaLabel}
      onClick={(ev) => {
        ev.stopPropagation();
        onSelect();
      }}
      className={className}
    >
      {children}
    </button>
  );
}

function CustomerTravelTrailOverlay({
  trail,
  headingDeg,
  lang,
}: {
  trail?: Array<{ lat: number; lng: number }>;
  headingDeg?: number | null;
  lang: Lang;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const linesRef = useRef<MapPolylineLike[]>([]);

  useEffect(() => {
    linesRef.current.forEach((p) => p.setMap(null));
    linesRef.current = [];
    if (!map || !trail || trail.length < 2) return;

    const PolylineCtor = (
      mapsLib as unknown as {
        Polyline?: new (opts: Record<string, unknown>) => MapPolylineLike;
      }
    )?.Polyline;
    if (!PolylineCtor) return;

    const outer = new PolylineCtor({
      path: trail,
      geodesic: true,
      strokeColor: '#FFFFFF',
      strokeOpacity: 0.9,
      strokeWeight: 7,
      zIndex: 7,
      map,
    });
    const inner = new PolylineCtor({
      path: trail,
      geodesic: true,
      strokeColor: '#0D9488',
      strokeOpacity: 0.96,
      strokeWeight: 4,
      zIndex: 8,
      map,
    });
    linesRef.current = [outer, inner];

    return () => {
      linesRef.current.forEach((p) => p.setMap(null));
      linesRef.current = [];
    };
  }, [map, mapsLib, trail]);

  if (!trail || trail.length < 2) return null;
  const startPt = trail[0];
  const tipPt = trail[trail.length - 1];

  return (
    <>
      <AdvancedMarker position={startPt} title={lang === 'bn' ? 'যাত্রা শুরুর স্থান' : 'Travel Start'}>
        <div
          data-testid="customer-travel-start-pin"
          className="w-3.5 h-3.5 rounded-full bg-teal-600 border-2 border-white shadow-md"
        />
      </AdvancedMarker>
      {typeof headingDeg === 'number' && Number.isFinite(headingDeg) && (
        <AdvancedMarker position={tipPt} zIndex={96}>
          <div
            data-testid="customer-travel-heading-arrow"
            className="pointer-events-none w-7 h-7 rounded-full bg-teal-600/20 flex items-center justify-center"
            style={{ transform: `rotate(${Math.round(headingDeg)}deg)` }}
          >
            <svg viewBox="0 0 16 16" className="w-4 h-4 text-teal-700 drop-shadow" aria-hidden="true">
              <path d="M8 1L13.5 13L8 10L2.5 13Z" fill="currentColor" stroke="#FFFFFF" strokeWidth="1" />
            </svg>
          </div>
        </AdvancedMarker>
      )}
    </>
  );
}

function GoogleMapInner({
  lang,
  center,
  markerLabel,
  pinType,
  userName,
  restaurantName,
  secondaryPoint,
  secondaryPinRole = 'vendor',
  riderPoint,
  riderTarget,
  vehicleMode = 'motorbike',
  animateRiderVehicle = false,
  cruiseRiderAlongRoute = false,
  onVehicleProgressChange,
  liveDistanceKm,
  liveEtaMinutes,
  trackingStatus,
  customerTrail,
  customerHeadingDeg,
  telemetryBadgeClassName,
  followControlsClassName,
  extraRiders,
  onSelectRiderPin,
  riderZones,
  showRiderZones,
  selectedZoneCode,
  onSelectZoneOverlay,
  editableZoneCode,
  onMoveEditableZone,
  nearbyRestaurants,
  selectedRestaurantId,
  onSelectRestaurantPin,
  showPinLabels = false,
  fitMode = 'default',
  hideUserMarker,
  hidePositioningControls,
  interactive,
  onQuickGps,
  locatingGps,
  showTraffic,
  routeSummary,
  onRouteSummary,
  heightClass,
  onViewportCenterChange,
  onSelectLocation,
}: Omit<DhakaMapPickerProps, 'mapsApiKey' | 'showDirectionsSummary'> & {
  secondaryPinRole?: 'vendor' | 'origin';
  vehicleMode?: DeliveryVehicleMode;
  routeSummary?: LiveRouteTrafficSummary | null;
}) {
  const status = useApiLoadingStatus();
  const skipPanRef = useRef<{ lat: number; lng: number } | null>(null);
  const reverseSeqRef = useRef(0);
  const lastPinClickRef = useRef<{ id: number; at: number } | null>(null);
  const [resolving, setResolving] = useState(false);
  const [routeMidpoint, setRouteMidpoint] = useState<{ lat: number; lng: number } | null>(null);
  const [googleRoutePath, setGoogleRoutePath] = useState<LatLngPoint[]>([]);
  const [followRider, setFollowRider] = useState(false);
  const [fitResetTick, setFitResetTick] = useState(0);
  const triggerRestaurantPinSelect = (id: number) => {
    const now = Date.now();
    if (lastPinClickRef.current && lastPinClickRef.current.id === id && now - lastPinClickRef.current.at < 250) {
      return;
    }
    lastPinClickRef.current = { id, at: now };
    onSelectRestaurantPin?.(id);
  };
  const pinAppearance = resolveMapPinAppearance({
    pinType,
    userName,
    restaurantName,
    markerLabel,
    secondaryLabel: secondaryPoint?.label,
  });
  const baseTelemetry = computeMapRouteTelemetry({
    center,
    secondaryPoint,
    riderPoint,
    riderTarget,
    status: trackingStatus,
    liveDistanceKm,
    liveEtaMinutes,
    vehicleMode,
  });
  const displayDistanceKm =
    routeSummary && routeSummary.distanceKm > 0
      ? routeSummary.distanceKm
      : baseTelemetry?.distanceKm;
  const displayEtaMinutes =
    routeSummary && routeSummary.etaMinutes > 0
      ? routeSummary.etaMinutes
      : baseTelemetry?.etaMinutes;

  const activeRouteOrigin = riderPoint
    ? { lat: riderPoint.lat, lng: riderPoint.lng }
    : secondaryPoint
    ? { lat: secondaryPoint.lat, lng: secondaryPoint.lng }
    : null;
  const activeRouteDest = riderPoint ? riderTarget || center : center;
  const hideOverlappingSecondaryPin = shouldHideOverlappingSecondaryPin({
    animateRiderVehicle,
    riderPoint,
    secondaryPoint,
    status: trackingStatus,
  });

  const emitLocation = (lat: number, lng: number, shouldSkipPan = true) => {
    if (!onSelectLocation || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (shouldSkipPan) {
      skipPanRef.current = { lat, lng };
    }
    const nearest = resolveNearestAreaFromList(lat, lng, BANGLADESH_AREAS);
    const immediateName =
      nearest.area && nearest.distanceKm <= 6
        ? nearest.area.name
        : `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    const immediateDisplayName =
      nearest.area && nearest.distanceKm <= 6
        ? `${nearest.area.name}, Bangladesh`
        : `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)}), Bangladesh`;

    onSelectLocation({
      lat,
      lng,
      areaName: immediateName,
      displayName: immediateDisplayName,
    });

    const seq = ++reverseSeqRef.current;
    setResolving(true);

    const resolveViaBackend = () =>
      apiFetch<{ displayName: string; areaName: string }>(
        `/api/free/reverse-geocode?lat=${lat}&lng=${lng}&lang=${lang}`
      )
        .then((res) => {
          if (seq !== reverseSeqRef.current) return;
          const cleanArea = matchCanonicalAreaFromHints(
            [res.areaName, res.displayName],
            lat,
            lng,
            BANGLADESH_AREAS
          );
          skipPanRef.current = { lat, lng };
          onSelectLocation({
            lat,
            lng,
            areaName: cleanArea || immediateName,
            displayName: res.displayName || immediateDisplayName,
          });
        })
        .catch(() => {
          // Keep immediate canonical nearest area/label if reverse geocode is unavailable
        })
        .finally(() => {
          if (seq === reverseSeqRef.current) {
            setResolving(false);
          }
        });

    void resolveViaBackend();
  };

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gm_authFailure'));
    }
  }, [status]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <FallbackDhakaMap
        lang={lang}
        center={center}
        markerLabel={markerLabel}
        pinType={pinType}
        userName={userName}
        restaurantName={restaurantName}
        secondaryPoint={secondaryPoint}
        secondaryPinRole={secondaryPinRole}
        riderPoint={riderPoint}
        riderTarget={riderTarget}
        vehicleMode={vehicleMode}
        animateRiderVehicle={animateRiderVehicle}
        cruiseRiderAlongRoute={cruiseRiderAlongRoute}
        onVehicleProgressChange={onVehicleProgressChange}
        liveDistanceKm={liveDistanceKm}
        liveEtaMinutes={liveEtaMinutes}
        trackingStatus={trackingStatus}
        customerTrail={customerTrail}
        customerHeadingDeg={customerHeadingDeg}
        telemetryBadgeClassName={telemetryBadgeClassName}
        extraRiders={extraRiders}
        onSelectRiderPin={onSelectRiderPin}
        riderZones={riderZones}
        showRiderZones={showRiderZones}
        selectedZoneCode={selectedZoneCode}
        onSelectZoneOverlay={onSelectZoneOverlay}
        editableZoneCode={editableZoneCode}
        onMoveEditableZone={onMoveEditableZone}
        nearbyRestaurants={nearbyRestaurants}
        selectedRestaurantId={selectedRestaurantId}
        onSelectRestaurantPin={onSelectRestaurantPin}
        showPinLabels={showPinLabels}
        fitMode={fitMode}
        hideUserMarker={hideUserMarker}
        hidePositioningControls={hidePositioningControls}
        interactive={interactive}
        onQuickGps={onQuickGps}
        locatingGps={locatingGps}
        showTraffic={showTraffic}
        routeSummary={routeSummary}
        onRouteSummary={onRouteSummary}
        heightClass={heightClass}
        onSelectLocation={onSelectLocation}
      />
    );
  }

  const showBangladeshZoom = Boolean(
    fitMode === 'default' &&
      ((extraRiders && extraRiders.length > 0) || !isPointInsideDhakaMetro(center.lat, center.lng))
  );
  const isGoogleMapsReady =
    status === APILoadingStatus.LOADED &&
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { google?: { maps?: { marker?: { AdvancedMarkerElement?: unknown } } } }).google?.maps?.marker?.AdvancedMarkerElement);

  const trafficLayerOn = Boolean(showTraffic);

  return (
    <div
      className={`relative isolate w-full overflow-hidden rounded-xl border border-neutral-200 ${heightClass || 'h-[260px]'}`}
    >
      <GoogleMap
        defaultCenter={center}
        defaultZoom={fitMode === 'dhaka_zones' ? 12 : fitMode === 'nearby' ? 13 : showBangladeshZoom ? 7 : 14}
        mapId="DEMO_MAP_ID"
        gestureHandling="cooperative"
        clickableIcons={false}
        disableDefaultUI={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
        onCameraChanged={(ev) => {
          const c = ev.detail?.center;
          if (c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
            onViewportCenterChange?.({ lat: c.lat, lng: c.lng });
          }
        }}
        onClick={(ev) => {
          if (!ev.detail?.latLng) return;
          const rawLatLng = ev.detail.latLng as unknown as {
            lat: number | (() => number);
            lng: number | (() => number);
          };
          const lat = typeof rawLatLng.lat === 'function' ? rawLatLng.lat() : rawLatLng.lat;
          const lng = typeof rawLatLng.lng === 'function' ? rawLatLng.lng() : rawLatLng.lng;
          if (editableZoneCode && onMoveEditableZone) {
            skipPanRef.current = { lat, lng };
            onMoveEditableZone({ zoneCode: editableZoneCode, lat, lng });
            return;
          }
          if (!interactive) return;
          emitLocation(lat, lng);
        }}
      >
        <MapCenterSync
          center={center}
          skipPanRef={skipPanRef}
          disabled={fitMode === 'dhaka_zones' && Boolean(showRiderZones && riderZones && riderZones.length > 0)}
        />
        {isGoogleMapsReady && (
          <GoogleNearbyBoundsSync
            enabled={fitMode === 'nearby'}
            center={center}
            nearbyRestaurants={nearbyRestaurants}
            skipPanRef={skipPanRef}
          />
        )}
        {isGoogleMapsReady && <TrafficLayerOverlay enabled={trafficLayerOn} />}
        {isGoogleMapsReady && (
          <GoogleRiderZonesOverlay
            riderZones={riderZones}
            showRiderZones={showRiderZones}
            selectedZoneCode={selectedZoneCode}
            editableZoneCode={editableZoneCode}
            onSelectZoneOverlay={onSelectZoneOverlay}
            onMoveEditableZone={onMoveEditableZone}
            fitMode={fitMode}
            riderPoint={riderPoint}
          />
        )}
        {isGoogleMapsReady &&
          showRiderZones &&
          riderZones?.map((z) => {
            const isEditable = editableZoneCode === z.zoneCode;
            const isSelected = selectedZoneCode === z.zoneCode || isEditable;
            const zoneBadgeCode = formatOverlayZoneShortCode(z.zoneCode, lang);
            const zoneTitle = lang === 'bn' ? z.zoneNameBn : z.zoneName;
            return (
              <AdvancedMarker
                key={`gzone-${z.zoneCode}`}
                position={{ lat: z.lat, lng: z.lng }}
                title={`${zoneBadgeCode} — ${zoneTitle}`}
                draggable={Boolean(isEditable)}
                zIndex={isEditable ? 80 : 15}
                onClick={() => onSelectZoneOverlay?.(z)}
                onDragEnd={(ev) => {
                  if (isEditable && ev.latLng && onMoveEditableZone) {
                    skipPanRef.current = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };
                    onMoveEditableZone({
                      zoneCode: z.zoneCode,
                      lat: ev.latLng.lat(),
                      lng: ev.latLng.lng(),
                    });
                  }
                }}
              >
                <div
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shadow-md whitespace-nowrap cursor-pointer transition-transform ${
                    isSelected
                      ? 'bg-[#E21B70] text-white border-white scale-110'
                      : z.isEnabled === false
                      ? 'bg-neutral-500 text-white border-white opacity-80'
                      : z.hasActiveCoverage
                      ? 'bg-emerald-700 text-white border-white'
                      : 'bg-amber-600 text-white border-white'
                  }`}
                >
                  {zoneBadgeCode} · {zoneTitle}
                  {z.onlineCount > 0 ? ` (${z.onlineCount}🟢)` : ''}
                </div>
              </AdvancedMarker>
            );
          })}
        {isGoogleMapsReady &&
          nearbyRestaurants?.map((rest) => {
            const isSel = selectedRestaurantId === rest.id;
            const offerLabel =
              rest.offerBadge ||
              (rest.discountPct && rest.discountPct > 0
                ? lang === 'bn'
                  ? `${rest.discountPct}% ছাড়`
                  : `${rest.discountPct}% OFF`
                : '');
            const compactTag = formatCompactPinOfferTag(offerLabel, rest.discountPct, lang);
            const displayName = lang === 'bn' && rest.nameBn ? rest.nameBn : rest.name;
            const showExpanded = isSel || showPinLabels;
            const pinAriaLabel = `${displayName} (${rest.area})${offerLabel ? ` · ${offerLabel}` : ''}`;
            return (
              <AdvancedMarker
                key={`grest-${rest.id}`}
                position={{ lat: rest.lat, lng: rest.lng }}
                title={pinAriaLabel}
                zIndex={isSel ? 95 : compactTag ? 65 : 50}
                onClick={() => triggerRestaurantPinSelect(rest.id)}
              >
                {showExpanded ? (
                  <GoogleMapPinButton
                    testId={`map-restaurant-pin-${rest.id}`}
                    slug={rest.slug}
                    ariaLabel={pinAriaLabel}
                    onSelect={() => triggerRestaurantPinSelect(rest.id)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shadow-md border-2 cursor-pointer transition-transform ${
                      isSel
                        ? 'bg-[#E21B70] text-white border-white scale-105'
                        : rest.isOpen
                        ? 'bg-white text-[#2E3138] border-[#E21B70]'
                        : 'bg-neutral-200 text-neutral-600 border-white'
                    }`}
                  >
                    <span>{offerLabel ? '🏷️' : '🍽️'}</span>
                    <span className="max-w-[140px] truncate">{displayName}</span>
                    {offerLabel ? (
                      <span className="px-1 py-0.5 rounded-full text-[9px] font-extrabold whitespace-nowrap bg-amber-300 text-[#1F2937]">
                        {compactTag || offerLabel}
                      </span>
                    ) : (
                      <span className={isSel ? 'text-white/90' : 'text-amber-600'}>
                        ★{rest.rating.toFixed(1)}
                      </span>
                    )}
                  </GoogleMapPinButton>
                ) : compactTag ? (
                  <GoogleMapPinButton
                    testId={`map-restaurant-pin-${rest.id}`}
                    slug={rest.slug}
                    ariaLabel={pinAriaLabel}
                    onSelect={() => triggerRestaurantPinSelect(rest.id)}
                    className={`map-hover-pin inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shadow-md border cursor-pointer hover:scale-110 transition-transform ${
                      rest.isOpen
                        ? 'bg-amber-400 text-[#1F2937] border-white'
                        : 'bg-neutral-300 text-neutral-700 border-white'
                    }`}
                  >
                    <span className="map-hover-pin-label px-2 py-0.5 rounded-full bg-[#111827] text-white border border-white text-[10px] font-bold shadow-md">
                      {displayName}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E21B70] shrink-0" />
                      <span className="whitespace-nowrap">{compactTag}</span>
                    </span>
                  </GoogleMapPinButton>
                ) : (
                  <GoogleMapPinButton
                    testId={`map-restaurant-pin-${rest.id}`}
                    slug={rest.slug}
                    ariaLabel={pinAriaLabel}
                    onSelect={() => triggerRestaurantPinSelect(rest.id)}
                    className={`map-hover-pin w-6 h-6 rounded-full flex items-center justify-center text-[11px] shadow-md border-2 cursor-pointer hover:scale-110 transition-transform ${
                      rest.isOpen
                        ? 'bg-white text-[#E21B70] border-[#E21B70]'
                        : 'bg-neutral-200 text-neutral-500 border-white'
                    }`}
                  >
                    <span className="map-hover-pin-label px-2 py-0.5 rounded-full bg-[#111827] text-white border border-white text-[10px] font-bold shadow-md">
                      {displayName} · ★{rest.rating.toFixed(1)}
                    </span>
                    <span>🍽️</span>
                  </GoogleMapPinButton>
                )}
              </AdvancedMarker>
            );
          })}
        {isGoogleMapsReady && !hideUserMarker && (
          <AdvancedMarker
            position={center}
            title={pinAppearance.primaryLabel}
            draggable={Boolean(interactive && !editableZoneCode)}
            onDragEnd={(ev) => {
              if (interactive && !editableZoneCode && ev.latLng) {
                emitLocation(ev.latLng.lat(), ev.latLng.lng());
              }
            }}
          >
            <MapPinMarkerBadge
              label={pinAppearance.primaryLabel}
              role={pinAppearance.primaryRole}
            />
          </AdvancedMarker>
        )}
        {isGoogleMapsReady && secondaryPoint && !hideOverlappingSecondaryPin && (
          <AdvancedMarker
            position={{ lat: secondaryPoint.lat, lng: secondaryPoint.lng }}
            zIndex={65}
            title={
              secondaryPinRole === 'origin'
                ? secondaryPoint.label
                : pinAppearance.secondaryLabel || secondaryPoint.label
            }
          >
            <MapPinMarkerBadge
              label={
                secondaryPinRole === 'origin'
                  ? secondaryPoint.label
                  : pinAppearance.secondaryLabel || secondaryPoint.label
              }
              role={secondaryPinRole}
            />
          </AdvancedMarker>
        )}
        {isGoogleMapsReady && riderPoint && (
          animateRiderVehicle ? (
            <AnimatedGoogleRiderMarker
              riderPoint={riderPoint}
              targetPoint={riderTarget || center}
              routePath={googleRoutePath}
              vehicleMode={vehicleMode}
              status={trackingStatus}
              cruiseEnabled={Boolean(cruiseRiderAlongRoute)}
              followRider={followRider}
              lang={lang}
              onProgressChange={onVehicleProgressChange}
            />
          ) : (
            <AdvancedMarker
              position={{ lat: riderPoint.lat, lng: riderPoint.lng }}
              title={riderPoint.label}
            >
              <div className="relative flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold shadow-lg border-2 border-white">
                <span className="w-2 h-2 rounded-full bg-emerald-200 animate-ping absolute -top-0.5 -right-0.5" />
                <VehicleModeIcon mode={vehicleMode} className="w-3.5 h-3.5 shrink-0" />
                <span>{riderPoint.label}</span>
              </div>
            </AdvancedMarker>
          )
        )}
        {isGoogleMapsReady &&
          extraRiders?.map((er) => (
            <AdvancedMarker
              key={er.id}
              position={{ lat: er.lat, lng: er.lng }}
              title={er.label}
              zIndex={er.selected ? 115 : 70}
              onClick={() => onSelectRiderPin?.(er.id)}
            >
              <div
                data-force-label={er.selected ? 'true' : undefined}
                aria-label={er.label}
                className="map-hover-pin cursor-pointer select-none"
              >
                <span
                  className={`map-hover-pin-label px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-md border border-white ${
                    er.selected
                      ? 'bg-[#E21B70] text-white'
                      : er.isAvailable
                      ? 'bg-[#111827] text-white'
                      : 'bg-neutral-700 text-white'
                  }`}
                >
                  {er.label}
                </span>
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shadow-md border-2 border-white transition-transform hover:scale-110 ${
                    er.selected
                      ? 'bg-[#E21B70] text-white scale-110'
                      : er.isAvailable
                      ? 'bg-emerald-600 text-white'
                      : 'bg-neutral-600 text-white'
                  }`}
                >
                  <Bike className="w-4 h-4 shrink-0" />
                </div>
              </div>
            </AdvancedMarker>
          ))}
        {isGoogleMapsReady && secondaryPoint && riderPoint && (
          <RouteOverlay
            origin={{ lat: secondaryPoint.lat, lng: secondaryPoint.lng }}
            destination={center}
            vehicleMode={vehicleMode}
            skipFitBounds
            isSecondaryContext
          />
        )}
        {isGoogleMapsReady && activeRouteOrigin && (
          <RouteOverlay
            origin={activeRouteOrigin}
            destination={activeRouteDest}
            vehicleMode={vehicleMode}
            skipFitBounds={Boolean(riderPoint)}
            onRouteSummary={onRouteSummary}
            onRouteMidpoint={setRouteMidpoint}
            onRoutePath={setGoogleRoutePath}
          />
        )}
        {isGoogleMapsReady &&
          activeRouteOrigin &&
          routeMidpoint &&
          typeof displayEtaMinutes === 'number' &&
          displayEtaMinutes > 0 && (
            <AdvancedMarker position={routeMidpoint}>
              <div
                data-testid="map-route-midpoint-eta"
                className="pointer-events-none select-none flex flex-col items-center"
              >
                <span className="px-2.5 py-1 rounded-lg bg-[#1D4ED8] text-white text-[11px] font-extrabold shadow-lg border border-white/80 whitespace-nowrap tabular-nums">
                  {formatDurationEstimate(displayEtaMinutes, lang, 'compact')}
                </span>
                <span className="w-2 h-2 bg-[#1D4ED8] rotate-45 -mt-1 border-r border-b border-white/60" />
              </div>
            </AdvancedMarker>
          )}
        {isGoogleMapsReady && (
          <TrackingBoundsAndRiderVector
            key={`tbounds-${fitResetTick}`}
            center={center}
            secondaryPoint={secondaryPoint}
            riderPoint={riderPoint}
            riderTarget={riderTarget}
            hideFallbackLine={Boolean(routeSummary)}
          />
        )}
        {isGoogleMapsReady && customerTrail && customerTrail.length >= 2 && (
          <CustomerTravelTrailOverlay
            trail={customerTrail}
            headingDeg={customerHeadingDeg}
            lang={lang}
          />
        )}
      </GoogleMap>
      {animateRiderVehicle && riderPoint && (
        <div
          className={`${
            followControlsClassName ||
            'absolute top-14 left-2.5 sm:top-2.5 sm:left-auto sm:right-14'
          } z-[425] flex items-center gap-1.5`}
        >
          <button
            type="button"
            data-testid="map-follow-rider-btn"
            aria-pressed={followRider}
            onClick={() => setFollowRider((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-md transition-colors ${
              followRider
                ? 'bg-[#E21B70] text-white border-[#E21B70]'
                : 'bg-white/95 text-[#2E3138] border-neutral-200 hover:border-[#E21B70]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'গাড়ি ফলো করুন' : 'Follow Rider'}</span>
          </button>
          <button
            type="button"
            data-testid="map-fit-route-btn"
            onClick={() => {
              setFollowRider(false);
              setFitResetTick((t) => t + 1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-[#2E3138] border border-neutral-200 hover:border-[#E21B70] shadow-md transition-colors"
          >
            <Maximize2 className="w-3 h-3" />
            <span>{lang === 'bn' ? 'পুরো রুট' : 'Fit Route'}</span>
          </button>
        </div>
      )}
      {typeof displayDistanceKm === 'number' && typeof displayEtaMinutes === 'number' && (
        <MapLiveTelemetryBadge
          lang={lang}
          distanceKm={displayDistanceKm}
          etaMinutes={displayEtaMinutes}
          trafficSummary={routeSummary}
          vehicleMode={vehicleMode}
          className={
            telemetryBadgeClassName ||
            (interactive ? 'absolute bottom-14 left-2.5' : 'absolute bottom-6 left-2.5')
          }
        />
      )}
      {status === APILoadingStatus.LOADING && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-[410] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 border border-neutral-200 shadow-xs text-[11px] font-semibold text-neutral-700">
          <LocateFixed className="w-3.5 h-3.5 text-[#E21B70] animate-spin" />
          <span>{lang === 'bn' ? 'ম্যাপ লোড হচ্ছে...' : 'Loading map...'}</span>
        </div>
      )}
      {interactive && !hidePositioningControls && (
        <div className="absolute bottom-5 left-2.5 right-14 flex items-center justify-between gap-2 bg-white/95 backdrop-blur-xs border border-neutral-200 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-neutral-700 shadow-xs">
          <span className="truncate">
            {editableZoneCode
              ? lang === 'bn'
                ? `${formatEditableZoneDisplay(editableZoneCode, riderZones, lang)} সম্পাদনা: ম্যাপে ক্লিক বা পিন টানুন`
                : `Editing ${formatEditableZoneDisplay(editableZoneCode, riderZones, lang)}: Click map or drag pin to reposition`
              : resolving
              ? lang === 'bn'
                ? 'ঠিকানা নির্ধারণ হচ্ছে...'
                : 'Setting pinned location...'
              : markerLabel
              ? `${markerLabel} · `
              : lang === 'bn'
              ? 'ম্যাপে ক্লিক বা পিন টানুন · '
              : 'Click map or drag pin · '}
            {!editableZoneCode && (
              <span className="font-mono-nums text-neutral-500">
                {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
                {typeof displayDistanceKm === 'number' && typeof displayEtaMinutes === 'number'
                  ? ` · ${displayDistanceKm.toFixed(1)} ${lang === 'bn' ? 'কিমি' : 'km'} · ~${formatDurationEstimate(displayEtaMinutes, lang)}`
                  : ''}
              </span>
            )}
          </span>
          {!editableZoneCode && (
            <button
              type="button"
              onClick={() => {
                if (onQuickGps) {
                  onQuickGps();
                  return;
                }
                if (navigator.geolocation) {
                  navigator.geolocation.getCurrentPosition(
                    (pos) => emitLocation(pos.coords.latitude, pos.coords.longitude, false),
                    () => emitLocation(23.7949, 90.4144, false)
                  );
                }
              }}
              className="inline-flex items-center gap-1 text-[#E21B70] font-bold hover:underline whitespace-nowrap shrink-0"
            >
              <LocateFixed className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
              <span>GPS</span>
            </button>
          )}
        </div>
      )}
      {interactive && hidePositioningControls && !editableZoneCode && (
        <button
          type="button"
          data-testid="map-floating-locate-btn"
          disabled={locatingGps}
          onClick={() => {
            if (onQuickGps) {
              onQuickGps();
              return;
            }
            if (navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(
                (pos) => emitLocation(pos.coords.latitude, pos.coords.longitude, false),
                () => emitLocation(23.7949, 90.4144, false)
              );
            }
          }}
          className="absolute bottom-6 left-2.5 z-[420] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 hover:bg-[#FFF0F6] border border-neutral-200 hover:border-[#E21B70] text-[#E21B70] text-xs font-extrabold shadow-md transition-colors disabled:opacity-60"
          title={lang === 'bn' ? 'আমার অবস্থান দেখুন' : 'Locate Me'}
        >
          <LocateFixed className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
          <span>{lang === 'bn' ? 'আমার অবস্থান' : 'Locate Me'}</span>
        </button>
      )}
    </div>
  );
}

function buildLeafletPinHtml(label: string, role: 'user' | 'vendor' | 'origin'): string {
  if (role === 'origin') {
    return `
      <div class="map-hover-pin" style="transform:translate(-50%,-50%);pointer-events:auto;cursor:pointer;">
        <span class="map-hover-pin-label" style="padding:2px 8px;border-radius:9999px;background:#1A73E8;border:1px solid #1D4ED8;color:#ffffff;font-size:10px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,0.28);line-height:1.25;">${escapeHtml(label)}</span>
        <span style="width:16px;height:16px;border-radius:9999px;background:#1A73E8;border:2.5px solid #ffffff;box-shadow:0 0 0 5px rgba(59,130,246,0.28);display:inline-block;"></span>
      </div>
    `;
  }
  const isVendor = role === 'vendor';
  const fill = isVendor ? '#111827' : '#DC2626';
  const stroke = isVendor ? '#000000' : '#991B1B';
  return `
    <div class="map-hover-pin" style="transform:translate(-50%,-100%);pointer-events:auto;cursor:pointer;">
      <span class="map-hover-pin-label" style="padding:3px 9px;border-radius:6px;background:${fill};border:1px solid ${stroke};color:#ffffff;font-size:11px;font-weight:700;box-shadow:0 3px 10px rgba(0,0,0,0.28);line-height:1.25;">${escapeHtml(label)}</span>
      <svg width="26" height="34" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.32));">
        <path d="M14 1.5C7.09644 1.5 1.5 7.09644 1.5 14C1.5 23.25 14 34.5 14 34.5C14 34.5 26.5 23.25 26.5 14C26.5 7.09644 20.9036 1.5 14 1.5Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <circle cx="14" cy="13.5" r="4.8" fill="#FFFFFF"/>
      </svg>
    </div>
  `;
}

function buildLeafletRiderHtml(
  label: string,
  selected = false,
  isAvailable = true,
  vehicleMode: DeliveryVehicleMode = 'motorbike'
): string {
  const bg = selected ? '#E21B70' : isAvailable ? '#059669' : '#4B5563';
  const labelBg = selected ? '#E21B70' : '#111827';
  const badgeSvg =
    vehicleMode === 'bicycle'
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2"/></svg>'
      : vehicleMode === 'car'
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><path d="M5 11l2-5h10l2 5"/><rect x="3" y="11" width="18" height="6" rx="2"/><circle cx="7" cy="17.5" r="1.5"/><circle cx="17" cy="17.5" r="1.5"/></svg>'
      : vehicleMode === 'auto'
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><path d="M5 16V9a4 4 0 0 1 4-4h6l3 5v6H5Z"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/></svg>'
      : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M5.5 17H11l3-6h3.5l1 3"/></svg>';
  return `
    <div class="map-hover-pin" ${selected ? 'data-force-label="true"' : ''} style="transform:translate(-50%,-50%);cursor:pointer;">
      <span class="map-hover-pin-label" style="padding:2px 9px;border-radius:9999px;background:${labelBg};color:#ffffff;font-size:10px;font-weight:700;border:1.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${escapeHtml(label)}</span>
      <div style="position:relative;width:30px;height:30px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;top:-2px;right:-2px;width:8px;height:8px;border-radius:9999px;background:${isAvailable ? '#34D399' : '#9CA3AF'};border:1.5px solid #fff;"></span>
        ${badgeSvg}
      </div>
    </div>
  `;
}

function buildLeafletZoneBadgeHtml(
  zone: RiderZoneMapOverlay,
  lang: Lang,
  selected: boolean,
  editable: boolean
): string {
  const shortCode = formatOverlayZoneShortCode(zone.zoneCode, lang);
  const zoneTitle = lang === 'bn' ? zone.zoneNameBn : zone.zoneName;
  const bg = selected || editable ? '#E21B70' : zone.isEnabled === false ? '#6B7280' : zone.hasActiveCoverage ? '#047857' : '#D97706';
  const onlineDot = zone.onlineCount > 0 ? ` · ${zone.onlineCount}🟢` : '';
  const dragHint = editable ? ' ✥' : '';
  return `
    <div style="transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:9999px;background:${bg};color:#ffffff;font-size:10px;font-weight:800;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.28);white-space:nowrap;cursor:pointer;">
      <span>${escapeHtml(`${shortCode} · ${zoneTitle}${onlineDot}${dragHint}`)}</span>
    </div>
  `;
}

function buildLeafletRestaurantPinHtml(
  rest: NearbyRestaurantMapPin,
  lang: Lang,
  selected: boolean,
  showPinLabels = false
): string {
  const name = lang === 'bn' && rest.nameBn ? rest.nameBn : rest.name;
  const offerLabel =
    rest.offerBadge ||
    (rest.discountPct && rest.discountPct > 0
      ? lang === 'bn'
        ? `${rest.discountPct}% ছাড়`
        : `${rest.discountPct}% OFF`
      : '');
  const compactTag = formatCompactPinOfferTag(offerLabel, rest.discountPct, lang);

  if (!selected && !showPinLabels) {
    if (compactTag) {
      const bg = rest.isOpen ? '#FBBF24' : '#D1D5DB';
      const color = rest.isOpen ? '#111827' : '#374151';
      return `
        <div class="map-hover-pin" data-testid="map-restaurant-pin-${rest.id}" data-restaurant-slug="${escapeHtml(rest.slug)}" style="transform:translate(-50%,-100%);cursor:pointer;">
          <span class="map-hover-pin-label" style="padding:2px 8px;border-radius:9999px;background:#111827;color:#ffffff;border:1.5px solid #ffffff;font-size:10px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${escapeHtml(name)}</span>
          <div style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:9999px;background:${bg};color:${color};border:1.5px solid #ffffff;font-size:10px;font-weight:900;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.24);">
            <span style="width:6px;height:6px;border-radius:9999px;background:#E21B70;display:inline-block;"></span>
            <span>${escapeHtml(compactTag)}</span>
          </div>
          <span style="width:6px;height:6px;background:${bg};transform:rotate(45deg);margin-top:-3px;"></span>
        </div>
      `;
    }
    const dotBg = rest.isOpen ? '#FFFFFF' : '#E5E7EB';
    const dotBorder = rest.isOpen ? '#E21B70' : '#9CA3AF';
    return `
      <div class="map-hover-pin" data-testid="map-restaurant-pin-${rest.id}" data-restaurant-slug="${escapeHtml(rest.slug)}" style="transform:translate(-50%,-50%);cursor:pointer;">
        <span class="map-hover-pin-label" style="padding:2px 8px;border-radius:9999px;background:#111827;color:#ffffff;border:1.5px solid #ffffff;font-size:10px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${escapeHtml(`${name} · ★${rest.rating.toFixed(1)}`)}</span>
        <div style="width:24px;height:24px;border-radius:9999px;background:${dotBg};border:2px solid ${dotBorder};display:flex;align-items:center;justify-content:center;font-size:11px;box-shadow:0 2px 6px rgba(0,0,0,0.22);">🍽️</div>
      </div>
    `;
  }

  const bg = selected ? '#E21B70' : rest.isOpen ? '#FFFFFF' : '#E5E7EB';
  const color = selected ? '#FFFFFF' : rest.isOpen ? '#2E3138' : '#6B7280';
  const border = selected ? '#FFFFFF' : rest.isOpen ? '#E21B70' : '#9CA3AF';
  const starColor = selected ? '#FDE68A' : '#D97706';
  const tailHtml = offerLabel
    ? `<span style="padding:1px 5px;border-radius:9999px;background:#FDE047;color:#111827;font-size:9px;font-weight:900;white-space:nowrap;">${escapeHtml(compactTag || offerLabel)}</span>`
    : `<span style="color:${starColor};font-size:9px;">★${rest.rating.toFixed(1)}</span>`;
  return `
    <div data-testid="map-restaurant-pin-${rest.id}" data-restaurant-slug="${escapeHtml(rest.slug)}" style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
      <div style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:9999px;background:${bg};color:${color};border:2px solid ${border};font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.25);">
        <span>${offerLabel ? '🏷️' : '🍽️'}</span>
        <span style="max-width:140px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(name)}</span>
        ${tailHtml}
      </div>
      <span style="width:7px;height:7px;background:${border};transform:rotate(45deg);margin-top:-4px;"></span>
    </div>
  `;
}

function FallbackDhakaMap({
  lang,
  center,
  markerLabel,
  pinType,
  userName,
  restaurantName,
  secondaryPoint,
  secondaryPinRole = 'vendor',
  riderPoint,
  riderTarget,
  vehicleMode = 'motorbike',
  animateRiderVehicle = false,
  cruiseRiderAlongRoute = false,
  onVehicleProgressChange,
  liveDistanceKm,
  liveEtaMinutes,
  trackingStatus,
  customerTrail,
  customerHeadingDeg,
  telemetryBadgeClassName,
  followControlsClassName,
  extraRiders,
  onSelectRiderPin,
  riderZones,
  showRiderZones,
  selectedZoneCode,
  onSelectZoneOverlay,
  editableZoneCode,
  onMoveEditableZone,
  nearbyRestaurants,
  selectedRestaurantId,
  onSelectRestaurantPin,
  showPinLabels = false,
  fitMode = 'default',
  hideUserMarker,
  hidePositioningControls,
  interactive,
  onQuickGps,
  locatingGps,
  routeSummary,
  onRouteSummary,
  heightClass,
  onViewportCenterChange,
  onSelectLocation,
}: Omit<DhakaMapPickerProps, 'mapsApiKey' | 'showDirectionsSummary'> & {
  secondaryPinRole?: 'vendor' | 'origin';
  vehicleMode?: DeliveryVehicleMode;
  routeSummary?: LiveRouteTrafficSummary | null;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const fittedKeyRef = useRef<string>('');
  const animatedRiderMarkerRef = useRef<L.Marker | null>(null);
  const animatedRiderPosRef = useRef<LatLngPoint | null>(null);
  const animatedRiderAnchorRef = useRef<LatLngPoint | null>(null);
  const animatedRiderTweenFromRef = useRef<LatLngPoint | null>(null);
  const animatedRiderTweenStartRef = useRef<number>(0);
  const animatedRiderCruiseStartRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : 0
  );
  const animatedRiderBearingRef = useRef<number | null>(null);
  const onVehicleProgressRef = useRef(onVehicleProgressChange);
  onVehicleProgressRef.current = onVehicleProgressChange;
  const onSelectRef = useRef(onSelectLocation);
  const onSelectRiderRef = useRef(onSelectRiderPin);
  const onSelectZoneRef = useRef(onSelectZoneOverlay);
  const onMoveZoneRef = useRef(onMoveEditableZone);
  const onSelectRestaurantRef = useRef(onSelectRestaurantPin);
  const onRouteSummaryRef = useRef(onRouteSummary);
  const onViewportCenterChangeRef = useRef(onViewportCenterChange);
  onSelectRef.current = onSelectLocation;
  onSelectRiderRef.current = onSelectRiderPin;
  onSelectZoneRef.current = onSelectZoneOverlay;
  onMoveZoneRef.current = onMoveEditableZone;
  onSelectRestaurantRef.current = onSelectRestaurantPin;
  onViewportCenterChangeRef.current = onViewportCenterChange;
  onRouteSummaryRef.current = onRouteSummary;

  const reverseSeqRef = useRef(0);
  const [resolving, setResolving] = useState(false);
  const [osmRouteCoords, setOsmRouteCoords] = useState<Array<[number, number]>>([]);
  const [followRider, setFollowRider] = useState(false);
  const [isTouchViewport, setIsTouchViewport] = useState(false);
  const [touchPanUnlocked, setTouchPanUnlocked] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkTouch = () => {
      const coarse =
        Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) ||
        window.innerWidth < 1024;
      setIsTouchViewport(coarse);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const pinAppearance = resolveMapPinAppearance({
    pinType,
    userName,
    restaurantName,
    markerLabel,
    secondaryLabel: secondaryPoint?.label,
  });

  const baseTelemetry = computeMapRouteTelemetry({
    center,
    secondaryPoint,
    riderPoint,
    riderTarget,
    status: trackingStatus,
    liveDistanceKm,
    liveEtaMinutes,
    vehicleMode,
  });
  const displayDistanceKm =
    routeSummary && routeSummary.distanceKm > 0
      ? routeSummary.distanceKm
      : baseTelemetry?.distanceKm;
  const displayEtaMinutes =
    routeSummary && routeSummary.etaMinutes > 0
      ? routeSummary.etaMinutes
      : baseTelemetry?.etaMinutes;

  const activeOriginLat = riderPoint ? riderPoint.lat : secondaryPoint?.lat;
  const activeOriginLng = riderPoint ? riderPoint.lng : secondaryPoint?.lng;
  const activeDestLat = riderPoint ? (riderTarget?.lat ?? center.lat) : center.lat;
  const activeDestLng = riderPoint ? (riderTarget?.lng ?? center.lng) : center.lng;
  const hideOverlappingSecondaryPin = shouldHideOverlappingSecondaryPin({
    animateRiderVehicle,
    riderPoint,
    secondaryPoint,
    status: trackingStatus,
  });

  useEffect(() => {
    if (
      typeof activeOriginLat !== 'number' ||
      typeof activeOriginLng !== 'number' ||
      (Math.abs(activeOriginLat - activeDestLat) < 0.00012 &&
        Math.abs(activeOriginLng - activeDestLng) < 0.00012)
    ) {
      setOsmRouteCoords([]);
      return;
    }

    let cancelled = false;
    apiFetch<{
      route: {
        distanceKm: number;
        drivingMinutes: number;
        coordinates?: Array<{ lat: number; lng: number }>;
        trafficSummary?: LiveRouteTrafficSummary;
      };
    }>(
      `/api/free/route?fromLat=${activeOriginLat}&fromLng=${activeOriginLng}&toLat=${activeDestLat}&toLng=${activeDestLng}&steps=1&mode=${vehicleMode}`
    )
      .then((res) => {
        if (cancelled) return;
        const coords = (res.route.coordinates || []).map(
          (c) => [c.lat, c.lng] as [number, number]
        );
        setOsmRouteCoords(coords);
        if (res.route.trafficSummary) {
          onRouteSummaryRef.current?.(res.route.trafficSummary);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeOriginLat, activeOriginLng, activeDestLat, activeDestLng, vehicleMode]);

  const allInsideDhaka = [
    center,
    ...(secondaryPoint ? [secondaryPoint] : []),
    ...(riderPoint ? [riderPoint] : []),
    ...(extraRiders || []),
  ].every((pt) => isPointInsideDhakaMetro(pt.lat, pt.lng));

  const emitOsmLocation = (lat: number, lng: number, preferredAreaName?: string) => {
    const cb = onSelectRef.current;
    if (!cb || !Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const nearest = resolveNearestAreaFromList(lat, lng, BANGLADESH_AREAS);
    const immediateName =
      preferredAreaName ||
      (nearest.area && nearest.distanceKm <= 6
        ? nearest.area.name
        : `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    const immediateDisplayName = preferredAreaName
      ? `${preferredAreaName}, Bangladesh`
      : nearest.area && nearest.distanceKm <= 6
      ? `${nearest.area.name}, Bangladesh`
      : `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)}), Bangladesh`;

    cb({
      lat,
      lng,
      areaName: immediateName,
      displayName: immediateDisplayName,
    });

    const seq = ++reverseSeqRef.current;
    setResolving(true);
    apiFetch<{ displayName: string; areaName: string }>(
      `/api/free/reverse-geocode?lat=${lat}&lng=${lng}&lang=${lang}`
    )
      .then((res) => {
        if (seq !== reverseSeqRef.current) return;
        const cleanArea =
          preferredAreaName ||
          matchCanonicalAreaFromHints([res.areaName, res.displayName], lat, lng, BANGLADESH_AREAS) ||
          immediateName;
        onSelectRef.current?.({
          lat,
          lng,
          areaName: cleanArea,
          displayName: res.displayName || immediateDisplayName,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (seq === reverseSeqRef.current) {
          setResolving(false);
        }
      });
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialZoom =
      fitMode === 'dhaka_zones'
        ? 12
        : fitMode === 'nearby'
        ? 13
        : (extraRiders && extraRiders.length > 0) || !isPointInsideDhakaMetro(center.lat, center.lng)
        ? 8
        : 15;

    const coarseTouchOnMount =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) || window.innerWidth < 1024);

    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom: initialZoom,
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: false,
      dragging: !coarseTouchOnMount,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      subdomains: ['a', 'b', 'c'],
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layersRef.current = group;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(el);
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    const mountTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 150);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(mountTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
      fittedKeyRef.current = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isTouchViewport && !touchPanUnlocked) {
      map.dragging.disable();
    } else {
      map.dragging.enable();
    }
  }, [isTouchViewport, touchPanUnlocked]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handleClick = (ev: L.LeafletMouseEvent) => {
      if (editableZoneCode && onMoveZoneRef.current) {
        onMoveZoneRef.current({
          zoneCode: editableZoneCode,
          lat: ev.latlng.lat,
          lng: ev.latlng.lng,
        });
        return;
      }
      if (!interactive) return;
      emitOsmLocation(ev.latlng.lat, ev.latlng.lng);
    };
    const handleMoveEnd = () => {
      const c = map.getCenter();
      onViewportCenterChangeRef.current?.({ lat: c.lat, lng: c.lng });
    };
    map.on('click', handleClick);
    map.on('moveend', handleMoveEnd);
    return () => {
      map.off('click', handleClick);
      map.off('moveend', handleMoveEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, editableZoneCode, lang]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layersRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (secondaryPoint) {
      L.polyline(
        [
          [secondaryPoint.lat, secondaryPoint.lng],
          [center.lat, center.lng],
        ],
        {
          color: '#E21B70',
          weight: osmRouteCoords.length > 1 && riderPoint ? 3 : 4,
          opacity: osmRouteCoords.length > 1 ? 0.35 : 0.85,
          dashArray: '8 6',
        }
      ).addTo(group);
    }

    if (osmRouteCoords.length > 1) {
      L.polyline(osmRouteCoords, {
        color: '#1E3A8A',
        weight: 8,
        opacity: 0.3,
      }).addTo(group);
      L.polyline(osmRouteCoords, {
        color:
          routeSummary?.trafficSeverity === 'heavy'
            ? '#DC2626'
            : routeSummary?.trafficSeverity === 'moderate'
            ? '#F59E0B'
            : '#1D4ED8',
        weight: 5.5,
        opacity: 0.94,
      }).addTo(group);

      if (typeof displayEtaMinutes === 'number' && displayEtaMinutes > 0) {
        const midCoord = osmRouteCoords[Math.floor(osmRouteCoords.length / 2)];
        if (midCoord) {
          const etaLabel = formatDurationEstimate(displayEtaMinutes, lang, 'compact');
          const calloutIcon = L.divIcon({
            className: 'foodora-osm-eta-callout !bg-transparent !border-0',
            html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;"><span style="padding:3px 9px;border-radius:8px;background:#1D4ED8;border:1.5px solid #ffffff;color:#ffffff;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.3);">${escapeHtml(etaLabel)}</span></div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });
          L.marker(midCoord, { icon: calloutIcon, interactive: false }).addTo(group);
        }
      }
    } else if (riderPoint) {
      const target = riderTarget || center;
      L.polyline(
        [
          [riderPoint.lat, riderPoint.lng],
          [target.lat, target.lng],
        ],
        { color: '#1D4ED8', weight: 3.5, opacity: 0.85 }
      ).addTo(group);
    }

    if (customerTrail && customerTrail.length >= 2) {
      const trailLatLngs: [number, number][] = customerTrail.map((pt) => [pt.lat, pt.lng]);
      L.polyline(trailLatLngs, {
        color: '#FFFFFF',
        weight: 7,
        opacity: 0.9,
      }).addTo(group);
      L.polyline(trailLatLngs, {
        color: '#0D9488',
        weight: 4,
        opacity: 0.96,
      }).addTo(group);

      const startPt = customerTrail[0];
      const startIcon = L.divIcon({
        className: 'foodora-customer-travel-start !bg-transparent !border-0',
        html: `<div data-testid="customer-travel-start-pin" style="width:14px;height:14px;border-radius:9999px;background:#0D9488;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.3);transform:translate(-50%,-50%);"></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([startPt.lat, startPt.lng], {
        icon: startIcon,
        interactive: false,
        title: lang === 'bn' ? 'যাত্রা শুরুর স্থান' : 'Travel Start',
      }).addTo(group);

      if (typeof customerHeadingDeg === 'number' && Number.isFinite(customerHeadingDeg)) {
        const tipPt = customerTrail[customerTrail.length - 1];
        const headingIcon = L.divIcon({
          className: 'foodora-customer-travel-heading !bg-transparent !border-0',
          html: `<div data-testid="customer-travel-heading-arrow" style="width:28px;height:28px;border-radius:9999px;background:rgba(13,148,136,0.18);display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%) rotate(${Math.round(customerHeadingDeg)}deg);"><svg viewBox="0 0 16 16" style="width:16px;height:16px;color:#0F766E;" aria-hidden="true"><path d="M8 1L13.5 13L8 10L2.5 13Z" fill="currentColor" stroke="#FFFFFF" stroke-width="1"/></svg></div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker([tipPt.lat, tipPt.lng], {
          icon: headingIcon,
          interactive: false,
          zIndexOffset: 560,
        }).addTo(group);
      }
    }

    if (showRiderZones && riderZones && riderZones.length > 0) {
      riderZones.forEach((z) => {
        const isEditable = editableZoneCode === z.zoneCode;
        const isSelected = selectedZoneCode === z.zoneCode || isEditable;
        const isDisabled = z.isEnabled === false;
        const strokeColor = isSelected
          ? '#E21B70'
          : isDisabled
          ? '#6B7280'
          : z.hasActiveCoverage
          ? '#059669'
          : '#D97706';
        const fillColor = isSelected
          ? '#E21B70'
          : isDisabled
          ? '#9CA3AF'
          : z.hasActiveCoverage
          ? '#10B981'
          : '#F59E0B';

        const circle = L.circle([z.lat, z.lng], {
          radius: Math.max(400, z.radiusMeters || 2400),
          color: strokeColor,
          weight: isSelected ? 2.5 : 1.6,
          opacity: isSelected ? 0.95 : 0.78,
          fillColor,
          fillOpacity: isSelected ? 0.2 : isDisabled ? 0.08 : 0.12,
          dashArray: isDisabled || (!z.hasActiveCoverage && !isSelected) ? '6 5' : undefined,
        }).addTo(group);

        circle.on('click', (ev) => {
          if (editableZoneCode && onMoveZoneRef.current) {
            L.DomEvent.stopPropagation(ev);
            onMoveZoneRef.current({
              zoneCode: editableZoneCode,
              lat: ev.latlng.lat,
              lng: ev.latlng.lng,
            });
            return;
          }
          if (onSelectZoneRef.current) {
            L.DomEvent.stopPropagation(ev);
            onSelectZoneRef.current(z);
          }
        });

        const zoneBadgeIcon = L.divIcon({
          className: 'foodora-osm-zone-badge !bg-transparent !border-0',
          html: buildLeafletZoneBadgeHtml(z, lang, isSelected, isEditable),
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const zoneMarker = L.marker([z.lat, z.lng], {
          icon: zoneBadgeIcon,
          draggable: Boolean(isEditable),
          zIndexOffset: isEditable ? 450 : isSelected ? 200 : -40,
          title: `${formatOverlayZoneShortCode(z.zoneCode, lang)} — ${lang === 'bn' ? z.zoneNameBn : z.zoneName}`,
        }).addTo(group);

        zoneMarker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          onSelectZoneRef.current?.(z);
        });
        if (isEditable) {
          zoneMarker.on('dragend', () => {
            const ll = zoneMarker.getLatLng();
            onMoveZoneRef.current?.({
              zoneCode: z.zoneCode,
              lat: ll.lat,
              lng: ll.lng,
            });
          });
        }
      });
    }

    if (nearbyRestaurants && nearbyRestaurants.length > 0) {
      nearbyRestaurants.forEach((rest) => {
        const isSel = selectedRestaurantId === rest.id;
        const offerLabel =
          rest.offerBadge ||
          (rest.discountPct && rest.discountPct > 0 ? `${rest.discountPct}% OFF` : '');
        const restIcon = L.divIcon({
          className: 'foodora-osm-restaurant-pin !bg-transparent !border-0',
          html: buildLeafletRestaurantPinHtml(rest, lang, isSel, showPinLabels),
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const rm = L.marker([rest.lat, rest.lng], {
          icon: restIcon,
          zIndexOffset: isSel ? 600 : offerLabel ? 420 : 300,
          title: `${rest.name} (${rest.area})${offerLabel ? ` · ${offerLabel}` : ''}`,
        }).addTo(group);
        rm.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          onSelectRestaurantRef.current?.(rest.id);
        });
      });
    }

    if (!hideUserMarker) {
      const primaryIcon = L.divIcon({
        className: 'foodora-osm-pin-wrapper !bg-transparent !border-0',
        html: buildLeafletPinHtml(pinAppearance.primaryLabel, pinAppearance.primaryRole),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const primaryMarker = L.marker([center.lat, center.lng], {
        icon: primaryIcon,
        draggable: Boolean(interactive && !editableZoneCode),
        zIndexOffset: 500,
        title: pinAppearance.primaryLabel,
      }).addTo(group);

      if (interactive && !editableZoneCode) {
        primaryMarker.on('dragend', () => {
          const ll = primaryMarker.getLatLng();
          emitOsmLocation(ll.lat, ll.lng);
        });
      }
    }

    if (secondaryPoint && !hideOverlappingSecondaryPin) {
      const secLabel =
        secondaryPinRole === 'origin'
          ? secondaryPoint.label
          : pinAppearance.secondaryLabel || secondaryPoint.label;
      const vendorIcon = L.divIcon({
        className: 'foodora-osm-pin-wrapper !bg-transparent !border-0',
        html: buildLeafletPinHtml(secLabel, secondaryPinRole),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([secondaryPoint.lat, secondaryPoint.lng], {
        icon: vendorIcon,
        title: secLabel,
      }).addTo(group);
    }

    if (riderPoint && !animateRiderVehicle) {
      const riderIcon = L.divIcon({
        className: 'foodora-osm-rider-wrapper !bg-transparent !border-0',
        html: buildLeafletRiderHtml(riderPoint.label, false, true, vehicleMode),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([riderPoint.lat, riderPoint.lng], {
        icon: riderIcon,
        title: riderPoint.label,
      }).addTo(group);
    }

    extraRiders?.forEach((er) => {
      const erIcon = L.divIcon({
        className: 'foodora-osm-rider-wrapper !bg-transparent !border-0',
        html: buildLeafletRiderHtml(er.label, Boolean(er.selected), er.isAvailable),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const m = L.marker([er.lat, er.lng], {
        icon: erIcon,
        title: er.label,
      }).addTo(group);
      m.on('click', () => {
        onSelectRiderRef.current?.(er.id);
      });
    });

    if (fitMode === 'dhaka_zones' && riderZones && riderZones.length > 0) {
      const zonesKey = editableZoneCode
        ? `zones-edit:${editableZoneCode}:${riderZones.map((z) => z.radiusMeters).join('|')}`
        : `zones:${riderZones.map((z) => `${z.zoneCode}:${z.lat.toFixed(4)},${z.lng.toFixed(4)}:${z.radiusMeters}`).join('|')}|${riderPoint ? `${riderPoint.lat.toFixed(2)},${riderPoint.lng.toFixed(2)}` : ''}`;
      if (fittedKeyRef.current !== zonesKey) {
        const pts: Array<[number, number]> = [];
        riderZones.forEach((z) => {
          const radiusM = Math.max(500, z.radiusMeters || 1800);
          const dLat = radiusM / 111320;
          const dLng = dLat / Math.max(0.2, Math.cos((z.lat * Math.PI) / 180));
          pts.push([z.lat + dLat, z.lng + dLng], [z.lat - dLat, z.lng - dLng]);
        });
        if (!editableZoneCode && riderPoint && riderZones.length === 1) {
          const distDeg = Math.hypot(riderPoint.lat - riderZones[0].lat, riderPoint.lng - riderZones[0].lng);
          if (distDeg < 0.25) {
            pts.push([riderPoint.lat, riderPoint.lng]);
          }
        }
        const zBounds = L.latLngBounds(pts);
        map.fitBounds(zBounds, { padding: riderZones.length === 1 ? [28, 28] : [36, 36], maxZoom: 14 });
        fittedKeyRef.current = zonesKey;
      }
    } else if (fitMode === 'nearby') {
      const pinsSignature = (nearbyRestaurants || [])
        .map((r) => `${r.id}:${r.lat.toFixed(3)},${r.lng.toFixed(3)}`)
        .join('|');
      const nearbyKey = `nearby:${center.lat.toFixed(4)},${center.lng.toFixed(4)}:${pinsSignature}`;
      if (fittedKeyRef.current !== nearbyKey) {
        const pts: Array<[number, number]> = [[center.lat, center.lng]];
        (nearbyRestaurants || []).slice(0, 12).forEach((r) => pts.push([r.lat, r.lng]));
        if (pts.length > 1) {
          map.fitBounds(L.latLngBounds(pts), { padding: [46, 46], maxZoom: 14 });
        } else {
          map.setView([center.lat, center.lng], 13, { animate: true });
        }
        fittedKeyRef.current = nearbyKey;
      }
    } else {
      const multiPoints: Array<[number, number]> = [[center.lat, center.lng]];
      if (secondaryPoint) multiPoints.push([secondaryPoint.lat, secondaryPoint.lng]);
      if (riderPoint) multiPoints.push([riderPoint.lat, riderPoint.lng]);
      if (extraRiders && extraRiders.length > 0) {
        extraRiders.forEach((er) => multiPoints.push([er.lat, er.lng]));
      }

      if (multiPoints.length > 1) {
        const boundsKey = multiPoints.map((pt) => `${pt[0].toFixed(4)},${pt[1].toFixed(4)}`).join('|');
        if (fittedKeyRef.current !== boundsKey) {
          map.fitBounds(L.latLngBounds(multiPoints), { padding: [42, 42], maxZoom: 15 });
          fittedKeyRef.current = boundsKey;
        }
      } else {
        const singleKey = `single:${center.lat.toFixed(5)},${center.lng.toFixed(5)}`;
        if (fittedKeyRef.current !== singleKey) {
          map.setView(
            [center.lat, center.lng],
            Math.max(map.getZoom(), isPointInsideDhakaMetro(center.lat, center.lng) ? 15 : 13),
            { animate: true }
          );
          fittedKeyRef.current = singleKey;
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    center.lat,
    center.lng,
    pinAppearance.primaryLabel,
    pinAppearance.primaryRole,
    pinAppearance.secondaryLabel,
    secondaryPoint?.lat,
    secondaryPoint?.lng,
    secondaryPoint?.label,
    riderPoint?.lat,
    riderPoint?.lng,
    riderPoint?.label,
    riderTarget?.lat,
    riderTarget?.lng,
    osmRouteCoords,
    routeSummary?.trafficSeverity,
    extraRiders,
    riderZones,
    showRiderZones,
    selectedZoneCode,
    editableZoneCode,
    nearbyRestaurants,
    selectedRestaurantId,
    showPinLabels,
    fitMode,
    hideUserMarker,
    lang,
    interactive,
    animateRiderVehicle,
    customerTrail,
    customerHeadingDeg,
  ]);

  // Dedicated 60fps animated vehicle marker for OpenStreetMap / Leaflet (avoids layer rebuild flicker)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !animateRiderVehicle || !riderPoint) {
      if (animatedRiderMarkerRef.current) {
        animatedRiderMarkerRef.current.remove();
        animatedRiderMarkerRef.current = null;
      }
      animatedRiderAnchorRef.current = null;
      animatedRiderPosRef.current = null;
      return;
    }

    const nextAnchor: LatLngPoint = { lat: riderPoint.lat, lng: riderPoint.lng };
    if (!animatedRiderAnchorRef.current) {
      animatedRiderAnchorRef.current = nextAnchor;
      animatedRiderPosRef.current = nextAnchor;
      animatedRiderCruiseStartRef.current = performance.now();
    } else if (haversineMeters(animatedRiderAnchorRef.current, nextAnchor) > 1.5) {
      animatedRiderTweenFromRef.current = animatedRiderPosRef.current || animatedRiderAnchorRef.current;
      animatedRiderTweenStartRef.current = performance.now();
      animatedRiderCruiseStartRef.current = performance.now();
      animatedRiderAnchorRef.current = nextAnchor;
    }

    const targetPt: LatLngPoint = riderTarget
      ? { lat: riderTarget.lat, lng: riderTarget.lng }
      : { lat: center.lat, lng: center.lng };
    const routePts: LatLngPoint[] =
      osmRouteCoords.length >= 2
        ? osmRouteCoords.map(([lat, lng]) => ({ lat, lng }))
        : [nextAnchor, targetPt];
    const routeIndex = buildRouteCumulativeDistances(routePts);

    const initialSnap = computeAnimatedVehicleSnapshot({
      anchorPoint: nextAnchor,
      targetPoint: targetPt,
      routeIndex,
      status: trackingStatus,
      vehicleMode,
      cruiseEnabled: Boolean(cruiseRiderAlongRoute),
      cruiseElapsedMs: 0,
    });

    const riderIcon = L.divIcon({
      className: 'foodora-osm-animated-rider !bg-transparent !border-0',
      html: buildAnimatedLeafletRiderHtml(
        riderPoint.label,
        vehicleMode,
        lang,
        initialSnap.facingRight,
        initialSnap.tiltDeg,
        initialSnap.bearingDeg,
        initialSnap.isMoving
      ),
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    if (!animatedRiderMarkerRef.current) {
      animatedRiderMarkerRef.current = L.marker([initialSnap.lat, initialSnap.lng], {
        icon: riderIcon,
        zIndexOffset: 900,
        title: riderPoint.label,
      }).addTo(map);
    } else {
      animatedRiderMarkerRef.current.setIcon(riderIcon);
    }

    let rafId = 0;
    let lastPanMs = 0;
    let lastEmitMs = 0;

    const tick = (now: number) => {
      const marker = animatedRiderMarkerRef.current;
      if (!marker) return;

      const snap = computeAnimatedVehicleSnapshot({
        anchorPoint: nextAnchor,
        targetPoint: targetPt,
        routeIndex,
        status: trackingStatus,
        vehicleMode,
        cruiseEnabled: Boolean(cruiseRiderAlongRoute),
        cruiseElapsedMs: now - animatedRiderCruiseStartRef.current,
        gpsTweenFrom: animatedRiderTweenFromRef.current,
        gpsTweenElapsedMs: animatedRiderTweenFromRef.current
          ? now - animatedRiderTweenStartRef.current
          : 0,
      });

      animatedRiderPosRef.current = { lat: snap.lat, lng: snap.lng };
      const nextBearing =
        animatedRiderBearingRef.current === null
          ? snap.bearingDeg
          : smoothBearingDegrees(animatedRiderBearingRef.current, snap.bearingDeg, 0.24);
      animatedRiderBearingRef.current = nextBearing;
      const dirMeta = getCompassDirectionMeta(nextBearing);

      marker.setLatLng([snap.lat, snap.lng]);

      const el = marker.getElement();
      if (el) {
        const rootNode = el.querySelector<HTMLElement>('[data-testid="map-rider-vehicle-marker"]');
        if (rootNode) {
          rootNode.dataset.lat = snap.lat.toFixed(5);
          rootNode.dataset.lng = snap.lng.toFixed(5);
          rootNode.dataset.moving = snap.isMoving ? 'true' : 'false';
          rootNode.dataset.bearing = String(dirMeta.bearingDeg);
          rootNode.dataset.direction = dirMeta.code;
        }
        const headingNode = el.querySelector<HTMLElement>('[data-vehicle-heading="1"]');
        if (headingNode) {
          headingNode.style.transform = `rotate(${nextBearing.toFixed(1)}deg)`;
        }
        const orientNode = el.querySelector<HTMLElement>('[data-vehicle-orient="1"]');
        if (orientNode) {
          orientNode.style.transform = `scaleX(${snap.facingRight ? 1 : -1}) rotate(${snap.tiltDeg}deg)`;
        }
        const dotNode = el.querySelector<HTMLElement>('[data-vehicle-dot="1"]');
        if (dotNode) {
          dotNode.style.backgroundColor = snap.isMoving ? '#34D399' : '#FBBF24';
        }
        const statusNode = el.querySelector<HTMLElement>('[data-vehicle-status="1"]');
        if (statusNode) {
          statusNode.textContent = snap.isMoving
            ? lang === 'bn'
              ? `· চলছে ${dirMeta.arrow}`
              : `· Moving ${dirMeta.arrow}`
            : lang === 'bn'
            ? `· প্রস্তুত ${dirMeta.arrow}`
            : `· Ready ${dirMeta.arrow}`;
          statusNode.style.color = snap.isMoving ? '#6EE7B7' : '#FDE68A';
        }
      }

      if (followRider && now - lastPanMs > 650) {
        lastPanMs = now;
        map.panTo([snap.lat, snap.lng], { animate: true, duration: 0.45 });
      }

      if (now - lastEmitMs > 450) {
        lastEmitMs = now;
        onVehicleProgressRef.current?.({
          progress01: snap.progress01,
          isMoving: snap.isMoving,
          speedKmh: snap.speedKmh,
          bearingDeg: nextBearing,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    animateRiderVehicle,
    cruiseRiderAlongRoute,
    riderPoint?.lat,
    riderPoint?.lng,
    riderPoint?.label,
    riderTarget?.lat,
    riderTarget?.lng,
    center.lat,
    center.lng,
    osmRouteCoords,
    trackingStatus,
    vehicleMode,
    followRider,
    lang,
  ]);

  useEffect(() => {
    return () => {
      if (animatedRiderMarkerRef.current) {
        animatedRiderMarkerRef.current.remove();
        animatedRiderMarkerRef.current = null;
      }
    };
  }, []);

  const handleFitTrackingRoute = () => {
    setFollowRider(false);
    const map = mapRef.current;
    if (!map) return;
    const pts: Array<[number, number]> = [[center.lat, center.lng]];
    if (secondaryPoint) pts.push([secondaryPoint.lat, secondaryPoint.lng]);
    if (animatedRiderPosRef.current) {
      pts.push([animatedRiderPosRef.current.lat, animatedRiderPosRef.current.lng]);
    } else if (riderPoint) {
      pts.push([riderPoint.lat, riderPoint.lng]);
    }
    if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [42, 42], maxZoom: 15 });
    }
  };

  const pinButtons = allInsideDhaka
    ? DHAKA_AREAS.slice(0, 6)
    : BANGLADESH_AREAS.filter((a) => MAJOR_BD_CITY_NAMES.has(a.name)).slice(0, 6);

  return (
    <div
      data-testid="osm-free-map"
      className={`relative isolate w-full overflow-hidden rounded-xl border border-neutral-200 bg-[#EEF2F6] ${heightClass || 'h-[260px]'}`}
    >
      <div
        ref={containerRef}
        className={`w-full h-full z-0 ${
          isTouchViewport && !touchPanUnlocked ? '!touch-pan-y' : ''
        }`}
      />

      {isTouchViewport && (
        <button
          type="button"
          data-testid="osm-touch-pan-toggle"
          onClick={(ev) => {
            ev.stopPropagation();
            setTouchPanUnlocked((prev) => !prev);
          }}
          className={`absolute top-9 right-2 z-[425] px-2.5 py-1 rounded-md text-[10px] font-bold border shadow-xs transition-colors ${
            touchPanUnlocked
              ? 'bg-[#E21B70] text-white border-[#E21B70]'
              : 'bg-white/95 text-[#2E3138] border-neutral-200 hover:border-[#E21B70]'
          }`}
        >
          {touchPanUnlocked
            ? lang === 'bn'
              ? 'স্ক্রল লক করুন'
              : 'Lock Map Pan'
            : lang === 'bn'
            ? 'ম্যাপ সরান'
            : 'Pan Map'}
        </button>
      )}

      {animateRiderVehicle && riderPoint && (
        <div
          className={`${
            followControlsClassName || 'absolute top-2 left-12'
          } z-[425] flex items-center gap-1.5`}
        >
          <button
            type="button"
            data-testid="map-follow-rider-btn"
            aria-pressed={followRider}
            onClick={(ev) => {
              ev.stopPropagation();
              setFollowRider((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-md transition-colors ${
              followRider
                ? 'bg-[#E21B70] text-white border-[#E21B70]'
                : 'bg-white/95 text-[#2E3138] border-neutral-200 hover:border-[#E21B70]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'গাড়ি ফলো করুন' : 'Follow Rider'}</span>
          </button>
          <button
            type="button"
            data-testid="map-fit-route-btn"
            onClick={(ev) => {
              ev.stopPropagation();
              handleFitTrackingRoute();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-[#2E3138] border border-neutral-200 hover:border-[#E21B70] shadow-md transition-colors"
          >
            <Maximize2 className="w-3 h-3" />
            <span>{lang === 'bn' ? 'পুরো রুট' : 'Fit Route'}</span>
          </button>
        </div>
      )}

      <span className="pointer-events-none absolute top-2 right-2 z-[400] px-2 py-0.5 rounded-md bg-white/95 border border-emerald-200 text-[10px] font-bold text-emerald-700 shadow-xs">
        🌍 OpenStreetMap · Free
      </span>

      {typeof displayDistanceKm === 'number' && typeof displayEtaMinutes === 'number' && (
        <MapLiveTelemetryBadge
          lang={lang}
          distanceKm={displayDistanceKm}
          etaMinutes={displayEtaMinutes}
          trafficSummary={routeSummary}
          vehicleMode={vehicleMode}
          className={
            telemetryBadgeClassName ||
            (interactive ? 'absolute bottom-12 left-2.5' : 'absolute bottom-10 left-2.5')
          }
        />
      )}

      {interactive && !editableZoneCode && !hidePositioningControls && (
        <div className="absolute top-2 left-12 right-36 z-[400] hidden sm:flex items-center gap-1 overflow-x-auto no-scrollbar pointer-events-auto">
          {pinButtons.map((area) => {
            const isClose =
              Math.abs(area.lat - center.lat) < 0.008 && Math.abs(area.lng - center.lng) < 0.008;
            return (
              <button
                key={area.name}
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  emitOsmLocation(area.lat, area.lng, area.name);
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap shadow-xs transition-colors ${
                  isClose
                    ? 'bg-[#E21B70] text-white'
                    : 'bg-white/95 text-[#2E3138] border border-neutral-200 hover:border-[#E21B70]'
                }`}
              >
                {area.name}
              </button>
            );
          })}
        </div>
      )}

      {!hidePositioningControls && (
        <div className="absolute bottom-2 left-2 right-2 z-[400] flex items-center justify-between gap-2 bg-white/95 backdrop-blur-xs border border-neutral-200 rounded-lg px-3 py-1.5 text-xs text-neutral-600 shadow-xs">
          <span className="truncate">
            {editableZoneCode ? (
              <span className="font-semibold text-[#E21B70]">
                {lang === 'bn'
                  ? `${formatEditableZoneDisplay(editableZoneCode, riderZones, lang)} সম্পাদনা: ম্যাপে ক্লিক বা পিন টানুন`
                  : `Editing ${formatEditableZoneDisplay(editableZoneCode, riderZones, lang)}: Click map or drag pink pin`}
              </span>
            ) : resolving ? (
              <span className="font-medium text-[#E21B70]">
                {lang === 'bn' ? 'ঠিকানা নির্ধারণ হচ্ছে...' : 'Resolving street address...'}
              </span>
            ) : (
              <span className="font-mono-nums">
                {interactive
                  ? lang === 'bn'
                    ? 'ম্যাপে ক্লিক বা পিন টানুন · '
                    : 'Tap map or drag pin · '
                  : ''}
                {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
                {typeof displayDistanceKm === 'number' && typeof displayEtaMinutes === 'number'
                  ? ` · ${displayDistanceKm.toFixed(1)} ${lang === 'bn' ? 'কিমি' : 'km'} · ~${formatDurationEstimate(displayEtaMinutes, lang)}`
                  : ''}
                {riderPoint ? ` · Rider ${riderPoint.lat.toFixed(4)}, ${riderPoint.lng.toFixed(4)}` : ''}
              </span>
            )}
          </span>
          {interactive && !editableZoneCode && (
            <button
              type="button"
              onClick={(ev) => {
                ev.stopPropagation();
                if (onQuickGps) {
                  onQuickGps();
                  return;
                }
                if (navigator.geolocation) {
                  navigator.geolocation.getCurrentPosition(
                    (pos) => emitOsmLocation(pos.coords.latitude, pos.coords.longitude),
                    () => emitOsmLocation(23.7949, 90.4144, 'Gulshan 2')
                  );
                } else {
                  emitOsmLocation(23.7949, 90.4144, 'Gulshan 2');
                }
              }}
              className="inline-flex items-center gap-1 text-[#E21B70] font-bold hover:underline whitespace-nowrap shrink-0"
            >
              <LocateFixed className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
              <span>GPS</span>
            </button>
          )}
        </div>
      )}

      {interactive && hidePositioningControls && !editableZoneCode && (
        <button
          type="button"
          data-testid="map-floating-locate-btn"
          disabled={locatingGps}
          onClick={(ev) => {
            ev.stopPropagation();
            if (onQuickGps) {
              onQuickGps();
              return;
            }
            if (navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(
                (pos) => emitOsmLocation(pos.coords.latitude, pos.coords.longitude),
                () => emitOsmLocation(23.7949, 90.4144, 'Gulshan 2')
              );
            } else {
              emitOsmLocation(23.7949, 90.4144, 'Gulshan 2');
            }
          }}
          className="absolute bottom-3 left-2.5 z-[420] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 hover:bg-[#FFF0F6] border border-neutral-200 hover:border-[#E21B70] text-[#E21B70] text-xs font-extrabold shadow-md transition-colors disabled:opacity-60"
          title={lang === 'bn' ? 'আমার অবস্থান দেখুন' : 'Locate Me'}
        >
          <LocateFixed className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
          <span>{lang === 'bn' ? 'আমার অবস্থান' : 'Locate Me'}</span>
        </button>
      )}
    </div>
  );
}

export function DhakaMapPicker(props: DhakaMapPickerProps) {
  const effectiveApiKey =
    props.mapsApiKey || (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

  const [useFallback, setUseFallback] = useState<boolean>(() => {
    if (!effectiveApiKey) return true;
    if (isGoogleMapsBlockedInSession(effectiveApiKey)) return true;
    return getPreferredMapMode() === 'osm';
  });
  const [activeMethod, setActiveMethod] = useState<'gps' | 'google_maps' | 'wifi' | 'cell_tower' | 'pin'>('google_maps');
  const [positioningNote, setPositioningNote] = useState<string>('');
  const [showGuide, setShowGuide] = useState(false);
  const [detecting, setDetecting] = useState(false);

  const normalizedRiderVehicle = normalizeDeliveryVehicleMode(props.riderVehicleType);
  const [selectedVehicleMode, setSelectedVehicleMode] = useState<DeliveryVehicleMode>(
    normalizedRiderVehicle
  );
  useEffect(() => {
    if (props.riderVehicleType) {
      setSelectedVehicleMode(normalizeDeliveryVehicleMode(props.riderVehicleType));
    }
  }, [props.riderVehicleType]);

  const interactiveRouteEnabled =
    !props.disableInteractiveOriginLine &&
    (props.enableInteractivePointRoute ??
      Boolean(props.interactive && !props.secondaryPoint && !props.riderPoint));

  // Capture interactive starting point when moving from place A -> B across all interactive maps
  const [interactiveStartPoint, setInteractiveStartPoint] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(() =>
    interactiveRouteEnabled
      ? {
          lat: props.center.lat,
          lng: props.center.lng,
          label: props.markerLabel || (props.lang === 'bn' ? 'শুরু' : 'Your location'),
        }
      : null
  );

  useEffect(() => {
    if (interactiveRouteEnabled && !interactiveStartPoint) {
      setInteractiveStartPoint({
        lat: props.center.lat,
        lng: props.center.lng,
        label: props.markerLabel || (props.lang === 'bn' ? 'শুরু' : 'Your location'),
      });
    }
  }, [interactiveRouteEnabled, interactiveStartPoint, props.center.lat, props.center.lng, props.markerLabel, props.lang]);

  const movedFromExternalOrigin =
    !props.disableInteractiveOriginLine &&
    Boolean(props.originPoint) &&
    !props.secondaryPoint &&
    !props.riderPoint &&
    (Math.abs((props.originPoint?.lat ?? 0) - props.center.lat) > 0.0012 ||
      Math.abs((props.originPoint?.lng ?? 0) - props.center.lng) > 0.0012);

  const movedEnoughFromInteractiveStart =
    !props.disableInteractiveOriginLine &&
    !movedFromExternalOrigin &&
    interactiveRouteEnabled &&
    Boolean(interactiveStartPoint) &&
    !props.secondaryPoint &&
    !props.riderPoint &&
    (Math.abs((interactiveStartPoint?.lat ?? 0) - props.center.lat) > 0.0012 ||
      Math.abs((interactiveStartPoint?.lng ?? 0) - props.center.lng) > 0.0012);

  const isInteractiveOrigin = movedFromExternalOrigin || movedEnoughFromInteractiveStart;
  const effectiveSecondaryPoint =
    props.secondaryPoint ||
    (movedFromExternalOrigin && props.originPoint
      ? props.originPoint
      : movedEnoughFromInteractiveStart && interactiveStartPoint
      ? interactiveStartPoint
      : undefined);
  const secondaryPinRole: 'vendor' | 'origin' = props.secondaryPoint ? 'vendor' : 'origin';

  const hasRouteContext = Boolean(effectiveSecondaryPoint || props.riderPoint);

  // Keep Google Maps' full-city green TrafficLayer OFF by default so maps stay clean like Google Maps A->B view;
  // only the active A->B route displays live traffic colors unless the user toggles citywide overlay ON.
  const [trafficEnabled, setTrafficEnabled] = useState<boolean>(false);

  const [directionsOpen, setDirectionsOpen] = useState<boolean>(false);
  const [routeSummary, setRouteSummary] = useState<LiveRouteTrafficSummary | null>(null);
  const initialMapLangRef = useRef<Lang>(props.lang);

  const handleRouteSummaryUpdate = (summary: LiveRouteTrafficSummary | null) => {
    setRouteSummary(summary);
    props.onRouteSummary?.(summary);
  };

  useEffect(() => {
    if (!effectiveApiKey || isGoogleMapsBlockedInSession(effectiveApiKey)) {
      setUseFallback(true);
      return;
    }
    const handleAuthFailure = () => {
      setGoogleMapsBlockedInSession(true, 'auth', effectiveApiKey);
      setUseFallback(true);
      setPositioningNote(
        props.lang === 'bn'
          ? '⚠️ গুগল ম্যাপস লোড হয়নি বা এপিআই রেস্ট্রিকশন সমস্যা — ফ্রি OpenStreetMap চালু হয়েছে'
          : '⚠️ Google Maps auth/loading error detected — switched to free interactive OpenStreetMap.'
      );
    };
    window.addEventListener('gm_authFailure', handleAuthFailure);

    const handleQuotaExceeded = () => {
      setGoogleMapsBlockedInSession(true, 'quota', effectiveApiKey);
      setUseFallback(true);
      setPositioningNote(
        props.lang === 'bn'
          ? '⚠️ গুগল ম্যাপস দৈনিক কোটা পূর্ণ হয়েছে — ফ্রি OpenStreetMap চালু হয়েছে'
          : '⚠️ Google Maps quota reached — switched to unlimited free OpenStreetMap.'
      );
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);

    const timer = setTimeout(() => {
      if (typeof window !== 'undefined' && !(window as any).google?.maps && !useFallback) {
        setUseFallback(true);
      }
    }, 5000);

    return () => {
      window.removeEventListener('gm_authFailure', handleAuthFailure);
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
      clearTimeout(timer);
    };
  }, [effectiveApiKey, props.lang, useFallback]);

  const handleSelectLocation = (coords: {
    lat: number;
    lng: number;
    areaName?: string;
    displayName?: string;
  }) => {
    setActiveMethod('pin');
    setPositioningNote(
      props.lang === 'bn'
        ? `📍 ম্যাপ পিন: ${coords.areaName || 'নির্বাচিত স্থান'} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        : `📍 Location Pin: ${coords.areaName || 'Selected point'} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
    );
    props.onSelectLocation?.(coords);
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setPositioningNote(
        props.lang === 'bn' ? 'ব্রাউজারে GPS সাপোর্ট নেই' : 'Geolocation not supported in browser'
      );
      return;
    }
    setDetecting(true);
    setPositioningNote(
      props.lang === 'bn' ? 'স্যাটেলাইট জিপিএস সিগন্যাল খোঁজা হচ্ছে...' : 'Acquiring GPS / GNSS satellite signal...'
    );
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetecting(false);
        setActiveMethod('gps');
        const acc = Math.round(pos.coords.accuracy);
        setPositioningNote(
          props.lang === 'bn'
            ? `🛰️ GPS / GNSS স্যাটেলাইট লক (নির্ভুলতা: ±${acc} মি)`
            : `🛰️ GPS / GNSS Satellite Locked (accuracy: ±${acc}m)`
        );
        props.onSelectLocation?.({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setDetecting(false);
        setPositioningNote(
          props.lang === 'bn'
            ? 'জিপিএস সিগন্যাল পাওয়া যায়নি, ডিফল্ট লোকেশন সক্রিয়'
            : 'Satellite fix timed out, falling back to default location'
        );
        props.onSelectLocation?.({
          lat: 23.7949,
          lng: 90.4144,
          areaName: 'Gulshan 2',
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleDetectWifiOrCell = () => {
    if (!navigator.geolocation) {
      setPositioningNote(
        props.lang === 'bn' ? 'ব্রাউজারে নেটওয়ার্ক লোকেশন সাপোর্ট নেই' : 'Network location not supported'
      );
      return;
    }
    setDetecting(true);
    setPositioningNote(
      props.lang === 'bn'
        ? 'ওয়াইফাই / মোবাইল টাওয়ার অবস্থান যাচাই হচ্ছে...'
        : 'Estimating location via Wi-Fi / Cell tower...'
    );
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetecting(false);
        setActiveMethod('wifi');
        const acc = Math.round(pos.coords.accuracy);
        setPositioningNote(
          props.lang === 'bn'
            ? `📶 ওয়াইফাই / সেলুলার টাওয়ার অবস্থান (±${acc} মি)`
            : `📶 Wi-Fi / Cell Tower Network Estimated (±${acc}m)`
        );
        props.onSelectLocation?.({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setDetecting(false);
        setPositioningNote(
          props.lang === 'bn'
            ? 'নেটওয়ার্ক পজিশনিং ব্যর্থ, ম্যাপ পিন দিয়ে নির্বাচন করুন'
            : 'Network estimate unavailable, please drag map pin'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleMapsCrashOrAuthFailure = () => {
    setGoogleMapsBlockedInSession(true, 'auth', effectiveApiKey);
    setPreferredMapMode('osm');
    setUseFallback(true);
    setPositioningNote(
      props.lang === 'bn'
        ? '⚠️ গুগল ম্যাপস লোড হয়নি বা এপিআই কী চালু নেই — ফ্রি OpenStreetMap চালু হয়েছে'
        : '⚠️ Google Maps failed to authenticate/activate — switched safely to OpenStreetMap.'
    );
  };

  const mapContent =
    !effectiveApiKey || useFallback ? (
      <FallbackDhakaMap
        lang={props.lang}
        center={props.center}
        markerLabel={props.markerLabel}
        pinType={props.pinType}
        userName={props.userName}
        restaurantName={props.restaurantName}
        secondaryPoint={effectiveSecondaryPoint}
        secondaryPinRole={secondaryPinRole}
        riderPoint={props.riderPoint}
        riderTarget={props.riderTarget}
        vehicleMode={selectedVehicleMode}
        animateRiderVehicle={props.animateRiderVehicle}
        cruiseRiderAlongRoute={props.cruiseRiderAlongRoute}
        onVehicleProgressChange={props.onVehicleProgressChange}
        liveDistanceKm={props.liveDistanceKm}
        liveEtaMinutes={props.liveEtaMinutes}
        trackingStatus={props.trackingStatus}
        customerTrail={props.customerTrail}
        customerHeadingDeg={props.customerHeadingDeg}
        telemetryBadgeClassName={props.telemetryBadgeClassName}
        followControlsClassName={props.followControlsClassName}
        extraRiders={props.extraRiders}
        onSelectRiderPin={props.onSelectRiderPin}
        riderZones={props.riderZones}
        showRiderZones={props.showRiderZones}
        selectedZoneCode={props.selectedZoneCode}
        onSelectZoneOverlay={props.onSelectZoneOverlay}
        editableZoneCode={props.editableZoneCode}
        onMoveEditableZone={props.onMoveEditableZone}
        nearbyRestaurants={props.nearbyRestaurants}
        selectedRestaurantId={props.selectedRestaurantId}
        onSelectRestaurantPin={props.onSelectRestaurantPin}
        showPinLabels={props.showPinLabels}
        fitMode={props.fitMode}
        hideUserMarker={props.hideUserMarker}
        hidePositioningControls={props.hidePositioningControls}
        interactive={props.interactive}
        onQuickGps={props.onQuickGps}
        locatingGps={props.locatingGps}
        showTraffic={trafficEnabled}
        routeSummary={routeSummary}
        onRouteSummary={handleRouteSummaryUpdate}
        heightClass={props.heightClass}
        onViewportCenterChange={props.onViewportCenterChange}
        onSelectLocation={handleSelectLocation}
      />
    ) : (
      <GoogleMapErrorBoundary onCrash={handleMapsCrashOrAuthFailure}>
        <APIProvider
          apiKey={effectiveApiKey}
          language={initialMapLangRef.current}
          region="BD"
          libraries={GOOGLE_MAP_LIBRARIES}
          onError={handleMapsCrashOrAuthFailure}
        >
          <GoogleMapInner
            lang={props.lang}
            center={props.center}
            markerLabel={props.markerLabel}
            pinType={props.pinType}
            userName={props.userName}
            restaurantName={props.restaurantName}
            secondaryPoint={effectiveSecondaryPoint}
            secondaryPinRole={secondaryPinRole}
            riderPoint={props.riderPoint}
            riderTarget={props.riderTarget}
            vehicleMode={selectedVehicleMode}
            animateRiderVehicle={props.animateRiderVehicle}
            cruiseRiderAlongRoute={props.cruiseRiderAlongRoute}
            onVehicleProgressChange={props.onVehicleProgressChange}
            liveDistanceKm={props.liveDistanceKm}
            liveEtaMinutes={props.liveEtaMinutes}
            trackingStatus={props.trackingStatus}
            customerTrail={props.customerTrail}
            customerHeadingDeg={props.customerHeadingDeg}
            telemetryBadgeClassName={props.telemetryBadgeClassName}
            followControlsClassName={props.followControlsClassName}
            extraRiders={props.extraRiders}
            onSelectRiderPin={props.onSelectRiderPin}
            riderZones={props.riderZones}
            showRiderZones={props.showRiderZones}
            selectedZoneCode={props.selectedZoneCode}
            onSelectZoneOverlay={props.onSelectZoneOverlay}
            editableZoneCode={props.editableZoneCode}
            onMoveEditableZone={props.onMoveEditableZone}
            nearbyRestaurants={props.nearbyRestaurants}
            selectedRestaurantId={props.selectedRestaurantId}
            onSelectRestaurantPin={props.onSelectRestaurantPin}
            showPinLabels={props.showPinLabels}
            fitMode={props.fitMode}
            hideUserMarker={props.hideUserMarker}
            hidePositioningControls={props.hidePositioningControls}
            interactive={props.interactive}
            onQuickGps={props.onQuickGps}
            locatingGps={props.locatingGps}
            showTraffic={trafficEnabled}
            routeSummary={routeSummary}
            onRouteSummary={handleRouteSummaryUpdate}
            heightClass={props.heightClass}
            onViewportCenterChange={props.onViewportCenterChange}
            onSelectLocation={handleSelectLocation}
          />
        </APIProvider>
      </GoogleMapErrorBoundary>
    );

  const fallbackRouteTelemetry = computeMapRouteTelemetry({
    center: props.center,
    secondaryPoint: effectiveSecondaryPoint,
    riderPoint: props.riderPoint,
    riderTarget: props.riderTarget,
    status: props.trackingStatus,
    liveDistanceKm: props.liveDistanceKm,
    liveEtaMinutes: props.liveEtaMinutes,
    vehicleMode: selectedVehicleMode,
  });

  const summaryDistanceKm =
    routeSummary && routeSummary.distanceKm > 0
      ? routeSummary.distanceKm
      : fallbackRouteTelemetry?.distanceKm;
  const summaryEtaMin =
    routeSummary && routeSummary.etaMinutes > 0
      ? routeSummary.etaMinutes
      : fallbackRouteTelemetry?.etaMinutes;

  const navOriginLat = props.riderPoint
    ? props.riderPoint.lat
    : effectiveSecondaryPoint?.lat;
  const navOriginLng = props.riderPoint
    ? props.riderPoint.lng
    : effectiveSecondaryPoint?.lng;
  const navDestLat = props.riderPoint
    ? (props.riderTarget?.lat ?? props.center.lat)
    : props.center.lat;
  const navDestLng = props.riderPoint
    ? (props.riderTarget?.lng ?? props.center.lng)
    : props.center.lng;
  const navGoogleMode =
    selectedVehicleMode === 'bicycle'
      ? 'bicycling'
      : selectedVehicleMode === 'walking'
      ? 'walking'
      : 'driving';
  const googleMapsDirUrl =
    typeof navOriginLat === 'number' && typeof navOriginLng === 'number'
      ? `https://www.google.com/maps/dir/?api=1&origin=${navOriginLat},${navOriginLng}&destination=${navDestLat},${navDestLng}&travelmode=${navGoogleMode}`
      : `https://www.google.com/maps/dir/?api=1&destination=${navDestLat},${navDestLng}&travelmode=${navGoogleMode}`;

  const activeVehicleMeta = getDeliveryVehicleMeta(selectedVehicleMode);
  const selectableVehicles = DELIVERY_VEHICLE_MODES.filter((v) => v.mode !== 'walking');
  const shouldShowDirectionsPanel =
    props.showDirectionsSummary !== false && hasRouteContext;

  const canSwapAbRoute = Boolean(
    props.onSwapInteractiveRoute ||
      (isInteractiveOrigin && effectiveSecondaryPoint && props.onSelectLocation)
  );

  const handleSwapAbRoute = () => {
    if (props.onSwapInteractiveRoute) {
      props.onSwapInteractiveRoute();
      return;
    }
    if (!effectiveSecondaryPoint || !props.onSelectLocation) return;
    const prevDest = {
      lat: props.center.lat,
      lng: props.center.lng,
      label: props.markerLabel || (props.lang === 'bn' ? 'শুরু' : 'Your location'),
    };
    const prevStart = { ...effectiveSecondaryPoint };
    setInteractiveStartPoint(prevDest);
    props.onSelectLocation({
      lat: prevStart.lat,
      lng: prevStart.lng,
      areaName: prevStart.label,
    });
  };

  const abOriginLabel = props.riderPoint
    ? props.riderPoint.label
    : effectiveSecondaryPoint?.label || (props.lang === 'bn' ? 'শুরুর স্থান' : 'Your location');
  const abDestLabel =
    props.markerLabel ||
    (props.lang === 'bn'
      ? `গন্তব্য (${props.center.lat.toFixed(4)}, ${props.center.lng.toFixed(4)})`
      : `Destination (${props.center.lat.toFixed(4)}, ${props.center.lng.toFixed(4)})`);

  const interactiveAbBar = props.showDirectionsSummary !== false && hasRouteContext ? (
    <div
      data-testid="interactive-ab-bar"
      className="mb-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 shadow-xs flex items-center justify-between gap-2 text-xs"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1A73E8] ring-4 ring-[#3B82F6]/20 shrink-0" />
          <span className="text-[11px] font-semibold text-neutral-500 shrink-0">
            {props.lang === 'bn' ? 'শুরু:' : 'From:'}
          </span>
          <span className="font-bold text-[#2E3138] truncate">{abOriginLabel}</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-[#DC2626] shrink-0 -ml-0.5" />
          <span className="text-[11px] font-semibold text-neutral-500 shrink-0">
            {props.lang === 'bn' ? 'গন্তব্য:' : 'To:'}
          </span>
          <span className="font-bold text-[#2E3138] truncate">{abDestLabel}</span>
        </div>
      </div>
      {(canSwapAbRoute || (isInteractiveOrigin && props.interactive)) && (
        <div className="flex items-center gap-1.5 shrink-0">
          {canSwapAbRoute && (
            <button
              type="button"
              data-testid="swap-ab-route-btn"
              onClick={handleSwapAbRoute}
              title={props.lang === 'bn' ? 'শুরু ও গন্তব্য অদলবদল' : 'Swap origin and destination'}
              className="p-1.5 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#1A73E8] hover:text-[#1A73E8] text-neutral-600 transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          )}
          {isInteractiveOrigin && props.interactive && (
            <button
              type="button"
              onClick={() => {
                if (props.onClearInteractiveRoute) {
                  props.onClearInteractiveRoute();
                } else {
                  setInteractiveStartPoint({
                    lat: props.center.lat,
                    lng: props.center.lng,
                    label: props.markerLabel || (props.lang === 'bn' ? 'শুরু' : 'Your location'),
                  });
                }
              }}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-[11px] font-bold text-[#E21B70]"
            >
              {props.lang === 'bn' ? 'রিসেট' : 'Set Start'}
            </button>
          )}
        </div>
      )}
    </div>
  ) : null;

  const directionsPanel = shouldShowDirectionsPanel ? (
    <div
      data-testid="live-directions-panel"
      className="mt-2.5 rounded-xl border border-neutral-200 bg-white p-3 space-y-2.5 text-xs shadow-xs"
    >
      {/* Clean Google Maps–Style Vehicle Mode Tabs + Traffic Toggle */}
      {(props.showVehicleSelector ?? true) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-neutral-100">
          <div
            role="group"
            aria-label={props.lang === 'bn' ? 'ডেলিভারি বাহন নির্বাচন' : 'Select vehicle mode'}
            data-testid="vehicle-mode-selector"
            className="flex flex-wrap items-center gap-1"
          >
            {selectableVehicles.map((vm) => {
              const isSelected = selectedVehicleMode === vm.mode;
              const isAssigned = props.riderVehicleType
                ? normalizeDeliveryVehicleMode(props.riderVehicleType) === vm.mode
                : false;
              return (
                <button
                  key={vm.mode}
                  type="button"
                  data-testid={`vehicle-mode-${vm.mode}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedVehicleMode(vm.mode)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold transition-all ${
                    isSelected
                      ? 'bg-[#2E3138] border-[#2E3138] text-white shadow-xs'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-[#E21B70] hover:text-[#E21B70]'
                  }`}
                >
                  <VehicleModeIcon mode={vm.mode} className="w-3.5 h-3.5 shrink-0" />
                  <span>{props.lang === 'bn' ? vm.labelBn : vm.labelEn}</span>
                  {isAssigned && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected ? 'bg-emerald-400' : 'bg-emerald-600'
                      }`}
                      title={props.lang === 'bn' ? 'রাইডারের বাহন' : 'Rider vehicle'}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {movedEnoughFromInteractiveStart && (
            <button
              type="button"
              onClick={() =>
                setInteractiveStartPoint({
                  lat: props.center.lat,
                  lng: props.center.lng,
                  label: props.markerLabel || (props.lang === 'bn' ? 'শুরু' : 'Start'),
                })
              }
              className="px-2.5 py-1 rounded-full border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-[10px] font-bold text-[#E21B70]"
            >
              {props.lang === 'bn' ? 'শুরুর স্থান সেট করুন' : 'Set New Start'}
            </button>
          )}
        </div>
      )}

      {/* Single Focused Distance, ETA, Traffic Severity & Quick Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {(() => {
            const sev = routeSummary?.trafficSeverity;
            const colors = getTrafficBadgeClasses(sev);
            return (
              <span
                data-testid="live-traffic-severity"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${colors.pill}`}
              >
                {sev === 'heavy' ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <span className={`w-2 h-2 rounded-full ${colors.dot}`} />
                )}
                <span>
                  {routeSummary
                    ? props.lang === 'bn'
                      ? routeSummary.trafficLabelBn
                      : routeSummary.trafficLabelEn
                    : props.lang === 'bn'
                    ? 'লাইভ ট্রাফিক হিসাব হচ্ছে...'
                    : 'Calculating live route...'}
                </span>
              </span>
            );
          })()}

          {typeof summaryDistanceKm === 'number' && typeof summaryEtaMin === 'number' && (
            <span
              data-testid="live-route-distance-eta-pill"
              className="font-extrabold text-[#2E3138] tabular-nums"
            >
              {summaryDistanceKm.toFixed(1)} {props.lang === 'bn' ? 'কিমি' : 'km'} · ~
              {formatDurationEstimate(summaryEtaMin, props.lang)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!useFallback && effectiveApiKey && (
            <button
              type="button"
              data-testid="map-traffic-toggle"
              onClick={() => setTrafficEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                trafficEnabled
                  ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                  : 'bg-white border-neutral-200 text-neutral-700 hover:border-[#1A73E8]'
              }`}
            >
              <Layers className="w-3 h-3 shrink-0" />
              <span>
                {trafficEnabled
                  ? props.lang === 'bn'
                    ? 'সব রাস্তার ট্রাফিক: চালু'
                    : 'All-Road Traffic: ON'
                  : props.lang === 'bn'
                  ? 'সব রাস্তার ট্রাফিক: বন্ধ'
                  : 'All-Road Traffic: OFF'}
              </span>
            </button>
          )}

          <a
            href={googleMapsDirUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-[#E21B70] text-[11px] font-semibold"
          >
            <Navigation className="w-3 h-3 shrink-0" />
            <span>{props.lang === 'bn' ? 'Google Maps' : 'Open Maps'}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>

          <button
            type="button"
            data-testid="toggle-directions-steps"
            onClick={() => setDirectionsOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-neutral-300 text-neutral-700 text-[11px] font-semibold"
          >
            <span>
              {props.lang === 'bn'
                ? `ডিরেকশন (${routeSummary?.steps.length ?? 0})`
                : `Directions (${routeSummary?.steps.length ?? 0})`}
            </span>
            {directionsOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Compact Traffic Legend & Mode Guidance */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600">
        <span>
          {routeSummary
            ? props.lang === 'bn'
              ? routeSummary.jamAreasTextBn
              : routeSummary.jamAreasTextEn
            : props.lang === 'bn'
            ? 'রাস্তার লাইভ যানজট ও দূরত্ব যাচাই হচ্ছে'
            : 'Checking live street speed & route path'}
        </span>
        <div className="flex items-center gap-2.5 text-[10px] font-semibold text-neutral-600">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-1 rounded-full bg-[#1A73E8]" />
            {props.lang === 'bn' ? 'স্বাভাবিক' : 'Clear'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-1 rounded-full bg-[#F59E0B]" />
            {props.lang === 'bn' ? 'ধীরগতি' : 'Slow'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-1 rounded-full bg-[#DC2626]" />
            {props.lang === 'bn' ? 'জ্যাম (লাল)' : 'Jam (Red)'}
          </span>
        </div>
      </div>

      {activeVehicleMeta.isBetaRoute && (
        <p className="text-[10px] text-neutral-500">
          {props.lang === 'bn'
            ? 'নোট: সাইকেল ও বাইক রুট বিটা পর্যায়ে রয়েছে — কিছু রাস্তায় আলাদা লেন নাও থাকতে পারে।'
            : 'Note: Bicycling & two-wheel routes are in beta; always follow local road lanes.'}
        </p>
      )}

      {directionsOpen && routeSummary && routeSummary.steps.length > 0 && (
        <ol className="max-h-40 overflow-y-auto space-y-1.5 pt-2 border-t border-neutral-100 pr-1">
          {routeSummary.steps.map((step, idx) => (
            <li
              key={`${idx}-${step.instruction.slice(0, 16)}`}
              className="flex items-start justify-between gap-2 bg-neutral-50 border border-neutral-200/70 rounded-lg px-2.5 py-1.5"
            >
              <div className="flex items-start gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#FFF0F6] text-[#E21B70] text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex items-start gap-1.5">
                  <CornerUpRight className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                  <span className="text-[11px] font-medium text-[#2E3138] leading-snug">
                    {step.instruction}
                  </span>
                </div>
              </div>
              {step.distanceMeters > 0 && (
                <span className="text-[10px] font-bold text-neutral-500 tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                  {formatDirectionStepDistance(step.distanceMeters, props.lang)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  ) : null;

  if (!props.interactive || props.hidePositioningControls) {
    const fillsContainer =
      Boolean(props.heightClass) &&
      (props.heightClass!.includes('h-full') ||
        props.heightClass!.includes('dvh') ||
        props.heightClass!.includes('vh'));
    return (
      <div className={fillsContainer ? 'w-full h-full' : undefined}>
        {interactiveAbBar}
        {mapContent}
        {directionsPanel}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {interactiveAbBar}
      {mapContent}
      {directionsPanel}

      {/* Clean Single-Row Positioning Controls & Expandable 5-Method Guide */}
      <div className="rounded-xl border border-neutral-200 bg-neutral-50/90 px-3 py-2 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {effectiveApiKey && (
              <button
                type="button"
                onClick={() => {
                  const nextFallback = !useFallback;
                  if (!nextFallback) {
                    setGoogleMapsBlockedInSession(false);
                    setPreferredMapMode('google');
                  } else {
                    setPreferredMapMode('osm');
                  }
                  setUseFallback(nextFallback);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold text-[11px] bg-white border-neutral-200 hover:border-[#E21B70] text-[#E21B70]"
                title="Switch between Google Maps and Free OpenStreetMap"
              >
                <span>
                  {useFallback
                    ? props.lang === 'bn'
                      ? '🗺️ গুগল ম্যাপস চেষ্টা করুন'
                      : '🗺️ Try Google Maps'
                    : props.lang === 'bn'
                    ? '🌍 ফ্রি OpenStreetMap'
                    : '🌍 Free OpenStreetMap'}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={detecting}
              onClick={handleDetectGps}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold text-[11px] transition-colors disabled:opacity-50 ${
                activeMethod === 'gps'
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-neutral-200 hover:border-emerald-500 text-neutral-700'
              }`}
              title="GPS / GNSS Satellite Positioning"
            >
              <Satellite className="w-3 h-3 shrink-0" />
              <span>{props.lang === 'bn' ? 'GPS' : 'GPS'}</span>
            </button>

            <button
              type="button"
              disabled={detecting}
              onClick={handleDetectWifiOrCell}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold text-[11px] transition-colors disabled:opacity-50 ${
                activeMethod === 'wifi' || activeMethod === 'cell_tower'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-neutral-200 hover:border-blue-500 text-neutral-700'
              }`}
              title="Wi-Fi / Cell Tower Positioning"
            >
              <Wifi className="w-3 h-3 shrink-0" />
              <span>{props.lang === 'bn' ? 'ওয়াইফাই / সেল' : 'Wi-Fi / Cell'}</span>
            </button>

            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] text-neutral-500">
              <MapPin className="w-3 h-3 text-[#E21B70] shrink-0" />
              <span>
                {activeMethod === 'gps'
                  ? 'GPS/GNSS'
                  : activeMethod === 'wifi'
                  ? 'Wi-Fi'
                  : activeMethod === 'cell_tower'
                  ? 'Cell Tower'
                  : activeMethod === 'pin'
                  ? 'Location Pin'
                  : effectiveApiKey && !useFallback
                  ? 'Google Maps'
                  : 'Map Pin'}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-neutral-200/60 text-neutral-600 hover:text-[#2E3138] text-[11px] font-medium transition-colors"
            title="View all 5 location positioning methods"
          >
            <Info className="w-3 h-3 shrink-0 text-[#E21B70]" />
            <span>{props.lang === 'bn' ? 'লোকেশন পদ্ধতি' : 'Methods Guide'}</span>
            {showGuide ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
          </button>
        </div>

        {/* Live status feedback line */}
        {positioningNote && (
          <p className="text-[11px] text-neutral-700 font-medium flex items-center gap-1.5 pt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E21B70] shrink-0" />
            <span>{positioningNote}</span>
          </p>
        )}

        {/* Expandable Location Positioning Methods Details (Exact User Specifications) */}
        {showGuide && (
          <div className="pt-2 border-t border-neutral-200 space-y-1.5 text-[11px] text-neutral-700 bg-white rounded-lg p-2.5">
            <p className="font-bold text-[#2E3138] text-xs">
              {props.lang === 'bn' ? 'সিস্টেমের ৫টি লোকেশন ও পজিশনিং পদ্ধতি:' : '5 Integrated Location Positioning Mechanisms:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] leading-relaxed">
              <div className="p-1.5 rounded bg-emerald-50/70 border border-emerald-200">
                <p className="font-bold text-emerald-800 flex items-center gap-1">
                  <Satellite className="w-3 h-3 shrink-0" />
                  <span>GPS / GNSS (স্যাটেলাইট)</span>
                </p>
                <p className="text-neutral-600">
                  {props.lang === 'bn'
                    ? 'স্যাটেলাইট থেকে আপনার বর্তমান অবস্থান ও latitude-longitude নির্ণয় করে।'
                    : 'Determines precise geographical latitude & longitude directly from global satellites.'}
                </p>
              </div>

              <div className="p-1.5 rounded bg-pink-50/70 border border-pink-200">
                <p className="font-bold text-[#E21B70] flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>Google Maps Platform</span>
                </p>
                <p className="text-neutral-600">
                  {props.lang === 'bn'
                    ? 'অনেক ক্ষেত্রে ম্যাপ দেখানো, রাস্তা, লোকেশন ও address selection-এর জন্য Google Maps services ব্যবহার করে।'
                    : 'Renders map views, driving roads, place search, and reverse geocoding services.'}
                </p>
              </div>

              <div className="p-1.5 rounded bg-blue-50/70 border border-blue-200">
                <p className="font-bold text-blue-800 flex items-center gap-1">
                  <Wifi className="w-3 h-3 shrink-0" />
                  <span>Wi-Fi positioning</span>
                </p>
                <p className="text-neutral-600">
                  {props.lang === 'bn'
                    ? 'আশেপাশের Wi-Fi নেটওয়ার্ক থেকে location estimate করতে পারে।'
                    : 'Estimates indoor and urban location by triangulating nearby Wi-Fi network signals.'}
                </p>
              </div>

              <div className="p-1.5 rounded bg-amber-50/70 border border-amber-200">
                <p className="font-bold text-amber-800 flex items-center gap-1">
                  <Radio className="w-3 h-3 shrink-0" />
                  <span>Cell tower (Mobile network)</span>
                </p>
                <p className="text-neutral-600">
                  {props.lang === 'bn'
                    ? 'মোবাইল নেটওয়ার্কের tower থেকেও আনুমানিক অবস্থান শনাক্ত করা সম্ভব।'
                    : 'Detects coarse geographic location from cellular carrier base-station towers.'}
                </p>
              </div>
            </div>

            <div className="p-1.5 rounded bg-neutral-100 border border-neutral-300">
              <p className="font-bold text-neutral-800 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#E21B70] shrink-0" />
                <span>Location pin (ম্যাপ পিন)</span>
              </p>
              <p className="text-neutral-600">
                {props.lang === 'bn'
                  ? 'গ্রাহক নিজে ম্যাপে pin সরিয়ে delivery address নির্ধারণ করতে পারেন।'
                  : 'Customer can manually drag or tap the pin on the map to accurately pinpoint delivery doorstep.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
