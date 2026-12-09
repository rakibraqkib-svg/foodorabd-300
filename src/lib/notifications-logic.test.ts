import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPayoutNotificationForOwner,
  buildRestaurantStatusNotification,
  buildReviewNotificationForOwner,
  filterNotificationsByTab,
  getNotificationTypeLabel,
  parseBrowserPushPreference,
} from './notifications-logic';
import type { NotificationItem } from '../types/marketplace';

const SAMPLE_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 1,
    title: 'New Order FD-101',
    message: '1x Kacchi',
    type: 'order',
    relatedOrderId: 101,
    isRead: false,
    createdAt: '2026-12-09T10:00:00Z',
  },
  {
    id: 2,
    title: 'Payout Sent · ৳2,500',
    message: 'Disbursed to bKash',
    type: 'system',
    relatedOrderId: null,
    isRead: true,
    createdAt: '2026-12-09T09:00:00Z',
  },
  {
    id: 3,
    title: 'Weekend Promo',
    message: 'Use FOODORA50',
    type: 'promo',
    relatedOrderId: null,
    isRead: false,
    createdAt: '2026-12-09T08:00:00Z',
  },
];

test('filterNotificationsByTab filters all, unread, order, and system/promo alerts', () => {
  assert.equal(filterNotificationsByTab(SAMPLE_NOTIFICATIONS, 'all').length, 3);
  assert.deepEqual(
    filterNotificationsByTab(SAMPLE_NOTIFICATIONS, 'unread').map((n) => n.id),
    [1, 3]
  );
  assert.deepEqual(
    filterNotificationsByTab(SAMPLE_NOTIFICATIONS, 'order').map((n) => n.id),
    [1]
  );
  assert.deepEqual(
    filterNotificationsByTab(SAMPLE_NOTIFICATIONS, 'system').map((n) => n.id),
    [2, 3]
  );
});

test('getNotificationTypeLabel returns localized category names', () => {
  assert.equal(getNotificationTypeLabel('order', 'en'), 'Order');
  assert.equal(getNotificationTypeLabel('order', 'bn'), 'অর্ডার');
  assert.equal(getNotificationTypeLabel('promo', 'bn'), 'অফার');
  assert.equal(getNotificationTypeLabel('system', 'en'), 'System');
});

test('parseBrowserPushPreference defaults to false unless explicitly enabled', () => {
  assert.equal(parseBrowserPushPreference('true'), true);
  assert.equal(parseBrowserPushPreference('false'), false);
  assert.equal(parseBrowserPushPreference(null), false);
});

test('buildRestaurantStatusNotification only emits on status transition', () => {
  assert.equal(
    buildRestaurantStatusNotification({
      restaurantName: 'Dhaka Dine',
      nextStatus: 'approved',
      previousStatus: 'approved',
    }),
    null
  );
  const approved = buildRestaurantStatusNotification({
    restaurantName: 'Dhaka Dine',
    nextStatus: 'approved',
    previousStatus: 'pending',
  });
  assert.ok(approved?.title.includes('Approved'));
  const suspended = buildRestaurantStatusNotification({
    restaurantName: 'Dhaka Dine',
    nextStatus: 'suspended',
    previousStatus: 'approved',
  });
  assert.ok(suspended?.title.includes('Suspended'));
});

test('buildPayoutNotificationForOwner and buildReviewNotificationForOwner format clear alerts', () => {
  const paid = buildPayoutNotificationForOwner({
    restaurantName: 'Sultan Kitchen',
    amount: 3400,
    status: 'paid',
    referenceId: 'PAY-123',
  });
  assert.ok(paid.title.includes('৳3,400'));
  assert.ok(paid.message.includes('PAY-123'));

  const review = buildReviewNotificationForOwner({
    restaurantName: 'Sultan Kitchen',
    customerName: 'Nadia',
    rating: 5,
    comment: 'Super hot kacchi and fast rider!',
  });
  assert.ok(review.title.includes('5★'));
  assert.ok(review.message.includes('Nadia'));
});
