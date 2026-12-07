import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminRiderDirectoryRows,
  buildRiderContactLinks,
  classifyGpsFreshness,
  computeAdminRiderFleetSummary,
  filterAdminRiderDirectoryRows,
  normalizeBdPhoneForLinks,
} from './admin-rider-utils';
import type { OrderRecord, RiderRecord } from '../types/marketplace';

function makeRider(overrides: Partial<RiderRecord> = {}): RiderRecord {
  return {
    id: 1,
    uid: 'rider-1',
    fullName: 'Kamrul Hasan',
    phone: '01711-223344',
    email: 'kamrul@foodron.bd',
    vehicleType: 'Motorbike',
    nidNumber: '1995123456789',
    zone: 'Gulshan / Banani',
    isAvailable: true,
    status: 'approved',
    currentLat: 23.7949,
    currentLng: 90.4144,
    locationUpdatedAt: new Date(1_700_000_000_000).toISOString(),
    totalDeliveries: 42,
    totalEarnings: 12500,
    ...overrides,
  };
}

function makeOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    id: 10,
    orderNumber: 'FD-BD-10010',
    customerUid: 'cust-1',
    customerName: 'Nadia Rahman',
    customerPhone: '01811000000',
    deliveryAddress: 'Road 71, Gulshan 2',
    deliveryArea: 'Gulshan 2',
    deliveryLat: 23.7955,
    deliveryLng: 90.415,
    deliveryInstructions: null,
    deliveryMode: 'platform',
    deliveryProvider: 'Foodron Rider',
    consignmentId: null,
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    paymentTxId: null,
    subtotal: 500,
    deliveryFee: 60,
    serviceFee: 10,
    discountAmount: 0,
    couponCode: null,
    taxAmount: 0,
    totalAmount: 570,
    commissionRate: '15.00',
    platformCommission: 75,
    restaurantEarnings: 425,
    status: 'on_the_way',
    cancelReason: null,
    estimatedMinutes: 25,
    riderUid: 'rider-1',
    riderName: 'Kamrul Hasan',
    restaurantId: 1,
    restaurantName: "Sultan's Dine",
    itemsSnapshotJson: [],
    createdAt: new Date(1_700_000_000_000).toISOString(),
    ...overrides,
  };
}

test('normalizeBdPhoneForLinks and buildRiderContactLinks generate call, SMS, WhatsApp, and email links', () => {
  const local = normalizeBdPhoneForLinks('01711-223344', 'Hi Rider');
  assert.equal(local.telHref, 'tel:+8801711223344');
  assert.equal(local.smsHref, 'sms:+8801711223344?body=Hi%20Rider');
  assert.equal(local.whatsappHref, 'https://wa.me/8801711223344?text=Hi%20Rider');

  const intl = normalizeBdPhoneForLinks('+880 1812 345678');
  assert.equal(intl.telHref, 'tel:+8801812345678');
  assert.equal(intl.whatsappHref, 'https://wa.me/8801812345678');

  const links = buildRiderContactLinks(makeRider());
  assert.ok(links.mailtoHref?.startsWith('mailto:kamrul@foodron.bd?subject='));
  assert.ok(links.summaryCopyText.includes('Kamrul Hasan'));
  assert.ok(links.summaryCopyText.includes('01711-223344'));
});

test('classifyGpsFreshness classifies live, recent, and stale timestamps accurately', () => {
  const now = 1_700_000_600_000;
  assert.equal(classifyGpsFreshness(new Date(now - 60_000).toISOString(), now), 'live');
  assert.equal(classifyGpsFreshness(new Date(now - 15 * 60_000).toISOString(), now), 'recent');
  assert.equal(classifyGpsFreshness(new Date(now - 3 * 3600_000).toISOString(), now), 'stale');
  assert.equal(classifyGpsFreshness(undefined, now), 'stale');
});

test('buildAdminRiderDirectoryRows, filterAdminRiderDirectoryRows, and computeAdminRiderFleetSummary work end-to-end', () => {
  const now = 1_700_000_100_000;
  const r1 = makeRider({ id: 1, uid: 'r-1', fullName: 'Kamrul Hasan', status: 'approved', isAvailable: true, restaurantId: 1 });
  const r2 = makeRider({ id: 2, uid: 'r-2', fullName: 'Tanvir Ahmed', phone: '01911000222', email: 'tanvir@foodron.bd', zone: 'Dhanmondi', vehicleType: 'Bicycle', status: 'pending', isAvailable: false, nidNumber: '8877665544' });
  const r3 = makeRider({ id: 3, uid: 'r-3', fullName: 'Sajib Mia', status: 'suspended', isAvailable: false, zone: 'Uttara' });

  const orders = [
    makeOrder({ id: 101, orderNumber: 'FD-BD-101', riderUid: 'r-1', status: 'on_the_way' }),
    makeOrder({ id: 99, orderNumber: 'FD-BD-099', riderUid: 'r-1', status: 'delivered' }),
  ];

  const rows = buildAdminRiderDirectoryRows(
    [r1, r2, r3],
    orders,
    [{ id: 1, name: "Sultan's Dine" }],
    now
  );

  assert.equal(rows[0].activeOrder?.orderNumber, 'FD-BD-101');
  assert.equal(rows[0].restaurantName, "Sultan's Dine");
  assert.equal(rows[0].recentOrders.length, 2);

  const summary = computeAdminRiderFleetSummary(rows);
  assert.deepEqual(summary, {
    total: 3,
    approved: 1,
    pending: 1,
    suspended: 1,
    online: 1,
    onDelivery: 1,
  });

  // Search by active order number or phone or NID
  assert.equal(filterAdminRiderDirectoryRows(rows, { search: 'FD-BD-101' }).length, 1);
  assert.equal(filterAdminRiderDirectoryRows(rows, { search: '8877665544' })[0].rider.fullName, 'Tanvir Ahmed');
  assert.equal(filterAdminRiderDirectoryRows(rows, { availability: 'on_delivery' }).length, 1);
  assert.equal(filterAdminRiderDirectoryRows(rows, { status: 'pending' }).length, 1);
});
