import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeFoodronServiceArea } from './foodron-directory-logic.ts';
import {
  buildAllStoreContactThreads,
  buildShopPartnerDashboardStats,
  filterAdminShopProducts,
  filterAdminShops,
  filterCatalogByStoreType,
  filterStoreContactThreads,
  FOODRON_12_SHOPS,
  formatShopCardVoucherBadge,
  formatShopsCountHeading,
  getStoreEntityCopy,
  matchesShopCategoryFilter,
  normalizeStoreType,
  partitionStoresByLiveStatus,
  partitionStoresByType,
  resolveAccountChoiceConfig,
  resolveSandboxDemoPersona,
  SHOP_CATEGORIES,
  SHOP_CUISINE_PRESETS,
  SHOP_PRODUCT_CATEGORIES,
  summarizeAdminShopsOverview,
  validateFullVendorOnboarding,
  validateVendorOnboardingStep,
} from './foodron-shops-logic.ts';
import { getPartnerGuide } from './partner-guides.ts';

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

test('Admin shop management helpers partition stores, filter shops & products, and summarize KPIs accurately', () => {
  const mixedStores = [
    {
      id: 1,
      storeType: 'restaurant',
      name: 'Kacchi Bhai',
      nameBn: 'কাচ্চি ভাই',
      cuisine: 'Biryani',
      area: 'Gulshan',
      address: 'Road 71, Gulshan',
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'open_now',
    },
    {
      id: 2,
      storeType: 'shop',
      name: 'Shwapno Super Shop',
      nameBn: 'স্বপ্ন সুপার শপ',
      cuisine: 'Supermarket',
      area: 'Gulshan',
      address: 'Gulshan Ave, Dhaka',
      status: 'approved',
      isOpen: true,
      orderingEnabled: true,
      availabilityOverride: 'open_now',
    },
    {
      id: 3,
      storeType: 'shop',
      name: 'Lazz Pharma Banani',
      nameBn: 'লাজ ফার্মা বনানী',
      cuisine: 'Pharmacy',
      area: 'Banani',
      address: 'Road 11, Banani',
      status: 'pending',
      isOpen: true,
      orderingEnabled: false,
      availabilityOverride: 'auto',
    },
    {
      id: 4,
      storeType: 'shop',
      name: 'Bashundhara Kacha Bazar',
      nameBn: 'বসুন্ধরা কাঁচাবাজার',
      cuisine: 'Kacha Bazar',
      area: 'Bashundhara R/A',
      address: 'Block C, Bashundhara',
      status: 'suspended',
      isOpen: false,
      orderingEnabled: false,
      availabilityOverride: 'closed',
    },
  ];

  const { restaurants, shops } = partitionStoresByType(mixedStores);
  assert.deepEqual(
    restaurants.map((r) => r.id),
    [1]
  );
  assert.deepEqual(
    shops.map((s) => s.id),
    [2, 3, 4]
  );

  const myIds = new Set([2]);
  const prodCatsMap = new Map<number, string[]>([
    [2, ['Daily Essentials', 'Fruits']],
    [3, ['Pharmacy & Care']],
  ]);

  assert.equal(filterAdminShops(shops, { myStoreIds: myIds }).length, 3);
  assert.deepEqual(
    filterAdminShops(shops, { ownershipFilter: 'own', myStoreIds: myIds }).map((s) => s.id),
    [2]
  );
  assert.deepEqual(
    filterAdminShops(shops, { ownershipFilter: 'partner', myStoreIds: myIds }).map((s) => s.id),
    [3, 4]
  );
  assert.deepEqual(
    filterAdminShops(shops, { statusFilter: 'pending' }).map((s) => s.id),
    [3]
  );
  assert.deepEqual(
    filterAdminShops(shops, { zoneFilter: 'banani' }).map((s) => s.id),
    [3]
  );
  assert.deepEqual(
    filterAdminShops(shops, { categoryFilter: 'Pharmacy', productCategoriesByShopId: prodCatsMap }).map(
      (s) => s.id
    ),
    [3]
  );
  assert.deepEqual(
    filterAdminShops(shops, { searchQuery: 'লাজ' }).map((s) => s.id),
    [3]
  );

  const shopProducts = [
    {
      id: 10,
      restaurantId: 1,
      name: 'Mutton Kacchi',
      nameBn: 'মাটন কাচ্চি',
      category: 'Biriyani',
      inStock: true,
      isAvailable: true,
      isVisibleOnStorefront: true,
    },
    {
      id: 11,
      restaurantId: 2,
      name: 'Miniket Rice 5kg',
      nameBn: 'মিনিকেট চাল ৫ কেজি',
      category: 'Daily Essentials',
      inStock: true,
      isAvailable: true,
      isVisibleOnStorefront: true,
    },
    {
      id: 12,
      restaurantId: 2,
      name: 'Fresh Mango 1kg',
      nameBn: 'তাজা আম ১ কেজি',
      category: 'Fruits',
      inStock: false,
      isAvailable: true,
      isVisibleOnStorefront: true,
    },
    {
      id: 13,
      restaurantId: 3,
      name: 'Vitamin C Box',
      nameBn: 'ভিটামিন সি বক্স',
      category: 'Pharmacy & Care',
      inStock: true,
      isAvailable: false,
      isVisibleOnStorefront: false,
    },
  ];
  const shopIdSet = new Set(shops.map((s) => s.id));
  assert.deepEqual(
    filterAdminShopProducts(shopProducts, shopIdSet).map((p) => p.id),
    [11, 12, 13]
  );
  assert.deepEqual(
    filterAdminShopProducts(shopProducts, shopIdSet, { stockFilter: 'out_of_stock' }).map((p) => p.id),
    [12]
  );
  assert.deepEqual(
    filterAdminShopProducts(shopProducts, shopIdSet, { stockFilter: 'hidden' }).map((p) => p.id),
    [13]
  );
  assert.deepEqual(
    filterAdminShopProducts(shopProducts, shopIdSet, {
      shopIdFilter: '2',
      searchQuery: 'rice',
    }).map((p) => p.id),
    [11]
  );

  const orders = [
    { restaurantId: 1, status: 'delivered', total: 900 },
    { restaurantId: 2, status: 'preparing', total: 450 },
    { restaurantId: 2, status: 'delivered', total: 650 },
    { restaurantId: 3, status: 'cancelled', total: 300 },
  ];
  const summary = summarizeAdminShopsOverview({
    shops,
    myStoreIds: myIds,
    products: shopProducts,
    orders,
    nowDate: new Date('2026-12-13T08:00:00.000Z'),
  });
  assert.equal(summary.totalShops, 3);
  assert.equal(summary.approvedShops, 1);
  assert.equal(summary.pendingShops, 1);
  assert.equal(summary.suspendedShops, 1);
  assert.equal(summary.orderingEnabledShops, 1);
  assert.equal(summary.ownShops, 1);
  assert.equal(summary.partnerShops, 2);
  assert.equal(summary.totalShopProducts, 3);
  assert.equal(summary.outOfStockShopProducts, 1);
  assert.equal(summary.hiddenShopProducts, 1);
  assert.equal(summary.activeShopOrders, 1);
  assert.equal(summary.deliveredShopOrders, 1);
  assert.equal(summary.shopRevenueBdt, 1100);
});

test('All-establishments contact helpers include every restaurant and shop even without prior messages', () => {
  const stores = [
    {
      id: 1,
      name: 'Kacchi Bhai',
      nameBn: 'কাচ্চি ভাই',
      storeType: 'restaurant',
      area: 'Gulshan',
      phone: '+8801711111111',
      email: 'kacchi@example.com',
      status: 'approved',
      ownerUid: 'u1',
    },
    {
      id: 2,
      name: 'Shwapno Gulshan',
      nameBn: 'স্বপ্ন গুলশান',
      storeType: 'shop',
      area: 'Gulshan',
      phone: '+8801722222222',
      email: 'shwapno@example.com',
      status: 'approved',
      ownerUid: 'u2',
    },
    {
      id: 3,
      name: 'Lazz Pharma Banani',
      nameBn: 'লাজ ফার্মা বনানী',
      storeType: 'shop',
      area: 'Banani',
      phone: '+8801733333333',
      email: 'lazz@example.com',
      status: 'pending',
      ownerUid: 'u3',
    },
  ];
  const threads = [
    {
      restaurantId: 2,
      restaurantName: 'Shwapno Gulshan',
      lastMessage: 'Stock updated for Eid',
      lastSenderRole: 'restaurant_owner',
      lastAt: '2026-12-15T10:00:00.000Z',
      unreadForAdmin: 2,
      unreadForVendor: 0,
    },
  ];

  const all = buildAllStoreContactThreads({ stores, threads });
  assert.equal(all.length, 3);
  assert.equal(all[0].restaurantId, 2);
  assert.equal(all[0].storeType, 'shop');
  assert.equal(all[0].unreadForAdmin, 2);

  assert.equal(filterStoreContactThreads(all, { storeTypeFilter: 'shop' }).length, 2);
  assert.equal(filterStoreContactThreads(all, { storeTypeFilter: 'restaurant' }).length, 1);
  assert.equal(filterStoreContactThreads(all, { onlyUnread: true }).length, 1);
  assert.deepEqual(
    filterStoreContactThreads(all, { searchQuery: 'লাজ' }).map((t) => t.restaurantId),
    [3]
  );
  assert.deepEqual(
    filterStoreContactThreads(all, { searchQuery: '01711111111' }).map((t) => t.restaurantId),
    [1]
  );
});

test('resolveAccountChoiceConfig maps Shop Partner to restaurant_owner role with shop storeType', () => {
  const shopChoice = resolveAccountChoiceConfig('shop');
  assert.equal(shopChoice.role, 'restaurant_owner');
  assert.equal(shopChoice.storeType, 'shop');
  assert.equal(shopChoice.shouldOpenVendorOnboarding, true);

  const restChoice = resolveAccountChoiceConfig('restaurant');
  assert.equal(restChoice.role, 'restaurant_owner');
  assert.equal(restChoice.storeType, 'restaurant');
  assert.equal(restChoice.shouldOpenVendorOnboarding, true);

  const custChoice = resolveAccountChoiceConfig('customer');
  assert.equal(custChoice.role, 'customer');
  assert.equal(custChoice.shouldOpenVendorOnboarding, false);

  const riderChoice = resolveAccountChoiceConfig('rider');
  assert.equal(riderChoice.role, 'rider');
  assert.equal(riderChoice.shouldOpenVendorOnboarding, false);
});

test('Shop Partner onboarding validation catches missing step fields cleanly and allows optional Bangla name', () => {
  const missingShopName = validateVendorOnboardingStep(
    1,
    {
      storeType: 'shop',
      ownerName: 'Karim Store Owner',
      restName: '',
      restNameBn: '',
      cuisine: 'Supermarket',
      area: 'Banani',
      address: '',
      phone: '+8801712345678',
      email: 'karim@shop.bd',
      tradeLicense: 'TRAD/DSCC/2026-8841',
      nidNumber: '1991269123456',
      payoutMethod: 'bkash',
      payoutAccount: '01712345678',
    },
    'en'
  );
  assert.equal(missingShopName.valid, false);
  if (!missingShopName.valid) {
    assert.equal(missingShopName.step, 1);
    assert.match(missingShopName.message, /Shop name/i);
  }

  const step1ValidWithoutBn = validateVendorOnboardingStep(
    1,
    {
      storeType: 'shop',
      ownerName: 'Karim Store Owner',
      restName: 'Banani Fresh Dokan',
      restNameBn: '',
      cuisine: 'Supermarket',
      area: 'Banani',
      address: '',
      phone: '+8801712345678',
      email: 'karim@shop.bd',
      tradeLicense: 'TRAD/DSCC/2026-8841',
      nidNumber: '1991269123456',
      payoutMethod: 'bkash',
      payoutAccount: '01712345678',
    },
    'bn'
  );
  assert.equal(step1ValidWithoutBn.valid, true);

  const missingAddressFull = validateFullVendorOnboarding(
    {
      storeType: 'shop',
      ownerName: 'Karim Store Owner',
      restName: 'Banani Fresh Dokan',
      restNameBn: '',
      cuisine: 'Supermarket',
      area: 'Banani',
      address: 'B',
      phone: '+8801712345678',
      email: 'karim@shop.bd',
      tradeLicense: 'TRAD/DSCC/2026-8841',
      nidNumber: '1991269123456',
      payoutMethod: 'bkash',
      payoutAccount: '01712345678',
    },
    'en'
  );
  assert.equal(missingAddressFull.valid, false);
  if (!missingAddressFull.valid) {
    assert.equal(missingAddressFull.step, 2);
  }

  const allValid = validateFullVendorOnboarding(
    {
      storeType: 'shop',
      ownerName: 'Karim Store Owner',
      restName: 'Banani Fresh Dokan',
      restNameBn: '',
      cuisine: 'Supermarket',
      area: 'Banani',
      address: 'House 14, Road 11, Banani, Dhaka',
      phone: '+8801712345678',
      email: 'karim@shop.bd',
      tradeLicense: 'TRAD/DSCC/2026-8841',
      nidNumber: '1991269123456',
      payoutMethod: 'bkash',
      payoutAccount: '01712345678',
    },
    'bn'
  );
  assert.equal(allValid.valid, true);
});

test('buildShopPartnerDashboardStats summarizes shop orders, packing queue, stock health, categories, and readiness', () => {
  const summary = buildShopPartnerDashboardStats({
    store: {
      name: 'Gulshan Daily Supermart',
      nameBn: 'গুলশান ডেইলি সুপারমার্ট',
      area: 'Gulshan',
      status: 'approved',
      isOpen: true,
      discountPct: 12,
      payoutAccount: '01712345678',
    },
    menuItems: [
      {
        id: 1,
        name: 'Miniket Rice 5kg',
        nameBn: 'মিনিকেট চাল ৫ কেজি',
        category: 'Daily Essentials',
        price: 420,
        inStock: true,
        isAvailable: true,
      },
      {
        id: 2,
        name: 'Soybean Oil 5L',
        nameBn: 'সয়াবিন তেল ৫ লিটার',
        category: 'Daily Essentials',
        price: 880,
        inStock: false,
        isAvailable: true,
      },
      {
        id: 3,
        name: 'Fresh Tomato 1kg',
        nameBn: 'তাজা টমেটো ১ কেজি',
        category: 'Vegetables',
        price: 65,
        inStock: true,
        isAvailable: true,
      },
      {
        id: 4,
        name: 'Alphonso Mango 1kg',
        nameBn: 'আম ১ কেজি',
        category: 'Fruits',
        price: 190,
        inStock: true,
        isAvailable: false,
        isVisibleOnStorefront: false,
      },
    ],
    orders: [
      {
        id: 10,
        orderNumber: 'FD-1010',
        customerName: 'Nadia Rahman',
        customerPhone: '01711111111',
        deliveryArea: 'Gulshan',
        status: 'preparing',
        totalAmount: 550,
        restaurantEarnings: 495,
        items: [{ id: 1 }, { id: 3 }],
      },
      {
        id: 11,
        orderNumber: 'FD-1011',
        customerName: 'Tariq Hasan',
        customerPhone: '01722222222',
        deliveryArea: 'Banani',
        status: 'confirmed',
        totalAmount: 920,
        restaurantEarnings: 828,
        items: [{ id: 1 }],
      },
      {
        id: 12,
        orderNumber: 'FD-1012',
        customerName: 'Sadia Islam',
        customerPhone: '01733333333',
        deliveryArea: 'Gulshan',
        status: 'on_the_way',
        totalAmount: 310,
        restaurantEarnings: 279,
        items: [{ id: 3 }],
      },
      {
        id: 13,
        orderNumber: 'FD-1013',
        customerName: 'Arif Chowdhury',
        customerPhone: '01744444444',
        deliveryArea: 'Gulshan',
        status: 'delivered',
        totalAmount: 1200,
        restaurantEarnings: 1080,
        items: [{ id: 1 }],
      },
    ],
    ledger: [
      { grossAmount: 1200, netRestaurantAmount: 1080 },
      { grossAmount: 920, netRestaurantAmount: 828 },
    ],
    payouts: [{ amount: 500, status: 'paid' }],
    unreadMessages: 2,
  });

  assert.equal(summary.totalOrders, 4);
  assert.equal(summary.awaitingAcceptCount, 1);
  assert.equal(summary.packingCount, 1);
  assert.equal(summary.pendingPackingCount, 2);
  assert.equal(summary.outForDeliveryCount, 1);
  assert.equal(summary.deliveredCount, 1);
  assert.equal(summary.pendingQueue[0].orderNumber, 'FD-1011');
  assert.equal(summary.pendingQueue[1].orderNumber, 'FD-1010');
  assert.equal(summary.totalSkus, 4);
  assert.equal(summary.inStockCount, 3);
  assert.equal(summary.outOfStockCount, 1);
  assert.equal(summary.hiddenCount, 1);
  assert.equal(summary.stockHealthPct, 75);
  assert.equal(summary.outOfStockItems.length, 1);
  assert.equal(summary.outOfStockItems[0].id, 2);
  assert.equal(summary.categoryBreakdown[0].category, 'Daily Essentials');
  assert.equal(summary.categoryBreakdown[0].totalCount, 2);
  assert.equal(summary.totalGrossBdt, 2120);
  assert.equal(summary.totalNetBdt, 1908);
  assert.equal(summary.paidOutBdt, 500);
  assert.equal(summary.availableBalanceBdt, 1408);
  assert.equal(summary.unreadMessages, 2);
  assert.equal(summary.readinessCompletedCount, 4);
  assert.equal(summary.readinessTotalCount, 4);

  const shopGuide = getPartnerGuide('vendor', 'shop');
  assert.match(shopGuide.welcomeTitleEn, /Shop Partner Hub/i);
  assert.match(shopGuide.welcomeTitleBn, /শপ পার্টনার/i);
});

test('resolveSandboxDemoPersona resolves shop_partner to seeded Meena Bazar shop owner and blocks admin', () => {
  const shopPersona = resolveSandboxDemoPersona('shop_partner');
  assert.ok(shopPersona);
  assert.equal(shopPersona.uid, 'owner-shop-meenabazar-bashundhara');
  assert.equal(shopPersona.role, 'restaurant_owner');
  assert.equal(shopPersona.storeType, 'shop');
  assert.ok(shopPersona.email.endsWith('@foodora.bd'));

  const vendorPersona = resolveSandboxDemoPersona('restaurant_owner');
  assert.equal(vendorPersona?.role, 'restaurant_owner');
  assert.equal(vendorPersona?.storeType, 'restaurant');

  assert.equal(resolveSandboxDemoPersona('admin'), null);
  assert.equal(resolveSandboxDemoPersona('super_admin'), null);
  assert.equal(resolveSandboxDemoPersona('unknown'), null);
});

