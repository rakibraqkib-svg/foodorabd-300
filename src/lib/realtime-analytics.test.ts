import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_SESSION_TTL_MS,
  createRealtimeAnalyticsStore,
  getRealtimeAnalyticsSnapshot,
  recordAnalyticsEvent,
  sanitizeAnalyticsInput,
} from './realtime-analytics.ts';

const EMPTY_DB = {
  todayOrders: 4,
  todayRevenue: 2450,
  activeDeliveries: 2,
  totalRestaurants: 12,
  totalShops: 5,
  totalUsers: 40,
};

test('tracks active visitors, device split, views, and event counts', () => {
  const baseTime = 1_767_168_000_000;
  const store = createRealtimeAnalyticsStore(baseTime);

  recordAnalyticsEvent(
    store,
    {
      sessionId: 'sess_mobile_001',
      eventType: 'page_view',
      path: '/',
      label: 'Home',
      device: 'mobile',
      referrer: 'google.com',
    },
    baseTime
  );
  recordAnalyticsEvent(
    store,
    {
      sessionId: 'sess_mobile_001',
      eventType: 'restaurant_view',
      path: '/restaurant/kacchi-bhai',
      label: 'Kacchi Bhai',
      device: 'mobile',
      referrer: 'direct',
    },
    baseTime + 10_000
  );
  recordAnalyticsEvent(
    store,
    {
      sessionId: 'sess_desktop_002',
      eventType: 'add_to_cart',
      path: '/restaurant/kacchi-bhai',
      label: 'Basmati Kacchi',
      device: 'desktop',
      referrer: 'direct',
    },
    baseTime + 20_000
  );
  recordAnalyticsEvent(
    store,
    {
      sessionId: 'sess_desktop_002',
      eventType: 'heartbeat',
      path: '/restaurant/kacchi-bhai',
      label: 'Kacchi Bhai',
      device: 'desktop',
      referrer: 'direct',
    },
    baseTime + 30_000
  );

  const snap = getRealtimeAnalyticsSnapshot(store, EMPTY_DB, baseTime + 35_000);
  assert.equal(snap.activeVisitors, 2);
  assert.equal(snap.deviceBreakdown.mobile, 1);
  assert.equal(snap.deviceBreakdown.desktop, 1);
  assert.equal(snap.deviceBreakdown.mobilePercent, 50);
  assert.equal(snap.viewsLast15Min, 2);
  assert.equal(snap.eventsLast15Min, 3);
  assert.equal(snap.eventCounts.page_view, 1);
  assert.equal(snap.eventCounts.restaurant_view, 1);
  assert.equal(snap.eventCounts.add_to_cart, 1);
  assert.equal(snap.recentEvents.length, 3); // heartbeats excluded from feed
  assert.equal(snap.topPages[0].path, '/restaurant/kacchi-bhai');
  assert.equal(snap.topPages[0].activeNow, 2);
  assert.equal(snap.dbMetrics.todayRevenue, 2450);
});

test('expires inactive sessions after TTL and clamps invalid payloads', () => {
  const baseTime = 1_767_168_000_000;
  const store = createRealtimeAnalyticsStore(baseTime);

  assert.equal(sanitizeAnalyticsInput({ sessionId: 'x', eventType: 'page_view', path: '/' }), null);
  assert.equal(
    sanitizeAnalyticsInput({ sessionId: 'valid_sid_123', eventType: 'unknown', path: '/' }),
    null
  );
  const clean = sanitizeAnalyticsInput({
    sessionId: 'valid_sid_123',
    eventType: 'page_view',
    path: '/restaurant/test?token=secret#hash',
    device: 'mobile',
    referrer: 'https://www.facebook.com/page',
  });
  assert.ok(clean);
  assert.equal(clean.path, '/restaurant/test');
  assert.equal(clean.referrer, 'facebook.com');

  recordAnalyticsEvent(store, clean, baseTime);
  const expiredSnap = getRealtimeAnalyticsSnapshot(
    store,
    EMPTY_DB,
    baseTime + ACTIVE_SESSION_TTL_MS + 1000
  );
  assert.equal(expiredSnap.activeVisitors, 0);
  assert.equal(expiredSnap.deviceBreakdown.mobilePercent, 0);
});
