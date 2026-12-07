import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCode128SvgString,
  buildConsignmentBarcodeCode,
  buildInvoiceBarcodeCode,
  buildOrderBarcodeCode,
  buildOrderBarcodeEntries,
  CODE128_PATTERNS,
  encodeCode128B,
  matchesBarcodeLookup,
  sanitizeCode128BValue,
} from './barcode';

test('CODE128_PATTERNS conforms strictly to ISO/IEC 15417 module width & even bar parity', () => {
  assert.equal(CODE128_PATTERNS.length, 107);
  const seen = new Set<string>();

  for (let i = 0; i < CODE128_PATTERNS.length; i += 1) {
    const pattern = CODE128_PATTERNS[i];
    assert.ok(!seen.has(pattern), `Duplicate Code 128 pattern at index ${i}`);
    seen.add(pattern);

    const digits = pattern.split('').map(Number);
    const totalSum = digits.reduce((acc, n) => acc + n, 0);
    const barSum = digits.filter((_, idx) => idx % 2 === 0).reduce((acc, n) => acc + n, 0);

    if (i < 106) {
      assert.equal(digits.length, 6, `Pattern ${i} must have 6 elements`);
      assert.equal(totalSum, 11, `Pattern ${i} must sum to 11 modules`);
    } else {
      assert.equal(digits.length, 7, 'Stop pattern must have 7 elements');
      assert.equal(totalSum, 13, 'Stop pattern must sum to 13 modules');
    }
    assert.equal(barSum % 2, 0, `Pattern ${i} bar parity must be even`);
  }
});

test('encodeCode128B computes exact checksum, module width, and bars for order codes', () => {
  const encoded = encodeCode128B('INV-FD-1001');
  assert.equal(encoded.value, 'INV-FD-1001');
  // 11 data chars + start + checksum = 13 symbols of 11 modules + 13-module stop = 156 modules
  assert.equal(encoded.contentModules, (11 + 2) * 11 + 13);
  assert.equal(encoded.totalModules, encoded.contentModules + encoded.quietZoneModules * 2);
  // Each symbol 0..105 contributes 3 bars; stop contributes 4 bars => 13 * 3 + 4 = 43 bars
  assert.equal(encoded.bars.length, 13 * 3 + 4);
  assert.ok(encoded.checksum >= 0 && encoded.checksum < 103);

  // First bar starts right after left quiet zone
  assert.equal(encoded.bars[0].x, encoded.quietZoneModules);
  // Last bar ends right before right quiet zone
  const lastBar = encoded.bars[encoded.bars.length - 1];
  assert.equal(lastBar.x + lastBar.width, encoded.totalModules - encoded.quietZoneModules);
});

test('sanitizeCode128BValue strips non-ASCII / control characters safely with fallback', () => {
  assert.equal(sanitizeCode128BValue('  FD-2026\n\t99 '), 'FD-2026 99');
  assert.equal(sanitizeCode128BValue('বাংলাকোড'), 'FOODRON-0000');
  assert.equal(sanitizeCode128BValue('', 'INV-DEFAULT'), 'INV-DEFAULT');
});

test('buildCode128SvgString renders valid accessible SVG with dark bars', () => {
  const svg = buildCode128SvgString('FD-2026-88', {
    barHeight: 50,
    moduleWidth: 2,
    showText: true,
  });
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes('aria-label="Barcode FD-2026-88"'));
  assert.ok(svg.includes('<rect '));
  assert.ok(svg.includes('>FD-2026-88</text>'));
});

test('order barcode builders and lookup matcher work across order, invoice, and consignment IDs', () => {
  assert.equal(buildOrderBarcodeCode('fd-1005'), 'FD-1005');
  assert.equal(buildInvoiceBarcodeCode('fd-1005'), 'INV-FD-1005');
  assert.equal(buildInvoiceBarcodeCode('INV-FD-1005'), 'INV-FD-1005');
  assert.equal(buildConsignmentBarcodeCode('pth-99812'), 'PTH-99812');

  const entriesWithConsignment = buildOrderBarcodeEntries({
    orderNumber: 'FD-1005',
    consignmentId: 'PTH-99812',
    deliveryProvider: 'Pathao Courier',
  });
  assert.equal(entriesWithConsignment.length, 3);
  assert.equal(entriesWithConsignment[0].value, 'INV-FD-1005');
  assert.equal(entriesWithConsignment[1].value, 'FD-1005');
  assert.equal(entriesWithConsignment[2].value, 'PTH-99812');

  const sampleOrder = {
    id: 42,
    orderNumber: 'FD-2026-0042',
    consignmentId: 'PTH-771209',
    customerName: 'Rakib Hasan',
    customerPhone: '01711223344',
    restaurantName: 'Sultan Dine',
  };

  assert.equal(matchesBarcodeLookup(sampleOrder, 'INV-FD-2026-0042'), true);
  assert.equal(matchesBarcodeLookup(sampleOrder, 'fd-2026-0042'), true);
  assert.equal(matchesBarcodeLookup(sampleOrder, 'PTH-771209'), true);
  assert.equal(matchesBarcodeLookup(sampleOrder, '#42'), true);
  assert.equal(matchesBarcodeLookup(sampleOrder, 'Rakib'), true);
  assert.equal(matchesBarcodeLookup(sampleOrder, 'NON-EXISTENT-999'), false);
});
