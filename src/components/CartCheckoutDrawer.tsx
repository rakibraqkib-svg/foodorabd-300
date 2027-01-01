import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bike,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Heart,
  Mail,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  StickyNote,
  Store,
  Tag,
  Trash2,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { LottieIcon } from './LottieIcon';
import { FieldGuideNote, StepGuideSidebar } from './FieldGuideTooltip';
import {
  evaluateDynamicFieldGuide,
  evaluateEmailGuide,
  evaluatePhoneGuide,
  type StepGuideItem,
} from '../lib/field-guide';
import foodBagAnimation from '../assets/lottie/foodBag.json';
import emptyCartImage from '../assets/images/foodron_empty_cart_1797925040165.jpg';
import {
  computeRestaurantLiveStatus,
  FOODRON_SERVICE_AREAS,
} from '../lib/foodron-directory-logic';
import {
  calculateAllBangladeshDeliveryRate,
  DHAKA_ONLY_DELIVERY_AREAS,
  matchDhakaOnlyDeliveryArea,
  validateDhakaOnlyDeliveryArea,
} from '../lib/all-bangladesh-delivery';
import {
  CART_QUICK_NOTE_CHIPS,
  hasQuickNoteChip,
  toggleQuickNoteChip,
} from '../lib/cart-instructions';
import {
  MAX_RIDER_TIP_BDT,
  parseCustomRiderTipInput,
  RIDER_TIP_PRESETS,
} from '../lib/rider-tip';
import {
  calculateBillSplit,
  formatBillSplitShareText,
} from '../lib/storefront-enhancements';
import {
  formatScheduledDeliveryLabel,
  getAvailableDeliverySlots,
  type ScheduledDayKey,
} from '../lib/scheduled-delivery';
import {
  BANGLADESH_DELIVERY_SERVICES,
  type BangladeshDeliveryServiceCode,
  calculateCartItemUnitPrice,
  calculateCartSubtotal,
  calculateSplitOrderFinancials,
  type CartItemInput,
  convertBdtToCurrency,
  DEFAULT_DELIVERY_FINANCIAL_CONFIG,
  DEFAULT_PAYMENT_GATEWAYS,
  type DeliveryFinancialConfig,
  type DeliveryMode,
  formatBdt,
  formatDurationEstimate,
  formatResolvedMapAddress,
  getBangladeshDeliveryServiceMeta,
  isGatewaySelectableAtCheckout,
  matchDhakaDeliveryZone,
  type PaymentMethod,
  selectAutoBangladeshiDeliveryService,
  toPublicPaymentGatewayView,
} from '../lib/marketplace-logic';
import { isValidCoordinatePair, validateContactPhone } from '../lib/order-security';
import { AddressSearchInput, saveRecentAddress } from './AddressSearchInput';
import { DhakaMapPicker } from './DhakaMapPicker';
import type {
  DhakaZoneCoverageItem,
  FoodronServiceAreaItem,
  Lang,
  PublicPaymentGateway,
  Restaurant,
} from '../types/marketplace';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cartItems: CartItemInput[];
  restaurant: Restaurant | null;
  allRestaurants?: Restaurant[];
  lang: Lang;
  mapsApiKey: string;
  paymentGateways?: PublicPaymentGateway[];
  deliveryFinancialConfig?: DeliveryFinancialConfig | null;
  dhakaZoneCoverage?: DhakaZoneCoverageItem[];
  serviceAreas?: FoodronServiceAreaItem[];
  selectedArea: { name: string; lat: number; lng: number; displayName?: string };
  customerName: string;
  customerEmail?: string;
  onUpdateQty: (idx: number, delta: number) => void;
  onUpdateItemInstructions?: (idx: number, value: string) => void;
  onRemoveItem: (idx: number) => void;
  onClearCart: () => void;
  onOrderCreated: (
    orderId: number,
    trackingToken?: string,
    meta?: { orderNumber?: string; restaurantName?: string; estimatedMinutes?: number }
  ) => void;
}

const DEFAULT_FOOD_THUMB = '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg';

function CartItemThumbnail({
  src,
  fallbackSrc,
  alt,
  sizeClass = 'w-14 h-14',
}: {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  sizeClass?: string;
}) {
  const primary = (src || '').trim();
  const secondary = (fallbackSrc || '').trim() || DEFAULT_FOOD_THUMB;
  const [activeSrc, setActiveSrc] = useState<string>(primary || secondary);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(primary || secondary);
    setFailed(false);
  }, [primary, secondary]);

  if (!activeSrc || failed) {
    return (
      <div
        className={`${sizeClass} rounded-xl bg-[#FFF0F6] border border-pink-200 text-[#E21B70] flex items-center justify-center shrink-0`}
      >
        <UtensilsCrossed className="w-5 h-5" />
      </div>
    );
  }
  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (activeSrc !== secondary && secondary) {
          setActiveSrc(secondary);
        } else if (activeSrc !== DEFAULT_FOOD_THUMB) {
          setActiveSrc(DEFAULT_FOOD_THUMB);
        } else {
          setFailed(true);
        }
      }}
      className={`${sizeClass} rounded-xl object-cover border border-neutral-200 bg-neutral-50 shrink-0`}
    />
  );
}

export function CartCheckoutDrawer({
  open,
  onClose,
  cartItems,
  restaurant,
  allRestaurants,
  lang,
  mapsApiKey,
  paymentGateways,
  deliveryFinancialConfig,
  dhakaZoneCoverage,
  serviceAreas,
  selectedArea,
  customerName,
  customerEmail,
  onUpdateQty,
  onUpdateItemInstructions,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: CartCheckoutDrawerProps) {
  const itemsByRestaurant = React.useMemo(() => {
    const map = new Map<number, CartItemInput[]>();
    for (const item of cartItems) {
      const restId = Number(item.restaurantId) || restaurant?.id || 1;
      const list = map.get(restId) || [];
      list.push(item);
      map.set(restId, list);
    }
    return map;
  }, [cartItems, restaurant]);

  const primaryRestaurant =
    restaurant ||
    allRestaurants?.find((r) => r.id === cartItems[0]?.restaurantId) ||
    null;
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitPeople, setSplitPeople] = useState(2);
  const [splitCopied, setSplitCopied] = useState(false);
  const selectableGateways = React.useMemo(() => {
    const source =
      paymentGateways && paymentGateways.length > 0
        ? paymentGateways
        : DEFAULT_PAYMENT_GATEWAYS.map((g) => toPublicPaymentGatewayView(g, false));
    const filtered = source.filter(isGatewaySelectableAtCheckout);
    return filtered.length > 0
      ? filtered
      : DEFAULT_PAYMENT_GATEWAYS.map((g) => toPublicPaymentGatewayView(g, false));
  }, [paymentGateways]);

  const onlineGateways = React.useMemo(() => {
    const onlineOnly = selectableGateways.filter((g) => g.code !== 'cod');
    return onlineOnly.length > 0 ? onlineOnly : selectableGateways;
  }, [selectableGateways]);

  const [paymentOptionMode, setPaymentOptionMode] = useState<
    'online_food_cash_delivery' | 'full_online' | 'pay_after_delivery_bkash'
  >(() =>
    restaurant?.deliveryMode === 'restaurant' || restaurant?.pricingMode === 'affiliate_markup'
      ? 'pay_after_delivery_bkash'
      : 'online_food_cash_delivery'
  );

  const activeGateways = React.useMemo(() => {
    if (paymentOptionMode === 'pay_after_delivery_bkash') {
      const bkashOnly = onlineGateways.filter((g) => g.code === 'bkash');
      return bkashOnly.length > 0 ? bkashOnly : onlineGateways;
    }
    return paymentOptionMode === 'online_food_cash_delivery' ? onlineGateways : selectableGateways;
  }, [paymentOptionMode, onlineGateways, selectableGateways]);

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    freeDelivery: boolean;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const allowedAreas = React.useMemo(() => {
    if (serviceAreas && serviceAreas.length > 0) {
      const mapped = FOODRON_SERVICE_AREAS.map((def) => {
        const dbRow = serviceAreas.find((s) => s.code === def.code);
        return {
          ...def,
          isActive: dbRow ? dbRow.isActive : true,
          deliveryFee: dbRow ? dbRow.deliveryFee : def.defaultDeliveryFee,
          minOrder: dbRow ? dbRow.minOrder : def.defaultMinOrder,
        };
      });
      const activeOnly = mapped.filter((a) => a.isActive);
      return activeOnly.length > 0 ? activeOnly : mapped;
    }
    return FOODRON_SERVICE_AREAS.map((def) => ({
      ...def,
      isActive: true,
      deliveryFee: def.defaultDeliveryFee,
      minOrder: def.defaultMinOrder,
    }));
  }, [serviceAreas]);

  const initialMatchedArea =
    matchDhakaOnlyDeliveryArea(selectedArea.name) || DHAKA_ONLY_DELIVERY_AREAS[0];

  const [name, setName] = useState(customerName || '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(customerEmail || '');
  const [area, setArea] = useState<string>(initialMatchedArea.name);
  const [addressLine, setAddressLine] = useState(
    () =>
      formatResolvedMapAddress({
        displayName: selectedArea.displayName,
        areaName: initialMatchedArea.name,
        lat: initialMatchedArea.lat,
        lng: initialMatchedArea.lng,
      }) || `${initialMatchedArea.name}, Dhaka, Bangladesh`
  );
  const [coords, setCoords] = useState({
    lat: initialMatchedArea.lat,
    lng: initialMatchedArea.lng,
  });
  const [instructions, setInstructions] = useState('');
  const [tipAmount, setTipAmount] = useState(0);
  const [customTipMode, setCustomTipMode] = useState(false);
  const [customTipInput, setCustomTipInput] = useState('');
  const [scheduleMode, setScheduleMode] = useState<'asap' | 'scheduled'>('asap');
  const [scheduleDay, setScheduleDay] = useState<ScheduledDayKey>('today');
  const [scheduledFor, setScheduledFor] = useState('');
  const [deliveryServiceCode, setDeliveryServiceCode] = useState<BangladeshDeliveryServiceCode>(() =>
    selectAutoBangladeshiDeliveryService({
      restaurantDeliveryMode: restaurant?.deliveryMode || 'third_party',
    }).code
  );
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(() =>
    selectAutoBangladeshiDeliveryService({
      restaurantDeliveryMode: restaurant?.deliveryMode || 'third_party',
    }).mode
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => activeGateways[0]?.code || 'bkash');
  const [quoteFee, setQuoteFee] = useState<number>(restaurant?.deliveryFee ?? 49);
  const [quoteEta, setQuoteEta] = useState<number>(restaurant?.deliveryTimeMin ?? 25);
  const [quoteDistanceKm, setQuoteDistanceKm] = useState<number | null>(null);
  const [quoteWeather, setQuoteWeather] = useState<string>('');
  const [usdRate, setUsdRate] = useState<number>(0.00833);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeGateways.some((g) => g.code === paymentMethod)) {
      setPaymentMethod(activeGateways[0]?.code || 'bkash');
    }
  }, [activeGateways, paymentMethod]);

  useEffect(() => {
    const matched = matchDhakaOnlyDeliveryArea(selectedArea.name);
    if (!matched) return;
    setArea(matched.name);
    setCoords({ lat: matched.lat, lng: matched.lng });
    const resolved = formatResolvedMapAddress({
      displayName: selectedArea.displayName,
      areaName: matched.name,
      lat: matched.lat,
      lng: matched.lng,
    });
    if (resolved) {
      setAddressLine(resolved);
    }
  }, [selectedArea]);

  useEffect(() => {
    setName(customerName || '');
  }, [customerName]);

  useEffect(() => {
    setEmail(customerEmail || '');
  }, [customerEmail]);

  useEffect(() => {
    if (restaurant) {
      const autoService = selectAutoBangladeshiDeliveryService({
        restaurantDeliveryMode: restaurant.deliveryMode,
      });
      setDeliveryServiceCode(autoService.code);
      setDeliveryMode(autoService.mode);
      if (restaurant.deliveryMode === 'restaurant' || restaurant.pricingMode === 'affiliate_markup') {
        setPaymentOptionMode('pay_after_delivery_bkash');
        setPaymentMethod('bkash');
      }
      setQuoteFee(Math.max(autoService.minBaseFee, restaurant.deliveryFee ?? 49));
      setQuoteEta((restaurant.deliveryTimeMin ?? 25) + autoService.etaOffsetMin);
      setAppliedCoupon(null);
      setCouponError(null);
    }
  }, [restaurant?.id]);

  useEffect(() => {
    if (cartItems.length === 0) {
      setStep('cart');
      setAppliedCoupon(null);
      setCouponError(null);
      setTipAmount(0);
      setCustomTipMode(false);
      setCustomTipInput('');
      setScheduleMode('asap');
      setScheduleDay('today');
      setScheduledFor('');
    }
  }, [cartItems.length]);

  useEffect(() => {
    if (!open) return;
    apiFetch<{ rates?: { USD?: number } }>('/api/free/rates')
      .then((res) => {
        if (res.rates?.USD) setUsdRate(res.rates.USD);
      })
      .catch(() => {
        // fallback rate preserved
      });
  }, [open]);

  useEffect(() => {
    if (!restaurant) return;
    apiFetch<{
      quote: {
        fee: number;
        etaMinutes: number;
        distanceKm?: number;
        weatherLabel?: string;
        rainBufferMin?: number;
        serviceCode?: BangladeshDeliveryServiceCode;
      };
    }>('/api/delivery/quote', {
      method: 'POST',
      body: JSON.stringify({
        restaurantId: restaurant.id,
        dropoffLat: coords.lat,
        dropoffLng: coords.lng,
        dropoffArea: area,
        deliveryMode,
        deliveryServiceCode,
      }),
    })
      .then((res) => {
        setQuoteFee(res.quote.fee);
        setQuoteEta(res.quote.etaMinutes);
        setQuoteDistanceKm(typeof res.quote.distanceKm === 'number' ? res.quote.distanceKm : null);
        setQuoteWeather(res.quote.weatherLabel || '');
      })
      .catch(() => {
        const meta = getBangladeshDeliveryServiceMeta(deliveryServiceCode);
        const fallbackCalc = calculateAllBangladeshDeliveryRate({
          area,
          fallbackFee: Math.max(meta.minBaseFee, restaurant.deliveryFee),
          etaMinutes: (restaurant.deliveryTimeMin ?? 25) + meta.etaOffsetMin,
        });
        setQuoteFee(fallbackCalc.fee);
        setQuoteEta(fallbackCalc.etaMinutes);
      });
  }, [restaurant, coords.lat, coords.lng, area, deliveryMode, deliveryServiceCode]);

  if (!open) return null;

  const subtotal = calculateCartSubtotal(cartItems);
  const currentBdRate = calculateAllBangladeshDeliveryRate({
    area: matchDhakaOnlyDeliveryArea(area)?.name || DHAKA_ONLY_DELIVERY_AREAS[0].name,
    fallbackFee: quoteFee,
    etaMinutes: quoteEta,
  });
  const effectiveDeliveryFee = appliedCoupon?.freeDelivery ? 0 : quoteFee;
  const activeFinancialConfig = deliveryFinancialConfig || DEFAULT_DELIVERY_FINANCIAL_CONFIG;
  const financials = calculateSplitOrderFinancials({
    subtotal,
    discountAmount: appliedCoupon?.discountAmount ?? 0,
    deliveryFee: effectiveDeliveryFee,
    serviceFee: 10,
    commissionType: primaryRestaurant?.commissionType || 'percentage',
    commissionRate: Number(primaryRestaurant?.commissionRate ?? 15),
    fixedCommission: primaryRestaurant?.fixedCommission ?? 0,
    pricingMode: primaryRestaurant?.pricingMode,
    paymentMethod: paymentOptionMode === 'pay_after_delivery_bkash' ? 'bkash' : paymentMethod,
    paymentSplitMode: paymentOptionMode,
    riderEarningRule: activeFinancialConfig.riderEarningRule,
    tipAmount,
  });
  const matchedAreaZone = matchDhakaDeliveryZone(area);
  const matchedZoneCoverage = matchedAreaZone
    ? dhakaZoneCoverage?.find((z) => z.zoneCode === matchedAreaZone.code) || null
    : null;

  const handleApplyCoupon = async () => {
    if (!primaryRestaurant || !couponInput.trim()) return;
    setCouponError(null);
    try {
      const res = await apiFetch<{
        valid: boolean;
        discountAmount: number;
        deliveryFeeAfterCoupon: number;
        reason?: string;
        coupon?: { code: string; type: string };
      }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code: couponInput.trim(),
          subtotal,
          deliveryFee: quoteFee,
          restaurantId: primaryRestaurant.id,
        }),
      });
      if (!res.valid) {
        setCouponError(res.reason || 'Invalid coupon');
        setAppliedCoupon(null);
        return;
      }
      setAppliedCoupon({
        code: res.coupon?.code || couponInput.trim().toUpperCase(),
        discountAmount: res.discountAmount,
        freeDelivery: res.deliveryFeeAfterCoupon === 0 && quoteFee > 0,
      });
    } catch (err: unknown) {
      setCouponError(err instanceof Error ? err.message : 'Coupon check failed');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setSubmitError(null);

    const trimmedName = name.trim();
    const trimmedAddress = addressLine.trim();
    const trimmedArea = area.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setSubmitError(lang === 'bn' ? 'সঠিক নাম লিখুন (কমপক্ষে ২ অক্ষর)।' : 'Please enter your full name (min 2 characters).');
      return;
    }
    const phoneCheck = validateContactPhone(phone);
    if (phoneCheck.valid === false) {
      setSubmitError(phoneCheck.reason);
      return;
    }
    if (trimmedAddress.length < 5) {
      setSubmitError(lang === 'bn' ? 'সঠিক ডেলিভারি ঠিকানা লিখুন।' : 'Please enter your complete delivery address.');
      return;
    }
    const areaCheck = validateDhakaOnlyDeliveryArea(trimmedArea, serviceAreas);
    if (areaCheck.valid === false) {
      setSubmitError(
        lang === 'bn'
          ? 'বর্তমানে শুধুমাত্র ঢাকা সিটির ভেতরে ডেলিভারি দেওয়া হয়। অনুগ্রহ করে ঢাকার একটি এলাকা সিলেক্ট করুন।'
          : areaCheck.reason
      );
      return;
    }
    if (!isValidCoordinatePair(coords.lat, coords.lng)) {
      setSubmitError(lang === 'bn' ? 'ম্যাপে সঠিক ডেলিভারি পিন নির্ধারণ করুন।' : 'Please pin a valid delivery location on the map.');
      return;
    }

    setSubmitting(true);

    try {
      const restIds = Array.from(itemsByRestaurant.keys());
      const createdOrders: Array<{
        id: number;
        trackingToken?: string;
        orderNumber?: string;
        restaurantName?: string;
        estimatedMinutes?: number;
      }> = [];

      for (let restIdx = 0; restIdx < restIds.length; restIdx++) {
        const restId = restIds[restIdx];
        const items = itemsByRestaurant.get(restId) || [];

        const res = await apiFetch<{
          order: {
            id: number;
            trackingToken?: string;
            orderNumber?: string;
            restaurantName?: string;
            estimatedMinutes?: number;
          };
        }>('/api/orders', {
          method: 'POST',
          body: JSON.stringify({
            restaurantId: restId,
            customerName: trimmedName,
            customerPhone: phoneCheck.normalized,
            customerEmail: trimmedEmail || undefined,
            deliveryAddress: trimmedAddress,
            deliveryArea: areaCheck.area.name,
            deliveryLat: coords.lat,
            deliveryLng: coords.lng,
            deliveryInstructions: instructions.trim(),
            specialInstructions: instructions.trim(),
            deliveryMode,
            deliveryServiceCode,
            paymentMethod,
            paymentSplitMode: financials.paymentSplitMode,
            couponCode: appliedCoupon?.code || '',
            tipAmount: restIdx === 0 ? tipAmount : 0,
            scheduledFor: scheduleMode === 'scheduled' ? scheduledFor : '',
            items: items.map((i) => ({
              foodItemId: i.foodItemId,
              quantity: i.quantity,
              variationName: i.variationName,
              addons: i.addons.map((a) => a.name),
              specialInstructions: i.specialInstructions?.trim() || instructions.trim() || undefined,
            })),
          }),
        });
        createdOrders.push(res.order);
      }

      onClearCart();
      setTipAmount(0);
      setCustomTipMode(false);
      setCustomTipInput('');
      setScheduleMode('asap');
      setScheduleDay('today');
      setScheduledFor('');
      setStep('cart');
      if (createdOrders.length > 0) {
        const primaryOrder = createdOrders[0];
        const combinedOrderNumbers = createdOrders
          .map((o) => o.orderNumber)
          .filter(Boolean)
          .join(', ');
        const combinedRestNames = createdOrders
          .map((o) => o.restaurantName)
          .filter(Boolean)
          .join(' + ');

        onOrderCreated(primaryOrder.id, primaryOrder.trackingToken, {
          orderNumber: combinedOrderNumbers || primaryOrder.orderNumber,
          restaurantName: combinedRestNames || primaryOrder.restaurantName || primaryRestaurant?.name,
          estimatedMinutes: primaryOrder.estimatedMinutes ?? quoteEta,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Order submission failed';
      if (/unauthorized|missing or invalid authentication/i.test(msg)) {
        setSubmitError(
          lang === 'bn'
            ? 'অর্ডার করতে অনুগ্রহ করে লগইন করুন অথবা Demo Customer দিয়ে সাইন-ইন করুন।'
            : 'Please sign in (or click Demo Customer) to place your order.'
        );
      } else {
        setSubmitError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[500] flex justify-end bg-black/45"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl"
      >
        <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#E21B70]" />
            <h2 className="font-bold text-[#2E3138] text-base">
              {step === 'cart'
                ? lang === 'bn'
                  ? 'আপনার কার্ট'
                  : 'Your Cart'
                : lang === 'bn'
                ? 'চেকআউট ও পেমেন্ট'
                : 'Checkout & Payment'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close cart drawer"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <img
              src={emptyCartImage}
              alt={lang === 'bn' ? 'খালি কার্ট' : 'Empty food delivery cart'}
              className="w-40 h-40 object-cover rounded-3xl border border-[#F8BBD0]/70 shadow-sm mb-4"
            />
            <p className="font-bold text-base text-[#2E3138]">
              {lang === 'bn' ? 'আপনার কার্ট খালি' : 'Your cart is empty'}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              {lang === 'bn'
                ? 'অর্ডার করতে পছন্দের রেস্টুরেন্ট থেকে খাবার যোগ করুন।'
                : 'Add dishes from any restaurant to begin.'}
            </p>
          </div>
        ) : step === 'cart' ? (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {(primaryRestaurant || itemsByRestaurant.size > 0) && (
                <div className="pb-3 border-b border-neutral-100">
                  <p className="text-xs text-neutral-500">
                    {lang === 'bn' ? 'রেস্টুরেন্ট' : 'Ordering from'}
                  </p>
                  <p className="font-bold text-[#2E3138]">
                    {itemsByRestaurant.size > 1 ? (
                      Array.from(itemsByRestaurant.keys())
                        .map((id) => {
                          const r =
                            allRestaurants?.find((x) => x.id === id) ||
                            (primaryRestaurant?.id === id ? primaryRestaurant : null);
                          return r ? (lang === 'bn' ? r.nameBn : r.name) : `Restaurant #${id}`;
                        })
                        .join(' + ')
                    ) : primaryRestaurant ? (
                      lang === 'bn' ? primaryRestaurant.nameBn : primaryRestaurant.name
                    ) : (
                      'Restaurant'
                    )}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                {cartItems.map((item, idx) => {
                  const unit = calculateCartItemUnitPrice(item);
                  const itemRest =
                    allRestaurants?.find((r) => r.id === item.restaurantId) ||
                    (primaryRestaurant?.id === item.restaurantId ? primaryRestaurant : null);
                  return (
                    <div
                      key={`${item.foodItemId}-${idx}`}
                      className="flex flex-col gap-2.5 p-3 rounded-xl border border-neutral-200"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <CartItemThumbnail
                          src={item.imageUrl}
                          fallbackSrc={itemRest?.coverUrl || primaryRestaurant?.coverUrl}
                          alt={lang === 'bn' ? item.nameBn : item.name}
                          sizeClass="w-14 h-14"
                        />
                        <div className="min-w-0 flex-1">
                          {itemsByRestaurant.size > 1 && itemRest && (
                            <span className="text-[10px] font-semibold text-[#E21B70] bg-[#FFF0F6] px-1.5 py-0.5 rounded border border-pink-100 inline-block mb-1">
                              🏠 {lang === 'bn' ? itemRest.nameBn : itemRest.name}
                            </span>
                          )}
                          <p className="font-semibold text-sm text-[#2E3138] truncate">
                            {lang === 'bn' ? item.nameBn : item.name}
                          </p>
                          {item.variationName && (
                            <p className="text-xs text-neutral-500">{item.variationName}</p>
                          )}
                          {item.addons.length > 0 && (
                            <p className="text-xs text-neutral-500">
                              + {item.addons.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          <p className="text-sm font-bold text-[#E21B70] mt-1 tabular-nums">
                            {formatBdt(unit * item.quantity, lang)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.name}`}
                            onClick={() => onUpdateQty(idx, -1)}
                            className="w-7 h-7 rounded-md border border-neutral-200 text-xs font-bold hover:bg-neutral-100"
                          >
                            −
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.name}`}
                            onClick={() => onUpdateQty(idx, 1)}
                            className="w-7 h-7 rounded-md border border-neutral-200 text-xs font-bold hover:bg-neutral-100"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => onRemoveItem(idx)}
                            className="p-1.5 text-neutral-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {onUpdateItemInstructions && (
                        <div className="space-y-1.5">
                          <div className="relative flex items-center">
                            <StickyNote className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 pointer-events-none shrink-0" />
                            <input
                              type="text"
                              data-testid={`cart-item-instructions-${idx}`}
                              value={item.specialInstructions ?? ''}
                              onChange={(e) => onUpdateItemInstructions(idx, e.target.value)}
                              maxLength={250}
                              aria-label={
                                lang === 'bn'
                                  ? `${item.nameBn}-এর জন্য বিশেষ নির্দেশনা`
                                  : `Special instructions for ${item.name}`
                              }
                              placeholder={
                                lang === 'bn'
                                  ? 'বিশেষ নির্দেশনা (যেমন: কম ঝাল, অতিরিক্ত চামচ)'
                                  : "Special instructions (e.g. 'less spicy', 'extra cutlery')"
                              }
                              className={`w-full pl-8 ${
                                (item.specialInstructions?.length ?? 0) >= 200 ? 'pr-12' : 'pr-3'
                              } py-1.5 text-xs border border-neutral-200 rounded-lg bg-neutral-50 text-[#2E3138] placeholder:text-neutral-400 focus:bg-white focus:outline-none focus:border-[#E21B70] focus:ring-1 focus:ring-[#E21B70]/25 transition-colors`}
                            />
                            {(item.specialInstructions?.length ?? 0) >= 200 && (
                              <span className="absolute right-2.5 text-[10px] text-neutral-400 tabular-nums pointer-events-none">
                                {item.specialInstructions?.length}/250
                              </span>
                            )}
                          </div>
                          <div
                            className="flex flex-wrap gap-1.5"
                            role="group"
                            aria-label={lang === 'bn' ? 'দ্রুত নির্দেশনা' : 'Quick note presets'}
                          >
                            {CART_QUICK_NOTE_CHIPS.map((chip) => {
                              const label = lang === 'bn' ? chip.labelBn : chip.labelEn;
                              const active =
                                hasQuickNoteChip(item.specialInstructions ?? '', chip.labelEn) ||
                                hasQuickNoteChip(item.specialInstructions ?? '', chip.labelBn);
                              return (
                                <button
                                  key={chip.id}
                                  type="button"
                                  data-testid={`cart-item-chip-${idx}-${chip.id}`}
                                  aria-pressed={active}
                                  onClick={() => {
                                    const current = item.specialInstructions ?? '';
                                    const targetLabel = hasQuickNoteChip(current, chip.labelEn)
                                      ? chip.labelEn
                                      : hasQuickNoteChip(current, chip.labelBn)
                                        ? chip.labelBn
                                        : label;
                                    onUpdateItemInstructions(
                                      idx,
                                      toggleQuickNoteChip(current, targetLabel, 250)
                                    );
                                  }}
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                                    active
                                      ? 'bg-[#FFF0F6] border-[#E21B70] text-[#E21B70]'
                                      : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:border-[#E21B70]/60 hover:text-[#E21B70]'
                                  }`}
                                >
                                  {active ? `✓ ${label}` : `+ ${label}`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Coupon Input */}
              <div className="pt-2">
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  {lang === 'bn' ? 'প্রোমো কোড (যেমন: FOODORA50 / FREEDEL)' : 'Promo Coupon (FOODORA50 / FREEDEL)'}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="FOODORA50"
                      className="w-full pl-8 pr-3 py-2 text-sm border border-neutral-200 rounded-lg uppercase focus:outline-none focus:border-[#E21B70]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 rounded-lg bg-[#2E3138] text-white text-xs font-semibold hover:bg-black"
                  >
                    {lang === 'bn' ? 'প্রয়োগ' : 'Apply'}
                  </button>
                </div>
                {couponError && <p className="text-xs text-red-600 mt-1">{couponError}</p>}
                {appliedCoupon && (
                  <p className="text-xs text-emerald-700 font-medium mt-1">
                    Applied {appliedCoupon.code}: −{formatBdt(appliedCoupon.discountAmount, lang)}
                    {appliedCoupon.freeDelivery ? ' + Free Delivery' : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-neutral-200 bg-neutral-50 space-y-2 text-sm tabular-nums">
              {/* Auto-Added Bangladeshi Delivery Service (Pathao Food / Steadfast / RedX / Foodora Fleet) */}
              <div
                data-testid="cart-auto-delivery-box"
                className="p-2.5 rounded-xl bg-white border border-neutral-200 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#2E3138]">
                    <Truck className="w-3.5 h-3.5 text-[#E21B70]" />
                    <span>
                      {lang === 'bn' ? 'ডেলিভারি সার্ভিস (স্বয়ংক্রিয়ভাবে যুক্ত)' : 'Delivery Service (Auto-Added)'}
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    ~{formatDurationEstimate(quoteEta, lang, 'compact')}
                  </span>
                </div>
                <select
                  aria-label="Cart Dhaka delivery service"
                  value={deliveryServiceCode}
                  onChange={(e) => {
                    const nextMeta = getBangladeshDeliveryServiceMeta(e.target.value);
                    setDeliveryServiceCode(nextMeta.code);
                    setDeliveryMode(nextMeta.mode);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-semibold text-[#2E3138]"
                >
                  {BANGLADESH_DELIVERY_SERVICES.filter(
                    (svc) =>
                      svc.code === 'foodora_express' ||
                      svc.code === 'pathao_food' ||
                      svc.code === 'restaurant_fleet'
                  ).map((svc) => (
                    <option key={svc.code} value={svc.code}>
                      {lang === 'bn' ? svc.nameBn : svc.nameEn}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500">
                  {lang === 'bn'
                    ? 'শুধুমাত্র ঢাকা সিটির ভেতরে এক্সপ্রেস রাইডার ডেলিভারি।'
                    : 'Express rider delivery available inside Dhaka city only.'}
                </p>
              </div>

              <div className="flex justify-between text-neutral-600">
                <span>{lang === 'bn' ? 'খাবারের মূল্য (সাবটোটাল)' : 'Food Price (Subtotal)'}</span>
                <span>{formatBdt(financials.subtotal, lang)}</span>
              </div>
              {financials.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>{lang === 'bn' ? 'ডিসকাউন্ট' : 'Discount'}</span>
                  <span>−{formatBdt(financials.discountAmount, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>{lang === 'bn' ? 'সার্ভিস চার্জ' : 'Service Fee'}</span>
                <span>{formatBdt(financials.serviceFee, lang)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>
                  {lang === 'bn'
                    ? `ডেলিভারি চার্জ (${getBangladeshDeliveryServiceMeta(deliveryServiceCode).nameBn})`
                    : `Delivery Charge (${getBangladeshDeliveryServiceMeta(deliveryServiceCode).nameEn})`}
                </span>
                <span>{formatBdt(financials.deliveryFee, lang)}</span>
              </div>

              <div
                data-testid="cart-split-payment-breakdown"
                className="rounded-xl border border-neutral-200 bg-white p-2.5 space-y-2 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5" data-testid="cart-payment-mode-toggle">
                  <button
                    type="button"
                    data-testid="cart-mode-post-bkash-btn"
                    onClick={() => {
                      setPaymentOptionMode('pay_after_delivery_bkash');
                      setPaymentMethod('bkash');
                      if (primaryRestaurant?.deliveryMode === 'restaurant') {
                        setDeliveryServiceCode('restaurant_fleet');
                        setDeliveryMode('restaurant');
                      }
                    }}
                    className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                      paymentOptionMode === 'pay_after_delivery_bkash'
                        ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                        : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <p className="font-bold text-[11px]">
                      {lang === 'bn' ? 'ডেলিভারির পর বিকাশ' : 'bKash After Delivery'}
                    </p>
                    <p className="text-[10px] opacity-80 truncate">
                      {lang === 'bn' ? 'ডেলিভারির পর সাইটে বিকাশ' : 'Self-delivery · bKash after'}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentOptionMode('online_food_cash_delivery')}
                    className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                      paymentOptionMode === 'online_food_cash_delivery'
                        ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                        : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <p className="font-bold text-[11px]">
                      {lang === 'bn' ? 'অনলাইন + ক্যাশ' : 'Online + Cash'}
                    </p>
                    <p className="text-[10px] opacity-80 truncate">
                      {lang === 'bn' ? 'খাবার অনলাইনে · ডেলিভারি ক্যাশ' : 'Food online · Delivery cash'}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentOptionMode('full_online')}
                    className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                      paymentOptionMode === 'full_online'
                        ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                        : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <p className="font-bold text-[11px]">
                      {lang === 'bn' ? 'সম্পূর্ণ বিল (Total)' : 'Normal Total'}
                    </p>
                    <p className="text-[10px] opacity-80 truncate">
                      {lang === 'bn' ? 'খাবার + ডেলিভারি একসাথে' : 'Full total (Online / COD)'}
                    </p>
                  </button>
                </div>

                {financials.paymentSplitMode === 'online_food_cash_delivery' ? (
                  <>
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                      <span className="font-semibold">
                        {lang === 'bn'
                          ? 'অনলাইনে পেমেন্ট (শুধু খাবার)'
                          : 'Online Food Payment (Excl. Delivery)'}
                      </span>
                      <span className="font-bold tabular-nums">
                        {formatBdt(financials.onlineFoodPayable, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                      <span className="font-semibold">
                        {lang === 'bn'
                          ? 'রাইডারকে নগদ দিন (ডেলিভারি)'
                          : 'Cash to Rider (Delivery Charge)'}
                      </span>
                      <span className="font-bold tabular-nums">
                        {formatBdt(financials.cashDueToRider, lang)}
                      </span>
                    </div>
                  </>
                ) : financials.paymentSplitMode === 'pay_after_delivery_bkash' ? (
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#FFF0F6] border border-[#E21B70]/30 text-[#9D174D]">
                    <span className="font-semibold">
                      {lang === 'bn'
                        ? 'রেস্টুরেন্ট নিজস্ব ডেলিভারির পর বিকাশ পেমেন্ট'
                        : 'Pay via bKash After Restaurant Self-Delivery'}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatBdt(financials.customerTotalCost, lang)}
                    </span>
                  </div>
                ) : financials.paymentSplitMode === 'full_online' ? (
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                    <span className="font-semibold">
                      {lang === 'bn'
                        ? 'সম্পূর্ণ বিল অনলাইনে (ক্যাশ ৳০)'
                        : 'Total Pay Online (৳0 Cash to Rider)'}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatBdt(financials.customerTotalCost, lang)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                    <span className="font-semibold">
                      {lang === 'bn'
                        ? 'ডেলিভারিতে সম্পূর্ণ ক্যাশ (COD)'
                        : 'Total Pay Cash on Delivery (COD)'}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatBdt(financials.customerTotalCost, lang)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 px-1 font-bold text-sm text-[#2E3138]">
                  <span>{lang === 'bn' ? 'সর্বমোট বিল (Total)' : 'Total Payable'}</span>
                  <div className="text-right tabular-nums">
                    <span className="text-[#E21B70]">{formatBdt(financials.customerTotalCost, lang)}</span>
                    <span className="ml-1.5 text-[10px] font-medium text-neutral-500">
                      ≈ ${convertBdtToCurrency(financials.customerTotalCost, usdRate).toFixed(2)} USD
                    </span>
                  </div>
                </div>

                {/* Group Order Bill Splitter */}
                {(() => {
                  const split = calculateBillSplit(financials.customerTotalCost, splitPeople);
                  const totalItemCount = cartItems.reduce((acc, i) => acc + (i.quantity || 1), 0);
                  return (
                    <div
                      data-testid="bill-splitter-panel"
                      className="mt-2 rounded-xl border border-neutral-200 bg-neutral-50 overflow-hidden"
                    >
                      <button
                        type="button"
                        data-testid="bill-splitter-toggle"
                        aria-expanded={splitOpen}
                        onClick={() => setSplitOpen((v) => !v)}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-[#2E3138] hover:bg-neutral-100 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#E21B70]" />
                          {lang === 'bn'
                            ? 'বন্ধুদের সাথে বিল ভাগ করুন'
                            : 'Split Bill with Friends'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#E21B70] tabular-nums">
                          <span>
                            {formatBdt(split.perPersonRoundedUp, lang)}/
                            {lang === 'bn' ? 'জন' : 'person'}
                          </span>
                          {splitOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </span>
                      </button>
                      {splitOpen && (
                        <div className="px-3 pb-3 pt-1.5 border-t border-neutral-200 space-y-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-600 font-medium">
                              {lang === 'bn' ? 'মোট সদস্য সংখ্যা' : 'Number of people'}
                            </span>
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                data-testid="bill-split-dec"
                                aria-label={lang === 'bn' ? 'সদস্য কমান' : 'Decrease people'}
                                disabled={splitPeople <= 2}
                                onClick={() => setSplitPeople((n) => Math.max(2, n - 1))}
                                className="w-7 h-7 rounded-lg bg-white border border-neutral-200 hover:border-[#E21B70] disabled:opacity-40 inline-flex items-center justify-center text-[#2E3138] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span
                                data-testid="bill-split-count"
                                className="w-6 text-center font-extrabold tabular-nums text-[#2E3138]"
                              >
                                {split.peopleCount}
                              </span>
                              <button
                                type="button"
                                data-testid="bill-split-inc"
                                aria-label={lang === 'bn' ? 'সদস্য বাড়ান' : 'Increase people'}
                                disabled={splitPeople >= 20}
                                onClick={() => setSplitPeople((n) => Math.min(20, n + 1))}
                                className="w-7 h-7 rounded-lg bg-white border border-neutral-200 hover:border-[#E21B70] disabled:opacity-40 inline-flex items-center justify-center text-[#2E3138] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between rounded-lg bg-white border border-neutral-200 px-2.5 py-2">
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                                {lang === 'bn' ? 'প্রতি জনের অংশ' : 'Each person pays'}
                              </p>
                              {split.remainder > 0 && (
                                <p className="text-[10px] text-neutral-500">
                                  {lang === 'bn'
                                    ? `রাউন্ডিং: +৳${split.remainder}`
                                    : `Includes rounding (+৳${split.remainder})`}
                                </p>
                              )}
                            </div>
                            <span
                              data-testid="bill-split-share"
                              className="text-base font-extrabold text-[#E21B70] tabular-nums"
                            >
                              {formatBdt(split.perPersonRoundedUp, lang)}
                            </span>
                          </div>
                          <button
                            type="button"
                            data-testid="bill-split-copy"
                            onClick={() => {
                              const text = formatBillSplitShareText({
                                restaurantName:
                                  (lang === 'bn'
                                    ? primaryRestaurant?.nameBn || primaryRestaurant?.name
                                    : primaryRestaurant?.name) || 'Foodron BD',
                                itemCount: totalItemCount,
                                split,
                                lang,
                              });
                              navigator.clipboard?.writeText(text)?.catch(() => {});
                              setSplitCopied(true);
                              window.setTimeout(() => setSplitCopied(false), 2000);
                            }}
                            className={`w-full py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              splitCopied
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-white border-neutral-200 hover:border-[#E21B70] text-[#2E3138]'
                            }`}
                          >
                            {splitCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                {lang === 'bn' ? 'কপি হয়েছে!' : 'Copied for Sharing!'}
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                {lang === 'bn'
                                  ? 'বিল হিসাব কপি করুন'
                                  : 'Copy Split Summary'}
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {primaryRestaurant && (() => {
                const live = computeRestaurantLiveStatus(primaryRestaurant);
                if (live.canOrder) return null;
                return (
                  <div
                    role="alert"
                    className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      {!live.orderingEnabled
                        ? lang === 'bn'
                          ? live.directoryNoticeBn
                          : live.directoryNoticeEn
                        : lang === 'bn'
                        ? `${primaryRestaurant.nameBn || primaryRestaurant.name}: ${live.labelBn}`
                        : `${primaryRestaurant.name} is ${live.labelEn} (${primaryRestaurant.openingHours})`}
                    </span>
                  </div>
                );
              })()}

              {primaryRestaurant && itemsByRestaurant.size === 1 && subtotal < primaryRestaurant.minOrder && (
                <p className="text-xs text-amber-700 font-medium">
                  {lang === 'bn'
                    ? `ন্যূনতম অর্ডার ${formatBdt(primaryRestaurant.minOrder, lang)}`
                    : `Minimum order is ${formatBdt(primaryRestaurant.minOrder, lang)}`}
                </p>
              )}

              <button
                type="button"
                disabled={Boolean(
                  itemsByRestaurant.size === 1 &&
                    primaryRestaurant &&
                    (subtotal < primaryRestaurant.minOrder ||
                      !computeRestaurantLiveStatus(primaryRestaurant).canOrder)
                )}
                onClick={() => setStep('checkout')}
                className="w-full py-3 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white font-semibold text-sm disabled:opacity-50 transition-colors mt-2"
              >
                {lang === 'bn' ? 'চেকআউট করুন' : 'Continue to Checkout'}
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handlePlaceOrder} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="cursor-pointer text-xs font-semibold text-[#E21B70] hover:underline"
              >
                ← {lang === 'bn' ? 'কার্টে ফিরুন' : 'Back to Cart'}
              </button>

              {(() => {
                const nameOk = name.trim().length >= 2 && !/^\d+$/.test(name.trim());
                const phoneCheck = validateContactPhone(phone);
                const emailCheck = email.trim() ? evaluateEmailGuide(email, lang, false) : null;
                const addressOk = addressLine.trim().length >= 6;
                const checkoutSteps: StepGuideItem[] = [
                  {
                    id: 'co-contact',
                    stepNumber: 1,
                    title: lang === 'bn' ? 'নাম ও ফোন নম্বর' : 'Name & Phone',
                    hint: lang === 'bn' ? 'ডেলিভারি কলের জন্য সচল নম্বর দিন।' : 'Active BD phone for delivery calls.',
                    status:
                      phone.trim() && phoneCheck.valid === false
                        ? 'error'
                        : nameOk && phone.trim() && phoneCheck.valid
                        ? 'done'
                        : 'active',
                    errorMessage:
                      phone.trim() && phoneCheck.valid === false ? phoneCheck.reason : undefined,
                    targetId: 'checkout-field-phone',
                  },
                  {
                    id: 'co-email',
                    stepNumber: 2,
                    title: lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)',
                    hint: lang === 'bn' ? 'রসিদ ও ট্র্যাকিং লিংক পেতে।' : 'Receive order receipt & tracking.',
                    status:
                      emailCheck && (emailCheck.tone === 'error' || emailCheck.tone === 'warning')
                        ? 'error'
                        : 'done',
                    errorMessage:
                      emailCheck && emailCheck.tone !== 'valid' && emailCheck.tone !== 'guide'
                        ? (emailCheck.fixHint || emailCheck.message)
                        : undefined,
                    targetId: 'checkout-field-email',
                  },
                  {
                    id: 'co-area',
                    stepNumber: 3,
                    title: lang === 'bn' ? 'এলাকা ও ঠিকানা' : 'Area & Address',
                    hint: lang === 'bn' ? 'বাড়ি, রোড ও ফ্ল্যাট নম্বর লিখুন।' : 'Pick Dhaka zone & add full address.',
                    status: addressOk ? 'done' : 'pending',
                    targetId: 'checkout-delivery-area-select',
                  },
                  {
                    id: 'co-pay',
                    stepNumber: 4,
                    title: lang === 'bn' ? 'পেমেন্ট ও অর্ডার' : 'Pay & Confirm',
                    hint: lang === 'bn' ? 'পেমেন্ট মেথড দেখে Place Order চাপুন।' : 'Choose payment method & submit.',
                    status: nameOk && phone.trim() && phoneCheck.valid && addressOk ? 'active' : 'pending',
                  },
                ];
                return (
                  <StepGuideSidebar
                    compact
                    title={lang === 'bn' ? 'চেকআউট গাইড' : 'Quick Checkout Guide'}
                    steps={checkoutSteps}
                    lang={lang}
                  />
                );
              })()}

              {/* Ordered Products Summary with Thumbnails */}
              <div
                data-testid="checkout-items-summary"
                className="rounded-xl border border-neutral-200 bg-neutral-50/80 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#2E3138]">
                  <span>
                    {lang === 'bn'
                      ? `অর্ডার আইটেম (${cartItems.reduce((s, i) => s + i.quantity, 0)})`
                      : `Your Order Items (${cartItems.reduce((s, i) => s + i.quantity, 0)})`}
                  </span>
                  {(primaryRestaurant || itemsByRestaurant.size > 0) && (
                    <span className="text-[11px] font-semibold text-neutral-500 truncate max-w-[200px]">
                      {itemsByRestaurant.size > 1 ? (
                        Array.from(itemsByRestaurant.keys())
                          .map((id) => {
                            const r =
                              allRestaurants?.find((x) => x.id === id) ||
                              (primaryRestaurant?.id === id ? primaryRestaurant : null);
                            return r ? (lang === 'bn' ? r.nameBn : r.name) : `Rest #${id}`;
                          })
                          .join(' + ')
                      ) : primaryRestaurant ? (
                        lang === 'bn' ? primaryRestaurant.nameBn : primaryRestaurant.name
                      ) : (
                        ''
                      )}
                    </span>
                  )}
                </div>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-0.5">
                  {cartItems.map((item, idx) => {
                    const unit = calculateCartItemUnitPrice(item);
                    const itemTitle = lang === 'bn' ? item.nameBn : item.name;
                    const itemRest =
                      allRestaurants?.find((r) => r.id === item.restaurantId) ||
                      (primaryRestaurant?.id === item.restaurantId ? primaryRestaurant : null);
                    return (
                      <div
                        key={`checkout-item-${item.foodItemId}-${idx}`}
                        className="flex items-center gap-2.5 bg-white p-2 rounded-lg border border-neutral-200/80"
                      >
                        <CartItemThumbnail
                          src={item.imageUrl}
                          fallbackSrc={itemRest?.coverUrl || primaryRestaurant?.coverUrl}
                          alt={itemTitle}
                          sizeClass="w-11 h-11"
                        />
                        <div className="min-w-0 flex-1">
                          {itemsByRestaurant.size > 1 && itemRest && (
                            <span className="text-[9px] font-semibold text-[#E21B70] bg-[#FFF0F6] px-1 py-0.5 rounded inline-block mb-0.5">
                              {lang === 'bn' ? itemRest.nameBn : itemRest.name}
                            </span>
                          )}
                          <p className="text-xs font-semibold text-[#2E3138] truncate">
                            <span className="text-[#E21B70] font-bold mr-1">{item.quantity}x</span>
                            {itemTitle}
                          </p>
                          {(item.variationName || item.addons.length > 0) && (
                            <p className="text-[11px] text-neutral-500 truncate">
                              {[
                                item.variationName,
                                item.addons.length > 0
                                  ? `+ ${item.addons.map((a) => a.name).join(', ')}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>
                        <span className="text-xs font-bold text-[#2E3138] tabular-nums shrink-0">
                          {formatBdt(unit * item.quantity, lang)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {primaryRestaurant && (() => {
                const live = computeRestaurantLiveStatus(primaryRestaurant);
                if (live.canOrder) return null;
                return (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      {!live.orderingEnabled
                        ? lang === 'bn'
                          ? live.directoryNoticeBn
                          : live.directoryNoticeEn
                        : lang === 'bn'
                        ? `${primaryRestaurant.nameBn || primaryRestaurant.name}: ${live.labelBn}`
                        : `${primaryRestaurant.name} is currently ${live.labelEn}.`}
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <FieldGuideNote
                  step={1}
                  lang={lang}
                  feedback={evaluateDynamicFieldGuide({
                    kind: 'name',
                    value: name,
                    lang,
                    required: true,
                  })}
                >
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {lang === 'bn' ? 'নাম' : 'Full Name'}
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={lang === 'bn' ? 'আপনার নাম লিখুন' : 'e.g. Tanvir Hasan'}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>
                </FieldGuideNote>
                <FieldGuideNote
                  step={1}
                  lang={lang}
                  feedback={evaluatePhoneGuide(phone, lang, true)}
                >
                <div id="checkout-field-phone">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {lang === 'bn' ? 'ফোন নম্বর' : 'Phone'}
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX or +88017XXXXXXXX"
                    className={`w-full px-3 py-2 text-sm border rounded-lg ${
                      phone.trim() && !validateContactPhone(phone).valid
                        ? 'border-red-400 bg-red-50/40'
                        : 'border-neutral-200'
                    }`}
                  />
                  {phone.trim() && (() => {
                    const check = validateContactPhone(phone);
                    return check.valid === false ? (
                      <p className="text-[11px] text-red-600 mt-1">{check.reason}</p>
                    ) : null;
                  })()}
                </div>
                </FieldGuideNote>
              </div>

              <FieldGuideNote
                step={2}
                lang={lang}
                feedback={evaluateEmailGuide(email, lang, false)}
              >
              <div id="checkout-field-email">
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#E21B70]" />
                    {lang === 'bn'
                      ? 'ইমেইল ঠিকানা (ঐচ্ছিক – দিলে কনফার্মেশন ইমেইল পাবেন)'
                      : 'Email Address (Optional – confirmation sent if provided)'}
                  </span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              </FieldGuideNote>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-neutral-700">
                    {lang === 'bn'
                      ? 'ডেলিভারি এলাকা (শুধুমাত্র ঢাকা সিটি)'
                      : 'Delivery Area (Dhaka City Only)'}
                  </label>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                    {lang === 'bn' ? 'এক্সপ্রেস রাইডার' : 'Express Rider'}
                  </span>
                </div>

                <select
                  required
                  data-testid="checkout-delivery-area-select"
                  aria-label="Checkout delivery area"
                  value={
                    matchDhakaOnlyDeliveryArea(area)?.name || DHAKA_ONLY_DELIVERY_AREAS[0].name
                  }
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setSubmitError(null);
                    setArea(nextName);
                    const found = matchDhakaOnlyDeliveryArea(nextName);
                    if (found) {
                      setCoords({ lat: found.lat, lng: found.lng });
                      setAddressLine(`${found.name}, Dhaka, Bangladesh`);
                    }
                    const nextRate = calculateAllBangladeshDeliveryRate({
                      area: nextName,
                      fallbackFee: restaurant?.deliveryFee ?? 60,
                      etaMinutes: restaurant?.deliveryTimeMin ?? 35,
                    });
                    setQuoteFee(nextRate.fee);
                    setQuoteEta(nextRate.etaMinutes);
                  }}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white font-semibold text-[#2E3138]"
                >
                  {DHAKA_ONLY_DELIVERY_AREAS.filter((a) => {
                    if (
                      a.code === 'gulshan' ||
                      a.code === 'banani' ||
                      a.code === 'bashundhara'
                    ) {
                      const allowedRow = allowedAreas.find((x) => x.code === a.code);
                      return allowedRow ? allowedRow.isActive : true;
                    }
                    return true;
                  }).map((a) => (
                    <option key={a.code} value={a.name}>
                      {lang === 'bn' ? `${a.nameBn} (${a.name})` : a.name}
                    </option>
                  ))}
                </select>

                <div
                  data-testid="checkout-dhaka-only-badge"
                  className="px-2.5 py-2 rounded-lg border text-[11px] flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border-emerald-200 text-emerald-900"
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {lang === 'bn' ? 'শুধুমাত্র ঢাকা সিটি' : 'Inside Dhaka Only'}
                    </span>
                    <span className="opacity-60">·</span>
                    <span className="font-semibold">
                      {lang === 'bn'
                        ? getBangladeshDeliveryServiceMeta(deliveryServiceCode).nameBn
                        : getBangladeshDeliveryServiceMeta(deliveryServiceCode).nameEn}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-bold tabular-nums">
                    <span>
                      {appliedCoupon?.freeDelivery
                        ? lang === 'bn'
                          ? 'ফ্রি'
                          : 'FREE'
                        : formatBdt(effectiveDeliveryFee, lang)}
                    </span>
                    <span className="opacity-60">·</span>
                    <span>
                      {lang === 'bn' ? currentBdRate.etaLabelBn : currentBdRate.etaLabelEn}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-neutral-500">
                  {lang === 'bn'
                    ? 'বর্তমানে শুধুমাত্র ঢাকা সিটির ভেতরে এক্সপ্রেস রাইডারে ডেলিভারি করা হচ্ছে (৩০–৪৫ মিনিট)।'
                    : 'Delivery is currently available inside Dhaka city only (Express Rider · 30–45 min).'}
                </p>
                {matchedAreaZone && (
                  <div
                    data-testid="checkout-dhaka-zone-coverage"
                    className={`mt-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                      matchedZoneCoverage?.hasActiveCoverage
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <span className="font-semibold">
                      {matchedAreaZone.code} ·{' '}
                      {lang === 'bn' ? matchedAreaZone.nameBn : matchedAreaZone.name}
                    </span>
                    <span className="font-medium tabular-nums">
                      {matchedZoneCoverage
                        ? matchedZoneCoverage.onlineCount > 0
                          ? lang === 'bn'
                            ? `${matchedZoneCoverage.onlineCount} জন রাইডার অনলাইন`
                            : `${matchedZoneCoverage.onlineCount} online riders`
                          : matchedZoneCoverage.approvedCount > 0
                          ? lang === 'bn'
                            ? `${matchedZoneCoverage.approvedCount} জন অনুমোদিত রাইডার`
                            : `${matchedZoneCoverage.approvedCount} approved riders`
                          : lang === 'bn'
                          ? 'রাইডার অনুমোদনের অপেক্ষায়'
                          : 'Zone riders pending admin approval'
                        : lang === 'bn'
                        ? 'ঢাকা জোন ডেলিভারি'
                        : 'Dhaka zone pricing active'}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'দ্রুত ঠিকানা খুঁজুন (রোড, বাসা বা এলাকা)' : 'Find & Auto-Pin Address'}
                </label>
                <AddressSearchInput
                  compact
                  lang={lang}
                  showGpsButton={false}
                  currentCoords={coords}
                  onSelectAddress={(picked) => {
                    const matchedPicked = matchDhakaOnlyDeliveryArea(
                      `${picked.shortName} ${picked.displayName}`
                    );
                    if (!matchedPicked) {
                      setSubmitError(
                        lang === 'bn'
                          ? 'বর্তমানে শুধুমাত্র ঢাকা সিটির ভেতরে ডেলিভারি দেওয়া হয়।'
                          : 'Delivery is currently available inside Dhaka city only.'
                      );
                      return;
                    }
                    setSubmitError(null);
                    setCoords({ lat: picked.lat, lng: picked.lng });
                    setArea(matchedPicked.name);
                    const pickedRate = calculateAllBangladeshDeliveryRate({
                      area: matchedPicked.name,
                      fallbackFee: restaurant?.deliveryFee ?? 60,
                      etaMinutes: restaurant?.deliveryTimeMin ?? 35,
                    });
                    setQuoteFee(pickedRate.fee);
                    setQuoteEta(pickedRate.etaMinutes);
                    const formatted =
                      formatResolvedMapAddress({
                        displayName: picked.displayName,
                        areaName: matchedPicked.name,
                        lat: picked.lat,
                        lng: picked.lng,
                      }) || picked.displayName;
                    if (formatted) {
                      setAddressLine(formatted);
                    }
                    saveRecentAddress(picked);
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'বিস্তারিত ঠিকানা' : 'Street Address'}
                </label>
                <input
                  required
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'বাসা/ফ্ল্যাট নং, রোড, ব্লক (যেমন: বাসা ১৪, রোড ১১, বনানী)'
                      : 'House / Flat no, Road, Block (e.g. House 14, Road 11, Banani)'
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'ম্যাপ পিন নির্ধারণ করুন' : 'Pin Delivery Location'}
                </p>
                <DhakaMapPicker
                  mapsApiKey={mapsApiKey}
                  lang={lang}
                  center={coords}
                  markerLabel={area || 'Delivery Pin'}
                  pinType="user"
                  userName={name || customerName}
                  secondaryPoint={
                    primaryRestaurant ? { lat: primaryRestaurant.lat, lng: primaryRestaurant.lng, label: primaryRestaurant.name } : undefined
                  }
                  interactive
                  showTraffic
                  showDirectionsSummary
                  enableInteractivePointRoute={!primaryRestaurant}
                  heightClass={primaryRestaurant ? 'h-[220px]' : 'h-[210px]'}
                  onSelectLocation={(c) => {
                    const matchedPin = c.areaName
                      ? matchDhakaOnlyDeliveryArea(`${c.areaName} ${c.displayName || ''}`)
                      : null;
                    if (c.areaName && !matchedPin) {
                      setSubmitError(
                        lang === 'bn'
                          ? 'বর্তমানে শুধুমাত্র ঢাকা সিটির ভেতরে ডেলিভারি দেওয়া হয়।'
                          : 'Delivery is currently available inside Dhaka city only.'
                      );
                      return;
                    }
                    setSubmitError(null);
                    setCoords({ lat: c.lat, lng: c.lng });
                    if (matchedPin) {
                      setArea(matchedPin.name);
                    }
                    const formatted = formatResolvedMapAddress({
                      displayName: c.displayName,
                      areaName: matchedPin?.name || c.areaName,
                      lat: c.lat,
                      lng: c.lng,
                    });
                    if (formatted) {
                      setAddressLine(formatted);
                    }
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  {lang === 'bn'
                    ? 'ঢাকা ডেলিভারি সার্ভিস'
                    : 'Dhaka Delivery Service'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { code: 'pathao_food' as const, label: 'Pathao Food', icon: Truck },
                    { code: 'foodora_express' as const, label: 'Foodron Rider', icon: Bike },
                    { code: 'restaurant_fleet' as const, label: 'Restaurant', icon: Store },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = deliveryServiceCode === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          const meta = getBangladeshDeliveryServiceMeta(opt.code);
                          setDeliveryServiceCode(meta.code);
                          setDeliveryMode(meta.mode);
                        }}
                        className={`p-2 rounded-xl border text-center text-[11px] font-semibold flex flex-col items-center gap-1 ${
                          active
                            ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                            : 'border-neutral-200 text-neutral-700 hover:border-neutral-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1.5 tabular-nums">
                  {getBangladeshDeliveryServiceMeta(deliveryServiceCode).nameEn} ·{' '}
                  {lang === 'bn' ? 'আনুমানিক সময়:' : 'Estimated arrival:'} ~{formatDurationEstimate(quoteEta, lang)}
                  {quoteDistanceKm !== null ? ` · ${quoteDistanceKm.toFixed(1)} km road route` : ''}
                  {quoteWeather ? ` · ${quoteWeather}` : ''} · {formatBdt(effectiveDeliveryFee, lang)}
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    {lang === 'bn' ? 'পেমেন্ট সিস্টেম বেছে নিন' : 'Payment Style'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" data-testid="checkout-payment-mode-toggle">
                    <button
                      type="button"
                      data-testid="checkout-mode-post-bkash-btn"
                      onClick={() => {
                        setPaymentOptionMode('pay_after_delivery_bkash');
                        setPaymentMethod('bkash');
                        if (primaryRestaurant?.deliveryMode === 'restaurant') {
                          setDeliveryServiceCode('restaurant_fleet');
                          setDeliveryMode('restaurant');
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        paymentOptionMode === 'pay_after_delivery_bkash'
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                      }`}
                    >
                      <p className="text-xs font-bold">
                        {lang === 'bn' ? 'ডেলিভারির পর বিকাশ' : 'bKash After Delivery'}
                      </p>
                      <p className="text-[10px] opacity-85 mt-0.5">
                        {lang === 'bn'
                          ? 'ডেলিভারি সম্পন্ন হলে আমাদের সাইটে বিকাশে পেমেন্ট'
                          : 'Delivered first · Pay via bKash on site after'}
                      </p>
                    </button>
                    <button
                      type="button"
                      data-testid="checkout-mode-split-btn"
                      onClick={() => setPaymentOptionMode('online_food_cash_delivery')}
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        paymentOptionMode === 'online_food_cash_delivery'
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                      }`}
                    >
                      <p className="text-xs font-bold">
                        {lang === 'bn' ? 'অনলাইন + ক্যাশ' : 'Online + Cash'}
                      </p>
                      <p className="text-[10px] opacity-85 mt-0.5">
                        {lang === 'bn'
                          ? 'খাবার অনলাইনে · ডেলিভারি চার্জ ক্যাশ'
                          : 'Pay food online · Delivery cash'}
                      </p>
                    </button>
                    <button
                      type="button"
                      data-testid="checkout-mode-total-btn"
                      onClick={() => setPaymentOptionMode('full_online')}
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        paymentOptionMode === 'full_online'
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                      }`}
                    >
                      <p className="text-xs font-bold">
                        {lang === 'bn' ? 'সম্পূর্ণ বিল (এখন)' : 'Full Total (Now)'}
                      </p>
                      <p className="text-[10px] opacity-85 mt-0.5">
                        {lang === 'bn'
                          ? 'খাবার + ডেলিভারি একসাথে'
                          : 'Online or Cash COD'}
                      </p>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    {paymentOptionMode === 'pay_after_delivery_bkash'
                      ? lang === 'bn'
                        ? 'পেমেন্ট মাধ্যম: ডেলিভারি শেষে বিকাশ (bKash)'
                        : 'Payment Gateway: bKash Upon Delivery Completion'
                      : paymentOptionMode === 'online_food_cash_delivery'
                      ? lang === 'bn'
                        ? 'অনলাইন ফুড পেমেন্ট মাধ্যম (শুধুমাত্র খাবারের দাম)'
                        : 'Online Food Payment Method (Food Price Only)'
                      : lang === 'bn'
                      ? 'সম্পূর্ণ পেমেন্ট মাধ্যম (অনলাইন বা ক্যাশ অন ডেলিভারি)'
                      : 'Total Payment Method (Full Online or Cash on Delivery)'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {activeGateways.map((pm) => {
                      const selected = paymentMethod === pm.code;
                      return (
                        <button
                          key={pm.code}
                          type="button"
                          onClick={() => setPaymentMethod(pm.code)}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1.5 text-left ${
                            selected
                              ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                              : 'border-neutral-200 text-neutral-700 hover:border-neutral-300'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{lang === 'bn' ? pm.nameBn : pm.name}</span>
                          </span>
                          {pm.code !== 'cod' && (
                            <span
                              className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                pm.mode === 'live' && pm.isConfigured
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-neutral-100 text-neutral-500'
                              }`}
                            >
                              {pm.mode === 'live' && pm.isConfigured ? 'Live' : 'Test'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const chosen = activeGateways.find((g) => g.code === paymentMethod);
                    return chosen?.instructions ? (
                      <p className="text-[11px] text-neutral-500 mt-1.5">{chosen.instructions}</p>
                    ) : null;
                  })()}

                  <div
                    data-testid="checkout-split-payment-card"
                    className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-2 text-xs"
                  >
                    {financials.paymentSplitMode === 'online_food_cash_delivery' ? (
                      <>
                        <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                          <div>
                            <p className="font-bold">
                              {lang === 'bn' ? 'অনলাইনে পরিশোধ (খাবার)' : 'Online Paid (Food Price)'}
                            </p>
                            <p className="text-[10px] text-emerald-700">
                              {lang === 'bn'
                                ? 'ডেলিভারি চার্জ বাদে · গেটওয়ে যাচাইকৃত'
                                : 'Excludes delivery fee · Verified before kitchen prep'}
                            </p>
                          </div>
                          <span className="font-bold text-sm tabular-nums">
                            {formatBdt(financials.onlineFoodPayable, lang)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                          <div>
                            <p className="font-bold">
                              {lang === 'bn'
                                ? 'রাইডারকে নগদ দিন (ডেলিভারি চার্জ)'
                                : 'Pay Cash to Rider (Delivery Charge)'}
                            </p>
                            <p className="text-[10px] text-amber-800">
                              {lang === 'bn'
                                ? 'ডেলিভারির সময় রাইডারের হাতে সরাসরি দেবেন'
                                : 'Paid directly in cash to rider upon delivery'}
                            </p>
                          </div>
                          <span className="font-bold text-sm tabular-nums">
                            {formatBdt(financials.cashDueToRider, lang)}
                          </span>
                        </div>
                      </>
                    ) : financials.paymentSplitMode === 'full_online' ? (
                      <>
                        <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                          <div>
                            <p className="font-bold">
                              {lang === 'bn'
                                ? 'সম্পূর্ণ অর্ডার অনলাইনে পেমেন্ট (খাবার + ডেলিভারি)'
                                : 'Total Pay Online (Food + Delivery)'}
                            </p>
                            <p className="text-[10px] text-emerald-700">
                              {lang === 'bn'
                                ? 'ডেলিভারির সময় রাইডারকে কোনো ক্যাশ দিতে হবে না (৳০)'
                                : 'Full total settled online · ৳0 cash due to rider'}
                            </p>
                          </div>
                          <span className="font-bold text-sm tabular-nums">
                            {formatBdt(financials.customerTotalCost, lang)}
                          </span>
                        </div>
                      </>
                    ) : financials.paymentSplitMode === 'pay_after_delivery_bkash' ? (
                      <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#FFF0F6] border border-[#E21B70]/30 text-[#2E3138]">
                        <div>
                          <p className="font-bold text-[#E21B70]">
                            {lang === 'bn'
                              ? 'রেস্টুরেন্ট ডেলিভারির পর বিকাশ পেমেন্ট'
                              : 'Pay via bKash After Restaurant Delivery'}
                          </p>
                          <p className="text-[10px] text-neutral-600">
                            {lang === 'bn'
                              ? 'রেস্টুরেন্ট নিজস্ব রাইডারে খাবার পৌঁছে দিলে আমাদের সাইট থেকে বিকাশে পেমেন্ট করবেন (৳০ অগ্রিম)'
                              : 'Restaurant delivers via own rider · Pay full total on our site via bKash once delivered (৳0 due now)'}
                          </p>
                        </div>
                        <span className="font-bold text-sm text-[#E21B70] tabular-nums">
                          {formatBdt(financials.customerTotalCost, lang)}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                        <div>
                          <p className="font-bold">
                            {lang === 'bn'
                              ? 'ক্যাশ অন ডেলিভারি (সম্পূর্ণ বিল)'
                              : 'Cash on Delivery (Full Total)'}
                          </p>
                          <p className="text-[10px] text-amber-800">
                            {lang === 'bn'
                              ? 'খাবার হাতে পেয়ে রাইডারকে সম্পূর্ণ টাকা নগদে দিন'
                              : 'Pay full total in cash to rider upon delivery'}
                          </p>
                        </div>
                        <span className="font-bold text-sm tabular-nums">
                          {formatBdt(financials.customerTotalCost, lang)}
                        </span>
                      </div>
                    )}

                    {financials.tipAmount > 0 && (
                      <div
                        data-testid="checkout-tip-summary-row"
                        className="flex items-center justify-between text-emerald-700 font-semibold"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3" />
                          {lang === 'bn' ? 'রাইডার টিপ (১০০% রাইডারের)' : 'Rider Tip (100% to rider)'}
                        </span>
                        <span className="tabular-nums">+{formatBdt(financials.tipAmount, lang)}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 border-t border-neutral-200 font-bold text-sm text-[#2E3138]">
                      <span>{lang === 'bn' ? 'সর্বমোট বিল (Total)' : 'Total Payable'}</span>
                      <span data-testid="checkout-total-payable" className="text-[#E21B70] tabular-nums">
                        {formatBdt(financials.customerTotalCost, lang)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {(() => {
                const availableSlots = getAvailableDeliverySlots();
                const todaySlots = availableSlots.filter((s) => s.dayKey === 'today');
                const tomorrowSlots = availableSlots.filter((s) => s.dayKey === 'tomorrow');
                const activeDay: ScheduledDayKey =
                  scheduleDay === 'today' && todaySlots.length === 0 ? 'tomorrow' : scheduleDay;
                const visibleSlots = activeDay === 'today' ? todaySlots : tomorrowSlots;
                const selectedSlotLabel =
                  scheduleMode === 'scheduled' && scheduledFor
                    ? formatScheduledDeliveryLabel(scheduledFor, lang)
                    : '';

                return (
                  <div
                    data-testid="checkout-delivery-schedule-section"
                    className="p-3 rounded-xl border border-neutral-200 bg-white space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#2E3138] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#E21B70]" />
                          <span>
                            {lang === 'bn' ? 'ডেলিভারির সময়' : 'Delivery Time'}
                          </span>
                        </p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          {selectedSlotLabel
                            ? selectedSlotLabel
                            : lang === 'bn'
                            ? 'এখনই দ্রুত ডেলিভারি অথবা পছন্দের সময় বেছে নিন'
                            : 'Get it ASAP or pre-order for a preferred hour'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="schedule-mode-asap"
                        aria-pressed={scheduleMode === 'asap'}
                        onClick={() => {
                          setScheduleMode('asap');
                          setScheduledFor('');
                        }}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                          scheduleMode === 'asap'
                            ? 'bg-[#E21B70] border-[#E21B70] text-white'
                            : 'bg-neutral-50 border-neutral-200 text-[#2E3138] hover:border-[#E21B70]'
                        }`}
                      >
                        {lang === 'bn' ? 'এখনই (ASAP)' : 'Deliver Now (ASAP)'}
                      </button>
                      <button
                        type="button"
                        data-testid="schedule-mode-later"
                        aria-pressed={scheduleMode === 'scheduled'}
                        onClick={() => {
                          setScheduleMode('scheduled');
                          const firstAvailable = todaySlots[0] || tomorrowSlots[0];
                          if (!scheduledFor && firstAvailable) {
                            setScheduleDay(firstAvailable.dayKey);
                            setScheduledFor(firstAvailable.value);
                          }
                        }}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                          scheduleMode === 'scheduled'
                            ? 'bg-[#E21B70] border-[#E21B70] text-white'
                            : 'bg-neutral-50 border-neutral-200 text-[#2E3138] hover:border-[#E21B70]'
                        }`}
                      >
                        {lang === 'bn' ? 'সময় ঠিক করুন' : 'Schedule for Later'}
                      </button>
                    </div>

                    {scheduleMode === 'scheduled' && (
                      <div className="space-y-2 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid="schedule-day-today"
                            disabled={todaySlots.length === 0}
                            onClick={() => {
                              setScheduleDay('today');
                              if (todaySlots[0]) setScheduledFor(todaySlots[0].value);
                            }}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors disabled:opacity-40 ${
                              activeDay === 'today'
                                ? 'bg-[#2E3138] border-[#2E3138] text-white'
                                : 'bg-neutral-50 border-neutral-200 text-[#2E3138]'
                            }`}
                          >
                            {lang === 'bn' ? 'আজ' : 'Today'}
                          </button>
                          <button
                            type="button"
                            data-testid="schedule-day-tomorrow"
                            onClick={() => {
                              setScheduleDay('tomorrow');
                              if (tomorrowSlots[0]) setScheduledFor(tomorrowSlots[0].value);
                            }}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
                              activeDay === 'tomorrow'
                                ? 'bg-[#2E3138] border-[#2E3138] text-white'
                                : 'bg-neutral-50 border-neutral-200 text-[#2E3138]'
                            }`}
                          >
                            {lang === 'bn' ? 'আগামীকাল' : 'Tomorrow'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                          {visibleSlots.map((slot) => {
                            const active = scheduledFor === slot.value;
                            return (
                              <button
                                key={slot.value}
                                type="button"
                                data-testid={`schedule-slot-${slot.dayKey}-${slot.hour24}`}
                                aria-pressed={active}
                                onClick={() => setScheduledFor(slot.value)}
                                className={`px-2 py-1.5 rounded-lg text-[10.5px] font-semibold border transition-colors text-center tabular-nums ${
                                  active
                                    ? 'bg-[#E21B70] border-[#E21B70] text-white'
                                    : 'bg-neutral-50 border-neutral-200 text-[#2E3138] hover:border-[#E21B70]'
                                }`}
                              >
                                {lang === 'bn' ? slot.shortBn : slot.shortEn}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div
                data-testid="checkout-rider-tip-section"
                className="p-3 rounded-xl border border-neutral-200 bg-white space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#2E3138] flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-[#E21B70]" />
                      <span>{lang === 'bn' ? 'রাইডার টিপ (ঐচ্ছিক)' : 'Tip Your Rider (Optional)'}</span>
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      {lang === 'bn'
                        ? '১০০% টাকা সরাসরি আপনার ডেলিভারি রাইডার পাবেন'
                        : '100% goes directly to your delivery rider'}
                    </p>
                  </div>
                  {tipAmount > 0 && (
                    <span className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                      +{formatBdt(tipAmount, lang)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {RIDER_TIP_PRESETS.map((preset) => {
                    const active = !customTipMode && tipAmount === preset;
                    const label =
                      preset === 0
                        ? lang === 'bn'
                          ? 'টিপ নেই'
                          : 'No Tip'
                        : formatBdt(preset, lang);
                    return (
                      <button
                        key={preset}
                        type="button"
                        data-testid={`tip-preset-${preset}`}
                        aria-pressed={active}
                        onClick={() => {
                          setCustomTipMode(false);
                          setCustomTipInput('');
                          setTipAmount(preset);
                        }}
                        className={`px-1.5 py-2 rounded-lg text-[11px] font-bold border transition-colors tabular-nums ${
                          active
                            ? 'bg-[#E21B70] border-[#E21B70] text-white'
                            : 'bg-neutral-50 border-neutral-200 text-[#2E3138] hover:border-[#E21B70]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    data-testid="tip-preset-custom"
                    aria-pressed={customTipMode}
                    onClick={() => {
                      setCustomTipMode(true);
                      if (!customTipInput && tipAmount > 0) {
                        setCustomTipInput(String(tipAmount));
                      }
                    }}
                    className={`px-1.5 py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                      customTipMode
                        ? 'bg-[#E21B70] border-[#E21B70] text-white'
                        : 'bg-neutral-50 border-neutral-200 text-[#2E3138] hover:border-[#E21B70]'
                    }`}
                  >
                    {lang === 'bn' ? 'কাস্টম' : 'Custom'}
                  </button>
                </div>

                {customTipMode && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-500">
                        ৳
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        data-testid="tip-custom-input"
                        value={customTipInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const parsed = parseCustomRiderTipInput(raw);
                          setCustomTipInput(raw.replace(/[^0-9]/g, '').slice(0, 5));
                          setTipAmount(parsed);
                        }}
                        placeholder={
                          lang === 'bn'
                            ? `০–${MAX_RIDER_TIP_BDT} টাকার মধ্যে লিখুন`
                            : `Enter amount (0–${MAX_RIDER_TIP_BDT})`
                        }
                        aria-label={lang === 'bn' ? 'কাস্টম রাইডার টিপ' : 'Custom rider tip amount'}
                        className="w-full pl-7 pr-3 py-2 text-xs border border-neutral-200 rounded-lg tabular-nums"
                      />
                    </div>
                    <span className="text-[10px] text-neutral-500 shrink-0 tabular-nums">
                      {lang === 'bn' ? `সর্বোচ্চ ${formatBdt(MAX_RIDER_TIP_BDT, lang)}` : `Max ${formatBdt(MAX_RIDER_TIP_BDT, lang)}`}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'বিশেষ নির্দেশনা (ঐচ্ছিক)' : 'Special Instructions (Optional)'}
                </label>
                <input
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: ঝাল কম দেবেন, গেটে পৌঁছে কল দেবেন...'
                      : 'e.g. Ring bell, extra tissue, call at gate'
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
            </div>

            <div className="p-4 border-t border-neutral-200 bg-white space-y-2">
              {submitError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
                >
                  {submitError}
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  {financials.paymentSplitMode === 'online_food_cash_delivery'
                    ? lang === 'bn'
                      ? `এখন অনলাইনে: ${formatBdt(financials.onlineFoodPayable, lang)} · রাইডারকে ক্যাশ: ${formatBdt(financials.cashDueToRider, lang)}`
                      : `Online now: ${formatBdt(financials.onlineFoodPayable, lang)} · Cash to rider: ${formatBdt(financials.cashDueToRider, lang)}`
                    : financials.paymentSplitMode === 'full_online'
                    ? lang === 'bn'
                      ? `সম্পূর্ণ অনলাইনে: ${formatBdt(financials.customerTotalCost, lang)} · ক্যাশ ৳০`
                      : `Full online total: ${formatBdt(financials.customerTotalCost, lang)} · ৳0 cash`
                    : financials.paymentSplitMode === 'pay_after_delivery_bkash'
                    ? lang === 'bn'
                      ? `ডেলিভারি শেষে বিকাশে দেবেন: ${formatBdt(financials.customerTotalCost, lang)}`
                      : `Pay via bKash after delivery: ${formatBdt(financials.customerTotalCost, lang)}`
                    : lang === 'bn'
                    ? `ডেলিভারিতে সম্পূর্ণ ক্যাশ: ${formatBdt(financials.customerTotalCost, lang)}`
                    : `Cash on delivery total: ${formatBdt(financials.customerTotalCost, lang)}`}
                </span>
                <div className="text-right tabular-nums">
                  <span className="font-bold text-sm text-[#2E3138]">
                    {formatBdt(financials.customerTotalCost, lang)}
                  </span>
                  <span className="ml-1.5 text-[11px] text-neutral-400">
                    (${convertBdtToCurrency(financials.customerTotalCost, usdRate).toFixed(2)})
                  </span>
                </div>
              </div>
              <button
                type="submit"
                disabled={
                  submitting ||
                  Boolean(
                    primaryRestaurant && !computeRestaurantLiveStatus(primaryRestaurant).canOrder
                  )
                }
                className="w-full py-3 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white font-semibold text-sm disabled:opacity-50 transition-colors"
              >
                {submitting
                  ? lang === 'bn'
                    ? 'অর্ডার প্রসেস হচ্ছে...'
                    : 'Placing Order...'
                  : financials.paymentSplitMode === 'online_food_cash_delivery'
                  ? lang === 'bn'
                    ? `অনলাইনে ${formatBdt(financials.onlineFoodPayable, lang)} পে করুন · রাইডারকে ${formatBdt(financials.cashDueToRider, lang)} ক্যাশ`
                    : `Pay ${formatBdt(financials.onlineFoodPayable, lang)} Online · ${formatBdt(financials.cashDueToRider, lang)} Cash to Rider`
                  : financials.paymentSplitMode === 'pay_after_delivery_bkash'
                  ? lang === 'bn'
                    ? `অর্ডার নিশ্চিত করুন · ডেলিভারির পর ${formatBdt(financials.customerTotalCost, lang)} বিকাশ`
                    : `Confirm Order · Pay ${formatBdt(financials.customerTotalCost, lang)} bKash After Delivery`
                  : financials.paymentSplitMode === 'full_online'
                  ? lang === 'bn'
                    ? `সম্পূর্ণ ${formatBdt(financials.customerTotalCost, lang)} অনলাইনে পে করুন`
                    : `Pay Full Total ${formatBdt(financials.customerTotalCost, lang)} Online`
                  : lang === 'bn'
                  ? `অর্ডার করুন · ডেলিভারিতে ${formatBdt(financials.customerTotalCost, lang)} ক্যাশ`
                  : `Place COD Order · Pay ${formatBdt(financials.customerTotalCost, lang)} Cash`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
