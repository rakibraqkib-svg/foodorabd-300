import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessTrackByEmailLookup,
  canUserTrackFullOrder,
  constantTimeEqualStrings,
  consumeRateLimitSlot,
  isPositiveIntId,
  isValidCoordinatePair,
  isValidMediaOrProofUrl,
  parsePositiveIntId,
  sanitizeOrderDetailForPublicTracking,
  validateBangladeshDrivingLicense,
  validateBangladeshNid,
  validateBangladeshPhone,
  validateBangladeshTradeLicense,
  validateCheckoutPaymentCompatibility,
  validateContactPhone,
  validateRiderNidOrLicense,
} from './order-security';

test('positive int id parsing rejects zero, negative, float, and non-numeric values', () => {
  assert.equal(isPositiveIntId(1), true);
  assert.equal(isPositiveIntId(0), false);
  assert.equal(isPositiveIntId(-5), false);
  assert.equal(isPositiveIntId(1.5), false);
  assert.equal(parsePositiveIntId('42'), 42);
  assert.equal(parsePositiveIntId('0'), null);
  assert.equal(parsePositiveIntId('-1'), null);
  assert.equal(parsePositiveIntId('12abc'), null);
});

test('validateContactPhone & validateBangladeshPhone accept real numbers and reject invalid prefixes/garbage', () => {
  assert.equal(validateContactPhone('+8801711223344').valid, true);
  assert.equal(validateContactPhone('01700000000').valid, true);
  assert.equal(validateContactPhone('+8801700000000').valid, true);
  assert.equal(validateContactPhone('০১৭১১২২৩৩৪৪').valid, true);
  assert.equal(validateContactPhone('+1 415 555 2671').valid, true);
  assert.equal(validateContactPhone('aaaaaa').valid, false);
  assert.equal(validateContactPhone('12345').valid, false);
  assert.equal(validateContactPhone('12345678').valid, false);
  assert.equal(validateContactPhone('01234567890').valid, false);
  assert.equal(validateContactPhone('01112345678').valid, false);
  assert.equal(validateContactPhone('0171234').valid, false);
  assert.equal(validateContactPhone('017123456789').valid, false);
  assert.equal(validateContactPhone('00000000000').valid, false);
  assert.equal(validateContactPhone('<script>1234567</script>').valid, false);

  assert.equal(validateBangladeshPhone('01911223344').valid, true);
  const bdCheck = validateBangladeshPhone('+880 1811-223344');
  assert.equal(bdCheck.valid, true);
  if (bdCheck.valid) {
    assert.equal(bdCheck.e164, '+8801811223344');
  }
  assert.equal(validateBangladeshPhone('+1 415 555 2671').valid, false);
  assert.equal(validateBangladeshPhone('01299887766').valid, false);
});

test('validateBangladeshNid, validateBangladeshDrivingLicense, validateRiderNidOrLicense, and validateBangladeshTradeLicense reject garbage', () => {
  // NID
  assert.equal(validateBangladeshNid('1995269123456', { required: true }).valid, true);
  assert.equal(validateBangladeshNid('8877665544', { required: true }).valid, true);
  assert.equal(validateBangladeshNid('19952691234567890', { required: true }).valid, true);
  assert.equal(validateBangladeshNid('১৯৯৫২৬৯১২৩৪৫৬', { required: true }).valid, true);
  assert.equal(validateBangladeshNid('', { required: true }).valid, false);
  assert.equal(validateBangladeshNid('12345', { required: true }).valid, false);
  assert.equal(validateBangladeshNid('123456789012', { required: true }).valid, false);
  assert.equal(validateBangladeshNid('1234567890', { required: true }).valid, false);
  assert.equal(validateBangladeshNid('0000000000', { required: true }).valid, false);
  assert.equal(validateBangladeshNid('abc1234567', { required: true }).valid, false);
  assert.equal(validateBangladeshNid('29992691234567890', { required: true }).valid, false);

  // Driving License
  assert.equal(validateBangladeshDrivingLicense('DK0123456CL0001').valid, true);
  assert.equal(validateBangladeshDrivingLicense('DHK-1994261882').valid, true);
  assert.equal(validateBangladeshDrivingLicense('TEST1234567').valid, false);
  assert.equal(validateBangladeshDrivingLicense('DK00000000').valid, false);
  assert.equal(validateBangladeshDrivingLicense('12345').valid, false);
  assert.equal(validateBangladeshDrivingLicense('ABCD').valid, false);

  // Rider NID or License by Vehicle Type
  assert.equal(validateRiderNidOrLicense('', 'Bicycle').valid, true);
  assert.equal(validateRiderNidOrLicense('asdf', 'Bicycle').valid, false);
  assert.equal(validateRiderNidOrLicense('1995269123456', 'Bicycle').valid, true);
  assert.equal(validateRiderNidOrLicense('', 'Motorbike').valid, false);
  assert.equal(validateRiderNidOrLicense('asdf1234', 'Motorbike').valid, false);
  assert.equal(validateRiderNidOrLicense('DK0123456CL0001', 'Motorbike').valid, true);
  assert.equal(validateRiderNidOrLicense('1995269123456', 'Motorbike').valid, true);

  // Trade License
  assert.equal(validateBangladeshTradeLicense('TRAD/DSCC/2026-8841').valid, true);
  assert.equal(validateBangladeshTradeLicense('TRAD/DNCC/004812').valid, true);
  assert.equal(validateBangladeshTradeLicense('abc').valid, false);
  assert.equal(validateBangladeshTradeLicense('TEST-12345').valid, false);
  assert.equal(validateBangladeshTradeLicense('TL-0000').valid, false);
  assert.equal(validateBangladeshTradeLicense('NODIGITS').valid, false);
});

test('isValidCoordinatePair enforces finite lat/lng bounds and blocks (0,0)', () => {
  assert.equal(isValidCoordinatePair(23.7949, 90.4144), true);
  assert.equal(isValidCoordinatePair(0, 0), false);
  assert.equal(isValidCoordinatePair(95, 90.4), false);
  assert.equal(isValidCoordinatePair(23.8, 190), false);
  assert.equal(isValidCoordinatePair(Number.NaN, 90.4), false);
  assert.equal(isValidCoordinatePair(Number.POSITIVE_INFINITY, 90.4), false);
});

test('isValidMediaOrProofUrl allows safe image/upload URLs and blocks XSS/traversal', () => {
  assert.equal(isValidMediaOrProofUrl('/uploads/proof-123.jpg'), true);
  assert.equal(isValidMediaOrProofUrl('https://cdn.example.com/photo.png'), true);
  assert.equal(isValidMediaOrProofUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isValidMediaOrProofUrl('javascript:alert(1)'), false);
  assert.equal(isValidMediaOrProofUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isValidMediaOrProofUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isValidMediaOrProofUrl('/uploads/../../etc/passwd'), false);
});

test('validateCheckoutPaymentCompatibility blocks mismatched method & split modes', () => {
  assert.deepEqual(validateCheckoutPaymentCompatibility('cod', 'legacy_cod'), {
    valid: true,
    normalizedMethod: 'cod',
    effectiveSplitMode: 'legacy_cod',
  });
  assert.equal(validateCheckoutPaymentCompatibility('cod', 'full_online').valid, false);
  assert.equal(validateCheckoutPaymentCompatibility('cod', 'online_food_cash_delivery').valid, false);
  assert.equal(validateCheckoutPaymentCompatibility('bkash', 'legacy_cod').valid, false);
  assert.deepEqual(validateCheckoutPaymentCompatibility('BKASH', 'online_food_cash_delivery'), {
    valid: true,
    normalizedMethod: 'bkash',
    effectiveSplitMode: 'online_food_cash_delivery',
  });
});

test('canUserTrackFullOrder grants full access to customer, assigned rider, vendor owner, admin, or matching token', () => {
  const base = {
    orderCustomerUid: 'cust-1',
    orderRiderUid: 'rider-1',
    orderTrackingToken: 'tok-abc-123',
    restaurantOwnerUid: 'vendor-1',
  };
  assert.equal(canUserTrackFullOrder({ ...base, userUid: 'cust-1', userRole: 'customer' }), true);
  assert.equal(canUserTrackFullOrder({ ...base, userUid: 'rider-1', userRole: 'rider' }), true);
  assert.equal(canUserTrackFullOrder({ ...base, userUid: 'vendor-1', userRole: 'restaurant_owner' }), true);
  assert.equal(canUserTrackFullOrder({ ...base, userUid: 'adm-1', userRole: 'admin' }), true);
  assert.equal(canUserTrackFullOrder({ ...base, providedToken: 'tok-abc-123' }), true);
  assert.equal(canUserTrackFullOrder({ ...base, userUid: 'stranger', userRole: 'customer' }), false);
  assert.equal(canUserTrackFullOrder({ ...base, providedToken: 'wrong-token' }), false);
});

test('sanitizeOrderDetailForPublicTracking strips PII, tokens, exact address, and financial details', () => {
  const redacted = sanitizeOrderDetailForPublicTracking({
    order: {
      id: 99,
      orderNumber: 'FD-BD-12345',
      customerUid: 'cust-1',
      customerName: 'Secret Name',
      customerPhone: '+8801711111111',
      customerEmail: 'secret@example.com',
      deliveryArea: 'Gulshan 2',
      deliveryAddress: 'House 44, Road 12, Flat 5B',
      deliveryInstructions: 'Gate code 9999',
      trackingToken: 'secret-token',
      paymentTxId: 'TX-999',
      riderUid: 'rider-1',
      status: 'on_the_way',
    },
    restaurant: {
      id: 1,
      name: 'Kacchi Bhai',
      ownerUid: 'vendor-1',
      phone: '+8801800000000',
      email: 'owner@kacchi.bd',
      tradeLicense: 'TL-999',
      nidNumber: '1234567890',
      payoutAccount: '01800000000',
    },
    riderLocation: {
      uid: 'rider-1',
      fullName: 'Kamal Rider',
      phone: '+8801900000000',
      lat: 23.79,
      lng: 90.41,
    },
    nearestRider: {
      uid: 'rider-2',
      fullName: 'Standby Rider',
      phone: '+8801600000000',
      lat: 23.78,
      lng: 90.4,
    },
    emailLogs: [{ id: 1, subject: 'Invoice' }],
    transactions: [{ id: 1, amount: 500 }],
  });

  assert.equal(redacted.publicRedacted, true);
  assert.equal(redacted.order.customerPhone, '');
  assert.equal(redacted.order.customerEmail, '');
  assert.equal(redacted.order.deliveryAddress, 'Gulshan 2');
  assert.equal(redacted.order.deliveryInstructions, '');
  assert.equal(redacted.order.trackingToken, '');
  assert.equal(redacted.order.paymentTxId, '');
  assert.equal(redacted.riderLocation?.phone, '');
  assert.equal(redacted.nearestRider?.phone, '');
  assert.equal(redacted.restaurant?.tradeLicense, '');
  assert.equal(redacted.restaurant?.payoutAccount, '');
  assert.deepEqual(redacted.emailLogs, []);
  assert.deepEqual(redacted.transactions, []);
  assert.equal(redacted.order.orderNumber, 'FD-BD-12345');
  assert.equal(redacted.riderLocation?.lat, 23.79);
});

test('canAccessTrackByEmailLookup enforces orderNumber for anonymous or mismatched callers', () => {
  assert.equal(
    canAccessTrackByEmailLookup({
      targetEmail: 'user@example.com',
      orderNumber: '',
    }).allowed,
    false
  );
  assert.equal(
    canAccessTrackByEmailLookup({
      targetEmail: 'user@example.com',
      orderNumber: 'FD-BD-12345',
    }).allowed,
    true
  );
  assert.equal(
    canAccessTrackByEmailLookup({
      requesterUid: 'u1',
      requesterEmail: 'user@example.com',
      requesterRole: 'customer',
      targetEmail: 'USER@example.com',
      orderNumber: '',
    }).allowed,
    true
  );
  assert.equal(
    canAccessTrackByEmailLookup({
      requesterUid: 'adm1',
      requesterRole: 'admin',
      targetEmail: 'other@example.com',
      orderNumber: '',
    }).allowed,
    true
  );
});

test('constantTimeEqualStrings and consumeRateLimitSlot behave accurately', () => {
  assert.equal(constantTimeEqualStrings('abc123', 'abc123'), true);
  assert.equal(constantTimeEqualStrings('abc123', 'abc124'), false);
  assert.equal(constantTimeEqualStrings('abc', 'abcd'), false);

  const buckets = new Map<string, number[]>();
  const r1 = consumeRateLimitSlot(buckets, 'ip:1', 2, 60_000, 1000);
  const r2 = consumeRateLimitSlot(buckets, 'ip:1', 2, 60_000, 2000);
  const r3 = consumeRateLimitSlot(buckets, 'ip:1', 2, 60_000, 3000);
  const r4 = consumeRateLimitSlot(buckets, 'ip:1', 2, 60_000, 62_000);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSec >= 58);
  assert.equal(r4.allowed, true);
});
