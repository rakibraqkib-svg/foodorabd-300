import test from 'node:test';
import assert from 'node:assert/strict';
import { BANGLADESH_AREAS, CUISINE_CATEGORIES } from './i18n';
import {
  buildMegaMenuQuickPicks,
  computeCuisineMenuSummaries,
  formatMegaMenuCountLabel,
  resolveMegaMenuQuickFilter,
  selectFeaturedMegaMenuAreas,
} from './mega-menu-logic';
import type { Coupon, Restaurant, StorefrontProduct } from '../types/marketplace';

const SAMPLE_RESTAURANTS: Restaurant[] = [
  {
    id: 1,
    ownerUid: 'u1',
    name: "Sultan's Dine",
    nameBn: 'সুলতানস ডাইন',
    slug: 'sultans-dine',
    cuisine: 'Biriyani, Kacchi',
    area: 'Gulshan 2',
    address: 'Road 46, Gulshan 2',
    lat: 23.7949,
    lng: 90.4144,
    phone: '01700000001',
    email: 'a@example.com',
    description: 'Kacchi',
    logoUrl: '',
    coverUrl: '',
    tradeLicense: null,
    nidNumber: null,
    payoutMethod: 'bkash',
    payoutAccount: '',
    rating: '4.8',
    reviewCount: 120,
    deliveryTimeMin: 28,
    deliveryFee: 40,
    minOrder: 150,
    discountPct: 15,
    priceTier: '৳৳',
    openingHours: '10 AM - 11 PM',
    isOpen: true,
    isSponsored: true,
    isNew: false,
    deliveryMode: 'platform',
    commissionRate: '15',
    commissionType: 'percentage',
    fixedCommission: 0,
    subscriptionPlan: 'premium',
    status: 'approved',
  },
  {
    id: 2,
    ownerUid: 'u2',
    name: 'Chillox',
    nameBn: 'চিলক্স',
    slug: 'chillox',
    cuisine: 'Burger, Fast Food',
    area: 'Banani',
    address: 'Banani Road 11',
    lat: 23.7937,
    lng: 90.4066,
    phone: '01700000002',
    email: 'b@example.com',
    description: 'Burgers',
    logoUrl: '',
    coverUrl: '',
    tradeLicense: null,
    nidNumber: null,
    payoutMethod: 'bkash',
    payoutAccount: '',
    rating: '4.5',
    reviewCount: 80,
    deliveryTimeMin: 35,
    deliveryFee: 60,
    minOrder: 120,
    discountPct: 0,
    priceTier: '৳',
    openingHours: '11 AM - 11 PM',
    isOpen: true,
    isSponsored: false,
    isNew: true,
    deliveryMode: 'platform',
    commissionRate: '15',
    commissionType: 'percentage',
    fixedCommission: 0,
    subscriptionPlan: 'basic',
    status: 'approved',
  },
];

const SAMPLE_PRODUCTS: StorefrontProduct[] = [
  {
    id: 101,
    restaurantId: 1,
    name: 'Kacchi Biriyani Half',
    nameBn: 'কাচ্চি বিরিয়ানি হাফ',
    description: 'Mutton kacchi',
    price: 380,
    discountPrice: 320,
    category: 'Biriyani',
    imageUrl: '',
    variationsJson: [],
    addonsJson: [],
    inStock: true,
    isAvailable: true,
    isPopular: true,
    isVisibleOnStorefront: true,
    restaurantName: "Sultan's Dine",
    restaurantNameBn: 'সুলতানস ডাইন',
    restaurantSlug: 'sultans-dine',
    restaurantArea: 'Gulshan 2',
    restaurantCuisine: 'Biriyani, Kacchi',
    restaurantLogoUrl: '',
    restaurantCoverUrl: '',
    deliveryTimeMin: 28,
    deliveryFee: 40,
    minOrder: 150,
    deliveryMode: 'platform',
    rating: '4.8',
    isOpen: true,
  },
];

const SAMPLE_COUPONS: Coupon[] = [
  {
    id: 1,
    code: 'FOODORA50',
    title: '50% off',
    type: 'percentage',
    value: 50,
    minOrder: 200,
    maxDiscount: 150,
    isActive: true,
    restaurantId: null,
  },
];

test('computeCuisineMenuSummaries excludes All and counts stores/dishes', () => {
  const summary = computeCuisineMenuSummaries(
    CUISINE_CATEGORIES,
    SAMPLE_RESTAURANTS,
    SAMPLE_PRODUCTS
  );
  assert.equal(summary.some((c) => c.id === 'All'), false);
  const biriyani = summary.find((c) => c.id === 'Biriyani');
  assert.ok(biriyani);
  assert.equal(biriyani.restaurantCount, 1);
  assert.equal(biriyani.productCount, 1);

  const burger = summary.find((c) => c.id === 'Burger');
  assert.ok(burger);
  assert.equal(burger.restaurantCount, 1);
  assert.equal(burger.productCount, 0);
});

test('buildMegaMenuQuickPicks computes accurate offer/rating/speed counts', () => {
  const picks = buildMegaMenuQuickPicks(SAMPLE_RESTAURANTS, SAMPLE_COUPONS);
  assert.equal(picks.length, 6);
  const deals = picks.find((p) => p.id === 'all_deals');
  assert.equal(deals?.count, 1);

  const withScopedCoupon = buildMegaMenuQuickPicks(SAMPLE_RESTAURANTS, [
    ...SAMPLE_COUPONS,
    {
      id: 2,
      code: 'CHILLOX10',
      title: '10% off Chillox',
      type: 'percentage',
      value: 10,
      minOrder: 100,
      maxDiscount: 50,
      isActive: true,
      restaurantId: 2,
    },
  ]);
  assert.equal(withScopedCoupon.find((p) => p.id === 'all_deals')?.count, 2);

  const topRated = picks.find((p) => p.id === 'top_rated');
  assert.equal(topRated?.count, 1);
  const budget = picks.find((p) => p.id === 'budget_friendly');
  assert.equal(budget?.count, 1);
});

test('resolveMegaMenuQuickFilter maps presets to clean catalog filter states', () => {
  const deals = resolveMegaMenuQuickFilter('all_deals');
  assert.equal(deals.onlyDiscount, true);
  assert.equal(deals.selectedCuisine, 'All');

  const pickup = resolveMegaMenuQuickFilter('pickup_mode');
  assert.equal(pickup.fulfillmentTab, 'pickup');

  const fastest = resolveMegaMenuQuickFilter('fastest_delivery');
  assert.equal(fastest.sortBy, 'fastest');
});

test('selectFeaturedMegaMenuAreas picks top 8 Dhaka & nationwide presets', () => {
  const areas = selectFeaturedMegaMenuAreas(BANGLADESH_AREAS);
  assert.equal(areas.length, 8);
  assert.equal(areas[0]?.name, 'Gulshan 2');
  assert.equal(areas.some((a) => a.name.includes('Chattogram')), true);
});

test('formatMegaMenuCountLabel formats cleanly in EN and BN', () => {
  assert.equal(formatMegaMenuCountLabel(4, 12, 'en'), '4 stores · 12 dishes');
  assert.equal(formatMegaMenuCountLabel(1, 1, 'en'), '1 store · 1 dish');
  assert.equal(formatMegaMenuCountLabel(4, 12, 'bn'), '4 রেস্টুরেন্ট · 12 খাবার');
});
