import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_RIDER_TIP_BDT,
  normalizeRiderTip,
  parseCustomRiderTipInput,
  RIDER_TIP_PRESETS,
} from './rider-tip';
import { calculateSplitOrderFinancials } from './marketplace-logic';

test('RIDER_TIP_PRESETS contains sensible BDT values starting with 0', () => {
  assert.deepEqual([...RIDER_TIP_PRESETS], [0, 20, 50, 100]);
});

test('normalizeRiderTip clamps negative, NaN, and oversized values safely', () => {
  assert.equal(normalizeRiderTip(undefined), 0);
  assert.equal(normalizeRiderTip(-25), 0);
  assert.equal(normalizeRiderTip(NaN), 0);
  assert.equal(normalizeRiderTip(49.6), 50);
  assert.equal(normalizeRiderTip(999999), MAX_RIDER_TIP_BDT);
});

test('parseCustomRiderTipInput strips non-digits cleanly', () => {
  assert.equal(parseCustomRiderTipInput(''), 0);
  assert.equal(parseCustomRiderTipInput('৳75'), 75);
  assert.equal(parseCustomRiderTipInput('abc'), 0);
  assert.equal(parseCustomRiderTipInput('99999'), MAX_RIDER_TIP_BDT);
});

test('calculateSplitOrderFinancials adds 100% of rider tip directly to rider earnings with 0 commission', () => {
  const commissionDefaults = {
    commissionType: 'percentage' as const,
    commissionRate: 15,
    fixedCommission: 0,
  };
  const base = calculateSplitOrderFinancials({
    ...commissionDefaults,
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 50,
    serviceFee: 10,
    paymentMethod: 'bkash',
    paymentSplitMode: 'online_food_cash_delivery',
  });
  const withTip = calculateSplitOrderFinancials({
    ...commissionDefaults,
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 50,
    serviceFee: 10,
    paymentMethod: 'bkash',
    paymentSplitMode: 'online_food_cash_delivery',
    tipAmount: 50,
  });

  assert.equal(withTip.tipAmount, 50);
  assert.equal(withTip.customerTotalCost, base.customerTotalCost + 50);
  assert.equal(withTip.riderEarningAmount, base.riderEarningAmount + 50);
  assert.equal(withTip.foodoraDeliveryCommission, base.foodoraDeliveryCommission);
  assert.equal(withTip.onlineFoodPayable, base.onlineFoodPayable);
  assert.equal(withTip.cashDueToRider, base.cashDueToRider + 50);

  const fullOnline = calculateSplitOrderFinancials({
    ...commissionDefaults,
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 50,
    serviceFee: 10,
    paymentMethod: 'bkash',
    paymentSplitMode: 'full_online',
    tipAmount: 100,
  });
  assert.equal(fullOnline.onlineFoodPayable, base.customerTotalCost + 100);
  assert.equal(fullOnline.cashDueToRider, 0);
  assert.equal(fullOnline.riderEarningAmount, base.riderEarningAmount + 100);

  const cod = calculateSplitOrderFinancials({
    ...commissionDefaults,
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 50,
    serviceFee: 10,
    paymentMethod: 'cod',
    tipAmount: 20,
  });
  assert.equal(cod.cashDueToRider, base.customerTotalCost + 20);
  assert.equal(cod.riderEarningAmount, base.riderEarningAmount + 20);

  const payAfter = calculateSplitOrderFinancials({
    ...commissionDefaults,
    subtotal: 500,
    discountAmount: 0,
    deliveryFee: 50,
    serviceFee: 10,
    paymentMethod: 'bkash',
    paymentSplitMode: 'pay_after_delivery_bkash',
    tipAmount: 35,
  });
  assert.equal(payAfter.customerTotalCost, base.customerTotalCost + 35);
  assert.equal(payAfter.onlineFoodPayable, 0);
  assert.equal(payAfter.cashDueToRider, 0);
  assert.equal(payAfter.riderEarningAmount, base.riderEarningAmount + 35);
});
