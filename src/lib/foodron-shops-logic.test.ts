import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeFoodronServiceArea } from './foodron-directory-logic.ts';
import {
  filterCatalogByStoreType,
  FOODRON_12_SHOPS,
  formatShopCardVoucherBadge,
  formatShopsCountHeading,
  getStoreEntityCopy,
  matchesShopCategoryFilter,
  normalizeStoreType,
  partitionStoresByLiveStatus,
  SHOP_CATEGORIES,
  SHOP_CUISINE_PRESETS,
  SHOP_PRODUCT_CATEGORIES,
} from './foodron-shops-logic.ts';

test('FOODRON_12_SHOPS strictly covers Gulshan, Banani, and Bashundhara R/A (4 per zone)', () => {
  assert.equal(FOODRON_12_SHOPS.length, 12);

  const byArea = {
    'Bashundhara R/A': 0,
    Gulshan: 0,
    Banani: 0,
  };

  const slugs = new Set<string>();
  for (const shop of FOODRON_12_SHOPS) {
    assert.equal(shop.storeType, 'shop');
    assert.ok(!slugs.has(shop.slug), `Duplicate slug ${shop.slug}`);
    slugs.add(shop.slug);

    const normalized = normalizeFoodronServiceArea(shop.area);
    assert.ok(normalized, `${shop.name} must belong to one of the 3 allowed FOODRON zones`);
    byArea[shop.area] += 1;

    assert.ok(shop.lat > 23.75 && shop.lat < 23.85);
    assert.ok(shop.lng > 90.38 && shop.lng < 90.45);
    assert.ok(shop.menuItems.length >= 4, `${shop.name} should have at least 4 shop items`);

    for (const item of shop.menuItems) {
      assert.ok(item.price > 0);
      assert.ok(item.imageUrl.startsWith('/src/assets/images/shop_'));
      if (item.discountPrice != null) {
        assert.ok(
          item.discountPrice < item.price,
          `${shop.name} -> ${item.name} discountPrice must be below price`
        );
      }
    }
  }

  assert.deepEqual(byArea, {
    'Bashundhara R/A': 4,
    Gulshan: 4,
    Banani: 4,
  });
});

test('StoreType normalization and catalog partitioning cleanly isolate restaurants from shops', () => {
  assert.equal(normalizeStoreType(undefined), 'restaurant');
  assert.equal(normalizeStoreType('restaurant'), 'restaurant');
  assert.equal(normalizeStoreType('SHOP'), 'shop');

  const mixed = [
    { id: 1, storeType: 'restaurant' },
    { id: 2, storeType: null },
    { id: 3, storeType: 'shop' },
    { id: 4, restaurantStoreType: 'shop' },
  ];

  assert.deepEqual(
    filterCatalogByStoreType(mixed, 'restaurant').map((x) => x.id),
    [1, 2]
  );
  assert.deepEqual(
    filterCatalogByStoreType(mixed, 'shop').map((x) => x.id),
    [3, 4]
  );
});

test('Shop category filter and grouped status partitioning match Foodpanda Shops rules', () => {
  assert.ok(SHOP_CATEGORIES.length >= 6);
  assert.equal(matchesShopCategoryFilter('All', 'Supermarket', []), true);
  assert.equal(matchesShopCategoryFilter('Pharmacy', 'Pharmacy', ['Pharmacy & Care']), true);
  assert.equal(matchesShopCategoryFilter('Meat & Fish', 'Kacha Bazar', ['Fish', 'Vegetables']), true);
  assert.equal(matchesShopCategoryFilter('Pharmacy', 'Supermarket', ['Daily Essentials']), false);

  assert.equal(formatShopsCountHeading(12, 'en'), '12 Shops found');
  assert.equal(formatShopsCountHeading(1, 'en'), '1 Shop found');
  assert.equal(formatShopsCountHeading(12, 'bn'), '12টি শপ পাওয়া গেছে');

  // 2:00 PM BDT = 08:00 UTC -> daytime shops open; late night 04:00 AM BDT = 22:00 UTC -> closed
  const dhakaAfternoon = new Date('2026-12-13T08:00:00.000Z');
  const dhakaNight = new Date('2026-12-12T22:00:00.000Z');

  const openGroups = partitionStoresByLiveStatus(
    [
      ...FOODRON_12_SHOPS,
      {
        ...FOODRON_12_SHOPS[0],
        slug: 'paused-shop',
        availabilityOverride: 'temporarily_unavailable',
      },
    ],
    dhakaAfternoon
  );
  assert.equal(openGroups.open.length, 12);
  assert.equal(openGroups.closed.length, 0);
  assert.equal(openGroups.unavailable.length, 1);

  const nightGroups = partitionStoresByLiveStatus(FOODRON_12_SHOPS, dhakaNight);
  assert.equal(nightGroups.open.length, 0);
  assert.equal(nightGroups.closed.length, 12);

  const shopCopy = getStoreEntityCopy('shop', 'en');
  assert.equal(shopCopy.backLabel, 'Back to all shops');
  assert.equal(shopCopy.searchPlaceholder, 'Search products...');

  assert.ok(SHOP_CUISINE_PRESETS.includes('Kacha Bazar'));
  assert.ok(SHOP_PRODUCT_CATEGORIES.includes('Daily Essentials'));
  assert.equal(
    formatShopCardVoucherBadge({ discountPct: 10, lang: 'en' }),
    '10% off'
  );
  assert.equal(
    formatShopCardVoucherBadge({
      discountPct: 5,
      topCoupon: { discountType: 'fixed', discountValue: 70, minOrder: 1500 },
      lang: 'en',
    }),
    '৳70 off ৳1500'
  );
  assert.equal(formatShopCardVoucherBadge({ discountPct: 0, lang: 'en' }), null);
});
