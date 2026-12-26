import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultGuideLanguageMode,
  getGuideStorageKey,
  getPartnerGuide,
  getSiteGuideVideoByLang,
  getYouTubeEmbedUrl,
  ORDER_NOW_MARKETING_VIDEO,
  resolveGuideVideo,
  shouldAutoShowOnboardingGuide,
  SITE_BANGLA_GUIDE_VIDEO,
  SITE_ENGLISH_GUIDE_VIDEO,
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

test('partner, rider, and site guides expose valid YouTube video guides and embed URLs', () => {
  const riderGuide = getPartnerGuide('rider');
  const vendorGuide = getPartnerGuide('vendor');

  assert.equal(SITE_BANGLA_GUIDE_VIDEO.youtubeId, 'ULrMP19UBbM');
  assert.equal(SITE_BANGLA_GUIDE_VIDEO.url, 'https://youtu.be/ULrMP19UBbM');
  assert.equal(SITE_ENGLISH_GUIDE_VIDEO.youtubeId, 'u5jzrmhQ598');
  assert.equal(SITE_ENGLISH_GUIDE_VIDEO.url, 'https://youtu.be/u5jzrmhQ598');
  assert.equal(ORDER_NOW_MARKETING_VIDEO.youtubeId, 'wfT5IbHxjsI');
  assert.equal(ORDER_NOW_MARKETING_VIDEO.url, 'https://youtu.be/wfT5IbHxjsI');
  assert.equal(ORDER_NOW_MARKETING_VIDEO.youtubeIdEn, 'dQtjXhYHya8');
  assert.equal(ORDER_NOW_MARKETING_VIDEO.urlEn, 'https://youtu.be/dQtjXhYHya8');
  assert.equal(getSiteGuideVideoByLang('bn').youtubeId, 'ULrMP19UBbM');
  assert.equal(getSiteGuideVideoByLang('en').youtubeId, 'u5jzrmhQ598');
  assert.equal(riderGuide.guideVideo?.youtubeId, 'oSaQaYsBsZ8');
  assert.equal(riderGuide.guideVideo?.url, 'https://youtu.be/oSaQaYsBsZ8');
  assert.equal(riderGuide.guideVideo?.youtubeIdEn, 'MAkePLzRaow');
  assert.equal(riderGuide.guideVideo?.urlEn, 'https://youtu.be/MAkePLzRaow');
  assert.equal(vendorGuide.guideVideo?.youtubeId, 'tlW_jFTOfUM');
  assert.equal(vendorGuide.guideVideo?.url, 'https://youtu.be/tlW_jFTOfUM');
  assert.equal(vendorGuide.guideVideo?.youtubeIdEn, '5yMB3DIEaxE');
  assert.equal(vendorGuide.guideVideo?.urlEn, 'https://youtu.be/5yMB3DIEaxE');
  assert.deepEqual(resolveGuideVideo(riderGuide.guideVideo!, 'en'), {
    youtubeId: 'MAkePLzRaow',
    url: 'https://youtu.be/MAkePLzRaow',
  });
  assert.deepEqual(resolveGuideVideo(riderGuide.guideVideo!, 'bn'), {
    youtubeId: 'oSaQaYsBsZ8',
    url: 'https://youtu.be/oSaQaYsBsZ8',
  });
  assert.deepEqual(resolveGuideVideo(vendorGuide.guideVideo!, 'en'), {
    youtubeId: '5yMB3DIEaxE',
    url: 'https://youtu.be/5yMB3DIEaxE',
  });
  assert.deepEqual(resolveGuideVideo(vendorGuide.guideVideo!, 'bn'), {
    youtubeId: 'tlW_jFTOfUM',
    url: 'https://youtu.be/tlW_jFTOfUM',
  });
  assert.deepEqual(resolveGuideVideo(ORDER_NOW_MARKETING_VIDEO, 'bn'), {
    youtubeId: 'wfT5IbHxjsI',
    url: 'https://youtu.be/wfT5IbHxjsI',
  });
  assert.deepEqual(resolveGuideVideo(ORDER_NOW_MARKETING_VIDEO, 'en'), {
    youtubeId: 'dQtjXhYHya8',
    url: 'https://youtu.be/dQtjXhYHya8',
  });
  assert.deepEqual(resolveGuideVideo(SITE_BANGLA_GUIDE_VIDEO, 'en'), {
    youtubeId: 'ULrMP19UBbM',
    url: 'https://youtu.be/ULrMP19UBbM',
  });
  assert.equal(
    getYouTubeEmbedUrl('ULrMP19UBbM'),
    'https://www.youtube-nocookie.com/embed/ULrMP19UBbM?rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeEmbedUrl('u5jzrmhQ598'),
    'https://www.youtube-nocookie.com/embed/u5jzrmhQ598?rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeEmbedUrl('oSaQaYsBsZ8'),
    'https://www.youtube-nocookie.com/embed/oSaQaYsBsZ8?rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeEmbedUrl('MAkePLzRaow'),
    'https://www.youtube-nocookie.com/embed/MAkePLzRaow?rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeEmbedUrl('tlW_jFTOfUM'),
    'https://www.youtube-nocookie.com/embed/tlW_jFTOfUM?rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeEmbedUrl('5yMB3DIEaxE'),
    'https://www.youtube-nocookie.com/embed/5yMB3DIEaxE?rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeEmbedUrl('dQtjXhYHya8'),
    'https://www.youtube-nocookie.com/embed/dQtjXhYHya8?rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeEmbedUrl('wfT5IbHxjsI'),
    'https://www.youtube-nocookie.com/embed/wfT5IbHxjsI?rel=0&modestbranding=1'
  );
});
