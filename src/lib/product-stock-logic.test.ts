import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatProductPackLabel,
  getProductStockDisplayMeta,
  inferProductPackMeta,
  isProductLowStock,
  normalizeProductStockUnit,
  PRODUCT_STOCK_UNITS,
  resolveRestockPayloadForUnit,
  stepProductStockQuantity,
} from './product-stock-logic.ts';

test('normalizeProductStockUnit handles kg, g, liter, ml, pic/pcs, pack, dozen, box aliases', () => {
  assert.equal(normalizeProductStockUnit('kg'), 'kg');
  assert.equal(normalizeProductStockUnit('কেজি'), 'kg');
  assert.equal(normalizeProductStockUnit('gm'), 'g');
  assert.equal(normalizeProductStockUnit('L'), 'liter');
  assert.equal(normalizeProductStockUnit('litre'), 'liter');
  assert.equal(normalizeProductStockUnit('ML'), 'ml');
  assert.equal(normalizeProductStockUnit('pic'), 'pcs');
  assert.equal(normalizeProductStockUnit('Pieces'), 'pcs');
  assert.equal(normalizeProductStockUnit('packet'), 'pack');
  assert.equal(normalizeProductStockUnit('doz'), 'dozen');
  assert.equal(normalizeProductStockUnit('carton'), 'box');
  assert.equal(PRODUCT_STOCK_UNITS.length, 8);
});

test('inferProductPackMeta parses pack size and unit from product names when unit is omitted', () => {
  assert.deepEqual(inferProductPackMeta('Chashi Aromatic Chinigura Rice (5kg)'), {
    stockUnit: 'kg',
    unitMeasure: 5,
  });
  assert.deepEqual(inferProductPackMeta('Aarong Pasteurized Liquid Milk (1L)'), {
    stockUnit: 'liter',
    unitMeasure: 1,
  });
  assert.deepEqual(inferProductPackMeta('Pure Olive Oil 500ml'), {
    stockUnit: 'ml',
    unitMeasure: 500,
  });
  assert.deepEqual(inferProductPackMeta('Premium Sagor Banana (12 Pieces)'), {
    stockUnit: 'pcs',
    unitMeasure: 12,
  });
  assert.deepEqual(inferProductPackMeta('Custom Jar', 'liter', 2), {
    stockUnit: 'liter',
    unitMeasure: 2,
  });
});

test('formatProductPackLabel and getProductStockDisplayMeta format EN and BN cleanly', () => {
  assert.equal(formatProductPackLabel(5, 'kg', 'en'), '5 kg');
  assert.equal(formatProductPackLabel(5, 'kg', 'bn'), '৫ কেজি');
  assert.equal(formatProductPackLabel(1, 'liter', 'en'), '1 L');
  assert.equal(formatProductPackLabel(12, 'pcs', 'bn'), '১২ পিস');

  const lowMeta = getProductStockDisplayMeta({
    inStock: true,
    stockQuantity: 2.5,
    stockUnit: 'kg',
    unitMeasure: 1,
    lang: 'en',
  });
  assert.equal(lowMeta.tone, 'low_stock');
  assert.equal(lowMeta.isOrderable, true);
  assert.equal(lowMeta.label, 'Low: 2.5 kg left');

  const zeroMeta = getProductStockDisplayMeta({
    inStock: true,
    stockQuantity: 0,
    stockUnit: 'liter',
    lang: 'bn',
  });
  assert.equal(zeroMeta.tone, 'out_of_stock');
  assert.equal(zeroMeta.isOrderable, false);
  assert.equal(zeroMeta.label, 'স্টক শেষ');
});

test('stepProductStockQuantity steps cleanly by unit increment and toggles inStock at zero', () => {
  const up = stepProductStockQuantity({ currentQty: 2, direction: 1, stockUnit: 'kg' });
  assert.deepEqual(up, { stockQuantity: 2.5, inStock: true });

  const downToZero = stepProductStockQuantity({ currentQty: 0.5, direction: -1, stockUnit: 'kg' });
  assert.deepEqual(downToZero, { stockQuantity: 0, inStock: false });

  const mlUp = stepProductStockQuantity({ currentQty: 400, direction: 1, stockUnit: 'ml' });
  assert.deepEqual(mlUp, { stockQuantity: 500, inStock: true });

  const pcsDown = stepProductStockQuantity({ currentQty: 1, direction: -1, stockUnit: 'pcs' });
  assert.deepEqual(pcsDown, { stockQuantity: 0, inStock: false });

  assert.equal(isProductLowStock(true, 4, 'kg'), true);
  assert.equal(isProductLowStock(true, 10, 'kg'), false);

  assert.deepEqual(resolveRestockPayloadForUnit('kg', 0), { inStock: true, stockQuantity: 10 });
  assert.deepEqual(resolveRestockPayloadForUnit('ml', 0), { inStock: true, stockQuantity: 500 });
});
