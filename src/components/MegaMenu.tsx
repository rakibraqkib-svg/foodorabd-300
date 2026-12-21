import React, { useEffect } from 'react';
import {
  ArrowRight,
  Award,
  Bike,
  Check,
  ChevronRight,
  Copy,
  Flame,
  LocateFixed,
  MapPin,
  MessageCircle,
  PlayCircle,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Utensils,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type { BangladeshAreaPreset } from '../lib/i18n';
import {
  formatMegaMenuCountLabel,
  type CuisineMenuSummary,
  type MegaMenuQuickPick,
  type MegaMenuQuickPickId,
} from '../lib/mega-menu-logic';
import type { Lang } from '../types/marketplace';

interface MegaMenuSharedProps {
  lang: Lang;
  accentColor: string;
  cuisines: CuisineMenuSummary[];
  quickPicks: MegaMenuQuickPick[];
  featuredAreas: BangladeshAreaPreset[];
  selectedCuisine: string;
  selectedAreaName: string;
  fulfillmentTab: 'delivery' | 'pickup' | 'shops';
  onlyDiscount: boolean;
  onlyFreeFirst: boolean;
  sortBy: 'relevance' | 'rating' | 'fastest' | 'lowFee';
  priceTierFilter: string;
  totalRestaurantsCount: number;
  promoCode?: string;
  copiedPromo?: boolean;
  onCopyPromo?: () => void;
  onSelectCuisine: (cuisineId: string) => void;
  onSelectQuickPick: (pickId: MegaMenuQuickPickId) => void;
  onSelectArea: (area: BangladeshAreaPreset) => void;
  onOpenAllAreasModal: () => void;
  onOpenPartnerPortal: () => void;
  onOpenRiderPortal: () => void;
  onOpenTrackOrder: () => void;
  onOpenCustomerOrders: () => void;
  onOpenLiveSupport: () => void;
  onOpenVideoGuide?: () => void;
  onSwitchFulfillment?: (tab: 'delivery' | 'pickup' | 'shops') => void;
  onClose: () => void;
}

function getQuickPickIcon(id: MegaMenuQuickPickId) {
  switch (id) {
    case 'all_deals':
      return <Flame className="w-4 h-4 text-[#E21B70] shrink-0" />;
    case 'free_delivery':
      return <Bike className="w-4 h-4 text-emerald-600 shrink-0" />;
    case 'top_rated':
      return <Award className="w-4 h-4 text-amber-500 shrink-0" />;
    case 'fastest_delivery':
      return <Zap className="w-4 h-4 text-sky-600 shrink-0" />;
    case 'budget_friendly':
      return <Wallet className="w-4 h-4 text-violet-600 shrink-0" />;
    case 'pickup_mode':
      return <ShoppingBag className="w-4 h-4 text-[#E21B70] shrink-0" />;
  }
}

function isQuickPickActive(
  id: MegaMenuQuickPickId,
  state: {
    onlyDiscount: boolean;
    onlyFreeFirst: boolean;
    sortBy: 'relevance' | 'rating' | 'fastest' | 'lowFee';
    priceTierFilter: string;
    fulfillmentTab: 'delivery' | 'pickup' | 'shops';
  }
): boolean {
  switch (id) {
    case 'all_deals':
      return state.onlyDiscount;
    case 'free_delivery':
      return state.onlyFreeFirst || state.sortBy === 'lowFee';
    case 'top_rated':
      return state.sortBy === 'rating';
    case 'fastest_delivery':
      return state.sortBy === 'fastest';
    case 'budget_friendly':
      return state.priceTierFilter === '৳';
    case 'pickup_mode':
      return state.fulfillmentTab === 'pickup';
  }
}

export function DesktopMegaMenuPanel(
  props: MegaMenuSharedProps & {
    open: boolean;
  }
) {
  const {
    open,
    lang,
    accentColor,
    cuisines,
    quickPicks,
    featuredAreas,
    selectedCuisine,
    selectedAreaName,
    fulfillmentTab,
    onlyDiscount,
    onlyFreeFirst,
    sortBy,
    priceTierFilter,
    totalRestaurantsCount,
    promoCode,
    copiedPromo,
    onCopyPromo,
    onSelectCuisine,
    onSelectQuickPick,
    onSelectArea,
    onOpenAllAreasModal,
    onOpenPartnerPortal,
    onOpenRiderPortal,
    onOpenTrackOrder,
    onOpenCustomerOrders,
    onOpenLiveSupport,
    onOpenVideoGuide,
    onClose,
  } = props;

  if (!open) return null;

  return (
    <div
      id="foodron-desktop-mega-menu"
      role="region"
      aria-label={lang === 'bn' ? 'এক্সপ্লোর মেগা মেনু' : 'Explore Mega Menu'}
      data-testid="desktop-mega-menu-panel"
      className="hidden lg:block absolute inset-x-0 top-full z-50 px-6 pt-1.5"
    >
      <div className="max-w-[1360px] mx-auto bg-white rounded-2xl border border-neutral-200 shadow-[0_24px_60px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="grid grid-cols-12 gap-6 p-6 max-h-[calc(100vh-145px)] overflow-y-auto">
          {/* Column 1-5: Cuisines */}
          <div className="col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <Utensils className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>{lang === 'bn' ? 'জনপ্রিয় কুইজিন' : 'Popular Cuisines'}</span>
              </h3>
              <button
                type="button"
                data-testid="mega-menu-all-cuisines"
                onClick={() => {
                  onSelectCuisine('All');
                  onClose();
                }}
                className="text-xs font-bold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                style={{ color: accentColor }}
              >
                <span>
                  {lang === 'bn'
                    ? `সব রেস্টুরেন্ট (${totalRestaurantsCount})`
                    : `All Kitchens (${totalRestaurantsCount})`}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {cuisines.map((c) => {
                const active = selectedCuisine === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`mega-cuisine-${c.id.toLowerCase()}`}
                    onClick={() => {
                      onSelectCuisine(c.id);
                      onClose();
                    }}
                    className={`flex items-center gap-3 p-2 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-[#FFF0F6] border-[#E21B70]/40 text-[#2E3138]'
                        : 'bg-white border-transparent hover:bg-neutral-50 hover:border-neutral-200 text-[#2E3138]'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-gradient-to-br from-[#FFF0F6] to-neutral-100 shrink-0 border border-neutral-100">
                      <img
                        src={c.img}
                        alt={c.labelEn}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[13px] font-bold truncate ${
                          active ? 'text-[#E21B70]' : 'text-[#2E3138]'
                        }`}
                      >
                        {lang === 'bn' ? c.labelBn : c.labelEn}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate tabular-nums">
                        {formatMegaMenuCountLabel(c.restaurantCount, c.productCount, lang)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Column 6-8: Quick Picks & Offers */}
          <div className="col-span-3 border-l border-neutral-100 pl-6 space-y-3">
            <div className="pb-2 border-b border-neutral-100">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>{lang === 'bn' ? 'স্মার্ট পিক ও অফার' : 'Quick Picks & Deals'}</span>
              </h3>
            </div>

            <div className="space-y-1">
              {quickPicks.map((pick) => {
                const active = isQuickPickActive(pick.id, {
                  onlyDiscount,
                  onlyFreeFirst,
                  sortBy,
                  priceTierFilter,
                  fulfillmentTab,
                });
                return (
                  <button
                    key={pick.id}
                    type="button"
                    data-testid={`mega-pick-${pick.id}`}
                    onClick={() => {
                      onSelectQuickPick(pick.id);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-[#FFF0F6] border-[#E21B70]/40'
                        : 'border-transparent hover:bg-neutral-50 hover:border-neutral-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5">{getQuickPickIcon(pick.id)}</span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold truncate ${
                            active ? 'text-[#E21B70]' : 'text-[#2E3138]'
                          }`}
                        >
                          {lang === 'bn' ? pick.titleBn : pick.titleEn}
                        </p>
                        <p className="text-[11px] text-neutral-500 truncate">
                          {lang === 'bn' ? pick.subtitleBn : pick.subtitleEn}
                        </p>
                      </div>
                    </div>
                    {typeof pick.count === 'number' && (
                      <span className="text-[11px] font-bold text-neutral-400 tabular-nums shrink-0">
                        {pick.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Column 9-10: Delivery Areas */}
          <div className="col-span-2 border-l border-neutral-100 pl-6 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="pb-2 border-b border-neutral-100">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{lang === 'bn' ? 'জনপ্রিয় এলাকা' : 'Delivery Areas'}</span>
                </h3>
              </div>

              <div className="space-y-1">
                {featuredAreas.map((area) => {
                  const active = selectedAreaName === area.name;
                  return (
                    <button
                      key={area.name}
                      type="button"
                      data-testid={`mega-area-${area.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      onClick={() => {
                        onSelectArea(area);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                        active
                          ? 'bg-[#FFF0F6] text-[#E21B70] font-bold'
                          : 'text-[#2E3138] hover:bg-neutral-50 font-medium'
                      }`}
                    >
                      <span className="truncate">{lang === 'bn' ? area.nameBn : area.name}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0 text-[#E21B70]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-testid="mega-open-all-areas-btn"
              onClick={() => {
                onClose();
                onOpenAllAreasModal();
              }}
              className="pt-2 border-t border-neutral-100 text-xs font-bold hover:underline inline-flex items-center gap-1 text-left"
              style={{ color: accentColor }}
            >
              <span>{lang === 'bn' ? 'সব এলাকা ও ম্যাপ' : 'All Areas & Map'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          {/* Column 11-12: Portals & Help */}
          <div className="col-span-2 border-l border-neutral-100 pl-6 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="pb-2 border-b border-neutral-100">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{lang === 'bn' ? 'পোর্টাল ও সহায়তা' : 'Portals & Help'}</span>
                </h3>
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  data-testid="mega-portal-partner"
                  onClick={() => {
                    onClose();
                    onOpenPartnerPortal();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-neutral-50 text-left text-xs font-semibold text-[#2E3138] transition-colors"
                >
                  <Store className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'রেস্টুরেন্ট পার্টনার' : 'List Restaurant'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="mega-portal-rider"
                  onClick={() => {
                    onClose();
                    onOpenRiderPortal();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-neutral-50 text-left text-xs font-semibold text-[#2E3138] transition-colors"
                >
                  <Bike className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'রাইডার জব / পোর্টাল' : 'Join as Rider'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="mega-portal-track"
                  onClick={() => {
                    onClose();
                    onOpenTrackOrder();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-neutral-50 text-left text-xs font-semibold text-[#2E3138] transition-colors"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'লাইভ অর্ডার ট্র্যাক' : 'Track Live Order'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="mega-portal-orders"
                  onClick={() => {
                    onClose();
                    onOpenCustomerOrders();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-neutral-50 text-left text-xs font-semibold text-[#2E3138] transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'আমার অর্ডার' : 'My Orders'}
                  </span>
                </button>
                {onOpenVideoGuide && (
                  <button
                    type="button"
                    data-testid="mega-portal-video-guide"
                    onClick={() => {
                      onClose();
                      onOpenVideoGuide();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FFF0F6] text-left text-xs font-bold text-[#2E3138] hover:text-[#E21B70] transition-colors"
                  >
                    <PlayCircle className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                    <span className="truncate">
                      {lang === 'bn' ? 'ভিডিও গাইড (বাংলা / EN)' : 'Video Guide (EN / বাংলা)'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="mega-portal-support"
                  onClick={() => {
                    onClose();
                    onOpenLiveSupport();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FFF0F6] text-left text-xs font-bold text-[#E21B70] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'লাইভ সাপোর্ট ও গাইড' : 'Live Help & Guide'}
                  </span>
                </button>
              </div>
            </div>

            {promoCode && onCopyPromo && (
              <div className="rounded-xl bg-[#FFF0F6] border border-[#FBCFE8] p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-[#E21B70] flex items-center gap-1">
                    <Tag className="w-3 h-3 shrink-0" />
                    <span>{lang === 'bn' ? 'প্রোমো কোড' : 'Promo Code'}</span>
                  </p>
                  <p className="text-xs font-extrabold text-[#2E3138] font-mono-nums truncate">
                    {promoCode}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Copy promo code ${promoCode}`}
                  onClick={onCopyPromo}
                  className="p-1.5 rounded-lg bg-white border border-[#E21B70]/25 text-[#E21B70] hover:bg-[#E21B70] hover:text-white transition-colors shrink-0"
                >
                  {copiedPromo ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MobileMegaMenuDrawer(
  props: MegaMenuSharedProps & {
    open: boolean;
  }
) {
  const {
    open,
    lang,
    accentColor,
    cuisines,
    quickPicks,
    featuredAreas,
    selectedCuisine,
    selectedAreaName,
    fulfillmentTab,
    onlyDiscount,
    onlyFreeFirst,
    sortBy,
    priceTierFilter,
    totalRestaurantsCount,
    onSelectCuisine,
    onSelectQuickPick,
    onSelectArea,
    onOpenAllAreasModal,
    onOpenPartnerPortal,
    onOpenRiderPortal,
    onOpenTrackOrder,
    onOpenCustomerOrders,
    onOpenLiveSupport,
    onOpenVideoGuide,
    onSwitchFulfillment,
    onClose,
  } = props;

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'মোবাইল ব্রাউজ মেনু' : 'Mobile Browse Menu'}
      data-testid="mobile-mega-menu-drawer"
      className="fixed inset-0 z-50 lg:hidden flex flex-col bg-white overflow-hidden"
    >
      {/* Drawer Header */}
      <div className="px-4 h-14 border-b border-neutral-200 flex items-center justify-between gap-3 shrink-0 bg-white">
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-[#2E3138] truncate">
            {lang === 'bn' ? 'ফুডরন এক্সপ্লোর মেনু' : 'Explore Foodron'}
          </p>
          <p className="text-[11px] text-neutral-500 truncate">
            {selectedAreaName} · {totalRestaurantsCount}{' '}
            {lang === 'bn' ? 'টি রেস্টুরেন্ট' : 'restaurants'}
          </p>
        </div>
        <button
          type="button"
          data-testid="mobile-mega-menu-close"
          aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
          onClick={onClose}
          className="w-11 h-11 rounded-xl border border-neutral-200 flex items-center justify-center text-[#2E3138] hover:border-[#E21B70] shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-6 pb-16">
        {/* Fulfillment Switcher */}
        {onSwitchFulfillment && (
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-100 border border-neutral-200">
            <button
              type="button"
              onClick={() => {
                onSwitchFulfillment('delivery');
                onClose();
              }}
              style={fulfillmentTab === 'delivery' ? { backgroundColor: accentColor } : undefined}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                fulfillmentTab === 'delivery' ? 'text-white shadow-xs' : 'text-neutral-700'
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ডেলিভারি' : 'Delivery'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSwitchFulfillment('pickup');
                onClose();
              }}
              style={fulfillmentTab === 'pickup' ? { backgroundColor: accentColor } : undefined}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                fulfillmentTab === 'pickup' ? 'text-white shadow-xs' : 'text-neutral-700'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'পিক আপ' : 'Pickup'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSwitchFulfillment('shops');
                onClose();
              }}
              style={fulfillmentTab === 'shops' ? { backgroundColor: accentColor } : undefined}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                fulfillmentTab === 'shops' ? 'text-white shadow-xs' : 'text-neutral-700'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'শপস' : 'Shops'}</span>
            </button>
          </div>
        )}

        {/* Cuisines */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              {lang === 'bn' ? 'কুইজিন অনুযায়ী খুঁজুন' : 'Browse by Cuisine'}
            </h3>
            <button
              type="button"
              onClick={() => {
                onSelectCuisine('All');
                onClose();
              }}
              className="text-xs font-bold"
              style={{ color: accentColor }}
            >
              {lang === 'bn' ? 'সবগুলো' : 'View All'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {cuisines.map((c) => {
              const active = selectedCuisine === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`mobile-mega-cuisine-${c.id.toLowerCase()}`}
                  onClick={() => {
                    onSelectCuisine(c.id);
                    onClose();
                  }}
                  className={`min-h-[52px] flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-[#FFF0F6] border-[#E21B70]/45'
                      : 'bg-white border-neutral-200 hover:border-[#E21B70]/40'
                  }`}
                >
                  <img
                    src={c.img}
                    alt={c.labelEn}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover shrink-0 bg-neutral-100"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold truncate ${
                        active ? 'text-[#E21B70]' : 'text-[#2E3138]'
                      }`}
                    >
                      {lang === 'bn' ? c.labelBn : c.labelEn}
                    </p>
                    <p className="text-[10px] text-neutral-500 truncate tabular-nums">
                      {c.restaurantCount}{' '}
                      {lang === 'bn'
                        ? 'স্টোর'
                        : c.restaurantCount === 1
                        ? 'store'
                        : 'stores'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Quick Picks */}
        <section className="space-y-2.5 pt-2 border-t border-neutral-100">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
            {lang === 'bn' ? 'স্মার্ট পিক ও অফার' : 'Quick Picks & Deals'}
          </h3>
          <div className="space-y-1.5">
            {quickPicks.map((pick) => {
              const active = isQuickPickActive(pick.id, {
                onlyDiscount,
                onlyFreeFirst,
                sortBy,
                priceTierFilter,
                fulfillmentTab,
              });
              return (
                <button
                  key={pick.id}
                  type="button"
                  onClick={() => {
                    onSelectQuickPick(pick.id);
                    onClose();
                  }}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left ${
                    active
                      ? 'bg-[#FFF0F6] border-[#E21B70]/45'
                      : 'bg-white border-neutral-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {getQuickPickIcon(pick.id)}
                    <span className="text-xs font-bold text-[#2E3138] truncate">
                      {lang === 'bn' ? pick.titleBn : pick.titleEn}
                    </span>
                  </span>
                  {typeof pick.count === 'number' && (
                    <span className="text-xs font-bold text-neutral-400 tabular-nums shrink-0">
                      {pick.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Delivery Areas */}
        <section className="space-y-2.5 pt-2 border-t border-neutral-100">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              {lang === 'bn' ? 'জনপ্রিয় এলাকা' : 'Delivery Areas'}
            </h3>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAllAreasModal();
              }}
              className="text-xs font-bold"
              style={{ color: accentColor }}
            >
              {lang === 'bn' ? 'ম্যাপে সব দেখুন' : 'All & Map'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {featuredAreas.map((area) => {
              const active = selectedAreaName === area.name;
              return (
                <button
                  key={area.name}
                  type="button"
                  onClick={() => {
                    onSelectArea(area);
                    onClose();
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-1.5 ${
                    active
                      ? 'bg-[#FFF0F6] border-[#E21B70]/45 text-[#E21B70]'
                      : 'bg-white border-neutral-200 text-[#2E3138]'
                  }`}
                >
                  <span className="truncate">{lang === 'bn' ? area.nameBn : area.name}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Portals & Support */}
        <section className="space-y-2.5 pt-2 border-t border-neutral-100">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
            {lang === 'bn' ? 'পোর্টাল ও সাপোর্ট' : 'Portals & Support'}
          </h3>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPartnerPortal();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-neutral-200 flex items-center justify-between text-xs font-bold text-[#2E3138]"
            >
              <span className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#E21B70]" />
                <span>{lang === 'bn' ? 'রেস্টুরেন্ট পার্টনার হোন' : 'Become a Restaurant Partner'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRiderPortal();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-neutral-200 flex items-center justify-between text-xs font-bold text-[#2E3138]"
            >
              <span className="flex items-center gap-2">
                <Bike className="w-4 h-4 text-emerald-600" />
                <span>{lang === 'bn' ? 'রাইডার হিসেবে যোগ দিন' : 'Join as Rider (Job)'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTrackOrder();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-neutral-200 flex items-center justify-between text-xs font-bold text-[#2E3138]"
            >
              <span className="flex items-center gap-2">
                <LocateFixed className="w-4 h-4 text-sky-600" />
                <span>{lang === 'bn' ? 'রাইডার ও অর্ডার ট্র্যাক' : 'Track Live Order'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCustomerOrders();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-neutral-200 flex items-center justify-between text-xs font-bold text-[#2E3138]"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-neutral-700" />
                <span>{lang === 'bn' ? 'আমার অর্ডার' : 'My Orders'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
            </button>
            {onOpenVideoGuide && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVideoGuide();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E21B70]/30 bg-white flex items-center justify-between text-xs font-bold text-[#2E3138]"
              >
                <span className="flex items-center gap-2">
                  <PlayCircle className="w-4 h-4 text-[#E21B70]" />
                  <span>{lang === 'bn' ? 'ভিডিও গাইড (বাংলা / EN)' : 'Video Guide (EN / বাংলা)'}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLiveSupport();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FFF0F6] border border-[#E21B70]/35 flex items-center justify-between text-xs font-bold text-[#E21B70]"
            >
              <span className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4" />
                <span>{lang === 'bn' ? 'লাইভ সাপোর্ট ও ইউজার গাইড' : 'Live Help & User Guide'}</span>
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
