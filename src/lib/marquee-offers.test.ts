import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeMarqueeItems } from './marquee-offers.ts';
import type { Coupon, NotificationItem, Restaurant } from '../types/marketplace.ts';

const baseRestaurant = (overrides: Partial<Restaurant>): Restaurant =>
  ({
    id: 1,
    ownerUid: 'u1',
    name: 'Takeout – Banani',
    nameBn: 'টেকআউট – বনানী',
    slug: 'takeout-banani',
    cuisine: 'Burger',
    area: 'Banani',
    address: 'Banani',
    lat: 23.79,
    lng: 90.4,
    coverUrl: '',
    logoUrl: '',
    rating: 4.9,
    reviewCount: 100,
    deliveryTimeMin: 25,
    deliveryFee: 60,
    minOrder: 200,
    priceTier: '৳৳',
    openingHours: '11 AM - 11 PM',
    isOpen: true,
    orderingEnabled: true,
    discountPct: 0,
    isNew: false,
    isSponsored: false,
    deliveryMode: 'restaurant',
    commissionRate: '0.15',
    status: 'approved',
    ...overrides,
  }) as Restaurant;

test('buildTimeMarqueeItems orders live orders, notices, active coupons, and store discounts with navigation metadata', () => {
  const restaurants = [
    baseRestaurant({ id: 1, name: 'Takeout – Banani', nameBn: 'টেকআউট – বনানী', slug: 'takeout-banani', discountPct: 10 }),
    baseRestaurant({ id: 2, name: 'Kacchi Bhai – Banani', nameBn: 'কাচ্চি ভাই – বনানী', slug: 'kacchi-bhai-banani', discountPct: 20 }),
    baseRestaurant({ id: 3, name: 'No Discount Rest', slug: 'no-discount', discountPct: 0 }),
  ];

  const coupons: Coupon[] = [
    {
      id: 10,
      code: 'DHAKA15',
      title: 'Flat 15% off across Dhaka',
      type: 'percentage',
      value: 15,
      minOrder: 300,
      maxDiscount: 150,
      restaurantId: null,
      isActive: true,
    },
    {
      id: 11,
      code: 'TAKE10',
      title: '10% off Takeout',
      type: 'percentage',
      value: 10,
      minOrder: 250,
      maxDiscount: 100,
      restaurantId: 1,
      isActive: true,
    },
    {
      id: 12,
      code: 'INACTIVE',
      title: 'Old promo',
      type: 'fixed',
      value: 50,
      minOrder: 200,
      maxDiscount: 50,
      restaurantId: null,
      isActive: false,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 50,
      title: 'Order FD-1046 Out for Delivery',
      message: 'Rider is near Banani',
      type: 'order_status',
      isRead: false,
      relatedOrderId: 46,
      createdAt: '2026-12-17T13:00:00Z',
    },
  ];

  const items = buildTimeMarqueeItems({
    lang: 'en',
    coupons,
    restaurants,
    notifications,
    activeOrders: [
      { orderId: 46, orderNumber: 'FD-1046', trackingToken: 'tok-46', restaurantName: 'Takeout – Banani', estimatedMinutes: 17 },
      { orderId: 46, orderNumber: 'FD-1046', trackingToken: 'tok-46', restaurantName: 'Takeout – Banani', estimatedMinutes: 17 },
    ],
    announcementEnabled: true,
    announcementTextEn: 'Weekend Flash Offer live now!',
    announcementTextBn: 'উইকেন্ড ফ্ল্যাশ অফার চালু আছে!',
  });

  // Deduped order
  const orderItems = items.filter((i) => i.kind === 'order_update');
  assert.equal(orderItems.length, 1);
  assert.equal(orderItems[0].orderId, 46);
  assert.equal(orderItems[0].trackingToken, 'tok-46');

  // Announcement + notification
  const noticeItems = items.filter((i) => i.kind === 'notice');
  assert.equal(noticeItems.length, 2);
  assert.equal(noticeItems[0].text, 'Weekend Flash Offer live now!');
  assert.equal(noticeItems[1].orderId, 46);

  // Only active coupons
  const couponItems = items.filter((i) => i.kind === 'coupon');
  assert.equal(couponItems.length, 2);
  assert.equal(couponItems[0].couponCode, 'DHAKA15');
  assert.equal(couponItems[0].restaurantSlug, undefined);
  assert.equal(couponItems[1].couponCode, 'TAKE10');
  assert.equal(couponItems[1].restaurantSlug, 'takeout-banani');

  // Discounts sorted highest first, excluding 0%
  const discountItems = items.filter((i) => i.kind === 'discount');
  assert.equal(discountItems.length, 2);
  assert.equal(discountItems[0].restaurantSlug, 'kacchi-bhai-banani');
  assert.equal(discountItems[1].restaurantSlug, 'takeout-banani');
});

test('buildTimeMarqueeItems returns localized fallback notice when empty', () => {
  const bnItems = buildTimeMarqueeItems({
    lang: 'bn',
    coupons: [],
    restaurants: [],
    notifications: [],
    activeOrders: [],
    announcementEnabled: false,
  });
  assert.equal(bnItems.length, 1);
  assert.equal(bnItems[0].kind, 'notice');
  assert.ok(bnItems[0].text.includes('ঢাকা সিটির ১৩টি এলাকায়'));
});
