import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Heart,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Tag,
  X,
} from 'lucide-react';
import {
  computeRestaurantLiveStatus,
  FOODRON_SERVICE_AREAS,
  normalizeFoodronServiceArea,
  type FoodronServiceAreaCode,
} from '../lib/foodron-directory-logic';
import {
  buildDhakaZoneMapOverlays,
  type DeliveryFinancialConfig,
  filterRankedRestaurantsByOffer,
  formatMapRestaurantOfferBadge,
  rankNearbyRestaurants,
} from '../lib/marketplace-logic';
import type { Coupon, DhakaZoneCoverageItem, Lang, Restaurant } from '../types/marketplace';
import { DhakaMapPicker, type NearbyRestaurantMapPin } from './DhakaMapPicker';

interface NearbyRestaurantsMapSectionProps {
  lang: Lang;
  mapsApiKey: string;
  restaurants: Restaurant[];
  coupons?: Coupon[];
  favoriteIds?: number[];
  onToggleFavorite?: (restaurantId: number) => void;
  onCopyCoupon?: (code: string) => void;
  selectedArea: {
    name: string;
    nameBn: string;
    lat: number;
    lng: number;
    displayName?: string;
  };
  customerLocationActive?: boolean;
  onToggleCustomerLocation?: () => void;
  fulfillmentTab?: 'delivery' | 'pickup' | 'shops';
  onChangeArea: (area: {
    name: string;
    nameBn: string;
    lat: number;
    lng: number;
    displayName?: string;
  }) => void;
  onUseGps: () => void;
  locatingGps: boolean;
  onOpenLocationModal: () => void;
  onOpenRestaurant: (slug: string) => void;
  dhakaZoneCoverage: DhakaZoneCoverageItem[];
  deliveryFinancialConfig: DeliveryFinancialConfig | null;
  isMapModalOpen?: boolean;
  onOpenMapModal?: () => void;
  onCloseMapModal?: () => void;
}

export function NearbyRestaurantsMapSection({
  lang,
  mapsApiKey,
  restaurants,
  coupons = [],
  favoriteIds = [],
  onToggleFavorite,
  onCopyCoupon,
  selectedArea,
  customerLocationActive = true,
  fulfillmentTab = 'delivery',
  onChangeArea,
  onUseGps,
  locatingGps,
  onOpenRestaurant,
  dhakaZoneCoverage,
  deliveryFinancialConfig,
  isMapModalOpen,
  onOpenMapModal,
  onCloseMapModal,
}: NearbyRestaurantsMapSectionProps) {
  const isShopsMode = fulfillmentTab === 'shops';
  const [internalOpen, setInternalOpen] = useState(false);
  const mapOpen = typeof isMapModalOpen === 'boolean' ? isMapModalOpen : internalOpen;

  const openMap = () => {
    if (onOpenMapModal) onOpenMapModal();
    else setInternalOpen(true);
  };
  const closeMap = () => {
    if (onCloseMapModal) onCloseMapModal();
    else setInternalOpen(false);
  };

  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [mobilePane, setMobilePane] = useState<'map' | 'list'>('map');
  const [areaFilter, setAreaFilter] = useState<'all' | FoodronServiceAreaCode>('all');
  const [cuisineFilter, setCuisineFilter] = useState<string>('All');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyOffers, setOnlyOffers] = useState(false);
  const [showAllPinLabels, setShowAllPinLabels] = useState(false);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<number | null>(null);
  const [copiedLocalCode, setCopiedLocalCode] = useState<string | null>(null);

  // "Search this area" state tracks the latest map viewport center and applies it on click
  const [searchOrigin, setSearchOrigin] = useState<{ lat: number; lng: number }>({
    lat: selectedArea.lat,
    lng: selectedArea.lng,
  });
  const [pendingViewportCenter, setPendingViewportCenter] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [areaSearchedNote, setAreaSearchedNote] = useState<string | null>(null);

  useEffect(() => {
    setSearchOrigin({ lat: selectedArea.lat, lng: selectedArea.lng });
  }, [selectedArea.lat, selectedArea.lng]);

  // Escape key & scroll lock while Split Map Explorer Modal is open
  useEffect(() => {
    if (!mapOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        closeMap();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapOpen]);

  const zoneOverlays = useMemo(
    () => buildDhakaZoneMapOverlays(dhakaZoneCoverage, deliveryFinancialConfig),
    [dhakaZoneCoverage, deliveryFinancialConfig]
  );

  const liveStatusByRestId = useMemo(() => {
    const map = new Map<number, ReturnType<typeof computeRestaurantLiveStatus>>();
    for (const r of restaurants) {
      map.set(r.id, computeRestaurantLiveStatus(r));
    }
    return map;
  }, [restaurants]);

  const ranked = useMemo(
    () =>
      rankNearbyRestaurants(restaurants, searchOrigin.lat, searchOrigin.lng, {
        radiusKm: null,
        onlyOpen: false,
        zoneOverlays,
        deliveryFinancialConfig,
      }),
    [restaurants, searchOrigin.lat, searchOrigin.lng, zoneOverlays, deliveryFinancialConfig]
  );

  const areaCounts = useMemo(() => {
    const counts: Record<'all' | FoodronServiceAreaCode, number> = {
      all: ranked.items.length,
      gulshan: 0,
      banani: 0,
      bashundhara: 0,
    };
    for (const entry of ranked.items) {
      const matched = normalizeFoodronServiceArea(entry.restaurant.area);
      if (matched) counts[matched.code] += 1;
    }
    return counts;
  }, [ranked.items]);

  const availableCuisines = useMemo(() => {
    const set = new Set<string>();
    for (const r of restaurants) {
      if (r.cuisine) set.add(r.cuisine);
    }
    return ['All', ...Array.from(set)];
  }, [restaurants]);

  const baseItems = useMemo(() => {
    let list = ranked.items;
    if (areaFilter !== 'all') {
      list = list.filter(
        (entry) => normalizeFoodronServiceArea(entry.restaurant.area)?.code === areaFilter
      );
    }
    if (cuisineFilter !== 'All') {
      list = list.filter(
        (entry) => entry.restaurant.cuisine.toLowerCase() === cuisineFilter.toLowerCase()
      );
    }
    if (onlyOpen) {
      list = list.filter((entry) => liveStatusByRestId.get(entry.restaurant.id)?.isOpenNow);
    }
    return list;
  }, [ranked.items, areaFilter, cuisineFilter, onlyOpen, liveStatusByRestId]);

  const openNowCount = useMemo(
    () =>
      ranked.items.filter((entry) => {
        if (areaFilter !== 'all' && normalizeFoodronServiceArea(entry.restaurant.area)?.code !== areaFilter) {
          return false;
        }
        return Boolean(liveStatusByRestId.get(entry.restaurant.id)?.isOpenNow);
      }).length,
    [ranked.items, areaFilter, liveStatusByRestId]
  );

  const visibleItems = useMemo(
    () => filterRankedRestaurantsByOffer(baseItems, onlyOffers, coupons),
    [baseItems, onlyOffers, coupons]
  );

  const totalWithOffersInPool = useMemo(
    () => filterRankedRestaurantsByOffer(baseItems, true, coupons).length,
    [baseItems, coupons]
  );

  const offerMetaByRestId = useMemo(() => {
    const map = new Map<
      number,
      ReturnType<typeof formatMapRestaurantOfferBadge<Coupon>>
    >();
    for (const entry of visibleItems) {
      map.set(
        entry.restaurant.id,
        formatMapRestaurantOfferBadge({
          restaurantId: entry.restaurant.id,
          discountPct: entry.restaurant.discountPct,
          orderingEnabled: entry.restaurant.orderingEnabled,
          coupons,
          lang,
        })
      );
    }
    return map;
  }, [visibleItems, coupons, lang]);

  const mapPins: NearbyRestaurantMapPin[] = useMemo(
    () =>
      visibleItems.map((entry) => {
        const offer = offerMetaByRestId.get(entry.restaurant.id);
        const live = liveStatusByRestId.get(entry.restaurant.id);
        return {
          id: entry.restaurant.id,
          name: entry.restaurant.name,
          nameBn: entry.restaurant.nameBn,
          slug: entry.restaurant.slug,
          cuisine: entry.restaurant.cuisine,
          area: entry.restaurant.area,
          lat: Number(entry.restaurant.lat),
          lng: Number(entry.restaurant.lng),
          rating: Number(entry.restaurant.rating) || 4.5,
          deliveryTimeMin: entry.estimatedMinutes,
          deliveryFee: entry.estimatedDeliveryFee,
          distanceKm: entry.distanceKm,
          isOpen: Boolean(live?.isOpenNow),
          discountPct: entry.restaurant.discountPct,
          offerBadge: offer?.badgeShortText || null,
          couponCode: offer?.couponCode || null,
        };
      }),
    [visibleItems, offerMetaByRestId, liveStatusByRestId]
  );

  const selectedRestaurantEntry = useMemo(() => {
    if (!selectedRestaurantId) return visibleItems[0] || null;
    return visibleItems.find((i) => i.restaurant.id === selectedRestaurantId) || visibleItems[0] || null;
  }, [selectedRestaurantId, visibleItems]);

  const activeFilterCount =
    (areaFilter !== 'all' ? 1 : 0) +
    (cuisineFilter !== 'All' ? 1 : 0) +
    (onlyOpen ? 1 : 0) +
    (onlyOffers ? 1 : 0);

  const handleCopyCouponCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedLocalCode(code);
    onCopyCoupon?.(code);
    window.setTimeout(() => {
      setCopiedLocalCode((prev) => (prev === code ? null : prev));
    }, 2200);
  };

  const handleSearchThisArea = () => {
    const target = pendingViewportCenter || searchOrigin;
    setSearchOrigin(target);
    // Snap area filter automatically if closest zone is clear and user previously had a specific filter
    setAreaSearchedNote(
      lang === 'bn'
        ? `এই এলাকার কাছাকাছি ${visibleItems.length}টি ${isShopsMode ? 'শপ' : 'রেস্টুরেন্ট'} সাজানো হয়েছে`
        : `Updated results for this map area (${visibleItems.length} ${isShopsMode ? 'shops' : 'branches'})`
    );
    window.setTimeout(() => setAreaSearchedNote(null), 2600);
  };

  if (restaurants.length === 0) return null;

  const selectedOffer = selectedRestaurantEntry
    ? offerMetaByRestId.get(selectedRestaurantEntry.restaurant.id)
    : null;

  return (
    <>
      {/* Image 1: Compact "Explore restaurants around you" Vector Map Banner Card */}
      <section
        id="nearby-restaurants-map"
        data-testid="nearby-restaurants-map-section"
        className="scroll-mt-28 relative rounded-2xl overflow-hidden border border-neutral-200/90 bg-[#EDF2F5] shadow-[0_1px_4px_rgba(0,0,0,0.04)]"
      >
        {/* Stylized Light Dhaka Vector Map Background SVG (No scroll interference) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 180"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
        >
          <rect width="1200" height="180" fill="#EFF2F5" />
          {/* Parks & green spaces */}
          <path d="M0 0 L190 0 L140 95 L0 80 Z" fill="#D9ECD3" />
          <path d="M350 20 Q430 15 470 75 L390 130 L320 90 Z" fill="#DCEFD6" />
          <path d="M620 0 L760 0 L790 65 L650 85 Z" fill="#D6EAD0" />
          <path d="M960 60 L1200 20 L1200 180 L930 180 Z" fill="#DCEFD6" />
          {/* Lakes / canals */}
          <path
            d="M360 180 Q395 110 435 120 Q465 130 455 180 Z"
            fill="#A6D4F4"
          />
          <path
            d="M780 180 Q820 115 900 100 Q965 88 1035 45 L1070 60 Q985 115 910 132 Q850 148 820 180 Z"
            fill="#9FD0F2"
          />
          <ellipse cx="240" cy="115" rx="18" ry="9" fill="#A6D4F4" />
          <ellipse cx="1085" cy="128" rx="22" ry="11" fill="#A6D4F4" />
          {/* Secondary white streets */}
          <path
            d="M0 120 L1200 72 M110 0 L190 180 M520 0 L480 180 M710 0 L750 180 M920 0 L870 180"
            stroke="#FFFFFF"
            strokeWidth="8"
            fill="none"
          />
          <path
            d="M280 55 L640 55 M760 110 L1140 110 M60 40 L310 175"
            stroke="#FFFFFF"
            strokeWidth="5"
            fill="none"
          />
          {/* Primary Dhaka avenues (golden yellow) */}
          <path
            d="M0 24 Q240 42 540 12 Q640 2 760 180"
            stroke="#FDE28A"
            strokeWidth="7"
            fill="none"
          />
          <path
            d="M545 180 Q585 90 615 0"
            stroke="#FDE28A"
            strokeWidth="8"
            fill="none"
          />
          <path
            d="M845 180 L940 0 M450 180 Q510 135 640 125 L1200 155"
            stroke="#FDE28A"
            strokeWidth="6"
            fill="none"
          />
        </svg>

        {/* Soft white left scrim for legible dark heading */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#F4F6F8]/95 via-[#F4F6F8]/80 to-transparent pointer-events-none"
        />

        {/* Banner Content */}
        <div className="relative z-10 px-5 sm:px-8 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-3 max-w-xl">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-[22px] font-extrabold text-[#2E3138] tracking-tight leading-snug">
                  {isShopsMode
                    ? lang === 'bn'
                      ? 'আপনার আশেপাশের শপগুলো দেখুন'
                      : 'Explore shops around you'
                    : lang === 'bn'
                    ? 'আপনার আশেপাশের রেস্টুরেন্ট দেখুন'
                    : 'Explore restaurants around you'}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/90 border border-neutral-200 text-[11px] font-bold text-[#2E3138] shadow-2xs tabular-nums">
                  <MapPin className="w-3 h-3 text-[#E21B70]" />
                  {lang === 'bn'
                    ? `${restaurants.length}টি ${isShopsMode ? 'শপ' : 'শাখা'} · ${openNowCount}টি খোলা`
                    : `${restaurants.length} ${isShopsMode ? 'Shops' : 'Branches'} · ${openNowCount} Open Now`}
                </span>
              </div>
              <p className="text-xs text-neutral-600 font-medium">
                {isShopsMode
                  ? lang === 'bn'
                    ? `গুলশান (${areaCounts.gulshan}), বনানী (${areaCounts.banani}) ও বসুন্ধরা (${areaCounts.bashundhara}) — সুপারমার্কেট, কাঁচাবাজার ও ফার্মেসি ম্যাপে দেখুন।`
                    : `Gulshan (${areaCounts.gulshan}), Banani (${areaCounts.banani}) & Bashundhara R/A (${areaCounts.bashundhara}) — Browse supermarkets, kacha bazar & pharmacies on map.`
                  : lang === 'bn'
                  ? `গুলশান (${areaCounts.gulshan}), বনানী (${areaCounts.banani}) এবং বসুন্ধরা আবাসিক এলাকা (${areaCounts.bashundhara}) — লাইভ ম্যাপে সব শাখা দেখুন।`
                  : `Gulshan (${areaCounts.gulshan}), Banani (${areaCounts.banani}) & Bashundhara R/A (${areaCounts.bashundhara}) — View live Open/Closed status & menus on map.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="explore-show-map-btn"
                onClick={openMap}
                className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white hover:bg-neutral-50 text-[#2E3138] text-xs sm:text-sm font-bold shadow-sm border border-neutral-200/80 transition-all hover:shadow-md active:scale-[0.99]"
              >
                <span>{lang === 'bn' ? 'ম্যাপ দেখুন' : 'Show map'}</span>
                <ArrowRight className="w-4 h-4 text-[#E21B70]" />
              </button>

              {/* Quick zone filter badges that open the map directly focused on that zone */}
              <div className="hidden md:flex items-center gap-1.5">
                {FOODRON_SERVICE_AREAS.map((z) => (
                  <button
                    key={z.code}
                    type="button"
                    onClick={() => {
                      setAreaFilter(z.code);
                      onChangeArea({
                        name: z.name,
                        nameBn: z.nameBn,
                        lat: z.lat,
                        lng: z.lng,
                      });
                      openMap();
                    }}
                    className="px-2.5 py-1.5 rounded-full bg-white/85 hover:bg-white border border-neutral-200/80 text-[11px] font-bold text-neutral-700 hover:text-[#E21B70] transition-colors shadow-2xs"
                  >
                    {lang === 'bn' ? z.nameBn : z.name} ({areaCounts[z.code]})
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Decorative Pink FOODRON Map Pins matching Image 1 */}
          <div className="hidden sm:flex items-center gap-5 pr-4 lg:pr-12 select-none pointer-events-none">
            <div className="relative w-36 h-20">
              <div className="absolute left-1 top-8 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-[#E21B70] border-2 border-white shadow-md flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-white" />
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-[#E21B70]/40 mt-0.5" />
              </div>
              <div className="absolute left-12 top-1 flex flex-col items-center">
                <div className="w-9 h-9 rounded-full bg-[#E21B70] border-2 border-white shadow-md flex items-center justify-center">
                  <div className="w-3 h-3 rounded-full bg-white" />
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-[#E21B70]/40 mt-0.5" />
              </div>
              <div className="absolute right-2 top-6 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-[#E21B70] border-2 border-white shadow-md flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-white" />
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-[#E21B70]/40 mt-0.5" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Image 2: Full-Screen Foodpanda Split Map Explorer Modal (portaled above page stacking contexts) */}
      {mapOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Explore restaurants on interactive Dhaka map"
            data-testid="split-map-explorer-modal"
            className="fixed inset-0 w-screen h-[100dvh] z-[9999] bg-white flex flex-col overflow-hidden"
          >
            {/* Top Bar */}
            <div className="min-h-[61px] px-4 sm:px-6 py-2.5 border-b border-neutral-200 bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0">
                <Navigation className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[#2E3138] truncate">
                  {isShopsMode
                    ? lang === 'bn'
                      ? 'গুলশান, বনানী ও বসুন্ধরা শপ ম্যাপ'
                      : 'Explore shops around you'
                    : lang === 'bn'
                    ? 'গুলশান, বনানী ও বসুন্ধরা রেস্টুরেন্ট ম্যাপ'
                    : 'Explore restaurants around you'}
                </h2>
                <p className="text-[11px] text-neutral-500 truncate">
                  {lang === 'bn'
                    ? `${visibleItems.length}টি ${isShopsMode ? 'শপ' : 'শাখা'} · ${openNowCount}টি এখন খোলা`
                    : `${visibleItems.length} of ${restaurants.length} Dhaka ${isShopsMode ? 'shops' : 'branches'} shown · ${openNowCount} Open Now`}
                </p>
              </div>
            </div>

            {/* Quick Area Filter Pills */}
            <div className="hidden xl:flex items-center gap-1.5">
              <button
                type="button"
                data-testid="map-area-filter-all"
                onClick={() => setAreaFilter('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  areaFilter === 'all'
                    ? 'bg-[#2E3138] text-white'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                {lang === 'bn' ? `সব এলাকা (${areaCounts.all})` : `All Areas (${areaCounts.all})`}
              </button>
              {FOODRON_SERVICE_AREAS.map((areaDef) => {
                const active = areaFilter === areaDef.code;
                return (
                  <button
                    key={areaDef.code}
                    type="button"
                    data-testid={`map-area-filter-${areaDef.code}`}
                    onClick={() => {
                      setAreaFilter(areaDef.code);
                      onChangeArea({
                        name: areaDef.name,
                        nameBn: areaDef.nameBn,
                        lat: areaDef.lat,
                        lng: areaDef.lng,
                      });
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                      active
                        ? 'bg-[#E21B70] text-white'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                    }`}
                  >
                    {lang === 'bn' ? areaDef.nameBn : areaDef.name} ({areaCounts[areaDef.code]})
                  </button>
                );
              })}
              <button
                type="button"
                data-testid="map-open-now-filter"
                onClick={() => setOnlyOpen((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  onlyOpen
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                }`}
              >
                {lang === 'bn' ? `এখন খোলা (${openNowCount})` : `Open Now (${openNowCount})`}
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="nearby-use-gps-btn"
                disabled={locatingGps}
                onClick={onUseGps}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neutral-200 hover:border-[#E21B70] text-xs font-bold text-[#2E3138] transition-colors disabled:opacity-60"
              >
                <LocateFixed className={`w-3.5 h-3.5 text-[#E21B70] ${locatingGps ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">
                  {locatingGps
                    ? lang === 'bn'
                      ? 'খুঁজছে...'
                      : 'Locating...'
                    : lang === 'bn'
                    ? 'আমার অবস্থান'
                    : 'Locate Me'}
                </span>
              </button>

              <button
                type="button"
                data-testid="close-split-map-btn"
                onClick={closeMap}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'তালিকায় ফিরুন' : 'Close map'}</span>
              </button>
            </div>
          </div>

            {/* Mobile Pane Switcher + Quick Area Filter Bar (< md) */}
            <div className="md:hidden px-3 py-2 border-b border-neutral-200 bg-[#FAFAFB] flex items-center justify-between gap-2 shrink-0">
              <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-0.5 shrink-0">
                <button
                  type="button"
                  data-testid="split-map-mobile-pane-map"
                  onClick={() => setMobilePane('map')}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                    mobilePane === 'map'
                      ? 'bg-[#E21B70] text-white'
                      : 'text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  {lang === 'bn' ? 'ম্যাপ' : 'Map'}
                </button>
                <button
                  type="button"
                  data-testid="split-map-mobile-pane-list"
                  onClick={() => setMobilePane('list')}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                    mobilePane === 'list'
                      ? 'bg-[#E21B70] text-white'
                      : 'text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  {lang === 'bn' ? `তালিকা (${visibleItems.length})` : `List (${visibleItems.length})`}
                </button>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setAreaFilter('all')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${
                    areaFilter === 'all' ? 'bg-[#2E3138] text-white' : 'bg-white border border-neutral-200 text-neutral-700'
                  }`}
                >
                  {lang === 'bn' ? 'সব' : 'All'}
                </button>
                {FOODRON_SERVICE_AREAS.map((areaDef) => (
                  <button
                    key={areaDef.code}
                    type="button"
                    onClick={() => {
                      setAreaFilter(areaDef.code);
                      onChangeArea({
                        name: areaDef.name,
                        nameBn: areaDef.nameBn,
                        lat: areaDef.lat,
                        lng: areaDef.lng,
                      });
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${
                      areaFilter === areaDef.code
                        ? 'bg-[#E21B70] text-white'
                        : 'bg-white border border-neutral-200 text-neutral-700'
                    }`}
                  >
                    {lang === 'bn' ? areaDef.nameBn : areaDef.name}
                  </button>
                ))}
              </div>
            </div>

          {/* 2-Column Split Body (Side-by-side on Tablet md+ & Desktop) */}
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Left Sidebar: FILTERS accordion + Scrollable Restaurant Cards */}
            <div
              className={`${
                mobilePane === 'list' ? 'flex flex-1' : 'hidden'
              } md:flex w-full md:w-[300px] lg:w-[380px] xl:w-[420px] md:border-r border-neutral-200 bg-white flex-col min-h-0 h-full shrink-0`}
            >
              {/* Collapsible FILTERS Card matching Image 2 */}
              <div className="p-3 border-b border-neutral-100 shrink-0">
                <button
                  type="button"
                  data-testid="split-map-filters-toggle"
                  onClick={() => setFiltersExpanded((v) => !v)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white hover:border-neutral-300 flex items-center justify-between text-xs font-extrabold uppercase tracking-wide text-[#2E3138] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#E21B70]" />
                    <span>{lang === 'bn' ? 'ফিল্টারসমূহ' : 'FILTERS'}</span>
                    {activeFilterCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] text-[10px]">
                        {activeFilterCount}
                      </span>
                    )}
                  </span>
                  {filtersExpanded ? (
                    <ChevronUp className="w-4 h-4 text-neutral-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-neutral-500" />
                  )}
                </button>

                {filtersExpanded && (
                  <div className="mt-2.5 p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-3 text-xs">
                    <div>
                      <p className="font-bold text-neutral-600 mb-1.5">
                        {lang === 'bn' ? 'সার্ভিস এলাকা' : 'Service Area'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAreaFilter('all')}
                          className={`px-2.5 py-1 rounded-lg font-bold ${
                            areaFilter === 'all'
                              ? 'bg-[#2E3138] text-white'
                              : 'bg-white border border-neutral-200 text-neutral-700'
                          }`}
                        >
                          All ({areaCounts.all})
                        </button>
                        {FOODRON_SERVICE_AREAS.map((a) => (
                          <button
                            key={a.code}
                            type="button"
                            onClick={() => {
                              setAreaFilter(a.code);
                              onChangeArea({
                                name: a.name,
                                nameBn: a.nameBn,
                                lat: a.lat,
                                lng: a.lng,
                              });
                            }}
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                              areaFilter === a.code
                                ? 'bg-[#E21B70] text-white'
                                : 'bg-white border border-neutral-200 text-neutral-700'
                            }`}
                          >
                            {lang === 'bn' ? a.nameBn : a.name} ({areaCounts[a.code]})
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="font-bold text-neutral-600 mb-1.5">
                        {isShopsMode
                          ? lang === 'bn'
                            ? 'শপের ধরন'
                            : 'Shop Type'
                          : lang === 'bn'
                          ? 'কুইজিন'
                          : 'Cuisine'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {availableCuisines.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setCuisineFilter(c)}
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                              cuisineFilter === c
                                ? 'bg-[#E21B70] text-white'
                                : 'bg-white border border-neutral-200 text-neutral-700'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-neutral-200/70">
                      <button
                        type="button"
                        onClick={() => setOnlyOpen((v) => !v)}
                        className={`px-2.5 py-1 rounded-lg font-bold border ${
                          onlyOpen
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-neutral-200 text-neutral-700'
                        }`}
                      >
                        {lang === 'bn' ? `এখন খোলা (${openNowCount})` : `Open Now (${openNowCount})`}
                      </button>
                      {totalWithOffersInPool > 0 && (
                        <button
                          type="button"
                          onClick={() => setOnlyOffers((v) => !v)}
                          className={`px-2.5 py-1 rounded-lg font-bold border inline-flex items-center gap-1 ${
                            onlyOffers
                              ? 'bg-amber-400 border-amber-500 text-neutral-900'
                              : 'bg-white border-neutral-200 text-neutral-700'
                          }`}
                        >
                          <Tag className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'অফার' : 'Offers'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAllPinLabels((v) => !v)}
                        className={`px-2.5 py-1 rounded-lg font-bold border ${
                          showAllPinLabels
                            ? 'bg-[#2E3138] border-[#2E3138] text-white'
                            : 'bg-white border-neutral-200 text-neutral-700'
                        }`}
                      >
                        {showAllPinLabels ? 'Pin Names: ON' : 'Pin Names: Compact'}
                      </button>
                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAreaFilter('all');
                            setCuisineFilter('All');
                            setOnlyOpen(false);
                            setOnlyOffers(false);
                          }}
                          className="ml-auto text-[11px] font-bold text-[#E21B70] hover:underline"
                        >
                          {lang === 'bn' ? 'সব রিসেট' : 'Reset'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Scrollable Restaurant List matching Image 2 Cards */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {visibleItems.length === 0 ? (
                  <div className="rounded-xl border border-neutral-200 p-8 text-center text-xs text-neutral-500 space-y-2">
                    <p>
                      {isShopsMode
                        ? lang === 'bn'
                          ? 'এই ফিল্টার অনুযায়ী কোনো শপ পাওয়া যায়নি।'
                          : 'No shops match your current filters.'
                        : lang === 'bn'
                        ? 'এই ফিল্টার অনুযায়ী কোনো রেস্টুরেন্ট পাওয়া যায়নি।'
                        : 'No restaurants match your current filters.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAreaFilter('all');
                        setCuisineFilter('All');
                        setOnlyOpen(false);
                        setOnlyOffers(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#E21B70] text-white text-[11px] font-bold"
                    >
                      {lang === 'bn'
                        ? `সব ${restaurants.length}টি দেখুন`
                        : `Show All ${restaurants.length} ${isShopsMode ? 'Shops' : 'Branches'}`}
                    </button>
                  </div>
                ) : (
                  visibleItems.map((entry) => {
                    const { restaurant } = entry;
                    const isSelected = selectedRestaurantEntry?.restaurant.id === restaurant.id;
                    const isFav = favoriteIds.includes(restaurant.id);
                    const offer = offerMetaByRestId.get(restaurant.id);
                    const live =
                      liveStatusByRestId.get(restaurant.id) || computeRestaurantLiveStatus(restaurant);

                    return (
                      <div
                        key={restaurant.id}
                        data-testid={`nearby-restaurant-card-${restaurant.id}`}
                        onClick={() => setSelectedRestaurantId(restaurant.id)}
                        className={`rounded-2xl border p-2.5 transition-all cursor-pointer space-y-2 ${
                          isSelected
                            ? 'border-2 border-[#E21B70] bg-[#FFF8FB] shadow-xs'
                            : 'border-neutral-200 bg-white hover:border-neutral-300'
                        }`}
                      >
                        <div className="relative h-28 sm:h-32 rounded-xl overflow-hidden bg-neutral-100">
                          <img
                            src={restaurant.coverUrl}
                            alt={restaurant.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {!live.isOpenNow && (
                            <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-white px-2 text-center">
                              <span className="text-xs font-extrabold">
                                {live.code === 'closed'
                                  ? lang === 'bn'
                                    ? live.closedUntilBn || live.labelBn
                                    : live.closedUntilEn || live.labelEn
                                  : lang === 'bn'
                                  ? live.labelBn
                                  : live.labelEn}
                              </span>
                            </div>
                          )}
                          {offer?.hasOffer && offer.badgeShortText && live.isOpenNow && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#E21B70] text-white text-[10px] font-extrabold shadow-xs">
                              {offer.badgeShortText}
                            </span>
                          )}
                          {onToggleFavorite && (
                            <button
                              type="button"
                              aria-label={`Favorite ${restaurant.name}`}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onToggleFavorite(restaurant.id);
                              }}
                              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 shadow flex items-center justify-center text-neutral-700 hover:text-[#E21B70]"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  isFav ? 'fill-[#E21B70] text-[#E21B70]' : ''
                                }`}
                              />
                            </button>
                          )}
                        </div>

                        <div className="px-0.5 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-extrabold text-sm text-[#2E3138] truncate">
                              {lang === 'bn' ? restaurant.nameBn : restaurant.name}
                            </h3>
                            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#2E3138] shrink-0 tabular-nums">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              <span>{Number(restaurant.rating).toFixed(1)}</span>
                              <span className="text-neutral-400 font-normal">
                                ({restaurant.reviewCount})
                              </span>
                            </span>
                          </div>

                          <p className="text-[11px] text-neutral-600 truncate">
                            {restaurant.priceTier} · {restaurant.cuisine} · {restaurant.area}
                          </p>

                          <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500 tabular-nums">
                            <span className="inline-flex items-center gap-1 truncate">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{entry.estimatedMinutes} min</span>
                              <span>·</span>
                              <span>{entry.distanceKm.toFixed(1)} km</span>
                            </span>

                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                closeMap();
                                onOpenRestaurant(restaurant.slug);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-[11px] font-bold shrink-0 transition-colors"
                            >
                              {isShopsMode
                                ? lang === 'bn'
                                  ? 'শপ দেখুন'
                                  : 'View Shop'
                                : lang === 'bn'
                                ? 'মেনু দেখুন'
                                : 'View Menu'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Panel: Full Interactive Map + "Search this area" Pink Pill + Selected Marker Card */}
            <div
              className={`${
                mobilePane === 'map' ? 'block flex-1' : 'hidden'
              } md:block flex-1 min-w-0 relative h-full bg-[#EEF2F6] overflow-hidden`}
            >
              {/* Top-Centered "Search this area" Pink Pill Button (offset below Map|Satellite on narrow phones) */}
              <div className="absolute top-14 md:top-3 left-1/2 -translate-x-1/2 z-[425] flex flex-col items-center gap-1.5 pointer-events-none">
                <button
                  type="button"
                  data-testid="map-search-this-area-btn"
                  onClick={handleSearchThisArea}
                  className="pointer-events-auto px-4 py-2 rounded-full bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-extrabold shadow-lg transition-all active:scale-95 whitespace-nowrap"
                >
                  {lang === 'bn' ? 'এই এলাকায় খুঁজুন' : 'Search this area'}
                </button>
                {areaSearchedNote && (
                  <span className="px-3 py-1 rounded-full bg-neutral-900/85 text-white text-[10px] font-bold shadow">
                    {areaSearchedNote}
                  </span>
                )}
              </div>

              <DhakaMapPicker
                mapsApiKey={mapsApiKey}
                lang={lang}
                center={{ lat: selectedArea.lat, lng: selectedArea.lng }}
                markerLabel={lang === 'bn' ? selectedArea.nameBn : selectedArea.name}
                pinType="user"
                interactive
                disableInteractiveOriginLine
                hidePositioningControls
                fitMode="nearby"
                showRiderZones={false}
                nearbyRestaurants={mapPins}
                selectedRestaurantId={selectedRestaurantEntry?.restaurant.id ?? null}
                onSelectRestaurantPin={(id) => {
                  setSelectedRestaurantId(id);
                }}
                showPinLabels={showAllPinLabels}
                onQuickGps={onUseGps}
                locatingGps={locatingGps}
                heightClass="h-full rounded-none border-0"
                onViewportCenterChange={(coords) => {
                  setPendingViewportCenter(coords);
                }}
                onSelectLocation={(coords) => {
                  onChangeArea({
                    name: coords.areaName || `Pinned (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
                    nameBn: coords.areaName || `পিন (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
                    lat: coords.lat,
                    lng: coords.lng,
                    displayName: coords.displayName,
                  });
                }}
              />

              {/* Floating Selected Marker Popup Card */}
              {selectedRestaurantEntry && (() => {
                const selRest = selectedRestaurantEntry.restaurant;
                const live = liveStatusByRestId.get(selRest.id) || computeRestaurantLiveStatus(selRest);
                const statusClass =
                  live.code === 'open_now'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : live.code === 'closed'
                    ? 'bg-neutral-200 text-neutral-700 border-neutral-300'
                    : 'bg-amber-100 text-amber-800 border-amber-200';
                return (
                  <div
                    data-testid="nearby-selected-restaurant-spotlight"
                    className="absolute bottom-3 left-2.5 right-2.5 sm:left-4 sm:right-auto sm:w-[420px] sm:max-w-[calc(100%-5rem)] z-[425] rounded-2xl border border-neutral-200 bg-white/98 backdrop-blur-xs p-2.5 sm:p-3.5 shadow-xl space-y-1.5 sm:space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1">
                        <img
                          src={selRest.logoUrl || selRest.coverUrl}
                          alt={selRest.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-cover border border-neutral-200 shrink-0 bg-white"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-extrabold text-xs sm:text-sm text-[#2E3138] truncate">
                              {lang === 'bn' ? selRest.nameBn : selRest.name}
                            </h3>
                            <span
                              data-testid="map-marker-live-status"
                              className={`px-1.5 sm:px-2 py-0.5 rounded border text-[10px] font-extrabold ${statusClass}`}
                            >
                              {lang === 'bn' ? live.labelBn : live.labelEn}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-700 flex items-start gap-1">
                            <MapPin className="w-3 h-3 text-[#E21B70] shrink-0 mt-0.5" />
                            <span className="font-semibold line-clamp-1 sm:line-clamp-2">{selRest.address}</span>
                          </p>
                          <p className="text-[11px] text-neutral-500 hidden sm:flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {selRest.openingHours}
                            </span>
                            {selRest.phone && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Phone className="w-3 h-3" />
                                {selRest.phone}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="map-marker-view-menu-btn"
                        onClick={() => {
                          closeMap();
                          onOpenRestaurant(selRest.slug);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shrink-0 transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>
                          {isShopsMode
                            ? lang === 'bn'
                              ? 'শপ দেখুন'
                              : 'View Shop'
                            : lang === 'bn'
                            ? 'মেনু দেখুন'
                            : 'View Menu'}
                        </span>
                      </button>
                    </div>

                    {!selRest.orderingEnabled && (
                      <p className="text-[10px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                        {lang === 'bn' ? live.directoryNoticeBn : live.directoryNoticeEn}
                      </p>
                    )}

                    {selectedOffer?.topCoupon && selRest.orderingEnabled && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyCouponCode(selectedOffer.topCoupon!.code)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E21B70]/10 border border-[#E21B70]/30 text-[#E21B70] text-[10px] font-extrabold font-mono-nums hover:bg-[#FFF0F6]"
                        >
                          <Copy className="w-2.5 h-2.5" />
                          <span>
                            {copiedLocalCode === selectedOffer.topCoupon.code
                              ? lang === 'bn'
                                ? 'কপি হয়েছে'
                                : 'Copied!'
                              : selectedOffer.topCoupon.code}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
