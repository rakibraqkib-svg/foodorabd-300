import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRestaurantCuisinePills } from './restaurant-cuisine-pills.ts';

test('builds live sorted cuisine filter pills starting with All and accurate counts', () => {
  const pills = buildRestaurantCuisinePills([
    { cuisine: 'Pizza' },
    { cuisine: 'Biriyani' },
    { cuisine: 'Biriyani' },
    { cuisine: 'Burger' },
    { cuisine: 'Burger' },
    { cuisine: 'Steak & Grill' },
    { cuisine: 'Seafood' },
  ]);

  assert.equal(pills[0].id, 'All');
  assert.equal(pills[0].count, 7);
  assert.deepEqual(
    pills.slice(1).map((p) => [p.id, p.count]),
    [
      ['Biriyani', 2],
      ['Burger', 2],
      ['Pizza', 1],
      ['Seafood', 1],
      ['Steak & Grill', 1],
    ]
  );
  assert.equal(pills[1].labelBn, 'বিরিয়ানি');
  assert.equal(pills[5].labelBn, 'স্টেক ও গ্রিল');
});

test('keeps an externally selected cuisine pill visible even when count is 0', () => {
  const pills = buildRestaurantCuisinePills([{ cuisine: 'Biriyani' }], 'Chinese & Momos');
  const active = pills.find((p) => p.id === 'Chinese & Momos');
  assert.ok(active);
  assert.equal(active.count, 0);
  assert.equal(active.labelBn, 'চাইনিজ ও মোমো');
});

test('deduplicates cuisines case-insensitively', () => {
  const pills = buildRestaurantCuisinePills([{ cuisine: 'biriyani' }, { cuisine: 'Biriyani' }]);
  assert.equal(pills.length, 2);
  assert.equal(pills[1].count, 2);
});
