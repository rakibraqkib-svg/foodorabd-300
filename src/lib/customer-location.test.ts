import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canShareCustomerLiveLocation,
  CUSTOMER_LIVE_LOCATION_TTL_MS,
  isCustomerLiveLocationFresh,
  isCustomerLiveLocationTerminalStatus,
  resolveCustomerDropoffTarget,
  sanitizeCustomerLiveLocationInput,
} from './customer-location';

test('sanitizeCustomerLiveLocationInput accepts valid GPS coords and rounds to 6 decimals', () => {
  const valid = sanitizeCustomerLiveLocationInput({
    lat: 23.79251234,
    lng: 90.40789876,
    accuracy: 14.6,
  });
  assert.deepEqual(valid, {
    lat: 23.792512,
    lng: 90.407899,
    accuracyMeters: 15,
  });

  assert.equal(sanitizeCustomerLiveLocationInput({ lat: NaN, lng: 90.4 }), null);
  assert.equal(sanitizeCustomerLiveLocationInput({ lat: 95, lng: 90.4 }), null);
  assert.equal(sanitizeCustomerLiveLocationInput({ lat: 23.7, lng: 200 }), null);
  assert.equal(sanitizeCustomerLiveLocationInput({ lat: 0, lng: 0 }), null);
  assert.deepEqual(
    sanitizeCustomerLiveLocationInput({ lat: 23.79, lng: 90.41, accuracy: 99999 }),
    { lat: 23.79, lng: 90.41, accuracyMeters: null }
  );
});

test('isCustomerLiveLocationFresh enforces TTL expiry', () => {
  const now = 1_700_000_000_000;
  const fresh = {
    lat: 23.7925,
    lng: 90.4078,
    accuracyMeters: 12,
    updatedAt: new Date(now - 60_000).toISOString(),
  };
  const stale = {
    lat: 23.7925,
    lng: 90.4078,
    accuracyMeters: 12,
    updatedAt: new Date(now - CUSTOMER_LIVE_LOCATION_TTL_MS - 1_000).toISOString(),
  };
  assert.equal(isCustomerLiveLocationFresh(fresh, now), true);
  assert.equal(isCustomerLiveLocationFresh(stale, now), false);
  assert.equal(isCustomerLiveLocationFresh(null, now), false);
});

test('resolveCustomerDropoffTarget prefers fresh live location and falls back to saved order pin', () => {
  const now = 1_700_000_000_000;
  const order = { deliveryLat: 23.78, deliveryLng: 90.40 };
  const live = {
    lat: 23.795,
    lng: 90.415,
    accuracyMeters: 10,
    updatedAt: new Date(now - 10_000).toISOString(),
  };

  assert.deepEqual(resolveCustomerDropoffTarget(order, live, now), {
    lat: 23.795,
    lng: 90.415,
    isLive: true,
    accuracyMeters: 10,
    updatedAt: live.updatedAt,
  });

  const stale = { ...live, updatedAt: new Date(now - CUSTOMER_LIVE_LOCATION_TTL_MS - 5000).toISOString() };
  assert.deepEqual(resolveCustomerDropoffTarget(order, stale, now), {
    lat: 23.78,
    lng: 90.40,
    isLive: false,
    accuracyMeters: null,
    updatedAt: null,
  });
});

test('canShareCustomerLiveLocation only authorizes owner, matching email, valid tracking token, or admin', () => {
  const base = {
    orderCustomerUid: 'cust-1',
    orderCustomerEmail: 'customer@example.com',
    orderTrackingToken: 'tok-live-share-999',
  };

  assert.equal(canShareCustomerLiveLocation({ ...base, userUid: 'cust-1', userRole: 'customer' }), true);
  assert.equal(canShareCustomerLiveLocation({ ...base, userEmail: 'Customer@Example.com' }), true);
  assert.equal(canShareCustomerLiveLocation({ ...base, providedToken: 'tok-live-share-999' }), true);
  assert.equal(canShareCustomerLiveLocation({ ...base, userUid: 'adm-1', userRole: 'admin' }), true);
  assert.equal(canShareCustomerLiveLocation({ ...base, userUid: 'super-1', userRole: 'super_admin' }), true);

  assert.equal(canShareCustomerLiveLocation({ ...base, userUid: 'stranger', userRole: 'customer' }), false);
  assert.equal(canShareCustomerLiveLocation({ ...base, userUid: 'rider-1', userRole: 'rider' }), false);
  assert.equal(canShareCustomerLiveLocation({ ...base, userUid: 'vendor-1', userRole: 'restaurant_owner' }), false);
  assert.equal(canShareCustomerLiveLocation({ ...base, providedToken: 'wrong-token' }), false);
});

test('isCustomerLiveLocationTerminalStatus blocks delivered, cancelled, and rejected orders', () => {
  assert.equal(isCustomerLiveLocationTerminalStatus('delivered'), true);
  assert.equal(isCustomerLiveLocationTerminalStatus('cancelled'), true);
  assert.equal(isCustomerLiveLocationTerminalStatus('rejected'), true);
  assert.equal(isCustomerLiveLocationTerminalStatus('on_the_way'), false);
  assert.equal(isCustomerLiveLocationTerminalStatus('preparing'), false);
});
