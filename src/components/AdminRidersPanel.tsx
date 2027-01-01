import React, { useMemo, useState } from 'react';
import {
  Bike,
  Camera,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  LayoutGrid,
  List,
  LocateFixed,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Store,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { compressImageFileToDataUrl } from '../lib/image-upload';
import { BANGLADESH_AREAS, DHAKA_DELIVERY_ZONES } from '../lib/i18n';
import {
  buildAdminRiderDirectoryRows,
  computeAdminRiderFleetSummary,
  filterAdminRiderDirectoryRows,
  type AdminRiderAvailabilityFilter,
  type AdminRiderDirectoryRow,
  type AdminRiderStatusFilter,
} from '../lib/admin-rider-utils';
import {
  buildRiderAssignedAreaOverlay,
  DHAKA_ZONE_PRESETS,
  formatBdt,
  VEHICLE_TYPE_PRESET_OPTIONS,
  type DeliveryFinancialConfig,
} from '../lib/marketplace-logic';
import {
  computeBearingDegrees,
  getCompassDirectionMeta,
  shouldCruiseRiderAlongRoute,
} from '../lib/rider-motion';
import { resolveCustomerDropoffTarget } from '../lib/customer-location';
import { DhakaMapPicker, type RiderZoneMapOverlay } from './DhakaMapPicker';
import {
  formatRelativeGpsPing,
  getRiderActiveStatusMeta,
  RiderAvatarBadge,
} from './RiderAvatarBadge';
import { SelectWithCustom } from './SelectWithCustom';
import type {
  DhakaZoneCoverageItem,
  Lang,
  OrderRecord,
  Restaurant,
  RiderRecord,
} from '../types/marketplace';

interface AdminRidersPanelProps {
  lang: Lang;
  mapsApiKey?: string;
  riders: RiderRecord[];
  orders: OrderRecord[];
  restaurants: Restaurant[];
  dhakaZoneCoverage: DhakaZoneCoverageItem[];
  deliveryFinancialConfig: DeliveryFinancialConfig;
  adminZoneOverlays: RiderZoneMapOverlay[];
  selectedRiderId: number | null;
  onSelectRiderId: (id: number | null) => void;
  onUpdateRider: (r: RiderRecord, patch: Record<string, unknown>) => Promise<void>;
  onOrderOverride: (orderId: number, patch: Record<string, unknown>) => Promise<void>;
  onTrackOrder?: (orderId: number) => void;
  onOpenCreateRider: () => void;
  onOpenEditRider: (r: RiderRecord) => void;
  onDeleteRider: (r: RiderRecord) => void;
  onOpenSettleModal: (r: RiderRecord) => void;
  onRefresh: () => void;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminRidersPanel({
  lang,
  mapsApiKey = '',
  riders,
  orders,
  restaurants,
  dhakaZoneCoverage,
  deliveryFinancialConfig,
  adminZoneOverlays,
  selectedRiderId,
  onSelectRiderId,
  onUpdateRider,
  onOrderOverride,
  onTrackOrder,
  onOpenCreateRider,
  onOpenEditRider,
  onDeleteRider,
  onOpenSettleModal,
  onRefresh,
  onFeedback,
  onError,
}: AdminRidersPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdminRiderStatusFilter>('all');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AdminRiderAvailabilityFilter>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');

  const [riderMapTool, setRiderMapTool] = useState<'track' | 'area' | 'gps'>('track');
  const [pendingZoneDrafts, setPendingZoneDrafts] = useState<Record<number, string>>({});
  const [riderEditZones, setRiderEditZones] = useState<Record<number, string>>({});
  const [riderEditVehicles, setRiderEditVehicles] = useState<Record<number, string>>({});
  const [dispatchOrderByRider, setDispatchOrderByRider] = useState<Record<number, string>>({});
  const [customRiderMoveArea, setCustomRiderMoveArea] = useState('');
  const [showCustomRiderMove, setShowCustomRiderMove] = useState(false);
  const [savingAdminRiderArea, setSavingAdminRiderArea] = useState(false);
  const [adminRiderAreaDraft, setAdminRiderAreaDraft] = useState<{
    riderUid: string;
    areaName: string;
    areaNameBn: string;
    lat: number;
    lng: number;
    radiusMeters: number;
  } | null>(null);

  const [liveMapTelemetry, setLiveMapTelemetry] = useState<{
    progress01: number;
    isMoving: boolean;
    speedKmh: number;
    bearingDeg: number;
  } | null>(null);

  const [copiedRiderId, setCopiedRiderId] = useState<string | null>(null);
  const [detailRiderId, setDetailRiderId] = useState<number | null>(null);
  const [contactModalRider, setContactModalRider] = useState<AdminRiderDirectoryRow | null>(null);
  const [contactTitle, setContactTitle] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingContactMsg, setSendingContactMsg] = useState(false);
  const [uploadingRiderPhoto, setUploadingRiderPhoto] = useState(false);

  const directoryRows = useMemo(
    () => buildAdminRiderDirectoryRows(riders, orders, restaurants),
    [riders, orders, restaurants]
  );

  const summary = useMemo(
    () => computeAdminRiderFleetSummary(directoryRows),
    [directoryRows]
  );

  const filteredRows = useMemo(
    () =>
      filterAdminRiderDirectoryRows(directoryRows, {
        search: searchQuery,
        status: statusFilter,
        availability: availabilityFilter,
      }),
    [directoryRows, searchQuery, statusFilter, availabilityFilter]
  );

  const selectedRow = useMemo(
    () =>
      directoryRows.find((row) => row.rider.id === selectedRiderId) ||
      directoryRows[0] ||
      null,
    [directoryRows, selectedRiderId]
  );

  const detailRow = useMemo(
    () =>
      detailRiderId
        ? directoryRows.find((row) => row.rider.id === detailRiderId) || null
        : null,
    [directoryRows, detailRiderId]
  );

  const assignableOrders = useMemo(
    () => orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled'),
    [orders]
  );

  const pendingRows = useMemo(
    () => directoryRows.filter((row) => row.rider.status === 'pending'),
    [directoryRows]
  );

  const handleCopyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRiderId(key);
      onFeedback(
        lang === 'bn' ? `${label} কপি করা হয়েছে।` : `${label} copied to clipboard.`
      );
      window.setTimeout(() => {
        setCopiedRiderId((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      onError(lang === 'bn' ? 'কপি করা যায়নি।' : 'Could not copy to clipboard.');
    }
  };

  const openContactAlertModal = (row: AdminRiderDirectoryRow) => {
    setContactModalRider(row);
    setContactTitle(
      lang === 'bn'
        ? `অ্যাডমিন ডিসপ্যাচ বার্তা · ${row.rider.zone}`
        : `Admin Dispatch Update · ${row.rider.zone}`
    );
    setContactMessage('');
  };

  const handleSendRiderAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactModalRider || !contactMessage.trim()) return;
    setSendingContactMsg(true);
    try {
      await apiFetch(`/api/admin/riders/${contactModalRider.rider.id}/contact`, {
        method: 'POST',
        body: JSON.stringify({
          title: contactTitle.trim() || undefined,
          message: contactMessage.trim(),
        }),
      });
      onFeedback(
        lang === 'bn'
          ? `${contactModalRider.rider.fullName}-কে সরাসরি নোটিফিকেশন পাঠানো হয়েছে।`
          : `Live alert sent to ${contactModalRider.rider.fullName}.`
      );
      setContactModalRider(null);
      setContactMessage('');
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to send alert to rider');
    } finally {
      setSendingContactMsg(false);
    }
  };

  const focusRiderOnMap = (row: AdminRiderDirectoryRow, mode: 'track' | 'area' | 'gps' = 'track') => {
    onSelectRiderId(row.rider.id);
    setAdminRiderAreaDraft(null);
    setLiveMapTelemetry(null);
    setRiderMapTool(mode);
    document
      .getElementById('admin-riders-map-panel')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const selectedRider = selectedRow?.rider || null;
  const selectedActiveOrder = selectedRow?.activeOrder || null;

  return (
    <div className="space-y-6" data-testid="admin-riders-panel">
      {/* Fleet Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setAvailabilityFilter('all');
          }}
          className={`text-left rounded-2xl border p-4 transition-colors ${
            statusFilter === 'all' && availabilityFilter === 'all'
              ? 'border-[#E21B70] bg-[#FFF0F6]/50'
              : 'border-neutral-200 bg-white hover:border-[#E21B70]/50'
          }`}
        >
          <p className="text-xs text-neutral-500 font-medium">
            {lang === 'bn' ? 'মোট রাইডার' : 'All Riders'}
          </p>
          <p className="text-2xl font-extrabold text-[#2E3138] mt-1">{summary.total}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('approved');
            setAvailabilityFilter('online');
          }}
          className={`text-left rounded-2xl border p-4 transition-colors ${
            availabilityFilter === 'online'
              ? 'border-emerald-500 bg-emerald-50/70'
              : 'border-neutral-200 bg-white hover:border-emerald-300'
          }`}
        >
          <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{lang === 'bn' ? 'অনলাইন / সক্রিয়' : 'Online & Ready'}</span>
          </p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{summary.online}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setAvailabilityFilter('on_delivery');
          }}
          className={`text-left rounded-2xl border p-4 transition-colors ${
            availabilityFilter === 'on_delivery'
              ? 'border-[#E21B70] bg-[#FFF0F6]'
              : 'border-neutral-200 bg-white hover:border-[#E21B70]/50'
          }`}
        >
          <p className="text-xs text-[#E21B70] font-semibold">
            {lang === 'bn' ? 'ডেলিভারিতে আছেন' : 'On Active Delivery'}
          </p>
          <p className="text-2xl font-extrabold text-[#E21B70] mt-1">{summary.onDelivery}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('pending');
            setAvailabilityFilter('all');
          }}
          className={`text-left rounded-2xl border p-4 transition-colors ${
            statusFilter === 'pending'
              ? 'border-amber-500 bg-amber-50/70'
              : 'border-neutral-200 bg-white hover:border-amber-300'
          }`}
        >
          <p className="text-xs text-amber-700 font-semibold">
            {lang === 'bn' ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approval'}
          </p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{summary.pending}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('suspended');
            setAvailabilityFilter('all');
          }}
          className={`text-left rounded-2xl border p-4 transition-colors ${
            statusFilter === 'suspended'
              ? 'border-red-400 bg-red-50/70'
              : 'border-neutral-200 bg-white hover:border-red-300'
          }`}
        >
          <p className="text-xs text-red-600 font-semibold">
            {lang === 'bn' ? 'সাসপেন্ডেড' : 'Suspended'}
          </p>
          <p className="text-2xl font-extrabold text-red-600 mt-1">{summary.suspended}</p>
        </button>
      </div>

      {/* Pending Dhaka Rider Approval Queue */}
      {pendingRows.length > 0 && (
        <div
          data-testid="admin-pending-rider-queue"
          className="bg-white rounded-2xl border border-amber-300 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-sm text-[#2E3138]">
                {lang === 'bn'
                  ? `রাইডার আবেদন অনুমোদন কিউ (${pendingRows.length})`
                  : `Pending Rider Approval Queue (${pendingRows.length})`}
              </h2>
              <p className="text-[11px] text-neutral-500">
                {lang === 'bn'
                  ? 'নতুন রাইডাররা আবেদন করলে জোন যাচাই করে অ্যাপ্রুভ বা যোগাযোগ করুন।'
                  : 'Verify zone, contact applicant if needed, and approve to activate deliveries.'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingRows.map(({ rider: pr, contactLinks }) => {
              const chosenZone = pendingZoneDrafts[pr.id] ?? pr.zone;
              return (
                <div
                  key={pr.id}
                  data-testid={`pending-rider-card-${pr.id}`}
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <RiderAvatarBadge
                        name={pr.fullName}
                        avatarUrl={pr.avatarUrl}
                        status={pr.status}
                        isAvailable={pr.isAvailable}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-[#2E3138] truncate">{pr.fullName}</p>
                        <p className="text-neutral-600 truncate">
                          {pr.phone} · {pr.email}
                        </p>
                        <p className="text-[11px] text-neutral-500 truncate">
                          {pr.vehicleType} · NID: {pr.nidNumber || 'N/A'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {contactLinks.telHref && (
                        <a
                          href={contactLinks.telHref}
                          className="p-1.5 rounded-lg bg-white border border-neutral-200 text-emerald-700 hover:border-emerald-400"
                          title="Call applicant"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                        pending
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Approve zone for ${pr.fullName}`}
                      value={chosenZone}
                      onChange={(e) =>
                        setPendingZoneDrafts((prev) => ({
                          ...prev,
                          [pr.id]: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                    >
                      <option value={pr.zone}>{pr.zone}</option>
                      {DHAKA_ZONE_PRESETS.map((z) => (
                        <option key={z.code} value={z.label}>
                          {z.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRider(pr, {
                          status: 'approved',
                          isAvailable: true,
                          zone: chosenZone,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    >
                      {lang === 'bn' ? 'অ্যাপ্রুভ করুন' : 'Approve & Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRider(pr, {
                          status: 'suspended',
                          isAvailable: false,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-semibold"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Reject'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Fleet Tracking Map & Selected Rider Controls */}
      <div
        id="admin-riders-map-panel"
        className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
              <LocateFixed className="w-4 h-4 text-[#E21B70]" />
              <span>
                {lang === 'bn'
                  ? `সব রাইডারের লাইভ ট্র্যাকিং ম্যাপ ও ফ্লিট কন্ট্রোল (${riders.length})`
                  : `All Riders Live Tracking Map & Fleet Control (${riders.length})`}
              </span>
            </h2>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              {lang === 'bn'
                ? 'যেকোনো রাইডারের "লাইভ ট্র্যাক" বা ম্যাপ পিনে ক্লিক করে তাদের বর্তমান অবস্থান, দিকনির্দেশনা এবং যোগাযোগ অপশন দেখুন।'
                : 'Select any rider or tap a map pin to track live movement, heading direction, route, and direct contact.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreateRider}
              data-testid="admin-add-rider-btn"
              className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'নতুন রাইডার' : 'Add Rider'}</span>
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#E21B70]" />
              <span>{lang === 'bn' ? 'রিফ্রেশ GPS' : 'Refresh Live GPS'}</span>
            </button>
          </div>
        </div>

        {riders.length > 0 && selectedRow && selectedRider && (() => {
          const baseRiderOverlay = buildRiderAssignedAreaOverlay(
            selectedRider,
            deliveryFinancialConfig,
            dhakaZoneCoverage
          );
          const activeDraft =
            adminRiderAreaDraft && adminRiderAreaDraft.riderUid === selectedRider.uid
              ? adminRiderAreaDraft
              : {
                  riderUid: selectedRider.uid,
                  areaName: baseRiderOverlay.zoneName,
                  areaNameBn: baseRiderOverlay.zoneNameBn,
                  lat: baseRiderOverlay.lat,
                  lng: baseRiderOverlay.lng,
                  radiusMeters: baseRiderOverlay.radiusMeters,
                };
          const selectedRiderOverlay = {
            ...baseRiderOverlay,
            zoneName: activeDraft.areaName,
            zoneNameBn: activeDraft.areaNameBn,
            lat: activeDraft.lat,
            lng: activeDraft.lng,
            radiusMeters: activeDraft.radiusMeters,
          };
          const riderTabZones = [
            ...adminZoneOverlays.filter((z) => z.zoneCode !== selectedRiderOverlay.zoneCode),
            selectedRiderOverlay,
          ];
          const matchedAdminPresetZone = adminZoneOverlays.find(
            (z) =>
              `${z.zoneCode} — ${z.zoneName}`.toLowerCase() ===
                activeDraft.areaName.trim().toLowerCase() ||
              z.zoneName.toLowerCase() === activeDraft.areaName.trim().toLowerCase() ||
              z.zoneCode.toLowerCase() === activeDraft.areaName.trim().toLowerCase()
          );

          const targetRestaurant = selectedActiveOrder
            ? restaurants.find((rest) => rest.id === selectedActiveOrder.restaurantId) || null
            : null;
          const goingToKitchen =
            selectedActiveOrder?.status === 'rider_assigned' && Boolean(targetRestaurant);
          const activeCustomerDropoff = selectedActiveOrder
            ? resolveCustomerDropoffTarget(
                selectedActiveOrder,
                selectedActiveOrder.customerLiveLocation
              )
            : null;
          const trackCenter = activeCustomerDropoff
            ? {
                lat: activeCustomerDropoff.lat,
                lng: activeCustomerDropoff.lng,
              }
            : {
                lat: Number(selectedRider.currentLat) || BANGLADESH_AREAS[0].lat,
                lng: Number(selectedRider.currentLng) || BANGLADESH_AREAS[0].lng,
              };
          const trackTarget = selectedActiveOrder
            ? goingToKitchen && targetRestaurant
              ? { lat: targetRestaurant.lat, lng: targetRestaurant.lng }
              : activeCustomerDropoff
              ? {
                  lat: activeCustomerDropoff.lat,
                  lng: activeCustomerDropoff.lng,
                }
              : undefined
            : undefined;
          const fallbackBearing = trackTarget
            ? computeBearingDegrees(
                {
                  lat: Number(selectedRider.currentLat) || BANGLADESH_AREAS[0].lat,
                  lng: Number(selectedRider.currentLng) || BANGLADESH_AREAS[0].lng,
                },
                trackTarget
              )
            : 90;
          const dirMeta = getCompassDirectionMeta(
            liveMapTelemetry?.bearingDeg ?? fallbackBearing
          );

          return (
            <div className="space-y-3">
              {/* Quick Rider Focus Selector */}
              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <span className="text-[11px] font-bold text-neutral-600 mr-1">
                  {lang === 'bn' ? 'ম্যাপে রাইডার:' : 'Track Rider:'}
                </span>
                {directoryRows.map((row) => (
                  <button
                    key={row.rider.id}
                    type="button"
                    onClick={() => focusRiderOnMap(row, riderMapTool)}
                    className={`pl-1 pr-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors inline-flex items-center gap-1.5 text-left max-w-full ${
                      row.rider.id === selectedRider.id
                        ? 'bg-[#E21B70] text-white border-[#E21B70]'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                    }`}
                  >
                    <RiderAvatarBadge
                      name={row.rider.fullName}
                      avatarUrl={row.rider.avatarUrl}
                      status={row.rider.status}
                      isAvailable={row.rider.isAvailable}
                      hasActiveOrder={Boolean(row.activeOrder)}
                      size="xs"
                    />
                    <span className="truncate">{row.rider.fullName}</span>
                    <span className="opacity-75 font-normal truncate hidden sm:inline">
                      ({row.rider.zone})
                    </span>
                  </button>
                ))}
              </div>

              {/* Selected Rider Live Focus & Contact Strip */}
              <div
                data-testid="admin-selected-rider-live-bar"
                className="p-3.5 rounded-xl bg-gradient-to-r from-[#FFF0F6] via-white to-emerald-50/70 border border-[#E21B70]/25 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setDetailRiderId(selectedRider.id)}
                    title={lang === 'bn' ? 'সম্পূর্ণ তথ্য দেখুন' : 'View full rider profile'}
                    className="shrink-0 cursor-pointer"
                  >
                    <RiderAvatarBadge
                      name={selectedRider.fullName}
                      avatarUrl={selectedRider.avatarUrl}
                      status={selectedRider.status}
                      isAvailable={selectedRider.isAvailable}
                      hasActiveOrder={Boolean(selectedActiveOrder)}
                      size="md"
                    />
                  </button>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailRiderId(selectedRider.id)}
                        className="font-extrabold text-sm text-[#2E3138] hover:text-[#E21B70] truncate cursor-pointer"
                      >
                        {selectedRider.fullName}
                      </button>
                      <span className="px-2 py-0.5 rounded bg-white border border-neutral-200 text-[11px] font-semibold text-neutral-700">
                        {selectedRider.vehicleType} · {selectedRider.zone}
                      </span>
                      {selectedActiveOrder ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                          {selectedActiveOrder.orderNumber} · {dirMeta.arrow}{' '}
                          {lang === 'bn' ? dirMeta.labelBn : dirMeta.labelEn}
                        </span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          selectedRider.isAvailable
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {selectedRider.isAvailable
                          ? lang === 'bn'
                            ? 'অনলাইন'
                            : 'Online'
                          : lang === 'bn'
                          ? 'অফলাইন'
                          : 'Offline'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-600 font-mono-nums truncate">
                    GPS: {Number(selectedRider.currentLat).toFixed(5)},{' '}
                    {Number(selectedRider.currentLng).toFixed(5)} ·{' '}
                    {formatRelativeGpsPing(selectedRider.locationUpdatedAt, lang)} ·{' '}
                    {selectedRider.phone}
                  </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setRiderMapTool('track')}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        riderMapTool === 'track'
                          ? 'bg-emerald-600 text-white'
                          : 'text-neutral-600 hover:text-[#2E3138]'
                      }`}
                    >
                      {lang === 'bn' ? 'লাইভ ট্র্যাক' : 'Live Track'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRiderMapTool('area')}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        riderMapTool === 'area'
                          ? 'bg-[#E21B70] text-white'
                          : 'text-neutral-600 hover:text-[#2E3138]'
                      }`}
                    >
                      {lang === 'bn' ? 'রাইডার এরিয়া' : 'Set Area'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRiderMapTool('gps')}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        riderMapTool === 'gps'
                          ? 'bg-[#2E3138] text-white'
                          : 'text-neutral-600 hover:text-[#2E3138]'
                      }`}
                    >
                      {lang === 'bn' ? 'GPS সরান' : 'Move GPS'}
                    </button>
                  </div>

                  {selectedRow.contactLinks.telHref && (
                    <a
                      href={selectedRow.contactLinks.telHref}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'কল' : 'Call'}</span>
                    </a>
                  )}
                  {selectedRow.contactLinks.whatsappHref && (
                    <a
                      href={selectedRow.contactLinks.whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-[11px] inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openContactAlertModal(selectedRow)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#2E3138] hover:bg-black text-white font-bold text-[11px] inline-flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'মেসেজ' : 'Alert'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailRiderId(selectedRider.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] text-[#2E3138] font-bold text-[11px] inline-flex items-center gap-1"
                  >
                    <Eye className="w-3 h-3 text-[#E21B70]" />
                    <span>{lang === 'bn' ? 'সব তথ্য' : 'All Info'}</span>
                  </button>
                  {selectedActiveOrder && onTrackOrder && (
                    <button
                      type="button"
                      onClick={() => onTrackOrder(selectedActiveOrder.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white font-bold text-[11px] inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Order Map'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Move GPS Hub Selector (visible in GPS tool mode) */}
              {riderMapTool === 'gps' && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-neutral-700">
                    {lang === 'bn'
                      ? 'ম্যাপে ক্লিক করুন অথবা এলাকা থেকে GPS সেট করুন:'
                      : 'Click map anywhere or move GPS to hub:'}
                  </span>
                  <select
                    value={showCustomRiderMove ? '__custom__' : ''}
                    aria-label="Move selected rider GPS to Bangladesh hub"
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setShowCustomRiderMove(true);
                        return;
                      }
                      setShowCustomRiderMove(false);
                      const found = BANGLADESH_AREAS.find((a) => a.name === e.target.value);
                      if (found) {
                        onUpdateRider(selectedRider, {
                          currentLat: found.lat,
                          currentLng: found.lng,
                          zone: found.name,
                        });
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                  >
                    <option value="">
                      {lang === 'bn' ? 'হাব অনুযায়ী GPS সরান...' : 'Move GPS to BD Hub...'}
                    </option>
                    {DHAKA_DELIVERY_ZONES.map((z) => (
                      <optgroup key={z.code} label={`${z.code} — ${z.name}`}>
                        {z.areas.map((a) => (
                          <option key={a.name} value={a.name}>
                            {a.name} ({a.nameBn})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    <option value="__custom__">
                      {lang === 'bn' ? '+ ঢাকার কাস্টম এলাকা লিখুন...' : '+ Custom Dhaka Area...'}
                    </option>
                  </select>
                  {showCustomRiderMove && (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={customRiderMoveArea}
                        onChange={(e) => setCustomRiderMoveArea(e.target.value)}
                        placeholder={lang === 'bn' ? 'এলাকার নাম...' : 'e.g. Rampura, Dhaka'}
                        className="px-2.5 py-1 rounded-lg border border-[#E21B70]/40 bg-white text-xs w-40"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const q = customRiderMoveArea.trim();
                          if (!q) return;
                          try {
                            const geo = await apiFetch<{
                              results: Array<{ lat: number; lng: number; shortName: string }>;
                            }>(`/api/free/geocode?q=${encodeURIComponent(q)}`);
                            const first = geo.results?.[0];
                            await onUpdateRider(selectedRider, {
                              zone: first?.shortName || q,
                              ...(first
                                ? { currentLat: first.lat, currentLng: first.lng }
                                : {}),
                            });
                          } catch {
                            await onUpdateRider(selectedRider, { zone: q });
                          }
                          setCustomRiderMoveArea('');
                          setShowCustomRiderMove(false);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#E21B70] text-white text-xs font-semibold"
                      >
                        {lang === 'bn' ? 'সেট' : 'Move'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <DhakaMapPicker
                mapsApiKey={mapsApiKey}
                lang={lang}
                center={
                  riderMapTool === 'area'
                    ? { lat: activeDraft.lat, lng: activeDraft.lng }
                    : trackCenter
                }
                markerLabel={
                  selectedActiveOrder && riderMapTool === 'track'
                    ? `${selectedActiveOrder.customerName} (${selectedActiveOrder.deliveryArea})`
                    : `Selected: ${selectedRider.fullName}`
                }
                pinType="user"
                userName={
                  selectedActiveOrder && riderMapTool === 'track'
                    ? selectedActiveOrder.customerName
                    : selectedRider.fullName
                }
                secondaryPoint={
                  riderMapTool === 'track' && targetRestaurant
                    ? {
                        lat: targetRestaurant.lat,
                        lng: targetRestaurant.lng,
                        label: targetRestaurant.name,
                      }
                    : undefined
                }
                riderPoint={
                  riderMapTool === 'track'
                    ? {
                        lat: Number(selectedRider.currentLat) || BANGLADESH_AREAS[0].lat,
                        lng: Number(selectedRider.currentLng) || BANGLADESH_AREAS[0].lng,
                        label: selectedRider.fullName,
                      }
                    : undefined
                }
                riderTarget={riderMapTool === 'track' ? trackTarget : undefined}
                riderVehicleType={selectedRider.vehicleType}
                animateRiderVehicle={riderMapTool === 'track'}
                cruiseRiderAlongRoute={
                  riderMapTool === 'track' &&
                  Boolean(selectedActiveOrder) &&
                  shouldCruiseRiderAlongRoute(selectedActiveOrder?.status)
                }
                trackingStatus={selectedActiveOrder?.status || (selectedRider.isAvailable ? 'ready' : 'confirmed')}
                onVehicleProgressChange={setLiveMapTelemetry}
                extraRiders={directoryRows
                  .filter(
                    (row) => riderMapTool !== 'track' || row.rider.id !== selectedRider.id
                  )
                  .map((row) => ({
                    id: row.rider.id,
                    label: `${row.rider.fullName} (${row.rider.zone})`,
                    lat: Number(row.rider.currentLat) || BANGLADESH_AREAS[0].lat,
                    lng: Number(row.rider.currentLng) || BANGLADESH_AREAS[0].lng,
                    isAvailable: row.rider.isAvailable,
                    selected: row.rider.id === selectedRider.id,
                  }))}
                onSelectRiderPin={(id) => {
                  onSelectRiderId(id);
                  setAdminRiderAreaDraft(null);
                  setLiveMapTelemetry(null);
                }}
                riderZones={riderTabZones}
                showRiderZones={riderMapTool !== 'track'}
                fitMode={riderMapTool === 'area' ? 'dhaka_zones' : 'default'}
                selectedZoneCode={selectedRiderOverlay.zoneCode}
                editableZoneCode={
                  riderMapTool === 'area' ? selectedRiderOverlay.zoneCode : null
                }
                onSelectZoneOverlay={(z) => {
                  if (z.zoneCode === selectedRiderOverlay.zoneCode) return;
                  setRiderMapTool('area');
                  setAdminRiderAreaDraft({
                    riderUid: selectedRider.uid,
                    areaName: `${z.zoneCode} — ${z.zoneName}`,
                    areaNameBn: `${z.zoneCode} — ${z.zoneNameBn}`,
                    lat: Number(z.lat.toFixed(6)),
                    lng: Number(z.lng.toFixed(6)),
                    radiusMeters: z.radiusMeters || activeDraft.radiusMeters,
                  });
                }}
                onMoveEditableZone={({ lat, lng }) =>
                  setAdminRiderAreaDraft({
                    ...activeDraft,
                    lat: Number(lat.toFixed(6)),
                    lng: Number(lng.toFixed(6)),
                  })
                }
                interactive={riderMapTool !== 'track'}
                hideUserMarker={riderMapTool === 'track' && !selectedActiveOrder}
                disableInteractiveOriginLine={riderMapTool !== 'gps'}
                hidePositioningControls={riderMapTool !== 'gps'}
                showTraffic={riderMapTool === 'track' && Boolean(selectedActiveOrder)}
                heightClass="h-[320px]"
                onSelectLocation={(c) => {
                  if (riderMapTool === 'area') {
                    setAdminRiderAreaDraft({
                      ...activeDraft,
                      lat: Number(c.lat.toFixed(6)),
                      lng: Number(c.lng.toFixed(6)),
                      ...(c.areaName
                        ? { areaName: c.areaName, areaNameBn: c.areaName }
                        : {}),
                    });
                  } else if (riderMapTool === 'gps') {
                    onUpdateRider(selectedRider, {
                      currentLat: c.lat,
                      currentLng: c.lng,
                      ...(c.areaName ? { zone: c.areaName } : {}),
                    });
                  }
                }}
              />

              {riderMapTool === 'area' && (
                <div
                  data-testid="admin-rider-area-controls"
                  className="rounded-xl border border-neutral-200 bg-neutral-50/80 p-3 space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div>
                      <label className="block font-semibold text-neutral-700 mb-1">
                        {lang === 'bn'
                          ? 'জোন সিলেক্ট করুন (সব জোন)'
                          : 'Select Zone on Map'}
                      </label>
                      <select
                        data-testid="admin-rider-zone-select"
                        value={matchedAdminPresetZone?.zoneCode || ''}
                        onChange={(e) => {
                          const picked = adminZoneOverlays.find(
                            (z) => z.zoneCode === e.target.value
                          );
                          if (picked) {
                            setRiderMapTool('area');
                            setAdminRiderAreaDraft({
                              riderUid: selectedRider.uid,
                              areaName: `${picked.zoneCode} — ${picked.zoneName}`,
                              areaNameBn: `${picked.zoneCode} — ${picked.zoneNameBn}`,
                              lat: Number(picked.lat.toFixed(6)),
                              lng: Number(picked.lng.toFixed(6)),
                              radiusMeters: picked.radiusMeters || 2000,
                            });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                      >
                        <option value="">
                          {lang === 'bn' ? 'কাস্টম / ম্যাপ পিন...' : 'Custom / Map Pin...'}
                        </option>
                        {adminZoneOverlays.map((z) => (
                          <option key={z.zoneCode} value={z.zoneCode}>
                            {z.zoneCode} — {lang === 'bn' ? z.zoneNameBn : z.zoneName} (৳
                            {z.deliveryFee})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-700 mb-1">
                        {lang === 'bn'
                          ? `${selectedRider.fullName}-এর জোন / এরিয়া`
                          : `Zone / Area Name (${selectedRider.fullName})`}
                      </label>
                      <input
                        type="text"
                        data-testid="admin-rider-area-name-input"
                        value={activeDraft.areaName}
                        onChange={(e) =>
                          setAdminRiderAreaDraft({
                            ...activeDraft,
                            areaName: e.target.value,
                            areaNameBn: e.target.value,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-neutral-700">
                          {lang === 'bn' ? 'কভারেজ রেডিয়াস' : 'Coverage Radius'}
                        </label>
                        <span className="font-extrabold text-[#E21B70] tabular-nums">
                          {(activeDraft.radiusMeters / 1000).toFixed(1)} km
                        </span>
                      </div>
                      <input
                        type="range"
                        min={500}
                        max={10000}
                        step={100}
                        value={activeDraft.radiusMeters}
                        onChange={(e) =>
                          setAdminRiderAreaDraft({
                            ...activeDraft,
                            radiusMeters: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#E21B70]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-0.5">
                    <button
                      type="button"
                      data-testid="admin-save-rider-area-btn"
                      disabled={savingAdminRiderArea}
                      onClick={async () => {
                        setSavingAdminRiderArea(true);
                        await onUpdateRider(selectedRider, {
                          zone: activeDraft.areaName.trim() || selectedRider.zone,
                          assignedArea: {
                            areaName: activeDraft.areaName.trim() || selectedRider.zone,
                            areaNameBn:
                              activeDraft.areaNameBn.trim() ||
                              activeDraft.areaName.trim() ||
                              selectedRider.zone,
                            lat: activeDraft.lat,
                            lng: activeDraft.lng,
                            radiusMeters: activeDraft.radiusMeters,
                          },
                        });
                        setSavingAdminRiderArea(false);
                      }}
                      className="px-4 py-2 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white font-bold text-xs disabled:opacity-50"
                    >
                      {savingAdminRiderArea
                        ? lang === 'bn'
                          ? 'সেভ হচ্ছে...'
                          : 'Saving...'
                        : lang === 'bn'
                        ? 'রাইডার জোন সেভ করুন'
                        : 'Save Rider Zone'}
                    </button>
                    <span className="text-[11px] text-neutral-500 max-w-sm">
                      {lang === 'bn'
                        ? 'ম্যাপে যেকোনো জোন ব্যাজে ক্লিক করে সিলেক্ট করুন অথবা পিন টেনে এডিট করুন'
                        : 'Click any zone badge on the map or drag the pink pin to adjust'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Complete All-Riders Directory List with Full Info, Tracking & Contact Options */}
      <div
        data-testid="admin-all-riders-list"
        className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-base text-[#2E3138] flex items-center gap-2">
              <Bike className="w-4 h-4 text-[#E21B70]" />
              <span>
                {lang === 'bn'
                  ? `সকল রাইডার তালিকা, সম্পূর্ণ তথ্য ও যোগাযোগ (${filteredRows.length}/${summary.total})`
                  : `All Riders Directory, Full Info & Contact (${filteredRows.length}/${summary.total})`}
              </span>
            </h2>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              {lang === 'bn'
                ? 'যেকোনো রাইডারের কার্ডে ক্লিক করলেই তার ছবি, অ্যাক্টিভ স্ট্যাটাস, লাইভ লোকেশন, যোগাযোগ ও সম্পূর্ণ তথ্য দেখা যাবে।'
                : 'Click any rider card to inspect full profile, photo, active status, live GPS position, deliveries, wallet & contact actions.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 text-xs font-bold">
              <button
                type="button"
                data-testid="admin-riders-view-cards"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#E21B70] shadow-xs'
                    : 'text-neutral-600 hover:text-[#2E3138]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ড্যাশবোর্ড কার্ড' : 'Cards'}</span>
              </button>
              <button
                type="button"
                data-testid="admin-riders-view-list"
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-[#E21B70] shadow-xs'
                    : 'text-neutral-600 hover:text-[#2E3138]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ফুল কন্ট্রোল' : 'Full Controls'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenCreateRider}
              className="px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'নতুন রাইডার যুক্ত করুন' : 'Add New Rider'}</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              data-testid="admin-riders-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'নাম, ফোন, ইমেইল, জোন, গাড়ি বা NID দিয়ে খুঁজুন...'
                  : 'Search name, phone, email, zone, vehicle, NID, or order...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 focus:outline-none focus:border-[#E21B70]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              aria-label="Filter riders by status"
              data-testid="admin-riders-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AdminRiderStatusFilter)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-white font-semibold"
            >
              <option value="all">
                {lang === 'bn' ? 'সব স্ট্যাটাস' : 'All Statuses'}
              </option>
              <option value="approved">
                {lang === 'bn' ? 'অনুমোদিত (Approved)' : 'Approved'}
              </option>
              <option value="pending">
                {lang === 'bn' ? 'অপেক্ষমাণ (Pending)' : 'Pending'}
              </option>
              <option value="suspended">
                {lang === 'bn' ? 'সাসপেন্ডেড (Suspended)' : 'Suspended'}
              </option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              aria-label="Filter riders by availability"
              data-testid="admin-riders-availability-filter"
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as AdminRiderAvailabilityFilter)
              }
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-white font-semibold"
            >
              <option value="all">
                {lang === 'bn' ? 'সব অবস্থা (অন/অফলাইন)' : 'All Availability'}
              </option>
              <option value="online">
                {lang === 'bn' ? 'অনলাইন' : 'Online Now'}
              </option>
              <option value="on_delivery">
                {lang === 'bn' ? 'ডেলিভারিতে আছেন' : 'On Active Delivery'}
              </option>
              <option value="offline">
                {lang === 'bn' ? 'অফলাইন' : 'Offline'}
              </option>
            </select>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-xs text-neutral-500">
            {lang === 'bn'
              ? 'এই ফিল্টার অনুযায়ী কোনো রাইডার পাওয়া যায়নি।'
              : 'No riders match your current search or filters.'}
          </div>
        ) : viewMode === 'cards' ? (
          <div
            data-testid="admin-riders-dashboard-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {filteredRows.map((row) => {
              const r = row.rider;
              const isSelected = selectedRider?.id === r.id;
              const statusMeta = getRiderActiveStatusMeta(r, Boolean(row.activeOrder), lang);
              const mapsHref = `https://www.google.com/maps?q=${Number(r.currentLat).toFixed(
                6
              )},${Number(r.currentLng).toFixed(6)}`;
              const pingLabel = formatRelativeGpsPing(r.locationUpdatedAt, lang);
              const outstanding = r.walletSummary?.outstandingCommission || 0;

              return (
                <div
                  key={r.id}
                  role="button"
                  tabIndex={0}
                  data-testid={`admin-rider-dashboard-card-${r.id}`}
                  onClick={() => setDetailRiderId(r.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setDetailRiderId(r.id);
                    }
                  }}
                  className={`card-hover-effect text-left rounded-2xl border p-4 space-y-3.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E21B70]/40 ${
                    isSelected
                      ? 'border-[#E21B70] bg-[#FFF9FB]'
                      : 'border-neutral-200 bg-white'
                  }`}
                >
                  {/* Card Header: Rider Photo + Active Status + Name */}
                  <div className="flex items-start gap-3">
                    <RiderAvatarBadge
                      name={r.fullName}
                      avatarUrl={r.avatarUrl}
                      status={r.status}
                      isAvailable={r.isAvailable}
                      hasActiveOrder={Boolean(row.activeOrder)}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-extrabold text-sm text-[#2E3138] truncate">
                          {r.fullName}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${statusMeta.badgeCls}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotCls} ${
                              statusMeta.pulse ? 'animate-pulse' : ''
                            }`}
                          />
                          {statusMeta.label}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-neutral-600 truncate">
                        {r.vehicleType} · {r.zone}
                      </p>
                      <p className="text-[11px] text-neutral-500 font-mono-nums truncate">
                        {r.phone || r.email || '—'}
                      </p>
                    </div>
                  </div>

                  {/* Active Delivery Strip (when on delivery) */}
                  {row.activeOrder && (
                    <div className="rounded-xl bg-[#FFF0F6] border border-[#FBCFE8] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#E21B70] inline-flex items-center gap-1.5 truncate">
                        <span className="w-2 h-2 rounded-full bg-[#E21B70] animate-pulse shrink-0" />
                        {row.activeOrder.orderNumber} ·{' '}
                        {row.activeOrder.status.replace(/_/g, ' ')}
                      </span>
                      <span className="font-semibold text-[#2E3138] shrink-0">
                        {formatBdt(row.activeOrder.totalAmount, lang)}
                      </span>
                    </div>
                  )}

                  {/* Live Position / GPS Block */}
                  <div className="rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-[#2E3138]">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            row.gpsFreshness === 'live'
                              ? 'bg-emerald-500 animate-pulse'
                              : row.gpsFreshness === 'recent'
                              ? 'bg-blue-500'
                              : 'bg-neutral-400'
                          }`}
                        />
                        <span>
                          {row.gpsFreshness === 'live'
                            ? lang === 'bn'
                              ? 'লাইভ GPS পজিশন'
                              : 'Live GPS'
                            : row.gpsFreshness === 'recent'
                            ? lang === 'bn'
                              ? 'সাম্প্রতিক GPS'
                              : 'Recent GPS'
                            : lang === 'bn'
                            ? 'GPS আইডল'
                            : 'GPS Idle'}
                        </span>
                        <span className="font-normal text-neutral-500">· {pingLabel}</span>
                      </div>
                      <p className="font-mono-nums text-emerald-700 font-semibold truncate">
                        {Number(r.currentLat).toFixed(5)}, {Number(r.currentLng).toFixed(5)}
                      </p>
                    </div>
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title={lang === 'bn' ? 'Google Maps-এ দেখুন' : 'Open in Google Maps'}
                      className="p-2 rounded-lg bg-white border border-neutral-200 text-[#E21B70] hover:border-[#E21B70] shrink-0"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* Quick Performance Metrics */}
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] tabular-nums">
                    <div className="rounded-lg bg-neutral-50 border border-neutral-200 py-1.5 px-2">
                      <p className="text-[10px] text-neutral-500 font-semibold">
                        {lang === 'bn' ? 'ডেলিভারি' : 'Trips'}
                      </p>
                      <p className="font-extrabold text-[#2E3138]">{r.totalDeliveries}</p>
                    </div>
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 py-1.5 px-2">
                      <p className="text-[10px] text-emerald-700 font-semibold">
                        {lang === 'bn' ? 'আয়' : 'Earned'}
                      </p>
                      <p className="font-extrabold text-emerald-700 truncate">
                        {formatBdt(r.totalEarnings, lang)}
                      </p>
                    </div>
                    <div
                      className={`rounded-lg border py-1.5 px-2 ${
                        outstanding > 0
                          ? 'bg-[#FFF0F6] border-[#FBCFE8]'
                          : 'bg-neutral-50 border-neutral-200'
                      }`}
                    >
                      <p className="text-[10px] text-neutral-500 font-semibold">
                        {lang === 'bn' ? 'বকেয়া' : 'Due'}
                      </p>
                      <p
                        className={`font-extrabold truncate ${
                          outstanding > 0 ? 'text-[#E21B70]' : 'text-[#2E3138]'
                        }`}
                      >
                        {formatBdt(outstanding, lang)}
                      </p>
                    </div>
                  </div>

                  {/* Quick Action Strip (stopPropagation so click opens action directly) */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-neutral-100 text-[11px]"
                  >
                    <div className="flex items-center gap-1.5">
                      {row.contactLinks.telHref && (
                        <a
                          href={row.contactLinks.telHref}
                          className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                          title={lang === 'bn' ? 'কল করুন' : 'Call Rider'}
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {row.contactLinks.whatsappHref && (
                        <a
                          href={row.contactLinks.whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-[#ECFDF5] border border-[#25D366]/40 text-[#15803D] hover:bg-[#DCFCE7]"
                          title="WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => focusRiderOnMap(row, 'track')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <LocateFixed className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'ম্যাপ' : 'Track'}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailRiderId(r.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FFF0F6] border border-[#FBCFE8] text-[#E21B70] hover:bg-[#E21B70] hover:text-white font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'সব তথ্য' : 'All Info'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRows.map((row) => {
              const r = row.rider;
              const isSelected = selectedRider?.id === r.id;
              const draftZone = riderEditZones[r.id] ?? r.zone;
              const draftVehicle = riderEditVehicles[r.id] ?? r.vehicleType;
              const gpsAgeLabel = r.locationUpdatedAt
                ? new Date(r.locationUpdatedAt).toLocaleString('en-GB', {
                    timeZone: 'Asia/Dhaka',
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })
                : lang === 'bn'
                ? 'তথ্য নেই'
                : 'No ping yet';

              return (
                <div
                  key={r.id}
                  data-testid={`admin-rider-card-${r.id}`}
                  className={`rounded-2xl border p-4 space-y-3 text-xs transition-colors ${
                    isSelected
                      ? 'border-[#E21B70] bg-[#FFF9FB]'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  {/* Top Row: Identity, Live Badges & Primary Track/Info/Status Controls */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setDetailRiderId(r.id)}
                        title={lang === 'bn' ? 'সব তথ্য দেখুন' : 'View all rider info'}
                        className="shrink-0 cursor-pointer"
                      >
                        <RiderAvatarBadge
                          name={r.fullName}
                          avatarUrl={r.avatarUrl}
                          status={r.status}
                          isAvailable={r.isAvailable}
                          hasActiveOrder={Boolean(row.activeOrder)}
                          size="md"
                        />
                      </button>
                      <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailRiderId(r.id)}
                          className="font-extrabold text-sm text-[#2E3138] hover:text-[#E21B70] inline-flex items-center gap-1.5 text-left cursor-pointer"
                        >
                          <span>{r.fullName}</span>
                        </button>
                        <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 font-semibold text-[11px]">
                          {r.vehicleType}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            r.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : r.status === 'pending'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            row.gpsFreshness === 'live'
                              ? 'bg-emerald-100 text-emerald-800'
                              : row.gpsFreshness === 'recent'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-neutral-100 text-neutral-600'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              row.gpsFreshness === 'live'
                                ? 'bg-emerald-600 animate-pulse'
                                : row.gpsFreshness === 'recent'
                                ? 'bg-blue-500'
                                : 'bg-neutral-400'
                            }`}
                          />
                          {row.gpsFreshness === 'live'
                            ? 'Live GPS'
                            : row.gpsFreshness === 'recent'
                            ? 'Recent GPS'
                            : 'GPS Idle'}
                        </span>
                        {row.activeOrder && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/30 text-[10px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#E21B70] animate-pulse" />
                            {row.activeOrder.orderNumber} ·{' '}
                            {row.activeOrder.status.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>

                      {/* Complete Information Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1 pt-1 text-[11px] text-neutral-600">
                        <p className="truncate">
                          <span className="font-semibold text-neutral-500">
                            {lang === 'bn' ? 'ফোন:' : 'Phone:'}
                          </span>{' '}
                          <span className="font-bold text-[#2E3138]">{r.phone || '—'}</span>
                        </p>
                        <p className="truncate">
                          <span className="font-semibold text-neutral-500">
                            {lang === 'bn' ? 'ইমেইল:' : 'Email:'}
                          </span>{' '}
                          <span className="font-medium text-[#2E3138]">{r.email || '—'}</span>
                        </p>
                        <p className="truncate">
                          <span className="font-semibold text-neutral-500">
                            {lang === 'bn' ? 'জোন:' : 'Zone:'}
                          </span>{' '}
                          <span className="font-semibold text-[#2E3138]">{r.zone}</span>
                        </p>
                        <p className="truncate">
                          <span className="font-semibold text-neutral-500">NID:</span>{' '}
                          <span className="font-mono-nums text-[#2E3138]">
                            {r.nidNumber || (lang === 'bn' ? 'দেওয়া হয়নি' : 'N/A')}
                          </span>
                        </p>
                        <p className="truncate">
                          <span className="font-semibold text-neutral-500">
                            {lang === 'bn' ? 'ফ্লিট/স্টোর:' : 'Fleet:'}
                          </span>{' '}
                          <span className="text-[#2E3138]">
                            {row.restaurantName ||
                              (lang === 'bn' ? 'প্ল্যাটফর্ম ফ্লিট' : 'Platform Fleet')}
                          </span>
                        </p>
                        <p className="truncate font-mono-nums">
                          <span className="font-semibold text-neutral-500">GPS:</span>{' '}
                          <span className="text-emerald-700">
                            {Number(r.currentLat).toFixed(4)}, {Number(r.currentLng).toFixed(4)}
                          </span>
                        </p>
                        <p className="truncate">
                          <span className="font-semibold text-neutral-500">
                            {lang === 'bn' ? 'আপডেট:' : 'Ping:'}
                          </span>{' '}
                          <span>{gpsAgeLabel}</span>
                        </p>
                        <p className="truncate tabular-nums">
                          <span className="font-semibold text-neutral-500">
                            {lang === 'bn' ? 'ট্রিপ ও আয়:' : 'Trips / Earn:'}
                          </span>{' '}
                          <strong className="text-[#2E3138]">{r.totalDeliveries}</strong> ·{' '}
                          <strong className="text-emerald-700">
                            {formatBdt(r.totalEarnings, lang)}
                          </strong>
                        </p>
                      </div>
                      </div>
                    </div>

                    {/* Right Action Cluster */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`rider-track-btn-${r.id}`}
                        onClick={() => focusRiderOnMap(row, 'track')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <LocateFixed className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'লাইভ ট্র্যাক' : 'Track Live'}</span>
                      </button>

                      {row.activeOrder && onTrackOrder && (
                        <button
                          type="button"
                          onClick={() => onTrackOrder(row.activeOrder!.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FFF0F6] border border-[#E21B70]/40 text-[#E21B70] hover:bg-[#E21B70] hover:text-white font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{row.activeOrder.orderNumber}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`rider-info-btn-${r.id}`}
                        onClick={() => setDetailRiderId(r.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] text-[#2E3138] font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#E21B70]" />
                        <span>{lang === 'bn' ? 'সব তথ্য' : 'All Info'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`admin-edit-rider-zone-${r.id}`}
                        onClick={() => focusRiderOnMap(row, 'area')}
                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 border ${
                          isSelected && riderMapTool === 'area'
                            ? 'bg-[#E21B70] text-white border-[#E21B70]'
                            : 'bg-white text-[#E21B70] border-[#E21B70]/40 hover:bg-[#FFF0F6]'
                        }`}
                      >
                        <MapPin className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'ম্যাপে জোন' : 'Zone Map'}</span>
                      </button>

                      <select
                        value={r.status}
                        aria-label={`Status for rider ${r.fullName}`}
                        onChange={(e) => onUpdateRider(r, { status: e.target.value })}
                        className="px-2 py-1.5 border border-neutral-200 rounded-lg bg-white font-semibold"
                      >
                        <option value="approved">approved</option>
                        <option value="pending">pending</option>
                        <option value="suspended">suspended</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => onUpdateRider(r, { isAvailable: !r.isAvailable })}
                        className={`px-2.5 py-1.5 rounded-lg font-semibold ${
                          r.isAvailable
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                        }`}
                      >
                        {r.isAvailable ? 'Online' : 'Offline'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenEditRider(r)}
                        aria-label={`Edit rider ${r.fullName}`}
                        className="px-2 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteRider(r)}
                        aria-label={`Delete rider ${r.fullName}`}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Direct Contact Options Row */}
                  <div
                    data-testid={`rider-contact-bar-${r.id}`}
                    className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100"
                  >
                    <span className="text-[11px] font-bold text-neutral-500 mr-1">
                      {lang === 'bn' ? 'যোগাযোগ অপশন:' : 'Contact Rider:'}
                    </span>

                    {row.contactLinks.telHref && (
                      <a
                        href={row.contactLinks.telHref}
                        data-testid={`rider-contact-call-${r.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 font-bold text-[11px]"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'কল করুন' : 'Call'}</span>
                      </a>
                    )}

                    {row.contactLinks.whatsappHref && (
                      <a
                        href={row.contactLinks.whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`rider-contact-whatsapp-${r.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#25D366]/40 text-[#15803D] hover:bg-[#DCFCE7] font-bold text-[11px]"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WhatsApp</span>
                      </a>
                    )}

                    {row.contactLinks.smsHref && (
                      <a
                        href={row.contactLinks.smsHref}
                        data-testid={`rider-contact-sms-${r.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100 font-bold text-[11px]"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>SMS</span>
                      </a>
                    )}

                    {row.contactLinks.mailtoHref && (
                      <a
                        href={row.contactLinks.mailtoHref}
                        data-testid={`rider-contact-email-${r.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-800 hover:bg-purple-100 font-bold text-[11px]"
                      >
                        <Mail className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'ইমেইল' : 'Email'}</span>
                      </a>
                    )}

                    <button
                      type="button"
                      data-testid={`rider-contact-alert-${r.id}`}
                      onClick={() => openContactAlertModal(row)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2E3138] hover:bg-black text-white font-bold text-[11px]"
                    >
                      <Send className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'অ্যাপ মেসেজ পাঠান' : 'Send App Alert'}</span>
                    </button>

                    {r.phone && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(`phone-${r.id}`, r.phone, `${r.fullName} phone`)
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-neutral-700 font-semibold text-[11px]"
                      >
                        {copiedRiderId === `phone-${r.id}` ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>
                          {copiedRiderId === `phone-${r.id}`
                            ? lang === 'bn'
                              ? 'কপি হয়েছে'
                              : 'Copied'
                            : lang === 'bn'
                            ? 'নম্বর কপি'
                            : 'Copy Phone'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Quick Zone / Vehicle / Order Dispatch Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-neutral-100">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={draftZone}
                        onChange={(e) =>
                          setRiderEditZones((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                        aria-label={`Zone for rider ${r.fullName}`}
                        placeholder="Any BD City / Zone"
                        className="flex-1 min-w-0 px-2 py-1 border border-neutral-200 rounded bg-white text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRider(r, {
                            zone: draftZone.trim() || r.zone,
                            vehicleType: draftVehicle,
                          })
                        }
                        className="px-2 py-1 rounded bg-[#2E3138] text-white text-[11px] font-semibold shrink-0"
                      >
                        Save
                      </button>
                    </div>
                    <SelectWithCustom
                      lang={lang}
                      value={draftVehicle}
                      onChange={(nextVeh) => {
                        setRiderEditVehicles((prev) => ({ ...prev, [r.id]: nextVeh }));
                        if (
                          VEHICLE_TYPE_PRESET_OPTIONS.some(
                            (v) => v.toLowerCase() === nextVeh.trim().toLowerCase()
                          )
                        ) {
                          onUpdateRider(r, { vehicleType: nextVeh });
                        }
                      }}
                      storageKey="rider_vehicles"
                      ariaLabel={`Vehicle for rider ${r.fullName}`}
                      placeholder={lang === 'bn' ? 'কাস্টম গাড়ি...' : 'Custom vehicle...'}
                      customOptionLabel={
                        lang === 'bn' ? '+ কাস্টম যানবাহন...' : '+ Custom Vehicle...'
                      }
                      selectClassName="w-full px-2 py-1 border border-neutral-200 rounded bg-white text-[11px] font-semibold"
                      inputClassName="flex-1 min-w-0 px-2 py-1 border border-[#E21B70]/40 bg-[#FFF9FB] rounded text-[11px]"
                      presets={VEHICLE_TYPE_PRESET_OPTIONS.map((v) => ({ value: v, label: v }))}
                      onAddCustom={(val) => {
                        setRiderEditVehicles((prev) => ({ ...prev, [r.id]: val }));
                        onUpdateRider(r, { vehicleType: val });
                      }}
                    />
                    <div className="flex items-center gap-1">
                      <select
                        value={dispatchOrderByRider[r.id] || ''}
                        aria-label={`Assign order to rider ${r.fullName}`}
                        onChange={(e) =>
                          setDispatchOrderByRider((prev) => ({
                            ...prev,
                            [r.id]: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-0 px-2 py-1 border border-neutral-200 rounded bg-white text-[11px]"
                      >
                        <option value="">
                          {assignableOrders.length === 0
                            ? 'No active orders'
                            : 'Assign order...'}
                        </option>
                        {assignableOrders.map((ord) => (
                          <option key={ord.id} value={String(ord.id)}>
                            {ord.orderNumber} ({ord.deliveryArea})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!dispatchOrderByRider[r.id]}
                        onClick={async () => {
                          const oid = Number(dispatchOrderByRider[r.id]);
                          if (!oid) return;
                          await onOrderOverride(oid, {
                            status: 'rider_assigned',
                            riderUid: r.uid,
                          });
                          setDispatchOrderByRider((prev) => ({ ...prev, [r.id]: '' }));
                        }}
                        className="px-2 py-1 rounded bg-[#E21B70] text-white text-[11px] font-semibold disabled:opacity-40 shrink-0"
                      >
                        Dispatch
                      </button>
                    </div>
                  </div>

                  {/* Rider Cash & Commission Wallet Summary */}
                  {r.walletSummary && (
                    <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                      <div className="flex flex-wrap items-center gap-2 text-neutral-600">
                        <span>
                          Cash:{' '}
                          <strong>{formatBdt(r.walletSummary.totalCashCollected, lang)}</strong>
                        </span>
                        <span>·</span>
                        <span className="text-emerald-700">
                          Earned:{' '}
                          <strong>{formatBdt(r.walletSummary.totalRiderEarnings, lang)}</strong>
                        </span>
                        <span>·</span>
                        <span className="text-purple-800">
                          Owed:{' '}
                          <strong>
                            {formatBdt(r.walletSummary.totalCommissionOwed, lang)}
                          </strong>
                        </span>
                        <span>·</span>
                        <span className="text-[#E21B70] font-bold">
                          Outstanding:{' '}
                          {formatBdt(r.walletSummary.outstandingCommission, lang)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenSettleModal(r)}
                        className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-900 font-bold hover:bg-purple-100"
                      >
                        {lang === 'bn' ? 'কমিশন সেটেল করুন' : 'Record Commission Settlement'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Complete Rider Information & Contact Modal */}
      {detailRow && (() => {
        const detailStatusMeta = getRiderActiveStatusMeta(
          detailRow.rider,
          Boolean(detailRow.activeOrder),
          lang
        );
        const detailMapsHref = `https://www.google.com/maps?q=${Number(
          detailRow.rider.currentLat
        ).toFixed(6)},${Number(detailRow.rider.currentLng).toFixed(6)}`;

        return (
        <div
          data-testid="admin-rider-detail-modal"
          onClick={() => setDetailRiderId(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-neutral-200 max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <RiderAvatarBadge
                  name={detailRow.rider.fullName}
                  avatarUrl={detailRow.rider.avatarUrl}
                  status={detailRow.rider.status}
                  isAvailable={detailRow.rider.isAvailable}
                  hasActiveOrder={Boolean(detailRow.activeOrder)}
                  size="xl"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-extrabold text-lg text-[#2E3138]">
                      {detailRow.rider.fullName}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${detailStatusMeta.badgeCls}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${detailStatusMeta.dotCls} ${
                          detailStatusMeta.pulse ? 'animate-pulse' : ''
                        }`}
                      />
                      {detailStatusMeta.label}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 text-[11px] font-bold">
                      {detailRow.rider.vehicleType}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 font-mono-nums mt-0.5 truncate">
                    {detailRow.rider.zone} · UID: {detailRow.rider.uid} · ID #{detailRow.rider.id}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRider(detailRow.rider, {
                          isAvailable: !detailRow.rider.isAvailable,
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        detailRow.rider.isAvailable
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-neutral-100 text-neutral-700 border-neutral-200 hover:bg-neutral-200'
                      }`}
                    >
                      {detailRow.rider.isAvailable
                        ? lang === 'bn'
                          ? 'অনলাইন আছেন (অফলাইন করুন)'
                          : 'Online (Switch Offline)'
                        : lang === 'bn'
                        ? 'অফলাইন আছেন (অনলাইন করুন)'
                        : 'Offline (Switch Online)'}
                    </button>
                    <select
                      value={detailRow.rider.status}
                      aria-label={`Change account status for ${detailRow.rider.fullName}`}
                      onChange={(e) =>
                        onUpdateRider(detailRow.rider, { status: e.target.value })
                      }
                      className="px-2 py-1 rounded-lg border border-neutral-200 bg-white text-[11px] font-bold"
                    >
                      <option value="approved">Approved</option>
                      <option value="pending">Pending</option>
                      <option value="suspended">Suspended</option>
                    </select>
                    <label
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#FBCFE8] bg-[#FFF0F6] text-[#E21B70] hover:bg-[#E21B70] hover:text-white text-[11px] font-bold transition-colors cursor-pointer ${
                        uploadingRiderPhoto ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <Camera className="w-3 h-3" />
                      <span>
                        {uploadingRiderPhoto
                          ? lang === 'bn'
                            ? 'আপলোড হচ্ছে...'
                            : 'Uploading...'
                          : lang === 'bn'
                          ? 'ছবি আপলোড / পরিবর্তন'
                          : 'Upload Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploadingRiderPhoto}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setUploadingRiderPhoto(true);
                          try {
                            const dataUrl = await compressImageFileToDataUrl(file, {
                              maxDim: 360,
                              quality: 0.82,
                            });
                            await onUpdateRider(detailRow.rider, { avatarUrl: dataUrl });
                            onFeedback(
                              lang === 'bn'
                                ? `${detailRow.rider.fullName}-এর ছবি আপডেট করা হয়েছে!`
                                : `Updated profile photo for ${detailRow.rider.fullName}!`
                            );
                          } catch (err) {
                            onError(
                              err instanceof Error ? err.message : 'Failed to upload rider photo'
                            );
                          } finally {
                            setUploadingRiderPhoto(false);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailRiderId(null)}
                aria-label="Close rider full profile"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Direct Contact Suite */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
              <p className="text-xs font-bold text-emerald-950">
                {lang === 'bn'
                  ? 'সরাসরি রাইডারের সাথে যোগাযোগ করুন'
                  : 'Direct Contact Options'}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {detailRow.contactLinks.telHref && (
                  <a
                    href={detailRow.contactLinks.telHref}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{detailRow.rider.phone}</span>
                  </a>
                )}
                {detailRow.contactLinks.whatsappHref && (
                  <a
                    href={detailRow.contactLinks.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                )}
                {detailRow.contactLinks.smsHref && (
                  <a
                    href={detailRow.contactLinks.smsHref}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>SMS</span>
                  </a>
                )}
                {detailRow.contactLinks.mailtoHref && (
                  <a
                    href={detailRow.contactLinks.mailtoHref}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{detailRow.rider.email}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => openContactAlertModal(detailRow)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E3138] hover:bg-black text-white font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'অ্যাপ অ্যালার্ট' : 'Send App Alert'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      `summary-${detailRow.rider.id}`,
                      detailRow.contactLinks.summaryCopyText,
                      'Rider details'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] text-neutral-700 font-bold"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'সব তথ্য কপি' : 'Copy Info'}</span>
                </button>
              </div>
            </div>

            {/* All Profile, GPS & Wallet Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-neutral-200 p-3.5 space-y-1.5">
                <p className="font-bold text-[#2E3138] flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>
                    {lang === 'bn' ? 'ব্যক্তিগত ও গাড়ির তথ্য' : 'Identity & Vehicle Info'}
                  </span>
                </p>
                <p>
                  <span className="text-neutral-500">Phone:</span>{' '}
                  <strong>{detailRow.rider.phone}</strong>
                </p>
                <p>
                  <span className="text-neutral-500">Email:</span>{' '}
                  <strong>{detailRow.rider.email}</strong>
                </p>
                <p>
                  <span className="text-neutral-500">NID / License:</span>{' '}
                  <strong className="font-mono-nums">
                    {detailRow.rider.nidNumber || 'Not provided'}
                  </strong>
                </p>
                <p>
                  <span className="text-neutral-500">Operating Zone:</span>{' '}
                  <strong>{detailRow.rider.zone}</strong>
                </p>
                <p>
                  <span className="text-neutral-500">Fleet / Store:</span>{' '}
                  <strong>{detailRow.restaurantName || 'Platform Express Fleet'}</strong>
                </p>
                <p>
                  <span className="text-neutral-500">Availability:</span>{' '}
                  <strong>{detailRow.rider.isAvailable ? 'Online / Available' : 'Offline'}</strong>
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 p-3.5 space-y-1.5">
                <p className="font-bold text-[#2E3138] flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>
                    {lang === 'bn' ? 'GPS ও ওয়ালেট হিসাব' : 'Live GPS & Wallet Ledger'}
                  </span>
                </p>
                <p className="font-mono-nums flex flex-wrap items-center gap-2">
                  <span className="text-neutral-500">Coordinates:</span>{' '}
                  <strong className="text-emerald-700">
                    {Number(detailRow.rider.currentLat).toFixed(5)},{' '}
                    {Number(detailRow.rider.currentLng).toFixed(5)}
                  </strong>
                  <a
                    href={detailMapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px] hover:bg-emerald-100"
                  >
                    <Navigation className="w-2.5 h-2.5" />
                    <span>{lang === 'bn' ? 'Google Maps' : 'Google Maps'}</span>
                  </a>
                </p>
                <p>
                  <span className="text-neutral-500">Last GPS Ping:</span>{' '}
                  <strong>
                    {detailRow.rider.locationUpdatedAt
                      ? `${formatRelativeGpsPing(detailRow.rider.locationUpdatedAt, lang)} · ${new Date(
                          detailRow.rider.locationUpdatedAt
                        ).toLocaleString('en-GB', {
                          timeZone: 'Asia/Dhaka',
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}`
                      : 'N/A'}
                  </strong>
                </p>
                <p>
                  <span className="text-neutral-500">Total Deliveries:</span>{' '}
                  <strong>{detailRow.rider.totalDeliveries}</strong>
                </p>
                <p>
                  <span className="text-neutral-500">Total Earnings:</span>{' '}
                  <strong className="text-emerald-700">
                    {formatBdt(detailRow.rider.totalEarnings, lang)}
                  </strong>
                </p>
                {detailRow.rider.walletSummary && (
                  <>
                    <p>
                      <span className="text-neutral-500">Cash Collected:</span>{' '}
                      <strong>
                        {formatBdt(detailRow.rider.walletSummary.totalCashCollected, lang)}
                      </strong>
                    </p>
                    <p>
                      <span className="text-neutral-500">Outstanding Commission:</span>{' '}
                      <strong className="text-[#E21B70]">
                        {formatBdt(detailRow.rider.walletSummary.outstandingCommission, lang)}
                      </strong>
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Assigned & Recent Orders */}
            <div className="space-y-2 text-xs">
              <p className="font-bold text-[#2E3138] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? `ডেলিভারি অর্ডারসমূহ (${detailRow.recentOrders.length})`
                    : `Assigned & Recent Deliveries (${detailRow.recentOrders.length})`}
                </span>
              </p>
              {detailRow.recentOrders.length === 0 ? (
                <p className="text-neutral-500">
                  {lang === 'bn'
                    ? 'এই রাইডারের কোনো অর্ডার হিস্ট্রি পাওয়া যায়নি।'
                    : 'No assigned orders recorded for this rider yet.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {detailRow.recentOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-neutral-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-[#2E3138]">
                          {ord.orderNumber} · {ord.restaurantName}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {ord.deliveryArea} · {ord.status.replace(/_/g, ' ')} ·{' '}
                          {formatBdt(ord.totalAmount, lang)}
                        </p>
                      </div>
                      {onTrackOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            setDetailRiderId(null);
                            onTrackOrder(ord.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#E21B70] text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <LocateFixed className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'লাইভ ট্র্যাক' : 'Track Live'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-neutral-100">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailRow;
                    setDetailRiderId(null);
                    focusRiderOnMap(target, 'track');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ম্যাপে লাইভ ট্র্যাক করুন' : 'Live Track on Map'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailRow.rider;
                    setDetailRiderId(null);
                    onOpenEditRider(target);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70] text-xs font-bold text-[#2E3138] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{lang === 'bn' ? 'তথ্য এডিট' : 'Edit Profile'}</span>
                </button>
                {detailRow.rider.walletSummary && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailRow.rider;
                      setDetailRiderId(null);
                      onOpenSettleModal(target);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 hover:bg-purple-100 text-xs font-bold cursor-pointer"
                  >
                    {lang === 'bn' ? 'কমিশন সেটেল' : 'Settle Commission'}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailRiderId(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Direct In-App Alert / Message Modal */}
      {contactModalRider && (
        <div
          data-testid="admin-rider-contact-modal"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSendRiderAlert}
            className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {lang === 'bn'
                  ? `মেসেজ পাঠান — ${contactModalRider.rider.fullName}`
                  : `Send Direct Alert — ${contactModalRider.rider.fullName}`}
              </h3>
              <button
                type="button"
                onClick={() => setContactModalRider(null)}
                aria-label="Close contact alert modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-neutral-600 space-y-1">
              <p>
                {contactModalRider.rider.phone} · {contactModalRider.rider.email} ·{' '}
                {contactModalRider.rider.zone}
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'শিরোনাম' : 'Alert Title'}
                </label>
                <input
                  type="text"
                  required
                  value={contactTitle}
                  onChange={(e) => setContactTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'বার্তা' : 'Message to Rider'}
                </label>
                <textarea
                  required
                  rows={3}
                  data-testid="admin-rider-contact-message-input"
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'উদাঃ কাস্টমারের সাথে দ্রুত যোগাযোগ করুন অথবা গুলশান ২ পয়েন্টে যান।'
                      : 'e.g. Please confirm pickup at Sultan’s Dine and contact customer upon arrival.'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setContactModalRider(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={sendingContactMsg || !contactMessage.trim()}
                data-testid="admin-rider-contact-send-btn"
                className="px-5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {sendingContactMsg
                    ? lang === 'bn'
                      ? 'পাঠানো হচ্ছে...'
                      : 'Sending...'
                    : lang === 'bn'
                    ? 'পাঠান'
                    : 'Send Alert'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
