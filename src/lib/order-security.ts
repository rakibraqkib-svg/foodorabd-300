export type CheckoutSplitMode =
  | 'online_food_cash_delivery'
  | 'full_online'
  | 'legacy_cod'
  | 'pay_after_delivery_bkash';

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

const BENGALI_TO_ASCII_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toAsciiDigits(raw: unknown): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  return String(raw).replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII_DIGITS[ch] ?? ch);
}

function isTrivialSequentialDigits(digits: string): boolean {
  if (digits.length < 6) return false;
  let asc = true;
  let desc = true;
  for (let i = 1; i < digits.length; i += 1) {
    const prev = digits.charCodeAt(i - 1) - 48;
    const cur = digits.charCodeAt(i) - 48;
    if ((prev + 1) % 10 !== cur) asc = false;
    if ((prev + 9) % 10 !== cur) desc = false;
    if (!asc && !desc) return false;
  }
  return true;
}

export function isBicycleVehicleTypeOrderSecurity(vehicleType: string | null | undefined): boolean {
  const clean = String(vehicleType || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === 'bicycle' ||
    clean === 'cycle' ||
    clean === 'bycicle' ||
    clean === 'bycikel' ||
    clean.includes('bicycle') ||
    clean.includes('pushbike') ||
    clean.includes('সাইকেল')
  );
}

export function validateContactPhone(
  raw: unknown,
  options?: { strictBangladesh?: boolean }
): { valid: true; normalized: string; e164: string } | { valid: false; reason: string } {
  if (typeof raw !== 'string') {
    return { valid: false, reason: 'Please enter a valid contact phone number.' };
  }
  const trimmed = toAsciiDigits(raw).trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length > 25) {
    return { valid: false, reason: 'Phone number must be between 11 and 25 characters.' };
  }
  if (!/^[+\d\s\-()]+$/.test(trimmed)) {
    return {
      valid: false,
      reason: 'Phone number can only contain digits, +, spaces, hyphens, or parentheses.',
    };
  }

  const compact = trimmed.replace(/[\s\-()]/g, '');
  const digitsOnly = compact.replace(/\D/g, '');
  if (digitsOnly.length < 8 || digitsOnly.length > 15) {
    return {
      valid: false,
      reason: 'Please enter a valid phone number (e.g. 017XXXXXXXX or +88017XXXXXXXX).',
    };
  }
  if (/^(\d)\1+$/.test(digitsOnly) || isTrivialSequentialDigits(digitsOnly)) {
    return {
      valid: false,
      reason: 'Please enter a real reachable phone number (repeated/sequential digits are invalid).',
    };
  }

  // Normalize international 00 prefix or BD country code check
  const withoutPlusOrZeroZero = compact.startsWith('+')
    ? compact.slice(1)
    : compact.startsWith('00')
    ? compact.slice(2)
    : compact;

  const looksLikeBangladesh =
    compact.startsWith('0') ||
    withoutPlusOrZeroZero.startsWith('880') ||
    withoutPlusOrZeroZero.startsWith('8801');

  if (looksLikeBangladesh) {
    const bdLocal = withoutPlusOrZeroZero.startsWith('880')
      ? `0${withoutPlusOrZeroZero.slice(3)}`
      : withoutPlusOrZeroZero.startsWith('88')
      ? withoutPlusOrZeroZero.slice(2)
      : withoutPlusOrZeroZero;

    if (/^01[3-9]\d{8}$/.test(bdLocal)) {
      return { valid: true, normalized: trimmed, e164: `+88${bdLocal}` };
    }

    // Bangladesh landline (Dhaka 02 + 7-8 digits or regional 0X + 7-8 digits)
    if (!options?.strictBangladesh && /^02\d{7,8}$/.test(bdLocal)) {
      return { valid: true, normalized: trimmed, e164: `+88${bdLocal}` };
    }

    return {
      valid: false,
      reason:
        'Please enter a valid 11-digit Bangladesh mobile number starting with 013–019 (e.g. 017XXXXXXXX or +88017XXXXXXXX).',
    };
  }

  if (options?.strictBangladesh) {
    return {
      valid: false,
      reason:
        'Please enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX or +88017XXXXXXXX).',
    };
  }

  // Non-BD numbers must be explicit E.164 international format (+<country><number>)
  if (!compact.startsWith('+') || !/^\+[1-9]\d{7,14}$/.test(compact)) {
    return {
      valid: false,
      reason:
        'Enter an 11-digit Bangladesh number (017XXXXXXXX) or international format with + country code.',
    };
  }

  return { valid: true, normalized: trimmed, e164: compact };
}

export function validateBangladeshPhone(
  raw: unknown
): { valid: true; normalized: string; e164: string } | { valid: false; reason: string } {
  return validateContactPhone(raw, { strictBangladesh: true });
}

export function validateBangladeshNid(
  raw: unknown,
  options?: { required?: boolean }
): { valid: true; normalized: string } | { valid: false; reason: string } {
  const ascii = toAsciiDigits(typeof raw === 'string' ? raw : '').trim();
  if (!ascii) {
    if (options?.required) {
      return {
        valid: false,
        reason: 'Please enter your 10, 13, or 17 digit Bangladesh NID number.',
      };
    }
    return { valid: true, normalized: '' };
  }

  if (!/^[\d\s-]+$/.test(ascii)) {
    return {
      valid: false,
      reason: 'NID number must contain digits only (10, 13, or 17 digits — no letters or symbols).',
    };
  }

  const digits = ascii.replace(/[\s-]+/g, '');
  if (!/^(?:\d{10}|\d{13}|\d{17})$/.test(digits)) {
    return {
      valid: false,
      reason: 'Bangladesh NID must be strictly 10, 13, or 17 digits (e.g. 1995269123456).',
    };
  }

  if (/^(\d)\1+$/.test(digits) || isTrivialSequentialDigits(digits)) {
    return {
      valid: false,
      reason: 'Please enter a real NID number (repeated or sequential digits like 1234567890 are invalid).',
    };
  }

  if (digits.length === 17) {
    const birthYear = Number(digits.slice(0, 4));
    const maxAllowedYear = new Date().getUTCFullYear() - 14;
    if (!Number.isInteger(birthYear) || birthYear < 1920 || birthYear > maxAllowedYear) {
      return {
        valid: false,
        reason: '17-digit NID must begin with a valid birth year (e.g. 1995...) followed by 13 digits.',
      };
    }
  }

  return { valid: true, normalized: digits };
}

const FAKE_LICENSE_PREFIX_RE = /^(?:TEST|FAKE|DEMO|NONE|NULL|NA|ABCD|XXXX|QWER|ASDF|ADMIN|USER)/i;

export function validateBangladeshDrivingLicense(
  raw: unknown
): { valid: true; normalized: string } | { valid: false; reason: string } {
  const ascii = toAsciiDigits(typeof raw === 'string' ? raw : '').trim().toUpperCase();
  if (!ascii) {
    return {
      valid: false,
      reason: 'Please enter a valid BRTA Driving License number (e.g. DK0123456CL0001).',
    };
  }
  if (!/^[A-Z0-9\s\-/]+$/.test(ascii)) {
    return {
      valid: false,
      reason: 'Driving License can only contain letters, digits, hyphens, or slashes.',
    };
  }
  const compact = ascii.replace(/[\s\-/]+/g, '');
  if (compact.length < 10 || compact.length > 18) {
    return {
      valid: false,
      reason: 'BRTA Driving License must be 10 to 18 characters (e.g. DK0123456CL0001).',
    };
  }
  if (FAKE_LICENSE_PREFIX_RE.test(compact)) {
    return {
      valid: false,
      reason: 'Please enter your real BRTA Driving License number (placeholder text is not allowed).',
    };
  }
  // BRTA smart/legacy licenses start with 2-5 letters (circle code like DK, DHK, CTG, SYL, DL) + >=6 digits
  if (!/^[A-Z]{2,5}[A-Z0-9]{6,15}$/.test(compact)) {
    return {
      valid: false,
      reason:
        'BRTA Driving License must start with a valid circle code (e.g. DK, DHK, CTG, DL) followed by license digits.',
    };
  }
  const digitsOnly = compact.replace(/\D/g, '');
  if (digitsOnly.length < 6) {
    return {
      valid: false,
      reason: 'Driving License number must include at least 6 numeric digits.',
    };
  }
  if (/(\d)\1{5,}/.test(digitsOnly) || isTrivialSequentialDigits(digitsOnly)) {
    return {
      valid: false,
      reason: 'Please enter a real Driving License number (repeated or sequential digits are invalid).',
    };
  }
  return { valid: true, normalized: ascii.replace(/\s+/g, '') };
}

export function validateRiderNidOrLicense(
  raw: unknown,
  vehicleType: string | null | undefined,
  options?: { optionalForAll?: boolean }
): { valid: true; normalized: string; kind: 'none' | 'nid' | 'license' } | { valid: false; reason: string } {
  const ascii = toAsciiDigits(typeof raw === 'string' ? raw : '').trim();
  const isBicycle = isBicycleVehicleTypeOrderSecurity(vehicleType);

  if (!ascii) {
    if (isBicycle || options?.optionalForAll) {
      return { valid: true, normalized: '', kind: 'none' };
    }
    return {
      valid: false,
      reason:
        'Please enter a valid 10/13/17-digit NID or BRTA Driving License (or select Bicycle if riding without a license).',
    };
  }

  if (isBicycle) {
    // Bicycle riders do not need a driving license; if provided, validate as NID (or real license if entered)
    const nidRes = validateBangladeshNid(ascii, { required: true });
    if (nidRes.valid) {
      return { valid: true, normalized: nidRes.normalized, kind: 'nid' };
    }
    return {
      valid: false,
      reason: 'For Bicycle riders, optional NID must be 10, 13, or 17 real digits (e.g. 1995269123456).',
    };
  }

  // Non-bicycle riders: accept valid Bangladesh NID OR valid BRTA Driving License
  if (/^[\d\s-]+$/.test(ascii)) {
    const nidRes = validateBangladeshNid(ascii, { required: true });
    if (nidRes.valid) {
      return { valid: true, normalized: nidRes.normalized, kind: 'nid' };
    }
    return { valid: false, reason: nidRes.reason };
  }

  const licRes = validateBangladeshDrivingLicense(ascii);
  if (licRes.valid) {
    return { valid: true, normalized: licRes.normalized, kind: 'license' };
  }
  return {
    valid: false,
    reason:
      'Enter a valid 10/13/17-digit NID (e.g. 1995269123456) or BRTA Driving License (e.g. DK0123456CL0001).',
  };
}

export function validateBangladeshTradeLicense(
  raw: unknown,
  options?: { required?: boolean }
): { valid: true; normalized: string } | { valid: false; reason: string } {
  const ascii = toAsciiDigits(typeof raw === 'string' ? raw : '').trim().replace(/\s+/g, ' ');
  if (!ascii) {
    if (options?.required !== false) {
      return {
        valid: false,
        reason: 'Please enter a valid Trade License number (e.g. TRAD/DSCC/2026-8841).',
      };
    }
    return { valid: true, normalized: '' };
  }
  if (ascii.length < 6 || ascii.length > 40) {
    return {
      valid: false,
      reason: 'Trade License number must be between 6 and 40 characters (e.g. TRAD/DSCC/2026-8841).',
    };
  }
  if (!/^[A-Za-z0-9/\-\s.]+$/.test(ascii)) {
    return {
      valid: false,
      reason: 'Trade License can only contain letters, digits, /, -, and dots.',
    };
  }
  const compact = ascii.replace(/[^A-Za-z0-9]/g, '');
  if (compact.length < 6) {
    return {
      valid: false,
      reason: 'Trade License must contain at least 6 alphanumeric characters.',
    };
  }
  if (
    FAKE_LICENSE_PREFIX_RE.test(compact) ||
    /\b(test|fake|demo|none|null|sample|asdf|qwer|xyz|n\/a)\b/i.test(ascii)
  ) {
    return {
      valid: false,
      reason: 'Please enter an authentic Trade License number (placeholder values are not allowed).',
    };
  }
  const digitsOnly = compact.replace(/\D/g, '');
  if (digitsOnly.length < 4) {
    return {
      valid: false,
      reason: 'Trade License must contain at least 4 numeric digits (e.g. TRAD/DSCC/2026-8841).',
    };
  }
  if (/^(\d)\1+$/.test(digitsOnly) || isTrivialSequentialDigits(digitsOnly)) {
    return {
      valid: false,
      reason: 'Please enter a real Trade License number (repeated or sequential digits are invalid).',
    };
  }
  return { valid: true, normalized: ascii.toUpperCase() };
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
      paymentSplitMode === 'online_food_cash_delivery' ||
      paymentSplitMode === 'pay_after_delivery_bkash'
    ) {
      return {
        valid: false,
        reason: 'Cash on Delivery cannot be combined with an online or bKash split mode.',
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

  if (paymentSplitMode === 'pay_after_delivery_bkash') {
    if (normalizedMethod !== 'bkash') {
      return {
        valid: false,
        reason: 'Pay-after-delivery mode requires bKash as the payment method.',
      };
    }
    return {
      valid: true,
      normalizedMethod: 'bkash',
      effectiveSplitMode: 'pay_after_delivery_bkash',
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
    customerLiveLocation: null,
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
    customerLiveLocation: null,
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
