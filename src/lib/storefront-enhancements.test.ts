import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBillSplit,
  formatBillSplitShareText,
  pushRecentlyViewedSlug,
} from './storefront-enhancements.ts';

test('pushRecentlyViewedSlug deduplicates, puts newest first, and caps length', () => {
  const list = pushRecentlyViewedSlug(['a', 'b', 'c'], 'b', 6);
  assert.deepEqual(list, ['b', 'a', 'c']);

  const capped = pushRecentlyViewedSlug(['r1', 'r2', 'r3', 'r4', 'r5', 'r6'], 'r7', 6);
  assert.deepEqual(capped, ['r7', 'r1', 'r2', 'r3', 'r4', 'r5']);
  assert.equal(capped.length, 6);

  const ignored = pushRecentlyViewedSlug(['a'], '   ', 6);
  assert.deepEqual(ignored, ['a']);
});

test('calculateBillSplit computes exact base share and remainder cleanly', () => {
  const even = calculateBillSplit(1200, 4);
  assert.deepEqual(even, {
    totalAmount: 1200,
    peopleCount: 4,
    perPersonBase: 300,
    remainder: 0,
    perPersonRoundedUp: 300,
  });

  const odd = calculateBillSplit(1000, 3);
  assert.deepEqual(odd, {
    totalAmount: 1000,
    peopleCount: 3,
    perPersonBase: 333,
    remainder: 1,
    perPersonRoundedUp: 334,
  });

  // Clamps people count to at least 2 and max 20
  assert.equal(calculateBillSplit(500, 1).peopleCount, 2);
  assert.equal(calculateBillSplit(500, 99).peopleCount, 20);
  assert.equal(calculateBillSplit(-50, 3).totalAmount, 0);
});

test('formatBillSplitShareText produces crisp EN and BN share summaries', () => {
  const split = calculateBillSplit(1000, 4);
  const en = formatBillSplitShareText({
    restaurantName: "Sultan's Dine",
    itemCount: 3,
    split,
    lang: 'en',
  });
  assert.match(en, /Foodron BD Bill Split/);
  assert.match(en, /People: 4/);
  assert.match(en, /Per person: ৳250/);

  const bn = formatBillSplitShareText({
    restaurantName: 'সুলতানস ডাইন',
    itemCount: 3,
    split,
    lang: 'bn',
  });
  assert.match(bn, /Foodron BD বিল ভাগাভাগি/);
  assert.match(bn, /সদস্য: ৪ জন/);
  assert.match(bn, /প্রতি জনের অংশ: ৳২৫০/);
});
