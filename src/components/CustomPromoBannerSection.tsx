import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pencil,
  Trash2,
  Plus,
  ArrowRight,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShoppingCart,
  Check,
  Copy,
  Tag,
  Store,
  Sparkles,
  Percent,
} from 'lucide-react';
import type { CustomPromoBanner, Lang, StorefrontProduct } from '../types/marketplace';
import { formatBdt } from '../lib/marketplace-logic';
import { sanitizeBannerAccentColor, sanitizeBannerUrl } from '../lib/storefront-config';
import type { SidebarOfferSlide } from '../lib/sidebar-offers';
import { formatOfferRemainingTime } from '../lib/offer-countdown';
import { BannerEditorModal } from './BannerEditorModal';
import heroE21b70Feast from '../assets/images/hero_e21b70_feast_1794846866285.jpg';
import heroDhakaFeast from '../assets/images/hero_dhaka_feast_1794831374659.jpg';
import cycleRiderHero from '../assets/images/dhaka_cycle_rider_hero_1797672968286.jpg';

type BannerFilterTab = 'all' | 'product' | 'coupon' | 'store' | 'banner';

type UnifiedBannerSlide =
  | { kind: 'banner'; id: string; banner: CustomPromoBanner }
  | { kind: 'product'; id: string; offer: SidebarOfferSlide }
  | { kind: 'coupon'; id: string; offer: SidebarOfferSlide }
  | { kind: 'store'; id: string; offer: SidebarOfferSlide };

interface CustomPromoBannerSectionProps {
  banners: CustomPromoBanner[];
  offers: SidebarOfferSlide[];
  lang: Lang;
  isAdmin: boolean;
  copiedCode: string | null;
  onCopyCode: (code: string) => void;
  onQuickAddProduct: (product: StorefrontProduct) => void;
  onOpenRestaurant: (slug: string) => void;
  onFilterDeals: () => void;
  onPersistBanners: (nextBanners: CustomPromoBanner[]) => Promise<void>;
}

function getCouponBackgroundImage(code?: string, index = 0): string {
  const upper = (code || '').toUpperCase();
  if (upper.includes('FREE') || upper.includes('DEL')) return cycleRiderHero;
  if (upper.includes('50') || upper.includes('FIRST')) return heroE21b70Feast;
  if (upper.includes('DHAKA') || upper.includes('15')) return heroDhakaFeast;
  const pool = [heroDhakaFeast, cycleRiderHero, heroE21b70Feast];
  return pool[index % pool.length];
}

function handleBannerAction(url: string) {
  const safe = sanitizeBannerUrl(url);
  if (!safe) return;
  if (safe.startsWith('#')) {
    const el = document.querySelector(safe);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return;
  }
  if (safe.startsWith('/')) {
    window.location.assign(safe);
    return;
  }
  window.open(safe, '_blank', 'noopener,noreferrer');
}

export function CustomPromoBannerSection({
  banners,
  offers,
  lang,
  isAdmin,
  copiedCode,
  onCopyCode,
  onQuickAddProduct,
  onOpenRestaurant,
  onFilterDeals,
  onPersistBanners,
}: CustomPromoBannerSectionProps) {
  const isBn = lang === 'bn';
  const [filterTab, setFilterTab] = useState<BannerFilterTab>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [addedProductId, setAddedProductId] = useState<number | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<CustomPromoBanner | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (offers.length === 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [offers.length]);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const visibleCustomBanners = useMemo(
    () => (isAdmin ? banners : banners.filter((b) => b.isActive)),
    [banners, isAdmin]
  );

  const liveOffers = useMemo(
    () => offers.filter((offer) => !offer.isExplicitExpiry || offer.endsAtMs > nowMs),
    [offers, nowMs]
  );

  const allSlides = useMemo<UnifiedBannerSlide[]>(() => {
    const productSlides: UnifiedBannerSlide[] = liveOffers
      .filter((o) => o.kind === 'product')
      .map((offer) => ({ kind: 'product', id: offer.id, offer }));
    const couponSlides: UnifiedBannerSlide[] = liveOffers
      .filter((o) => o.kind === 'coupon')
      .map((offer) => ({ kind: 'coupon', id: offer.id, offer }));
    const storeSlides: UnifiedBannerSlide[] = liveOffers
      .filter((o) => o.kind === 'store')
      .map((offer) => ({ kind: 'store', id: offer.id, offer }));
    const customSlides: UnifiedBannerSlide[] = visibleCustomBanners.map((banner) => ({
      kind: 'banner',
      id: `custom-${banner.id}`,
      banner,
    }));

    return [...productSlides, ...couponSlides, ...storeSlides, ...customSlides];
  }, [liveOffers, visibleCustomBanners]);

  const counts = useMemo(() => {
    let product = 0;
    let coupon = 0;
    let store = 0;
    let banner = 0;
    for (const s of allSlides) {
      if (s.kind === 'product') product += 1;
      else if (s.kind === 'coupon') coupon += 1;
      else if (s.kind === 'store') store += 1;
      else banner += 1;
    }
    return { all: allSlides.length, product, coupon, store, banner };
  }, [allSlides]);

  const filteredSlides = useMemo(
    () => (filterTab === 'all' ? allSlides : allSlides.filter((s) => s.kind === filterTab)),
    [allSlides, filterTab]
  );

  const slideCount = filteredSlides.length;
  const safeIndex = slideCount > 0 ? Math.min(activeIndex, slideCount - 1) : 0;

  useEffect(() => {
    if (activeIndex !== safeIndex) {
      setActiveIndex(safeIndex);
    }
  }, [activeIndex, safeIndex]);

  useEffect(() => {
    if (slideCount <= 1 || paused || editorOpen || confirmDeleteId !== null) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [slideCount, paused, editorOpen, confirmDeleteId]);

  if (allSlides.length === 0 && !isAdmin) {
    return null;
  }

  const goPrev = () => {
    if (slideCount <= 1) return;
    setConfirmDeleteId(null);
    setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
  };

  const goNext = () => {
    if (slideCount <= 1) return;
    setConfirmDeleteId(null);
    setActiveIndex((prev) => (prev + 1) % slideCount);
  };

  const handleQuickAdd = (product: StorefrontProduct) => {
    onQuickAddProduct(product);
    setAddedProductId(product.id);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setAddedProductId((cur) => (cur === product.id ? null : cur));
    }, 1500);
  };

  const handleSaveBanner = async (saved: CustomPromoBanner) => {
    setSaving(true);
    try {
      const exists = banners.some((b) => b.id === saved.id);
      const next = exists
        ? banners.map((b) => (b.id === saved.id ? saved : b))
        : [...banners, saved];
      await onPersistBanners(next);
      setFilterTab('banner');
      const targetIdx = next.findIndex((b) => b.id === saved.id);
      setActiveIndex(targetIdx >= 0 ? targetIdx : 0);
      setEditorOpen(false);
      setEditingBanner(null);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    setSaving(true);
    try {
      const next = banners.filter((b) => b.id !== id);
      await onPersistBanners(next);
      setConfirmDeleteId(null);
      setActiveIndex(0);
    } finally {
      setSaving(false);
    }
  };

  const activeSlide = filteredSlides[safeIndex] || null;
  const activeCustomBanner = activeSlide?.kind === 'banner' ? activeSlide.banner : null;
  const isConfirmingDelete = activeCustomBanner
    ? confirmDeleteId === activeCustomBanner.id
    : false;

  const allTabs: Array<{ id: BannerFilterTab; label: string; count: number }> = [
    { id: 'all', label: isBn ? 'সব অফার' : 'All', count: counts.all },
    { id: 'product', label: isBn ? 'ডিশ অফার' : 'Dishes', count: counts.product },
    { id: 'coupon', label: isBn ? 'কুপন' : 'Coupons', count: counts.coupon },
    { id: 'store', label: isBn ? 'স্টোর' : 'Stores', count: counts.store },
    { id: 'banner', label: isBn ? 'ব্যানার' : 'Banners', count: counts.banner },
  ];
  const tabs = allTabs.filter((t) => t.id === 'all' || t.count > 0 || (isAdmin && t.id === 'banner'));

  return (
    <section
      className="w-full"
      data-testid="custom-promo-banners-section"
      aria-label={isBn ? 'সব লাইভ অফার ও প্রোমো ব্যানার স্লাইডার' : 'All live offers and banner slider'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        data-testid="custom-banner-glow-frame"
        className={`rounded-2xl live-offer-dual-glow quad-glow-color-cycle transition-transform duration-300 ${
          activeCustomBanner && !activeCustomBanner.isActive ? 'opacity-90' : ''
        }`}
      >
        <div
          className="relative z-[1] rounded-[15px] overflow-hidden bg-white banner-shimmer-sheen"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || slideCount <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) > 45) {
              if (delta < 0) goNext();
              else goPrev();
            }
          }}
        >
        {/* Top Toolbar: Compact Live Offers Filter Tabs + Counter + Admin Banner Controls */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-1.5 px-3 py-1.5 bg-[#FFF7FA]/90 border-b border-neutral-200/75 text-[10.5px]">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
            <span className="inline-flex items-center gap-1 font-extrabold text-[#2E3138] shrink-0 mr-0.5">
              <Sparkles className="w-3 h-3 text-[#E21B70]" />
              <span className="hidden sm:inline">{isBn ? 'লাইভ অফার' : 'Live Offers'}</span>
            </span>
            {tabs.map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`banner-filter-tab-${tab.id}`}
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setFilterTab(tab.id);
                    setActiveIndex(0);
                  }}
                  className={`shrink-0 px-1.5 py-0.5 rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#E21B70] text-white shadow-2xs'
                      : 'bg-white border border-neutral-200 text-neutral-600 hover:border-[#E21B70]/45 hover:text-[#E21B70]'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0 ml-auto">
            {slideCount > 0 && (
              <span
                data-testid="custom-banner-counter"
                className="text-[10px] font-bold text-[#E21B70] tabular-nums px-1"
              >
                {safeIndex + 1}/{slideCount}
              </span>
            )}

            {isAdmin && (
              isConfirmingDelete && activeCustomBanner ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid={`custom-banner-confirm-delete-${activeCustomBanner.id}`}
                    disabled={saving}
                    onClick={() => void handleDeleteBanner(activeCustomBanner.id)}
                    className="px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isBn ? 'মুছুন' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-0.5 rounded-md border border-neutral-300 bg-white text-neutral-700 font-semibold cursor-pointer"
                  >
                    {isBn ? 'না' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="custom-banner-add-btn"
                    onClick={() => {
                      setEditingBanner(null);
                      setEditorOpen(true);
                    }}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-neutral-300 bg-white hover:border-[#E21B70] hover:text-[#E21B70] text-neutral-700 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span className="hidden sm:inline">{isBn ? 'ব্যানার' : 'Add'}</span>
                  </button>
                  {activeCustomBanner && (
                    <>
                      <button
                        type="button"
                        data-testid={`custom-banner-edit-${activeCustomBanner.id}`}
                        onClick={() => {
                          setEditingBanner(activeCustomBanner);
                          setEditorOpen(true);
                        }}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-neutral-300 bg-white hover:border-[#E21B70] hover:text-[#E21B70] text-neutral-700 font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span className="hidden sm:inline">{isBn ? 'এডিট' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`custom-banner-delete-${activeCustomBanner.id}`}
                        onClick={() => setConfirmDeleteId(activeCustomBanner.id)}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span className="hidden sm:inline">{isBn ? 'ডিলিট' : 'Delete'}</span>
                      </button>
                    </>
                  )}
                </div>
              )
            )}
          </div>
        </div>

        {/* Empty State (Admin viewing empty Banners tab) */}
        {slideCount === 0 ? (
          <div className="px-4 py-4 flex flex-wrap items-center justify-between gap-2 bg-white">
            <p className="text-xs font-semibold text-neutral-600">
              {isBn ? 'এই ক্যাটাগরিতে কোনো অফার বা ব্যানার নেই।' : 'No items in this category yet.'}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditingBanner(null);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E21B70] text-white text-[11px] font-bold cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{isBn ? 'নতুন ব্যানার যোগ করুন' : 'Add Banner'}</span>
              </button>
            )}
          </div>
        ) : (
          /* Sliding Track */
          <div className="relative overflow-hidden">
            <div
              className="flex transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${safeIndex * 100}%)` }}
              data-testid="custom-banner-slider-track"
            >
              {filteredSlides.map((slide, idx) => {
                if (slide.kind === 'banner') {
                  const banner = slide.banner;
                  const accent = sanitizeBannerAccentColor(banner.accentColor);
                  const title = isBn ? banner.titleBn || banner.titleEn : banner.titleEn || banner.titleBn;
                  const subtitle = isBn
                    ? banner.subtitleBn || banner.subtitleEn
                    : banner.subtitleEn || banner.subtitleBn;
                  const badge = isBn ? banner.badgeBn || banner.badgeEn : banner.badgeEn || banner.badgeBn;
                  const btnText = isBn
                    ? banner.buttonTextBn || banner.buttonTextEn
                    : banner.buttonTextEn || banner.buttonTextBn;
                  const imgSrc = sanitizeBannerUrl(banner.imageUrl);

                  return (
                    <article
                      key={slide.id}
                      data-testid={`custom-banner-card-${banner.id}`}
                      className={`w-full shrink-0 grid grid-cols-1 sm:grid-cols-12 items-stretch ${
                        banner.isActive ? '' : 'opacity-80'
                      }`}
                    >
                      <div
                        className="sm:col-span-8 px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col justify-center space-y-1.5 order-2 sm:order-1"
                        style={{
                          background: `linear-gradient(115deg, ${accent}16 0%, #ffffff 74%)`,
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          {badge && (
                            <span
                              style={{ color: accent, borderColor: `${accent}40` }}
                              className="inline-block px-2 py-0.5 rounded-md bg-white border text-[10px] font-extrabold uppercase tracking-wider"
                            >
                              {badge}
                            </span>
                          )}
                          {!banner.isActive && isAdmin && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-semibold">
                              <EyeOff className="w-2.5 h-2.5" />
                              {isBn ? 'লুকানো' : 'Hidden'}
                            </span>
                          )}
                        </div>
                        <h2 className="text-base sm:text-lg font-extrabold text-[#2E3138] leading-snug tracking-tight line-clamp-1">
                          {title}
                        </h2>
                        {subtitle && (
                          <p className="text-[11px] sm:text-xs text-neutral-600 leading-snug line-clamp-1">
                            {subtitle}
                          </p>
                        )}
                        {btnText && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleBannerAction(banner.buttonUrl)}
                              style={{ backgroundColor: accent }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-white text-[11px] font-bold hover:opacity-90 transition-opacity shadow-xs cursor-pointer"
                            >
                              <span>{btnText}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>

                      {imgSrc && (
                        <div className="sm:col-span-4 relative h-32 sm:h-[154px] order-1 sm:order-2 bg-neutral-100">
                          <img
                            src={imgSrc}
                            alt={title}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover ${
                              idx === safeIndex ? 'banner-slide-img-active' : ''
                            }`}
                          />
                          <div
                            className="hidden sm:block absolute inset-y-0 left-0 w-14 pointer-events-none"
                            style={{ background: 'linear-gradient(to right, #ffffff, transparent)' }}
                          />
                        </div>
                      )}
                    </article>
                  );
                }

                const offer = slide.offer;
                const pd = offer.priceDetails;
                const remaining = formatOfferRemainingTime(
                  offer.endsAtMs,
                  nowMs,
                  lang,
                  offer.timeSource
                );
                const isAdded = offer.product ? addedProductId === offer.product.id : false;

                if (offer.kind === 'coupon') {
                  return (
                    <article
                      key={slide.id}
                      data-testid={`custom-banner-offer-${offer.id}`}
                      className="w-full shrink-0 relative min-h-[168px] sm:h-[154px] text-white overflow-hidden"
                    >
                      <img
                        src={getCouponBackgroundImage(offer.couponCode, idx)}
                        alt={offer.title}
                        className={`absolute inset-0 w-full h-full object-cover ${
                          idx === safeIndex ? 'banner-slide-img-active' : ''
                        }`}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(110deg, #E21B70EE 0%, #2B1320CC 55%, #1E0D16E8 100%)',
                        }}
                      />
                      <div className="relative z-10 h-full px-11 pt-3 pb-8 sm:px-12 sm:pt-3.5 sm:pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="space-y-1.5 min-w-0 max-w-xl">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-xs text-[10px] font-extrabold uppercase tracking-wider">
                              <Tag className="w-2.5 h-2.5" />
                              {isBn ? 'কুপন' : 'Coupon'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-white text-[#E21B70] text-[10px] font-extrabold tabular-nums">
                              {offer.badgeText}
                            </span>
                            <span
                              data-testid={`banner-offer-time-left-${offer.id}`}
                              className="offer-time-color-effect inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold bg-white/95"
                            >
                              <Clock className="w-2.5 h-2.5 shrink-0 offer-time-color-icon" />
                              <span className="text-[#2E3138] font-semibold">{remaining.labelText}:</span>
                              <span className="font-mono-nums tabular-nums offer-time-color-value">
                                {remaining.compactText}
                              </span>
                            </span>
                          </div>

                          <h2 className="text-base sm:text-lg font-extrabold leading-tight tracking-tight drop-shadow-xs line-clamp-1">
                            {pd.primaryLabel} — {offer.title}
                          </h2>
                          <p className="text-[11px] text-white/90 line-clamp-1">
                            {offer.subtitle}
                            {pd.minOrder !== undefined
                              ? ` · ${isBn ? 'সর্বনিম্ন' : 'Min'} ${formatBdt(pd.minOrder, lang)}`
                              : ''}
                            {pd.maxDiscount !== undefined
                              ? ` · ${isBn ? 'সর্বোচ্চ ছাড়' : 'Up to'} ${formatBdt(pd.maxDiscount, lang)}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {offer.couponCode && (
                            <div className="flex items-center gap-1.5 bg-white text-[#2E3138] rounded-lg px-2.5 py-1.5 shadow-sm">
                              <span className="text-[11px] sm:text-xs font-extrabold font-mono-nums tracking-wide">
                                {offer.couponCode}
                              </span>
                              <button
                                type="button"
                                data-testid={`banner-offer-copy-${offer.id}`}
                                onClick={() => onCopyCode(offer.couponCode!)}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#FFF0F6] text-[#E21B70] hover:bg-[#E21B70] hover:text-white text-[10px] font-bold transition-colors cursor-pointer"
                              >
                                {copiedCode === offer.couponCode ? (
                                  <>
                                    <Check className="w-2.5 h-2.5" />
                                    <span>{isBn ? 'কপি' : 'Copied'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-2.5 h-2.5" />
                                    <span>{isBn ? 'কপি' : 'Copy'}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              offer.restaurantSlug
                                ? onOpenRestaurant(offer.restaurantSlug)
                                : onFilterDeals()
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/35 text-white text-[11px] font-bold backdrop-blur-xs transition-colors cursor-pointer"
                          >
                            <span>
                              {offer.restaurantSlug
                                ? isBn
                                  ? 'স্টোর'
                                  : 'Order'
                                : isBn
                                ? 'সব অফার'
                                : 'Deals'}
                            </span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                }

                // Product Offer (with direct Add to Cart!) or Store Offer
                return (
                  <article
                    key={slide.id}
                    data-testid={`custom-banner-offer-${offer.id}`}
                    className="w-full shrink-0 grid grid-cols-1 sm:grid-cols-12 items-stretch bg-white"
                  >
                    <div
                      className="sm:col-span-8 px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col justify-center space-y-1.5 order-2 sm:order-1 min-w-0"
                      style={{
                        background:
                          offer.kind === 'product'
                            ? 'linear-gradient(115deg, #FFF0F6 0%, #ffffff 74%)'
                            : 'linear-gradient(115deg, #ECFDF5 0%, #ffffff 74%)',
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-white text-[10px] font-extrabold tabular-nums ${
                            offer.kind === 'product' ? 'bg-[#E21B70]' : 'bg-emerald-600'
                          }`}
                        >
                          <Percent className="w-2.5 h-2.5" />
                          {offer.badgeText}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white border border-neutral-200 text-[#2E3138] text-[10px] font-bold">
                          {offer.kind === 'product' ? (
                            <>
                              <ShoppingCart className="w-2.5 h-2.5 text-[#E21B70]" />
                              <span>{isBn ? 'ডিশ' : 'Dish'}</span>
                            </>
                          ) : (
                            <>
                              <Store className="w-2.5 h-2.5 text-emerald-600" />
                              <span>{isBn ? 'স্টোর' : 'Store'}</span>
                            </>
                          )}
                        </span>
                        <span
                          data-testid={`banner-offer-time-left-${offer.id}`}
                          className="offer-time-color-effect inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold"
                        >
                          <Clock className="w-2.5 h-2.5 shrink-0 offer-time-color-icon" />
                          <span className="text-[#2E3138] font-semibold">{remaining.labelText}:</span>
                          <span className="font-mono-nums tabular-nums offer-time-color-value">
                            {remaining.compactText}
                          </span>
                        </span>
                      </div>

                      <h2 className="text-base sm:text-lg font-extrabold text-[#2E3138] leading-snug tracking-tight line-clamp-1">
                        {offer.title}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-neutral-600 font-medium line-clamp-1">
                        {offer.subtitle}
                        {pd.savingsAmount && pd.savingsAmount > 0
                          ? ` · ${isBn ? 'সাশ্রয়' : 'Save'} ${formatBdt(pd.savingsAmount, lang)}`
                          : ''}
                        {pd.minOrder !== undefined
                          ? ` · ${isBn ? 'সর্বনিম্ন' : 'Min'} ${formatBdt(pd.minOrder, lang)}`
                          : ''}
                      </p>

                      {/* Price & Action Row */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                        {offer.kind === 'product' &&
                        pd.offerPrice !== undefined &&
                        pd.originalPrice !== undefined ? (
                          <div className="flex items-baseline gap-1.5 tabular-nums">
                            <span className="text-base sm:text-lg font-extrabold text-[#E21B70]">
                              {formatBdt(pd.offerPrice, lang)}
                            </span>
                            <span className="text-[11px] text-neutral-400 line-through font-semibold">
                              {formatBdt(pd.originalPrice, lang)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums">
                            {pd.primaryLabel}
                          </span>
                        )}

                        <div className="flex items-center gap-1.5">
                          {offer.kind === 'product' && offer.product ? (
                            <button
                              type="button"
                              data-testid={`banner-add-to-cart-${offer.product.id}`}
                              onClick={() => handleQuickAdd(offer.product!)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-white text-[11px] font-bold transition-all shadow-xs cursor-pointer active:scale-95 ${
                                isAdded
                                  ? 'bg-emerald-600 hover:bg-emerald-700'
                                  : 'bg-[#E21B70] hover:bg-[#C4135E]'
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>{isBn ? 'যোগ হয়েছে' : 'Added'}</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingCart className="w-3 h-3" />
                                  <span>{isBn ? 'কার্টে যোগ করুন' : 'Add to Cart'}</span>
                                </>
                              )}
                            </button>
                          ) : null}

                          {offer.restaurantSlug && (
                            <button
                              type="button"
                              onClick={() => onOpenRestaurant(offer.restaurantSlug!)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                offer.kind === 'product'
                                  ? 'border border-neutral-300 bg-white hover:border-[#E21B70] text-[#2E3138] hover:text-[#E21B70]'
                                  : 'bg-[#E21B70] hover:bg-[#C4135E] text-white shadow-xs'
                              }`}
                            >
                              <span>
                                {offer.kind === 'product'
                                  ? isBn
                                    ? 'স্টোর'
                                    : 'Store'
                                  : isBn
                                  ? 'অফার স্টোর'
                                  : 'Order Now'}
                              </span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-4 relative h-32 sm:h-[154px] order-1 sm:order-2 bg-neutral-100">
                      {offer.imageUrl && (
                        <img
                          src={offer.imageUrl}
                          alt={offer.title}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied && offer.fallbackImageUrl) {
                              img.dataset.fallbackApplied = '1';
                              img.src = offer.fallbackImageUrl;
                            }
                          }}
                          className={`w-full h-full object-cover ${
                            idx === safeIndex ? 'banner-slide-img-active' : ''
                          }`}
                        />
                      )}
                      <div
                        className="hidden sm:block absolute inset-y-0 left-0 w-14 pointer-events-none"
                        style={{ background: 'linear-gradient(to right, #ffffff, transparent)' }}
                      />
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Prev / Next Arrows */}
            {slideCount > 1 && (
              <>
                <button
                  type="button"
                  data-testid="custom-banner-prev-btn"
                  aria-label={isBn ? 'আগের অফার' : 'Previous slide'}
                  onClick={goPrev}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/92 hover:bg-white border border-neutral-200/80 shadow-md flex items-center justify-center text-[#2E3138] hover:text-[#E21B70] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="custom-banner-next-btn"
                  aria-label={isBn ? 'পরের অফার' : 'Next slide'}
                  onClick={goNext}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/92 hover:bg-white border border-neutral-200/80 shadow-md flex items-center justify-center text-[#2E3138] hover:text-[#E21B70] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                {/* Indicator Dots */}
                <div
                  className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/88 backdrop-blur-xs border border-neutral-200/70 shadow-xs"
                  data-testid="custom-banner-dots"
                >
                  {filteredSlides.slice(0, 12).map((s, idx) => {
                    const isSelected = safeIndex === idx || (idx === 11 && safeIndex >= 11);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-testid={`custom-banner-dot-${idx}`}
                        aria-label={`Go to slide ${idx + 1}`}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setActiveIndex(idx);
                        }}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          isSelected
                            ? 'w-4 bg-[#E21B70]'
                            : 'w-1.5 bg-neutral-300 hover:bg-neutral-400'
                        }`}
                      />
                    );
                  })}
                </div>
                {/* Auto-Slide Progress Bar */}
                {!paused && !editorOpen && confirmDeleteId === null && (
                  <div className="absolute bottom-0 inset-x-0 h-[2.5px] bg-neutral-200/50 z-20 pointer-events-none">
                    <div
                      key={`${filterTab}-${safeIndex}`}
                      className="h-full bg-gradient-to-r from-[#E21B70] via-amber-400 to-emerald-500 banner-progress-bar"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}
        </div>
      </div>

      <BannerEditorModal
        open={editorOpen}
        lang={lang}
        initialBanner={editingBanner}
        saving={saving}
        onClose={() => {
          setEditorOpen(false);
          setEditingBanner(null);
        }}
        onSave={handleSaveBanner}
      />
    </section>
  );
}
