import type { OrderRecord, Restaurant, RiderRecord } from '../types/marketplace';

export type RiderGpsFreshness = 'live' | 'recent' | 'stale';

export type AdminRiderAvailabilityFilter = 'all' | 'online' | 'offline' | 'on_delivery';
export type AdminRiderStatusFilter = 'all' | 'approved' | 'pending' | 'suspended';

export interface RiderContactLinks {
  displayPhone: string;
  telHref: string | null;
  smsHref: string | null;
  whatsappHref: string | null;
  mailtoHref: string | null;
  summaryCopyText: string;
}

export interface AdminRiderDirectoryRow {
  rider: RiderRecord;
  activeOrder: OrderRecord | null;
  recentOrders: OrderRecord[];
  restaurantName: string | null;
  gpsFreshness: RiderGpsFreshness;
  contactLinks: RiderContactLinks;
}

export interface AdminRiderFleetSummary {
  total: number;
  approved: number;
  pending: number;
  suspended: number;
  online: number;
  onDelivery: number;
}

const ACTIVE_DELIVERY_STATUSES = new Set(['rider_assigned', 'picked_up', 'on_the_way']);

export function isOrderActiveDelivery(status?: string | null): boolean {
  return ACTIVE_DELIVERY_STATUSES.has(String(status || '').trim().toLowerCase());
}

/**
 * Normalizes Bangladesh and international rider phone numbers into valid tel/sms/WhatsApp links.
 */
export function normalizeBdPhoneForLinks(
  rawPhone?: string | null,
  prefillMessage?: string
): {
  displayPhone: string;
  e164Digits: string | null;
  telHref: string | null;
  smsHref: string | null;
  whatsappHref: string | null;
} {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) {
    return {
      displayPhone: '',
      e164Digits: null,
      telHref: null,
      smsHref: null,
      whatsappHref: null,
    };
  }

  let digits = trimmed.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  }
  digits = digits.replace(/\D/g, '');

  if (!digits) {
    return {
      displayPhone: trimmed,
      e164Digits: null,
      telHref: null,
      smsHref: null,
      whatsappHref: null,
    };
  }

  // Bangladesh standard normalization: 01XXXXXXXXX -> 8801XXXXXXXXX, 1XXXXXXXXX -> 8801XXXXXXXXX
  if (digits.startsWith('01') && digits.length === 11) {
    digits = `88${digits}`;
  } else if (digits.startsWith('1') && digits.length === 10) {
    digits = `880${digits}`;
  }

  const telTarget = `+${digits}`;
  const encodedMsg = prefillMessage ? encodeURIComponent(prefillMessage) : '';

  return {
    displayPhone: trimmed,
    e164Digits: digits,
    telHref: `tel:${telTarget}`,
    smsHref: encodedMsg ? `sms:${telTarget}?body=${encodedMsg}` : `sms:${telTarget}`,
    whatsappHref: encodedMsg
      ? `https://wa.me/${digits}?text=${encodedMsg}`
      : `https://wa.me/${digits}`,
  };
}

export function buildRiderContactLinks(
  rider: Pick<RiderRecord, 'fullName' | 'phone' | 'email' | 'zone' | 'vehicleType' | 'uid'>,
  platformName = 'Foodron BD'
): RiderContactLinks {
  const prefill = `Hello ${rider.fullName}, this is ${platformName} Admin dispatch regarding your ${rider.zone} zone.`;
  const phoneLinks = normalizeBdPhoneForLinks(rider.phone, prefill);
  const cleanEmail = String(rider.email || '').trim();
  const mailtoHref = cleanEmail
    ? `mailto:${cleanEmail}?subject=${encodeURIComponent(`${platformName} Rider Dispatch Update`)}`
    : null;

  const summaryParts = [
    rider.fullName,
    rider.vehicleType ? `(${rider.vehicleType})` : '',
    rider.zone ? `Zone: ${rider.zone}` : '',
    phoneLinks.displayPhone ? `Phone: ${phoneLinks.displayPhone}` : '',
    cleanEmail ? `Email: ${cleanEmail}` : '',
  ].filter(Boolean);

  return {
    displayPhone: phoneLinks.displayPhone,
    telHref: phoneLinks.telHref,
    smsHref: phoneLinks.smsHref,
    whatsappHref: phoneLinks.whatsappHref,
    mailtoHref,
    summaryCopyText: summaryParts.join(' · '),
  };
}

export function classifyGpsFreshness(
  locationUpdatedAt?: string | null,
  nowMs = Date.now()
): RiderGpsFreshness {
  if (!locationUpdatedAt) return 'stale';
  const ts = new Date(locationUpdatedAt).getTime();
  if (!Number.isFinite(ts)) return 'stale';
  const ageMs = Math.max(0, nowMs - ts);
  if (ageMs <= 5 * 60 * 1000) return 'live';
  if (ageMs <= 60 * 60 * 1000) return 'recent';
  return 'stale';
}

export function buildAdminRiderDirectoryRows(
  riders: ReadonlyArray<RiderRecord>,
  orders: ReadonlyArray<OrderRecord>,
  restaurants: ReadonlyArray<Pick<Restaurant, 'id' | 'name'>> = [],
  nowMs = Date.now()
): AdminRiderDirectoryRow[] {
  const restMap = new Map<number, string>();
  for (const rest of restaurants) {
    restMap.set(rest.id, rest.name);
  }

  const ordersByRiderUid = new Map<string, OrderRecord[]>();
  for (const ord of orders) {
    if (!ord.riderUid) continue;
    const list = ordersByRiderUid.get(ord.riderUid) || [];
    list.push(ord);
    ordersByRiderUid.set(ord.riderUid, list);
  }

  return riders.map((rider) => {
    const riderOrders = (ordersByRiderUid.get(rider.uid) || []).slice().sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return tb - ta || b.id - a.id;
    });
    const activeOrder = riderOrders.find((o) => isOrderActiveDelivery(o.status)) || null;
    const restaurantName =
      rider.restaurantName ||
      (typeof rider.restaurantId === 'number' ? restMap.get(rider.restaurantId) || null : null);

    return {
      rider,
      activeOrder,
      recentOrders: riderOrders.slice(0, 6),
      restaurantName,
      gpsFreshness: classifyGpsFreshness(rider.locationUpdatedAt, nowMs),
      contactLinks: buildRiderContactLinks(rider),
    };
  });
}

export function filterAdminRiderDirectoryRows(
  rows: ReadonlyArray<AdminRiderDirectoryRow>,
  filters: {
    search?: string;
    status?: AdminRiderStatusFilter;
    availability?: AdminRiderAvailabilityFilter;
  }
): AdminRiderDirectoryRow[] {
  const q = String(filters.search || '').trim().toLowerCase();
  const status = filters.status || 'all';
  const availability = filters.availability || 'all';

  return rows.filter((row) => {
    const r = row.rider;
    if (status !== 'all' && r.status !== status) return false;
    if (availability === 'online' && !r.isAvailable) return false;
    if (availability === 'offline' && r.isAvailable) return false;
    if (availability === 'on_delivery' && !row.activeOrder) return false;

    if (!q) return true;
    const haystack = [
      r.fullName,
      r.phone,
      r.email,
      r.zone,
      r.vehicleType,
      r.nidNumber || '',
      r.uid,
      row.restaurantName || '',
      row.activeOrder?.orderNumber || '',
      row.activeOrder?.deliveryArea || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function computeAdminRiderFleetSummary(
  rows: ReadonlyArray<AdminRiderDirectoryRow>
): AdminRiderFleetSummary {
  let approved = 0;
  let pending = 0;
  let suspended = 0;
  let online = 0;
  let onDelivery = 0;

  for (const row of rows) {
    if (row.rider.status === 'approved') approved += 1;
    else if (row.rider.status === 'pending') pending += 1;
    else if (row.rider.status === 'suspended') suspended += 1;

    if (row.rider.isAvailable && row.rider.status === 'approved') online += 1;
    if (row.activeOrder) onDelivery += 1;
  }

  return {
    total: rows.length,
    approved,
    pending,
    suspended,
    online,
    onDelivery,
  };
}
