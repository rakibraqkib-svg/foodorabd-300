import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Percent,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
} from 'lucide-react';
import type { Lang, StorefrontProduct } from '../types/marketplace';
import { formatBdt } from '../lib/marketplace-logic';
import type { SidebarOfferSlide } from '../lib/sidebar-offers';
import { formatOfferRemainingTime } from '../lib/offer-countdown';
import heroE21b70Feast from '../assets/images/hero_e21b70_feast_1794846866285.jpg';
import heroDhakaFeast from '../assets/images/hero_dhaka_feast_1794831374659.jpg';
import cycleRiderHero from '../assets/images/dhaka_cycle_rider_hero_1797672968286.jpg';

function getCouponBackgroundImage(code?: string, index = 0): string {
  const upper = (code || '').toUpperCase();
  if (upper.includes('FREE') || upper.includes('DEL')) return cycleRiderHero;
  if (upper.includes('50') || upper.includes('FIRST')) return heroE21b70Feast;
  if (upper.includes('DHAKA') || upper.includes('15')) return heroDhakaFeast;
  const pool = [heroDhakaFeast, cycleRiderHero, heroE21b70Feast];
  return pool[index % pool.length];
}

interface SidebarOfferSliderProps {
  offers: SidebarOfferSlide[];
  lang: Lang;
  accentColor?: string;
  copiedCode: string | null;
  onCopyCode: (code: string) => void;
  onOpenRestaurant: (slug: string) => void;
  onQuickAddProduct: (product: StorefrontProduct) => void;
  onFilterDeals: () => void;
}

export function SidebarOfferSlider({
  offers,
  lang,
  accentColor = '#E21B70',
  copiedCode,
  onCopyCode,
  onOpenRestaurant,
  onQuickAddProduct,
  onFilterDeals,
}: SidebarOfferSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (offers.length === 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [offers.length]);

  const visibleOffers = offers.filter(
    (offer) => !offer.isExplicitExpiry || offer.endsAtMs > nowMs
  );
  const count = visibleOffers.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  const isBn = lang === 'bn';
  const current = visibleOffers[safeIndex];
  const pd = current.priceDetails;
  const remaining = formatOfferRemainingTime(current.endsAtMs, nowMs, lang, current.timeSource);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  return (
    <section
      data-testid="sidebar-offer-slider"
      aria-label={isBn ? 'চলমান অফার স্লাইডার' : 'Available offers slider'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="rounded-2xl bg-white live-offer-dual-glow"
    >
      {/* Compact Header */}
      <div className="px-3.5 py-2.5 border-b border-neutral-100 rounded-t-2xl flex items-center justify-between gap-2 bg-[#FFF7FA]/85">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
          <h3 className="text-xs font-extrabold text-[#2E3138] truncate">
            {isBn ? 'চলমান অফার' : 'Live Offers'}
          </h3>
          <span className="text-[10px] font-bold text-[#E21B70] tabular-nums">
            ({safeIndex + 1}/{count})
          </span>
        </div>
        {count > 1 && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="sidebar-offer-prev"
              onClick={goPrev}
              aria-label={isBn ? 'আগের অফার' : 'Previous offer'}
              className="w-6 h-6 rounded-lg border border-[#F8BBD0] bg-white hover:bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="sidebar-offer-next"
              onClick={goNext}
              aria-label={isBn ? 'পরের অফার' : 'Next offer'}
              className="w-6 h-6 rounded-lg border border-[#F8BBD0] bg-white hover:bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Active Offer Slide */}
      <div key={current.id} className="p-3 space-y-2.5">
        {current.kind === 'coupon' ? (
          <div className="relative rounded-xl text-white p-3 space-y-2 live-offer-dual-glow-sm">
            <div className="absolute inset-0 rounded-xl overflow-hidden">
              <img
                src={getCouponBackgroundImage(current.couponCode, safeIndex)}
                alt={current.title}
                className="w-full h-full object-cover"
              />
              <div
                style={{
                  background: `linear-gradient(135deg, ${accentColor}E0 0%, #2B1320B8 58%, #1E0D16E6 100%)`,
                }}
                className="absolute inset-0"
              />
            </div>
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/95">
                  <Tag className="w-3 h-3" />
                  {isBn ? 'প্রোমো ভাউচার' : 'Promo Voucher'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white/25 backdrop-blur-xs text-[10px] font-extrabold tabular-nums">
                  {current.badgeText}
                </span>
              </div>
              <div>
                <p className="text-lg font-extrabold leading-tight tabular-nums drop-shadow-xs">
                  {pd.primaryLabel}
                </p>
                <p className="text-[11px] font-medium text-white/95 line-clamp-1 mt-0.5">
                  {current.title}
                </p>
              </div>
              {current.couponCode && (
                <div className="flex items-center justify-between gap-2 bg-white text-[#2E3138] rounded-lg px-2.5 py-1.5 shadow-xs">
                  <span className="text-xs font-extrabold font-mono-nums tracking-wide truncate">
                    {current.couponCode}
                  </span>
                  <button
                    type="button"
                    data-testid="sidebar-offer-copy"
                    onClick={() => onCopyCode(current.couponCode!)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[#E21B70] hover:opacity-80 shrink-0"
                  >
                    {copiedCode === current.couponCode ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{isBn ? 'কপি' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{isBn ? 'কপি' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="relative aspect-[16/9] rounded-xl bg-neutral-100 live-offer-dual-glow-sm">
            <div className="absolute inset-0 rounded-xl overflow-hidden">
              {current.imageUrl && (
                <img
                  src={current.imageUrl}
                  alt={current.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackApplied && current.fallbackImageUrl) {
                      img.dataset.fallbackApplied = '1';
                      img.src = current.fallbackImageUrl;
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
            </div>
            <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md bg-[#E21B70] text-white text-[10px] font-extrabold tabular-nums live-offer-dual-glow-pill">
              {current.badgeText}
            </span>
            <span className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded-md bg-black/55 text-white text-[10px] font-semibold inline-flex items-center gap-1">
              {current.kind === 'product' ? (
                <>
                  <ShoppingBag className="w-2.5 h-2.5" />
                  <span>{isBn ? 'ডিশ অফার' : 'Dish'}</span>
                </>
              ) : (
                <>
                  <Store className="w-2.5 h-2.5" />
                  <span>{isBn ? 'স্টোর অফার' : 'Store'}</span>
                </>
              )}
            </span>
            <div className="absolute bottom-2 left-2.5 right-2.5 z-10 text-white">
              <p className="text-xs font-extrabold leading-snug line-clamp-1">{current.title}</p>
              <p className="text-[10px] text-white/85 line-clamp-1">{current.subtitle}</p>
            </div>
          </div>
        )}

        {/* Offer Price Details Box */}
        <div
          data-testid="sidebar-offer-price-details"
          className="rounded-xl bg-neutral-50 border border-neutral-200/80 p-2.5 space-y-1.5 text-[11px]"
        >
          <div
            data-testid="sidebar-offer-time-left"
            className="offer-time-color-effect flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-shadow"
          >
            <span className="inline-flex items-center gap-1 text-[#2E3138] font-semibold whitespace-nowrap">
              <Clock className="w-3 h-3 shrink-0 offer-time-color-icon" />
              <span>{remaining.labelText}</span>
            </span>
            <span className="font-extrabold font-mono-nums tabular-nums whitespace-nowrap offer-time-color-value">
              {remaining.compactText}
            </span>
          </div>
          {current.kind === 'product' && pd.originalPrice !== undefined && pd.offerPrice !== undefined ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-neutral-500 font-medium">
                  {isBn ? 'অফার মূল্য' : 'Offer Price'}
                </span>
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-[11px] text-neutral-400 line-through">
                    {formatBdt(pd.originalPrice, lang)}
                  </span>
                  <span className="text-sm font-extrabold text-[#E21B70]">
                    {formatBdt(pd.offerPrice, lang)}
                  </span>
                </div>
              </div>
              {pd.savingsAmount !== undefined && pd.savingsAmount > 0 && (
                <div className="flex items-center justify-between gap-2 text-emerald-700 font-bold">
                  <span className="inline-flex items-center gap-1">
                    <Percent className="w-3 h-3" />
                    {isBn ? 'সাশ্রয়' : 'You Save'}
                  </span>
                  <span className="tabular-nums">
                    {formatBdt(pd.savingsAmount, lang)} ({pd.savingsPct}%)
                  </span>
                </div>
              )}
              {pd.minOrder !== undefined && (
                <div className="flex items-center justify-between gap-2 text-neutral-500">
                  <span>{isBn ? 'সর্বনিম্ন অর্ডার' : 'Min Order'}</span>
                  <span className="font-semibold text-[#2E3138] tabular-nums">
                    {formatBdt(pd.minOrder, lang)}
                  </span>
                </div>
              )}
            </>
          ) : (
            <>
              {pd.minOrder !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">{isBn ? 'সর্বনিম্ন অর্ডার' : 'Min Order'}</span>
                  <span className="font-bold text-[#2E3138] tabular-nums">
                    {formatBdt(pd.minOrder, lang)}
                  </span>
                </div>
              )}
              {pd.maxDiscount !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">{isBn ? 'সর্বোচ্চ ছাড়' : 'Max Discount'}</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatBdt(pd.maxDiscount, lang)}
                  </span>
                </div>
              )}
              {pd.deliveryFee !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">{isBn ? 'ডেলিভারি ফি' : 'Delivery Fee'}</span>
                  <span
                    className={`font-bold tabular-nums ${
                      pd.deliveryFee === 0 ? 'text-emerald-700' : 'text-[#2E3138]'
                    }`}
                  >
                    {pd.deliveryFee === 0
                      ? isBn
                        ? '৳০ (ফ্রি)'
                        : '৳0 (Free)'
                      : formatBdt(pd.deliveryFee, lang)}
                  </span>
                </div>
              )}
              {pd.exampleOriginal !== undefined && pd.examplePayable !== undefined && (
                <div className="pt-1 border-t border-neutral-200/80 flex items-center justify-between gap-2">
                  <span className="text-neutral-500">
                    {isBn ? 'উদাহরণ বিল' : 'Est. Bill'}
                  </span>
                  <span className="tabular-nums font-bold">
                    <span className="text-neutral-400 line-through mr-1 font-medium">
                      {formatBdt(pd.exampleOriginal, lang)}
                    </span>
                    <span className="text-[#E21B70]">{formatBdt(pd.examplePayable, lang)}</span>
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-1.5">
          {current.kind === 'product' && current.product ? (
            <>
              <button
                type="button"
                onClick={() => onQuickAddProduct(current.product!)}
                className="flex-1 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-[11px] font-bold transition-colors"
              >
                {isBn ? 'কার্টে যোগ করুন' : 'Add Deal'}
              </button>
              {current.restaurantSlug && (
                <button
                  type="button"
                  onClick={() => onOpenRestaurant(current.restaurantSlug!)}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-[#2E3138] hover:text-[#E21B70] text-[11px] font-bold transition-colors"
                >
                  {isBn ? 'স্টোর' : 'Store'}
                </button>
              )}
            </>
          ) : current.restaurantSlug ? (
            <button
              type="button"
              onClick={() => onOpenRestaurant(current.restaurantSlug!)}
              className="w-full py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-[11px] font-bold transition-colors"
            >
              {isBn ? 'অফার স্টোরে যান' : 'Order From Store'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onFilterDeals}
              className="w-full py-1.5 rounded-lg bg-[#FFF0F6] hover:bg-[#E21B70] border border-[#F8BBD0] text-[#E21B70] hover:text-white text-[11px] font-bold transition-colors"
            >
              {isBn ? 'সব অফার দেখুন' : 'Browse All Deals'}
            </button>
          )}
        </div>

        {/* Progress Dots */}
        {count > 1 && (
          <div className="flex items-center justify-center gap-1 pt-0.5">
            {visibleOffers.slice(0, 10).map((offer, idx) => {
              const isSelected = safeIndex === idx || (idx === 9 && safeIndex >= 9);
              return (
                <button
                  key={offer.id}
                  type="button"
                  aria-label={`${isBn ? 'অফার' : 'Offer'} ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    isSelected ? 'w-4 bg-[#E21B70]' : 'w-1.5 bg-neutral-300 hover:bg-neutral-400'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
