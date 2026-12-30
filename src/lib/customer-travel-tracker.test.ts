import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOMER_TRAVEL_MAX_POINTS,
  appendCustomerTravelPoint,
  calculateTravelBearingDeg,
  computeCustomerTravelSummary,
  formatTravelDistance,
  formatTravelDuration,
  formatTravelSpeed,
  getCompassLabel,
  haversineDistanceMeters,
  toBengaliDigits,
} from './customer-travel-tracker';

test('appendCustomerTravelPoint accepts valid movement and computes heading', () => {
  const t0 = 1_700_000_000_000;
  let trail = appendCustomerTravelPoint([], {
    lat: 23.7925,
    lng: 90.4078,
    accuracyMeters: 10,
    timestampMs: t0,
  });
  assert.equal(trail.length, 1);

  // Move ~111m north over 20s (~20 km/h)
  trail = appendCustomerTravelPoint(trail, {
    lat: 23.7935,
    lng: 90.4078,
    accuracyMeters: 12,
    timestampMs: t0 + 20_000,
  });
  assert.equal(trail.length, 2);
  const heading = trail[1].headingDeg;
  assert.ok(typeof heading === 'number' && (heading <= 5 || heading >= 355));
});

test('appendCustomerTravelPoint filters micro-jitter, poor accuracy, and teleport spikes', () => {
  const t0 = 1_700_000_000_000;
  let trail = appendCustomerTravelPoint([], {
    lat: 23.7925,
    lng: 90.4078,
    accuracyMeters: 10,
    timestampMs: t0,
  });

  // Inaccurate reading (> 150m)
  trail = appendCustomerTravelPoint(trail, {
    lat: 23.793,
    lng: 90.408,
    accuracyMeters: 240,
    timestampMs: t0 + 5_000,
  });
  assert.equal(trail.length, 1);

  // Micro jitter (< 5m)
  trail = appendCustomerTravelPoint(trail, {
    lat: 23.79251,
    lng: 90.40781,
    accuracyMeters: 8,
    speedMps: 0.4,
    timestampMs: t0 + 10_000,
  });
  assert.equal(trail.length, 1);
  assert.equal(trail[0].speedMps, 0.4);

  // Teleport glitch (~11 km in 1 second)
  trail = appendCustomerTravelPoint(trail, {
    lat: 23.8925,
    lng: 90.4078,
    accuracyMeters: 10,
    timestampMs: t0 + 11_000,
  });
  assert.equal(trail.length, 1);
});

test('appendCustomerTravelPoint caps trail length while keeping origin point', () => {
  const t0 = 1_700_000_000_000;
  let trail = appendCustomerTravelPoint([], {
    lat: 23.79,
    lng: 90.40,
    timestampMs: t0,
  });
  for (let i = 1; i <= CUSTOMER_TRAVEL_MAX_POINTS + 25; i++) {
    trail = appendCustomerTravelPoint(trail, {
      lat: 23.79 + i * 0.00015,
      lng: 90.40,
      timestampMs: t0 + i * 10_000,
    });
  }
  assert.equal(trail.length, CUSTOMER_TRAVEL_MAX_POINTS);
  assert.equal(trail[0].lat, 23.79);
});

test('computeCustomerTravelSummary calculates distance, speed, duration, and meeting proximity', () => {
  const t0 = 1_700_000_000_000;
  let trail = appendCustomerTravelPoint([], {
    lat: 23.7925,
    lng: 90.4078,
    timestampMs: t0,
  });
  trail = appendCustomerTravelPoint(trail, {
    lat: 23.7934,
    lng: 90.4078,
    speedMps: 1.5, // 5.4 km/h walk
    timestampMs: t0 + 60_000,
  });
  const farSummary = computeCustomerTravelSummary(trail, {
    riderCoords: { lat: 23.8024, lng: 90.4078 }, // ~1 km away
    riderSpeedKmh: 20,
    nowMs: t0 + 62_000,
  });

  assert.ok(farSummary.totalDistanceMeters >= 95 && farSummary.totalDistanceMeters <= 105);
  assert.equal(farSummary.currentSpeedKmh, 5.4);
  assert.equal(farSummary.movementState, 'moving');
  assert.equal(farSummary.elapsedSeconds, 62);
  assert.equal(farSummary.isMeetingNearby, false);
  assert.ok(farSummary.distanceToRiderMeters !== null && farSummary.distanceToRiderMeters > 900);
  assert.ok(farSummary.etaToRiderMinutes !== null && farSummary.etaToRiderMinutes >= 1);

  const nearSummary = computeCustomerTravelSummary(trail, {
    riderCoords: { lat: 23.7937, lng: 90.4078 }, // ~33m away
    nowMs: t0 + 65_000,
  });
  assert.equal(nearSummary.isMeetingNearby, true);
  assert.equal(nearSummary.movementState, 'meeting_nearby');
  assert.equal(nearSummary.etaToRiderMinutes, 1);
});

test('formatting helpers return English and Bengali numeral labels', () => {
  assert.equal(toBengaliDigits('12:05'), '১২:০৫');
  assert.equal(formatTravelDistance(450, 'en'), '450 m');
  assert.equal(formatTravelDistance(450, 'bn'), '৪৫০ মিটার');
  assert.equal(formatTravelDistance(1250, 'en'), '1.25 km');
  assert.equal(formatTravelDistance(1250, 'bn'), '১.২৫ কিমি');
  assert.equal(formatTravelSpeed(5.4, 'en'), '5.4 km/h');
  assert.equal(formatTravelSpeed(18.2, 'bn'), '১৮ কিমি/ঘণ্টা');
  assert.equal(formatTravelDuration(125, 'en'), '02:05');
  assert.equal(formatTravelDuration(125, 'bn'), '০২:০৫');
  assert.equal(getCompassLabel(90, 'en').short, 'E');
  assert.equal(getCompassLabel(90, 'bn').short, 'পূর্ব');
  assert.ok(haversineDistanceMeters({ lat: 23.79, lng: 90.4 }, { lat: 23.79, lng: 90.4 }) === 0);
  assert.ok(Math.abs(calculateTravelBearingDeg({ lat: 23.79, lng: 90.4 }, { lat: 23.79, lng: 90.41 }) - 90) < 1);
});
