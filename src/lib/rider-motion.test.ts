import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRouteCumulativeDistances,
  computeAnimatedVehicleSnapshot,
  computeBearingDegrees,
  getCompassDirectionMeta,
  getVehicleVisualOrientation,
  haversineMeters,
  interpolateLatLng,
  projectPointOntoRoute,
  samplePointAlongRoute,
  shouldCruiseRiderAlongRoute,
  shouldHideOverlappingSecondaryPin,
  smoothBearingDegrees,
  resolveVendorLiveMapState,
} from './rider-motion';

test('haversineMeters and computeBearingDegrees measure Dhaka coordinates accurately', () => {
  const gulshan = { lat: 23.7925, lng: 90.4078 };
  const bananiEast = { lat: 23.7925, lng: 90.4178 };
  const dist = haversineMeters(gulshan, bananiEast);
  assert.ok(dist > 950 && dist < 1100, `expected ~1018m, got ${dist}`);

  const eastBearing = computeBearingDegrees(gulshan, bananiEast);
  assert.ok(eastBearing > 85 && eastBearing < 95, `expected ~90deg East, got ${eastBearing}`);

  const westBearing = computeBearingDegrees(bananiEast, gulshan);
  assert.ok(westBearing > 265 && westBearing < 275, `expected ~270deg West, got ${westBearing}`);
});

test('getVehicleVisualOrientation keeps vehicle upright when facing left or right', () => {
  const east = getVehicleVisualOrientation(90);
  assert.equal(east.facingRight, true);
  assert.equal(Math.abs(east.tiltDeg) <= 1, true);

  const west = getVehicleVisualOrientation(270);
  assert.equal(west.facingRight, false);
  assert.equal(Math.abs(west.tiltDeg) <= 1, true);

  const northEast = getVehicleVisualOrientation(45);
  assert.equal(northEast.facingRight, true);
  assert.ok(northEast.tiltDeg < 0, 'heading north-east tilts slightly upward');
});

test('interpolateLatLng eases smoothly between start and end coordinates', () => {
  const from = { lat: 23.79, lng: 90.40 };
  const to = { lat: 23.80, lng: 90.42 };
  const mid = interpolateLatLng(from, to, 0.5, true);
  assert.ok(Math.abs(mid.lat - 23.795) < 1e-6);
  assert.ok(Math.abs(mid.lng - 90.41) < 1e-6);
  const end = interpolateLatLng(from, to, 1.5, true);
  assert.equal(end.lat, to.lat);
  assert.equal(end.lng, to.lng);
});

test('samplePointAlongRoute and projectPointOntoRoute track bends along a multi-segment route', () => {
  const route = [
    { lat: 23.790, lng: 90.400 },
    { lat: 23.790, lng: 90.410 }, // East ~1018m
    { lat: 23.800, lng: 90.410 }, // North ~1112m
  ];
  const idx = buildRouteCumulativeDistances(route);
  assert.ok(idx.totalMeters > 2000);

  const start = samplePointAlongRoute(idx, 0);
  assert.ok(start);
  assert.ok(Math.abs(start.lat - 23.790) < 1e-5);
  assert.ok(start.bearingDeg > 85 && start.bearingDeg < 95);

  const endLeg = samplePointAlongRoute(idx, 0.85);
  assert.ok(endLeg);
  assert.ok(endLeg.bearingDeg < 10 || endLeg.bearingDeg > 350, `expected North leg, got ${endLeg.bearingDeg}`);

  const proj = projectPointOntoRoute({ lat: 23.790, lng: 90.405 }, idx);
  assert.ok(proj.distanceMeters < 10);
  assert.ok(proj.progress01 > 0.2 && proj.progress01 < 0.35);
});

test('computeAnimatedVehicleSnapshot glides smoothly on GPS updates and cruises along active routes', () => {
  const route = [
    { lat: 23.790, lng: 90.400 },
    { lat: 23.795, lng: 90.410 },
    { lat: 23.800, lng: 90.420 },
  ];
  const idx = buildRouteCumulativeDistances(route);

  // GPS tween smoothly interpolates toward new anchor
  const tweenSnap = computeAnimatedVehicleSnapshot({
    anchorPoint: { lat: 23.795, lng: 90.410 },
    targetPoint: route[2],
    routeIndex: idx,
    status: 'on_the_way',
    vehicleMode: 'motorbike',
    cruiseEnabled: true,
    cruiseElapsedMs: 0,
    gpsTweenFrom: route[0],
    gpsTweenElapsedMs: 675,
    gpsTweenDurationMs: 1350,
  });
  assert.equal(tweenSnap.isMoving, true);
  assert.ok(tweenSnap.lat > 23.790 && tweenSnap.lat < 23.795);
  assert.equal(tweenSnap.facingRight, true);

  // Route cruise advances smoothly forward between GPS updates
  const t0 = computeAnimatedVehicleSnapshot({
    anchorPoint: route[0],
    targetPoint: route[2],
    routeIndex: idx,
    status: 'on_the_way',
    vehicleMode: 'motorbike',
    cruiseEnabled: true,
    cruiseElapsedMs: 0,
  });
  const t5 = computeAnimatedVehicleSnapshot({
    anchorPoint: route[0],
    targetPoint: route[2],
    routeIndex: idx,
    status: 'on_the_way',
    vehicleMode: 'motorbike',
    cruiseEnabled: true,
    cruiseElapsedMs: 6000,
  });
  assert.equal(t5.isMoving, true);
  assert.ok(t5.progress01 > t0.progress01, 'vehicle should advance along route over time');
  assert.ok(t5.lat > t0.lat && t5.lng > t0.lng);

  // Delivered order stops moving cleanly
  const delivered = computeAnimatedVehicleSnapshot({
    anchorPoint: route[2],
    targetPoint: route[2],
    routeIndex: idx,
    status: 'delivered',
    vehicleMode: 'motorbike',
    cruiseEnabled: true,
    cruiseElapsedMs: 5000,
  });
  assert.equal(delivered.isMoving, false);
  assert.equal(delivered.speedKmh, 0);
  assert.equal(delivered.progress01, 1);

  assert.equal(shouldCruiseRiderAlongRoute('on_the_way'), true);
  assert.equal(shouldCruiseRiderAlongRoute('rider_assigned'), true);
  assert.equal(shouldCruiseRiderAlongRoute('picked_up'), true);
  assert.equal(shouldCruiseRiderAlongRoute('confirmed'), false);
});

test('getCompassDirectionMeta and smoothBearingDegrees resolve bilingual compass directions cleanly', () => {
  const n = getCompassDirectionMeta(355);
  assert.equal(n.code, 'N');
  assert.equal(n.arrow, '↑');
  assert.equal(n.labelEn, 'North');
  assert.equal(n.labelBn, 'উত্তর দিকে');

  const se = getCompassDirectionMeta(135);
  assert.equal(se.code, 'SE');
  assert.equal(se.arrow, '↘');

  const sw = getCompassDirectionMeta(225);
  assert.equal(sw.code, 'SW');
  assert.equal(sw.arrow, '↙');

  // Shortest arc across 0/360 boundary: 350 -> 10 (+20 deg), midpoint = 0 deg
  const wrapMid = smoothBearingDegrees(350, 10, 0.5);
  assert.ok(wrapMid < 1 || wrapMid > 359, `expected ~0deg across wrap, got ${wrapMid}`);
});

test('shouldHideOverlappingSecondaryPin hides occluded or post-pickup black vendor pins when live rider is active', () => {
  const restaurant = { lat: 23.7949, lng: 90.4144 };
  const nearbyStandbyRider = { lat: 23.7962, lng: 90.4158 }; // ~190m away
  const farRider = { lat: 23.7805, lng: 90.4071 }; // ~1.7km away

  // Overlapping standby rider hides black vendor pin behind green vehicle marker
  assert.equal(
    shouldHideOverlappingSecondaryPin({
      animateRiderVehicle: true,
      riderPoint: nearbyStandbyRider,
      secondaryPoint: restaurant,
      status: 'confirmed',
    }),
    true
  );

  // Far rider heading to restaurant keeps restaurant pin visible for pickup reference
  assert.equal(
    shouldHideOverlappingSecondaryPin({
      animateRiderVehicle: true,
      riderPoint: farRider,
      secondaryPoint: restaurant,
      status: 'rider_assigned',
    }),
    false
  );

  // Post-pickup stages hide restaurant pin so only live moving rider + customer destination remain
  assert.equal(
    shouldHideOverlappingSecondaryPin({
      animateRiderVehicle: true,
      riderPoint: farRider,
      secondaryPoint: restaurant,
      status: 'on_the_way',
    }),
    true
  );

  // Non-live-tracking maps (e.g. checkout or store detail) keep vendor pin visible
  assert.equal(
    shouldHideOverlappingSecondaryPin({
      animateRiderVehicle: false,
      riderPoint: nearbyStandbyRider,
      secondaryPoint: restaurant,
      status: 'confirmed',
    }),
    false
  );
});

test('resolveVendorLiveMapState prioritizes active moving deliveries and merges live rider coordinates', () => {
  const store = { id: 10, name: 'Kacchi Bhai', lat: 23.7949, lng: 90.4144 };
  const riders = [
    {
      id: 1,
      uid: 'r-own',
      fullName: 'Karim Own Rider',
      vehicleType: 'Motorbike',
      isOwnRider: true,
      isAvailable: true,
      currentLat: 23.79,
      currentLng: 90.41,
    },
    {
      id: 2,
      uid: 'r-plat',
      fullName: 'Rahim Platform',
      vehicleType: 'Bicycle',
      isOwnRider: false,
      isAvailable: true,
      currentLat: 23.78,
      currentLng: 90.40,
    },
  ];
  const orders = [
    {
      id: 100,
      orderNumber: 'FD-100',
      restaurantId: 10,
      restaurantName: 'Kacchi Bhai',
      customerName: 'Nadia',
      deliveryArea: 'Banani',
      deliveryLat: 23.7937,
      deliveryLng: 90.4066,
      status: 'confirmed',
      riderUid: null,
    },
    {
      id: 101,
      orderNumber: 'FD-101',
      restaurantId: 10,
      restaurantName: 'Kacchi Bhai',
      customerName: 'Sajib',
      deliveryArea: 'Dhanmondi',
      deliveryLat: 23.7465,
      deliveryLng: 90.376,
      status: 'on_the_way',
      riderUid: 'r-own',
      riderName: 'Karim Own Rider',
    },
  ];

  const liveCoordsByRiderUid = {
    'r-own': { lat: 23.7712, lng: 90.3915 },
  };

  const state = resolveVendorLiveMapState({
    orders,
    riders,
    liveCoordsByRiderUid,
    activeStore: store,
    stores: [store],
  });

  assert.equal(state.focusedOrder?.id, 101);
  assert.equal(state.animateRiderVehicle, true);
  assert.equal(state.cruiseAlongRoute, true);
  assert.equal(state.riderPoint?.lat, 23.7712);
  assert.equal(state.riderPoint?.lng, 90.3915);
  assert.deepEqual(state.riderTarget, { lat: 23.7465, lng: 90.376 });
  assert.equal(state.riderVehicleType, 'Motorbike');
  assert.equal(state.extraRiders.length, 1);
  assert.equal(state.extraRiders[0].id, 2);

  // Idle fallback when no order has an assigned rider still enables green animated pin for own rider
  const idleState = resolveVendorLiveMapState({
    orders: [orders[0]],
    riders,
    liveCoordsByRiderUid,
    activeStore: store,
    stores: [store],
  });
  assert.equal(idleState.focusedOrder, null);
  assert.equal(idleState.animateRiderVehicle, true);
  assert.equal(idleState.cruiseAlongRoute, false);
  assert.equal(idleState.pinType, 'vendor');
  assert.equal(idleState.riderPoint?.lat, 23.7712);
});

