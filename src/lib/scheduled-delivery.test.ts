import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatScheduledDeliveryLabel,
  getAvailableDeliverySlots,
  validateScheduledDelivery,
} from './scheduled-delivery';

// Fixed reference timestamp: 2026-12-29 15:30 Dhaka time (09:30 UTC)
const FIXED_NOW_MS = Date.parse('2026-12-29T15:30:00+06:00');

test('getAvailableDeliverySlots filters out past Today slots with 45-min buffer and includes Tomorrow', () => {
  const slots = getAvailableDeliverySlots(FIXED_NOW_MS);
  const todaySlots = slots.filter((s) => s.dayKey === 'today');
  const tomorrowSlots = slots.filter((s) => s.dayKey === 'tomorrow');

  // At 15:30 + 45m = 16:15, earliest Today slot is 17:00
  assert.equal(todaySlots[0]?.hour24, 17);
  assert.equal(todaySlots[todaySlots.length - 1]?.hour24, 21);
  assert.equal(todaySlots.length, 5);

  // Tomorrow has full 10:00..21:00 (12 hourly slots)
  assert.equal(tomorrowSlots.length, 12);
  assert.equal(tomorrowSlots[0]?.hour24, 10);
});

test('validateScheduledDelivery accepts ASAP empty string, valid future slots, and rejects past/invalid slots', () => {
  assert.deepEqual(validateScheduledDelivery('', FIXED_NOW_MS), { valid: true, normalized: '' });
  assert.deepEqual(validateScheduledDelivery(undefined, FIXED_NOW_MS), {
    valid: true,
    normalized: '',
  });

  const validSlot = '2026-12-29T18:00+06:00';
  assert.deepEqual(validateScheduledDelivery(validSlot, FIXED_NOW_MS), {
    valid: true,
    normalized: validSlot,
  });

  assert.equal(validateScheduledDelivery('2026-12-29T15:00+06:00', FIXED_NOW_MS).valid, false);
  assert.equal(validateScheduledDelivery('2026-12-29T16:00+06:00', FIXED_NOW_MS).valid, false);
  assert.equal(validateScheduledDelivery('2026-12-30T08:00+06:00', FIXED_NOW_MS).valid, false);
  assert.equal(validateScheduledDelivery('not-a-date', FIXED_NOW_MS).valid, false);
  assert.equal(validateScheduledDelivery('2027-01-20T18:00+06:00', FIXED_NOW_MS).valid, false);
});

test('formatScheduledDeliveryLabel produces clean English and Bangla labels', () => {
  assert.equal(
    formatScheduledDeliveryLabel('2026-12-29T18:00+06:00', 'en', FIXED_NOW_MS),
    'Today, 6:00 PM – 7:00 PM'
  );
  assert.equal(
    formatScheduledDeliveryLabel('2026-12-29T18:00+06:00', 'bn', FIXED_NOW_MS),
    'আজ, সন্ধ্যা ৬:০০ – ৭:০০'
  );
  assert.equal(
    formatScheduledDeliveryLabel('2026-12-30T12:00+06:00', 'en', FIXED_NOW_MS),
    'Tomorrow, 12:00 PM – 1:00 PM'
  );
  assert.equal(formatScheduledDeliveryLabel('', 'en', FIXED_NOW_MS), '');
});
