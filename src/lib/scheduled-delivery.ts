export type ScheduledDayKey = 'today' | 'tomorrow';

export interface DeliveryTimeSlot {
  /** ISO-like Dhaka local slot key, e.g. "2026-12-29T18:00+06:00" */
  value: string;
  dayKey: ScheduledDayKey;
  hour24: number;
  labelEn: string;
  labelBn: string;
  shortEn: string;
  shortBn: string;
}

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const SLOT_START_HOUR = 10; // 10:00 AM
const SLOT_END_HOUR = 22; // 10:00 PM (last slot 21:00–22:00)
const DEFAULT_MIN_LEAD_MINUTES = 45;
const MAX_SCHEDULE_DAYS_AHEAD = 7;

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toBanglaDigits(str: string): string {
  return str.replace(/[0-9]/g, (d) => BANGLA_DIGITS[Number(d)]);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getDhakaParts(ms: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const d = new Date(ms + DHAKA_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

function formatHour12En(hour24: number): string {
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 || 12;
  return `${h12}:00 ${suffix}`;
}

function formatHour12Bn(hour24: number): string {
  let period = 'সকাল';
  if (hour24 >= 12 && hour24 < 15) period = 'দুপুর';
  else if (hour24 >= 15 && hour24 < 18) period = 'বিকাল';
  else if (hour24 >= 18 && hour24 < 20) period = 'সন্ধ্যা';
  else if (hour24 >= 20) period = 'রাত';
  const h12 = hour24 % 12 || 12;
  return `${period} ${toBanglaDigits(String(h12))}:০০`;
}

function buildSlotDateStr(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function addDaysToDateStr(baseMs: number, days: number): {
  year: number;
  month: number;
  day: number;
  dateStr: string;
} {
  const p = getDhakaParts(baseMs + days * 24 * 60 * 60 * 1000);
  return {
    year: p.year,
    month: p.month,
    day: p.day,
    dateStr: buildSlotDateStr(p.year, p.month, p.day),
  };
}

export function buildScheduledSlotValue(dateStr: string, hour24: number): string {
  return `${dateStr}T${pad2(hour24)}:00+06:00`;
}

export function getAvailableDeliverySlots(
  nowMs: number = Date.now(),
  minLeadMinutes: number = DEFAULT_MIN_LEAD_MINUTES
): DeliveryTimeSlot[] {
  const slots: DeliveryTimeSlot[] = [];
  const earliestMs = nowMs + Math.max(0, minLeadMinutes) * 60 * 1000;

  for (const dayOffset of [0, 1] as const) {
    const dayKey: ScheduledDayKey = dayOffset === 0 ? 'today' : 'tomorrow';
    const dayInfo = addDaysToDateStr(nowMs, dayOffset);

    for (let hour24 = SLOT_START_HOUR; hour24 < SLOT_END_HOUR; hour24++) {
      const slotValue = buildScheduledSlotValue(dayInfo.dateStr, hour24);
      const slotStartMs = Date.parse(slotValue);
      if (!Number.isFinite(slotStartMs) || slotStartMs < earliestMs) {
        continue;
      }

      const shortEn = `${formatHour12En(hour24)} – ${formatHour12En(hour24 + 1)}`;
      const shortBn = `${formatHour12Bn(hour24)} – ${toBanglaDigits(
        String((hour24 + 1) % 12 || 12)
      )}:০০`;

      slots.push({
        value: slotValue,
        dayKey,
        hour24,
        shortEn,
        shortBn,
        labelEn: `${dayKey === 'today' ? 'Today' : 'Tomorrow'}, ${shortEn}`,
        labelBn: `${dayKey === 'today' ? 'আজ' : 'আগামীকাল'}, ${shortBn}`,
      });
    }
  }

  return slots;
}

const SLOT_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):00\+06:00$/;

export function validateScheduledDelivery(
  raw: string | null | undefined,
  nowMs: number = Date.now(),
  minLeadMinutes: number = DEFAULT_MIN_LEAD_MINUTES
): { valid: true; normalized: string } | { valid: false; reason: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  const match = SLOT_REGEX.exec(trimmed);
  if (!match) {
    return { valid: false, reason: 'Invalid scheduled delivery time slot format.' };
  }

  const hour24 = Number(match[4]);
  if (!Number.isInteger(hour24) || hour24 < SLOT_START_HOUR || hour24 >= SLOT_END_HOUR) {
    return {
      valid: false,
      reason: 'Scheduled delivery is available between 10:00 AM and 10:00 PM (Dhaka time).',
    };
  }

  const slotMs = Date.parse(trimmed);
  if (!Number.isFinite(slotMs)) {
    return { valid: false, reason: 'Invalid scheduled delivery date.' };
  }

  const earliestMs = nowMs + Math.max(0, minLeadMinutes) * 60 * 1000;
  if (slotMs < earliestMs - 60_000) {
    return {
      valid: false,
      reason: 'Selected delivery time slot is no longer available. Please pick a later slot.',
    };
  }

  const maxMs = nowMs + MAX_SCHEDULE_DAYS_AHEAD * 24 * 60 * 60 * 1000;
  if (slotMs > maxMs) {
    return {
      valid: false,
      reason: 'Scheduled delivery can only be booked up to 7 days ahead.',
    };
  }

  return { valid: true, normalized: trimmed };
}

export function formatScheduledDeliveryLabel(
  scheduledFor: string | null | undefined,
  lang: 'en' | 'bn' = 'en',
  nowMs: number = Date.now()
): string {
  const trimmed = String(scheduledFor || '').trim();
  if (!trimmed) return '';

  const match = SLOT_REGEX.exec(trimmed);
  if (!match) return trimmed;

  const dateStr = `${match[1]}-${match[2]}-${match[3]}`;
  const hour24 = Number(match[4]);
  if (!Number.isInteger(hour24) || hour24 < 0 || hour24 > 23) return trimmed;

  const todayStr = addDaysToDateStr(nowMs, 0).dateStr;
  const tomorrowStr = addDaysToDateStr(nowMs, 1).dateStr;

  const dayPrefixEn =
    dateStr === todayStr ? 'Today' : dateStr === tomorrowStr ? 'Tomorrow' : dateStr;
  const dayPrefixBn =
    dateStr === todayStr
      ? 'আজ'
      : dateStr === tomorrowStr
      ? 'আগামীকাল'
      : toBanglaDigits(dateStr);

  if (lang === 'bn') {
    const nextHour12Bn = toBanglaDigits(String((hour24 + 1) % 12 || 12));
    return `${dayPrefixBn}, ${formatHour12Bn(hour24)} – ${nextHour12Bn}:০০`;
  }

  return `${dayPrefixEn}, ${formatHour12En(hour24)} – ${formatHour12En(hour24 + 1)}`;
}
