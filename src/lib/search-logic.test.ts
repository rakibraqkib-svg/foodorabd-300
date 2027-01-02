import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISCOVERY_TILES_BY_TAB,
  SEARCH_DISCOVERY_TABS,
  buildInstantSearchResults,
  getPopularSearchTermsForTab,
  loadRecentSearches,
  matchesSearchTokens,
  removeRecentSearch,
  saveRecentSearch,
  scoreSearchRelevance,
  splitSearchHighlightParts,
} from './search-logic';
import type { Restaurant, StorefrontProduct } from '../types/marketplace';

function makeProduct(overrides: Partial<StorefrontProduct>): StorefrontProduct {
  return {
    id: 1,
    restaurantId: 10,
    category: 'Biriyani',
    name: 'Kacchi Biriyani',
    nameBn: 'কাচ্চি বিরিয়ানি',
    description: 'Traditional basmati mutton kacchi',
    imageUrl: '/img.jpg',
    price: 380,
    discountPrice: null,
    variationsJson: [],
    addonsJson: [],
    inStock: true,
    isAvailable: true,
    isPopular: true,
    isVisibleOnStorefront: true,
    restaurantName: "Sultan's Dine",
    restaurantNameBn: 'সুলতানস ডাইন',
    restaurantSlug: 'sultans-dine',
    restaurantLogoUrl: null,
    restaurantCoverUrl: '/cover.jpg',
    restaurantArea: 'Gulshan 2',
    restaurantCuisine: 'Biriyani',
    deliveryTimeMin: 30,
    deliveryFee: 45,
    deliveryMode: 'platform',
    minOrder: 150,
    rating: '4.8',
    isOpen: true,
    ...overrides,
  };
}

function makeRestaurant(overrides: Partial<Restaurant>): Restaurant {
  return {
    id: 10,
    ownerUid: 'owner-1',
    name: "Sultan's Dine",
    nameBn: 'সুলতানস ডাইন',
    slug: 'sultans-dine',
    description: 'Famous Dhaka Kacchi',
    cuisine: 'Biriyani',
    area: 'Gulshan 2',
    address: 'Road 71, Gulshan 2',
    lat: 23.79,
    lng: 90.41,
    phone: '+8801710000000',
    email: 'info@sultan.bd',
    logoUrl: null,
    coverUrl: '/cover.jpg',
    tradeLicense: null,
    nidNumber: null,
    payoutMethod: 'bkash',
    payoutAccount: '017',
    deliveryTimeMin: 30,
    deliveryFee: 45,
    minOrder: 150,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 120,
    discountPct: 0,
    isSponsored: false,
    isNew: false,
    isOpen: true,
    status: 'approved',
    commissionRate: '15.00',
    commissionType: 'percentage',
    fixedCommission: 0,
    subscriptionPlan: 'free',
    deliveryMode: 'platform',
    openingHours: '10 AM - 11 PM',
    ...overrides,
  };
}

test('matchesSearchTokens handles multi-word and Bengali queries accurately', () => {
  assert.equal(
    matchesSearchTokens('chicken burger', ['Crispy Fried Chicken Zinger Burger', 'Burger']),
    true
  );
  assert.equal(matchesSearchTokens('কাচ্চি', ['Kacchi Biriyani', 'কাচ্চি বিরিয়ানি']), true);
  assert.equal(matchesSearchTokens('sushi platter', ['Kacchi Biriyani', 'Mutton']), false);
});

test('scoreSearchRelevance prioritizes exact and prefix matches over substring matches', () => {
  const exact = scoreSearchRelevance('kacchi', 'Kacchi');
  const prefix = scoreSearchRelevance('kacchi', 'Kacchi Biriyani');
  const contains = scoreSearchRelevance('kacchi', 'Special Mutton Kacchi Platter');
  assert.ok(exact > prefix);
  assert.ok(prefix > contains);
});

test('splitSearchHighlightParts splits matched query tokens cleanly for UI highlighting', () => {
  const parts = splitSearchHighlightParts('Mutton Kacchi Biriyani', 'kacchi');
  assert.deepEqual(parts, [
    { text: 'Mutton ', matched: false },
    { text: 'Kacchi', matched: true },
    { text: ' Biriyani', matched: false },
  ]);
});

test('buildInstantSearchResults ranks in-stock matches and counts matches hidden by active filters', () => {
  const kacchi = makeProduct({ id: 1, name: 'Kacchi Biriyani', inStock: true, restaurantId: 10 });
  const kacchiOut = makeProduct({
    id: 2,
    name: 'Kacchi Platter',
    inStock: false,
    restaurantId: 10,
  });
  const bananiKacchi = makeProduct({
    id: 3,
    name: 'Banani Special Kacchi',
    restaurantId: 20,
    restaurantArea: 'Banani',
  });
  const rest1 = makeRestaurant({ id: 10, name: "Sultan's Dine" });
  const rest2 = makeRestaurant({ id: 20, name: 'Kacchi Bhai Banani', area: 'Banani' });

  const result = buildInstantSearchResults({
    query: 'kacchi',
    filteredProducts: [kacchiOut, kacchi],
    filteredRestaurants: [rest1],
    allProducts: [kacchiOut, kacchi, bananiKacchi],
    allRestaurants: [rest1, rest2],
  });

  assert.equal(result.matchedProducts[0].id, 1);
  assert.equal(result.matchedProducts[1].id, 2);
  assert.equal(result.matchedRestaurants.length, 1);
  assert.equal(result.hiddenByFiltersCount, 2);
});

test('recent search history helpers save, deduplicate, and remove entries', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  } as Storage;

  saveRecentSearch('Kacchi', mockStorage);
  saveRecentSearch('Burger', mockStorage);
  saveRecentSearch('kacchi', mockStorage);
  assert.deepEqual(loadRecentSearches(mockStorage), ['kacchi', 'Burger']);

  removeRecentSearch('Burger', mockStorage);
  assert.deepEqual(loadRecentSearches(mockStorage), ['kacchi']);
});

test('rewriting a search query cleanly updates instant search matches and clearing resets', () => {
  const kacchi = makeProduct({ id: 1, name: 'Kacchi Biriyani', category: 'Biriyani', inStock: true });
  const pizza = makeProduct({
    id: 2,
    name: 'Pepperoni Pizza',
    nameBn: 'পেপারনি পিজ্জা',
    category: 'Pizza',
    inStock: true,
  });
  const rest1 = makeRestaurant({ id: 10, name: "Sultan's Dine", cuisine: 'Biriyani' });
  const rest2 = makeRestaurant({ id: 11, name: 'Pizza Corner', cuisine: 'Pizza' });

  const first = buildInstantSearchResults({
    query: 'kacchi',
    filteredProducts: [kacchi],
    filteredRestaurants: [rest1],
    allProducts: [kacchi, pizza],
    allRestaurants: [rest1, rest2],
  });
  assert.equal(first.matchedProducts.length, 1);
  assert.equal(first.matchedProducts[0].name, 'Kacchi Biriyani');

  const rewritten = buildInstantSearchResults({
    query: 'pizza',
    filteredProducts: [pizza],
    filteredRestaurants: [rest2],
    allProducts: [kacchi, pizza],
    allRestaurants: [rest1, rest2],
  });
  assert.equal(rewritten.matchedProducts.length, 1);
  assert.equal(rewritten.matchedProducts[0].name, 'Pepperoni Pizza');
  assert.equal(rewritten.matchedRestaurants[0].name, 'Pizza Corner');

  const cleared = buildInstantSearchResults({
    query: '   ',
    filteredProducts: [kacchi, pizza],
    filteredRestaurants: [rest1, rest2],
    allProducts: [kacchi, pizza],
    allRestaurants: [rest1, rest2],
  });
  assert.equal(cleared.query, '');
  assert.equal(cleared.matchedProducts.length, 0);
});

test('discovery tabs expose all 4 storefront tabs with shop category tiles and shop popular chips', () => {
  assert.deepEqual(
    SEARCH_DISCOVERY_TABS.map((t) => t.id),
    ['all', 'delivery', 'pickup', 'shops']
  );

  const shopTiles = DISCOVERY_TILES_BY_TAB.shops;
  assert.ok(shopTiles.length >= 8);
  assert.deepEqual(
    shopTiles.slice(0, 4).map((t) => t.labelEn),
    ['Offers', 'Supermarket', 'Household & Living', 'Convenience']
  );
  assert.ok(shopTiles.some((t) => t.labelEn === 'Beauty'));
  assert.ok(shopTiles.some((t) => t.labelEn === 'Electronics'));
  assert.ok(shopTiles.some((t) => t.labelEn === 'Health And Wellness'));
  assert.ok(shopTiles.some((t) => t.labelEn === 'Bakery & Desserts'));

  const shopChips = getPopularSearchTermsForTab('shops').map((c) => c.en.toLowerCase());
  assert.ok(shopChips.includes('milk'));
  assert.ok(shopChips.includes('vegetables'));
  assert.ok(shopChips.includes('fruit'));
  assert.ok(shopChips.includes('rice'));
  assert.ok(shopChips.includes('fish'));
  assert.ok(shopChips.includes('beef'));
  assert.ok(shopChips.includes('bread'));
  assert.ok(shopChips.includes('coffee'));

  const foodChips = getPopularSearchTermsForTab('delivery').map((c) => c.en.toLowerCase());
  assert.ok(foodChips.includes('kacchi'));
  assert.ok(foodChips.includes('biriyani'));
  assert.ok(foodChips.includes('steak'));
  assert.ok(foodChips.includes('coffee'));

  const burgerTile = DISCOVERY_TILES_BY_TAB.delivery.find((t) => t.id === 'del-burgers');
  assert.equal(burgerTile?.categoryId, 'Burger');
});
