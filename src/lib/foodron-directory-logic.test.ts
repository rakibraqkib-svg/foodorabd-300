import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRestaurantLiveStatus,
  DIRECTORY_ONLY_NOTICE_EN,
  FOODRON_15_RESTAURANTS,
  FOODRON_SERVICE_AREAS,
  formatDhakaDateTimeStatus,
  getFoodronOrderStatusLabel,
  isWithinOpeningWindow,
  normalizeFoodronServiceArea,
  parseTimeStringMinutes,
  validateFoodronServiceArea,
} from './foodron-directory-logic.ts';

test('FOODRON restricts delivery areas strictly to Gulshan, Banani, and Bashundhara R/A', () => {
  assert.equal(FOODRON_SERVICE_AREAS.length, 3);
  assert.equal(normalizeFoodronServiceArea('Gulshan 2')?.name, 'Gulshan');
  assert.equal(normalizeFoodronServiceArea('Banani, Dhaka')?.name, 'Banani');
  assert.equal(normalizeFoodronServiceArea('Bashundhara R/A')?.name, 'Bashundhara R/A');
  assert.equal(normalizeFoodronServiceArea('Dhanmondi'), null);
  assert.equal(normalizeFoodronServiceArea('Uttara'), null);

  const denied = validateFoodronServiceArea('Mirpur');
  assert.equal(denied.valid, false);

  const pausedArea = validateFoodronServiceArea('Gulshan', [
    { code: 'gulshan', name: 'Gulshan', isActive: false },
  ]);
  assert.equal(pausedArea.valid, false);

  const allowed = validateFoodronServiceArea('Bashundhara R/A', [
    { code: 'bashundhara', name: 'Bashundhara R/A', isActive: true },
  ]);
  assert.equal(allowed.valid, true);
});

test('Verified FOODRON dataset includes all 15 branches (5 per zone) with verified menus & coordinates', () => {
  assert.equal(FOODRON_15_RESTAURANTS.length, 15);
  const byArea = {
    'Bashundhara R/A': FOODRON_15_RESTAURANTS.filter((r) => r.area === 'Bashundhara R/A').length,
    Gulshan: FOODRON_15_RESTAURANTS.filter((r) => r.area === 'Gulshan').length,
    Banani: FOODRON_15_RESTAURANTS.filter((r) => r.area === 'Banani').length,
  };
  assert.deepEqual(byArea, { 'Bashundhara R/A': 5, Gulshan: 5, Banani: 5 });

  for (const r of FOODRON_15_RESTAURANTS) {
    assert.ok(r.menuItems.length >= 3, `${r.name} should have verified menu items`);
    assert.ok(r.lat > 23.75 && r.lat < 23.85);
    assert.ok(r.lng > 90.38 && r.lng < 90.45);
    assert.ok(r.menuVerifiedAt);
    assert.ok(r.phone);
    assert.ok(r.address);
  }
});

test('Live status evaluates Asia/Dhaka hours, Friday overrides, overnight windows, and directory ordering permission', () => {
  assert.equal(parseTimeStringMinutes('11:30 AM'), 690);
  assert.equal(parseTimeStringMinutes('12 PM'), 720);
  assert.equal(parseTimeStringMinutes('12 AM', 0, true), 1440);
  assert.equal(parseTimeStringMinutes('23:00'), 1380);
  assert.equal(isWithinOpeningWindow(750, 690, 1380), true); // 12:30 PM
  assert.equal(isWithinOpeningWindow(100, 690, 1380), false); // 01:40 AM
  assert.equal(isWithinOpeningWindow(30, 570, 120), true); // 12:30 AM in overnight window 9:30 AM->2:00 AM

  // 14:00 Asia/Dhaka Saturday = 08:00 UTC
  const dhakaSatAfternoon = new Date('2026-12-12T08:00:00.000Z');
  // 04:00 Asia/Dhaka = 22:00 UTC prev day
  const dhakaLateNight = new Date('2026-12-11T22:00:00.000Z');
  // Friday 13:00 Asia/Dhaka = 2026-12-11T07:00:00Z
  const dhakaFri1Pm = new Date('2026-12-11T07:00:00.000Z');
  // Friday 15:30 Asia/Dhaka = 2026-12-11T09:30:00Z
  const dhakaFri330Pm = new Date('2026-12-11T09:30:00.000Z');
  // Sunday 01:00 AM Asia/Dhaka = 2026-12-12T19:00:00Z (for 9:30 AM–2 AM overnight Takeout Gulshan)
  const dhakaSun1Am = new Date('2026-12-12T19:00:00.000Z');

  const dirOnly = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: false,
      availabilityOverride: 'auto',
      openingTime: '11:30',
      closingTime: '23:30',
    },
    dhakaSatAfternoon
  );
  assert.equal(dirOnly.code, 'open_now');
  assert.equal(dirOnly.canOrder, false);
  assert.equal(dirOnly.directoryNoticeEn, DIRECTORY_ONLY_NOTICE_EN);

  const enabledOpen = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'auto',
      openingTime: '11:30',
      closingTime: '23:30',
    },
    dhakaSatAfternoon
  );
  assert.equal(enabledOpen.code, 'open_now');
  assert.equal(enabledOpen.canOrder, true);
  assert.equal(enabledOpen.directoryNoticeEn, null);

  const afterHours = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'auto',
      openingTime: '11:30',
      closingTime: '23:30',
    },
    dhakaLateNight
  );
  assert.equal(afterHours.code, 'closed');
  assert.equal(afterHours.canOrder, false);
  assert.equal(afterHours.closedUntilEn, 'Closed until 11:30 AM');

  // Friday schedule check: Khana's opens 3 PM on Friday, closed at 1 PM
  const khanasFri1Pm = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'auto',
      openingHours: 'Sat–Thu 11 AM–10:30 PM; Friday 3 PM–10:30 PM',
      openingTime: '11:00',
      closingTime: '22:30',
    },
    dhakaFri1Pm
  );
  assert.equal(khanasFri1Pm.code, 'closed');
  assert.equal(khanasFri1Pm.closedUntilEn, 'Closed until 3:00 PM');

  const khanasFri330Pm = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'auto',
      openingHours: 'Sat–Thu 11 AM–10:30 PM; Friday 3 PM–10:30 PM',
      openingTime: '11:00',
      closingTime: '22:30',
    },
    dhakaFri330Pm
  );
  assert.equal(khanasFri330Pm.code, 'open_now');

  // Overnight check: Takeout Gulshan 9:30 AM–2 AM is Open at 1:00 AM
  const takeoutGulshan1Am = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: false,
      availabilityOverride: 'auto',
      openingHours: '9:30 AM–2 AM',
      openingTime: '09:30',
      closingTime: '02:00',
    },
    dhakaSun1Am
  );
  assert.equal(takeoutGulshan1Am.code, 'open_now');

  const paused = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'ordering_paused',
      openingTime: '11:30',
      closingTime: '23:30',
    },
    dhakaSatAfternoon
  );
  assert.equal(paused.code, 'ordering_paused');
  assert.equal(paused.labelEn, 'Ordering Paused');
  assert.equal(paused.canOrder, false);

  const tempUnavail = computeRestaurantLiveStatus(
    {
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'temporarily_unavailable',
    },
    dhakaSatAfternoon
  );
  assert.equal(tempUnavail.code, 'temporarily_unavailable');
  assert.equal(tempUnavail.labelEn, 'Temporarily Unavailable');
});

test('Order status labels cover all 8 FOODRON lifecycle states', () => {
  assert.equal(getFoodronOrderStatusLabel('pending_confirmation', 'en'), 'Pending Restaurant Confirmation');
  assert.equal(getFoodronOrderStatusLabel('accepted', 'en'), 'Accepted');
  assert.equal(getFoodronOrderStatusLabel('rejected', 'en'), 'Rejected');
  assert.equal(getFoodronOrderStatusLabel('preparing', 'en'), 'Preparing');
  assert.equal(getFoodronOrderStatusLabel('ready', 'en'), 'Ready for Pickup');
  assert.equal(getFoodronOrderStatusLabel('on_the_way', 'en'), 'Out for Delivery');
  assert.equal(getFoodronOrderStatusLabel('delivered', 'en'), 'Delivered');
  assert.equal(getFoodronOrderStatusLabel('cancelled', 'en'), 'Cancelled');
});

test('formatDhakaDateTimeStatus formats Asia/Dhaka weekday, date, and time in English and Bangla', () => {
  // 2026-12-17 19:25:09 Asia/Dhaka (Thursday) = 2026-12-17T13:25:09.000Z
  const sample = new Date('2026-12-17T13:25:09.000Z');
  const en = formatDhakaDateTimeStatus(sample, 'en');
  assert.equal(en.weekday, 'Thursday');
  assert.equal(en.date, '17 Dec 2026');
  assert.equal(en.time, '7:25:09 PM');
  assert.equal(en.fullLabel, 'Thursday, 17 Dec 2026 · 7:25:09 PM');

  const bn = formatDhakaDateTimeStatus(sample, 'bn');
  assert.equal(bn.weekday, 'বৃহস্পতিবার');
  assert.equal(bn.date, '১৭ ডিসেম্বর ২০২৬');
  assert.equal(bn.time, 'সন্ধ্যা ৭:২৫:০৯');
  assert.equal(bn.fullLabel, 'বৃহস্পতিবার, ১৭ ডিসেম্বর ২০২৬ · সন্ধ্যা ৭:২৫:০৯');

  const enNoSec = formatDhakaDateTimeStatus(sample, 'en', { includeSeconds: false });
  assert.equal(enNoSec.time, '7:25 PM');
});
