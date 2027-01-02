import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Heart,
  Info,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Star,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { RestaurantLogoBadge } from './RestaurantLogoBadge';
import {
  computeRestaurantLiveStatus,
  FOODRON_MENU_VERIFIED_DATE,
} from '../lib/foodron-directory-logic';
import {
  getStoreEntityCopy,
  normalizeStoreType,
} from '../lib/foodron-shops-logic';
import {
  calculateCartItemUnitPrice,
  calculateCartSubtotal,
  formatBdt,
  formatDurationEstimate,
  type CartAddon,
  type CartItemInput,
} from '../lib/marketplace-logic';
import { getProductStockDisplayMeta } from '../lib/product-stock-logic';
import { getDualGlowStyle } from '../lib/dual-glow';
import { DhakaMapPicker } from './DhakaMapPicker';
import { MobileCardSlider } from './MobileCardSlider';
import type { Coupon, FoodItem, Lang, Restaurant, ReviewItem } from '../types/marketplace';

interface ShopHorizontalShelfProps {
  ariaLabel: string;
  children: React.ReactNode;
}

function ShopHorizontalShelf({ ariaLabel, children }: ShopHorizontalShelfProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollBounds = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollBounds();
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => updateScrollBounds());
    ro.observe(el);
    return () => ro.disconnect();
  }, [children, updateScrollBounds]);

  const scrollByDir = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <div className="relative group/shelf">
      <div
        ref={scrollerRef}
        onScroll={updateScrollBounds}
        role="region"
        aria-label={ariaLabel}
        className="flex items-stretch gap-3 overflow-x-auto scroll-smooth snap-x pb-1 no-scrollbar"
      >
        {children}
      </div>
      {canScrollLeft && (
        <button
          type="button"
          aria-label={`Previous in ${ariaLabel}`}
          onClick={() => scrollByDir(-1)}
          className="hidden md:flex transition-opacity absolute left-1 top-[38%] -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-md items-center justify-center text-[#2E3138] hover:text-[#E21B70] cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      {canScrollRight && (
        <button
          type="button"
          aria-label={`Next in ${ariaLabel}`}
          onClick={() => scrollByDir(1)}
          className="hidden md:flex transition-opacity absolute right-1 top-[38%] -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-md items-center justify-center text-[#2E3138] hover:text-[#E21B70] cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

interface RestaurantDetailViewProps {
  restaurant: Restaurant;
  items: FoodItem[];
  reviews: ReviewItem[];
  lang: Lang;
  mapsApiKey: string;
  selectedArea?: { name: string; nameBn?: string; lat: number; lng: number };
  isFavorited: boolean;
  onToggleFavorite: (restaurantId: number) => void;
  onAddToCart: (item: CartItemInput) => void;
  cartItems?: CartItemInput[];
  cartRestaurant?: Restaurant | null;
  serviceFee?: number;
  coupons?: Coupon[];
  onCopyCoupon?: (code: string) => void;
  onUpdateCartQty?: (idx: number, delta: number) => void;
  onRemoveCartItem?: (idx: number) => void;
  onOpenCheckout?: () => void;
  onBack: () => void;
}

export function RestaurantDetailView({
  restaurant,
  items,
  reviews,
  lang,
  mapsApiKey,
  selectedArea,
  isFavorited,
  onToggleFavorite,
  onAddToCart,
  cartItems = [],
  cartRestaurant = null,
  serviceFee = 10,
  coupons = [],
  onCopyCoupon,
  onUpdateCartQty,
  onRemoveCartItem,
  onOpenCheckout,
  onBack,
}: RestaurantDetailViewProps) {
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeFood, setActiveFood] = useState<FoodItem | null>(null);
  const [shopInfoOpen, setShopInfoOpen] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const handleShareRestaurant = useCallback(async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/?restaurant=${encodeURIComponent(restaurant.slug)}`
        : `/?restaurant=${encodeURIComponent(restaurant.slug)}`;
    const shareTitle = lang === 'bn' ? restaurant.nameBn || restaurant.name : restaurant.name;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: shareTitle,
          text:
            lang === 'bn'
              ? `${shareTitle} — Foodron BD-তে মেনু দেখুন ও অর্ডার করুন`
              : `Order from ${shareTitle} on Foodron BD`,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // User dismissed native share or unsupported — fall through to clipboard copy
    }
    try {
      await navigator.clipboard?.writeText(shareUrl);
    } catch {
      // ignore clipboard errors
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2200);
  }, [lang, restaurant.name, restaurant.nameBn, restaurant.slug]);
  const [copiedVoucher, setCopiedVoucher] = useState<string | null>(null);
  const [routeSwapped, setRouteSwapped] = useState(false);

  // Customization modal state
  const [selectedVariation, setSelectedVariation] = useState<string>('');
  const [selectedAddons, setSelectedAddons] = useState<CartAddon[]>([]);
  const [qty, setQty] = useState(1);
  const [specialNote, setSpecialNote] = useState('');

  useEffect(() => {
    if (!shopInfoOpen && !activeFood) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeFood) setActiveFood(null);
        else if (shopInfoOpen) setShopInfoOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shopInfoOpen, activeFood]);

  const storeType = normalizeStoreType(restaurant.storeType);
  const isShop = storeType === 'shop';
  const storeCopy = getStoreEntityCopy(storeType, lang);
  const liveStatus = computeRestaurantLiveStatus(restaurant);
  const storeUnavailable = !liveStatus.canOrder;
  const verifiedRaw = restaurant.menuVerifiedAt || restaurant.lastSyncedAt || FOODRON_MENU_VERIFIED_DATE;
  const verifiedDateLabel = new Date(verifiedRaw).toLocaleDateString(
    lang === 'bn' ? 'bn-BD' : 'en-GB',
    { day: 'numeric', month: 'short', year: 'numeric' }
  );
  const unavailableBannerText = !liveStatus.orderingEnabled
    ? lang === 'bn'
      ? liveStatus.directoryNoticeBn
      : liveStatus.directoryNoticeEn
    : !liveStatus.isOpenNow
    ? lang === 'bn'
      ? `${restaurant.nameBn || restaurant.name} বর্তমানে ${liveStatus.labelBn}। খোলার সময়: ${restaurant.openingHours}।`
      : `${restaurant.name} is currently ${liveStatus.labelEn}. Opening hours: ${restaurant.openingHours}.`
    : null;

  const categories = useMemo(() => {
    const cats = Array.from(new Set(items.map((i) => i.category)));
    return ['All', ...cats];
  }, [items]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: items.length };
    for (const item of items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [items]);

  const cartEntryByFoodId = useMemo(() => {
    const map = new Map<number, { idx: number; qty: number; totalQty: number; canStepDirectly: boolean }>();
    if (cartRestaurant && cartRestaurant.id !== restaurant.id) return map;
    cartItems.forEach((ci, idx) => {
      if (ci.restaurantId !== restaurant.id) return;
      const existing = map.get(ci.foodItemId);
      if (existing) {
        existing.totalQty += ci.quantity;
        existing.canStepDirectly = false;
      } else {
        map.set(ci.foodItemId, {
          idx,
          qty: ci.quantity,
          totalQty: ci.quantity,
          canStepDirectly: true,
        });
      }
    });
    return map;
  }, [cartItems, cartRestaurant, restaurant.id]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (menuSearch.trim()) {
        const q = menuSearch.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.nameBn.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, selectedCategory, menuSearch]);

  const groupedSections = useMemo(() => {
    if (selectedCategory !== 'All' || menuSearch.trim()) {
      const catName =
        selectedCategory !== 'All'
          ? selectedCategory
          : storeCopy.matchingSearch;
      return filteredItems.length > 0 ? [{ category: catName, items: filteredItems }] : [];
    }
    const groups: Array<{ category: string; items: FoodItem[] }> = [];
    const popularItems = filteredItems.filter((i) => i.isPopular);
    if (popularItems.length > 0 && categories.length > 2) {
      groups.push({
        category: storeCopy.popularLabel,
        items: popularItems,
      });
    }
    const rawCats = categories.filter((c) => c !== 'All');
    for (const cat of rawCats) {
      const catItems = filteredItems.filter((i) => i.category === cat);
      if (catItems.length > 0) {
        groups.push({ category: cat, items: catItems });
      }
    }
    return groups;
  }, [filteredItems, selectedCategory, menuSearch, categories, lang]);

  const applicableVouchers = useMemo(
    () =>
      coupons.filter(
        (c) => c.isActive && (!c.restaurantId || c.restaurantId === restaurant.id)
      ),
    [coupons, restaurant.id]
  );

  const openFoodModal = (food: FoodItem) => {
    setActiveFood(food);
    setSelectedVariation(food.variationsJson?.[0]?.name || '');
    setSelectedAddons([]);
    setQty(1);
    setSpecialNote('');
  };

  const handleQuickPlusClick = (food: FoodItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const stockMeta = getProductStockDisplayMeta({
      inStock: food.inStock,
      isAvailable: food.isAvailable,
      stockQuantity: food.stockQuantity,
      stockUnit: food.stockUnit,
      unitMeasure: food.unitMeasure,
      productName: food.name,
      lang,
    });
    if (!stockMeta.isOrderable || storeUnavailable) return;
    const hasChoices =
      (food.variationsJson && food.variationsJson.length > 1) ||
      (food.addonsJson && food.addonsJson.length > 0);
    if (hasChoices) {
      openFoodModal(food);
      return;
    }
    onAddToCart({
      foodItemId: food.id,
      restaurantId: restaurant.id,
      name: food.name,
      nameBn: food.nameBn,
      imageUrl: food.imageUrl,
      basePrice: food.price,
      discountPrice: food.discountPrice,
      variationName: food.variationsJson?.[0]?.name || undefined,
      variationDelta: food.variationsJson?.[0]?.priceDelta || 0,
      addons: [],
      quantity: 1,
    });
  };

  const handleCardQtyDelta = (
    food: FoodItem,
    delta: -1 | 1,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const entry = cartEntryByFoodId.get(food.id);
    if (!entry) {
      if (delta === 1) handleQuickPlusClick(food, e);
      return;
    }
    if (!entry.canStepDirectly) {
      openFoodModal(food);
      return;
    }
    if (delta === -1) {
      if (entry.qty <= 1) {
        onRemoveCartItem?.(entry.idx);
      } else {
        onUpdateCartQty?.(entry.idx, -1);
      }
    } else {
      onUpdateCartQty?.(entry.idx, 1);
    }
  };

  const activeVariationDelta = useMemo(() => {
    if (!activeFood || !selectedVariation) return 0;
    return activeFood.variationsJson.find((v) => v.name === selectedVariation)?.priceDelta ?? 0;
  }, [activeFood, selectedVariation]);

  const modalUnitPrice = activeFood
    ? calculateCartItemUnitPrice({
        basePrice: activeFood.price,
        discountPrice: activeFood.discountPrice,
        variationDelta: activeVariationDelta,
        addons: selectedAddons,
      })
    : 0;

  const handleConfirmAdd = () => {
    if (!activeFood) return;
    onAddToCart({
      foodItemId: activeFood.id,
      restaurantId: restaurant.id,
      name: activeFood.name,
      nameBn: activeFood.nameBn,
      imageUrl: activeFood.imageUrl,
      basePrice: activeFood.price,
      discountPrice: activeFood.discountPrice,
      variationName: selectedVariation || undefined,
      variationDelta: activeVariationDelta,
      addons: selectedAddons,
      quantity: qty,
      specialInstructions: specialNote.trim() || undefined,
    });
    setActiveFood(null);
  };

  const handleCopyVoucher = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedVoucher(code);
    onCopyCoupon?.(code);
    window.setTimeout(() => {
      setCopiedVoucher((prev) => (prev === code ? null : prev));
    }, 2200);
  };

  // Cart sidebar calculations
  const cartSubtotal = calculateCartSubtotal(cartItems);
  const activeDeliveryFee = cartItems.length > 0 ? (cartRestaurant?.deliveryFee ?? restaurant.deliveryFee ?? 60) : 0;
  const activeServiceFee = cartItems.length > 0 ? serviceFee : 0;
  const cartGrandTotal = cartSubtotal + activeDeliveryFee + activeServiceFee;

  return (
    <div className="max-w-[1400px] mx-auto px-3.5 sm:px-6 pt-4 pb-24 lg:py-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-[#E21B70] mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{storeCopy.backLabel}</span>
      </button>

      {/* Top Store Banner (Shop mode matches Image 1 clean banner; Restaurant mode keeps Image 3 metadata card) */}
      {isShop ? (
        <div
          data-testid="shop-top-banner"
          className="relative h-36 sm:h-48 lg:h-52 rounded-2xl border border-neutral-200 shadow-[0_1px_4px_rgba(0,0,0,0.05)] overflow-hidden mb-5 bg-neutral-100"
        >
          <img
            src={restaurant.coverUrl}
            alt={restaurant.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
            <span
              data-testid="restaurant-live-status-badge"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold shadow-sm ${
                liveStatus.code === 'open_now'
                  ? 'bg-emerald-600 text-white'
                  : liveStatus.code === 'closed'
                  ? 'bg-neutral-900/90 text-white'
                  : 'bg-amber-600 text-white'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
              <span>{lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#2E3138] text-xs font-bold shadow-sm">
              {restaurant.area}
            </span>
          </div>
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              data-testid="share-restaurant-btn"
              onClick={() => void handleShareRestaurant()}
              aria-label={lang === 'bn' ? 'লিংক শেয়ার করুন' : 'Share link'}
              title={lang === 'bn' ? 'লিংক শেয়ার করুন' : 'Share link'}
              className={`p-2.5 rounded-full bg-white/95 shadow-md transition-colors cursor-pointer ${
                shareCopied
                  ? 'text-emerald-600'
                  : 'text-neutral-600 hover:text-[#E21B70]'
              }`}
            >
              {shareCopied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(restaurant.id)}
              aria-label={isFavorited ? 'Remove from favorites' : 'Save shop'}
              className={`p-2.5 rounded-full bg-white/95 shadow-md transition-colors cursor-pointer ${
                isFavorited ? 'text-[#E21B70]' : 'text-neutral-600 hover:text-[#E21B70]'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFavorited ? 'fill-[#E21B70]' : ''}`} />
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-[0_1px_4px_rgba(0,0,0,0.05)] overflow-hidden mb-6">
          <div className="relative h-40 sm:h-52 bg-neutral-100">
            <img
              src={restaurant.coverUrl}
              alt={restaurant.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />

            {/* Status & Favorite Overlays */}
            <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
              <span
                data-testid="restaurant-live-status-badge"
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold shadow-sm ${
                  liveStatus.code === 'open_now'
                    ? 'bg-emerald-600 text-white'
                    : liveStatus.code === 'closed'
                    ? 'bg-neutral-900/90 text-white'
                    : 'bg-amber-600 text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                <span>{lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#2E3138] text-xs font-bold shadow-sm">
                {restaurant.area}
              </span>
            </div>

            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                data-testid="share-restaurant-btn"
                onClick={() => void handleShareRestaurant()}
                aria-label={lang === 'bn' ? 'রেস্টুরেন্ট শেয়ার করুন' : 'Share restaurant'}
                title={lang === 'bn' ? 'রেস্টুরেন্ট শেয়ার করুন' : 'Share restaurant'}
                className={`p-2.5 rounded-full bg-white/95 shadow-md transition-colors cursor-pointer ${
                  shareCopied
                    ? 'text-emerald-600'
                    : 'text-neutral-600 hover:text-[#E21B70]'
                }`}
              >
                {shareCopied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorite(restaurant.id)}
                aria-label={isFavorited ? 'Remove from favorites' : 'Save restaurant'}
                className={`p-2.5 rounded-full bg-white/95 shadow-md transition-colors cursor-pointer ${
                  isFavorited ? 'text-[#E21B70]' : 'text-neutral-600 hover:text-[#E21B70]'
                }`}
              >
                <Heart className={`w-5 h-5 ${isFavorited ? 'fill-[#E21B70]' : ''}`} />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <RestaurantLogoBadge
                  slug={restaurant.slug}
                  name={restaurant.name}
                  logoUrl={restaurant.logoUrl}
                  sizeClassName="w-12 h-12 sm:w-14 sm:h-14"
                  className="border-neutral-200 shadow-xs"
                />
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-2xl font-extrabold text-[#2E3138] tracking-tight leading-tight line-clamp-2">
                    {lang === 'bn' ? restaurant.nameBn : restaurant.name}
                  </h1>
                  <p className="text-xs text-neutral-500 line-clamp-2 sm:truncate mt-0.5">
                    {restaurant.cuisine} · {restaurant.priceTier} · {restaurant.address}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1.5 text-xs sm:text-sm text-neutral-700 tabular-nums">
                <span className="inline-flex items-center gap-1 font-bold text-[#2E3138]">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  {restaurant.rating} ({restaurant.reviewCount.toLocaleString()}+)
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-neutral-500" />
                  {formatDurationEstimate(restaurant.deliveryTimeMin, lang)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {lang === 'bn' ? 'ডেলিভারি' : 'Delivery'}:{' '}
                  <strong className="text-[#E21B70]">{formatBdt(restaurant.deliveryFee, lang)}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {lang === 'bn' ? 'ন্যূনতম' : 'Min order'}: {formatBdt(restaurant.minOrder, lang)}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="restaurant-menu-verified-date"
                  className="text-xs text-neutral-500"
                >
                  {storeCopy.verifiedLabel} {verifiedDateLabel}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
              {/* Image 3: "Shop and fee information" button */}
              <button
                type="button"
                data-testid="shop-fee-info-btn"
                onClick={() => setShopInfoOpen(true)}
                className="w-full sm:w-auto justify-center inline-flex items-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl border border-neutral-300 bg-white hover:border-[#E21B70] hover:text-[#E21B70] text-xs font-bold text-[#2E3138] transition-colors shadow-2xs"
              >
                <Info className="w-4 h-4 text-[#E21B70]" />
                <span>{storeCopy.infoBtnLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {unavailableBannerText && (
        <div
          role="alert"
          data-testid="restaurant-unavailable-banner"
          className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 text-xs sm:text-sm"
        >
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">
              {!liveStatus.orderingEnabled
                ? lang === 'bn'
                  ? 'অনলাইন অর্ডারিং বর্তমানে বন্ধ'
                  : 'Ordering Currently Paused'
                : lang === 'bn'
                ? 'এই রেস্টুরেন্টটি এখন অর্ডার নিচ্ছে না'
                : `Restaurant ${liveStatus.labelEn}`}
            </p>
            <p className="text-amber-800">{unavailableBannerText}</p>
          </div>
        </div>
      )}

      {/* Image 3: 3-Column Store Layout (Left Categories | Center Menu & Vouchers | Right Sticky Cart) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Column 1: Left Sticky Categories Sidebar (Desktop; in Shop mode includes Shop Name + Shop and fee information card matching Image 1) */}
        <aside className="lg:col-span-2 lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-112px)] lg:overflow-y-auto sidebar-thin-scroll space-y-3">
          {isShop && (
            <div className="lg:hidden bg-white rounded-2xl border border-neutral-200 p-3.5 shadow-2xs flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-[#2E3138] truncate">
                  {lang === 'bn' ? restaurant.nameBn : restaurant.name}
                </h1>
                <p className="text-[11px] text-neutral-500 truncate">
                  {formatDurationEstimate(restaurant.deliveryTimeMin, lang)} ·{' '}
                  {formatBdt(restaurant.deliveryFee, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShopInfoOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] text-[11px] font-bold text-[#2E3138] shrink-0"
              >
                {storeCopy.infoBtnLabel}
              </button>
            </div>
          )}

          <div className="hidden lg:block bg-white rounded-2xl border border-neutral-200 p-3 shadow-2xs space-y-3">
            {isShop && (
              <div className="space-y-2 pb-3 border-b border-neutral-100">
                <h1 className="text-sm font-extrabold text-[#2E3138] leading-snug">
                  {lang === 'bn' ? restaurant.nameBn : restaurant.name}
                </h1>
                <button
                  type="button"
                  data-testid="shop-fee-info-btn"
                  onClick={() => setShopInfoOpen(true)}
                  className="w-full py-1.5 px-2.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] hover:text-[#E21B70] text-[11px] font-bold text-[#2E3138] text-center transition-colors cursor-pointer"
                >
                  {storeCopy.infoBtnLabel}
                </button>
              </div>
            )}

            <div className="space-y-1">
              <h2 className="px-2 py-1 text-xs font-extrabold text-[#2E3138]">
                {lang === 'bn' ? 'ক্যাটাগরি' : 'Categories'}
              </h2>
              <nav aria-label="Menu categories" className="space-y-0.5">
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  const count = categoryCounts[cat] ?? 0;
                  return (
                    <button
                      key={cat}
                      type="button"
                      data-testid={`shop-category-btn-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      onClick={() => setSelectedCategory(cat)}
                      className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? isShop
                            ? 'bg-[#F6EEF7] text-[#843189] font-bold'
                            : 'bg-[#FFF0F6] text-[#E21B70] font-bold'
                          : 'text-[#2E3138] hover:bg-neutral-100'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1.5 min-w-0">
                        <span className="truncate">
                          {cat === 'All' && isShop ? (lang === 'bn' ? 'সব পণ্য' : 'All Products') : cat}
                        </span>
                        <span
                          className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full shrink-0 ${
                            active
                              ? isShop
                                ? 'bg-[#843189]/12 text-[#843189]'
                                : 'bg-[#E21B70]/12 text-[#E21B70]'
                              : 'bg-neutral-100 text-neutral-500'
                          }`}
                        >
                          {count}
                        </span>
                      </span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active
                            ? isShop
                              ? 'text-[#843189]'
                              : 'text-[#E21B70]'
                            : 'text-neutral-400'
                        }`}
                      />
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Mobile Category Strip */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((cat) => {
              const count = categoryCounts[cat] ?? 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    selectedCategory === cat
                      ? isShop
                        ? 'bg-[#843189] text-white'
                        : 'bg-[#E21B70] text-white'
                      : 'bg-white border border-neutral-200 text-neutral-700'
                  }`}
                >
                  <span>{cat === 'All' && isShop ? (lang === 'bn' ? 'সব পণ্য' : 'All') : cat}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      selectedCategory === cat ? 'text-white/85' : 'text-neutral-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Column 2: Center Search Bar + Voucher Strip + Category Grids with "+" Quick-Add Cards */}
        <div className="lg:col-span-7 space-y-6 min-w-0">
          {/* Pill Menu Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder={storeCopy.searchPlaceholder}
              className="w-full pl-11 pr-4 py-2.5 text-sm bg-neutral-100/90 border border-neutral-200 rounded-full focus:outline-none focus:bg-white focus:border-[#E21B70] transition-colors"
            />
          </div>

          {/* Image 1 & 3: "Apply a voucher at checkout!" Horizontal Strip */}
          {applicableVouchers.length > 0 && liveStatus.orderingEnabled && (
            <section
              data-testid="menu-voucher-strip"
              className="space-y-2.5"
            >
              <h2 className="text-sm sm:text-base font-extrabold text-[#2E3138]">
                {lang === 'bn' ? 'চেকআউটে ভাউচার ব্যবহার করুন!' : 'Apply a voucher at checkout!'}
              </h2>
              {(() => {
                const voucherCards = applicableVouchers.map((c) => {
                  const isCopied = copiedVoucher === c.code;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleCopyVoucher(c.code)}
                      className={`min-w-[235px] max-w-[260px] shrink-0 snap-start text-left rounded-2xl border border-neutral-200 bg-white p-3 shadow-2xs transition-colors flex flex-col justify-between gap-2 cursor-pointer ${
                        isShop ? 'hover:border-[#843189]' : 'hover:border-[#E21B70]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`w-7 h-7 rounded-lg text-white flex items-center justify-center shrink-0 ${
                            isShop ? 'bg-[#843189]' : 'bg-[#E21B70]'
                          }`}
                        >
                          <Ticket className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-extrabold text-xs text-[#2E3138] truncate">
                              {c.code}
                            </span>
                            <span
                              className={`text-[10px] font-bold inline-flex items-center gap-0.5 shrink-0 ${
                                isShop ? 'text-[#843189]' : 'text-[#E21B70]'
                              }`}
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  {lang === 'bn' ? 'কপি' : 'Copied'}
                                </>
                              ) : (
                                <>
                                  <Copy className="w-2.5 h-2.5" />
                                  {lang === 'bn' ? 'কপি' : 'Copy'}
                                </>
                              )}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-neutral-700 truncate mt-0.5">
                            {c.title}
                          </p>
                        </div>
                      </div>
                      <p className="text-[10px] text-neutral-500 border-t border-dashed border-neutral-200 pt-1.5 tabular-nums">
                        {lang === 'bn'
                          ? `ন্যূনতম অর্ডার ${formatBdt(c.minOrder, lang)}`
                          : `Min. order ${formatBdt(c.minOrder, lang)}`}
                      </p>
                    </button>
                  );
                });
                return isShop ? (
                  <ShopHorizontalShelf ariaLabel="Shop vouchers">
                    {voucherCards}
                  </ShopHorizontalShelf>
                ) : (
                  <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
                    {voucherCards}
                  </div>
                );
              })()}
            </section>
          )}

          {/* Menu / Shop Product Sections */}
          {groupedSections.length === 0 ? (
            <div className="p-10 bg-white text-center border border-neutral-200 rounded-2xl text-neutral-500 text-sm">
              {storeCopy.emptySearch}
            </div>
          ) : isShop ? (
            <div className="space-y-7" data-testid="shop-detail-sections">
              {selectedCategory !== 'All' && !menuSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E21B70] hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'সব ক্যাটাগরিতে ফিরুন' : 'All categories'}</span>
                </button>
              )}

              {groupedSections.map((group) => {
                const useHorizontalCarousel =
                  selectedCategory === 'All' && !menuSearch.trim();
                const shopCards = group.items.map((food, foodIdx) => {
                  const effectivePrice = food.discountPrice || food.price;
                  const stockMeta = getProductStockDisplayMeta({
                    inStock: food.inStock,
                    isAvailable: food.isAvailable,
                    stockQuantity: food.stockQuantity,
                    stockUnit: food.stockUnit,
                    unitMeasure: food.unitMeasure,
                    productName: food.name,
                    lang,
                  });
                  const itemDisabled = !stockMeta.isOrderable || storeUnavailable;
                  const discountPercent =
                    food.discountPrice && food.discountPrice < food.price
                      ? Math.round(((food.price - food.discountPrice) / food.price) * 100)
                      : 0;

                  return (
                    <div
                      key={`${group.category}-${food.id}`}
                      onClick={() => openFoodModal(food)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter' || ev.key === ' ') {
                          ev.preventDefault();
                          openFoodModal(food);
                        }
                      }}
                      className={`${
                        useHorizontalCarousel
                          ? 'w-[140px] sm:w-[152px] shrink-0 snap-start'
                          : ''
                      } group text-left flex flex-col cursor-pointer ${
                        !stockMeta.isOrderable ? 'opacity-65' : ''
                      }`}
                    >
                      <div
                        style={getDualGlowStyle(foodIdx)}
                        className="aspect-square rounded-[14px] cuisine-rainbow-glow group-hover:shadow-sm transition-all"
                      >
                        <div className="relative w-full h-full rounded-[10.5px] overflow-hidden bg-white p-1">
                        <img
                          src={food.imageUrl}
                          alt={food.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform duration-300"
                        />

                        {!stockMeta.isOrderable ? (
                          <span
                            data-testid={`dish-stock-badge-${food.id}`}
                            className="absolute top-1.5 left-1.5 z-10 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-extrabold shadow-2xs"
                          >
                            <X className="w-2.5 h-2.5" />
                            <span>{stockMeta.label}</span>
                          </span>
                        ) : stockMeta.tone === 'low_stock' ? (
                          <span
                            data-testid={`dish-stock-badge-${food.id}`}
                            className="absolute top-1.5 left-1.5 z-10 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-extrabold shadow-2xs tabular-nums"
                          >
                            <span>{stockMeta.label}</span>
                          </span>
                        ) : (
                          <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded bg-white/95 border border-neutral-200 text-[#2E3138] text-[9px] font-bold shadow-2xs tabular-nums">
                            {stockMeta.packLabel}
                          </span>
                        )}

                        {(() => {
                          const cartEntry = cartEntryByFoodId.get(food.id);
                          const canInlineStep =
                            Boolean(cartEntry) &&
                            Boolean(onUpdateCartQty && onRemoveCartItem) &&
                            !itemDisabled;

                          if (cartEntry && canInlineStep) {
                            return (
                              <div
                                data-testid={`shop-card-stepper-${food.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="absolute bottom-1.5 right-1.5 z-10 h-8 rounded-full bg-white shadow-md border border-[#843189]/70 inline-flex items-center overflow-hidden"
                              >
                                <button
                                  type="button"
                                  data-testid={`shop-card-dec-${food.id}`}
                                  aria-label={`Remove one ${food.name}`}
                                  onClick={(e) => handleCardQtyDelta(food, -1, e)}
                                  className="w-7 h-full inline-flex items-center justify-center text-[#843189] hover:bg-[#F6EEF7] transition-colors cursor-pointer"
                                >
                                  {cartEntry.qty <= 1 && cartEntry.canStepDirectly ? (
                                    <Trash2 className="w-3.5 h-3.5" />
                                  ) : (
                                    <Minus className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <span
                                  data-testid={`shop-card-qty-${food.id}`}
                                  className="min-w-[18px] text-center text-xs font-extrabold text-[#2E3138] tabular-nums"
                                >
                                  {cartEntry.totalQty}
                                </span>
                                <button
                                  type="button"
                                  data-testid={`shop-card-inc-${food.id}`}
                                  aria-label={`Add one more ${food.name}`}
                                  onClick={(e) => handleCardQtyDelta(food, 1, e)}
                                  className="w-7 h-full inline-flex items-center justify-center text-[#843189] hover:bg-[#F6EEF7] transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          }

                          return (
                            <button
                              type="button"
                              data-testid={`shop-card-add-${food.id}`}
                              disabled={itemDisabled}
                              onClick={(e) => handleQuickPlusClick(food, e)}
                              aria-label={`Add ${food.name}`}
                              className="absolute bottom-2 right-2 z-10 w-8 h-8 rounded-full bg-white shadow-md border border-neutral-200 flex items-center justify-center text-[#2E3138] hover:bg-[#843189] hover:text-white hover:border-[#843189] disabled:opacity-45 disabled:hover:bg-white disabled:hover:text-[#2E3138] transition-colors cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          );
                        })()}
                        </div>
                      </div>

                      <div className="pt-2 px-0.5 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
                          <span className="font-extrabold text-[13px] text-[#843189]">
                            {formatBdt(effectivePrice, lang)}
                          </span>
                          {food.discountPrice && food.discountPrice < food.price && (
                            <span className="text-[11px] text-neutral-400 line-through">
                              {formatBdt(food.price, lang)}
                            </span>
                          )}
                        </div>

                        {discountPercent > 0 && (
                          <div>
                            <span className="inline-block px-1.5 py-0.5 rounded bg-[#F6EEF7] text-[#843189] text-[10px] font-bold">
                              {discountPercent}% off
                            </span>
                          </div>
                        )}

                        <h3 className="font-medium text-xs text-[#2E3138] leading-snug line-clamp-2">
                          {lang === 'bn' ? food.nameBn : food.name}
                        </h3>
                      </div>
                    </div>
                  );
                });

                return (
                  <section key={group.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base sm:text-lg font-extrabold text-[#2E3138]">
                        {group.category}
                      </h2>
                      {selectedCategory === 'All' && categories.includes(group.category) && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategory(group.category)}
                          className="text-xs font-bold text-[#E21B70] hover:underline cursor-pointer"
                        >
                          {lang === 'bn' ? 'সব দেখুন' : 'View All'}
                        </button>
                      )}
                    </div>

                    {useHorizontalCarousel ? (
                      <ShopHorizontalShelf ariaLabel={group.category}>
                        {shopCards}
                      </ShopHorizontalShelf>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                        {shopCards}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="space-y-7">
              {groupedSections.map((group) => (
                <section key={group.category} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#2E3138]">
                      {group.category}
                    </h2>
                    {selectedCategory === 'All' && categories.includes(group.category) && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(group.category)}
                        className="text-xs font-bold text-[#E21B70] hover:underline"
                      >
                        {lang === 'bn' ? 'সব দেখুন' : 'View All'}
                      </button>
                    )}
                  </div>

                  {/* Compact Image-3 Product Grid with Bottom-Right "+" Circular Quick-Add (Slider on Mobile for Popular) */}
                  {(() => {
                    const isPopularSlider =
                      group.category === storeCopy.popularLabel && group.items.length > 1;
                    const cards = group.items.map((food, foodIdx) => {
                      const effectivePrice = food.discountPrice || food.price;
                      const stockMeta = getProductStockDisplayMeta({
                        inStock: food.inStock,
                        isAvailable: food.isAvailable,
                        stockQuantity: food.stockQuantity,
                        stockUnit: food.stockUnit,
                        unitMeasure: food.unitMeasure,
                        productName: food.name,
                        lang,
                      });
                      const itemDisabled = !stockMeta.isOrderable || storeUnavailable;
                      const discountPercent =
                        food.discountPrice && food.discountPrice < food.price
                          ? Math.round(((food.price - food.discountPrice) / food.price) * 100)
                          : 0;

                      return (
                        <div
                          key={`${group.category}-${food.id}`}
                          onClick={() => openFoodModal(food)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter' || ev.key === ' ') {
                              ev.preventDefault();
                              openFoodModal(food);
                            }
                          }}
                          className={`${
                            isPopularSlider
                              ? 'w-[62vw] max-w-[230px] shrink-0 snap-start md:w-auto md:max-w-none '
                              : ''
                          }group text-left bg-white rounded-2xl border border-neutral-200/90 p-2.5 flex flex-col justify-between transition-all cursor-pointer ${
                            !stockMeta.isOrderable
                              ? 'opacity-70 bg-neutral-50'
                              : 'hover:border-[#E21B70]/50 hover:shadow-sm'
                          }`}
                        >
                          <div>
                            <div
                              style={getDualGlowStyle(foodIdx)}
                              className="aspect-[4/3] rounded-[14px] cuisine-rainbow-glow mb-2.5"
                            >
                              <div className="relative w-full h-full rounded-[10.5px] overflow-hidden bg-neutral-100">
                              <img
                                src={food.imageUrl}
                                alt={food.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <span
                                data-testid={`dish-stock-badge-${food.id}`}
                                className={`absolute top-1.5 left-1.5 z-10 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold shadow-2xs tabular-nums ${
                                  !stockMeta.isOrderable
                                    ? 'bg-red-600 text-white'
                                    : stockMeta.tone === 'low_stock'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-white/95 text-emerald-700'
                                }`}
                              >
                                {stockMeta.isOrderable ? (
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                ) : (
                                  <X className="w-2.5 h-2.5" />
                                )}
                                <span>{stockMeta.label}</span>
                              </span>

                              {/* Circular "+" Quick-Add / Customize Button matching Image 3 */}
                              <button
                                type="button"
                                disabled={itemDisabled}
                                onClick={(e) => handleQuickPlusClick(food, e)}
                                aria-label={`Add ${food.name}`}
                                className="absolute bottom-2 right-2 z-10 w-8 h-8 rounded-full bg-white shadow-md border border-neutral-200 flex items-center justify-center text-[#2E3138] hover:bg-[#E21B70] hover:text-white hover:border-[#E21B70] disabled:opacity-45 disabled:hover:bg-white disabled:hover:text-[#2E3138] transition-colors"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
                                <span className="font-extrabold text-sm text-[#E21B70]">
                                  {formatBdt(effectivePrice, lang)}
                                </span>
                                {food.discountPrice && food.discountPrice < food.price && (
                                  <span className="text-[11px] text-neutral-400 line-through">
                                    {formatBdt(food.price, lang)}
                                  </span>
                                )}
                              </div>

                              {discountPercent > 0 && (
                                <span className="inline-block px-1.5 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] text-[10px] font-extrabold">
                                  {discountPercent}% off
                                </span>
                              )}

                              <h3 className="font-bold text-xs sm:text-[13px] text-[#2E3138] leading-snug line-clamp-2">
                                {lang === 'bn' ? food.nameBn : food.name}
                              </h3>
                              <p className="text-[11px] text-neutral-500 line-clamp-1">
                                {food.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    });

                    return isPopularSlider ? (
                      <MobileCardSlider
                        breakpoint="md"
                        desktopGridClassName="md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 md:gap-3.5"
                        ariaLabel={group.category}
                      >
                        {cards}
                      </MobileCardSlider>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {cards}
                      </div>
                    );
                  })()}
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Column 3: Right Sticky "Your cart" Sidebar matching Image 3 */}
        <aside
          data-testid="menu-sticky-cart-sidebar"
          className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-112px)] lg:overflow-y-auto sidebar-thin-scroll bg-white rounded-2xl border border-neutral-200 p-5 shadow-xs space-y-4"
        >
          <h2 className="text-base font-extrabold text-[#2E3138] text-center">
            {lang === 'bn' ? 'আপনার কার্ট' : 'Your cart'}
          </h2>

          {cartItems.length === 0 ? (
            <div className="py-10 text-center space-y-2 border-y border-neutral-100">
              <ShoppingBag className="w-8 h-8 text-neutral-300 mx-auto" />
              <p className="text-xs font-medium text-neutral-500">
                {lang === 'bn'
                  ? 'আপনার কার্টে খাবার যোগ করুন'
                  : 'Start adding items to your cart'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 border-y border-neutral-100 py-3 max-h-[290px] overflow-y-auto pr-1">
              {cartRestaurant && cartRestaurant.id !== restaurant.id && (
                <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  {lang === 'bn'
                    ? `বর্তমান কার্ট: ${cartRestaurant.nameBn || cartRestaurant.name}`
                    : `Active cart from: ${cartRestaurant.name}`}
                </p>
              )}
              {cartItems.map((it, idx) => {
                const unitPrice = calculateCartItemUnitPrice(it);
                return (
                  <div
                    key={`${it.foodItemId}-${idx}`}
                    className="flex items-start justify-between gap-2 text-xs pb-2.5 border-b border-neutral-100 last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-bold text-[#2E3138] truncate">
                        {lang === 'bn' ? it.nameBn : it.name}
                      </p>
                      {it.variationName && (
                        <p className="text-[10px] text-neutral-500 truncate">{it.variationName}</p>
                      )}
                      {it.addons.length > 0 && (
                        <p className="text-[10px] text-neutral-500 truncate">
                          +{it.addons.map((a) => a.name).join(', ')}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 pt-1">
                        {onUpdateCartQty && (
                          <div className="inline-flex items-center border border-neutral-200 rounded-full bg-neutral-50">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${it.name}`}
                              onClick={() => onUpdateCartQty(idx, -1)}
                              className="w-6 h-6 flex items-center justify-center text-neutral-700 hover:text-[#E21B70]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-[11px] font-bold tabular-nums">
                              {it.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${it.name}`}
                              onClick={() => onUpdateCartQty(idx, 1)}
                              className="w-6 h-6 flex items-center justify-center text-neutral-700 hover:text-[#E21B70]"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                        {onRemoveCartItem && (
                          <button
                            type="button"
                            aria-label={`Remove ${it.name}`}
                            onClick={() => onRemoveCartItem(idx)}
                            className="p-1 text-neutral-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <span className="font-bold text-[#2E3138] tabular-nums shrink-0">
                      {formatBdt(unitPrice * it.quantity, lang)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Fee Breakdown matching Image 3 */}
          <div className="space-y-1.5 text-xs text-neutral-600 tabular-nums">
            <div className="flex items-center justify-between">
              <span>{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
              <span className="font-semibold text-[#2E3138]">{formatBdt(cartSubtotal, lang)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>{lang === 'bn' ? 'প্ল্যাটফর্ম ফি' : 'Platform Fee'}</span>
              <span>{formatBdt(activeServiceFee, lang)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>{lang === 'bn' ? 'ডেলিভারি ফি' : 'Delivery Fee'}</span>
              <span>{formatBdt(activeDeliveryFee, lang)}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-200 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="text-sm font-extrabold text-[#2E3138]">
                {lang === 'bn' ? 'মোট' : 'Total'}{' '}
                <span className="text-[11px] font-normal text-neutral-500">
                  {lang === 'bn' ? '(ফি সহ)' : '(incl. fees and tax)'}
                </span>
              </span>
              <span className="text-base font-extrabold text-[#2E3138]">
                {formatBdt(cartGrandTotal, lang)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSummaryExpanded((v) => !v)}
              className="text-xs font-bold text-[#2E3138] underline decoration-neutral-400 underline-offset-2 hover:text-[#E21B70]"
            >
              {lang === 'bn' ? 'সারাংশ দেখুন' : 'See summary'}
            </button>

            {summaryExpanded && (
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-[11px] text-neutral-600 space-y-1">
                <p>
                  {lang === 'bn'
                    ? `ন্যূনতম অর্ডার: ${formatBdt(restaurant.minOrder, lang)}`
                    : `Minimum order: ${formatBdt(restaurant.minOrder, lang)}`}
                </p>
                <p>
                  {lang === 'bn'
                    ? 'ডেলিভারি এলাকা: শুধুমাত্র ঢাকা সিটি (১৩টি এলাকা)'
                    : 'Delivery zones: Dhaka City Only (13 areas)'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            data-testid="menu-go-to-checkout-btn"
            disabled={cartItems.length === 0 || (storeUnavailable && (!cartRestaurant || cartRestaurant.id === restaurant.id))}
            onClick={() => onOpenCheckout?.()}
            className={`w-full py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
              cartItems.length === 0 || (storeUnavailable && (!cartRestaurant || cartRestaurant.id === restaurant.id))
                ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
                : 'bg-[#E21B70] hover:bg-[#C4135E] text-white shadow-sm'
            }`}
          >
            {!liveStatus.orderingEnabled && cartItems.length === 0
              ? lang === 'bn'
                ? 'অর্ডার বর্তমানে বন্ধ'
                : 'Ordering Paused'
              : lang === 'bn'
              ? 'চেকআউটে যান'
              : 'Go to checkout'}
          </button>
        </aside>
      </div>

      {/* "Shop and fee information" Modal (Hours, Phone, Address, Fees, Live Map & Verified Reviews) */}
      {shopInfoOpen && (
        <div
          onClick={() => setShopInfoOpen(false)}
          className="fixed inset-0 z-[480] bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Shop and fee information"
            data-testid="shop-fee-info-modal"
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#2E3138]">
                  {storeCopy.infoModalTitle}
                </h2>
                <p className="text-xs text-neutral-500">
                  {lang === 'bn' ? restaurant.nameBn : restaurant.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close shop information"
                onClick={() => setShopInfoOpen(false)}
                className="p-2 rounded-full hover:bg-neutral-100 text-neutral-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Verified Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
                  <p className="font-bold text-neutral-500 uppercase text-[10px]">
                    {lang === 'bn' ? 'ঠিকানা ও সময়সূচি' : 'Address & Opening Hours'}
                  </p>
                  <p className="font-semibold text-[#2E3138] flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#E21B70] shrink-0 mt-0.5" />
                    <span>{restaurant.address}</span>
                  </p>
                  <p className="text-neutral-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                    <span>{restaurant.openingHours}</span>
                  </p>
                  {restaurant.phone && (
                    <p className="text-neutral-700 flex items-center gap-1.5 tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                      <span>{restaurant.phone}</span>
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5 tabular-nums">
                  <p className="font-bold text-neutral-500 uppercase text-[10px]">
                    {lang === 'bn' ? 'ফি এবং যাচাই তথ্য' : 'Fees & Verification'}
                  </p>
                  <div className="flex justify-between">
                    <span>{lang === 'bn' ? 'ডেলিভারি ফি:' : 'Delivery fee:'}</span>
                    <span className="font-bold text-[#E21B70]">{formatBdt(restaurant.deliveryFee, lang)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{lang === 'bn' ? 'প্ল্যাটফর্ম ফি:' : 'Service fee:'}</span>
                    <span className="font-bold">{formatBdt(serviceFee, lang)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{lang === 'bn' ? 'ন্যূনতম অর্ডার:' : 'Minimum order:'}</span>
                    <span className="font-bold">{formatBdt(restaurant.minOrder, lang)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{lang === 'bn' ? 'মেনু যাচাই:' : 'Menu last verified:'}</span>
                    <span className="font-semibold">{verifiedDateLabel}</span>
                  </div>
                </div>
              </div>

              {/* Interactive Map Location */}
              <div>
                <h3 className="text-sm font-bold text-[#2E3138] mb-2">
                  {storeCopy.mapSectionTitle}
                </h3>
                <DhakaMapPicker
                  mapsApiKey={mapsApiKey}
                  lang={lang}
                  center={
                    routeSwapped && selectedArea
                      ? { lat: selectedArea.lat, lng: selectedArea.lng }
                      : { lat: restaurant.lat, lng: restaurant.lng }
                  }
                  markerLabel={
                    routeSwapped && selectedArea
                      ? lang === 'bn'
                        ? selectedArea.nameBn || selectedArea.name
                        : selectedArea.name
                      : lang === 'bn'
                      ? restaurant.nameBn || restaurant.name
                      : restaurant.name
                  }
                  originPoint={
                    selectedArea
                      ? routeSwapped
                        ? {
                            lat: restaurant.lat,
                            lng: restaurant.lng,
                            label: lang === 'bn' ? restaurant.nameBn || restaurant.name : restaurant.name,
                          }
                        : {
                            lat: selectedArea.lat,
                            lng: selectedArea.lng,
                            label: lang === 'bn' ? selectedArea.nameBn || selectedArea.name : selectedArea.name,
                          }
                      : undefined
                  }
                  onSwapInteractiveRoute={
                    selectedArea ? () => setRouteSwapped((prev) => !prev) : undefined
                  }
                  pinType={routeSwapped ? 'user' : 'vendor'}
                  restaurantName={restaurant.name}
                  showTraffic
                  showDirectionsSummary
                  heightClass="h-[220px]"
                />
              </div>

              {/* Verified Reviews */}
              <div>
                <h3 className="text-sm font-bold text-[#2E3138] mb-2">
                  {lang === 'bn' ? 'ক্রেতাদের রিভিউ' : 'Verified Reviews'} ({reviews.length})
                </h3>
                {reviews.length === 0 ? (
                  <p className="text-xs text-neutral-500">{storeCopy.noReviews}</p>
                ) : (
                  <div className="space-y-2.5">
                    {reviews.slice(0, 5).map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3 rounded-xl border border-neutral-100 bg-neutral-50/70"
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-[#2E3138]">{rev.customerName}</span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 tabular-nums">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {rev.rating}.0
                          </span>
                        </div>
                        <p className="text-xs text-neutral-600 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Food Customization / Details Modal */}
      {activeFood && (
        <div
          onClick={() => setActiveFood(null)}
          className="fixed inset-0 z-[490] bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-xl max-h-[90vh] flex flex-col"
          >
            <div className="relative h-48 bg-neutral-100 shrink-0">
              <img
                src={activeFood.imageUrl}
                alt={activeFood.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                aria-label="Close food details"
                onClick={() => setActiveFood(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-white/95 text-[#2E3138] shadow hover:bg-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                  {(() => {
                    const modalStock = getProductStockDisplayMeta({
                      inStock: activeFood.inStock,
                      isAvailable: activeFood.isAvailable,
                      stockQuantity: activeFood.stockQuantity,
                      stockUnit: activeFood.stockUnit,
                      unitMeasure: activeFood.unitMeasure,
                      productName: activeFood.name,
                      lang,
                    });
                    const showPackPill =
                      modalStock.resolvedMeasure !== null || modalStock.resolvedUnit !== 'pcs';
                    const cleanModalLabel =
                      modalStock.resolvedQuantity === null && modalStock.isOrderable
                        ? lang === 'bn'
                          ? 'স্টকে আছে'
                          : 'In Stock'
                        : modalStock.label;
                    return (
                      <>
                        {showPackPill && (
                          <span className="px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-xs font-bold text-[#2E3138] tabular-nums">
                            {modalStock.packLabel}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-md border text-xs font-bold tabular-nums ${
                            modalStock.tone === 'out_of_stock'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : modalStock.tone === 'low_stock'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {cleanModalLabel}
                        </span>
                      </>
                    );
                  })()}
                </div>
                <h2 className="text-xl font-bold text-[#2E3138]">
                  {lang === 'bn' ? activeFood.nameBn : activeFood.name}
                </h2>
                <p className="text-sm text-neutral-600 mt-1">{activeFood.description}</p>
              </div>

              {activeFood.variationsJson && activeFood.variationsJson.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-[#2E3138] mb-2">
                    {lang === 'bn' ? 'সাইজ / ভ্যারিয়েশন নির্বাচন করুন' : 'Select Size / Variation'}
                  </h3>
                  <div className="space-y-2">
                    {activeFood.variationsJson.map((v) => (
                      <label
                        key={v.name}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer text-sm ${
                          selectedVariation === v.name
                            ? 'border-[#E21B70] bg-[#FFF0F6]/60'
                            : 'border-neutral-200 hover:border-neutral-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="food-variation"
                            checked={selectedVariation === v.name}
                            onChange={() => setSelectedVariation(v.name)}
                            className="accent-[#E21B70]"
                          />
                          <span className="font-medium text-[#2E3138]">{v.name}</span>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-neutral-600">
                          {v.priceDelta === 0
                            ? lang === 'bn'
                              ? 'বেস মূল্য'
                              : 'Base'
                            : `${v.priceDelta > 0 ? '+' : ''}${formatBdt(v.priceDelta, lang)}`}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {activeFood.addonsJson && activeFood.addonsJson.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-[#2E3138] mb-2">
                    {lang === 'bn' ? 'অতিরিক্ত অ্যাড-অন (ঐচ্ছিক)' : 'Add-ons & Extras (Optional)'}
                  </h3>
                  <div className="space-y-2">
                    {activeFood.addonsJson.map((addon) => {
                      const checked = selectedAddons.some((a) => a.name === addon.name);
                      return (
                        <label
                          key={addon.name}
                          className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 cursor-pointer text-sm hover:border-neutral-300"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedAddons((prev) => [...prev, addon]);
                                } else {
                                  setSelectedAddons((prev) =>
                                    prev.filter((a) => a.name !== addon.name)
                                  );
                                }
                              }}
                              className="accent-[#E21B70]"
                            />
                            <span className="text-[#2E3138]">{addon.name}</span>
                          </div>
                          <span className="text-xs font-semibold tabular-nums text-neutral-600">
                            +{formatBdt(addon.price, lang)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#2E3138] mb-1.5">
                  {lang === 'bn' ? 'বিশেষ নির্দেশনা' : 'Special Instructions'}
                </label>
                <input
                  type="text"
                  value={specialNote}
                  onChange={(e) => setSpecialNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: ঝাল কম দেবেন...' : 'e.g. Less spicy, extra chutney...'}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
                />
              </div>
            </div>

            <div className="p-4 border-t border-neutral-200 bg-white flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center border border-neutral-200 rounded-lg">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 text-sm font-bold text-neutral-700 hover:bg-neutral-100"
                >
                  −
                </button>
                <span className="px-3 py-2 text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => q + 1)}
                  className="px-3 py-2 text-sm font-bold text-neutral-700 hover:bg-neutral-100"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={
                  storeUnavailable ||
                  !getProductStockDisplayMeta({
                    inStock: activeFood.inStock,
                    isAvailable: activeFood.isAvailable,
                    stockQuantity: activeFood.stockQuantity,
                    stockUnit: activeFood.stockUnit,
                    unitMeasure: activeFood.unitMeasure,
                    productName: activeFood.name,
                    lang,
                  }).isOrderable
                }
                onClick={handleConfirmAdd}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:bg-neutral-200 disabled:text-neutral-500 text-white font-semibold text-sm transition-colors tabular-nums"
              >
                {storeUnavailable
                  ? !liveStatus.orderingEnabled
                    ? lang === 'bn'
                      ? 'অর্ডার বর্তমানে বন্ধ'
                      : 'Ordering Paused'
                    : lang === 'bn'
                    ? liveStatus.labelBn
                    : liveStatus.labelEn
                  : `${lang === 'bn' ? 'কার্টে যোগ করুন' : 'Add to Cart'} · ${formatBdt(
                      modalUnitPrice * qty,
                      lang
                    )}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
