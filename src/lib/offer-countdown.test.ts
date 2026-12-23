import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStoreClosingTimestamp,
  formatOfferRemainingTime,
  getDhakaEndOfDayTimestamp,
  isCouponExpired,
  resolveOfferEndsAtMs,
} from './offer-countdown';
import {
  evaluateCoupon,
  sanitizeCouponPatch,
} from './marketplace-logic';

test('getDhakaEndOfDayTimestamp computes exact Asia/Dhaka 23:59:59.999 boundary', () => {
  // 2026-12-23T15:50:00+06:00 === 2026-12-23T09:50:00Z
  const nowMs = Date.parse('2026-12-23T09:50:00.000Z');
  const endMs = getDhakaEndOfDayTimestamp(nowMs);
  // 23:59:59.999 Asia/Dhaka === 17:59:59.999Z
  assert.equal(endMs, Date.parse('2026-12-23T17:59:59.999Z'));
});

test('computeStoreClosingTimestamp resolves same-day and overnight Dhaka closing windows', () => {
  // 15:50 Dhaka time, store closes at 23:00 Dhaka time -> 7h 10m later
  const nowMs = Date.parse('2026-12-23T09:50:00.000Z');
  const closeMs = computeStoreClosingTimestamp(
    { openingTime: '12:00', closingTime: '23:00' },
    nowMs
  );
  assert.equal(closeMs, Date.parse('2026-12-23T17:00:00.000Z'));

  // Overnight store 09:30 to 02:00 at 22:00 Dhaka time (16:00Z) closes next day 02:00 Dhaka (20:00Z)
  const lateNowMs = Date.parse('2026-12-23T16:00:00.000Z');
  const overnightCloseMs = computeStoreClosingTimestamp(
    { openingTime: '09:30', closingTime: '02:00' },
    lateNowMs
  );
  assert.equal(overnightCloseMs, Date.parse('2026-12-23T20:00:00.000Z'));
});

test('resolveOfferEndsAtMs prioritizes explicit coupon expiry, then store closing, then Dhaka end of day', () => {
  const nowMs = Date.parse('2026-12-23T09:50:00.000Z');
  const explicitIso = '2026-12-24T12:00:00.000Z';

  const explicit = resolveOfferEndsAtMs({
    expiresAt: explicitIso,
    restaurant: { openingTime: '11:00', closingTime: '23:00' },
    nowMs,
  });
  assert.equal(explicit.isExplicitExpiry, true);
  assert.equal(explicit.source, 'coupon_expiry');
  assert.equal(explicit.endsAtMs, Date.parse(explicitIso));

  const storeScoped = resolveOfferEndsAtMs({
    expiresAt: null,
    restaurant: { openingTime: '11:00', closingTime: '22:30' },
    nowMs,
  });
  assert.equal(storeScoped.isExplicitExpiry, false);
  assert.equal(storeScoped.source, 'store_closing');
  assert.equal(storeScoped.endsAtMs, Date.parse('2026-12-23T16:30:00.000Z'));

  const dailyFallback = resolveOfferEndsAtMs({ expiresAt: null, restaurant: null, nowMs });
  assert.equal(dailyFallback.isExplicitExpiry, false);
  assert.equal(dailyFallback.source, 'daily_window');
  assert.equal(dailyFallback.endsAtMs, Date.parse('2026-12-23T17:59:59.999Z'));
});

test('formatOfferRemainingTime formats sub-day, multi-day, urgent, and expired states in EN and BN', () => {
  const base = Date.parse('2026-12-23T10:00:00.000Z');

  // 2h 05m 09s left
  const subDay = formatOfferRemainingTime(base + (2 * 3600 + 5 * 60 + 9) * 1000, base, 'en');
  assert.equal(subDay.isExpired, false);
  assert.equal(subDay.isUrgent, false);
  assert.equal(subDay.compactText, '02h 05m 09s');
  assert.equal(subDay.fullText, '02h 05m 09s left');

  const subDayBn = formatOfferRemainingTime(base + (2 * 3600 + 5 * 60 + 9) * 1000, base, 'bn');
  assert.equal(subDayBn.compactText, '০২ঘ ০৫মি ০৯সে');
  assert.equal(subDayBn.fullText, '০২ঘ ০৫মি ০৯সে বাকি');

  // 45 minutes left -> urgent
  const urgent = formatOfferRemainingTime(base + 45 * 60 * 1000, base, 'en');
  assert.equal(urgent.isUrgent, true);
  assert.equal(urgent.compactText, '00h 45m 00s');

  // 2 days 4 hours 15 mins left
  const multiDay = formatOfferRemainingTime(
    base + (2 * 86400 + 4 * 3600 + 15 * 60) * 1000,
    base,
    'en'
  );
  assert.equal(multiDay.compactText, '2d 04h 15m');

  // Expired
  const expired = formatOfferRemainingTime(base - 1000, base, 'bn');
  assert.equal(expired.isExpired, true);
  assert.equal(expired.compactText, 'মেয়াদ শেষ');
});

test('isCouponExpired checks expiry timestamps accurately', () => {
  const now = Date.parse('2026-12-23T10:00:00.000Z');
  assert.equal(isCouponExpired(null, now), false);
  assert.equal(isCouponExpired('2026-12-23T09:59:59.000Z', now), true);
  assert.equal(isCouponExpired('2026-12-23T10:00:00.000Z', now), true);
  assert.equal(isCouponExpired('2026-12-23T10:00:01.000Z', now), false);
});

test('evaluateCoupon rejects expired coupons and sanitizeCouponPatch parses expiresAt', () => {
  const now = Date.parse('2026-12-23T10:00:00.000Z');
  const expiredRes = evaluateCoupon(
    {
      code: 'FLASH50',
      type: 'fixed',
      value: 50,
      minOrder: 200,
      maxDiscount: 50,
      restaurantId: null,
      isActive: true,
      usedCount: 0,
      usageLimit: 100,
      expiresAt: '2026-12-23T09:30:00.000Z',
    },
    300,
    50,
    1,
    now
  );
  assert.equal(expiredRes.valid, false);
  assert.equal(expiredRes.reason, 'Coupon has expired');

  const validRes = evaluateCoupon(
    {
      code: 'FLASH50',
      type: 'fixed',
      value: 50,
      minOrder: 200,
      maxDiscount: 50,
      restaurantId: null,
      isActive: true,
      usedCount: 0,
      usageLimit: 100,
      expiresAt: '2026-12-23T12:00:00.000Z',
    },
    300,
    50,
    1,
    now
  );
  assert.equal(validRes.valid, true);
  assert.equal(validRes.discountAmount, 50);

  const sanitized = sanitizeCouponPatch({
    code: 'FLASH50',
    title: 'Flash Offer',
    type: 'fixed',
    value: 50,
    expiresAt: '2026-12-24T10:00:00.000Z',
  });
  assert.equal(sanitized.valid, true);
  if (sanitized.valid) {
    assert.equal(sanitized.data.expiresAt, '2026-12-24T10:00:00.000Z');
  }

  const badDate = sanitizeCouponPatch({ expiresAt: 'not-a-date' });
  assert.equal(badDate.valid, false);
});
