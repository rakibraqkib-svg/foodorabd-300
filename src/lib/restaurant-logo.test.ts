import assert from 'node:assert/strict';
import test from 'node:test';
import { extractBrandInitials, resolveRestaurantLogo } from './restaurant-logo.ts';

test('explicit vendor logoUrl takes priority over brand fallback', () => {
  const resolved = resolveRestaurantLogo({
    slug: 'sultans-dine-gulshan',
    name: "Sultan's Dine – Gulshan",
    logoUrl: 'https://cdn.example.com/custom-logo.png',
  });
  assert.equal(resolved.src, 'https://cdn.example.com/custom-logo.png');
  assert.equal(resolved.initials, 'SD');
});

test('all Dhaka restaurant branches resolve to generated brand emblems when logoUrl is empty', () => {
  const cases: Array<[string, string, string]> = [
    ['sultans-dine-gulshan', "Sultan's Dine – Gulshan", 'sultans_dine_logo'],
    ['sultans-dine-bashundhara', "Sultan's Dine – Bashundhara", 'sultans_dine_logo'],
    ['kacchi-bhai-banani', 'Kacchi Bhai – Banani', 'kacchi_bhai_logo'],
    ['takeout-banani', 'Takeout – Banani', 'takeout_logo'],
    ['pizzaburg-gulshan', 'PizzaBurg – Gulshan', 'pizzaburg_logo'],
    ['khanas-the-club-house', "Khana's – The Club House", 'khanas_logo'],
    ['woodhouse-grill-banani', 'Woodhouse Grill – Banani', 'woodhouse_grill_logo'],
    ['manhattan-fish-market-banani', 'The Manhattan FISH MARKET – Banani', 'manhattan_fish_logo'],
  ];

  for (const [slug, name, expectedToken] of cases) {
    const resolved = resolveRestaurantLogo({ slug, name, logoUrl: '' });
    assert.ok(resolved.src?.includes(expectedToken), `Expected ${slug} to match ${expectedToken}, got ${resolved.src}`);
  }
});

test('shops and unknown vendors fall back cleanly to branded initials', () => {
  const shop = resolveRestaurantLogo({ slug: 'shwapno-banani-road-11', name: 'Shwapno – Banani Road 11', logoUrl: '' });
  assert.equal(shop.src, null);
  assert.equal(shop.initials, 'SW');

  assert.equal(extractBrandInitials('Star Kabab – Dhanmondi'), 'SK');
  assert.equal(extractBrandInitials('Chillox'), 'CH');
});
