import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Barcode,
  Bell,
  Bike,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Eye,
  Gauge,
  LocateFixed,
  Mail,
  MapPin,
  Navigation,
  Phone,
  QrCode,
  RefreshCw,
  RotateCcw,
  Route,
  Send,
  ShieldCheck,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { apiFetch, getAuthToken } from '../lib/api';
import { QRCodeModal } from './QRCodeModal';
import { BarcodeGraphic } from './BarcodeGraphic';
import { BarcodeModal } from './BarcodeModal';
import { buildInvoiceBarcodeCode, buildOrderBarcodeEntries } from '../lib/barcode';
import { formatScheduledDeliveryLabel } from '../lib/scheduled-delivery';
import {
  buildOrderTrackingUrl,
  calculateLiveRiderEta,
  computeOrderEtaSummary,
  DEFAULT_PAYMENT_GATEWAYS,
  evaluateDeliveryOnlineConversion,
  formatBdt,
  formatDurationEstimate,
  getDeliveryVehicleMeta,
  normalizeDeliveryVehicleMode,
  normalizeGatewayCode,
  type LiveRouteTrafficSummary,
} from '../lib/marketplace-logic';
import {
  computeBearingDegrees,
  getCompassDirectionMeta,
  shouldCruiseRiderAlongRoute,
} from '../lib/rider-motion';
import { playOrderAlertChime, useRealtimeEvents } from '../lib/realtime';
import { getFoodronOrderStatusLabel } from '../lib/foodron-directory-logic';
import { computeUnifiedOrderEtaBreakdown } from '../lib/active-order-banner';
import { resolveCustomerDropoffTarget } from '../lib/customer-location';
import {
  appendCustomerTravelPoint,
  clearPersistedCustomerTravelTrail,
  computeCustomerTravelSummary,
  formatTravelDistance,
  formatTravelDuration,
  formatTravelSpeed,
  getCompassLabel,
  loadPersistedCustomerTravelTrail,
  savePersistedCustomerTravelTrail,
  type CustomerTravelPoint,
} from '../lib/customer-travel-tracker';
import { DhakaMapPicker } from './DhakaMapPicker';
import { LottieIcon } from './LottieIcon';
import deliveryRiderAnimation from '../assets/lottie/deliveryRider.json';
import hotFoodClocheAnimation from '../assets/lottie/hotFoodCloche.json';
import type {
  CustomerLiveLocation,
  Lang,
  OrderEmailLog,
  OrderRecord,
  PaymentTransactionRecord,
  PublicPaymentGateway,
  Restaurant,
  RiderLiveLocation,
} from '../types/marketplace';

interface OrderTrackingViewProps {
  orderId: number;
  initialToken?: string;
  lang: Lang;
  mapsApiKey: string;
  paymentGateways?: PublicPaymentGateway[];
  onBack: () => void;
}

const STEPS = [
  { key: 'pending_confirmation', labelBn: 'রেস্টুরেন্টের অনুমোদনের অপেক্ষায়', labelEn: 'Pending Restaurant Confirmation' },
  { key: 'accepted', labelBn: 'গৃহীত (Accepted)', labelEn: 'Accepted' },
  { key: 'preparing', labelBn: 'প্রস্তুত হচ্ছে (Preparing)', labelEn: 'Preparing' },
  { key: 'ready', labelBn: 'পিকআপের জন্য প্রস্তুত', labelEn: 'Ready for Pickup' },
  { key: 'on_the_way', labelBn: 'ডেলিভারির পথে', labelEn: 'Out for Delivery' },
  { key: 'delivered', labelBn: 'ডেলিভারি সম্পন্ন', labelEn: 'Delivered' },
];

function resolveTrackingStepIndex(status: string): number {
  const s = String(status || '').toLowerCase();
  if (s === 'pending_confirmation' || s === 'confirmed') return 0;
  if (s === 'accepted') return 1;
  if (s === 'preparing') return 2;
  if (s === 'ready' || s === 'rider_assigned') return 3;
  if (s === 'picked_up' || s === 'on_the_way') return 4;
  if (s === 'delivered') return 5;
  return -1;
}

export function OrderTrackingView({
  orderId,
  initialToken,
  lang,
  mapsApiKey,
  paymentGateways,
  onBack,
}: OrderTrackingViewProps) {
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [riderLocation, setRiderLocation] = useState<RiderLiveLocation | null>(null);
  const [customerLiveLocation, setCustomerLiveLocation] = useState<CustomerLiveLocation | null>(null);
  const [customerTravelTrail, setCustomerTravelTrail] = useState<CustomerTravelPoint[]>(() =>
    loadPersistedCustomerTravelTrail(orderId)
  );
  const [sharingLiveLocation, setSharingLiveLocation] = useState(false);
  const [liveShareError, setLiveShareError] = useState<string | null>(null);
  const [liveShareNote, setLiveShareNote] = useState<string | null>(null);
  const customerWatchIdRef = useRef<number | null>(null);
  const lastCustomerLocSentMsRef = useRef<number>(0);
  const [nearestRider, setNearestRider] = useState<RiderLiveLocation | null>(null);
  const [emailLogs, setEmailLogs] = useState<OrderEmailLog[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [history, setHistory] = useState<
    Array<{ id: number; status: string; note: string; createdAt: string }>
  >([]);
  const [publicRedacted, setPublicRedacted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [selectedDeliveryGateway, setSelectedDeliveryGateway] = useState<string>('bkash');
  const [payingDeliveryOnline, setPayingDeliveryOnline] = useState(false);
  const [deliveryPayNotice, setDeliveryPayNotice] = useState<string | null>(null);
  const [deliveryPayError, setDeliveryPayError] = useState<string | null>(null);

  // Email tracking state
  const [trackEmailInput, setTrackEmailInput] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [previewLogId, setPreviewLogId] = useState<number | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [routeEstimate, setRouteEstimate] = useState<{
    distanceKm: number;
    drivingMinutes: number;
  } | null>(null);
  const [liveRouteSummary, setLiveRouteSummary] = useState<LiveRouteTrafficSummary | null>(null);
  const [vehicleMotionInfo, setVehicleMotionInfo] = useState<{
    progress01: number;
    isMoving: boolean;
    speedKmh: number;
    bearingDeg: number;
  } | null>(null);
  const [liveStatusNotice, setLiveStatusNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const prevStatusRef = useRef<string | null>(null);

  const loadOrder = useCallback(async () => {
    try {
      const qs = initialToken ? `?token=${encodeURIComponent(initialToken)}` : '';
      const res = await apiFetch<{
        order: OrderRecord;
        restaurant: Restaurant | null;
        riderLocation?: RiderLiveLocation | null;
        customerLiveLocation?: CustomerLiveLocation | null;
        nearestRider?: RiderLiveLocation | null;
        emailLogs?: OrderEmailLog[];
        transactions?: PaymentTransactionRecord[];
        history: Array<{ id: number; status: string; note: string; createdAt: string }>;
        publicRedacted?: boolean;
      }>(`/api/orders/${orderId}${qs}`);
      if (prevStatusRef.current && prevStatusRef.current !== res.order.status) {
        void playOrderAlertChime('status_update', {
          dedupKey: `order_status_${res.order.id}_${res.order.status}`,
        });
        setLiveStatusNotice(
          lang === 'bn'
            ? `লাইভ আপডেট: আপনার অর্ডার এখন "${res.order.status.replace(/_/g, ' ')}"`
            : `Live update: Order is now "${res.order.status.replace(/_/g, ' ')}"`
        );
      }
      prevStatusRef.current = res.order.status;
      setOrder(res.order);
      setRestaurant(res.restaurant);
      setRiderLocation(res.riderLocation ?? null);
      setCustomerLiveLocation(
        res.customerLiveLocation ?? res.order.customerLiveLocation ?? null
      );
      setNearestRider(res.nearestRider ?? null);
      setEmailLogs(res.emailLogs ?? []);
      setTransactions(res.transactions ?? []);
      setHistory(res.history);
      setPublicRedacted(Boolean(res.publicRedacted || !res.order.trackingToken));
      setLoadError(null);
      if (res.order.customerEmail && !trackEmailInput) {
        setTrackEmailInput(res.order.customerEmail);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load order details');
    } finally {
      setLoading(false);
    }
  }, [orderId, initialToken, lang]);

  const isTerminal =
    order?.status === 'delivered' ||
    order?.status === 'cancelled' ||
    order?.status === 'rejected';

  useEffect(() => {
    prevStatusRef.current = null;
    setLiveStatusNotice(null);
    setVehicleMotionInfo(null);
    setCustomerTravelTrail(loadPersistedCustomerTravelTrail(orderId));
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    if (isTerminal) return;
    const intervalMs = sharingLiveLocation ? 1000 : 5000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [isTerminal, sharingLiveLocation]);

  const recordCustomerTravelPoint = useCallback(
    (point: {
      lat: number;
      lng: number;
      timestampMs?: number;
      accuracyMeters?: number | null;
      speedMps?: number | null;
      headingDeg?: number | null;
    }) => {
      setCustomerTravelTrail((prev) => {
        const next = appendCustomerTravelPoint(prev, point);
        if (next !== prev) {
          savePersistedCustomerTravelTrail(orderId, next);
        }
        return next;
      });
    },
    [orderId]
  );

  const resetCustomerTravelTrail = useCallback(() => {
    clearPersistedCustomerTravelTrail(orderId);
    if (customerLiveLocation) {
      const restarted = appendCustomerTravelPoint([], {
        lat: customerLiveLocation.lat,
        lng: customerLiveLocation.lng,
        accuracyMeters: customerLiveLocation.accuracyMeters ?? null,
        timestampMs: Date.now(),
      });
      setCustomerTravelTrail(restarted);
      savePersistedCustomerTravelTrail(orderId, restarted);
    } else {
      setCustomerTravelTrail([]);
    }
  }, [customerLiveLocation, orderId]);

  const stopCustomerLiveSharing = useCallback(
    async (notifyServer = true) => {
      if (
        customerWatchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(customerWatchIdRef.current);
        customerWatchIdRef.current = null;
      }
      setSharingLiveLocation(false);
      setLiveShareError(null);
      if (notifyServer) {
        setCustomerLiveLocation(null);
        setCustomerTravelTrail([]);
        clearPersistedCustomerTravelTrail(orderId);
        setLiveShareNote(
          lang === 'bn'
            ? 'লাইভ লোকেশন শেয়ার বন্ধ করা হয়েছে।'
            : 'Live location sharing stopped.'
        );
        const token = initialToken || order?.trackingToken || '';
        const qs = token ? `?token=${encodeURIComponent(token)}` : '';
        await apiFetch(`/api/orders/${orderId}/customer-location${qs}`, {
          method: 'DELETE',
        }).catch(() => {});
      }
    },
    [initialToken, lang, order?.trackingToken, orderId]
  );

  const sendCustomerLivePing = useCallback(
    async (coords: { lat: number; lng: number; accuracy: number | null }, force = false) => {
      const now = Date.now();
      if (!force && now - lastCustomerLocSentMsRef.current < 3000) return;
      lastCustomerLocSentMsRef.current = now;
      const trackingToken = initialToken || order?.trackingToken || undefined;
      try {
        const res = await apiFetch<{ customerLiveLocation: CustomerLiveLocation }>(
          `/api/orders/${orderId}/customer-location`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              lat: coords.lat,
              lng: coords.lng,
              accuracy: coords.accuracy,
              ...(trackingToken ? { trackingToken } : {}),
            }),
          }
        );
        setCustomerLiveLocation(res.customerLiveLocation);
        setLiveShareError(null);
        setLiveShareNote(
          lang === 'bn'
            ? 'আপনার লাইভ GPS রাইডার ও অ্যাডমিনের সাথে শেয়ার হচ্ছে।'
            : 'Sharing your live GPS with your rider & admin.'
        );
      } catch (err) {
        setLiveShareError(
          err instanceof Error
            ? err.message
            : lang === 'bn'
            ? 'লাইভ লোকেশন পাঠানো যায়নি।'
            : 'Failed to update live location.'
        );
      }
    },
    [initialToken, lang, order?.trackingToken, orderId]
  );

  const startCustomerLiveSharing = useCallback(() => {
    setLiveShareError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLiveShareError(
        lang === 'bn'
          ? 'এই ব্রাউজারে GPS লোকেশন সাপোর্ট নেই।'
          : 'GPS geolocation is not supported in this browser.'
      );
      return;
    }
    if (customerWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(customerWatchIdRef.current);
      customerWatchIdRef.current = null;
    }
    setSharingLiveLocation(true);
    setLiveShareNote(
      lang === 'bn'
        ? 'ব্রাউজারের লোকেশন পারমিশন Allow করুন...'
        : 'Please allow Location permission in your browser...'
    );
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const accuracyMeters = Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null;
        const speedMps =
          typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed)
            ? pos.coords.speed
            : null;
        const headingDeg =
          typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading)
            ? pos.coords.heading
            : null;
        const rawTs = Number.isFinite(pos.timestamp) ? pos.timestamp : Date.now();
        const freshTs = Math.abs(Date.now() - rawTs) > 3000 ? Date.now() : rawTs;
        recordCustomerTravelPoint({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          timestampMs: freshTs,
          accuracyMeters,
          speedMps,
          headingDeg,
        });
        void sendCustomerLivePing({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: accuracyMeters,
        });
      },
      (err) => {
        setSharingLiveLocation(false);
        if (customerWatchIdRef.current !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(customerWatchIdRef.current);
          customerWatchIdRef.current = null;
        }
        setLiveShareNote(null);
        setLiveShareError(
          err.code === 1
            ? lang === 'bn'
              ? 'লোকেশন পারমিশন দেওয়া হয়নি। ব্রাউজার সেটিংস থেকে Allow করুন।'
              : 'Location permission denied. Allow it in browser settings to share live GPS.'
            : lang === 'bn'
            ? 'বর্তমান GPS পাওয়া যায়নি। আবার চেষ্টা করুন।'
            : 'Unable to read current GPS location. Please try again.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
    customerWatchIdRef.current = watchId;
  }, [lang, recordCustomerTravelPoint, sendCustomerLivePing]);

  useEffect(() => {
    return () => {
      if (
        customerWatchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(customerWatchIdRef.current);
        customerWatchIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isTerminal) {
      if (sharingLiveLocation) {
        void stopCustomerLiveSharing(false);
      }
      clearPersistedCustomerTravelTrail(orderId);
      setCustomerTravelTrail([]);
    }
  }, [isTerminal, orderId, sharingLiveLocation, stopCustomerLiveSharing]);

  useRealtimeEvents({
    enabled: !isTerminal,
    token: getAuthToken(),
    orderId,
    trackingToken: initialToken || order?.trackingToken || null,
    pollFallbackMs: 3000,
    onSync: loadOrder,
    onEvent: (ev) => {
      if (
        ev.type === 'customer:location' &&
        Number(ev.payload.orderId) === orderId
      ) {
        if (ev.payload.sharingActive === false) {
          setCustomerLiveLocation(null);
        } else if (
          typeof ev.payload.lat === 'number' &&
          typeof ev.payload.lng === 'number'
        ) {
          const updatedAt = ev.payload.updatedAt || new Date().toISOString();
          const accuracyMeters =
            typeof ev.payload.accuracyMeters === 'number'
              ? ev.payload.accuracyMeters
              : null;
          setCustomerLiveLocation({
            lat: ev.payload.lat,
            lng: ev.payload.lng,
            accuracyMeters,
            updatedAt,
          });
          recordCustomerTravelPoint({
            lat: ev.payload.lat,
            lng: ev.payload.lng,
            accuracyMeters,
            timestampMs: Date.parse(updatedAt) || Date.now(),
          });
        }
        return;
      }
      if (
        (ev.type === 'order:updated' || ev.type === 'rider:location') &&
        Number(ev.payload.orderId) === orderId
      ) {
        if (
          ev.type === 'rider:location' &&
          typeof ev.payload.lat === 'number' &&
          typeof ev.payload.lng === 'number'
        ) {
          setRiderLocation((prev) =>
            prev
              ? { ...prev, currentLat: ev.payload.lat, currentLng: ev.payload.lng, lat: ev.payload.lat, lng: ev.payload.lng }
              : prev
          );
        }
        loadOrder();
      }
    },
  });

  useEffect(() => {
    if (!order || !restaurant) return;
    const mode = normalizeDeliveryVehicleMode(
      riderLocation?.vehicleType || nearestRider?.vehicleType || 'Motorbike'
    );
    apiFetch<{ route: { distanceKm: number; drivingMinutes: number } }>(
      `/api/free/route?fromLat=${restaurant.lat}&fromLng=${restaurant.lng}&toLat=${order.deliveryLat}&toLng=${order.deliveryLng}&mode=${encodeURIComponent(mode)}`
    )
      .then((res) => setRouteEstimate(res.route))
      .catch(() => {});
  }, [order, restaurant, riderLocation?.vehicleType, nearestRider?.vehicleType]);

  const onlineGateways = React.useMemo(() => {
    const raw =
      paymentGateways && paymentGateways.length > 0
        ? paymentGateways
        : DEFAULT_PAYMENT_GATEWAYS.map((g) => ({ ...g, isConfigured: true }));
    return raw.filter((g) => g.isActive && normalizeGatewayCode(g.code) !== 'cod');
  }, [paymentGateways]);

  useEffect(() => {
    if (!order) return;
    const currentCode = normalizeGatewayCode(order.paymentMethod || '');
    if (currentCode && currentCode !== 'cod' && onlineGateways.some((g) => g.code === currentCode)) {
      setSelectedDeliveryGateway(currentCode);
    } else if (onlineGateways[0]?.code) {
      setSelectedDeliveryGateway(onlineGateways[0].code);
    }
  }, [order?.id, order?.paymentMethod, onlineGateways]);

  const [postDeliveryBkashTxId, setPostDeliveryBkashTxId] = useState('');
  const [payingPostDeliveryBkash, setPayingPostDeliveryBkash] = useState(false);
  const [postDeliveryBkashError, setPostDeliveryBkashError] = useState<string | null>(null);

  const handleVerifyPayment = async () => {
    if (!order) return;
    setVerifying(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>('/api/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          orderId: order.id,
          transactionId: order.paymentTxId || `TX-${order.orderNumber}`,
        }),
      });
      setOrder(res.order);
      await loadOrder();
    } finally {
      setVerifying(false);
    }
  };

  const handlePayDeliveryOnline = async () => {
    if (!order) return;
    setPayingDeliveryOnline(true);
    setDeliveryPayError(null);
    setDeliveryPayNotice(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        order: OrderRecord;
        transactions?: PaymentTransactionRecord[];
        history?: Array<{ id: number; status: string; note: string; createdAt: string }>;
        message?: string;
      }>(`/api/orders/${order.id}/pay-delivery-online`, {
        method: 'POST',
        body: JSON.stringify({
          paymentMethod: selectedDeliveryGateway,
          token: initialToken || order.trackingToken || undefined,
        }),
      });
      setOrder(res.order);
      if (res.transactions) setTransactions(res.transactions);
      if (res.history) setHistory(res.history);
      setDeliveryPayNotice(
        res.message ||
          (lang === 'bn'
            ? 'ডেলিভারি ফি অনলাইনে যুক্ত ও পরিশোধ সম্পন্ন হয়েছে।'
            : 'Delivery fee updated to online payment.')
      );
      await loadOrder();
    } catch (err: unknown) {
      setDeliveryPayError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'ডেলিভারি ফি অনলাইন পেমেন্ট সম্পন্ন করা যায়নি।'
          : 'Failed to pay delivery fee online.'
      );
    } finally {
      setPayingDeliveryOnline(false);
    }
  };

  const handleSendTrackingEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSendingEmail(true);
    setEmailNotice(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        customerEmail: string;
        emailLog: OrderEmailLog | null;
      }>(`/api/orders/${order.id}/send-tracking-email`, {
        method: 'POST',
        body: JSON.stringify({
          email: trackEmailInput.trim() || order.customerEmail,
          token: initialToken || order.trackingToken || undefined,
        }),
      });
      setEmailNotice(
        lang === 'bn'
          ? `অর্ডার ট্র্যাকিং ইমেইল পাঠানো হয়েছে: ${res.customerEmail}`
          : `Live tracking update dispatched to ${res.customerEmail}`
      );
      await loadOrder();
    } catch (err: unknown) {
      setEmailNotice(err instanceof Error ? err.message : 'Failed to dispatch tracking email');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !comment.trim()) return;
    await apiFetch('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({
        restaurantId: order.restaurantId,
        orderId: order.id,
        rating,
        foodRating: rating,
        comment: comment.trim(),
      }),
    });
    setReviewSubmitted(true);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-40 rounded-2xl bg-neutral-100 animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center space-y-3 shadow-sm">
          <p className="text-base font-bold text-[#2E3138]">
            {lang === 'bn' ? 'অর্ডারটি লোড করা যায়নি' : 'Could Not Load Order'}
          </p>
          <p className="text-xs text-neutral-500">
            {loadError ||
              (lang === 'bn'
                ? 'অর্ডারটি খুঁজে পাওয়া যায়নি অথবা আপনার সেশন/টোকেন সঠিক নয়।'
                : 'Order not found or tracking token is missing.')}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold hover:bg-[#C4135E]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'মার্কেটপ্লেসে ফিরুন' : 'Back to Storefront'}</span>
          </button>
        </div>
      </div>
    );
  }

  const currentIdx = resolveTrackingStepIndex(order.status);
  const isRejected = order.status === 'rejected';
  const isCancelled = order.status === 'cancelled' || isRejected;
  const etaSummary = computeOrderEtaSummary({
    status: order.status,
    estimatedMinutes: order.estimatedMinutes,
    restaurantLat: restaurant?.lat ?? order.restaurantLat ?? null,
    restaurantLng: restaurant?.lng ?? order.restaurantLng ?? null,
    deliveryLat: order.deliveryLat,
    deliveryLng: order.deliveryLng,
    riderLat: riderLocation?.lat ?? null,
    riderLng: riderLocation?.lng ?? null,
    standbyRiderLat: nearestRider?.lat ?? null,
    standbyRiderLng: nearestRider?.lng ?? null,
  });
  const activeRiderVehicleType =
    riderLocation?.vehicleType || nearestRider?.vehicleType || 'Motorbike';
  const activeVehicleMeta = getDeliveryVehicleMeta(
    liveRouteSummary?.vehicleMode || normalizeDeliveryVehicleMode(activeRiderVehicleType)
  );
  const unifiedDistanceKm =
    order.status === 'delivered'
      ? 0
      : liveRouteSummary?.distanceKm ??
        (riderLocation
          ? etaSummary.remainingKm
          : routeEstimate?.distanceKm ?? etaSummary.remainingKm);
  const etaBreakdown = computeUnifiedOrderEtaBreakdown({
    status: order.status,
    storedEstimatedMinutes: order.estimatedMinutes,
    routeDrivingMinutes:
      liveRouteSummary?.etaMinutes ??
      (routeEstimate && !riderLocation ? routeEstimate.drivingMinutes : null),
    fallbackEtaMinutes: etaSummary.etaMinutes,
  });
  const unifiedEtaMinutes = etaBreakdown.totalMinutes;
  const shareUrl =
    typeof window !== 'undefined'
      ? buildOrderTrackingUrl(
          window.location.origin,
          order.id,
          initialToken || order.trackingToken || undefined
        )
      : '';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-[#E21B70]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'bn' ? 'মার্কেটপ্লেসে ফিরুন' : 'Back to Storefront'}</span>
        </button>

        <button
          type="button"
          onClick={loadOrder}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-[#E21B70] px-3 py-1.5 rounded-lg border border-neutral-200"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'আপডেট করুন' : 'Refresh Status'}</span>
        </button>
      </div>

      {liveStatusNotice && (
        <div
          role="status"
          className="rounded-2xl bg-[#FFF0F6] border border-[#E21B70]/40 p-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#2E3138]">
            <Bell className="w-4 h-4 text-[#E21B70] shrink-0 animate-pulse" />
            <span>{liveStatusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setLiveStatusNotice(null)}
            aria-label="Dismiss live tracking alert"
            className="p-1 rounded hover:bg-white text-neutral-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Order Header & Online Payment Verification Action */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {!isRejected && order.status !== 'cancelled' && (
              <div className="w-14 h-14 rounded-2xl bg-[#FFF7FA] border border-[#E21B70]/20 flex items-center justify-center shrink-0">
                <LottieIcon
                  animationData={
                    order.status === 'on_the_way' ||
                    order.status === 'picked_up' ||
                    order.status === 'rider_assigned' ||
                    order.status === 'delivered'
                      ? deliveryRiderAnimation
                      : hotFoodClocheAnimation
                  }
                  className="w-12 h-12"
                />
              </div>
            )}
            <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-mono-nums text-neutral-500">
                {order.orderNumber} · {order.deliveryProvider}
                {order.consignmentId ? ` (${order.consignmentId})` : ''}
              </p>
              <span
                data-testid="tracking-order-status-badge"
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                  isRejected || order.status === 'cancelled'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : order.status === 'delivered'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-[#FFF0F6] text-[#E21B70] border-[#E21B70]/25'
                }`}
              >
                {getFoodronOrderStatusLabel(order.status, lang)}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#2E3138] mt-1">{order.restaurantName}</h1>
            <p className="text-sm text-neutral-600 mt-1">
              {lang === 'bn' ? 'ডেলিভারি ঠিকানা:' : 'Delivering to:'} {order.deliveryAddress}
            </p>
            </div>
          </div>

          <div className="text-right tabular-nums">
            <p className="text-xl font-bold text-[#E21B70]">{formatBdt(order.totalAmount, lang)}</p>
            <p className="text-xs font-medium text-neutral-600 mt-0.5">
              {order.paymentMethod.toUpperCase()} ·{' '}
              <span
                className={
                  order.paymentStatus === 'paid'
                    ? 'text-emerald-700 font-semibold'
                    : order.paymentStatus === 'refunded'
                    ? 'text-red-600 font-semibold'
                    : 'text-amber-700 font-semibold'
                }
              >
                {order.paymentStatus.toUpperCase()}
              </span>
            </p>
          </div>
        </div>

        {/* Payment Summary Banner */}
        {(() => {
          const isPostDeliveryBkash = order.paymentSplitMode === 'pay_after_delivery_bkash';
          if (isPostDeliveryBkash) {
            return (
              <div
                data-testid="tracking-post-delivery-bkash-summary"
                className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
              >
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#2E3138]">
                      {lang === 'bn'
                        ? 'রেস্টুরেন্ট নিজস্ব ডেলিভারি'
                        : 'Restaurant Self-Delivery'}
                    </p>
                    <p className="text-[10px] text-neutral-600">
                      {order.status === 'delivered'
                        ? lang === 'bn'
                          ? 'ডেলিভারি সম্পন্ন হয়েছে'
                          : 'Delivered by restaurant rider'
                        : lang === 'bn'
                        ? `${order.restaurantName} নিজস্ব রাইডারে পৌঁছে দেবে`
                        : `${order.restaurantName} delivers via own fleet`}
                    </p>
                  </div>
                  <span className="font-bold text-xs text-[#2E3138] uppercase">
                    {order.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                    order.paymentStatus === 'paid'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-[#E21B70]/30 bg-[#FFF0F6] text-[#2E3138]'
                  }`}
                >
                  <div>
                    <p className="font-bold">
                      {order.paymentStatus === 'paid'
                        ? lang === 'bn'
                          ? 'বিকাশ পেমেন্ট সম্পন্ন'
                          : 'Paid via bKash'
                        : lang === 'bn'
                        ? 'ডেলিভারির পর বিকাশ পেমেন্ট'
                        : 'bKash Payment After Delivery'}
                    </p>
                    <p className="text-[10px] opacity-85">
                      {order.paymentStatus === 'paid'
                        ? `TrxID: ${order.paymentTxId || 'Verified'}`
                        : lang === 'bn'
                        ? 'ডেলিভারি পেলে নিচে বিকাশ পেমেন্ট সম্পন্ন করুন'
                        : 'Pay on this page once your order arrives'}
                    </p>
                  </div>
                  <span className="font-bold text-sm tabular-nums text-[#E21B70]">
                    {formatBdt(order.totalAmount, lang)}
                  </span>
                </div>
              </div>
            );
          }

          const isFullOnline =
            order.paymentMethod !== 'cod' && order.paymentSplitMode === 'full_online';
          const isSplit =
            order.paymentMethod !== 'cod' && !isFullOnline;
          const onlineFood =
            typeof order.onlineFoodPaidAmount === 'number'
              ? order.onlineFoodPaidAmount
              : order.paymentMethod === 'cod'
              ? 0
              : isFullOnline
              ? order.totalAmount
              : Math.max(0, order.totalAmount - order.deliveryFee);
          const cashDelivery = isFullOnline
            ? 0
            : typeof order.cashDueToRider === 'number'
            ? order.cashDueToRider
            : order.paymentMethod === 'cod'
            ? order.totalAmount
            : order.deliveryFee;
          const cashStatus = String(order.cashCollectionStatus || 'pending');
          if (!isSplit && !isFullOnline) return null;
          return (
            <div
              data-testid="tracking-split-payment-cards"
              className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs"
            >
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-emerald-900">
                    {isFullOnline
                      ? order.paymentStatus === 'paid'
                        ? lang === 'bn'
                          ? 'সম্পূর্ণ বিল পরিশোধিত (অনলাইন)'
                          : 'Total Paid Online'
                        : lang === 'bn'
                        ? 'অনলাইনে সম্পূর্ণ বিল বাকি'
                        : 'Total Payable Online'
                      : order.paymentStatus === 'paid'
                      ? lang === 'bn'
                        ? 'অনলাইন পেমেন্ট সম্পন্ন (খাবার)'
                        : 'Online Paid (Food)'
                      : lang === 'bn'
                      ? 'অনলাইন পেমেন্ট বাকি (খাবার)'
                      : 'Online Food Payable'}
                  </p>
                  <p className="text-[10px] text-emerald-700">
                    {order.paymentMethod.toUpperCase()} · {order.paymentStatus.toUpperCase()}
                  </p>
                </div>
                <span className="font-bold text-sm text-emerald-900 tabular-nums">
                  {formatBdt(onlineFood, lang)}
                </span>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-amber-900">
                    {lang === 'bn' ? 'রাইডারকে নগদ দিন' : 'Pay Cash to Rider'}
                  </p>
                  <p className="text-[10px] text-amber-800">
                    {isFullOnline
                      ? lang === 'bn'
                        ? 'সম্পূর্ণ অনলাইনে পরিশোধিত (৳০ বাকি)'
                        : 'Settled online in full (৳0 cash due)'
                      : cashStatus === 'collected'
                      ? lang === 'bn'
                        ? `রাইডার কর্তৃক সংগৃহীত (${formatBdt(order.cashCollectedAmount ?? cashDelivery, lang)})`
                        : `Collected ${formatBdt(order.cashCollectedAmount ?? cashDelivery, lang)} by Rider`
                      : cashStatus === 'reversed'
                      ? lang === 'bn'
                        ? 'বাতিল / রিভার্সড'
                        : 'Reversed'
                      : lang === 'bn'
                      ? 'ডেলিভারি চার্জ (হাতে দেবেন)'
                      : 'Delivery Charge on Delivery'}
                  </p>
                </div>
                <span className="font-bold text-sm text-amber-900 tabular-nums">
                  {formatBdt(cashDelivery, lang)}
                </span>
              </div>

              <div className="rounded-xl border border-pink-200 bg-[#FFF0F6] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#2E3138]">
                    {lang === 'bn' ? 'গ্রাহকের মোট খরচ' : 'Customer Total Cost'}
                  </p>
                  <p className="text-[10px] text-[#E21B70]">
                    {lang === 'bn' ? 'খাবার + ডেলিভারি' : 'Food + Delivery'}
                  </p>
                </div>
                <span className="font-bold text-sm text-[#E21B70] tabular-nums">
                  {formatBdt(onlineFood + cashDelivery, lang)}
                </span>
              </div>
            </div>
          );
        })()}

        {deliveryPayNotice && (
          <div
            data-testid="delivery-pay-success-banner"
            className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{deliveryPayNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setDeliveryPayNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 p-0.5"
              aria-label="Dismiss payment notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {(() => {
          if (publicRedacted) return null;
          const deliveryConversion = evaluateDeliveryOnlineConversion(order);
          const deliveryAmount = order.cashDueToRider ?? order.deliveryFee;
          if (
            !deliveryConversion.eligible ||
            onlineGateways.length === 0 ||
            (deliveryConversion.conversionKind === 'merge_pending_to_full_online' && deliveryAmount <= 0)
          ) {
            return null;
          }
          return (
            <div
              data-testid="pay-delivery-online-card"
              className="mt-4 p-4 rounded-xl border border-amber-200 bg-amber-50/70 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#2E3138]">
                    {deliveryConversion.conversionKind === 'merge_pending_to_full_online'
                      ? lang === 'bn'
                        ? `ভুলে Online + Cash সিলেক্ট করেছেন? ডেলিভারি ফি (+${formatBdt(deliveryAmount, lang)}) অনলাইনে যুক্ত করুন`
                        : `Selected Online + Cash by mistake? Include Delivery Fee (+${formatBdt(deliveryAmount, lang)}) Online`
                      : deliveryConversion.conversionKind === 'convert_cod_to_full_online'
                      ? lang === 'bn'
                        ? `ক্যাশ অন ডেলিভারির বদলে সম্পূর্ণ বিল (${formatBdt(deliveryConversion.chargeAmount, lang)}) অনলাইনে পে করুন`
                        : `Switch Cash on Delivery to Online Payment (${formatBdt(deliveryConversion.chargeAmount, lang)})`
                      : lang === 'bn'
                      ? `পরবর্তীতে ডেলিভারি ফি অনলাইনে পে করুন (${formatBdt(deliveryConversion.chargeAmount, lang)})`
                      : `Pay Delivery Fee Online (${formatBdt(deliveryConversion.chargeAmount, lang)})`}
                  </p>
                  <p className="text-[11px] text-neutral-600 mt-0.5">
                    {deliveryConversion.conversionKind === 'merge_pending_to_full_online'
                      ? lang === 'bn'
                        ? `ডেলিভারি ফি অনলাইনে যুক্ত করলে রাইডারকে কোনো নগদ (৳০) দিতে হবে না — একসাথে ${formatBdt(order.totalAmount, lang)} অনলাইনে পে করুন।`
                        : `Merge delivery fee into your online total (${formatBdt(order.totalAmount, lang)}) so ৳0 cash is due to the rider.`
                      : lang === 'bn'
                      ? `এখনই অনলাইনে পেমেন্ট করলে রাইডারকে ডেলিভারির সময় কোনো নগদ (৳০) দিতে হবে না।`
                      : `Settle delivery fee online now so the rider collects ৳0 cash at your door.`}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#E21B70] tabular-nums">
                  {formatBdt(deliveryConversion.chargeAmount, lang)}
                </span>
              </div>

              {deliveryPayError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {deliveryPayError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select online gateway for delivery fee">
                  {onlineGateways.map((gw) => {
                    const active = selectedDeliveryGateway === gw.code;
                    return (
                      <button
                        key={gw.code}
                        type="button"
                        onClick={() => setSelectedDeliveryGateway(gw.code)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                        }`}
                      >
                        {lang === 'bn' ? gw.nameBn || gw.name : gw.name}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="pay-delivery-online-btn"
                  disabled={payingDeliveryOnline}
                  onClick={handlePayDeliveryOnline}
                  className="px-4 py-2 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>
                    {payingDeliveryOnline
                      ? lang === 'bn'
                        ? 'প্রসেস হচ্ছে...'
                        : 'Processing...'
                      : deliveryConversion.conversionKind === 'merge_pending_to_full_online'
                      ? lang === 'bn'
                        ? `ডেলিভারি ফি অনলাইনে যুক্ত করুন (+${formatBdt(deliveryAmount, lang)})`
                        : `Include Delivery Fee Online (+${formatBdt(deliveryAmount, lang)})`
                      : deliveryConversion.conversionKind === 'convert_cod_to_full_online'
                      ? lang === 'bn'
                        ? `সম্পূর্ণ বিল অনলাইনে পে করুন (${formatBdt(deliveryConversion.chargeAmount, lang)})`
                        : `Pay Full Total Online (${formatBdt(deliveryConversion.chargeAmount, lang)})`
                      : lang === 'bn'
                      ? `ডেলিভারি ফি অনলাইনে পে করুন (${formatBdt(deliveryConversion.chargeAmount, lang)})`
                      : `Pay Delivery Fee Online (${formatBdt(deliveryConversion.chargeAmount, lang)})`}
                  </span>
                </button>
              </div>
            </div>
          );
        })()}

        {!publicRedacted &&
          order.paymentSplitMode === 'pay_after_delivery_bkash' &&
          order.paymentStatus !== 'paid' &&
          !isCancelled && (
            <div
              data-testid="post-delivery-bkash-card"
              className={`mt-4 p-4 rounded-xl border space-y-3 ${
                order.status === 'delivered'
                  ? 'bg-[#FFF0F6] border-[#E21B70]/40'
                  : 'bg-neutral-50 border-neutral-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#2E3138]">
                    {order.status === 'delivered'
                      ? lang === 'bn'
                        ? `ডেলিভারি সম্পন্ন! এখনই বিকাশে ${formatBdt(order.totalAmount, lang)} পেমেন্ট করুন`
                        : `Order Delivered! Complete bKash Payment (${formatBdt(order.totalAmount, lang)})`
                      : lang === 'bn'
                      ? 'ডেলিভারি সম্পন্ন হলে বিকাশে পেমেন্ট করবেন'
                      : 'Pay via bKash After Restaurant Delivery'}
                  </p>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    {order.status === 'delivered'
                      ? lang === 'bn'
                        ? 'রেস্টুরেন্টের রাইডার খাবার পৌঁছে দিয়েছে। নিচের বাটনে ক্লিক করে আমাদের সাইট থেকে বিকাশ পেমেন্ট সম্পন্ন করুন।'
                        : `${order.restaurantName} completed self-delivery. Click below to finish your bKash payment on our site.`
                      : lang === 'bn'
                      ? `${order.restaurantName} নিজস্ব রাইডারে খাবার পৌঁছে দেবে। ডেলিভারি হাতে পাওয়ার পর এখানে বিকাশ পেমেন্ট বাটন চালু হবে।`
                      : `${order.restaurantName} will deliver with their own rider. bKash payment unlocks here as soon as delivery completes.`}
                  </p>
                </div>
                <span className="text-base font-bold text-[#E21B70] tabular-nums">
                  {formatBdt(order.totalAmount, lang)}
                </span>
              </div>

              {postDeliveryBkashError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {postDeliveryBkashError}
                </div>
              )}

              {order.status === 'delivered' && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={postDeliveryBkashTxId}
                    onChange={(e) => setPostDeliveryBkashTxId(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'bKash TrxID (ঐচ্ছিক — খালি রাখলে অটো যাচাই হবে)'
                        : 'bKash TrxID (optional in test mode)'
                    }
                    className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg"
                  />
                  <button
                    type="button"
                    data-testid="pay-post-delivery-bkash-btn"
                    disabled={payingPostDeliveryBkash}
                    onClick={async () => {
                      setPostDeliveryBkashError(null);
                      setPayingPostDeliveryBkash(true);
                      try {
                        const payload: Record<string, string> = {};
                        if (postDeliveryBkashTxId.trim()) {
                          payload.transactionId = postDeliveryBkashTxId.trim();
                        }
                        if (initialToken || order.trackingToken) {
                          payload.trackingToken = String(initialToken || order.trackingToken);
                        }
                        const res = await apiFetch<{ order: OrderRecord; message?: string }>(
                          `/api/orders/${order.id}/complete-bkash-delivery-payment`,
                          {
                            method: 'POST',
                            body: JSON.stringify(payload),
                          }
                        );
                        setOrder(res.order);
                        setDeliveryPayNotice(
                          res.message ||
                            (lang === 'bn'
                              ? 'বিকাশ পেমেন্ট সফলভাবে সম্পন্ন হয়েছে!'
                              : 'Post-delivery bKash payment completed!')
                        );
                        await loadOrder();
                      } catch (err: unknown) {
                        setPostDeliveryBkashError(
                          err instanceof Error ? err.message : 'bKash payment failed'
                        );
                      } finally {
                        setPayingPostDeliveryBkash(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {payingPostDeliveryBkash
                        ? lang === 'bn'
                          ? 'প্রসেস হচ্ছে...'
                          : 'Processing bKash...'
                        : lang === 'bn'
                        ? `এখনই বিকাশে ${formatBdt(order.totalAmount, lang)} পে করুন`
                        : `Pay ${formatBdt(order.totalAmount, lang)} via bKash Now`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

        {!publicRedacted &&
          order.paymentMethod !== 'cod' &&
          order.paymentSplitMode !== 'pay_after_delivery_bkash' &&
          order.paymentStatus === 'pending' &&
          !isCancelled && (
          <div className="mt-4 p-4 rounded-xl bg-[#FFF0F6] border border-[#E21B70]/20 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-[#2E3138]">
              <CreditCard className="w-4 h-4 text-[#E21B70]" />
              <span>
                {order.paymentSplitMode === 'full_online'
                  ? lang === 'bn'
                    ? `${order.paymentMethod.toUpperCase()} সম্পূর্ণ অনলাইন পেমেন্ট (${formatBdt(order.onlineFoodPaidAmount ?? order.totalAmount, lang)}) সম্পন্ন ও যাচাই করুন (${order.paymentTxId})`
                    : `Verify ${order.paymentMethod.toUpperCase()} Total Online Payment (${formatBdt(order.onlineFoodPaidAmount ?? order.totalAmount, lang)}) · ${order.paymentTxId}`
                  : lang === 'bn'
                  ? `${order.paymentMethod.toUpperCase()} অনলাইন ফুড পেমেন্ট (${formatBdt(order.onlineFoodPaidAmount ?? Math.max(0, order.totalAmount - order.deliveryFee), lang)}, ডেলিভারি চার্জ ছাড়া) সম্পন্ন ও যাচাই করুন (${order.paymentTxId})`
                  : `Verify ${order.paymentMethod.toUpperCase()} Online Food Payment (${formatBdt(order.onlineFoodPaidAmount ?? Math.max(0, order.totalAmount - order.deliveryFee), lang)}, excl. delivery charge) · ${order.paymentTxId}`}
              </span>
            </div>
            <button
              type="button"
              disabled={verifying}
              onClick={handleVerifyPayment}
              className="px-4 py-2 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {verifying
                  ? lang === 'bn'
                    ? 'যাচাই হচ্ছে...'
                    : 'Verifying...'
                  : order.paymentSplitMode === 'full_online'
                  ? lang === 'bn'
                    ? 'সম্পূর্ণ অনলাইন পেমেন্ট যাচাই করুন'
                    : 'Complete & Verify Full Payment'
                  : lang === 'bn'
                  ? 'অনলাইন ফুড পেমেন্ট যাচাই করুন'
                  : 'Complete & Verify Payment'}
              </span>
            </button>
          </div>
        )}

        {/* Always-Visible Live Rider Location & Estimated Delivery Time Banner */}
        {!isCancelled && (
          <div
            data-testid="live-eta-banner"
            className={`mt-5 p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
              order.status === 'delivered'
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-gradient-to-r from-[#FFF0F6] via-white to-emerald-50/70 border-[#E21B70]/25'
            }`}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs ${
                  order.status === 'delivered'
                    ? 'bg-emerald-600'
                    : riderLocation
                    ? 'bg-emerald-600'
                    : 'bg-[#E21B70]'
                }`}
              >
                <Bike className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#E21B70]">
                    {order.status === 'delivered'
                      ? lang === 'bn'
                        ? 'ডেলিভারি সম্পন্ন হয়েছে'
                        : 'Order Delivered'
                      : riderLocation
                      ? lang === 'bn'
                        ? 'লাইভ রাইডার লোকেশন'
                        : 'Live Rider Location'
                      : nearestRider
                      ? lang === 'bn'
                        ? 'রাইডার অ্যাসাইনমেন্ট প্রস্তুত'
                        : 'Rider Standby Near Kitchen'
                      : lang === 'bn'
                      ? 'ডেলিভারি রুট ও সময়'
                      : 'Delivery Dispatch & ETA'}
                  </p>
                  {riderLocation && order.status !== 'delivered' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                      LIVE GPS
                    </span>
                  )}
                </div>

                <p className="text-sm font-bold text-[#2E3138]">
                  {order.status === 'delivered'
                    ? lang === 'bn'
                      ? `${order.deliveryArea}-এ আপনার খাবার পৌঁছে দেওয়া হয়েছে`
                      : `Delivered safely to ${order.deliveryArea}`
                    : riderLocation
                    ? lang === 'bn'
                      ? `${riderLocation.fullName} (${riderLocation.zone}) · আপনার অবস্থান থেকে ${unifiedDistanceKm.toFixed(1)} কিমি দূরে`
                      : `${riderLocation.fullName} (${riderLocation.vehicleType}) is in ${riderLocation.zone} · ${unifiedDistanceKm.toFixed(1)} km away`
                    : nearestRider
                    ? lang === 'bn'
                      ? `নিকটতম রাইডার (${nearestRider.zone}) কিচেন থেকে ${typeof nearestRider.distanceToRestaurantKm === 'number' ? nearestRider.distanceToRestaurantKm.toFixed(1) : '1.0'} কিমি দূরে প্রস্তুত`
                      : `Nearest Foodron rider (${nearestRider.fullName}) is ${typeof nearestRider.distanceToRestaurantKm === 'number' ? nearestRider.distanceToRestaurantKm.toFixed(1) : '1.0'} km from kitchen in ${nearestRider.zone}`
                    : lang === 'bn'
                    ? `${order.restaurantName} (${restaurant?.area || order.deliveryArea}) থেকে ডেলিভারি প্রস্তুত হচ্ছে`
                    : `Preparing at ${order.restaurantName} (${restaurant?.area || order.deliveryArea}) · ${order.deliveryProvider}`}
                </p>

                <p className="text-[11px] text-neutral-500 font-mono-nums">
                  {riderLocation
                    ? `${lang === 'bn' ? 'রাইডার GPS:' : 'Rider GPS:'} ${riderLocation.lat.toFixed(4)}, ${riderLocation.lng.toFixed(4)} · ${lang === 'bn' ? 'মোট দূরত্ব' : 'Route'}: ${unifiedDistanceKm.toFixed(1)} km`
                    : nearestRider
                    ? `${lang === 'bn' ? 'স্ট্যান্ডবাই GPS:' : 'Standby Rider GPS:'} ${nearestRider.lat.toFixed(4)}, ${nearestRider.lng.toFixed(4)} · ${lang === 'bn' ? 'ডেলিভারি দূরত্ব' : 'Total route'}: ${unifiedDistanceKm.toFixed(1)} km`
                    : `${lang === 'bn' ? 'রুট দূরত্ব:' : 'Route distance:'} ${unifiedDistanceKm.toFixed(1)} km`}
                </p>
              </div>
            </div>

            {order.status !== 'delivered' && (
              <div
                data-testid="live-eta-minutes"
                className="px-4 py-2.5 rounded-xl bg-white border border-neutral-200 shadow-xs text-right shrink-0 tabular-nums"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  {lang === 'bn' ? 'পৌঁছাতে সময় লাগবে' : 'Estimated Arrival'}
                </p>
                <p className="text-xl font-extrabold text-[#E21B70]">
                  ~{formatDurationEstimate(unifiedEtaMinutes, lang)}
                  {lang === 'bn' ? ' বাকি' : ' left'}
                </p>
                {etaBreakdown.includesPrep && (
                  <p
                    data-testid="live-eta-breakdown"
                    className="text-[11px] font-semibold text-emerald-700 mt-0.5"
                  >
                    {lang === 'bn'
                      ? `~${formatDurationEstimate(etaBreakdown.prepMinutes, 'bn')} রান্না + ~${formatDurationEstimate(etaBreakdown.deliveryMinutes, 'bn')} ডেলিভারি`
                      : `~${formatDurationEstimate(etaBreakdown.prepMinutes, 'en', 'compact')} prep + ~${formatDurationEstimate(etaBreakdown.deliveryMinutes, 'en', 'compact')} ride`}
                  </p>
                )}
                <p className="text-[10px] font-semibold text-neutral-500">
                  {lang === 'bn' ? activeVehicleMeta.labelBn : activeVehicleMeta.labelEn}
                  {liveRouteSummary
                    ? ` · ${
                        lang === 'bn'
                          ? liveRouteSummary.trafficLabelBn
                          : liveRouteSummary.trafficLabelEn
                      }`
                    : ''}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Status Timeline */}
        {isRejected ? (
          <div
            data-testid="tracking-order-rejected-banner"
            className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium"
          >
            {lang === 'bn'
              ? 'রেস্টুরেন্ট অর্ডারটি প্রত্যাখ্যান করেছে:'
              : 'Order Rejected by Restaurant:'}{' '}
            {order.cancelReason || (lang === 'bn' ? 'আইটেম অনুপলব্ধ' : 'Items currently unavailable')}
          </div>
        ) : isCancelled ? (
          <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
            {lang === 'bn' ? 'অর্ডার বাতিল করা হয়েছে:' : 'Order Cancelled:'} {order.cancelReason}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {STEPS.map((st, idx) => {
              const reached = idx <= currentIdx;
              return (
                <div
                  key={st.key}
                  className={`p-3 rounded-xl border text-xs ${
                    reached
                      ? 'border-[#E21B70] bg-[#FFF0F6] text-[#2E3138]'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    {reached ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="font-semibold">0{idx + 1}</span>
                  </div>
                  <p className="font-medium leading-tight">{lang === 'bn' ? st.labelBn : st.labelEn}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Map + Receipt + Email Tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
              <span>
                {lang === 'bn'
                  ? 'লাইভ ডেলিভারি রুট ও রাইডার ট্র্যাকিং'
                  : 'Live Delivery Route & Rider GPS'}
              </span>
              {riderLocation && !isTerminal && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  LIVE GPS
                </span>
              )}
            </h2>
            {!isCancelled && (
              <span
                data-testid="tracking-map-distance-eta"
                className="text-xs font-semibold text-[#E21B70] tabular-nums"
              >
                {unifiedDistanceKm.toFixed(1)}{' '}
                {lang === 'bn' ? 'কিমি' : 'km'}
                {etaBreakdown.includesPrep
                  ? lang === 'bn'
                    ? ` (~${formatDurationEstimate(etaBreakdown.deliveryMinutes, 'bn')} রাইড) · মোট ~${formatDurationEstimate(unifiedEtaMinutes, 'bn')}`
                    : ` (~${formatDurationEstimate(etaBreakdown.deliveryMinutes, 'en', 'compact')} ride) · ~${formatDurationEstimate(unifiedEtaMinutes, 'en')} total`
                  : order.status === 'delivered'
                  ? ` · ${lang === 'bn' ? 'ডেলিভারি সম্পন্ন' : 'Delivered'}`
                  : lang === 'bn'
                  ? ` · ~${formatDurationEstimate(unifiedEtaMinutes, 'bn')} লাগবে`
                  : ` · ~${formatDurationEstimate(unifiedEtaMinutes, 'en')} away`}
              </span>
            )}
          </div>

          {/* Customer Permission-Based Live Location Sharing */}
          {!isTerminal && !publicRedacted && (() => {
            const dropoffPreview = resolveCustomerDropoffTarget(order, customerLiveLocation, nowMs);
            const activeRiderAnchor = riderLocation || nearestRider;
            const travelSummary = computeCustomerTravelSummary(customerTravelTrail, {
              riderCoords: activeRiderAnchor
                ? { lat: activeRiderAnchor.lat, lng: activeRiderAnchor.lng }
                : null,
              riderSpeedKmh: vehicleMotionInfo?.speedKmh ?? null,
              nowMs,
            });
            const compass = getCompassLabel(travelSummary.headingDeg, lang);
            const showTravelPanel =
              sharingLiveLocation || dropoffPreview.isLive || customerTravelTrail.length > 0;
            return (
              <div className="space-y-2">
                <div
                  data-testid="customer-live-location-card"
                  className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                    dropoffPreview.isLive || sharingLiveLocation
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-neutral-200 bg-neutral-50/80'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#2E3138]">
                      <LocateFixed
                        className={`w-3.5 h-3.5 shrink-0 ${
                          dropoffPreview.isLive || sharingLiveLocation
                            ? 'text-emerald-600'
                            : 'text-[#E21B70]'
                        }`}
                      />
                      <span>
                        {lang === 'bn'
                          ? 'আমার লাইভ লোকেশন শেয়ার করুন'
                          : 'Share My Live Location'}
                      </span>
                      {dropoffPreview.isLive && (
                        <span
                          data-testid="customer-live-location-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {lang === 'bn' ? 'লাইভ GPS চালু' : 'LIVE GPS ON'}
                          {typeof dropoffPreview.accuracyMeters === 'number'
                            ? ` · ±${dropoffPreview.accuracyMeters}m`
                            : ''}
                        </span>
                      )}
                    </div>
                    <p
                      data-testid="customer-live-location-status"
                      className={`text-[11px] leading-snug ${
                        liveShareError ? 'text-rose-700 font-medium' : 'text-neutral-600'
                      }`}
                    >
                      {liveShareError
                        ? liveShareError
                        : liveShareNote
                        ? liveShareNote
                        : lang === 'bn'
                        ? 'ব্রাউজারের পারমিশন দিয়ে রাইডারকে আপনার বর্তমান অবস্থান ও লাইভ চলাচলের পথ দেখান।'
                        : 'Grant browser GPS permission to share your live pin and real-time travel trail with your rider.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid="customer-live-location-toggle"
                    onClick={() => {
                      if (sharingLiveLocation) {
                        void stopCustomerLiveSharing(true);
                      } else {
                        startCustomerLiveSharing();
                      }
                    }}
                    aria-pressed={sharingLiveLocation}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      sharingLiveLocation
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-[#E21B70] hover:bg-[#C4135E] text-white'
                    }`}
                  >
                    <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {sharingLiveLocation
                        ? lang === 'bn'
                          ? 'শেয়ার বন্ধ করুন'
                          : 'Stop Sharing'
                        : lang === 'bn'
                        ? 'লাইভ শেয়ার চালু'
                        : 'Share Live GPS'}
                    </span>
                  </button>
                </div>

                {showTravelPanel && (
                  <div
                    data-testid="customer-live-travel-panel"
                    className="rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-teal-900">
                        <Route className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? 'কাস্টমার রিয়েল-টাইম ট্রাভেল'
                            : 'Live Customer Travel'}
                        </span>
                        <span
                          data-testid="customer-travel-state-badge"
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            travelSummary.isMeetingNearby
                              ? 'bg-emerald-600 text-white'
                              : travelSummary.movementState === 'moving'
                              ? 'bg-teal-600 text-white'
                              : 'bg-teal-100 text-teal-800'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              travelSummary.isMeetingNearby || travelSummary.movementState === 'moving'
                                ? 'bg-white animate-pulse'
                                : 'bg-teal-600'
                            }`}
                          />
                          {travelSummary.isMeetingNearby
                            ? lang === 'bn'
                              ? 'রাইডারের কাছাকাছি!'
                              : 'Meeting Rider Nearby!'
                            : travelSummary.movementState === 'moving'
                            ? lang === 'bn'
                              ? 'চলমান'
                              : 'Moving'
                            : travelSummary.movementState === 'waiting'
                            ? lang === 'bn'
                              ? 'চলাচলের অপেক্ষায়...'
                              : 'Waiting for movement'
                            : lang === 'bn'
                            ? 'স্থির আছেন'
                            : 'Stationary'}
                        </span>
                      </div>

                      {customerTravelTrail.length > 0 && (
                        <button
                          type="button"
                          data-testid="customer-travel-reset-btn"
                          onClick={resetCustomerTravelTrail}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-teal-300 bg-white hover:bg-teal-100/70 text-teal-800 text-[10px] font-bold transition-colors cursor-pointer"
                          title={lang === 'bn' ? 'ট্রাভেল ট্রেইল রিসেট করুন' : 'Reset travel trail'}
                        >
                          <RotateCcw className="w-3 h-3 shrink-0" />
                          <span>{lang === 'bn' ? 'রিসেট' : 'Reset Trail'}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div className="rounded-lg bg-white/90 border border-teal-100 px-2.5 py-1.5">
                        <p className="text-[10px] font-semibold text-neutral-500 flex items-center gap-1">
                          <Gauge className="w-3 h-3 text-teal-600 shrink-0" />
                          <span>{lang === 'bn' ? 'গতি' : 'Speed'}</span>
                        </p>
                        <p
                          data-testid="customer-travel-speed"
                          className="font-bold text-[#2E3138] tabular-nums"
                        >
                          {formatTravelSpeed(travelSummary.currentSpeedKmh, lang)}
                        </p>
                      </div>

                      <div className="rounded-lg bg-white/90 border border-teal-100 px-2.5 py-1.5">
                        <p className="text-[10px] font-semibold text-neutral-500 flex items-center gap-1">
                          <Route className="w-3 h-3 text-teal-600 shrink-0" />
                          <span>{lang === 'bn' ? 'অতিক্রান্ত' : 'Traveled'}</span>
                        </p>
                        <p
                          data-testid="customer-travel-distance"
                          className="font-bold text-[#2E3138] tabular-nums"
                        >
                          {formatTravelDistance(travelSummary.totalDistanceMeters, lang)}
                        </p>
                      </div>

                      <div className="rounded-lg bg-white/90 border border-teal-100 px-2.5 py-1.5">
                        <p className="text-[10px] font-semibold text-neutral-500 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-teal-600 shrink-0" />
                          <span>{lang === 'bn' ? 'সময়' : 'Duration'}</span>
                        </p>
                        <p
                          data-testid="customer-travel-duration"
                          className="font-bold text-[#2E3138] tabular-nums"
                        >
                          {formatTravelDuration(travelSummary.elapsedSeconds, lang)}
                        </p>
                      </div>

                      <div className="rounded-lg bg-white/90 border border-teal-100 px-2.5 py-1.5">
                        <p className="text-[10px] font-semibold text-neutral-500 flex items-center gap-1">
                          <Navigation className="w-3 h-3 text-teal-600 shrink-0" />
                          <span>{lang === 'bn' ? 'দিক' : 'Heading'}</span>
                        </p>
                        <p
                          data-testid="customer-travel-heading"
                          className="font-bold text-[#2E3138] tabular-nums"
                        >
                          {compass.arrow} {compass.short}
                        </p>
                      </div>
                    </div>

                    {travelSummary.distanceToRiderMeters !== null && (
                      <div
                        data-testid="customer-travel-rider-gap"
                        className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-teal-900 pt-0.5"
                      >
                        <span className="font-medium">
                          {lang === 'bn'
                            ? `রাইডার থেকে দূরত্ব: ${formatTravelDistance(travelSummary.distanceToRiderMeters, 'bn')}`
                            : `Distance to rider: ${formatTravelDistance(travelSummary.distanceToRiderMeters, 'en')}`}
                        </span>
                        {travelSummary.etaToRiderMinutes !== null && (
                          <span className="font-bold text-teal-800 tabular-nums">
                            {lang === 'bn'
                              ? `দেখা হওয়ার ETA: ~${formatDurationEstimate(travelSummary.etaToRiderMinutes, 'bn')}`
                              : `Meet ETA: ~${formatDurationEstimate(travelSummary.etaToRiderMinutes, 'en')}`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {(() => {
            const effectiveDropoff = resolveCustomerDropoffTarget(order, customerLiveLocation, nowMs);
            const activeRiderAnchor = riderLocation || nearestRider;
            const mapTravelSummary = computeCustomerTravelSummary(customerTravelTrail, {
              riderCoords: activeRiderAnchor
                ? { lat: activeRiderAnchor.lat, lng: activeRiderAnchor.lng }
                : null,
              riderSpeedKmh: vehicleMotionInfo?.speedKmh ?? null,
              nowMs,
            });
            return (
              <DhakaMapPicker
                mapsApiKey={mapsApiKey}
                lang={lang}
                center={{ lat: effectiveDropoff.lat, lng: effectiveDropoff.lng }}
                markerLabel={
                  effectiveDropoff.isLive
                    ? `${order.customerName || 'Customer'} (${lang === 'bn' ? 'লাইভ GPS' : 'Live GPS'})`
                    : order.customerName
                    ? `${order.customerName} (${order.deliveryArea})`
                    : order.deliveryArea
                }
                pinType="user"
                userName={order.customerName}
                secondaryPoint={
                  restaurant
                    ? { lat: restaurant.lat, lng: restaurant.lng, label: restaurant.name }
                    : undefined
                }
                riderPoint={
                  riderLocation
                    ? {
                        lat: riderLocation.lat,
                        lng: riderLocation.lng,
                        label: `${riderLocation.fullName.replace(/\s+\d{7,}$/, '')} (Live)`,
                      }
                    : nearestRider
                    ? {
                        lat: nearestRider.lat,
                        lng: nearestRider.lng,
                        label: `${nearestRider.fullName.replace(/\s+\d{7,}$/, '')} (${lang === 'bn' ? 'স্ট্যান্ডবাই' : 'Standby'})`,
                      }
                    : undefined
                }
                riderTarget={
                  order.status === 'rider_assigned' && restaurant
                    ? { lat: restaurant.lat, lng: restaurant.lng }
                    : { lat: effectiveDropoff.lat, lng: effectiveDropoff.lng }
                }
                riderVehicleType={activeRiderVehicleType}
                animateRiderVehicle={!isCancelled}
                cruiseRiderAlongRoute={!isTerminal && shouldCruiseRiderAlongRoute(order.status)}
                onVehicleProgressChange={setVehicleMotionInfo}
                liveDistanceKm={unifiedDistanceKm}
                liveEtaMinutes={unifiedEtaMinutes}
                trackingStatus={order.status}
                customerTrail={mapTravelSummary.trail}
                customerHeadingDeg={mapTravelSummary.headingDeg}
                showTraffic
                showDirectionsSummary
                onRouteSummary={setLiveRouteSummary}
                heightClass="h-[310px]"
              />
            );
          })()}

          {/* Live Vehicle Progress Track */}
          {!isCancelled && (riderLocation || nearestRider) && (() => {
            const rawProgress =
              order.status === 'delivered'
                ? 1
                : vehicleMotionInfo
                ? vehicleMotionInfo.progress01
                : order.status === 'on_the_way' || order.status === 'picked_up'
                ? 0.45
                : order.status === 'rider_assigned'
                ? 0.15
                : 0.06;
            const pct = Math.max(4, Math.min(100, Math.round(rawProgress * 100)));
            const isMovingNow =
              order.status !== 'delivered' &&
              (vehicleMotionInfo?.isMoving ?? shouldCruiseRiderAlongRoute(order.status));
            const speedKmh = Math.max(
              0,
              Math.round(vehicleMotionInfo?.speedKmh ?? (isMovingNow ? 22 : 0))
            );
            const goingToKitchen = order.status === 'rider_assigned';
            const anchorOrigin = riderLocation || nearestRider;
            const anchorTarget =
              goingToKitchen && restaurant
                ? { lat: restaurant.lat, lng: restaurant.lng }
                : { lat: order.deliveryLat, lng: order.deliveryLng };
            const fallbackBearing = anchorOrigin
              ? computeBearingDegrees(
                  { lat: anchorOrigin.lat, lng: anchorOrigin.lng },
                  anchorTarget
                )
              : 90;
            const bearingDeg = vehicleMotionInfo?.bearingDeg ?? fallbackBearing;
            const dirMeta = getCompassDirectionMeta(bearingDeg);

            return (
              <div
                data-testid="live-vehicle-progress-bar"
                className="rounded-xl border border-neutral-200 bg-neutral-50/80 px-3.5 py-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-[#2E3138]">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-white ${
                        order.status === 'delivered'
                          ? 'bg-emerald-600'
                          : isMovingNow
                          ? 'bg-[#E21B70]'
                          : 'bg-neutral-700'
                      }`}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="w-3.5 h-3.5 transition-transform duration-200"
                        style={{ transform: `rotate(${dirMeta.bearingDeg}deg)` }}
                        aria-hidden="true"
                      >
                        <path
                          d="M8 1.5L13.5 13.5L8 10.6L2.5 13.5Z"
                          fill="currentColor"
                        />
                      </svg>
                    </span>
                    <span>
                      {order.status === 'delivered'
                        ? lang === 'bn'
                          ? 'ডেলিভারি আপনার দরজায় পৌঁছেছে'
                          : 'Vehicle arrived at your door'
                        : goingToKitchen
                        ? lang === 'bn'
                          ? 'রাইডার রেস্টুরেন্টের দিকে যাচ্ছেন'
                          : 'Rider heading to restaurant for pickup'
                        : isMovingNow
                        ? lang === 'bn'
                          ? 'ডেলিভারি গাড়ি রুট ধরে এগোচ্ছে'
                          : 'Delivery vehicle moving along route'
                        : lang === 'bn'
                        ? 'নিকটতম রাইডার স্ট্যান্ডবাই অবস্থায় আছেন'
                        : 'Rider on standby near kitchen'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tabular-nums">
                    {order.status !== 'delivered' && (
                      <span
                        data-testid="live-vehicle-direction-badge"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/25 font-bold"
                      >
                        <span aria-hidden="true">{dirMeta.arrow}</span>
                        <span>
                          {lang === 'bn'
                            ? dirMeta.labelBn
                            : `Heading ${dirMeta.labelEn}`}
                        </span>
                      </span>
                    )}
                    {isMovingNow && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                        {lang === 'bn' ? `চলছে · ~${speedKmh} কিমি/ঘণ্টা` : `Moving · ~${speedKmh} km/h`}
                      </span>
                    )}
                    <span className="text-[#E21B70] font-bold">{pct}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-neutral-600 shrink-0 max-w-[110px] truncate">
                    <Store className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                    <span className="truncate">
                      {lang === 'bn' ? 'কিচেন' : restaurant?.area || 'Kitchen'}
                    </span>
                  </div>

                  <div className="relative flex-1 mx-1.5 h-3 rounded-full bg-neutral-200 overflow-visible">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E21B70] to-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border-2 border-[#E21B70] shadow-sm flex items-center justify-center transition-all duration-300"
                      style={{ left: `${pct}%` }}
                      title={lang === 'bn' ? activeVehicleMeta.labelBn : activeVehicleMeta.labelEn}
                    >
                      <Bike className="w-3.5 h-3.5 text-[#E21B70]" />
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[11px] font-semibold text-neutral-700 shrink-0 max-w-[110px] truncate">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">
                      {lang === 'bn' ? 'আপনার ঠিকানা' : order.deliveryArea || 'Your Door'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Live Rider Telemetry Card */}
          {riderLocation ? (
            (() => {
              const goingToRestaurant = order.status === 'rider_assigned' && Boolean(restaurant);
              const targetLat =
                goingToRestaurant && restaurant ? restaurant.lat : order.deliveryLat;
              const targetLng =
                goingToRestaurant && restaurant ? restaurant.lng : order.deliveryLng;
              const liveEta = calculateLiveRiderEta(
                riderLocation.lat,
                riderLocation.lng,
                targetLat,
                targetLng,
                order.status
              );
              return (
                <div
                  data-testid="live-rider-card"
                  className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Bike className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-sm text-[#2E3138]">{riderLocation.fullName}</p>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800">
                          {riderLocation.vehicleType} · {riderLocation.zone}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 font-mono-nums flex items-center gap-1.5 mt-0.5">
                        <LocateFixed className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          {riderLocation.lat.toFixed(4)}, {riderLocation.lng.toFixed(4)}
                        </span>
                        <span className="text-neutral-400">·</span>
                        <span>
                          {(() => {
                            const updatedMs = new Date(riderLocation.locationUpdatedAt).getTime();
                            const diffSec = Number.isFinite(updatedMs)
                              ? Math.max(0, Math.round((nowMs - updatedMs) / 1000))
                              : 0;
                            if (diffSec < 15) {
                              return lang === 'bn' ? 'এইমাত্র আপডেট' : 'Updated just now';
                            }
                            if (diffSec < 60) {
                              return lang === 'bn' ? `${diffSec} সেকেন্ড আগে` : `Updated ${diffSec}s ago`;
                            }
                            const mins = Math.round(diffSec / 60);
                            return lang === 'bn' ? `${mins} মিনিট আগে` : `Updated ${mins}m ago`;
                          })()}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {!isTerminal && (
                      <div className="text-right tabular-nums">
                        <p className="text-xs font-bold text-emerald-800">
                          {(liveRouteSummary?.distanceKm ?? liveEta.remainingKm).toFixed(1)} km{' '}
                          {goingToRestaurant
                            ? lang === 'bn'
                              ? 'রেস্টুরেন্টের পথে'
                              : 'to pickup'
                            : lang === 'bn'
                            ? 'দূরে'
                            : 'away'}
                        </p>
                        <p className="text-[11px] text-neutral-600">
                          {lang === 'bn'
                            ? `প্রায় ${formatDurationEstimate(unifiedEtaMinutes, 'bn')} বাকি`
                            : `~${formatDurationEstimate(unifiedEtaMinutes, 'en', 'compact')} live ETA`}
                        </p>
                      </div>
                    )}
                    {riderLocation.phone && (
                      <a
                        href={`tel:${riderLocation.phone}`}
                        className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'কল করুন' : 'Call Rider'}</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })()
          ) : order.deliveryMode === 'third_party' ? (
            <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center gap-3 text-xs text-neutral-700">
              <Truck className="w-4 h-4 text-[#E21B70] shrink-0" />
              <span>
                {lang === 'bn'
                  ? `Pathao Courier দ্বারা ডেলিভারি চলছে (${order.consignmentId || order.orderNumber}) · আনুমানিক ${formatDurationEstimate(unifiedEtaMinutes, 'bn')}।`
                  : `Tracked via ${order.deliveryProvider} (${order.consignmentId || order.orderNumber}) · ~${formatDurationEstimate(unifiedEtaMinutes, 'en', 'compact')} ETA.`}
              </span>
            </div>
          ) : nearestRider && !isTerminal ? (
            <div
              data-testid="standby-rider-card"
              className="p-4 rounded-xl border border-[#E21B70]/25 bg-[#FFF0F6]/50 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E21B70] text-white flex items-center justify-center shrink-0">
                  <Bike className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-[#2E3138]">
                    {nearestRider.fullName} ({nearestRider.vehicleType} · {nearestRider.zone})
                  </p>
                  <p className="text-xs text-neutral-600 font-mono-nums">
                    {lang === 'bn'
                      ? `কিচেন থেকে ${typeof nearestRider.distanceToRestaurantKm === 'number' ? nearestRider.distanceToRestaurantKm.toFixed(1) : '1.0'} কিমি দূরে স্ট্যান্ডবাই · GPS ${nearestRider.lat.toFixed(4)}, ${nearestRider.lng.toFixed(4)}`
                      : `Standby ${typeof nearestRider.distanceToRestaurantKm === 'number' ? nearestRider.distanceToRestaurantKm.toFixed(1) : '1.0'} km from restaurant · GPS ${nearestRider.lat.toFixed(4)}, ${nearestRider.lng.toFixed(4)}`}
                  </p>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-xs font-bold text-[#E21B70]">
                  ~{formatDurationEstimate(unifiedEtaMinutes, lang)}{lang === 'bn' ? '' : ' ETA'}
                </p>
                <p className="text-[11px] text-neutral-500">
                  {lang === 'bn' ? 'রাইডার অ্যাসাইনমেন্ট প্রক্রিয়াধীন' : 'Auto-dispatching rider'}
                </p>
              </div>
            </div>
          ) : null}

          <div className="pt-1 space-y-2">
            {history.map((h) => (
              <div key={h.id} className="flex items-start justify-between text-xs text-neutral-600">
                <span>
                  <strong className="text-[#2E3138] uppercase">{h.status.replace('_', ' ')}</strong> —{' '}
                  {h.note}
                </span>
                <span className="font-mono-nums text-neutral-400 shrink-0 ml-2">
                  {new Date(h.createdAt).toLocaleTimeString('en-US', {
                    timeZone: 'Asia/Dhaka',
                    hour: 'numeric',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true,
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#2E3138]">
                  {lang === 'bn' ? 'অর্ডার ইনভয়েস ও রসিদ' : 'Order Invoice & Receipt'}
                </h2>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-[#FFF0F6] text-[#E21B70] hover:bg-[#FFE3EF] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'QR কোড' : 'QR Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBarcodeModalOpen(true)}
                  data-testid="order-barcode-btn"
                  className="px-2.5 py-1 rounded-lg bg-neutral-100 text-[#2E3138] hover:bg-neutral-200 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Barcode className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'বারকোড' : 'Barcode'}</span>
                </button>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/20 text-[11px] font-mono-nums font-bold whitespace-nowrap shrink-0">
                INV-{order.orderNumber}
              </span>
            </div>
            <div className="space-y-2.5 text-sm">
              {order.itemsSnapshotJson.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={
                        item.imageUrl ||
                        '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg'
                      }
                      alt={lang === 'bn' ? item.nameBn : item.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallbackApplied) {
                          img.dataset.fallbackApplied = '1';
                          img.src =
                            '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg';
                        }
                      }}
                      className="w-10 h-10 rounded-lg object-cover border border-neutral-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="block text-neutral-700 truncate">
                        {item.quantity}x {lang === 'bn' ? item.nameBn : item.name}
                        {item.variation ? ` (${item.variation})` : ''}
                        {item.unitPrice > 0 ? (
                          <span className="text-[11px] text-neutral-400 ml-1">
                            @ {formatBdt(item.unitPrice, lang)}
                          </span>
                        ) : null}
                      </span>
                      {item.specialInstructions && (
                        <span
                          data-testid={`tracking-item-note-${idx}`}
                          className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-800 max-w-full"
                        >
                          <span className="font-semibold shrink-0">
                            {lang === 'bn' ? 'নির্দেশনা:' : 'Note:'}
                          </span>
                          <span className="truncate">{item.specialInstructions}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-semibold tabular-nums shrink-0">{formatBdt(item.lineTotal, lang)}</span>
                </div>
              ))}
              <div className="pt-3 border-t border-neutral-100 space-y-1 text-xs text-neutral-600 tabular-nums">
                <div className="flex justify-between">
                  <span>{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
                  <span>{formatBdt(order.subtotal, lang)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      {lang === 'bn' ? 'ডিসকাউন্ট' : 'Discount'}
                      {order.couponCode ? ` (${order.couponCode})` : ''}
                    </span>
                    <span>−{formatBdt(order.discountAmount, lang)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{lang === 'bn' ? 'ডেলিভারি ফি' : 'Delivery Fee'}</span>
                  <span>{formatBdt(order.deliveryFee, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{lang === 'bn' ? 'সার্ভিস চার্জ' : 'Service Fee'}</span>
                  <span>{formatBdt(order.serviceFee, lang)}</span>
                </div>
                {order.taxAmount > 0 && (
                  <div className="flex justify-between">
                    <span>{lang === 'bn' ? 'ভ্যাট / ট্যাক্স' : 'VAT / Tax'}</span>
                    <span>{formatBdt(order.taxAmount, lang)}</span>
                  </div>
                )}
                {(order.tipAmount ?? 0) > 0 && (
                  <div data-testid="tracking-tip-row" className="flex justify-between text-emerald-700 font-semibold">
                    <span>{lang === 'bn' ? 'রাইডার টিপ' : 'Rider Tip'}</span>
                    <span>+{formatBdt(order.tipAmount ?? 0, lang)}</span>
                  </div>
                )}
                {order.scheduledFor && (
                  <div data-testid="tracking-scheduled-badge" className="flex justify-between text-[#E21B70] font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 shrink-0" />
                      {lang === 'bn' ? 'নির্ধারিত ডেলিভারি' : 'Scheduled Delivery'}
                    </span>
                    <span className="tabular-nums">{formatScheduledDeliveryLabel(order.scheduledFor, lang)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-[#2E3138] pt-2 border-t border-neutral-100">
                  <span>{lang === 'bn' ? 'সর্বমোট খরচ' : 'Customer Total Cost'}</span>
                  <span className="text-[#E21B70]">{formatBdt(order.totalAmount, lang)}</span>
                </div>
                {order.paymentMethod !== 'cod' && (
                  <div className="pt-2 mt-2 border-t border-dashed border-neutral-200 space-y-1">
                    {order.paymentSplitMode === 'full_online' ? (
                      <>
                        <div className="flex justify-between text-emerald-800 font-semibold">
                          <span>{lang === 'bn' ? 'সম্পূর্ণ অনলাইনে পেমেন্ট' : 'Full Total Online Payment'}</span>
                          <span>{formatBdt(order.onlineFoodPaidAmount ?? order.totalAmount, lang)}</span>
                        </div>
                        <div className="flex justify-between text-neutral-500 font-semibold">
                          <span>{lang === 'bn' ? 'রাইডারকে নগদ (ডেলিভারি)' : 'Cash to Rider'}</span>
                          <span>{formatBdt(0, lang)}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between text-emerald-800 font-semibold">
                          <span>{lang === 'bn' ? 'অনলাইনে খাবার পেমেন্ট' : 'Online Food Payment'}</span>
                          <span>
                            {formatBdt(
                              order.onlineFoodPaidAmount ?? Math.max(0, order.totalAmount - order.deliveryFee),
                              lang
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between text-amber-800 font-semibold">
                          <span>{lang === 'bn' ? 'রাইডারকে নগদ (ডেলিভারি)' : 'Cash to Rider (Delivery)'}</span>
                          <span>{formatBdt(order.cashDueToRider ?? order.deliveryFee, lang)}</span>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3 mt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setBarcodeModalOpen(true)}
                  aria-label={lang === 'bn' ? 'ইনভয়েস বারকোড বড় করে দেখুন' : 'Open invoice barcode label'}
                  className="w-full p-3 rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 hover:border-[#E21B70]/50 hover:bg-white transition-colors flex flex-col items-center"
                >
                  <BarcodeGraphic
                    value={buildInvoiceBarcodeCode(order.orderNumber)}
                    barHeight={42}
                    testId="order-receipt-barcode"
                    className="w-full max-w-[260px]"
                  />
                  <span className="text-[10px] text-neutral-500 mt-1">
                    {lang === 'bn'
                      ? 'প্রিন্ট বা ডাউনলোড করতে বারকোডে ক্লিক করুন'
                      : 'Click barcode to download PNG or print parcel label'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Separate Payment & Delivery Transaction Records */}
          {transactions.length > 0 && (
            <div
              data-testid="order-transactions-card"
              className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-2.5"
            >
              <h2 className="text-sm font-bold text-[#2E3138]">
                {lang === 'bn' ? 'পেমেন্ট ও ডেলিভারি লেনদেন রেকর্ড' : 'Split Transaction Records'}
              </h2>
              <div className="space-y-2">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#2E3138] capitalize">
                        {tx.txKind.replace(/_/g, ' ')}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {tx.paymentMethod.toUpperCase()} · {tx.payerRole} → {tx.recipientRole}
                        {tx.gatewayTxId ? ` · ${tx.gatewayTxId}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-bold text-[#2E3138]">{formatBdt(tx.amount, lang)}</p>
                      <span
                        className={`inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          tx.status === 'succeeded'
                            ? 'bg-emerald-50 text-emerald-700'
                            : tx.status === 'refunded' || tx.status === 'cancelled'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Email Order Tracking & Notification Log Card (hidden on redacted public preview) */}
          {publicRedacted ? (
            <div className="bg-white rounded-2xl border border-neutral-200 p-5 text-xs text-neutral-600 space-y-2">
              <p className="font-bold text-[#2E3138] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>
                  {lang === 'bn'
                    ? 'নিরাপদ পাবলিক লাইভ ট্র্যাকিং প্রিভিউ'
                    : 'Protected Live Delivery Preview'}
                </span>
              </p>
              <p>
                {lang === 'bn'
                  ? 'গ্রাহকের ফোন নম্বর, ঠিকানা ও পেমেন্ট তথ্য নিরাপত্তার জন্য গোপন রাখা হয়েছে। সম্পূর্ণ ইনভয়েস ও পেমেন্ট অপশন দেখতে সাইন-ইন করুন অথবা আপনার ব্যক্তিগত ট্র্যাকিং লিংক ব্যবহার করুন।'
                  : 'Personal phone, exact street address, and payment credentials are protected. Sign in or open your direct order tracking link for invoice & payment actions.'}
              </p>
            </div>
          ) : (
          <div
            data-testid="email-order-tracking-card"
            className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn' ? 'ইমেইলে অর্ডার ট্র্যাকিং' : 'Email Order Tracking'}
                </span>
              </h2>
              {shareUrl && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareUrl).catch(() => {});
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:border-[#E21B70]"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                </button>
              )}
            </div>

            <p className="text-xs text-neutral-500">
              {lang === 'bn'
                ? 'অর্ডারের প্রতিটি আপডেট ও রাইডারের লাইভ ট্র্যাকিং লিংক এই ইমেইলে পাঠানো হচ্ছে।'
                : 'Live order updates and your direct tracking link are sent to this email address.'}
            </p>

            <form onSubmit={handleSendTrackingEmail} className="flex gap-2">
              <input
                type="email"
                required
                value={trackEmailInput}
                onChange={(e) => setTrackEmailInput(e.target.value)}
                placeholder="customer@example.com"
                className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg"
              />
              <button
                type="submit"
                disabled={sendingEmail}
                className="px-3.5 py-2 rounded-lg bg-[#2E3138] hover:bg-black text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingEmail ? 'Sending...' : 'Send Email'}</span>
              </button>
            </form>

            {emailNotice && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {emailNotice}
              </p>
            )}

            {emailLogs.some((l) => l.providerStatus !== 'sent') &&
              !emailLogs.some((l) => l.providerStatus === 'sent') && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                  {lang === 'bn'
                    ? 'ইনভয়েস তৈরি হয়ে ট্র্যাকিং ইনবক্সে সংরক্ষিত হয়েছে। সরাসরি Gmail/Email ইনবক্সে পাঠাতে Admin -> Backend Control থেকে Gmail SMTP বা Resend যুক্ত করুন।'
                    : 'Invoice generated and saved in your Tracking Inbox. To deliver directly to Gmail/Email inboxes, configure Gmail SMTP or Resend in Admin -> Backend Control.'}
                </div>
              )}

            {emailLogs.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-neutral-100">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                  Dispatched Invoice &amp; Email Updates ({emailLogs.length})
                </p>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {emailLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-50 text-xs space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#2E3138] truncate">{log.subject}</p>
                          <p className="text-[11px] text-neutral-500 truncate">
                            To: {log.recipientEmail} ·{' '}
                            {new Date(log.sentAt).toLocaleTimeString('en-US', {
                              timeZone: 'Asia/Dhaka',
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true,
                            })}{' '}
                            ·{' '}
                            <span
                              className={
                                log.providerStatus === 'sent'
                                  ? 'text-emerald-700 font-semibold'
                                  : log.providerStatus.includes('error')
                                  ? 'text-red-600 font-semibold'
                                  : 'text-amber-700 font-medium'
                              }
                            >
                              {log.providerStatus === 'sent'
                                ? `Sent (${log.deliveryProvider.toUpperCase()})`
                                : log.providerStatus === 'not_configured' || log.providerStatus === 'recorded'
                                ? 'Saved in Tracking Inbox (SMTP not configured)'
                                : `Email Failed (${log.providerStatus})`}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewLogId((prev) => (prev === log.id ? null : log.id))
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 bg-white text-[10px] font-semibold text-neutral-700 hover:border-[#E21B70] shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{previewLogId === log.id ? 'Hide' : 'Preview'}</span>
                        </button>
                      </div>
                      {previewLogId === log.id && log.htmlPreview && (
                        <iframe
                          title={`Email preview for ${log.subject || 'order update'}`}
                          sandbox=""
                          srcDoc={log.htmlPreview}
                          className="w-full h-52 rounded-lg bg-white border border-neutral-200"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          )}

          {!publicRedacted && order.status === 'delivered' && !reviewSubmitted && (
            <form
              onSubmit={handleSubmitReview}
              className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
            >
              <h2 className="text-sm font-bold text-[#2E3138]">
                {lang === 'bn' ? 'রেস্টুরেন্টকে রেটিং দিন' : 'Rate Your Experience'}
              </h2>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`Rate ${n} stars`}
                    className="p-1"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        n <= rating ? 'text-amber-500 fill-amber-500' : 'text-neutral-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                required
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={lang === 'bn' ? 'খাবারের মান কেমন ছিল লিখুন...' : 'Share your feedback...'}
                className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#2E3138] text-white text-xs font-semibold hover:bg-black"
              >
                {lang === 'bn' ? 'রিভিউ সাবমিট করুন' : 'Submit Verified Review'}
              </button>
            </form>
          )}

          {reviewSubmitted && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              {lang === 'bn'
                ? 'ধন্যবাদ! আপনার রিভিউ প্রকাশিত হয়েছে।'
                : 'Thank you! Your verified review has been published.'}
            </div>
          )}
        </div>
      </div>

      <QRCodeModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title={lang === 'bn' ? `অর্ডার #${order.orderNumber} QR কোড` : `Order #${order.orderNumber} QR`}
        subtitle={lang === 'bn' ? 'স্ক্যান করে লাইভ ট্র্যাকিং দেখুন' : 'Scan to open live tracking on mobile'}
        value={`${window.location.origin}/?view=tracking&orderId=${order.id}${order.trackingToken ? `&token=${order.trackingToken}` : ''}`}
        lang={lang}
      />

      <BarcodeModal
        open={barcodeModalOpen}
        onClose={() => setBarcodeModalOpen(false)}
        title={lang === 'bn' ? `অর্ডার #${order.orderNumber} বারকোড` : `Order #${order.orderNumber} Barcode`}
        subtitle={lang === 'bn' ? 'পার্সেল, ইনভয়েস ও কুরিয়ার ট্র্যাকিং কোড' : 'Code 128 parcel, invoice & consignment barcodes'}
        codes={buildOrderBarcodeEntries(order).map((entry) => ({
          id: entry.id,
          label: lang === 'bn' ? entry.labelBn : entry.labelEn,
          value: entry.value,
          caption: lang === 'bn' ? entry.captionBn : entry.captionEn,
        }))}
        metaLines={[
          `${order.restaurantName} · ${order.deliveryArea}`,
          `Total: ${formatBdt(order.totalAmount, lang)} (${order.paymentMethod.toUpperCase()})`,
        ]}
        lang={lang}
      />
    </div>
  );
}
