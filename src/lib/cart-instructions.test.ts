import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CART_QUICK_NOTE_CHIPS,
  hasQuickNoteChip,
  toggleQuickNoteChip,
} from './cart-instructions';

test('CART_QUICK_NOTE_CHIPS exposes bilingual dietary and delivery presets', () => {
  assert.ok(CART_QUICK_NOTE_CHIPS.length >= 4);
  for (const chip of CART_QUICK_NOTE_CHIPS) {
    assert.ok(chip.labelEn.trim().length > 0);
    assert.ok(chip.labelBn.trim().length > 0);
  }
});

test('toggleQuickNoteChip adds, deduplicates case-insensitively, and removes chips cleanly', () => {
  let note = '';
  note = toggleQuickNoteChip(note, 'Less spicy');
  assert.equal(note, 'Less spicy');
  assert.equal(hasQuickNoteChip(note, 'less spicy'), true);

  note = toggleQuickNoteChip(note, 'Extra cutlery');
  assert.equal(note, 'Less spicy, Extra cutlery');
  assert.equal(hasQuickNoteChip(note, 'Extra cutlery'), true);

  // Removing the first chip keeps the remaining chip clean without dangling commas
  note = toggleQuickNoteChip(note, 'less spicy');
  assert.equal(note, 'Extra cutlery');
  assert.equal(hasQuickNoteChip(note, 'Less spicy'), false);

  // Preserves custom typed text alongside chips
  note = toggleQuickNoteChip('no peanuts, extra sauce', 'Tissue please');
  assert.equal(note, 'no peanuts, extra sauce, Tissue please');
});

test('toggleQuickNoteChip refuses to append when exceeding maxLength', () => {
  const longText = 'x'.repeat(245);
  const unchanged = toggleQuickNoteChip(longText, 'Extra cutlery', 250);
  assert.equal(unchanged, longText);
});
