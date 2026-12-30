import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANGLADESH_64_DISTRICTS,
  BANGLADESH_DIVISIONS,
  calculateAllBangladeshDeliveryRate,
  DHAKA_ONLY_DELIVERY_AREAS,
  matchBangladeshDeliveryArea,
  validateAllBangladeshDeliveryArea,
  validateDhakaOnlyDeliveryArea,
} from './all-bangladesh-delivery';

test('BANGLADESH_64_DISTRICTS covers all 8 divisions and exactly 64 unique districts', () => {
  assert.equal(BANGLADESH_DIVISIONS.length, 8);
  assert.equal(BANGLADESH_64_DISTRICTS.length, 64);

  const uniqueCodes = new Set(BANGLADESH_64_DISTRICTS.map((d) => d.code));
  assert.equal(uniqueCodes.size, 64);

  for (const div of BANGLADESH_DIVISIONS) {
    const count = BANGLADESH_64_DISTRICTS.filter((d) => d.division === div.name).length;
    assert.ok(count >= 4, `Division ${div.name} should have districts`);
  }
});

test('matchBangladeshDeliveryArea resolves Dhaka hubs, legacy English spellings, and Bangla names', () => {
  assert.equal(matchBangladeshDeliveryArea('Gulshan 2')?.code, 'gulshan');
  assert.equal(matchBangladeshDeliveryArea('Dhanmondi, Dhaka')?.code, 'dhanmondi');
  assert.equal(matchBangladeshDeliveryArea('Chittagong')?.code, 'chattogram');
  assert.equal(matchBangladeshDeliveryArea('Comilla')?.code, 'cumilla');
  assert.equal(matchBangladeshDeliveryArea('Jessore')?.code, 'jashore');
  assert.equal(matchBangladeshDeliveryArea('সিলেট')?.code, 'sylhet');
  assert.equal(matchBangladeshDeliveryArea('কক্সবাজার')?.code, 'coxs_bazar');
  assert.equal(matchBangladeshDeliveryArea('Atlantis'), null);
});

test('calculateAllBangladeshDeliveryRate computes Inside Dhaka, Sub-Dhaka, Outside Dhaka, and Remote rates', () => {
  const inside = calculateAllBangladeshDeliveryRate({
    area: 'Gulshan',
    fallbackFee: 60,
    etaMinutes: 30,
  });
  assert.equal(inside.tier, 'inside_dhaka');
  assert.equal(inside.fee, 60);
  assert.equal(inside.isNationwideCourier, false);

  const subDhaka = calculateAllBangladeshDeliveryRate({
    area: 'Gazipur',
    fallbackFee: 60,
  });
  assert.equal(subDhaka.tier, 'sub_dhaka');
  assert.equal(subDhaka.fee, 100);
  assert.equal(subDhaka.isNationwideCourier, true);

  const outside = calculateAllBangladeshDeliveryRate({
    area: 'Sylhet',
    fallbackFee: 60,
  });
  assert.equal(outside.tier, 'outside_dhaka');
  assert.equal(outside.fee, 130);
  assert.equal(outside.recommendedServiceCode, 'steadfast');

  const remote = calculateAllBangladeshDeliveryRate({
    area: 'Bandarban',
    fallbackFee: 60,
  });
  assert.equal(remote.tier, 'outside_dhaka');
  assert.equal(remote.fee, 150);
  assert.equal(remote.etaLabelEn, '3–4 days');
});

test('validateAllBangladeshDeliveryArea allows all 64 districts while respecting paused Dhaka core zones', () => {
  assert.equal(validateAllBangladeshDeliveryArea('Rangpur').valid, true);
  assert.equal(validateAllBangladeshDeliveryArea('Rajshahi').valid, true);
  assert.equal(validateAllBangladeshDeliveryArea('Dhanmondi').valid, true);
  assert.equal(validateAllBangladeshDeliveryArea('UnknownPlaceXYZ').valid, false);

  const paused = validateAllBangladeshDeliveryArea('Gulshan', [
    { code: 'gulshan', name: 'Gulshan', isActive: false },
  ]);
  assert.equal(paused.valid, false);
});

test('validateDhakaOnlyDeliveryArea accepts Dhaka city neighborhoods and rejects outside/sub-Dhaka areas', () => {
  assert.ok(DHAKA_ONLY_DELIVERY_AREAS.length >= 13);
  assert.ok(DHAKA_ONLY_DELIVERY_AREAS.every((a) => a.tier === 'inside_dhaka'));

  assert.equal(validateDhakaOnlyDeliveryArea('Gulshan').valid, true);
  assert.equal(validateDhakaOnlyDeliveryArea('Dhanmondi').valid, true);
  assert.equal(validateDhakaOnlyDeliveryArea('Uttara').valid, true);
  assert.equal(validateDhakaOnlyDeliveryArea('Mirpur').valid, true);
  assert.equal(validateDhakaOnlyDeliveryArea('ধানমন্ডি').valid, true);

  assert.equal(validateDhakaOnlyDeliveryArea('Gazipur').valid, false);
  assert.equal(validateDhakaOnlyDeliveryArea('Savar').valid, false);
  assert.equal(validateDhakaOnlyDeliveryArea('Sylhet').valid, false);
  assert.equal(validateDhakaOnlyDeliveryArea('Chattogram').valid, false);
  assert.equal(validateDhakaOnlyDeliveryArea('Bandarban').valid, false);
  assert.equal(validateDhakaOnlyDeliveryArea('UnknownPlaceXYZ').valid, false);

  const paused = validateDhakaOnlyDeliveryArea('Banani', [
    { code: 'banani', name: 'Banani', isActive: false },
  ]);
  assert.equal(paused.valid, false);
});

