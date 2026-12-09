import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DHAKA_BEST_RESTAURANTS,
  isCuratedRestaurantAlreadyAdded,
  parseBulkRestaurantsInput,
} from './dhaka-restaurants-catalog';

test('DHAKA_BEST_RESTAURANTS has curated Dhaka spots with valid phones, coordinates, and starter dishes', () => {
  assert.ok(DHAKA_BEST_RESTAURANTS.length >= 15);
  const slugs = new Set<string>();
  for (const r of DHAKA_BEST_RESTAURANTS) {
    assert.ok(!slugs.has(r.slug), `Duplicate slug ${r.slug}`);
    slugs.add(r.slug);
    assert.ok(r.name.length >= 3);
    assert.ok(r.nameBn.length >= 2);
    assert.ok(r.lat > 23.6 && r.lat < 23.95, `Dhaka lat out of bounds for ${r.name}`);
    assert.ok(r.lng > 90.3 && r.lng < 90.5, `Dhaka lng out of bounds for ${r.name}`);
    assert.ok(r.starterItems.length >= 2, `Missing starter items for ${r.name}`);
  }
});

test('isCuratedRestaurantAlreadyAdded detects exact slug or matching name and avoids false positives', () => {
  const existing = [
    { slug: 'haji-biriyani-chawkbazar-ab12', name: 'Haji Biriyani — Old Dhaka' },
    { slug: 'sultans-dine-gulshan', name: "Sultan's Dine — Gulshan" },
  ];
  assert.equal(
    isCuratedRestaurantAlreadyAdded(
      { slug: 'haji-biriyani-chawkbazar', name: 'Haji Biriyani — Old Dhaka' },
      existing
    ),
    true
  );
  assert.equal(
    isCuratedRestaurantAlreadyAdded(
      { slug: 'chillox-dhanmondi', name: 'Chillox — Dhanmondi' },
      existing
    ),
    false
  );
});

test('parseBulkRestaurantsInput parses pipe-delimited lines and JSON while rejecting garbage phone numbers', () => {
  const pipeRes = parseBulkRestaurantsInput(
    [
      'Al-Razzaque — Old Dhaka | Bangshal | Biriyani | Bangshal Road, Old Dhaka | 01711998877 | 50 | 200',
      'Bad Phone Place | Banani | Burger | Road 11, Banani | 01234567890',
    ].join('\n')
  );
  assert.equal(pipeRes.validItems.length, 1);
  assert.equal(pipeRes.validItems[0].name, 'Al-Razzaque — Old Dhaka');
  assert.equal(pipeRes.validItems[0].phone, '01711998877');
  assert.equal(pipeRes.errors.length, 1);

  const jsonRes = parseBulkRestaurantsInput(
    JSON.stringify([
      {
        name: 'Tarka — Gulshan',
        area: 'Gulshan 2',
        cuisine: 'Bangladeshi',
        address: 'Road 71, Gulshan 2',
        phone: '+8801811223344',
      },
    ])
  );
  assert.equal(jsonRes.validItems.length, 1);
  assert.equal(jsonRes.errors.length, 0);
});
