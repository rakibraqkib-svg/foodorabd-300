import React, { useMemo, useState } from 'react';
import {
  Bike,
  Clock,
  Copy,
  LocateFixed,
  MapPin,
  Navigation,
  ShoppingBag,
  Star,
  Tag,
} from 'lucide-react';
import {
  buildDhakaZoneMapOverlays,
  type DeliveryFinancialConfig,
  evaluateRestaurantLocationAvailability,
  filterRankedRestaurantsByOffer,
  formatBdt,
  formatDurationEstimate,
  formatMapRestaurantOfferBadge,
  rankNearbyRestaurants,
  resolveRestaurantSlugById,
  type RestaurantLocationAvailability,
} from '../lib/marketplace-logic';
import type { Coupon, DhakaZoneCoverageItem, Lang, Restaurant } from '../types/marketplace';
import { DhakaMapPicker, type NearbyRestaurantMapPin } from './DhakaMapPicker';

interface NearbyRestaurantsMapSectionProps {
  lang: Lang;
  mapsApiKey: string;
  restaurants: Restaurant[];
  coupons?: Coupon[];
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
  fulfillmentTab?: 'delivery' | 'pickup';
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
}

const RADIUS_OPTIONS: Array<{ value: number | null; labelEn: string; labelBn: string }> = [
  { value: 2, labelEn: 'Within 2 km', labelBn: '২ কিমি' },
  { value: 5, labelEn: 'Within 5 km', labelBn: '৫ কিমি' },
  { value: 10, labelEn: 'Within 10 km', labelBn: '১০ কিমি' },
  { value: null, labelEn: 'All Areas', labelBn: 'সব এলাকা' },
];

export function NearbyRestaurantsMapSection({
  lang,
  mapsApiKey,
  restaurants,
  coupons = [],
  onCopyCoupon,
  selectedArea,
  customerLocationActive = true,
  onToggleCustomerLocation,
  fulfillmentTab = 'delivery',
  onChangeArea,
  onUseGps,
  locatingGps,
  onOpenLocationModal,
  onOpenRestaurant,
  dhakaZoneCoverage,
  deliveryFinancialConfig,
}: NearbyRestaurantsMapSectionProps) {
  const [radiusKm, setRadiusKm] = useState<number | null>(5);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyOffers, setOnlyOffers] = useState(true);
  const [showAllPinLabels, setShowAllPinLabels] = useState(false);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<number | null>(null);
  const [copiedLocalCode, setCopiedLocalCode] = useState<string | null>(null);

  const zoneOverlays = useMemo(
    () => buildDhakaZoneMapOverlays(dhakaZoneCoverage, deliveryFinancialConfig),
    [dhakaZoneCoverage, deliveryFinancialConfig]
  );

  const ranked = useMemo(
    () =>
      rankNearbyRestaurants(restaurants, selectedArea.lat, selectedArea.lng, {
        radiusKm,
        onlyOpen,
        zoneOverlays,
        deliveryFinancialConfig,
      }),
    [restaurants, selectedArea.lat, selectedArea.lng, radiusKm, onlyOpen, zoneOverlays, deliveryFinancialConfig]
  );

  const baseItems = ranked.items.length > 0 ? ranked.items : ranked.nearestOutsideRadius;

  const availabilityByRestId = useMemo(() => {
    const map = new Map<number, RestaurantLocationAvailability>();
    for (const entry of baseItems) {
      map.set(
        entry.restaurant.id,
        evaluateRestaurantLocationAvailability(
          entry.restaurant,
          selectedArea.lat,
          selectedArea.lng,
          {
            maxDeliveryRadiusKm: radiusKm ?? 8,
            fulfillmentTab,
            deliveryFinancialConfig,
          }
        )
      );
    }
    return map;
  }, [baseItems, selectedArea.lat, selectedArea.lng, radiusKm, fulfillmentTab, deliveryFinancialConfig]);

  const totalAvailableInPool = useMemo(
    () => baseItems.filter((entry) => availabilityByRestId.get(entry.restaurant.id)?.isAvailableAtLocation).length,
    [baseItems, availabilityByRestId]
  );

  const availableFilteredItems = useMemo(() => {
    if (!onlyAvailable) return baseItems;
    return baseItems.filter((entry) => availabilityByRestId.get(entry.restaurant.id)?.isAvailableAtLocation);
  }, [baseItems, onlyAvailable, availabilityByRestId]);

  const visibleItems = useMemo(
    () => filterRankedRestaurantsByOffer(availableFilteredItems, onlyOffers, coupons),
    [availableFilteredItems, onlyOffers, coupons]
  );
  const showingExpandedFallback = ranked.items.length === 0 && ranked.nearestOutsideRadius.length > 0;
  const totalWithOffersInPool = useMemo(
    () => filterRankedRestaurantsByOffer(availableFilteredItems, true, coupons).length,
    [availableFilteredItems, coupons]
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
          isOpen: Boolean(entry.restaurant.isOpen),
          discountPct: entry.restaurant.discountPct,
          offerBadge: offer?.badgeShortText || null,
          couponCode: offer?.couponCode || null,
        };
      }),
    [visibleItems, offerMetaByRestId]
  );

  const selectedRestaurantEntry = useMemo(() => {
    if (!selectedRestaurantId) return visibleItems[0] || null;
    return visibleItems.find((i) => i.restaurant.id === selectedRestaurantId) || visibleItems[0] || null;
  }, [selectedRestaurantId, visibleItems]);

  const handleCopyCouponCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedLocalCode(code);
    onCopyCoupon?.(code);
    window.setTimeout(() => {
      setCopiedLocalCode((prev) => (prev === code ? null : prev));
    }, 2200);
  };

  if (restaurants.length === 0) return null;

  const selectedOffer = selectedRestaurantEntry
    ? offerMetaByRestId.get(selectedRestaurantEntry.restaurant.id)
    : null;
  const selectedAvailability = selectedRestaurantEntry
    ? availabilityByRestId.get(selectedRestaurantEntry.restaurant.id) || null
    : null;

  return (
    <section
      id="nearby-restaurants-map"
      data-testid="nearby-restaurants-map-section"
      className="scroll-mt-28 bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden"
    >
      {/* Clean Foodpanda-Style Top Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-neutral-100 bg-gradient-to-r from-[#FFF7FA] via-white to-[#FFF7FA] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FFF0F6] text-[#E21B70] text-[11px] font-extrabold uppercase tracking-wide">
              <Navigation className="w-3 h-3" />
              <span>{lang === 'bn' ? 'লাইভ ম্যাপ ও অফার' : 'Live Map & Offers'}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                customerLocationActive
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  customerLocationActive ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-400'
                }`}
              />
              {customerLocationActive
                ? lang === 'bn'
                  ? `লোকেশন চালু · ${totalAvailableInPool}টি রেস্টুরেন্ট পাওয়া যাচ্ছে`
                  : `Location ON · ${totalAvailableInPool} Available Here`
                : lang === 'bn'
                ? 'লোকেশন বন্ধ'
                : 'Location OFF'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#2E3138] tracking-tight">
            {onlyOffers
              ? lang === 'bn'
                ? 'ম্যাপে লাইভ অফার ও ডিসকাউন্ট'
                : 'Live Restaurant Offers on Map'
              : lang === 'bn'
              ? 'আপনার আশেপাশের রেস্টুরেন্ট ও অফার ম্যাপ'
              : 'Explore Nearby Restaurants & Offers on Map'}
          </h2>
          <p className="text-xs text-neutral-500">
            {onlyOffers
              ? lang === 'bn'
                ? 'ম্যাপে এখন শুধু অফারযুক্ত রেস্টুরেন্ট (যেমন: ১০%–১৫% ছাড় ও প্রোমো কোড) দেখানো হচ্ছে — যেকোনো পিনে ক্লিক করলেই সরাসরি রেস্টুরেন্ট ও খাবার খুলে যাবে।'
                : 'Showing restaurants with active offers (e.g. 10%–15% OFF & promo codes) — click any pin to open its menu & dishes directly.'
              : lang === 'bn'
              ? 'ম্যাপের যেকোনো পিন বা রেস্টুরেন্টে ক্লিক করলেই সরাসরি তার মেনু, খাবার ও অফার খুলে যাবে।'
              : 'Click any restaurant pin or card on the map to jump straight to its menu, dishes & offers.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleCustomerLocation && (
            <button
              type="button"
              data-testid="nearby-location-toggle-btn"
              onClick={onToggleCustomerLocation}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                customerLocationActive
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-white border-neutral-200 text-neutral-600 hover:border-[#E21B70]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  customerLocationActive ? 'bg-emerald-600' : 'bg-neutral-400'
                }`}
              />
              <span>
                {customerLocationActive
                  ? lang === 'bn'
                    ? 'লোকেশন ON'
                    : 'Location ON'
                  : lang === 'bn'
                  ? 'লোকেশন OFF'
                  : 'Location OFF'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLocationModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70] text-xs font-bold text-[#2E3138] transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
            <span className="max-w-[160px] truncate">
              {lang === 'bn' ? selectedArea.nameBn : selectedArea.name}
            </span>
          </button>

          <button
            type="button"
            data-testid="nearby-use-gps-btn"
            disabled={locatingGps}
            onClick={onUseGps}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
            <span>
              {locatingGps
                ? lang === 'bn'
                  ? 'অবস্থান খুঁজছে...'
                  : 'Locating...'
                : lang === 'bn'
                ? 'আমার অবস্থান (Locate Me)'
                : 'Locate Me (GPS)'}
            </span>
          </button>
        </div>
      </div>

      {/* Radius Filters, Available Here, Open Now & Offers Only Toggles */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-neutral-100 bg-neutral-50/70 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {RADIUS_OPTIONS.map((opt) => {
            const active = radiusKm === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                data-testid={`nearby-radius-${opt.value ?? 'all'}`}
                onClick={() => setRadiusKm(opt.value)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  active
                    ? 'bg-[#2E3138] text-white shadow-xs'
                    : 'bg-white border border-neutral-200 text-neutral-700 hover:border-[#E21B70]'
                }`}
              >
                {lang === 'bn' ? opt.labelBn : opt.labelEn}
              </button>
            );
          })}
          <button
            type="button"
            data-testid="nearby-only-available-btn"
            aria-pressed={onlyAvailable}
            onClick={() => setOnlyAvailable((v) => !v)}
            className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
              onlyAvailable
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                : 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            {lang === 'bn'
              ? `এখানে পাওয়া যায় (${totalAvailableInPool})`
              : `Available Here (${totalAvailableInPool})`}
          </button>
          <button
            type="button"
            onClick={() => setOnlyOpen((v) => !v)}
            className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
              onlyOpen
                ? 'bg-[#FFF0F6] border-[#E21B70] text-[#E21B70]'
                : 'bg-white border-neutral-200 text-neutral-600 hover:border-[#E21B70]'
            }`}
          >
            {lang === 'bn' ? 'শুধু খোলা' : 'Open Now'}
          </button>
          <button
            type="button"
            data-testid="nearby-only-offers-btn"
            aria-pressed={onlyOffers}
            onClick={() => setOnlyOffers((v) => !v)}
            className={`px-3 py-1.5 rounded-lg font-bold border inline-flex items-center gap-1.5 transition-colors ${
              onlyOffers
                ? 'bg-amber-400 border-amber-500 text-[#1F2937] shadow-xs'
                : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>
              {lang === 'bn' ? 'শুধু অফার' : 'Offers Only'}
              {totalWithOffersInPool > 0 ? ` (${totalWithOffersInPool})` : ''}
            </span>
          </button>
          <button
            type="button"
            data-testid="nearby-pin-labels-btn"
            aria-pressed={showAllPinLabels}
            onClick={() => setShowAllPinLabels((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg font-bold border transition-colors ${
              showAllPinLabels
                ? 'bg-[#2E3138] border-[#2E3138] text-white'
                : 'bg-white border-neutral-200 text-neutral-600 hover:border-[#E21B70]'
            }`}
            title={
              lang === 'bn'
                ? 'ম্যাপে সব রেস্টুরেন্টের নাম দেখান বা লুকান'
                : 'Show or hide restaurant names on map pins'
            }
          >
            {showAllPinLabels
              ? lang === 'bn'
                ? 'পিনের নাম: চালু'
                : 'Pin Names: ON'
              : lang === 'bn'
              ? 'পিনের নাম: কম'
              : 'Pin Names: Compact'}
          </button>
        </div>

        <p className="text-[11px] font-semibold text-neutral-500">
          {lang === 'bn'
            ? 'পিনে ক্লিক করলেই সরাসরি রেস্টুরেন্ট ও মেনু আইটেম ওপেন হবে — রাস্তা পরিষ্কার রাখতে পিন ছোট রাখা হয়েছে'
            : 'Click any pin to open that restaurant & its dishes directly — pins stay compact so map roads stay clear'}
        </p>
      </div>

      {/* Main Normal Map + Scrollable Foodpanda Restaurant Cards */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-3">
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
              const slug =
                resolveRestaurantSlugById(
                  visibleItems.map((entry) => entry.restaurant),
                  id
                ) || resolveRestaurantSlugById(restaurants, id);
              if (slug) {
                onOpenRestaurant(slug);
              }
            }}
            showPinLabels={showAllPinLabels}
            onQuickGps={onUseGps}
            locatingGps={locatingGps}
            heightClass="h-[310px] sm:h-[370px]"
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

          {/* Selected Pin Quick-Order Spotlight Bar */}
          {selectedRestaurantEntry && (
            <div
              data-testid="nearby-selected-restaurant-spotlight"
              className="rounded-xl border border-[#E21B70]/30 bg-[#FFF7FA] p-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <img
                  src={selectedRestaurantEntry.restaurant.logoUrl || selectedRestaurantEntry.restaurant.coverUrl}
                  alt={selectedRestaurantEntry.restaurant.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-white shadow-xs shrink-0 bg-white"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-extrabold text-sm text-[#2E3138] truncate">
                      {lang === 'bn'
                        ? selectedRestaurantEntry.restaurant.nameBn
                        : selectedRestaurantEntry.restaurant.name}
                    </h3>
                    <span className="px-1.5 py-0.5 rounded bg-white border border-neutral-200 text-[10px] font-bold text-[#E21B70] tabular-nums">
                      {selectedRestaurantEntry.distanceKm.toFixed(1)} {lang === 'bn' ? 'কিমি' : 'km'}
                    </span>
                    {selectedAvailability && (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                          selectedAvailability.availabilityStatus === 'available'
                            ? 'bg-emerald-100 text-emerald-800'
                            : selectedAvailability.availabilityStatus === 'outside_zone'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {selectedAvailability.availabilityStatus === 'available'
                          ? lang === 'bn'
                            ? '✓ পাওয়া যাচ্ছে'
                            : '✓ Available here'
                          : selectedAvailability.availabilityStatus === 'outside_zone'
                          ? lang === 'bn'
                            ? 'এরিয়ার বাইরে'
                            : 'Outside zone'
                          : lang === 'bn'
                          ? 'এখন বন্ধ'
                          : 'Closed'}
                      </span>
                    )}
                    {selectedOffer?.hasOffer && selectedOffer.badgeShortText && (
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-[#1F2937] text-[10px] font-extrabold">
                        🏷️ {selectedOffer.badgeShortText}
                      </span>
                    )}
                    {selectedOffer?.topCoupon && (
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
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-600 truncate flex items-center gap-1 flex-wrap">
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#2E3138]">
                      <MapPin className="w-3 h-3 text-[#E21B70] shrink-0" />
                      {selectedRestaurantEntry.restaurant.area}
                    </span>
                    <span>· {selectedRestaurantEntry.restaurant.cuisine} ·</span>
                    <span>{formatDurationEstimate(selectedRestaurantEntry.estimatedMinutes, lang, 'compact')} ·</span>
                    <span>{lang === 'bn' ? 'ডেলিভারি' : 'Delivery'} {formatBdt(selectedRestaurantEntry.estimatedDeliveryFee, lang)}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenRestaurant(selectedRestaurantEntry.restaurant.slug)}
                className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shrink-0 transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'মেনু ও অর্ডার' : 'Order Now'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Side: Nearby Restaurants Cards */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-[#2E3138]">
              {showingExpandedFallback
                ? lang === 'bn'
                  ? `নিকটবর্তী রেস্টুরেন্ট (${visibleItems.length})`
                  : `Closest Available Restaurants (${visibleItems.length})`
                : lang === 'bn'
                ? `কাছাকাছি রেস্টুরেন্ট (${visibleItems.length})`
                : `Nearby Restaurants (${visibleItems.length})`}
            </h3>
            {showingExpandedFallback && (
              <button
                type="button"
                onClick={() => setRadiusKm(null)}
                className="text-[11px] font-bold text-[#E21B70] hover:underline"
              >
                {lang === 'bn' ? 'সব এলাকা দেখুন' : 'Show All Areas'}
              </button>
            )}
          </div>

          {showingExpandedFallback && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800">
              {lang === 'bn'
                ? `${radiusKm} কিমি-র মধ্যে রেস্টুরেন্ট নেই — নিকটতম ${visibleItems.length}টি রেস্টুরেন্ট দেখানো হচ্ছে।`
                : `No restaurants inside ${radiusKm} km — showing the ${visibleItems.length} closest restaurants instead.`}
            </div>
          )}

          {visibleItems.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 p-8 text-center text-xs text-neutral-500 space-y-2">
              <p>
                {lang === 'bn'
                  ? 'এই ফিল্টার অনুযায়ী কোনো রেস্টুরেন্ট পাওয়া যায়নি।'
                  : 'No restaurants match your current filters.'}
              </p>
              {onlyOffers && (
                <button
                  type="button"
                  onClick={() => setOnlyOffers(false)}
                  className="px-3 py-1.5 rounded-lg bg-[#E21B70] text-white text-[11px] font-bold"
                >
                  {lang === 'bn' ? 'সব রেস্টুরেন্ট দেখুন' : 'Show All Restaurants'}
                </button>
              )}
            </div>
          ) : (
            <div className="max-h-[430px] lg:max-h-[470px] overflow-y-auto pr-1 space-y-2.5">
              {visibleItems.map((entry) => {
                const { restaurant } = entry;
                const isSelected = selectedRestaurantEntry?.restaurant.id === restaurant.id;
                const offer = offerMetaByRestId.get(restaurant.id);
                const locAvail = availabilityByRestId.get(restaurant.id);
                return (
                  <div
                    key={restaurant.id}
                    data-testid={`nearby-restaurant-card-${restaurant.id}`}
                    onClick={() => {
                      setSelectedRestaurantId(restaurant.id);
                      onOpenRestaurant(restaurant.slug);
                    }}
                    className={`rounded-xl border p-3 transition-all cursor-pointer flex items-center gap-3 ${
                      isSelected
                        ? 'border-[#E21B70] bg-[#FFF5F9] shadow-xs'
                        : 'border-neutral-200 bg-white hover:border-[#E21B70]/50'
                    }`}
                  >
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                      <img
                        src={restaurant.coverUrl}
                        alt={restaurant.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {offer?.hasOffer && offer.badgeShortText && restaurant.isOpen && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#E21B70] text-white text-[9px] font-extrabold shadow-xs">
                          {offer.badgeShortText}
                        </span>
                      )}
                      {!restaurant.isOpen && (
                        <span className="absolute inset-0 bg-black/55 text-white text-[10px] font-bold flex items-center justify-center">
                          {lang === 'bn' ? 'বন্ধ' : 'Closed'}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-extrabold text-sm text-[#2E3138] truncate">
                          {lang === 'bn' ? restaurant.nameBn : restaurant.name}
                        </h4>
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-extrabold shrink-0">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{Number(restaurant.rating).toFixed(1)}</span>
                        </span>
                      </div>

                      <p className="text-[11px] text-neutral-600 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#E21B70] shrink-0" />
                        <span className="font-bold text-[#2E3138]">{restaurant.area}</span>
                        <span className="text-neutral-400">·</span>
                        <span>{restaurant.cuisine}</span>
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-neutral-700 tabular-nums">
                        <span className="inline-flex items-center gap-1 text-[#E21B70] font-extrabold">
                          <MapPin className="w-3 h-3" />
                          {entry.distanceKm.toFixed(1)} {lang === 'bn' ? 'কিমি' : 'km'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-neutral-400" />
                          {formatDurationEstimate(entry.estimatedMinutes, lang, 'compact')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Bike className="w-3 h-3 text-emerald-600" />
                          {formatBdt(entry.estimatedDeliveryFee, lang)}
                        </span>
                      </div>

                      {offer?.topCoupon && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              handleCopyCouponCode(offer.topCoupon!.code);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-extrabold font-mono-nums hover:bg-amber-100"
                          >
                            <Tag className="w-2.5 h-2.5 text-[#E21B70]" />
                            <span>{offer.topCoupon.code}</span>
                            <span className="font-sans font-bold text-[#E21B70]">
                              · {copiedLocalCode === offer.topCoupon.code ? '✓' : lang === 'bn' ? 'কপি' : 'Copy'}
                            </span>
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            locAvail?.availabilityStatus === 'available'
                              ? 'bg-emerald-50 text-emerald-700'
                              : locAvail?.availabilityStatus === 'outside_zone'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-neutral-100 text-neutral-500'
                          }`}
                        >
                          {locAvail?.availabilityStatus === 'available'
                            ? lang === 'bn'
                              ? '✓ এই লোকেশনে চালু'
                              : '✓ Available here'
                            : locAvail?.availabilityStatus === 'outside_zone'
                            ? lang === 'bn'
                              ? 'ডেলিভারি এরিয়ার বাইরে'
                              : 'Outside delivery zone'
                            : lang === 'bn'
                            ? 'এখন বন্ধ'
                            : 'Currently closed'}
                        </span>

                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onOpenRestaurant(restaurant.slug);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-[11px] font-bold transition-colors shrink-0"
                        >
                          {lang === 'bn' ? 'অর্ডার করুন →' : 'Order →'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

