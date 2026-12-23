import test from 'node:test';
import assert from 'node:assert/strict';
import type { Coupon, Restaurant, StorefrontProduct } from '../types/marketplace';
import { buildSidebarOffers } from './sidebar-offers';

function makeRestaurant(overrides: Partial<Restaurant>): Restaurant {
  return {
    id: 1,
    ownerUid: 'owner-1',
    name: 'Test Kitchen',
    nameBn: 'টেস্ট কিচেন',
    slug: 'test-kitchen',
    description: '',
    cuisine: 'Biriyani',
    area: 'Gulshan',
    address: 'Gulshan 2',
    lat: 23.79,
    lng: 90.41,
    phone: '01700000000',
    email: 'a@b.com',
    logoUrl: null,
    coverUrl: 'https://example.com/cover.jpg',
    tradeLicense: null,
    nidNumber: null,
    payoutMethod: 'bkash',
    payoutAccount: '',
    deliveryTimeMin: 25,
    deliveryFee: 45,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.7',
    reviewCount: 50,
    discountPct: 0,
    isSponsored: false,
    isNew: false,
    isOpen: true,
    status: 'approved',
    commissionRate: '15.00',
    commissionType: 'percentage',
    fixedCommission: 0,
    subscriptionPlan: 'basic',
    deliveryMode: 'platform',
    openingHours: '10AM - 11PM',
    ...overrides,
  };
}

function makeProduct(overrides: Partial<StorefrontProduct>): StorefrontProduct {
  return {
    id: 10,
    restaurantId: 1,
    restaurantName: 'Test Kitchen',
    restaurantNameBn: 'টেস্ট কিচেন',
    restaurantSlug: 'test-kitchen',
    restaurantLogoUrl: null,
    restaurantCoverUrl: 'https://example.com/cover.jpg',
    restaurantArea: 'Gulshan',
    restaurantCuisine: 'Biriyani',
    deliveryTimeMin: 25,
    deliveryFee: 45,
    minOrder: 200,
    rating: '4.7',
    isOpen: true,
    deliveryMode: 'platform',
    category: 'Biriyani',
    name: 'Mutton Kacchi',
    nameBn: 'মাটন কাচ্চি',
    description: '',
    imageUrl: 'https://example.com/kacchi.jpg',
    price: 400,
    discountPrice: null,
    variationsJson: [],
    addonsJson: [],
    inStock: true,
    isAvailable: true,
    isPopular: true,
    isVisibleOnStorefront: true,
    ...overrides,
  };
}

test('buildSidebarOffers aggregates active coupons, discounted products, and store discounts with price details', () => {
  const restaurants: Restaurant[] = [
    makeRestaurant({ id: 1, name: 'Kacchi Bhai', nameBn: 'কাচ্চি ভাই', slug: 'kacchi-bhai', discountPct: 20, minOrder: 400 }),
    makeRestaurant({ id: 2, name: 'Burger Lab', nameBn: 'বার্গার ল্যাব', slug: 'burger-lab', discountPct: 15, minOrder: 300, deliveryFee: 40 }),
    makeRestaurant({ id: 3, name: 'No Deal Spot', slug: 'no-deal', discountPct: 0 }),
  ];

  const fixedNowMs = Date.parse('2026-12-23T09:50:00.000Z');
  const coupons: Coupon[] = [
    {
      id: 1,
      code: 'FOODORA50',
      title: '50% off first order',
      type: 'percentage',
      value: 50,
      minOrder: 250,
      maxDiscount: 150,
      restaurantId: null,
      isActive: true,
      expiresAt: '2026-12-23T14:50:00.000Z',
    },
    {
      id: 2,
      code: 'FREEDEL',
      title: 'Free delivery over 200',
      type: 'free_delivery',
      value: 0,
      minOrder: 200,
      maxDiscount: 0,
      restaurantId: 1,
      isActive: true,
      expiresAt: null,
    },
    {
      id: 3,
      code: 'EXPIRED',
      title: 'Inactive coupon',
      type: 'fixed',
      value: 50,
      minOrder: 100,
      maxDiscount: 50,
      restaurantId: null,
      isActive: false,
    },
    {
      id: 4,
      code: 'PASTEXP',
      title: 'Past expiry coupon',
      type: 'fixed',
      value: 50,
      minOrder: 100,
      maxDiscount: 50,
      restaurantId: null,
      isActive: true,
      expiresAt: '2026-12-23T09:00:00.000Z',
    },
  ];

  const products: StorefrontProduct[] = [
    makeProduct({ id: 101, name: 'Cheese Burger', price: 350, discountPrice: 280 }),
    makeProduct({ id: 102, name: 'Platter Deal', price: 600, discountPrice: 420 }),
    makeProduct({ id: 103, name: 'Out of Stock Deal', price: 500, discountPrice: 300, inStock: false }),
    makeProduct({ id: 104, name: 'Regular Item', price: 250, discountPrice: null }),
  ];

  const slides = buildSidebarOffers({
    coupons,
    products,
    restaurants,
    lang: 'en',
    nowMs: fixedNowMs,
  });

  const couponSlides = slides.filter((s) => s.kind === 'coupon');
  assert.equal(couponSlides.length, 2);
  assert.equal(couponSlides[0].couponCode, 'FOODORA50');
  assert.equal(couponSlides[0].timeSource, 'coupon_expiry');
  assert.equal(couponSlides[0].isExplicitExpiry, true);
  assert.equal(couponSlides[0].endsAtMs, Date.parse('2026-12-23T14:50:00.000Z'));
  assert.equal(couponSlides[0].priceDetails.exampleOriginal, 300);
  assert.equal(couponSlides[0].priceDetails.examplePayable, 150);
  assert.equal(couponSlides[0].priceDetails.maxDiscount, 150);
  assert.equal(couponSlides[1].couponCode, 'FREEDEL');
  assert.equal(couponSlides[1].priceDetails.deliveryFee, 0);
  assert.equal(couponSlides[1].restaurantSlug, 'kacchi-bhai');

  // Discounted products ordered by % savings descending (30% off Platter before 20% off Burger)
  const productSlides = slides.filter((s) => s.kind === 'product');
  assert.equal(productSlides.length, 2);
  assert.equal(productSlides[0].title, 'Platter Deal');
  assert.equal(productSlides[0].priceDetails.originalPrice, 600);
  assert.equal(productSlides[0].priceDetails.offerPrice, 420);
  assert.equal(productSlides[0].priceDetails.savingsAmount, 180);
  assert.equal(productSlides[0].priceDetails.savingsPct, 30);
  assert.ok(productSlides[0].endsAtMs > fixedNowMs);

  // Store 1 already has a scoped coupon, so only store 2 appears as a store discount slide
  const storeSlides = slides.filter((s) => s.kind === 'store');
  assert.equal(storeSlides.length, 1);
  assert.equal(storeSlides[0].restaurantSlug, 'burger-lab');
  assert.equal(storeSlides[0].priceDetails.deliveryFee, 40);
  assert.ok(storeSlides[0].endsAtMs > fixedNowMs);
});

test('buildSidebarOffers returns empty array when no offers exist', () => {
  const slides = buildSidebarOffers({
    coupons: [],
    products: [makeProduct({ discountPrice: null })],
    restaurants: [makeRestaurant({ discountPct: 0 })],
    lang: 'bn',
  });
  assert.equal(slides.length, 0);
});
