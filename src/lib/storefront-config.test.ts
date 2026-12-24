import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CUSTOM_BANNERS,
  mergeStorefrontConfig,
  normalizeCustomBanners,
  sanitizeBannerUrl,
} from './storefront-config.ts';

test('normalizeCustomBanners falls back to defaults when missing and preserves explicit empty array', () => {
  const fromNull = normalizeCustomBanners(null);
  assert.equal(fromNull.length, DEFAULT_CUSTOM_BANNERS.length);
  assert.equal(fromNull[0].id, DEFAULT_CUSTOM_BANNERS[0].id);

  // Explicit empty array (admin deleted all banners) must stay empty
  const deletedAll = normalizeCustomBanners([]);
  assert.deepEqual(deletedAll, []);

  const mergedDeleted = mergeStorefrontConfig({ customBanners: [] });
  assert.deepEqual(mergedDeleted.customBanners, []);
});

test('normalizeCustomBanners sanitizes unsafe URLs and enforces titles', () => {
  assert.equal(sanitizeBannerUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeBannerUrl('//evil.com/x.png'), '');
  assert.equal(sanitizeBannerUrl('#storefront-daily-deals-section'), '#storefront-daily-deals-section');
  assert.equal(sanitizeBannerUrl('https://foodronbd.com/offer'), 'https://foodronbd.com/offer');

  const parsed = normalizeCustomBanners([
    { id: 'bad-empty', titleEn: '   ', titleBn: '' },
    {
      id: 'promo-2',
      titleEn: 'Eid Combo',
      titleBn: 'ঈদ কম্বো',
      buttonUrl: 'javascript:void(0)',
      imageUrl: 'https://example.com/banner.jpg',
      accentColor: 'invalid-color',
      isActive: false,
    },
  ]);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, 'promo-2');
  assert.equal(parsed[0].buttonUrl, '');
  assert.equal(parsed[0].imageUrl, 'https://example.com/banner.jpg');
  assert.equal(parsed[0].accentColor, '#E21B70');
  assert.equal(parsed[0].isActive, false);
});
