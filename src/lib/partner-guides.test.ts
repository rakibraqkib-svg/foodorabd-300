import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultGuideLanguageMode,
  getGuideStorageKey,
  getPartnerGuide,
  shouldAutoShowOnboardingGuide,
} from './partner-guides';

test('getPartnerGuide returns separate bilingual 5-step manuals for riders and restaurant owners', () => {
  const riderGuide = getPartnerGuide('rider');
  const vendorGuide = getPartnerGuide('vendor');

  assert.equal(riderGuide.role, 'rider');
  assert.equal(vendorGuide.role, 'vendor');
  assert.notEqual(riderGuide.welcomeTitleEn, vendorGuide.welcomeTitleEn);
  assert.notEqual(riderGuide.welcomeTitleBn, vendorGuide.welcomeTitleBn);

  assert.equal(riderGuide.steps.length, 5);
  assert.equal(vendorGuide.steps.length, 5);
  assert.ok(riderGuide.checklist.length >= 4);
  assert.ok(vendorGuide.checklist.length >= 4);

  for (const guide of [riderGuide, vendorGuide]) {
    assert.ok(guide.welcomeTitleEn.trim().length > 5);
    assert.ok(guide.welcomeTitleBn.trim().length > 5);
    assert.ok(guide.bannerDescEn.trim().length > 10);
    assert.ok(guide.bannerDescBn.trim().length > 10);
    assert.ok(guide.supportNoteEn.trim().length > 10);
    assert.ok(guide.supportNoteBn.trim().length > 10);

    for (const step of guide.steps) {
      assert.ok(step.titleEn.trim().length > 3);
      assert.ok(step.titleBn.trim().length > 3);
      assert.ok(step.summaryEn.trim().length > 10);
      assert.ok(step.summaryBn.trim().length > 10);
      assert.ok(step.bulletsEn.length >= 3);
      assert.ok(step.bulletsBn.length >= 3);
      assert.ok(step.actionTargetTab.trim().length > 0);
    }
  }
});

test('shouldAutoShowOnboardingGuide triggers after registration and respects dismissal', () => {
  assert.equal(
    shouldAutoShowOnboardingGuide({
      role: 'rider',
      hasActiveAccount: false,
      justRegistered: true,
      dismissedInStorage: false,
    }),
    false
  );

  assert.equal(
    shouldAutoShowOnboardingGuide({
      role: 'rider',
      hasActiveAccount: true,
      justRegistered: true,
      dismissedInStorage: true,
    }),
    true
  );

  assert.equal(
    shouldAutoShowOnboardingGuide({
      role: 'vendor',
      hasActiveAccount: true,
      justRegistered: false,
      dismissedInStorage: false,
    }),
    true
  );

  assert.equal(
    shouldAutoShowOnboardingGuide({
      role: 'vendor',
      hasActiveAccount: true,
      justRegistered: false,
      dismissedInStorage: true,
    }),
    false
  );
});

test('getGuideStorageKey namespaces per role and user uid and default language mode is bilingual', () => {
  const riderKey = getGuideStorageKey('rider', 'uid_123');
  const vendorKey = getGuideStorageKey('vendor', 'uid_123');
  assert.notEqual(riderKey, vendorKey);
  assert.ok(riderKey.includes('rider'));
  assert.ok(vendorKey.includes('vendor'));
  assert.equal(getDefaultGuideLanguageMode('en'), 'both');
  assert.equal(getDefaultGuideLanguageMode('bn'), 'both');
});
