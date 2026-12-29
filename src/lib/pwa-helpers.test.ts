import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isIOSUserAgent,
  isStandaloneDisplayMode,
  isValidPWAShortName,
  PWA_SHORT_NAME,
} from './pwa-helpers';

test('PWA short_name stays within 12-character mobile launcher limit', () => {
  assert.equal(isValidPWAShortName(PWA_SHORT_NAME), true);
  assert.equal(isValidPWAShortName(''), false);
  assert.equal(isValidPWAShortName('Foodron BD Delivery App'), false);
});

test('isIOSUserAgent detects iPhone/iPad/iPod cleanly without matching Android or desktop', () => {
  assert.equal(isIOSUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isIOSUserAgent('Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X)'), true);
  assert.equal(isIOSUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), false);
  assert.equal(isIOSUserAgent('Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0'), false);
});

test('isStandaloneDisplayMode returns true for CSS standalone or iOS navigator.standalone', () => {
  assert.equal(isStandaloneDisplayMode({ displayModeStandalone: true }), true);
  assert.equal(isStandaloneDisplayMode({ navigatorStandalone: true }), true);
  assert.equal(
    isStandaloneDisplayMode({ displayModeStandalone: false, navigatorStandalone: false }),
    false
  );
});
