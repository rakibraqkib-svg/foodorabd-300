import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGuideProgress,
  evaluateDynamicFieldGuide,
  evaluateEmailGuide,
  evaluateNidGuide,
  evaluatePasswordGuide,
  evaluatePhoneGuide,
  formatStepLabel,
  inferFieldGuideKind,
} from './field-guide';

test('inferFieldGuideKind detects common field types in EN and BN', () => {
  assert.equal(inferFieldGuideKind({ type: 'email' }), 'email');
  assert.equal(inferFieldGuideKind({ placeholder: '017XXXXXXXX' }), 'phone');
  assert.equal(inferFieldGuideKind({ labelText: 'Valid Bangladesh NID Number' }), 'nid');
  assert.equal(inferFieldGuideKind({ labelText: 'পাসওয়ার্ড' }), 'password');
  assert.equal(inferFieldGuideKind({ placeholder: 'House 12, Road 5' }), 'address');
  assert.equal(inferFieldGuideKind({ placeholder: 'SAVE50' }), 'generic');
  assert.equal(inferFieldGuideKind({ labelText: 'Coupon Code' }), 'coupon');
  assert.equal(inferFieldGuideKind({ labelText: 'Discount %' }), 'percent');
});

test('evaluateEmailGuide detects missing @, domain typos, spaces, and valid emails', () => {
  assert.equal(evaluateEmailGuide('', 'en', true).tone, 'guide');
  assert.equal(evaluateEmailGuide('rakib', 'en').tone, 'error');
  assert.match(evaluateEmailGuide('rakib', 'en').fixHint || '', /rakib@gmail\.com/);
  assert.equal(evaluateEmailGuide('rakib@gmial.com', 'en').tone, 'warning');
  assert.match(evaluateEmailGuide('rakib@gmial.com', 'en').fixHint || '', /gmail\.com/);
  assert.equal(evaluateEmailGuide('rakib @gmail.com', 'en').tone, 'error');
  assert.equal(evaluateEmailGuide('rakib@gmail.com', 'en').tone, 'valid');
});

test('evaluatePhoneGuide gives remaining digit count and validates BD mobile numbers', () => {
  assert.equal(evaluatePhoneGuide('', 'en').tone, 'guide');
  const shortRes = evaluatePhoneGuide('0171234', 'en');
  assert.equal(shortRes.tone, 'error');
  assert.match(shortRes.fixHint || '', /4 more digits/);
  assert.equal(evaluatePhoneGuide('01712345678', 'en').tone, 'valid');
  assert.equal(evaluatePhoneGuide('+8801712345678', 'bn').tone, 'valid');
});

test('evaluateNidGuide checks 10/13/17 digit counts accurately', () => {
  assert.equal(evaluateNidGuide('', 'en').tone, 'guide');
  const partial = evaluateNidGuide('19952691', 'en');
  assert.equal(partial.tone, 'error');
  assert.match(partial.fixHint || '', /2 more for a 10-digit NID/);
  assert.equal(evaluateNidGuide('1995269123456', 'en').tone, 'valid');
  assert.equal(evaluateNidGuide('1234567890', 'en').tone, 'error'); // sequential dummy
});

test('evaluatePasswordGuide handles short, medium, and strong passwords', () => {
  assert.equal(evaluatePasswordGuide('123', 'en').tone, 'error');
  assert.equal(evaluatePasswordGuide('abcdef', 'en').tone, 'warning');
  assert.equal(evaluatePasswordGuide('Foodron2026', 'en').tone, 'valid');
});

test('evaluateDynamicFieldGuide handles custom errors, prices, urls, coupons', () => {
  const err = evaluateDynamicFieldGuide({
    kind: 'price',
    value: '100',
    lang: 'en',
    customError: 'Must be at least 150',
  });
  assert.equal(err.tone, 'error');
  assert.equal(err.message, 'Must be at least 150');

  assert.equal(
    evaluateDynamicFieldGuide({ kind: 'percent', value: '120', lang: 'en' }).tone,
    'error'
  );
  assert.equal(
    evaluateDynamicFieldGuide({ kind: 'percent', value: '25', lang: 'en' }).tone,
    'valid'
  );
  assert.equal(
    evaluateDynamicFieldGuide({ kind: 'url', value: 'foodronbd.com', lang: 'en' }).tone,
    'error'
  );
  assert.equal(
    evaluateDynamicFieldGuide({ kind: 'coupon', value: 'SAVE 50', lang: 'en' }).tone,
    'error'
  );
});

test('computeGuideProgress and formatStepLabel produce bilingual progress state', () => {
  const summary = computeGuideProgress([
    { id: 'a', stepNumber: 1, title: 'One', hint: 'Do 1', status: 'done' },
    { id: 'b', stepNumber: 2, title: 'Two', hint: 'Do 2', status: 'error', errorMessage: 'Fix B' },
    { id: 'c', stepNumber: 3, title: 'Three', hint: 'Do 3', status: 'pending' },
  ]);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.errorCount, 1);
  assert.equal(summary.percent, 33);
  assert.equal(summary.activeStep?.id, 'b');
  assert.equal(formatStepLabel(1, 'en'), 'STEP 1');
  assert.equal(formatStepLabel(12, 'bn'), 'ধাপ ১২');
});
