import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeUnifiedOrderEtaBreakdown,
  getActiveOrderBannerState,
} from './active-order-banner.ts';

test('maps pending_confirmation accurately instead of hardcoding On the way', () => {
  const en = getActiveOrderBannerState({
    status: 'pending_confirmation',
    estimatedMinutes: 17,
    lang: 'en',
  });
  assert.equal(en.progressPercent, 16);
  assert.equal(en.headline, 'Awaiting Confirmation');
  assert.equal(en.etaMinutes, 17);
  assert.equal(en.etaSubLabel, 'Prep + delivery est.');
  assert.equal(en.steps[0].label, 'Placed');
  assert.equal(en.steps[0].state, 'active');
  assert.equal(en.steps[1].state, 'pending');
  assert.equal(en.steps[2].state, 'pending');

  const bn = getActiveOrderBannerState({
    status: 'pending_confirmation',
    estimatedMinutes: 17,
    lang: 'bn',
  });
  assert.equal(bn.headline, 'অর্ডার অনুমোদনের অপেক্ষায়');
  assert.equal(bn.etaSubLabel, 'রান্না ও ডেলিভারি সহ');
  assert.equal(bn.steps[0].label, 'অর্ডার হয়েছে');
});

test('advances banner steps through preparing, on_the_way, and delivered', () => {
  const prep = getActiveOrderBannerState({
    status: 'preparing',
    estimatedMinutes: 12,
    lang: 'en',
  });
  assert.equal(prep.progressPercent, 46);
  assert.equal(prep.steps[0].state, 'done');
  assert.equal(prep.steps[1].label, 'Preparing');
  assert.equal(prep.steps[1].state, 'active');

  const onTheWay = getActiveOrderBannerState({
    status: 'on_the_way',
    estimatedMinutes: 6,
    lang: 'en',
  });
  assert.equal(onTheWay.progressPercent, 78);
  assert.equal(onTheWay.etaMinutes, 6);
  assert.equal(onTheWay.etaSubLabel, 'Live rider ETA');
  assert.equal(onTheWay.steps[1].label, 'On the way');
  assert.equal(onTheWay.steps[1].state, 'active');

  const done = getActiveOrderBannerState({
    status: 'delivered',
    estimatedMinutes: 5,
    lang: 'en',
  });
  assert.equal(done.progressPercent, 100);
  assert.equal(done.etaMinutes, null);
  assert.equal(done.steps[2].state, 'done');
});

test('computeUnifiedOrderEtaBreakdown combines prep + route drive time until pickup', () => {
  const pending = computeUnifiedOrderEtaBreakdown({
    status: 'pending_confirmation',
    storedEstimatedMinutes: 17,
    routeDrivingMinutes: 2,
    fallbackEtaMinutes: 17,
  });
  assert.deepEqual(pending, {
    totalMinutes: 17,
    prepMinutes: 15,
    deliveryMinutes: 2,
    includesPrep: true,
  });

  const preparing = computeUnifiedOrderEtaBreakdown({
    status: 'preparing',
    storedEstimatedMinutes: 17,
    routeDrivingMinutes: 2,
    fallbackEtaMinutes: 14,
  });
  assert.deepEqual(preparing, {
    totalMinutes: 11,
    prepMinutes: 9,
    deliveryMinutes: 2,
    includesPrep: true,
  });

  const onTheWay = computeUnifiedOrderEtaBreakdown({
    status: 'on_the_way',
    storedEstimatedMinutes: 17,
    routeDrivingMinutes: 2,
    fallbackEtaMinutes: 2,
  });
  assert.deepEqual(onTheWay, {
    totalMinutes: 2,
    prepMinutes: 0,
    deliveryMinutes: 2,
    includesPrep: false,
  });

  const delivered = computeUnifiedOrderEtaBreakdown({
    status: 'delivered',
    storedEstimatedMinutes: 17,
    routeDrivingMinutes: 2,
  });
  assert.deepEqual(delivered, {
    totalMinutes: 0,
    prepMinutes: 0,
    deliveryMinutes: 0,
    includesPrep: false,
  });
});
