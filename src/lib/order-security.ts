export type CheckoutSplitMode = 'online_food_cash_delivery' | 'full_online' | 'legacy_cod';

export function isPositiveIntId(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val > 0 && Number.isSafeInteger(val);
}

export function parsePositiveIntId(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return isPositiveIntId(raw) ? raw : null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const num = Number(trimmed);
    return isPositiveIntId(num) ? num : null;
  }
  return null;
}

export function validateContactPhone(
  raw: unknown
): { valid: true; normalized: string } | { valid: false; reason: string } {
  if (typeof raw !== 'string') {
    return { valid: false, reason: 'Please enter a valid contact phone number.' };
  }
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length > 25) {
    return { valid: false, reason: 'Phone number must be between 7 and 25 characters.' };
  }
  if (!/^[+\d\s\-()]+$/.test(trimmed)) {
    return {
      valid: false,
      reason: 'Phone number can only contain digits, +, spaces, hyphens, or parentheses.',
    };
  }
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return {
      valid: false,
      reason: 'Phone number must include 7 to 15 digits (e.g. +8801XXXXXXXXX).',
    };
  }
  if (/^(\d)\1+$/.test(digitsOnly)) {
    return {
      valid: false,
      reason: 'Please enter a real reachable phone number.',
    };
  }
  return { valid: true, normalized: trimmed };
}

export function isValidCoordinatePair(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

export function isValidMediaOrProofUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2_000_000) return false;

  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..') && !/[\s<>"'`]/.test(trimmed);
  }

  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateCheckoutPaymentCompatibility(
  paymentMethod: string,
  paymentSplitMode?: string
):
  | { valid: true; normalizedMethod: string; effectiveSplitMode: CheckoutSplitMode }
  | { valid: false; reason: string } {
  const normalizedMethod = String(paymentMethod || '').trim().toLowerCase();
  if (!normalizedMethod) {
    return { valid: false, reason: 'Please select a valid payment method.' };
  }

  if (normalizedMethod === 'cod') {
    if (
      paymentSplitMode === 'full_online' ||
      paymentSplitMode === 'online_food_cash_delivery'
    ) {
      return {
        valid: false,
        reason: 'Cash on Delivery cannot be combined with an online payment split mode.',
      };
    }
    return {
      valid: true,
      normalizedMethod: 'cod',
      effectiveSplitMode: 'legacy_cod',
    };
  }

  if (paymentSplitMode === 'legacy_cod') {
    return {
      valid: false,
      reason: 'Online payment gateways cannot use legacy Cash on Delivery mode.',
    };
  }

  return {
    valid: true,
    normalizedMethod,
    effectiveSplitMode:
      paymentSplitMode === 'full_online' ? 'full_online' : 'online_food_cash_delivery',
  };
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length, 1);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i += 1) {
    const byteA = i < bytesA.length ? bytesA[i] : 0;
    const byteB = i < bytesB.length ? bytesB[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0 && bytesA.length === bytesB.length;
}

export function canUserTrackFullOrder(ctx: {
  userUid?: string | null;
  userRole?: string | null;
  providedToken?: string | null;
  orderCustomerUid?: string | null;
  orderRiderUid?: string | null;
  orderTrackingToken?: string | null;
  restaurantOwnerUid?: string | null;
}): boolean {
  const role = String(ctx.userRole || '').toLowerCase();
  if (role === 'admin' || role === 'super_admin') return true;
  if (ctx.userUid && ctx.orderCustomerUid && ctx.userUid === ctx.orderCustomerUid) return true;
  if (ctx.userUid && ctx.orderRiderUid && ctx.userUid === ctx.orderRiderUid) return true;
  if (ctx.userUid && ctx.restaurantOwnerUid && ctx.userUid === ctx.restaurantOwnerUid) return true;
  const provided = String(ctx.providedToken || '').trim();
  const expected = String(ctx.orderTrackingToken || '').trim();
  if (provided && expected && constantTimeEqualStrings(provided, expected)) return true;
  return false;
}

export function sanitizeOrderDetailForPublicTracking<
  T extends {
    order: Record<string, any>;
    restaurant?: Record<string, any> | null;
    riderLocation?: Record<string, any> | null;
    nearestRider?: Record<string, any> | null;
    emailLogs?: unknown[];
    transactions?: unknown[];
    [key: string]: any;
  },
>(detail: T): T & { publicRedacted: true } {
  const safeArea = String(detail.order?.deliveryArea || 'Dhaka, Bangladesh').trim();
  const sanitizedOrder = {
    ...detail.order,
    customerUid: '',
    customerName: 'Foodron Customer',
    customerPhone: '',
    customerEmail: '',
    deliveryAddress: safeArea,
    deliveryInstructions: '',
    trackingToken: '',
    paymentTxId: '',
    riderUid: '',
  };

  const sanitizedRestaurant = detail.restaurant
    ? {
        ...detail.restaurant,
        ownerUid: '',
        ownerName: '',
        phone: '',
        email: '',
        tradeLicense: '',
        nidNumber: '',
        payoutMethod: '',
        payoutAccount: '',
      }
    : null;

  const sanitizedRiderLocation = detail.riderLocation
    ? {
        ...detail.riderLocation,
        uid: '',
        phone: '',
      }
    : null;

  const sanitizedNearestRider = detail.nearestRider
    ? {
        ...detail.nearestRider,
        uid: '',
        phone: '',
      }
    : null;

  return {
    ...detail,
    order: sanitizedOrder,
    restaurant: sanitizedRestaurant,
    riderLocation: sanitizedRiderLocation,
    nearestRider: sanitizedNearestRider,
    emailLogs: [],
    transactions: [],
    publicRedacted: true,
  };
}

export function canAccessTrackByEmailLookup(params: {
  requesterUid?: string | null;
  requesterRole?: string | null;
  requesterEmail?: string | null;
  targetEmail: string;
  orderNumber?: string | null;
}): { allowed: true } | { allowed: false; statusCode: number; reason: string } {
  const email = String(params.targetEmail || '').trim().toLowerCase();
  if (!email || !email.includes('@') || email.length > 160) {
    return { allowed: false, statusCode: 400, reason: 'Please provide a valid email address.' };
  }
  const role = String(params.requesterRole || '').toLowerCase();
  const isAdmin = role === 'admin' || role === 'super_admin';
  const isSameAuthenticatedEmail = Boolean(
    params.requesterUid &&
      params.requesterEmail &&
      params.requesterEmail.trim().toLowerCase() === email
  );
  const orderNumber = String(params.orderNumber || '').trim();
  if (!orderNumber && !isAdmin && !isSameAuthenticatedEmail) {
    return {
      allowed: false,
      statusCode: 400,
      reason:
        'Please enter your Order Number (e.g. FD-BD-...) to verify guest tracking lookup, or sign in with this email.',
    };
  }
  return { allowed: true };
}

export function consumeRateLimitSlot(
  buckets: Map<string, number[]>,
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs = Date.now()
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const cutoff = nowMs - windowMs;
  const existing = (buckets.get(key) || []).filter((ts) => ts > cutoff);
  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, existing);
    return { allowed: false, retryAfterSec, remaining: 0 };
  }
  existing.push(nowMs);
  buckets.set(key, existing);
  if (buckets.size > 5000) {
    for (const [k, list] of buckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) buckets.delete(k);
    }
  }
  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, maxRequests - existing.length),
  };
}

export function sanitizeNoteText(raw: unknown, maxLen = 300): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}
