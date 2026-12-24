import React, { useEffect, useState } from 'react';
import { X, Upload, Image as ImageIcon } from 'lucide-react';
import type { CustomPromoBanner } from '../types/marketplace';
import { apiFetch } from '../lib/api';
import { compressImageFileToDataUrl } from '../lib/image-upload';
import { sanitizeBannerAccentColor, sanitizeBannerUrl } from '../lib/storefront-config';

const ACCENT_PRESETS = ['#E21B70', '#0F766E', '#EA580C', '#7C3AED', '#2563EB'];

const SAMPLE_BANNER_IMAGES = [
  {
    label: 'Dhaka Feast',
    url: '/src/assets/images/hero_dhaka_feast_1794831374659.jpg',
  },
  {
    label: 'Kacchi Biriyani',
    url: '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg',
  },
  {
    label: 'Burger & Fries',
    url: '/src/assets/images/food_gourmet_burger_1794831375029.jpg',
  },
  {
    label: 'Tandoori Kabab',
    url: '/src/assets/images/food_tandoori_kabab_1794831377175.jpg',
  },
];

interface BannerEditorModalProps {
  open: boolean;
  lang: 'en' | 'bn';
  initialBanner: CustomPromoBanner | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (banner: CustomPromoBanner) => Promise<void> | void;
}

export function BannerEditorModal({
  open,
  lang,
  initialBanner,
  saving = false,
  onClose,
  onSave,
}: BannerEditorModalProps) {
  const [titleEn, setTitleEn] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [subtitleEn, setSubtitleEn] = useState('');
  const [subtitleBn, setSubtitleBn] = useState('');
  const [badgeEn, setBadgeEn] = useState('');
  const [badgeBn, setBadgeBn] = useState('');
  const [buttonTextEn, setButtonTextEn] = useState('');
  const [buttonTextBn, setButtonTextBn] = useState('');
  const [buttonUrl, setButtonUrl] = useState('#storefront-daily-deals-section');
  const [imageUrl, setImageUrl] = useState(SAMPLE_BANNER_IMAGES[0].url);
  const [accentColor, setAccentColor] = useState('#E21B70');
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (initialBanner) {
      setTitleEn(initialBanner.titleEn);
      setTitleBn(initialBanner.titleBn);
      setSubtitleEn(initialBanner.subtitleEn);
      setSubtitleBn(initialBanner.subtitleBn);
      setBadgeEn(initialBanner.badgeEn);
      setBadgeBn(initialBanner.badgeBn);
      setButtonTextEn(initialBanner.buttonTextEn);
      setButtonTextBn(initialBanner.buttonTextBn);
      setButtonUrl(initialBanner.buttonUrl);
      setImageUrl(initialBanner.imageUrl);
      setAccentColor(initialBanner.accentColor || '#E21B70');
      setIsActive(initialBanner.isActive);
    } else {
      setTitleEn('');
      setTitleBn('');
      setSubtitleEn('');
      setSubtitleBn('');
      setBadgeEn('Special Offer');
      setBadgeBn('স্পেশাল অফার');
      setButtonTextEn('Explore Deals');
      setButtonTextBn('অফার দেখুন');
      setButtonUrl('#storefront-daily-deals-section');
      setImageUrl(SAMPLE_BANNER_IMAGES[0].url);
      setAccentColor('#E21B70');
      setIsActive(true);
    }
  }, [open, initialBanner]);

  if (!open) return null;

  const handleUpload = async (file: File) => {
    if (file.size > 4.5 * 1024 * 1024) {
      setErrorMsg(
        lang === 'bn'
          ? 'ছবির সাইজ ৪.৫ এমবি-র কম হতে হবে।'
          : 'Image size must be under 4.5 MB.'
      );
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxDim: 1200, quality: 0.82 });
      const res = await apiFetch<{ imageUrl: string }>('/api/upload-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      setImageUrl(res.imageUrl);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitleEn = titleEn.trim();
    const cleanTitleBn = titleBn.trim();
    if (!cleanTitleEn && !cleanTitleBn) {
      setErrorMsg(
        lang === 'bn'
          ? 'অন্তত একটি শিরোনাম (ইংরেজি বা বাংলা) লিখুন।'
          : 'Please enter at least one banner title (EN or BN).'
      );
      return;
    }
    const cleanUrl = sanitizeBannerUrl(buttonUrl);
    if (buttonUrl.trim() && !cleanUrl) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক লিংক দিন (যেমন #storefront-daily-deals-section বা https://...)'
          : 'Please enter a valid link (e.g. #storefront-daily-deals-section, /path, or https://...).'
      );
      return;
    }
    const cleanImage = sanitizeBannerUrl(imageUrl);
    if (imageUrl.trim() && !cleanImage) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক ছবির URL দিন।'
          : 'Please enter a valid image URL.'
      );
      return;
    }

    setErrorMsg(null);
    await onSave({
      id: initialBanner?.id || `banner-${Date.now()}`,
      titleEn: cleanTitleEn || cleanTitleBn,
      titleBn: cleanTitleBn || cleanTitleEn,
      subtitleEn: subtitleEn.trim(),
      subtitleBn: subtitleBn.trim(),
      badgeEn: badgeEn.trim(),
      badgeBn: badgeBn.trim(),
      buttonTextEn: buttonTextEn.trim(),
      buttonTextBn: buttonTextBn.trim(),
      buttonUrl: cleanUrl,
      imageUrl: cleanImage,
      accentColor: sanitizeBannerAccentColor(accentColor),
      isActive,
    });
  };

  const previewUrl = sanitizeBannerUrl(imageUrl);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      data-testid="banner-editor-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-100 shrink-0">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#2E3138]">
              {initialBanner
                ? lang === 'bn'
                  ? 'ব্যানার এডিট করুন'
                  : 'Edit Banner'
                : lang === 'bn'
                ? 'নতুন ব্যানার যোগ করুন'
                : 'Add New Banner'}
            </h3>
            <p className="text-[11px] text-neutral-500">
              {lang === 'bn'
                ? 'সেভ করলে সাথে সাথে হোমপেজে আপডেট হবে।'
                : 'Changes publish live to the storefront homepage.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg border border-neutral-200 hover:bg-neutral-50 flex items-center justify-center text-neutral-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4 text-xs">
          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Live Image Preview */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <div className="w-full sm:w-36 h-24 rounded-lg overflow-hidden bg-neutral-200 shrink-0 flex items-center justify-center">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Banner preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-6 h-6 text-neutral-400" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <label className="block font-semibold text-neutral-700">
                {lang === 'bn' ? 'ব্যানার ইমেজ URL বা আপলোড' : 'Banner Image URL or Upload'}
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="/src/assets/images/hero_dhaka_feast_1794831374659.jpg"
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] cursor-pointer font-semibold shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{uploading ? 'Uploading...' : lang === 'bn' ? 'আপলোড' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUpload(f);
                    }}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] font-semibold text-neutral-500">
                  {lang === 'bn' ? 'কুইক ছবি:' : 'Presets:'}
                </span>
                {SAMPLE_BANNER_IMAGES.map((sample) => (
                  <button
                    key={sample.url}
                    type="button"
                    onClick={() => setImageUrl(sample.url)}
                    className={`px-2 py-0.5 rounded-md border text-[10.5px] font-semibold cursor-pointer ${
                      imageUrl === sample.url
                        ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                    }`}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                {lang === 'bn' ? 'শিরোনাম (ইংরেজি) *' : 'Title (EN) *'}
              </label>
              <input
                data-testid="banner-input-title-en"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="Flat 30% Off on Family Platters"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                {lang === 'bn' ? 'শিরোনাম (বাংলা)' : 'Title (বাংলা)'}
              </label>
              <input
                data-testid="banner-input-title-bn"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder="ফ্যামিলি প্ল্যাটারে ৩০% ছাড়"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                {lang === 'bn' ? 'ছোট ব্যাজ (ইংরেজি)' : 'Badge (EN)'}
              </label>
              <input
                value={badgeEn}
                onChange={(e) => setBadgeEn(e.target.value)}
                placeholder="Weekend Special"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                {lang === 'bn' ? 'ছোট ব্যাজ (বাংলা)' : 'Badge (বাংলা)'}
              </label>
              <input
                value={badgeBn}
                onChange={(e) => setBadgeBn(e.target.value)}
                placeholder="উইকেন্ড স্পেশাল"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'বিবরণ (ইংরেজি)' : 'Subtitle (EN)'}
                </label>
                <textarea
                  rows={2}
                  value={subtitleEn}
                  onChange={(e) => setSubtitleEn(e.target.value)}
                  placeholder="Short catchy offer description..."
                  className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'বিবরণ (বাংলা)' : 'Subtitle (বাংলা)'}
                </label>
                <textarea
                  rows={2}
                  value={subtitleBn}
                  onChange={(e) => setSubtitleBn(e.target.value)}
                  placeholder="অফারের সংক্ষিপ্ত বিবরণ..."
                  className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                {lang === 'bn' ? 'বাটন টেক্সট (ইংরেজি)' : 'Button Text (EN)'}
              </label>
              <input
                value={buttonTextEn}
                onChange={(e) => setButtonTextEn(e.target.value)}
                placeholder="Explore Deals"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                {lang === 'bn' ? 'বাটন টেক্সট (বাংলা)' : 'Button Text (বাংলা)'}
              </label>
              <input
                value={buttonTextBn}
                onChange={(e) => setButtonTextBn(e.target.value)}
                placeholder="অফার দেখুন"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-neutral-700 mb-1">
                {lang === 'bn' ? 'বাটন লিংক / সেকশন অ্যাঙ্কর' : 'Button Link / Anchor'}
              </label>
              <input
                value={buttonUrl}
                onChange={(e) => setButtonUrl(e.target.value)}
                placeholder="#storefront-daily-deals-section"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-neutral-700">
                {lang === 'bn' ? 'কালার:' : 'Accent:'}
              </span>
              {ACCENT_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccentColor(hex)}
                  aria-label={`Set banner color ${hex}`}
                  style={{ backgroundColor: hex }}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    accentColor.toLowerCase() === hex.toLowerCase()
                      ? 'ring-2 ring-offset-2 ring-neutral-800 scale-110'
                      : 'hover:scale-105'
                  }`}
                />
              ))}
              <input
                type="color"
                value={sanitizeBannerAccentColor(accentColor)}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-7 h-7 rounded cursor-pointer border border-neutral-200"
              />
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-neutral-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#E21B70] w-4 h-4"
              />
              <span>{lang === 'bn' ? 'হোমপেজে দেখাবে' : 'Active on Homepage'}</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl border border-neutral-300 hover:bg-neutral-50 font-semibold text-neutral-700 cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              data-testid="banner-save-btn"
              disabled={saving || uploading}
              className="px-5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? lang === 'bn'
                  ? 'সেভ হচ্ছে...'
                  : 'Saving...'
                : initialBanner
                ? lang === 'bn'
                  ? 'আপডেট করুন'
                  : 'Save Changes'
                : lang === 'bn'
                ? 'ব্যানার যোগ করুন'
                : 'Add Banner'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
