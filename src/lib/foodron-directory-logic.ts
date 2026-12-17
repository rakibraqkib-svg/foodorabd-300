export type FoodronServiceAreaCode = 'gulshan' | 'banani' | 'bashundhara';

export type AvailabilityOverride =
  | 'auto'
  | 'open_now'
  | 'closed'
  | 'temporarily_unavailable'
  | 'ordering_paused';

export type RestaurantLiveStatusCode =
  | 'open_now'
  | 'closed'
  | 'temporarily_unavailable'
  | 'ordering_paused';

export interface FoodronServiceAreaDef {
  code: FoodronServiceAreaCode;
  name: 'Gulshan' | 'Banani' | 'Bashundhara R/A';
  nameBn: string;
  lat: number;
  lng: number;
  defaultDeliveryFee: number;
  defaultMinOrder: number;
}

export const FOODRON_SERVICE_AREAS: readonly FoodronServiceAreaDef[] = [
  {
    code: 'gulshan',
    name: 'Gulshan',
    nameBn: 'গুলশান',
    lat: 23.7925,
    lng: 90.4078,
    defaultDeliveryFee: 60,
    defaultMinOrder: 250,
  },
  {
    code: 'banani',
    name: 'Banani',
    nameBn: 'বনানী',
    lat: 23.7937,
    lng: 90.4066,
    defaultDeliveryFee: 60,
    defaultMinOrder: 250,
  },
  {
    code: 'bashundhara',
    name: 'Bashundhara R/A',
    nameBn: 'বসুন্ধরা আবাসিক এলাকা',
    lat: 23.8151,
    lng: 90.4255,
    defaultDeliveryFee: 60,
    defaultMinOrder: 250,
  },
] as const;

export const DIRECTORY_ONLY_NOTICE_EN =
  'Restaurant information only – Online ordering currently unavailable.';
export const DIRECTORY_ONLY_NOTICE_BN =
  'শুধুমাত্র রেস্টুরেন্টের তথ্য প্রদর্শিত হচ্ছে – অনলাইন অর্ডারিং বর্তমানে বন্ধ রয়েছে।';

export function normalizeFoodronServiceArea(
  raw?: string | null
): FoodronServiceAreaDef | null {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase();
  if (!cleaned) return null;

  if (
    cleaned.includes('gulshan') ||
    cleaned.includes('গুলশান')
  ) {
    return FOODRON_SERVICE_AREAS[0];
  }
  if (
    cleaned.includes('banani') ||
    cleaned.includes('বনানী')
  ) {
    return FOODRON_SERVICE_AREAS[1];
  }
  if (
    cleaned.includes('bashundhara') ||
    cleaned.includes('বসুন্ধরা')
  ) {
    return FOODRON_SERVICE_AREAS[2];
  }
  return null;
}

export function validateFoodronServiceArea(
  rawArea?: string | null,
  activeAreas?: Array<{ code: string; name: string; isActive: boolean }>
):
  | { valid: true; area: FoodronServiceAreaDef }
  | { valid: false; reason: string } {
  const matched = normalizeFoodronServiceArea(rawArea);
  if (!matched) {
    return {
      valid: false,
      reason:
        'FOODRON currently delivers ONLY in Gulshan, Banani, and Bashundhara R/A.',
    };
  }
  if (activeAreas && activeAreas.length > 0) {
    const dbRow = activeAreas.find((a) => a.code === matched.code);
    if (dbRow && !dbRow.isActive) {
      return {
        valid: false,
        reason: `Service in ${matched.name} is currently paused by FOODRON Admin.`,
      };
    }
  }
  return { valid: true, area: matched };
}

export function getDhakaLocalTimeMinutes(nowDate: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(nowDate);
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const minStr = parts.find((p) => p.type === 'minute')?.value ?? '00';
    let hour = Number(hourStr);
    if (hour === 24) hour = 0;
    const minute = Number(minStr);
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      return Math.max(0, Math.min(1439, hour * 60 + minute));
    }
  } catch {
    // Fallback to UTC+6 arithmetic
  }
  const dhakaMs = nowDate.getTime() + 6 * 60 * 60 * 1000;
  const d = new Date(dhakaMs);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function getDhakaLocalWeekday(nowDate: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      weekday: 'short',
    }).format(nowDate);
  } catch {
    const dhakaMs = nowDate.getTime() + 6 * 60 * 60 * 1000;
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[new Date(dhakaMs).getUTCDay()] || 'Sat';
  }
}

export function formatDhakaClockTime(nowDate: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(nowDate);
  } catch {
    const mins = getDhakaLocalTimeMinutes(nowDate);
    const h = Math.floor(mins / 60);
    const m = String(mins % 60).padStart(2, '0');
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${m} ${suffix}`;
  }
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

function toBnDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

const WEEKDAY_META: Record<
  string,
  { en: string; enShort: string; bn: string; bnShort: string }
> = {
  Sun: { en: 'Sunday', enShort: 'Sun', bn: 'রবিবার', bnShort: 'রবি' },
  Mon: { en: 'Monday', enShort: 'Mon', bn: 'সোমবার', bnShort: 'সোম' },
  Tue: { en: 'Tuesday', enShort: 'Tue', bn: 'মঙ্গলবার', bnShort: 'মঙ্গল' },
  Wed: { en: 'Wednesday', enShort: 'Wed', bn: 'বুধবার', bnShort: 'বুধ' },
  Thu: { en: 'Thursday', enShort: 'Thu', bn: 'বৃহস্পতিবার', bnShort: 'বৃহঃ' },
  Fri: { en: 'Friday', enShort: 'Fri', bn: 'শুক্রবার', bnShort: 'শুক্র' },
  Sat: { en: 'Saturday', enShort: 'Sat', bn: 'শনিবার', bnShort: 'শনি' },
};

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const BN_MONTHS_FULL = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;

function getBanglaDayPeriod(hour24: number): string {
  if (hour24 >= 4 && hour24 < 6) return 'ভোর';
  if (hour24 >= 6 && hour24 < 12) return 'সকাল';
  if (hour24 >= 12 && hour24 < 15) return 'দুপুর';
  if (hour24 >= 15 && hour24 < 18) return 'বিকাল';
  if (hour24 >= 18 && hour24 < 20) return 'সন্ধ্যা';
  return 'রাত';
}

export interface DhakaDateTimeDisplay {
  weekday: string;
  weekdayShort: string;
  date: string;
  time: string;
  fullLabel: string;
  compactLabel: string;
}

export function formatDhakaDateTimeStatus(
  input: Date | string | number = new Date(),
  lang: 'en' | 'bn' = 'en',
  options?: { includeSeconds?: boolean }
): DhakaDateTimeDisplay {
  const dateObj = input instanceof Date ? input : new Date(input);
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const includeSeconds = options?.includeSeconds ?? true;

  let weekdayKey = 'Sat';
  let year = 2026;
  let monthIndex = 0;
  let day = 1;
  let hour24 = 0;
  let minute = 0;
  let second = 0;

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      weekday: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(safeDate);
    const getPart = (t: string) => parts.find((p) => p.type === t)?.value;
    weekdayKey = getPart('weekday') || weekdayKey;
    year = Number(getPart('year')) || year;
    monthIndex = Math.max(0, Math.min(11, (Number(getPart('month')) || 1) - 1));
    day = Number(getPart('day')) || day;
    hour24 = Number(getPart('hour'));
    if (hour24 === 24) hour24 = 0;
    if (!Number.isFinite(hour24)) hour24 = 0;
    minute = Number(getPart('minute')) || 0;
    second = Number(getPart('second')) || 0;
  } catch {
    const dhakaMs = safeDate.getTime() + 6 * 60 * 60 * 1000;
    const d = new Date(dhakaMs);
    const dayKeys = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    weekdayKey = dayKeys[d.getUTCDay()] || 'Sat';
    year = d.getUTCFullYear();
    monthIndex = d.getUTCMonth();
    day = d.getUTCDate();
    hour24 = d.getUTCHours();
    minute = d.getUTCMinutes();
    second = d.getUTCSeconds();
  }

  const wd = WEEKDAY_META[weekdayKey] || WEEKDAY_META.Sat;
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minPadded = String(minute).padStart(2, '0');
  const secPadded = String(second).padStart(2, '0');

  if (lang === 'bn') {
    const dateStr = `${toBnDigits(day)} ${BN_MONTHS_FULL[monthIndex]} ${toBnDigits(year)}`;
    const compactDateStr = `${toBnDigits(day)} ${BN_MONTHS_FULL[monthIndex]}`;
    const period = getBanglaDayPeriod(hour24);
    const timeDigits = includeSeconds
      ? `${toBnDigits(h12)}:${toBnDigits(minPadded)}:${toBnDigits(secPadded)}`
      : `${toBnDigits(h12)}:${toBnDigits(minPadded)}`;
    const timeStr = `${period} ${timeDigits}`;
    return {
      weekday: wd.bn,
      weekdayShort: wd.bnShort,
      date: dateStr,
      time: timeStr,
      fullLabel: `${wd.bn}, ${dateStr} · ${timeStr}`,
      compactLabel: `${wd.bn}, ${compactDateStr} · ${timeStr}`,
    };
  }

  const dateStr = `${String(day).padStart(2, '0')} ${EN_MONTHS_SHORT[monthIndex]} ${year}`;
  const compactDateStr = `${String(day).padStart(2, '0')} ${EN_MONTHS_SHORT[monthIndex]}`;
  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  const timeStr = includeSeconds
    ? `${h12}:${minPadded}:${secPadded} ${ampm}`
    : `${h12}:${minPadded} ${ampm}`;
  return {
    weekday: wd.en,
    weekdayShort: wd.enShort,
    date: dateStr,
    time: timeStr,
    fullLabel: `${wd.en}, ${dateStr} · ${timeStr}`,
    compactLabel: `${wd.enShort}, ${compactDateStr} · ${timeStr}`,
  };
}

export function formatMinutesAsClock12h(totalMins: number): string {
  const normalized = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = String(normalized % 60).padStart(2, '0');
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m} ${suffix}`;
}

export function parseTimeStringMinutes(
  raw?: string | null,
  fallbackMinutes = 690,
  isClosing = false
): number {
  const cleaned = String(raw || '').trim().toUpperCase();
  if (!cleaned) return fallbackMinutes;

  const amPmMatch = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (amPmMatch) {
    let hour = Number(amPmMatch[1]);
    const min = amPmMatch[2] ? Number(amPmMatch[2]) : 0;
    const meridiem = amPmMatch[3];
    if (hour >= 1 && hour <= 12 && min >= 0 && min < 60) {
      if (meridiem === 'AM' && hour === 12) {
        if (isClosing && min === 0) return 1440;
        hour = 0;
      }
      if (meridiem === 'PM' && hour < 12) hour += 12;
      return hour * 60 + min;
    }
  }

  const h24Match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (h24Match) {
    const hour = Number(h24Match[1]);
    const min = Number(h24Match[2]);
    if (hour === 24 && min === 0) {
      return isClosing ? 1440 : 0;
    }
    if (hour >= 0 && hour <= 23 && min >= 0 && min < 60) {
      return hour * 60 + min;
    }
  }

  return fallbackMinutes;
}

export function isWithinOpeningWindow(
  currentMins: number,
  openingMins: number,
  closingMins: number
): boolean {
  if (openingMins === closingMins) return true;
  if (closingMins > openingMins) {
    return currentMins >= openingMins && currentMins < closingMins;
  }
  // Overnight window (e.g., 9:30 AM to 2:00 AM next day -> current >= 09:30 or current < 02:00)
  return currentMins >= openingMins || currentMins < closingMins;
}

const TIME_RANGE_REGEX =
  /(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\s*[–—-]\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM))/i;

export function resolveScheduleWindowMinutes(
  restaurant: {
    openingTime?: string | null;
    closingTime?: string | null;
    openingHours?: string | null;
  },
  nowDate: Date = new Date()
): {
  openingMins: number;
  closingMins: number;
  openingLabel: string;
  closingLabel: string;
} {
  const weekday = getDhakaLocalWeekday(nowDate);
  const isFriday = weekday === 'Fri';
  const rawHours = String(restaurant.openingHours || '').trim();

  if (rawHours) {
    // Check for Friday override inside parentheses or semicolon-separated clause
    const parenFri = rawHours.match(/\(friday\s+([^)]+)\)/i);
    if (isFriday && parenFri?.[1]) {
      const m = parenFri[1].match(TIME_RANGE_REGEX);
      if (m) {
        const openingMins = parseTimeStringMinutes(m[1], 14 * 60, false);
        const closingMins = parseTimeStringMinutes(m[2], 23 * 60, true);
        return {
          openingMins,
          closingMins,
          openingLabel: formatMinutesAsClock12h(openingMins),
          closingLabel: formatMinutesAsClock12h(closingMins),
        };
      }
    }

    const clauses = rawHours.split(';').map((c) => c.trim()).filter(Boolean);
    if (clauses.length > 1) {
      const friClause = clauses.find((c) => /fri/i.test(c));
      const nonFriClause = clauses.find((c) => !/^fri/i.test(c));
      const chosen = isFriday ? friClause || clauses[0] : nonFriClause || clauses[0];
      const m = chosen?.match(TIME_RANGE_REGEX);
      if (m) {
        const openingMins = parseTimeStringMinutes(m[1], 11 * 60, false);
        const closingMins = parseTimeStringMinutes(m[2], 23 * 60, true);
        return {
          openingMins,
          closingMins,
          openingLabel: formatMinutesAsClock12h(openingMins),
          closingLabel: formatMinutesAsClock12h(closingMins),
        };
      }
    }
  }

  let openStr = String(restaurant.openingTime || '').trim();
  let closeStr = String(restaurant.closingTime || '').trim();
  if ((!openStr || !closeStr) && rawHours) {
    const basePart = rawHours.replace(/\([^)]*\)/g, '').trim();
    const m = basePart.match(TIME_RANGE_REGEX);
    if (m) {
      if (!openStr) openStr = m[1];
      if (!closeStr) closeStr = m[2];
    }
  }

  const openingMins = parseTimeStringMinutes(openStr, 11 * 60 + 30, false);
  const closingMins = parseTimeStringMinutes(closeStr, 23 * 60 + 30, true);
  return {
    openingMins,
    closingMins,
    openingLabel: formatMinutesAsClock12h(openingMins),
    closingLabel: formatMinutesAsClock12h(closingMins),
  };
}

export interface RestaurantLiveStatusResult {
  code: RestaurantLiveStatusCode;
  labelEn: string;
  labelBn: string;
  closedUntilEn: string | null;
  closedUntilBn: string | null;
  isOpenNow: boolean;
  orderingEnabled: boolean;
  canOrder: boolean;
  directoryNoticeEn: string | null;
  directoryNoticeBn: string | null;
}

export function normalizeAvailabilityOverride(raw?: string | null): AvailabilityOverride {
  const val = String(raw || '').trim().toLowerCase();
  if (
    val === 'open_now' ||
    val === 'closed' ||
    val === 'temporarily_unavailable' ||
    val === 'ordering_paused'
  ) {
    return val;
  }
  return 'auto';
}

export function computeRestaurantLiveStatus(
  restaurant: {
    status?: string | null;
    isOpen?: boolean | null;
    orderingEnabled?: boolean | null;
    availabilityOverride?: string | null;
    openingTime?: string | null;
    closingTime?: string | null;
    openingHours?: string | null;
  },
  nowDate: Date = new Date()
): RestaurantLiveStatusResult {
  const orderingEnabled = Boolean(restaurant.orderingEnabled);
  const override = normalizeAvailabilityOverride(restaurant.availabilityOverride);
  const schedule = resolveScheduleWindowMinutes(restaurant, nowDate);

  let code: RestaurantLiveStatusCode = 'open_now';
  if (restaurant.status && restaurant.status !== 'approved') {
    code = 'temporarily_unavailable';
  } else if (override === 'temporarily_unavailable') {
    code = 'temporarily_unavailable';
  } else if (override === 'ordering_paused') {
    code = 'ordering_paused';
  } else if (override === 'closed' || restaurant.isOpen === false) {
    code = 'closed';
  } else if (override === 'open_now') {
    code = 'open_now';
  } else {
    const currentDhakaMins = getDhakaLocalTimeMinutes(nowDate);
    code = isWithinOpeningWindow(currentDhakaMins, schedule.openingMins, schedule.closingMins)
      ? 'open_now'
      : 'closed';
  }

  const labels: Record<RestaurantLiveStatusCode, { en: string; bn: string }> = {
    open_now: { en: 'Open Now', bn: 'এখন খোলা' },
    closed: { en: 'Closed', bn: 'বন্ধ' },
    temporarily_unavailable: { en: 'Temporarily Unavailable', bn: 'সাময়িকভাবে অনুপলব্ধ' },
    ordering_paused: { en: 'Ordering Paused', bn: 'অর্ডার সাময়িকভাবে বিরতিতে' },
  };

  const isOpenNow = code === 'open_now';
  const canOrder = orderingEnabled && isOpenNow;
  const closedUntilEn =
    code === 'closed' ? `Closed until ${schedule.openingLabel}` : null;
  const closedUntilBn =
    code === 'closed' ? `${schedule.openingLabel} পর্যন্ত বন্ধ` : null;

  return {
    code,
    labelEn: labels[code].en,
    labelBn: labels[code].bn,
    closedUntilEn,
    closedUntilBn,
    isOpenNow,
    orderingEnabled,
    canOrder,
    directoryNoticeEn: orderingEnabled ? null : DIRECTORY_ONLY_NOTICE_EN,
    directoryNoticeBn: orderingEnabled ? null : DIRECTORY_ONLY_NOTICE_BN,
  };
}

export interface FoodronMenuBlueprintItem {
  category: string;
  name: string;
  nameBn: string;
  description: string;
  imageUrl: string;
  price: number;
  discountPrice?: number | null;
  variationsJson: Array<{ name: string; priceDelta: number }>;
  addonsJson: Array<{ name: string; price: number }>;
  isAvailable: boolean;
  isPopular: boolean;
}

export interface FoodronDirectoryRestaurantSeed {
  ownerUid: string;
  name: string;
  nameBn: string;
  slug: string;
  description: string;
  cuisine: string;
  area: 'Gulshan' | 'Banani' | 'Bashundhara R/A';
  address: string;
  lat: number;
  lng: number;
  phone: string;
  email: string;
  coverUrl: string;
  deliveryTimeMin: number;
  deliveryFee: number;
  minOrder: number;
  priceTier: string;
  rating: string;
  reviewCount: number;
  discountPct: number;
  openingHours: string;
  openingTime: string;
  closingTime: string;
  menuVerifiedAt: string;
  menuItems: FoodronMenuBlueprintItem[];
}

const IMG_HERO = '/src/assets/images/hero_dhaka_feast_1794831374659.jpg';
const IMG_BIRIYANI = '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg';
const IMG_BURGER = '/src/assets/images/food_gourmet_burger_1794831375029.jpg';
const IMG_PIZZA = '/src/assets/images/food_artisan_pizza_1794831375026.jpg';
const IMG_ASIAN = '/src/assets/images/food_asian_momos_1794831375934.jpg';
const IMG_DESSERT = '/src/assets/images/food_cafe_dessert_1794831375892.jpg';
const IMG_BANGLA = '/src/assets/images/food_bangla_platter_1794831377030.jpg';
const IMG_KABAB = '/src/assets/images/food_tandoori_kabab_1794831377175.jpg';

export const FOODRON_MENU_VERIFIED_DATE = '2026-12-13';

export const FOODRON_15_RESTAURANTS: FoodronDirectoryRestaurantSeed[] = [
  // ── BASHUNDHARA R/A (5) ──────────────────────────────────────────────
  {
    ownerUid: 'owner-kacchibhai-bashundhara',
    name: 'Kacchi Bhai – Bashundhara',
    nameBn: 'কাচ্চি ভাই – বসুন্ধরা',
    slug: 'kacchi-bhai-bashundhara',
    description:
      'Authentic Bashmoti Kacchi, Chui Jhal Beef, Jali Kabab & Shahi Borhani at Bashundhara R/A Gate.',
    cuisine: 'Biriyani',
    area: 'Bashundhara R/A',
    address: 'Bashundhara R/A Gate, Nosor Tower, Dhaka-1229',
    lat: 23.8136,
    lng: 90.4227,
    phone: '+880 1712-744447',
    email: 'kacchibhai.bashundhara@gmail.com',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 30,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 4120,
    discountPct: 0,
    openingHours: '11:30 AM–11:30 PM',
    openingTime: '11:30',
    closingTime: '23:30',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Kacchi Platter',
        name: 'Bashmoti Kacchi (1:1)',
        nameBn: 'বাসমতী কাচ্চি (১:১)',
        description:
          'Verified regular serving of fragrant basmati rice slow-cooked with marinated mutton and boiled potato.',
        imageUrl: IMG_BIRIYANI,
        price: 499,
        discountPrice: null,
        variationsJson: [
          { name: '1 Person (1:1)', priceDelta: 0 },
          { name: '3 Persons (1:3)', priceDelta: 990 },
          { name: '5 Persons (1:5)', priceDelta: 1950 },
        ],
        addonsJson: [
          { name: 'Shahi Borhani (250ml)', price: 70 },
          { name: 'Jali Kabab', price: 85 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Combo Platter',
        name: 'Bashmoti Kacchi with Borhani & Firni',
        nameBn: 'বাসমতী কাচ্চি, বোরহানি ও ফিরনি কম্বো',
        description: 'Classic Kacchi Bhai platter served with chilled shahi borhani and creamy firni.',
        imageUrl: IMG_HERO,
        price: 620,
        discountPrice: null,
        variationsJson: [{ name: 'Single Platter', priceDelta: 0 }],
        addonsJson: [{ name: 'Extra Jali Kabab', price: 85 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Tehari & Polao',
        name: 'Chui Jhal Beef & Plain Polao',
        nameBn: 'চুইঝাল বিফ ও সাদা পোলাও',
        description: 'Slow-braised Khulna-style chui jhal beef curry paired with aromatic chinigura polao.',
        imageUrl: IMG_BANGLA,
        price: 390,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Portion', priceDelta: 0 }],
        addonsJson: [{ name: 'Roast Chicken Piece', price: 150 }],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-sultansdine-bashundhara',
    name: "Sultan's Dine – Bashundhara",
    nameBn: 'সুলতানস ডাইন – বসুন্ধরা',
    slug: 'sultans-dine-bashundhara',
    description:
      'Signature copper-handi Kacchi Biriyani, Chicken Roast & Shahi Morog Polao on Bashundhara Road.',
    cuisine: 'Biriyani',
    area: 'Bashundhara R/A',
    address: 'KA-11/2, Below Apex Showroom, Bashundhara Road, Dhaka-1229',
    lat: 23.8138,
    lng: 90.4234,
    phone: '+880 9610-916250',
    email: 'sultansdine.bashundhara@gmail.com',
    coverUrl: IMG_HERO,
    deliveryTimeMin: 30,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳৳',
    rating: '4.9',
    reviewCount: 3890,
    discountPct: 0,
    openingHours: '12 PM–11 PM',
    openingTime: '12:00',
    closingTime: '23:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Signature Kacchi',
        name: 'Traditional Mutton Kacchi (Half)',
        nameBn: 'ঐতিহ্যবাহী মাটন কাচ্চি (হাফ)',
        description: 'Saffron-infused basmati kacchi with tender bone-in mutton and ghee.',
        imageUrl: IMG_BIRIYANI,
        price: 520,
        discountPrice: null,
        variationsJson: [
          { name: 'Half (1 Person)', priceDelta: 0 },
          { name: 'Full (2 Persons)', priceDelta: 480 },
        ],
        addonsJson: [
          { name: 'Borhani (Glass)', price: 75 },
          { name: 'Jali Kabab', price: 90 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Polao & Specials',
        name: 'Kacchi Khadok Combo (With Roast & Borhani)',
        nameBn: 'কাচ্চি খাদক কম্বো',
        description: 'Mutton Kacchi paired with Shahi Chicken Roast, Jali Kabab and Borhani.',
        imageUrl: IMG_HERO,
        price: 680,
        discountPrice: null,
        variationsJson: [{ name: 'Single Box', priceDelta: 0 }],
        addonsJson: [{ name: 'Zafrani Firni', price: 95 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Sides & Drinks',
        name: 'Beef Rezala with Shahi Polao',
        nameBn: 'বিফ রেজালা ও শাহী পোলাও',
        description: 'Rich Old Dhaka style creamy beef rezala served with aromatic polao.',
        imageUrl: IMG_BANGLA,
        price: 440,
        discountPrice: null,
        variationsJson: [{ name: 'Single Plate', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-pizzaburg-bashundhara',
    name: 'PizzaBurg – Bashundhara',
    nameBn: 'পিৎজাবার্গ – বসুন্ধরা',
    slug: 'pizzaburg-bashundhara',
    description:
      'Hand-tossed cheesy pizzas, meatbox specials, and gourmet loaded burgers on Bashundhara Road.',
    cuisine: 'Pizza',
    area: 'Bashundhara R/A',
    address: '9/KA, Hazi Abdul Latif Mansion, Bashundhara Road, Dhaka-1229',
    lat: 23.8143,
    lng: 90.4244,
    phone: '+880 1892-698866',
    email: 'pizzaburg.bashundhara@gmail.com',
    coverUrl: IMG_PIZZA,
    deliveryTimeMin: 35,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.7',
    reviewCount: 2940,
    discountPct: 0,
    openingHours: '11 AM–11 PM (Friday 2 PM–11 PM)',
    openingTime: '11:00',
    closingTime: '23:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Signature Pizza',
        name: 'Cheddar Cream Pizza (Medium 9")',
        nameBn: 'চেডার ক্রিম পিৎজা (৯ ইঞ্চি)',
        description: 'Rich cheddar cream sauce, smoked chicken, mushrooms, mozzarella, and black olives.',
        imageUrl: IMG_PIZZA,
        price: 685,
        discountPrice: null,
        variationsJson: [
          { name: 'Medium (9 inch)', priceDelta: 0 },
          { name: 'Large (12 inch)', priceDelta: 340 },
        ],
        addonsJson: [{ name: 'Extra Mozzarella Crust', price: 140 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Meatbox & Pasta',
        name: 'Four Seasons Cheesy Pizza (Medium 9")',
        nameBn: 'ফোর সিজনস চিজি পিৎজা (৯ ইঞ্চি)',
        description: 'Four topping quarters with pepperoni, BBQ chicken, sausage, and sweet corn.',
        imageUrl: IMG_PIZZA,
        price: 720,
        discountPrice: null,
        variationsJson: [
          { name: 'Medium (9 inch)', priceDelta: 0 },
          { name: 'Large (12 inch)', priceDelta: 360 },
        ],
        addonsJson: [{ name: 'Garlic Mayo Dip', price: 50 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Meatbox',
        name: 'Sausage Carnival Meatbox',
        nameBn: 'সসেজ কার্নিভাল মিটবক্স',
        description: 'Crispy fries loaded with smoked chicken, sliced beef sausage, and garlic cheese sauce.',
        imageUrl: IMG_BURGER,
        price: 335,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Box', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-khanas-clubhouse',
    name: "Khana's – The Club House",
    nameBn: 'খানাস – দ্য ক্লাব হাউস',
    slug: 'khanas-the-club-house',
    description:
      'Popular Bashundhara hangout on New Apollo Road known for Naga Drumsticks, Gourmet Burgers, Cold Coffee & Rice Bowls.',
    cuisine: 'Burger',
    area: 'Bashundhara R/A',
    address: '442, New Apollo Road, Dhalibari, Bashundhara R/A, Dhaka-1229',
    lat: 23.8165,
    lng: 90.4310,
    phone: '+880 1700-995603',
    email: 'khanas.clubhouse@gmail.com',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 25,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.6',
    reviewCount: 2150,
    discountPct: 0,
    openingHours: 'Sat–Thu 11 AM–10:30 PM; Friday 3 PM–10:30 PM',
    openingTime: '11:00',
    closingTime: '22:30',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Burgers',
        name: 'Double Beef Cheese Burger',
        nameBn: 'ডাবল বিফ চিজ বার্গার',
        description: 'Double grilled beef patties layered with melted cheddar and house Khana’s sauce.',
        imageUrl: IMG_BURGER,
        price: 360,
        discountPrice: null,
        variationsJson: [{ name: 'Burger Only', priceDelta: 0 }],
        addonsJson: [
          { name: 'French Fries', price: 110 },
          { name: 'Khana’s Cold Coffee', price: 120 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Starters & Wings',
        name: 'Crispy Naga Drumsticks (4 pcs)',
        nameBn: 'ক্রিস্পি নাগা ড্রামস্টিকস (৪ পিস)',
        description: 'Fiery Bangladeshi naga chili glazed fried drumsticks served crispy hot.',
        imageUrl: IMG_KABAB,
        price: 295,
        discountPrice: null,
        variationsJson: [{ name: '4 Pieces', priceDelta: 0 }],
        addonsJson: [{ name: 'Garlic Dip', price: 45 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Drinks & Coffee',
        name: 'Signature Thick Cold Coffee',
        nameBn: 'সিগনেচার থিক কোল্ড কফি',
        description: 'Velvety blended iced espresso topped with cocoa and cream.',
        imageUrl: IMG_DESSERT,
        price: 165,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Glass', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-takeout-bashundhara',
    name: 'Takeout – Bashundhara',
    nameBn: 'টেকআউট – বসুন্ধরা',
    slug: 'takeout-bashundhara',
    description:
      'Bashundhara Block I branch serving signature Beef Cheese Delight, Spicy Chicken Burgers, Poutine & Shakes.',
    cuisine: 'Burger',
    area: 'Bashundhara R/A',
    address: 'Plot 1317, Road 30–31, Sonia Sobhan 5th Avenue, Block I, Bashundhara R/A, Dhaka-1229',
    lat: 23.8192,
    lng: 90.4332,
    phone: '+880 1847-290010',
    email: 'takeout.bashundhara@gmail.com',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 28,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 3420,
    discountPct: 0,
    openingHours: '11:30 AM–11:45 PM',
    openingTime: '11:30',
    closingTime: '23:45',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Beef Burgers',
        name: 'Beef Cheese Delight Burger',
        nameBn: 'বিফ চিজ ডিলাইট বার্গার',
        description: 'Flame-grilled seasoned beef patty with melted double cheddar and Takeout signature sauce.',
        imageUrl: IMG_BURGER,
        price: 340,
        discountPrice: null,
        variationsJson: [
          { name: 'Single Patty', priceDelta: 0 },
          { name: 'Double Patty', priceDelta: 150 },
        ],
        addonsJson: [
          { name: 'French Fries (Regular)', price: 110 },
          { name: 'Oreo Shake', price: 210 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Chicken Burgers',
        name: 'Chicken Cheese Delight Burger',
        nameBn: 'চিকেন চিজ ডিলাইট বার্গার',
        description: 'Golden crispy fried chicken breast layered with cheddar cheese and crisp lettuce.',
        imageUrl: IMG_BURGER,
        price: 320,
        discountPrice: null,
        variationsJson: [{ name: 'Single Fillet', priceDelta: 0 }],
        addonsJson: [{ name: 'Beef Bacon Strips', price: 75 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Sides & Shakes',
        name: 'Cheesy Beef Poutine Fries',
        nameBn: 'চিজি বিফ পুটিন ফ্রাইজ',
        description: 'Crispy fries smothered with savory beef gravy and gooey mozzarella.',
        imageUrl: IMG_BURGER,
        price: 295,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Bowl', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },

  // ── GULSHAN (5) ───────────────────────────────────────────────────────
  {
    ownerUid: 'owner-kacchibhai-gulshan',
    name: 'Kacchi Bhai – Gulshan',
    nameBn: 'কাচ্চি ভাই – গুলশান',
    slug: 'kacchi-bhai-gulshan',
    description:
      'Gulshan-2 flagship beside The Westin serving fragrant Bashmoti Mutton Kacchi, Polao & Kabab Platters.',
    cuisine: 'Biriyani',
    area: 'Gulshan',
    address: 'Road 45, Gulshan-2, beside The Westin, Dhaka-1212',
    lat: 23.7939,
    lng: 90.4141,
    phone: '+880 1713-698940',
    email: 'kacchibhai.gulshan@gmail.com',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 25,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.9',
    reviewCount: 5300,
    discountPct: 0,
    openingHours: '11:30 AM–11 PM',
    openingTime: '11:30',
    closingTime: '23:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Kacchi Platter',
        name: 'Bashmoti Kacchi (1:1)',
        nameBn: 'বাসমতী কাচ্চি (১:১)',
        description: 'Classic Kacchi Bhai saffron basmati mutton kacchi crafted fresh at Gulshan-2.',
        imageUrl: IMG_BIRIYANI,
        price: 499,
        discountPrice: null,
        variationsJson: [
          { name: '1 Person (1:1)', priceDelta: 0 },
          { name: '3 Persons (1:3)', priceDelta: 990 },
        ],
        addonsJson: [
          { name: 'Shahi Borhani (250ml)', price: 70 },
          { name: 'Jali Kabab', price: 85 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Polao & Roast',
        name: 'Chicken Roast & Plain Polao',
        nameBn: 'চিকেন রোস্ট ও পোলাও',
        description: 'Aromatic chinigura polao served with rich spiced Dhaka wedding chicken roast.',
        imageUrl: IMG_HERO,
        price: 375,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Box', priceDelta: 0 }],
        addonsJson: [{ name: 'Shahi Firni', price: 85 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Dessert & Drinks',
        name: 'Shahi Zafrani Firni',
        nameBn: 'শাহী জাফরানি ফিরনি',
        description: 'Slow-simmered sweet rice pudding garnished with saffron and pistachios.',
        imageUrl: IMG_DESSERT,
        price: 90,
        discountPrice: null,
        variationsJson: [{ name: 'Earthen Cup', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-sultansdine-gulshan',
    name: "Sultan's Dine – Gulshan",
    nameBn: 'সুলতানস ডাইন – গুলশান',
    slug: 'sultans-dine-gulshan',
    description:
      'Gulshan-2 dining destination at Samsuddin Mansion famous for royal Mutton Kacchi, Beef Rezala & Zafrani Firni.',
    cuisine: 'Biriyani',
    area: 'Gulshan',
    address: 'House 41, Road 52, 1st Floor, Samsuddin Mansion, Gulshan-2, Dhaka-1212',
    lat: 23.7931,
    lng: 90.4153,
    phone: '+880 9610-916250',
    email: 'sultansdine.gulshan@gmail.com',
    coverUrl: IMG_HERO,
    deliveryTimeMin: 30,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳৳',
    rating: '4.9',
    reviewCount: 6410,
    discountPct: 0,
    openingHours: '12 PM–11 PM',
    openingTime: '12:00',
    closingTime: '23:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Signature Kacchi',
        name: 'Traditional Mutton Kacchi (Half)',
        nameBn: 'ঐতিহ্যবাহী মাটন কাচ্চি (হাফ)',
        description: 'Slow-dum cooked basmati kacchi with tender mutton, saffron, and ghee.',
        imageUrl: IMG_BIRIYANI,
        price: 520,
        discountPrice: null,
        variationsJson: [
          { name: 'Half (1 Person)', priceDelta: 0 },
          { name: 'Full (2 Persons)', priceDelta: 480 },
        ],
        addonsJson: [
          { name: 'Borhani (Glass)', price: 75 },
          { name: 'Jali Kabab', price: 90 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Polao & Specials',
        name: 'Kacchi Khadok Combo (With Roast & Borhani)',
        nameBn: 'কাচ্চি খাদক কম্বো',
        description: 'Mutton Kacchi paired with Shahi Chicken Roast, Jali Kabab, and Borhani.',
        imageUrl: IMG_HERO,
        price: 680,
        discountPrice: null,
        variationsJson: [{ name: 'Single Box', priceDelta: 0 }],
        addonsJson: [{ name: 'Zafrani Firni', price: 95 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Sides & Drinks',
        name: 'Beef Rezala with Shahi Polao',
        nameBn: 'বিফ রেজালা ও শাহী পোলাও',
        description: 'Creamy Old Dhaka style beef rezala served alongside aromatic polao.',
        imageUrl: IMG_BANGLA,
        price: 440,
        discountPrice: null,
        variationsJson: [{ name: 'Single Plate', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-pizzaburg-gulshan',
    name: 'PizzaBurg – Gulshan',
    nameBn: 'পিৎজাবার্গ – গুলশান',
    slug: 'pizzaburg-gulshan',
    description:
      'Freshly baked cheesy pizzas, stuffed crusts, and spicy meatboxes on Road 21 Gulshan.',
    cuisine: 'Pizza',
    area: 'Gulshan',
    address: '1st Floor, Plot 09, Road 21, Gulshan, Dhaka-1212',
    lat: 23.7798,
    lng: 90.4165,
    phone: '+880 1404-461233',
    email: 'pizzaburg.gulshan@gmail.com',
    coverUrl: IMG_PIZZA,
    deliveryTimeMin: 30,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 3180,
    discountPct: 0,
    openingHours: '11 AM–12 AM (Friday 2 PM–12 AM)',
    openingTime: '11:00',
    closingTime: '24:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Signature Pizza',
        name: 'BBQ Temptation Pizza (Medium 9")',
        nameBn: 'বিবিকিউ টেম্পটেশন পিৎজা (৯ ইঞ্চি)',
        description: 'Smoky barbecue chicken, red onions, capsicum, and rich mozzarella cheese.',
        imageUrl: IMG_PIZZA,
        price: 695,
        discountPrice: null,
        variationsJson: [
          { name: 'Medium (9 inch)', priceDelta: 0 },
          { name: 'Large (12 inch)', priceDelta: 350 },
        ],
        addonsJson: [{ name: 'Garlic Mayo Sauce', price: 50 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Signature Pizza',
        name: 'Meaty Onion Cheesy Pizza (Medium 9")',
        nameBn: 'মিটি অনিয়ন চিজি পিৎজা (৯ ইঞ্চি)',
        description: 'Spiced ground beef, caramelized onion rings, and creamy cheddar drizzle.',
        imageUrl: IMG_PIZZA,
        price: 660,
        discountPrice: null,
        variationsJson: [{ name: 'Medium (9 inch)', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Burgers',
        name: 'Juicy Bomb Chicken Burger',
        nameBn: 'জুসি বম্ব চিকেন বার্গার',
        description: 'Crispy fried chicken fillet layered with cheese sauce and fresh lettuce.',
        imageUrl: IMG_BURGER,
        price: 290,
        discountPrice: null,
        variationsJson: [{ name: 'Regular', priceDelta: 0 }],
        addonsJson: [{ name: 'French Fries', price: 110 }],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-woodhouse-gulshan',
    name: 'Woodhouse Grill – Gulshan',
    nameBn: 'উডহাউস গ্রিল – গুলশান',
    slug: 'woodhouse-grill-gulshan',
    description:
      'Premium charcoal-grilled steaks, T-Bone cuts, herb-butter mashed potatoes, and steak burgers at Bay’s 23 Gulshan Avenue.',
    cuisine: 'Steak & Grill',
    area: 'Gulshan',
    address: "Bay's 23, Plot 6, Level 2, Block SW(I), Gulshan Avenue, Dhaka-1212",
    lat: 23.7885,
    lng: 90.4160,
    phone: '+880 1319-069266',
    email: 'woodhouse.gulshan@gmail.com',
    coverUrl: IMG_KABAB,
    deliveryTimeMin: 35,
    deliveryFee: 60,
    minOrder: 500,
    priceTier: '৳৳৳',
    rating: '4.9',
    reviewCount: 2450,
    discountPct: 0,
    openingHours: '1 PM–11 PM',
    openingTime: '13:00',
    closingTime: '23:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Charcoal Steaks',
        name: 'Signature Ribeye Steak (250g)',
        nameBn: 'সিগনেচার রিবআই স্টেক (২৫০ গ্রাম)',
        description:
          'Flame-seared local prime ribeye served with rosemary mushroom sauce and two classic sides.',
        imageUrl: IMG_KABAB,
        price: 1650,
        discountPrice: null,
        variationsJson: [
          { name: 'Medium Well', priceDelta: 0 },
          { name: 'Medium', priceDelta: 0 },
          { name: 'Well Done', priceDelta: 0 },
        ],
        addonsJson: [
          { name: 'Creamy Mashed Potato', price: 180 },
          { name: 'Garlic Herb Butter', price: 90 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Charcoal Steaks',
        name: 'Classic T-Bone Steak Platter',
        nameBn: 'ক্লাসিক টি-বোন স্টেক প্ল্যাটার',
        description: 'Juicy bone-in T-bone steak grilled over woodfire with sautéed vegetables.',
        imageUrl: IMG_KABAB,
        price: 1890,
        discountPrice: null,
        variationsJson: [{ name: 'Standard Cut', priceDelta: 0 }],
        addonsJson: [{ name: 'Black Pepper Sauce', price: 90 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Steak Burgers',
        name: 'Woodhouse Steakhouse Burger',
        nameBn: 'উডহাউস স্টেকহাউস বার্গার',
        description: 'Chargrilled steak mince patty topped with aged cheddar and caramelized onions.',
        imageUrl: IMG_BURGER,
        price: 620,
        discountPrice: null,
        variationsJson: [{ name: 'With Steak Fries', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-takeout-gulshan',
    name: 'Takeout – Gulshan',
    nameBn: 'টেকআউট – গুলশান',
    slug: 'takeout-gulshan',
    description:
      'Gulshan-1 South Avenue late-night burger favorite at Crystal Palace serving Beef Cheese Delight & Loaded Fries.',
    cuisine: 'Burger',
    area: 'Gulshan',
    address: 'Level 2, Crystal Palace, Plot 22, Road 140, South Avenue, Gulshan-1, Dhaka-1212',
    lat: 23.7793,
    lng: 90.4177,
    phone: '+880 1847-290010',
    email: 'takeout.gulshan@gmail.com',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 25,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 4180,
    discountPct: 0,
    openingHours: '9:30 AM–2 AM',
    openingTime: '09:30',
    closingTime: '02:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Beef Burgers',
        name: 'Beef Cheese Delight Burger',
        nameBn: 'বিফ চিজ ডিলাইট বার্গার',
        description: 'Juicy grilled beef patty layered with cheddar cheese and Takeout sauce.',
        imageUrl: IMG_BURGER,
        price: 340,
        discountPrice: null,
        variationsJson: [
          { name: 'Single Patty', priceDelta: 0 },
          { name: 'Double Patty', priceDelta: 150 },
        ],
        addonsJson: [
          { name: 'French Fries (Regular)', price: 110 },
          { name: 'Oreo Shake', price: 210 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Chicken Burgers',
        name: 'Chicken Cheese Delight Burger',
        nameBn: 'চিকেন চিজ ডিলাইট বার্গার',
        description: 'Crispy fried chicken breast topped with melted cheddar and crisp greens.',
        imageUrl: IMG_BURGER,
        price: 320,
        discountPrice: null,
        variationsJson: [{ name: 'Single Fillet', priceDelta: 0 }],
        addonsJson: [{ name: 'Beef Bacon Strips', price: 75 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Sides & Poutine',
        name: 'Cheesy Beef Poutine Fries',
        nameBn: 'চিজি বিফ পুটিন ফ্রাইজ',
        description: 'Golden French fries loaded with beef gravy and melted mozzarella.',
        imageUrl: IMG_BURGER,
        price: 295,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Bowl', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },

  // ── BANANI (5) ────────────────────────────────────────────────────────
  {
    ownerUid: 'owner-kacchibhai-banani',
    name: 'Kacchi Bhai – Banani',
    nameBn: 'কাচ্চি ভাই – বনানী',
    slug: 'kacchi-bhai-banani',
    description:
      'Banani Road 17 branch opposite Star Kabab serving fragrant Bashmoti Mutton Kacchi, Polao & Shahi Borhani.',
    cuisine: 'Biriyani',
    area: 'Banani',
    address: 'House 72, Road 17, Block C, opposite Star Kabab, Banani, Dhaka-1213',
    lat: 23.7941,
    lng: 90.4052,
    phone: '+880 1332-805878',
    email: 'kacchibhai.banani@gmail.com',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 25,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 4720,
    discountPct: 0,
    openingHours: '11:30 AM–11:30 PM',
    openingTime: '11:30',
    closingTime: '23:30',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Kacchi Platter',
        name: 'Bashmoti Kacchi (1:1)',
        nameBn: 'বাসমতী কাচ্চি (১:১)',
        description: 'Saffron basmati kacchi slow-cooked with succulent mutton and potato at Banani Road 17.',
        imageUrl: IMG_BIRIYANI,
        price: 499,
        discountPrice: null,
        variationsJson: [
          { name: '1 Person (1:1)', priceDelta: 0 },
          { name: '3 Persons (1:3)', priceDelta: 990 },
        ],
        addonsJson: [
          { name: 'Shahi Borhani (250ml)', price: 70 },
          { name: 'Jali Kabab', price: 85 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Combo Platter',
        name: 'Bashmoti Kacchi with Borhani & Firni',
        nameBn: 'বাসমতী কাচ্চি, বোরহানি ও ফিরনি কম্বো',
        description: 'Signature Kacchi platter served with chilled shahi borhani and creamy firni.',
        imageUrl: IMG_HERO,
        price: 620,
        discountPrice: null,
        variationsJson: [{ name: 'Single Platter', priceDelta: 0 }],
        addonsJson: [{ name: 'Extra Jali Kabab', price: 85 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Tehari & Polao',
        name: 'Chicken Roast & Plain Polao',
        nameBn: 'চিকেন রোস্ট ও পোলাও',
        description: 'Fragrant chinigura polao served with classic spiced Dhaka wedding chicken roast.',
        imageUrl: IMG_BANGLA,
        price: 375,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Box', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-woodhouse-banani',
    name: 'Woodhouse Grill – Banani',
    nameBn: 'উডহাউস গ্রিল – বনানী',
    slug: 'woodhouse-grill-banani',
    description:
      'Original Banani Road 11 steakhouse at BTI Laureate offering flame-grilled sirloin, peri-peri chicken & platters.',
    cuisine: 'Steak & Grill',
    area: 'Banani',
    address: 'Level 4, BTI Laureate, House 56, Block F, Road 11, Banani, Dhaka-1213',
    lat: 23.7924,
    lng: 90.4062,
    phone: '+880 1798-474305',
    email: 'woodhouse.banani@gmail.com',
    coverUrl: IMG_KABAB,
    deliveryTimeMin: 35,
    deliveryFee: 60,
    minOrder: 500,
    priceTier: '৳৳৳',
    rating: '4.9',
    reviewCount: 4100,
    discountPct: 0,
    openingHours: '1 PM–11 PM',
    openingTime: '13:00',
    closingTime: '23:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Charcoal Steaks',
        name: 'Woodfire Sirloin Steak (220g)',
        nameBn: 'উডফায়ার সিরলয়েন স্টেক (২২০ গ্রাম)',
        description: 'Tender sirloin steak seared over hardwood charcoal with garlic butter and fries.',
        imageUrl: IMG_KABAB,
        price: 1450,
        discountPrice: null,
        variationsJson: [
          { name: 'Medium Well', priceDelta: 0 },
          { name: 'Well Done', priceDelta: 0 },
        ],
        addonsJson: [{ name: 'Mushroom Peppercorn Sauce', price: 95 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Grill & Chicken',
        name: 'Flame-Grilled Peri Peri Half Chicken',
        nameBn: 'ফ্লেম-গ্রিলড পেরি পেরি চিকেন',
        description: 'Marinated half chicken basted with tangy peri-peri sauce and served with buttered rice.',
        imageUrl: IMG_KABAB,
        price: 780,
        discountPrice: null,
        variationsJson: [{ name: 'Mild / Spicy', priceDelta: 0 }],
        addonsJson: [{ name: 'Herb Butter Rice', price: 150 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Appetizers',
        name: 'Beef Quesadilla & Salsa',
        nameBn: 'বিফ কেসাডিলা',
        description: 'Toasted tortilla stuffed with grilled steak strips, mozzarella, and jalapeños.',
        imageUrl: IMG_ASIAN,
        price: 540,
        discountPrice: null,
        variationsJson: [{ name: '4 Slices', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-takeout-banani',
    name: 'Takeout – Banani',
    nameBn: 'টেকআউট – বনানী',
    slug: 'takeout-banani',
    description:
      'Dhaka burger icon at Abedin Tower Banani known for Beef Cheese Delight, Crispy Chicken Burgers & Shakes.',
    cuisine: 'Burger',
    area: 'Banani',
    address: '1st Floor, Abedin Tower, Plot 35, Road 17, Kemal Ataturk Avenue, Banani, Dhaka-1213',
    lat: 23.7939,
    lng: 90.4044,
    phone: '+880 1847-290010',
    email: 'takeout.banani@gmail.com',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 25,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 7420,
    discountPct: 0,
    openingHours: '11:30 AM–11:45 PM',
    openingTime: '11:30',
    closingTime: '23:45',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Beef Burgers',
        name: 'Beef Cheese Delight Burger',
        nameBn: 'বিফ চিজ ডিলাইট বার্গার',
        description: 'Signature chargrilled beef patty topped with double cheddar and house special sauce.',
        imageUrl: IMG_BURGER,
        price: 340,
        discountPrice: null,
        variationsJson: [
          { name: 'Single Patty', priceDelta: 0 },
          { name: 'Double Patty', priceDelta: 150 },
        ],
        addonsJson: [
          { name: 'French Fries (Regular)', price: 110 },
          { name: 'Oreo Shake', price: 210 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Chicken Burgers',
        name: 'Chicken Cheese Delight Burger',
        nameBn: 'চিকেন চিজ ডিলাইট বার্গার',
        description: 'Crispy fried chicken breast with melted cheddar, lettuce, and house mayo.',
        imageUrl: IMG_BURGER,
        price: 320,
        discountPrice: null,
        variationsJson: [{ name: 'Single Fillet', priceDelta: 0 }],
        addonsJson: [{ name: 'Bacon Strips (Beef)', price: 75 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Sides & Poutine',
        name: 'Cheesy Beef Poutine Fries',
        nameBn: 'চিজি বিফ পুটিন ফ্রাইজ',
        description: 'Golden fries drenched in spiced beef gravy and melted mozzarella.',
        imageUrl: IMG_BURGER,
        price: 295,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Bowl', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-manhattan-banani',
    name: 'The Manhattan FISH MARKET – Banani',
    nameBn: 'দ্য ম্যানহাটন ফিশ মার্কেট – বনানী',
    slug: 'manhattan-fish-market-banani',
    description:
      'American-style seafood restaurant at Awal Center on Kemal Ataturk Ave serving Flaming Prawns & Fish ’N Chips.',
    cuisine: 'Seafood',
    area: 'Banani',
    address: '1st Floor, Awal Center, 34 Kemal Ataturk Avenue, Banani, Dhaka-1213',
    lat: 23.7944,
    lng: 90.4036,
    phone: '+880 1757-334411',
    email: 'manhattanfish.banani@gmail.com',
    coverUrl: IMG_ASIAN,
    deliveryTimeMin: 35,
    deliveryFee: 60,
    minOrder: 400,
    priceTier: '৳৳৳',
    rating: '4.8',
    reviewCount: 3150,
    discountPct: 0,
    openingHours: '12 PM–11 PM',
    openingTime: '12:00',
    closingTime: '23:00',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Fish & Chips',
        name: "Manhattan Fish 'N Chips (Dory)",
        nameBn: 'ম্যানহাটন ফিশ এন্ড চিপস (ডোরি)',
        description: 'Crispy hand-battered dory fillet served with hand-cut chips and garlic herb tartar sauce.',
        imageUrl: IMG_ASIAN,
        price: 745,
        discountPrice: null,
        variationsJson: [
          { name: 'Regular Fillet', priceDelta: 0 },
          { name: 'Cheesy Baked', priceDelta: 145 },
        ],
        addonsJson: [{ name: 'Garlic Herb Mussels (4 pcs)', price: 320 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Seafood Platters',
        name: 'Manhattan Flaming Prawns Platter',
        nameBn: 'ফ্লেমিং প্রনস প্ল্যাটার',
        description: 'Flame-torched tiger prawns drizzled with signature flaming sauce over garlic herb rice.',
        imageUrl: IMG_BANGLA,
        price: 1295,
        discountPrice: null,
        variationsJson: [{ name: 'Solo Platter', priceDelta: 0 }],
        addonsJson: [{ name: 'Calamari Rings', price: 340 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Pasta & Rice',
        name: 'Grilled Dory & Spicy Seafood Rice',
        nameBn: 'গ্রিলড ডোরি ও স্পাইসি সি-ফুড রাইস',
        description: 'Herb-grilled dory fillet served with aromatic spiced seafood rice and sautéed veggies.',
        imageUrl: IMG_ASIAN,
        price: 890,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Portion', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-khanas-banani',
    name: "Khana's – Banani",
    nameBn: 'খানাস – বনানী',
    slug: 'khanas-banani',
    description:
      'Banani Road 11 Block E branch loved for Double Beef Burgers, Naga Drumsticks, and Thick Cold Coffee.',
    cuisine: 'Burger',
    area: 'Banani',
    address: '2nd Floor, House 116, Road 11, Block E, Banani, Dhaka-1212',
    lat: 23.7920,
    lng: 90.4076,
    phone: '+880 1325-413742',
    email: 'khanas.banani@gmail.com',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 25,
    deliveryFee: 60,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.7',
    reviewCount: 2890,
    discountPct: 0,
    openingHours: 'Sat–Thu 11 AM–10:30 PM; Friday 3 PM–10:30 PM',
    openingTime: '11:00',
    closingTime: '22:30',
    menuVerifiedAt: '2026-12-13T00:00:00.000Z',
    menuItems: [
      {
        category: 'Burgers',
        name: 'Double Beef Cheese Burger',
        nameBn: 'ডাবল বিফ চিজ বার্গার',
        description: 'Double grilled beef patties layered with cheddar and house Khana’s sauce.',
        imageUrl: IMG_BURGER,
        price: 360,
        discountPrice: null,
        variationsJson: [{ name: 'Burger Only', priceDelta: 0 }],
        addonsJson: [
          { name: 'French Fries', price: 110 },
          { name: 'Signature Cold Coffee', price: 120 },
        ],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Starters & Wings',
        name: 'Crispy Naga Drumsticks (4 pcs)',
        nameBn: 'ক্রিস্পি নাগা ড্রামস্টিকস (৪ পিস)',
        description: 'Crispy fried drumsticks glazed in spicy Bangladeshi naga chili sauce.',
        imageUrl: IMG_KABAB,
        price: 295,
        discountPrice: null,
        variationsJson: [{ name: '4 Pieces', priceDelta: 0 }],
        addonsJson: [{ name: 'Garlic Dip', price: 45 }],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Drinks & Coffee',
        name: 'Signature Thick Cold Coffee',
        nameBn: 'সিগনেচার থিক কোল্ড কফি',
        description: 'Creamy blended iced coffee finished with cocoa drizzle.',
        imageUrl: IMG_DESSERT,
        price: 165,
        discountPrice: null,
        variationsJson: [{ name: 'Regular Glass', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
];

export const FOODRON_10_RESTAURANTS = FOODRON_15_RESTAURANTS;

export const FOODRON_ORDER_STATUS_META: Record<
  string,
  { labelEn: string; labelBn: string; badgeClass: string }
> = {
  pending_confirmation: {
    labelEn: 'Pending Restaurant Confirmation',
    labelBn: 'রেস্টুরেন্টের অনুমোদনের অপেক্ষায়',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  confirmed: {
    labelEn: 'Pending Restaurant Confirmation',
    labelBn: 'অর্ডার গৃহীত (রেস্টুরেন্টের অপেক্ষায়)',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  accepted: {
    labelEn: 'Accepted',
    labelBn: 'গৃহীত (Accepted)',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  rejected: {
    labelEn: 'Rejected',
    labelBn: 'প্রত্যাখ্যাত (Rejected)',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  preparing: {
    labelEn: 'Preparing',
    labelBn: 'প্রস্তুত হচ্ছে (Preparing)',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  ready: {
    labelEn: 'Ready for Pickup',
    labelBn: 'পিকআপের জন্য প্রস্তুত',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  rider_assigned: {
    labelEn: 'Ready for Pickup',
    labelBn: 'রাইডার নির্ধারিত',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  picked_up: {
    labelEn: 'Out for Delivery',
    labelBn: 'রাইডার পিকআপ করেছে',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  on_the_way: {
    labelEn: 'Out for Delivery',
    labelBn: 'ডেলিভারির পথে',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  delivered: {
    labelEn: 'Delivered',
    labelBn: 'ডেলিভারি সম্পন্ন',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  cancelled: {
    labelEn: 'Cancelled',
    labelBn: 'বাতিল',
    badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  },
};

export function getFoodronOrderStatusLabel(status: string, lang: 'en' | 'bn' = 'en'): string {
  const key = String(status || '').trim().toLowerCase();
  const meta = FOODRON_ORDER_STATUS_META[key];
  if (!meta) return status.replace(/_/g, ' ');
  return lang === 'bn' ? meta.labelBn : meta.labelEn;
}
