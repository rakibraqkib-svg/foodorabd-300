import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Barcode,
  Bell,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { formatScheduledDeliveryLabel } from '../lib/scheduled-delivery';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch, getAuthToken } from '../lib/api';
import { compressImageFileToDataUrl } from '../lib/image-upload';
import {
  formatOfferRemainingTime,
  fromDateTimeLocalInputValue,
  toDateTimeLocalInputValue,
} from '../lib/offer-countdown';
import { BANGLADESH_AREAS, getBangladeshAreaSelectPresets } from '../lib/i18n';
import {
  emitLocalRealtimeSignal,
  playOrderAlertChime,
  useOrderSoundSetting,
  useRealtimeEvents,
} from '../lib/realtime';
import {
  validateBangladeshNid,
  validateBangladeshPhone,
  validateBangladeshTradeLicense,
  validateRiderNidOrLicense,
} from '../lib/order-security';
import { StepGuideSidebar } from './FieldGuideTooltip';
import { evaluateEmailGuide, type StepGuideItem } from '../lib/field-guide';
import {
  buildDhakaZoneMapOverlays,
  buildMessengerUrl,
  buildRestaurantZoneMapOverlay,
  buildRiderAssignedAreaOverlay,
  buildVendorAnalytics,
  buildWhatsAppSupportUrl,
  CUISINE_PRESET_OPTIONS,
  DEFAULT_DELIVERY_FINANCIAL_CONFIG,
  type DeliveryFinancialConfig,
  DeliveryMode,
  detectOrderBatchChanges,
  FOOD_CATEGORY_PRESET_OPTIONS,
  formatBdt,
  formatResolvedMapAddress,
  getDishStockStatusMeta,
  mergeDeliveryFinancialConfig,
  normalizeAddonsList,
  normalizeVariationsList,
  PRIMARY_SUPER_ADMIN_EMAIL,
  type RestaurantZoneOverride,
  type RiderAssignedAreaOverride,
} from '../lib/marketplace-logic';
import { ProductStockControlBar } from './ProductStockControlBar';
import {
  getProductStockDisplayMeta,
  inferProductPackMeta,
  isProductLowStock,
  PRODUCT_STOCK_UNITS,
  resolveRestockPayloadForUnit,
  sanitizePositiveDecimal,
  type ProductStockUnit,
} from '../lib/product-stock-logic';
import {
  getCompassDirectionMeta,
  resolveVendorLiveMapState,
  shouldCruiseRiderAlongRoute,
} from '../lib/rider-motion';
import { DhakaMapPicker } from './DhakaMapPicker';
import { SelectWithCustom } from './SelectWithCustom';
import { BarcodeModal, type BarcodeCodeOption } from './BarcodeModal';
import { OnboardingGuidePanel } from './OnboardingGuidePanel';
import { PartnerVideoGuideCard } from './PartnerVideoGuideCard';
import { ShopPartnerOverview } from './ShopPartnerOverview';
import { buildOrderBarcodeEntries } from '../lib/barcode';
import {
  getGuideStorageKey,
  shouldAutoShowOnboardingGuide,
  VENDOR_ONBOARDING_GUIDE,
} from '../lib/partner-guides';
import {
  buildShopPartnerDashboardStats,
  normalizeStoreType,
  SHOP_CUISINE_PRESETS,
  SHOP_PRODUCT_CATEGORIES,
  type StoreType,
  validateFullVendorOnboarding,
  validateVendorOnboardingStep,
  type VendorOnboardingDraft,
} from '../lib/foodron-shops-logic';
import type {
  AppUser,
  Coupon,
  FoodItem,
  Lang,
  LedgerEntry,
  OrderRecord,
  PayoutRecord,
  Restaurant,
  RiderJob,
  RiderJobApplication,
  VendorAdminMessage,
} from '../types/marketplace';

interface VendorRiderOption {
  id: number;
  uid: string;
  restaurantId?: number | null;
  addedByUid?: string | null;
  isOwnRider?: boolean;
  assignedArea?: RiderAssignedAreaOverride | null;
  fullName: string;
  phone: string;
  email?: string;
  vehicleType: string;
  zone: string;
  isAvailable: boolean;
  status: string;
  currentLat: number;
  currentLng: number;
  totalDeliveries: number;
  distanceKm: number | null;
}

interface VendorDashboardProps {
  user: AppUser;
  lang: Lang;
  mapsApiKey: string;
  initialOnboarding?: boolean;
  initialStoreType?: StoreType;
  initialRestaurantId?: number | null;
  onRefreshUser: () => Promise<void>;
  onMenuMutated?: () => Promise<void>;
  onTrackOrder?: (orderId: number) => void;
  onBack: () => void;
}

type VendorTab =
  | 'overview'
  | 'orders'
  | 'menu'
  | 'offers'
  | 'riders'
  | 'rider-zones'
  | 'messages'
  | 'analytics'
  | 'earnings'
  | 'settings'
  | 'guide';

export function VendorDashboard({
  user,
  lang,
  mapsApiKey,
  initialOnboarding = false,
  initialStoreType = 'restaurant',
  initialRestaurantId = null,
  onRefreshUser,
  onMenuMutated,
  onTrackOrder,
  onBack,
}: VendorDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [allRestaurants, setAllRestaurants] = useState<Restaurant[]>([]);
  const [ownRestaurantIds, setOwnRestaurantIds] = useState<number[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<number | null>(
    initialRestaurantId
  );
  const [menuItems, setMenuItems] = useState<FoodItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [riderJobs, setRiderJobs] = useState<RiderJob[]>([]);
  const [riderApps, setRiderApps] = useState<RiderJobApplication[]>([]);
  const [availableRiders, setAvailableRiders] = useState<VendorRiderOption[]>([]);
  const [liveRiderCoordsByUid, setLiveRiderCoordsByUid] = useState<
    Record<string, { lat: number; lng: number }>
  >({});
  const [trackedOrderIdForMap, setTrackedOrderIdForMap] = useState<number | null>(null);
  const [ownerMapTelemetry, setOwnerMapTelemetry] = useState<{
    progress01: number;
    isMoving: boolean;
    speedKmh: number;
    bearingDeg: number;
  } | null>(null);
  const [vendorCoupons, setVendorCoupons] = useState<Coupon[]>([]);
  const [messages, setMessages] = useState<VendorAdminMessage[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const [showOnboarding, setShowOnboarding] = useState(initialOnboarding);
  const [tab, setTab] = useState<VendorTab>(() =>
    initialStoreType === 'shop' ? 'overview' : 'orders'
  );
  const userPickedTabRef = useRef(false);
  const selectTab = useCallback((nextTab: VendorTab) => {
    userPickedTabRef.current = true;
    setTab(nextTab);
  }, []);
  const [justRegisteredVendor, setJustRegisteredVendor] = useState(false);
  const [guideBannerDismissed, setGuideBannerDismissed] = useState(false);
  const [trendRange, setTrendRange] = useState<'daily' | 'monthly'>('daily');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [liveNewOrderAlert, setLiveNewOrderAlert] = useState<{
    orderNumber: string;
    customerName: string;
    totalAmount: number;
  } | null>(null);
  const orderSnapshotMapRef = useRef<Map<number, { status: string; paymentStatus?: string }> | null>(
    null
  );

  // Orders & Dispatch filter + inline rider selection state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<
    'all' | 'pending' | 'preparing' | 'ready' | 'dispatched' | 'delivered' | 'cancelled'
  >('all');
  const [riderSelectionByOrder, setRiderSelectionByOrder] = useState<Record<number, string>>({});
  const [dispatchingOrderId, setDispatchingOrderId] = useState<number | null>(null);
  const [busyActions, setBusyActions] = useState<Record<string, boolean>>({});
  const [barcodeTarget, setBarcodeTarget] = useState<{
    title: string;
    subtitle?: string;
    codes: BarcodeCodeOption[];
    metaLines?: string[];
  } | null>(null);

  const withBusy = useCallback(async (key: string, fn: () => Promise<void>) => {
    setBusyActions((prev) => ({ ...prev, [key]: true }));
    try {
      await fn();
    } finally {
      setBusyActions((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }, []);

  // Menu & Stock filter + expandable tools
  const [menuSearch, setMenuSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>(
    'all'
  );
  const [stockUnitFilter, setStockUnitFilter] = useState<'all' | ProductStockUnit>('all');
  const [showAddProductPanel, setShowAddProductPanel] = useState(false);
  const [showPosSyncPanel, setShowPosSyncPanel] = useState(false);
  const [targetStoreId, setTargetStoreId] = useState<number>(0);

  // Direct Delivery Man (Add Rider) form state
  const [dmName, setDmName] = useState('');
  const [dmPhone, setDmPhone] = useState('');
  const [dmEmail, setDmEmail] = useState('');
  const [dmPassword, setDmPassword] = useState('');
  const [dmVehicle, setDmVehicle] = useState('Motorbike');
  const [dmZone, setDmZone] = useState(BANGLADESH_AREAS[0].name);
  const [dmNid, setDmNid] = useState('');
  const [addingDeliveryMan, setAddingDeliveryMan] = useState(false);

  // Per-own-rider map delivery area editor state
  const [editingRiderAreaId, setEditingRiderAreaId] = useState<number | null>(null);
  const [riderAreaDraft, setRiderAreaDraft] = useState<{
    areaName: string;
    areaNameBn: string;
    lat: number;
    lng: number;
    radiusMeters: number;
  }>({
    areaName: BANGLADESH_AREAS[0].name,
    areaNameBn: BANGLADESH_AREAS[0].nameBn,
    lat: BANGLADESH_AREAS[0].lat,
    lng: BANGLADESH_AREAS[0].lng,
    radiusMeters: 2000,
  });
  const [savingRiderArea, setSavingRiderArea] = useState(false);

  // Rider Job form state
  const [jobTitle, setJobTitle] = useState('Delivery Rider (Full-Time)');
  const [jobTitleBn, setJobTitleBn] = useState('ডেলিভারি রাইডার (ফুল-টাইম)');
  const [jobZone, setJobZone] = useState(BANGLADESH_AREAS[0].name);
  const [jobVehicle, setJobVehicle] = useState('Motorbike');
  const [jobSalary, setJobSalary] = useState('৳18,000 - ৳26,000 / month');
  const [jobShift, setJobShift] = useState('10:00 AM - 10:00 PM');
  const [jobVacancies, setJobVacancies] = useState('2');
  const [jobDescription, setJobDescription] = useState('');
  const [postingJob, setPostingJob] = useState(false);

  // Vendor <-> Admin Chat state
  const [msgText, setMsgText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgStoreId, setMsgStoreId] = useState<number>(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Multi-step onboarding state
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [storeType, setStoreType] = useState<StoreType>(initialStoreType);
  const [ownerName, setOwnerName] = useState(user.fullName);
  const [restName, setRestName] = useState('');
  const [restNameBn, setRestNameBn] = useState('');
  const [cuisine, setCuisine] = useState(initialStoreType === 'shop' ? 'Supermarket' : 'Bangladeshi');
  const [area, setArea] = useState(BANGLADESH_AREAS[0].name);
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState({
    lat: BANGLADESH_AREAS[0].lat,
    lng: BANGLADESH_AREAS[0].lng,
  });
  const [phone, setPhone] = useState('+8801712345678');
  const [email, setEmail] = useState(user.email || 'partner@restaurant.bd');
  const [description, setDescription] = useState('');
  const [tradeLicense, setTradeLicense] = useState('TRAD/DSCC/2026-8841');
  const [nidNumber, setNidNumber] = useState('1991269123456');
  const [payoutMethod, setPayoutMethod] = useState<string>('bkash');
  const [payoutAccount, setPayoutAccount] = useState('01712345678');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('platform');
  const [regLogoUrl, setRegLogoUrl] = useState('');
  const [regCoverUrl, setRegCoverUrl] = useState('');
  const [submittingReg, setSubmittingReg] = useState(false);
  const [onboardingStepError, setOnboardingStepError] = useState<string | null>(null);

  // Add Branch modal state (1 restaurant per owner, unlimited branches)
  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [branchNameBn, setBranchNameBn] = useState('');
  const [branchArea, setBranchArea] = useState(BANGLADESH_AREAS[1]?.name || BANGLADESH_AREAS[0].name);
  const [branchAddress, setBranchAddress] = useState('');
  const [branchCoords, setBranchCoords] = useState({
    lat: BANGLADESH_AREAS[1]?.lat || BANGLADESH_AREAS[0].lat,
    lng: BANGLADESH_AREAS[1]?.lng || BANGLADESH_AREAS[0].lng,
  });
  const [branchPhone, setBranchPhone] = useState('+8801712345678');
  const [branchDeliveryFee, setBranchDeliveryFee] = useState('49');
  const [branchMinOrder, setBranchMinOrder] = useState('150');
  const [branchDeliveryMode, setBranchDeliveryMode] = useState<DeliveryMode>('platform');
  const [branchCopyMenu, setBranchCopyMenu] = useState(true);
  const [creatingBranch, setCreatingBranch] = useState(false);

  // Add food item form (with product variants & optional add-ons)
  const [newCategory, setNewCategory] = useState('Main Course');
  const [newName, setNewName] = useState('');
  const [newNameBn, setNewNameBn] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('350');
  const [newDiscountPrice, setNewDiscountPrice] = useState('');
  const [newStockUnit, setNewStockUnit] = useState<ProductStockUnit>(
    initialStoreType === 'shop' ? 'kg' : 'pcs'
  );
  const [newUnitMeasure, setNewUnitMeasure] = useState<string>('1');
  const [newStockQuantity, setNewStockQuantity] = useState<string>('25');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newVariations, setNewVariations] = useState<Array<{ name: string; priceDelta: number }>>([
    { name: 'Regular', priceDelta: 0 },
  ]);
  const [newAddons, setNewAddons] = useState<Array<{ name: string; price: number }>>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [addingItem, setAddingItem] = useState(false);

  // Edit food item modal
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [savingEditItem, setSavingEditItem] = useState(false);

  // TheMealDB culinary inspiration search
  const [mealQuery, setMealQuery] = useState('biryani');
  const [mealResults, setMealResults] = useState<
    Array<{
      id: string;
      name: string;
      category: string;
      cuisine: string;
      instructions: string;
      thumbUrl: string;
    }>
  >([]);
  const [loadingMeals, setLoadingMeals] = useState(false);

  // Store settings edit
  const [editFee, setEditFee] = useState('49');
  const [editMinOrder, setEditMinOrder] = useState('150');
  const [editHours, setEditHours] = useState('10:00 AM - 11:30 PM');
  const [editMode, setEditMode] = useState<DeliveryMode>('platform');
  const [editArea, setEditArea] = useState(BANGLADESH_AREAS[0].name);
  const [editAddress, setEditAddress] = useState('');
  const [editCoords, setEditCoords] = useState({
    lat: BANGLADESH_AREAS[0].lat,
    lng: BANGLADESH_AREAS[0].lng,
  });
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [editDiscountPct, setEditDiscountPct] = useState('0');
  const [editSourceWebsiteUrl, setEditSourceWebsiteUrl] = useState('');
  const [editPricingMode, setEditPricingMode] = useState<'commission_deduct' | 'affiliate_markup'>(
    'commission_deduct'
  );
  const [syncingWebsiteMenu, setSyncingWebsiteMenu] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Store offers & restaurant-scoped promo coupons state
  const [savingOfferPct, setSavingOfferPct] = useState(false);
  const [offerCode, setOfferCode] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerType, setOfferType] = useState<'fixed' | 'percentage' | 'free_delivery'>('fixed');
  const [offerValue, setOfferValue] = useState('100');
  const [offerMinOrder, setOfferMinOrder] = useState('350');
  const [offerMaxDiscount, setOfferMaxDiscount] = useState('250');
  const [offerUsageLimit, setOfferUsageLimit] = useState('500');
  const [offerExpiresAt, setOfferExpiresAt] = useState('');
  const [savingOfferCoupon, setSavingOfferCoupon] = useState(false);
  const [editingOfferCoupon, setEditingOfferCoupon] = useState<Coupon | null>(null);
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<number | null>(null);

  // Own Restaurant Delivery Zone editor state (isolated to active store)
  const [deliveryFinancialConfig, setDeliveryFinancialConfig] = useState<DeliveryFinancialConfig>(
    DEFAULT_DELIVERY_FINANCIAL_CONFIG
  );
  const [zoneDraft, setZoneDraft] = useState<RestaurantZoneOverride>({
    restaurantId: 0,
    zoneName: '',
    zoneNameBn: '',
    lat: BANGLADESH_AREAS[0].lat,
    lng: BANGLADESH_AREAS[0].lng,
    radiusMeters: 2500,
    deliveryFee: 60,
    isEnabled: true,
  });
  const [savingZone, setSavingZone] = useState(false);

  // Payout request
  const [payoutAmt, setPayoutAmt] = useState('500');

  // Partner Product API integration state
  const [apiKeyInfo, setApiKeyInfo] = useState<{
    hasKey: boolean;
    keyPrefix: string | null;
    label: string | null;
    lastUsedAt: string | null;
  } | null>(null);
  const [revealedApiKey, setRevealedApiKey] = useState<string>('');
  const [rotatingKey, setRotatingKey] = useState(false);
  const [copiedApiSnippet, setCopiedApiSnippet] = useState<string | null>(null);
  const [partnerJsonInput, setPartnerJsonInput] = useState(() =>
    JSON.stringify(
      {
        name: 'Special Beef Tehari Platter',
        nameBn: 'স্পেশাল বিফ তেহারি প্ল্যাটার',
        category: 'Biriyani',
        price: 340,
        discountPrice: 299,
        description: 'Authentic Old Dhaka style beef tehari served hot with salad.',
        isPopular: true,
      },
      null,
      2
    )
  );
  const [pushingPartnerApi, setPushingPartnerApi] = useState(false);
  const [partnerApiStatus, setPartnerApiStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [orderSoundEnabled, setOrderSoundEnabled] = useOrderSoundSetting();

  const canAccessVendorApi =
    user.role === 'restaurant_owner' || user.role === 'admin' || user.role === 'super_admin';

  const isAllStoresView = selectedRestaurantId === -1 && allRestaurants.length > 1;
  const activeStoreForActions = useMemo(() => {
    if (!isAllStoresView && restaurant) return restaurant;
    return allRestaurants.find((r) => r.id === targetStoreId) || restaurant;
  }, [isAllStoresView, restaurant, allRestaurants, targetStoreId]);
  const isShopOnboarding = storeType === 'shop';
  const activeStoreType: StoreType = normalizeStoreType(
    activeStoreForActions?.storeType ?? restaurant?.storeType
  );
  const isShopWorkspace = activeStoreType === 'shop';

  useEffect(() => {
    if (isShopWorkspace && newCategory === 'Main Course') {
      setNewCategory('Daily Essentials');
    } else if (!isShopWorkspace && newCategory === 'Daily Essentials') {
      setNewCategory('Main Course');
    }
  }, [isShopWorkspace]);

  const showNotice = useCallback((text: string, ok = true) => {
    setFeedback({ ok, text });
  }, []);

  const loadMessages = useCallback(
    async (storeId?: number) => {
      if (!canAccessVendorApi) return;
      try {
        const q = storeId && storeId > 0 ? `?restaurantId=${storeId}` : '';
        const res = await apiFetch<{
          messages: VendorAdminMessage[];
        }>(`/api/messages/vendor-admin${q}`);
        setMessages(res.messages || []);
      } catch {
        // ignore transient chat fetch error
      }
    },
    [canAccessVendorApi]
  );

  const loadWorkspace = useCallback(
    async (explicitId?: number | null, silent = false) => {
      if (!canAccessVendorApi) {
        setShowOnboarding(true);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      const targetId = explicitId !== undefined ? explicitId : selectedRestaurantId;
      try {
        const query = targetId ? `?restaurantId=${targetId}` : '';
        const res = await apiFetch<{
          restaurant: Restaurant | null;
          restaurants?: Restaurant[];
          ownRestaurantIds?: number[];
          menuItems: FoodItem[];
          orders: OrderRecord[];
          ledger: LedgerEntry[];
          payouts: PayoutRecord[];
          riderJobs?: RiderJob[];
          riderJobApplications?: RiderJobApplication[];
          coupons?: Coupon[];
          unreadMessageCount?: number;
          deliveryFinancialConfig?: DeliveryFinancialConfig;
        }>(`/api/vendor/workspace${query}`);

        const safeMenuItems = Array.isArray(res.menuItems) ? res.menuItems : [];
        const safeOrders = Array.isArray(res.orders) ? res.orders : [];
        const safeLedger = Array.isArray(res.ledger) ? res.ledger : [];
        const safePayouts = Array.isArray(res.payouts) ? res.payouts : [];
        if (silent && !res.restaurant && !Array.isArray(res.orders)) {
          return;
        }

        setRestaurant(res.restaurant ?? null);
        const storeList = Array.isArray(res.restaurants)
          ? res.restaurants
          : res.restaurant
          ? [res.restaurant]
          : [];
        setAllRestaurants(storeList);
        setOwnRestaurantIds(Array.isArray(res.ownRestaurantIds) ? res.ownRestaurantIds : []);
        setMenuItems(safeMenuItems);
        setRiderJobs(Array.isArray(res.riderJobs) ? res.riderJobs : []);
        setRiderApps(Array.isArray(res.riderJobApplications) ? res.riderJobApplications : []);
        setVendorCoupons(Array.isArray(res.coupons) ? res.coupons : []);
        setUnreadMessages(res.unreadMessageCount ?? 0);
        if (res.deliveryFinancialConfig) {
          setDeliveryFinancialConfig(mergeDeliveryFinancialConfig(res.deliveryFinancialConfig));
        }

        const changes = detectOrderBatchChanges(orderSnapshotMapRef.current, safeOrders);
        orderSnapshotMapRef.current = changes.nextMap;
        if (changes.newOrders.length > 0) {
          const freshNew = changes.newOrders[0];
          setLiveNewOrderAlert({
            orderNumber: freshNew.orderNumber,
            customerName: freshNew.customerName,
            totalAmount: freshNew.totalAmount,
          });
          void playOrderAlertChime('new_order', { dedupKey: `order_created_${freshNew.id}` });
        } else if (changes.updatedOrders.length > 0) {
          const changed = changes.updatedOrders[0];
          showNotice(
            lang === 'bn'
              ? `অর্ডার আপডেট হয়েছে: ${changed.orderNumber} (${changed.status.replace(/_/g, ' ')})`
              : `Order updated: ${changed.orderNumber} (${changed.status.replace(/_/g, ' ')})`,
            true
          );
          void playOrderAlertChime('status_update', {
            dedupKey: `order_status_${changed.id}_${changed.status}`,
          });
        }

        setOrders(safeOrders);
        setLedger(safeLedger);
        setPayouts(safePayouts);
        if (!silent) setRevealedApiKey('');

        if (res.restaurant) {
          if (
            !userPickedTabRef.current &&
            normalizeStoreType(res.restaurant.storeType) === 'shop'
          ) {
            setTab('overview');
          }
          if (targetId !== -1) {
            setSelectedRestaurantId(res.restaurant.id);
          }
          setTargetStoreId((prev) =>
            prev > 0 && storeList.some((r) => r.id === prev) ? prev : res.restaurant!.id
          );
          setMsgStoreId((prev) =>
            prev > 0 && storeList.some((r) => r.id === prev) ? prev : res.restaurant!.id
          );
          setJobZone((prev) => prev || res.restaurant!.area || BANGLADESH_AREAS[0].name);
          setDmZone((prev) => prev || res.restaurant!.area || BANGLADESH_AREAS[0].name);

          if (!silent) {
            setEditFee(String(res.restaurant.deliveryFee));
            setEditMinOrder(String(res.restaurant.minOrder));
            setEditHours(res.restaurant.openingHours);
            setEditMode(res.restaurant.deliveryMode);
            setEditArea(res.restaurant.area || BANGLADESH_AREAS[0].name);
            setEditAddress(res.restaurant.address || '');
            setEditCoords({
              lat: Number(res.restaurant.lat) || BANGLADESH_AREAS[0].lat,
              lng: Number(res.restaurant.lng) || BANGLADESH_AREAS[0].lng,
            });
            setEditLogoUrl(res.restaurant.logoUrl || '');
            setEditCoverUrl(res.restaurant.coverUrl || '');
            setEditDiscountPct(String(res.restaurant.discountPct ?? 0));
            setEditSourceWebsiteUrl(res.restaurant.sourceWebsiteUrl || '');
            setEditPricingMode(
              res.restaurant.pricingMode === 'affiliate_markup'
                ? 'affiliate_markup'
                : 'commission_deduct'
            );

            const [keyMetaRes, ridersRes, msgRes] = await Promise.allSettled([
              apiFetch<{
                hasKey: boolean;
                keyPrefix: string | null;
                label: string | null;
                lastUsedAt: string | null;
              }>(`/api/vendor/api-key?restaurantId=${res.restaurant.id}`),
              apiFetch<{ riders: VendorRiderOption[] }>(
                `/api/vendor/riders?restaurantId=${res.restaurant.id}`
              ),
              apiFetch<{ messages: VendorAdminMessage[] }>(
                `/api/messages/vendor-admin${
                  targetId === -1 ? '' : `?restaurantId=${res.restaurant.id}`
                }`
              ),
            ]);
            if (keyMetaRes.status === 'fulfilled') setApiKeyInfo(keyMetaRes.value);
            if (ridersRes.status === 'fulfilled') setAvailableRiders(ridersRes.value.riders || []);
            if (msgRes.status === 'fulfilled') setMessages(msgRes.value.messages || []);
          } else {
            apiFetch<{ riders: VendorRiderOption[] }>(
              `/api/vendor/riders?restaurantId=${res.restaurant.id}`
            )
              .then((ridersData) => {
                if (Array.isArray(ridersData?.riders)) {
                  setAvailableRiders(ridersData.riders);
                }
              })
              .catch(() => undefined);
          }
        } else {
          setShowOnboarding(true);
        }
      } catch (err) {
        console.error('Vendor workspace load failed:', err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [canAccessVendorApi, selectedRestaurantId, lang, showNotice]
  );

  const isSuperAdmin = user.role === 'super_admin' || user.role === 'admin';
  const primaryOwnedRestaurant = useMemo(
    () => allRestaurants.find((r) => ownRestaurantIds.includes(r.id)) || restaurant,
    [allRestaurants, ownRestaurantIds, restaurant]
  );
  const ownerZoneOverlays = useMemo(
    () => buildDhakaZoneMapOverlays([], deliveryFinancialConfig),
    [deliveryFinancialConfig]
  );

  const openAddBranchModal = useCallback(() => {
    const base = primaryOwnedRestaurant || restaurant;
    const defaultArea = BANGLADESH_AREAS[1] || BANGLADESH_AREAS[0];
    setBranchName('');
    setBranchNameBn('');
    setBranchArea(defaultArea.name);
    setBranchAddress('');
    setBranchCoords({ lat: defaultArea.lat, lng: defaultArea.lng });
    setBranchPhone(base?.phone || '+8801712345678');
    setBranchDeliveryFee(String(base?.deliveryFee ?? 49));
    setBranchMinOrder(String(base?.minOrder ?? 150));
    setBranchDeliveryMode(base?.deliveryMode || 'platform');
    setBranchCopyMenu(true);
    setShowAddBranchModal(true);
  }, [primaryOwnedRestaurant, restaurant]);

  useEffect(() => {
    setStoreType(initialStoreType);
    setCuisine((prev) => {
      if (initialStoreType === 'shop' && (CUISINE_PRESET_OPTIONS as readonly string[]).includes(prev)) {
        return 'Supermarket';
      }
      if (initialStoreType === 'restaurant' && (SHOP_CUISINE_PRESETS as readonly string[]).includes(prev)) {
        return 'Bangladeshi';
      }
      return prev;
    });
  }, [initialStoreType]);

  useEffect(() => {
    if (user.fullName && !ownerName.trim()) setOwnerName(user.fullName);
    if (user.email && (!email.trim() || email === 'partner@restaurant.bd')) {
      setEmail(user.email);
    }
  }, [user.fullName, user.email]);

  useEffect(() => {
    if (initialOnboarding && !isSuperAdmin && ownRestaurantIds.length >= 1) {
      setShowOnboarding(false);
      openAddBranchModal();
      return;
    }
    setShowOnboarding(initialOnboarding);
  }, [initialOnboarding, isSuperAdmin, ownRestaurantIds.length, openAddBranchModal]);

  useEffect(() => {
    if (initialRestaurantId && initialRestaurantId !== selectedRestaurantId) {
      setSelectedRestaurantId(initialRestaurantId);
    }
  }, [initialRestaurantId, selectedRestaurantId]);

  useEffect(() => {
    orderSnapshotMapRef.current = null;
    setLiveNewOrderAlert(null);
  }, [user.uid, selectedRestaurantId]);

  useEffect(() => {
    loadWorkspace(selectedRestaurantId, false);
  }, [loadWorkspace, selectedRestaurantId]);

  // Mark messages as read when Vendor opens Messages tab
  useEffect(() => {
    if (tab !== 'messages' || !restaurant) return;
    const activeMsgRestId =
      selectedRestaurantId === -1 ? msgStoreId || restaurant.id : restaurant.id;
    loadMessages(activeMsgRestId);
    if (unreadMessages > 0) {
      apiFetch('/api/messages/vendor-admin/read', {
        method: 'PATCH',
        body: JSON.stringify({ restaurantId: activeMsgRestId }),
      })
        .then(() => setUnreadMessages(0))
        .catch(() => undefined);
    }
  }, [tab, restaurant, selectedRestaurantId, msgStoreId, unreadMessages, loadMessages]);

  useRealtimeEvents({
    enabled: canAccessVendorApi,
    token: getAuthToken(),
    pollFallbackMs: 4000,
    onSync: () => {
      loadWorkspace(selectedRestaurantId, true);
      if (tab === 'messages' && restaurant) {
        const activeMsgRestId =
          selectedRestaurantId === -1 ? msgStoreId || restaurant.id : restaurant.id;
        loadMessages(activeMsgRestId);
      }
    },
    onEvent: (ev) => {
      if (ev.type === 'message:created') {
        const restId = Number(ev.payload.restaurantId);
        const ownerMatch =
          user.role === 'admin' ||
          user.role === 'super_admin' ||
          ev.payload.ownerUid === user.uid ||
          (Number.isInteger(restId) && ownRestaurantIds.includes(restId));
        if (ownerMatch) {
          if (tab === 'messages') {
            const activeMsgRestId =
              selectedRestaurantId === -1 ? msgStoreId || restaurant?.id : restaurant?.id;
            loadMessages(activeMsgRestId);
          } else {
            loadWorkspace(selectedRestaurantId, true);
          }
        }
        return;
      }

      if (ev.type === 'rider:location') {
        const rUid = String(ev.payload.riderUid || '').trim();
        const nextLat = Number(ev.payload.lat);
        const nextLng = Number(ev.payload.lng);
        if (rUid && Number.isFinite(nextLat) && Number.isFinite(nextLng)) {
          setLiveRiderCoordsByUid((prev) => ({
            ...prev,
            [rUid]: { lat: nextLat, lng: nextLng },
          }));
          setAvailableRiders((prev) =>
            prev.map((r) =>
              r.uid === rUid ? { ...r, currentLat: nextLat, currentLng: nextLng } : r
            )
          );
        }
        return;
      }

      if (
        ev.type === 'order:created' ||
        ev.type === 'order:updated' ||
        ev.type === 'notification:created'
      ) {
        const restId = Number(ev.payload.restaurantId);
        const ownerMatch =
          user.role === 'admin' ||
          user.role === 'super_admin' ||
          ev.payload.restaurantOwnerUid === user.uid ||
          (Number.isInteger(restId) && ownRestaurantIds.includes(restId));
        if (ev.type === 'order:created' && ownerMatch) {
          setLiveNewOrderAlert({
            orderNumber: String(ev.payload.orderNumber || 'New Order'),
            customerName: String(ev.payload.customerName || 'Customer'),
            totalAmount: Number(ev.payload.totalAmount || 0),
          });
          void playOrderAlertChime('new_order', {
            dedupKey: `order_created_${String(ev.payload.orderId || ev.payload.orderNumber || '')}`,
          });
        } else if (ev.type === 'order:updated' && ownerMatch) {
          void playOrderAlertChime('status_update', {
            dedupKey: `order_status_${String(ev.payload.orderId || '')}_${String(ev.payload.status || '')}`,
          });
        }
        loadWorkspace(selectedRestaurantId, true);
      }
    },
  });

  const currentOnboardingDraft = useMemo<VendorOnboardingDraft>(
    () => ({
      storeType,
      ownerName,
      restName,
      restNameBn,
      cuisine,
      area,
      address,
      phone,
      email,
      tradeLicense,
      nidNumber,
      payoutMethod,
      payoutAccount,
    }),
    [
      storeType,
      ownerName,
      restName,
      restNameBn,
      cuisine,
      area,
      address,
      phone,
      email,
      tradeLicense,
      nidNumber,
      payoutMethod,
      payoutAccount,
    ]
  );

  const goToOnboardingStep = (targetStep: 1 | 2 | 3) => {
    setOnboardingStepError(null);
    if (targetStep <= step) {
      setStep(targetStep);
      return;
    }
    for (let s = 1 as 1 | 2 | 3; s < targetStep; s = (s + 1) as 1 | 2 | 3) {
      const check = validateVendorOnboardingStep(s, currentOnboardingDraft, lang);
      if (!check.valid) {
        setStep(check.step);
        setOnboardingStepError(check.message);
        return;
      }
    }
    setStep(targetStep);
  };

  const handleRegisterRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setOnboardingStepError(null);
    const fullCheck = validateFullVendorOnboarding(currentOnboardingDraft, lang);
    if (!fullCheck.valid) {
      setStep(fullCheck.step);
      setOnboardingStepError(fullCheck.message);
      showNotice(fullCheck.message, false);
      return;
    }
    setSubmittingReg(true);
    try {
      const res = await apiFetch<{ restaurant: Restaurant }>('/api/restaurants/register', {
        method: 'POST',
        body: JSON.stringify({
          ownerName,
          name: restName,
          nameBn: restNameBn || restName,
          storeType,
          cuisine,
          area,
          address,
          lat: coords.lat,
          lng: coords.lng,
          phone,
          email,
          description:
            description ||
            (isShopOnboarding
              ? `${restName} — Verified neighborhood shop in ${area}, Bangladesh.`
              : `${restName} — Authentic kitchen in ${area}, Bangladesh.`),
          tradeLicense,
          nidNumber,
          payoutMethod,
          payoutAccount,
          logoUrl: regLogoUrl.trim(),
          coverUrl: regCoverUrl.trim(),
          deliveryFee: 49,
          minOrder: 150,
          deliveryMode,
        }),
      });
      setRestaurant(res.restaurant);
      setSelectedRestaurantId(res.restaurant.id);
      setJustRegisteredVendor(true);
      setGuideBannerDismissed(false);
      setShowOnboarding(false);
      await onRefreshUser();
      if (onMenuMutated) await onMenuMutated();
      const isInstantLive = res.restaurant.status === 'approved';
      const registeredAsShop = normalizeStoreType(res.restaurant.storeType) === 'shop';
      showNotice(
        isInstantLive
          ? registeredAsShop
            ? lang === 'bn'
              ? 'আপনার নিজস্ব শপ সরাসরি লাইভ হয়েছে! এখন শপের পণ্য আপলোড করতে পারেন।'
              : 'Your shop is live immediately! You can now publish products and accept orders.'
            : lang === 'bn'
            ? 'আপনার নিজস্ব রেস্টুরেন্ট সরাসরি লাইভ হয়েছে! এখন আপনার মেনুতে পণ্য আপলোড করতে পারেন।'
            : 'Your store is live immediately! You can now upload products and manage orders.'
          : registeredAsShop
          ? lang === 'bn'
            ? 'আপনার শপের আবেদন জমা হয়েছে। সুপার অ্যাডমিন অনুমোদনের পর শপ ট্যাবে দৃশ্যমান হবে।'
            : 'Shop application submitted! Your shop will appear in Shops once Super Admin approves.'
          : lang === 'bn'
          ? 'আপনার রেস্টুরেন্ট আবেদন জমা হয়েছে। সুপার অ্যাডমিন অনুমোদনের পর এটি মার্কেটপ্লেসে দৃশ্যমান হবে।'
          : 'Application submitted! Your restaurant is pending Super Admin approval.',
        true
      );
      await loadWorkspace(res.restaurant.id);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Registration failed';
      setOnboardingStepError(errMsg);
      showNotice(errMsg, false);
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim() || !branchAddress.trim()) return;
    setFeedback(null);
    const branchPhoneCheck = validateBangladeshPhone(branchPhone);
    if (branchPhoneCheck.valid === false) {
      showNotice(branchPhoneCheck.reason, false);
      return;
    }
    setCreatingBranch(true);
    try {
      const targetPrimary = primaryOwnedRestaurant || restaurant;
      const res = await apiFetch<{ branch: Restaurant; copiedItemsCount: number }>(
        '/api/vendor/branches',
        {
          method: 'POST',
          body: JSON.stringify({
            primaryRestaurantId: targetPrimary?.id,
            branchName: branchName.trim(),
            branchNameBn: branchNameBn.trim(),
            area: branchArea.trim(),
            address: branchAddress.trim(),
            lat: branchCoords.lat,
            lng: branchCoords.lng,
            phone: branchPhone.trim(),
            deliveryFee: Math.max(0, Number(branchDeliveryFee) || 49),
            minOrder: Math.max(50, Number(branchMinOrder) || 150),
            deliveryMode: branchDeliveryMode,
            copyMenu: branchCopyMenu,
          }),
        }
      );
      setShowAddBranchModal(false);
      setRestaurant(res.branch);
      setSelectedRestaurantId(res.branch.id);
      if (onMenuMutated) await onMenuMutated();
      showNotice(
        lang === 'bn'
          ? `নতুন শাখা "${res.branch.name}" যুক্ত হয়েছে (${res.copiedItemsCount}টি মেনু আইটেম কপি করা হয়েছে)।`
          : `New branch "${res.branch.name}" added (${res.copiedItemsCount} menu items copied).`,
        true
      );
      await loadWorkspace(res.branch.id);
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Could not add branch', false);
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleOrderStatus = async (
    orderId: number,
    status: 'accepted' | 'preparing' | 'ready' | 'on_the_way' | 'delivered' | 'cancelled'
  ) => {
    await withBusy(`order-${orderId}-${status}`, async () => {
      try {
        await apiFetch(`/api/vendor/orders/${orderId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        emitLocalRealtimeSignal('order:updated', {
          orderId,
          status,
          restaurantId: restaurant?.id,
        });
        showNotice(
          lang === 'bn'
            ? `অর্ডার স্ট্যাটাস আপডেট হয়েছে: ${status.replace(/_/g, ' ')}`
            : `Order status updated to ${status.replace(/_/g, ' ')}.`,
          true
        );
        await loadWorkspace(selectedRestaurantId, true);
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Could not update order status', false);
      }
    });
  };

  const handleAssignRider = async (
    orderId: number,
    options: { riderUid?: string; autoAssignNearest?: boolean }
  ) => {
    setDispatchingOrderId(orderId);
    try {
      const res = await apiFetch<{ order: OrderRecord }>(
        `/api/vendor/orders/${orderId}/assign-rider`,
        {
          method: 'POST',
          body: JSON.stringify(options),
        }
      );
      emitLocalRealtimeSignal('order:updated', {
        orderId,
        status: res.order.status,
        restaurantId: res.order.restaurantId,
      });
      showNotice(
        lang === 'bn'
          ? `রাইডার অ্যাসাইন সম্পন্ন: ${res.order.riderName || 'Unassigned'}`
          : `Rider assigned to order ${res.order.orderNumber}: ${res.order.riderName || 'Unassigned'}`,
        true
      );
      await loadWorkspace(selectedRestaurantId, true);
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to assign rider', false);
    } finally {
      setDispatchingOrderId(null);
    }
  };

  const uploadProductPhoto = async (file: File, onSuccess: (url: string) => void) => {
    if (file.size > 4.5 * 1024 * 1024) {
      showNotice(
        lang === 'bn'
          ? 'ছবির সাইজ ৪.৫ এমবি-র কম হতে হবে।'
          : 'Image must be smaller than 4.5 MB.',
        false
      );
      return;
    }
    setUploadingImage(true);
    setFeedback(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxDim: 900, quality: 0.78 });
      const res = await apiFetch<{ imageUrl: string }>('/api/upload-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      onSuccess(res.imageUrl);
      showNotice(lang === 'bn' ? 'ছবি আপলোড সম্পন্ন হয়েছে।' : 'Image uploaded successfully.', true);
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Image upload failed', false);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddFoodItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRest = activeStoreForActions;
    if (!targetRest || !newName.trim()) return;
    setAddingItem(true);
    try {
      const cleanedVars = normalizeVariationsList(newVariations, true);
      const cleanedAddons = normalizeAddonsList(newAddons);
      const parsedMeasure = sanitizePositiveDecimal(newUnitMeasure, false);
      const parsedStockQty =
        newStockQuantity.trim() === '' ? null : sanitizePositiveDecimal(newStockQuantity, true);
      await apiFetch('/api/vendor/menu', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          category: newCategory,
          name: newName.trim(),
          nameBn: newNameBn.trim() || newName.trim(),
          description: newDesc.trim(),
          imageUrl: newImageUrl.trim() || targetRest.coverUrl,
          price: Number(newPrice) || 250,
          discountPrice: newDiscountPrice ? Number(newDiscountPrice) : null,
          stockUnit: newStockUnit,
          unitMeasure: parsedMeasure,
          stockQuantity: parsedStockQty,
          inStock: parsedStockQty === null ? true : parsedStockQty > 0,
          variationsJson: cleanedVars,
          addonsJson: cleanedAddons,
          isPopular: true,
        }),
      });
      setNewName('');
      setNewNameBn('');
      setNewDesc('');
      setNewDiscountPrice('');
      setNewStockUnit(isShopWorkspace ? 'kg' : 'pcs');
      setNewUnitMeasure('1');
      setNewStockQuantity('25');
      setNewImageUrl('');
      setNewVariations([{ name: 'Regular', priceDelta: 0 }]);
      setNewAddons([]);
      setShowAddProductPanel(false);
      showNotice(
        lang === 'bn'
          ? 'নতুন পণ্য, ইউনিট ও স্টক মেনুতে যুক্ত হয়েছে।'
          : 'New product, unit & stock published.',
        true
      );
      await loadWorkspace(selectedRestaurantId);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to publish menu item', false);
    } finally {
      setAddingItem(false);
    }
  };

  const handleSaveEditedItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEditItem(true);
    try {
      const cleanedVars = normalizeVariationsList(editingItem.variationsJson, true);
      const cleanedAddons = normalizeAddonsList(editingItem.addonsJson);
      const cleanedQty =
        editingItem.stockQuantity === null || editingItem.stockQuantity === undefined
          ? null
          : sanitizePositiveDecimal(editingItem.stockQuantity, true);
      const cleanedMeasure = sanitizePositiveDecimal(editingItem.unitMeasure, false);
      const syncedInStock = cleanedQty === 0 ? false : cleanedQty !== null && cleanedQty > 0 ? true : editingItem.inStock;
      await apiFetch(`/api/vendor/menu/${editingItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          category: editingItem.category,
          name: editingItem.name,
          nameBn: editingItem.nameBn,
          description: editingItem.description,
          imageUrl: editingItem.imageUrl,
          price: Number(editingItem.price),
          discountPrice: editingItem.discountPrice ? Number(editingItem.discountPrice) : null,
          stockUnit: editingItem.stockUnit || 'pcs',
          unitMeasure: cleanedMeasure,
          stockQuantity: cleanedQty,
          variationsJson: cleanedVars,
          addonsJson: cleanedAddons,
          isPopular: editingItem.isPopular,
          inStock: syncedInStock,
          isAvailable: editingItem.isAvailable,
        }),
      });
      setEditingItem(null);
      showNotice(
        lang === 'bn'
          ? 'প্রোডাক্ট, ইউনিট, ভ্যারিয়েন্ট ও স্টক আপডেট হয়েছে।'
          : 'Product details, unit & stock updated.',
        true
      );
      await loadWorkspace(selectedRestaurantId);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to update product', false);
    } finally {
      setSavingEditItem(false);
    }
  };

  const handleSearchMeals = async () => {
    setLoadingMeals(true);
    try {
      const res = await apiFetch<{
        meals: Array<{
          id: string;
          name: string;
          category: string;
          cuisine: string;
          instructions: string;
          thumbUrl: string;
        }>;
      }>(`/api/free/meals?q=${encodeURIComponent(mealQuery.trim() || 'biryani')}`);
      setMealResults(res.meals);
    } finally {
      setLoadingMeals(false);
    }
  };

  const handleSetItemStock = async (item: FoodItem, nextInStock: boolean) => {
    if (item.inStock === nextInStock) return;
    const key = `stock-${nextInStock ? 'in' : 'out'}-${item.id}`;
    await withBusy(key, async () => {
      try {
        const restockPatch =
          nextInStock && item.stockQuantity === 0
            ? resolveRestockPayloadForUnit(item.stockUnit, item.stockQuantity)
            : { inStock: nextInStock };
        await apiFetch(`/api/vendor/menu/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify(restockPatch),
        });
        const stockMeta = getDishStockStatusMeta(nextInStock, item.isAvailable, lang);
        showNotice(
          lang === 'bn'
            ? `${item.nameBn}: "${stockMeta.labelBn}" হিসেবে সেট করা হয়েছে।`
            : `${item.name} marked "${stockMeta.labelEn}".`,
          true
        );
        await loadWorkspace(selectedRestaurantId, true);
        await onMenuMutated?.();
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Could not update stock', false);
      }
    });
  };

  const handleUpdateItemStockDetails = async (
    item: FoodItem,
    patch: {
      inStock?: boolean;
      stockUnit?: ProductStockUnit;
      stockQuantity?: number | null;
      unitMeasure?: number | null;
    }
  ) => {
    const key = `stock-detail-${item.id}`;
    await withBusy(key, async () => {
      try {
        await apiFetch(`/api/vendor/menu/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        const nextDisplay = getProductStockDisplayMeta({
          inStock: patch.inStock ?? item.inStock,
          isAvailable: item.isAvailable,
          stockQuantity:
            patch.stockQuantity !== undefined ? patch.stockQuantity : item.stockQuantity,
          stockUnit: patch.stockUnit ?? item.stockUnit,
          unitMeasure: patch.unitMeasure !== undefined ? patch.unitMeasure : item.unitMeasure,
          productName: item.name,
          lang,
        });
        showNotice(
          lang === 'bn'
            ? `${item.nameBn}: ${nextDisplay.label}`
            : `${item.name}: ${nextDisplay.label}`,
          true
        );
        await loadWorkspace(selectedRestaurantId, true);
        await onMenuMutated?.();
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Could not update unit stock', false);
      }
    });
  };

  const handleToggleItemAvailable = async (item: FoodItem) => {
    await withBusy(`avail-${item.id}`, async () => {
      try {
        await apiFetch(`/api/vendor/menu/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isAvailable: !item.isAvailable }),
        });
        showNotice(
          lang === 'bn'
            ? `${item.nameBn}: ${!item.isAvailable ? 'সক্রিয়' : 'বন্ধ'} করা হয়েছে।`
            : `${item.name} is now ${!item.isAvailable ? 'Active on menu' : 'Unavailable on menu'}.`,
          true
        );
        await loadWorkspace(selectedRestaurantId, true);
        await onMenuMutated?.();
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Could not toggle availability', false);
      }
    });
  };

  const handleDeleteItem = async (itemId: number) => {
    await withBusy(`del-item-${itemId}`, async () => {
      try {
        await apiFetch(`/api/vendor/menu/${itemId}`, { method: 'DELETE' });
        showNotice(lang === 'bn' ? 'মেনু আইটেম মুছে ফেলা হয়েছে।' : 'Menu item deleted.', true);
        await loadWorkspace(selectedRestaurantId, true);
        await onMenuMutated?.();
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Could not delete item', false);
      }
    });
  };

  const handlePostRiderJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    setPostingJob(true);
    try {
      await apiFetch('/api/vendor/rider-jobs', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          title: jobTitle.trim(),
          titleBn: jobTitleBn.trim() || jobTitle.trim(),
          zone: jobZone.trim() || targetRest.area,
          vehicleType: jobVehicle,
          salaryRange: jobSalary.trim(),
          shiftHours: jobShift.trim(),
          vacancies: Number(jobVacancies) || 1,
          description: jobDescription.trim(),
        }),
      });
      setJobDescription('');
      showNotice(
        lang === 'bn'
          ? 'রাইডার জব পোস্ট প্রকাশিত হয়েছে! রাইডার পোর্টালে সবাই এটি দেখতে ও আবেদন করতে পারবে।'
          : 'Rider job published! Riders can now see and apply from the Rider Portal.',
        true
      );
      await loadWorkspace(selectedRestaurantId, true);
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to publish rider job', false);
    } finally {
      setPostingJob(false);
    }
  };

  const handleToggleJobActive = async (job: RiderJob) => {
    await withBusy(`job-toggle-${job.id}`, async () => {
      try {
        await apiFetch(`/api/vendor/rider-jobs/${job.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive: !job.isActive }),
        });
        await loadWorkspace(selectedRestaurantId, true);
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Failed to update job status', false);
      }
    });
  };

  const handleDeleteRiderJob = async (jobId: number) => {
    await withBusy(`job-del-${jobId}`, async () => {
      try {
        await apiFetch(`/api/vendor/rider-jobs/${jobId}`, { method: 'DELETE' });
        showNotice(lang === 'bn' ? 'রাইডার জব মুছে ফেলা হয়েছে।' : 'Rider job removed.', true);
        await loadWorkspace(selectedRestaurantId, true);
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Failed to delete rider job', false);
      }
    });
  };

  const handleAddDeliveryMan = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    const phoneCheck = validateBangladeshPhone(dmPhone);
    if (phoneCheck.valid === false) {
      showNotice(phoneCheck.reason, false);
      return;
    }
    const nidCheck = validateRiderNidOrLicense(dmNid, dmVehicle, { optionalForAll: true });
    if (nidCheck.valid === false) {
      showNotice(nidCheck.reason, false);
      return;
    }
    setAddingDeliveryMan(true);
    try {
      const res = await apiFetch<{ rider: VendorRiderOption }>('/api/vendor/riders', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          fullName: dmName.trim(),
          phone: dmPhone.trim(),
          email: dmEmail.trim(),
          password: dmPassword.trim() || undefined,
          vehicleType: dmVehicle,
          zone: dmZone.trim() || targetRest.area,
          nidNumber: dmNid.trim(),
          assignedArea: {
            areaName: dmZone.trim() || targetRest.area,
            areaNameBn: dmZone.trim() || targetRest.area,
            lat: Number(targetRest.lat) || BANGLADESH_AREAS[0].lat,
            lng: Number(targetRest.lng) || BANGLADESH_AREAS[0].lng,
            radiusMeters: zoneDraft.radiusMeters || 2000,
          },
        }),
      });
      setDmName('');
      setDmPhone('');
      setDmEmail('');
      setDmPassword('');
      setDmNid('');
      setAvailableRiders((prev) => [
        res.rider,
        ...prev.filter((r) => r.uid !== res.rider.uid),
      ]);
      showNotice(
        lang === 'bn'
          ? `ডেলিভারি ম্যান "${res.rider.fullName}" যোগ হয়েছে! এখনই অর্ডারে অ্যাসাইন করতে পারবেন।`
          : `Delivery man "${res.rider.fullName}" added & ready for order dispatch!`,
        true
      );
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to add delivery man', false);
    } finally {
      setAddingDeliveryMan(false);
    }
  };

  const handleToggleOwnRiderAvailability = async (rider: VendorRiderOption) => {
    await withBusy(`rider-avail-${rider.id}`, async () => {
      try {
        const res = await apiFetch<{ rider: VendorRiderOption }>(`/api/vendor/riders/${rider.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isAvailable: !rider.isAvailable }),
        });
        setAvailableRiders((prev) =>
          prev.map((r) => (r.id === rider.id ? { ...r, isAvailable: res.rider.isAvailable } : r))
        );
        showNotice(
          lang === 'bn'
            ? `${rider.fullName}: ${res.rider.isAvailable ? 'অনলাইন' : 'অফলাইন'} করা হয়েছে।`
            : `${rider.fullName} is now ${res.rider.isAvailable ? 'Online' : 'Offline'}.`,
          true
        );
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Could not update delivery man status', false);
      }
    });
  };

  const handleRemoveOwnRider = async (rider: VendorRiderOption) => {
    await withBusy(`rider-del-${rider.id}`, async () => {
      try {
        await apiFetch(`/api/vendor/riders/${rider.id}`, { method: 'DELETE' });
        setAvailableRiders((prev) => prev.filter((r) => r.id !== rider.id));
        showNotice(
          lang === 'bn'
            ? `ডেলিভারি ম্যান "${rider.fullName}" তালিকা থেকে সরানো হয়েছে।`
            : `Removed delivery man "${rider.fullName}".`,
          true
        );
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Failed to remove delivery man', false);
      }
    });
  };

  const openOwnRiderAreaEditor = (rider: VendorRiderOption) => {
    const existing =
      rider.assignedArea ||
      deliveryFinancialConfig.riderAssignedAreas?.[rider.uid] ||
      null;
    const baseLat =
      existing?.lat ??
      (Number(rider.currentLat) || Number(activeStoreForActions?.lat) || BANGLADESH_AREAS[0].lat);
    const baseLng =
      existing?.lng ??
      (Number(rider.currentLng) || Number(activeStoreForActions?.lng) || BANGLADESH_AREAS[0].lng);
    setEditingRiderAreaId(rider.id);
    setRiderAreaDraft({
      areaName: existing?.areaName || rider.zone || activeStoreForActions?.area || 'Delivery Area',
      areaNameBn: existing?.areaNameBn || existing?.areaName || rider.zone || 'ডেলিভারি এলাকা',
      lat: baseLat,
      lng: baseLng,
      radiusMeters: existing?.radiusMeters ?? 2000,
    });
  };

  const handleSaveOwnRiderArea = async (
    rider: VendorRiderOption,
    overrideDraft?: {
      areaName: string;
      areaNameBn: string;
      lat: number;
      lng: number;
      radiusMeters: number;
    }
  ) => {
    const sourceDraft = overrideDraft || riderAreaDraft;
    setSavingRiderArea(true);
    try {
      const res = await apiFetch<{
        rider: VendorRiderOption;
        deliveryFinancialConfig?: DeliveryFinancialConfig;
      }>(`/api/vendor/riders/${rider.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          assignedArea: {
            areaName: sourceDraft.areaName.trim() || rider.zone,
            areaNameBn:
              sourceDraft.areaNameBn.trim() || sourceDraft.areaName.trim() || rider.zone,
            lat: sourceDraft.lat,
            lng: sourceDraft.lng,
            radiusMeters: Math.max(300, Math.min(15000, Math.round(sourceDraft.radiusMeters))),
          },
        }),
      });
      if (res.deliveryFinancialConfig) {
        setDeliveryFinancialConfig(mergeDeliveryFinancialConfig(res.deliveryFinancialConfig));
      }
      setAvailableRiders((prev) =>
        prev.map((r) => (r.id === rider.id ? { ...r, ...res.rider, isOwnRider: true } : r))
      );
      showNotice(
        lang === 'bn'
          ? `${rider.fullName}-এর ডেলিভারি জোন ম্যাপে সফলভাবে সেট হয়েছে!`
          : `Saved map delivery zone for ${rider.fullName}!`,
        true
      );
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to save rider delivery area', false);
    } finally {
      setSavingRiderArea(false);
    }
  };

  const handleApplicationStatus = async (appId: number, status: 'hired' | 'rejected') => {
    await withBusy(`app-${appId}-${status}`, async () => {
      try {
        await apiFetch(`/api/vendor/rider-applications/${appId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        showNotice(
          status === 'hired'
            ? lang === 'bn'
              ? 'রাইডার নিয়োগ সম্পন্ন! এখন থেকেই তিনি অর্ডারে অ্যাসাইন হতে পারবেন।'
              : 'Applicant hired & activated as an approved rider! Ready for dispatch.'
            : lang === 'bn'
            ? 'আবেদনটি বাতিল করা হয়েছে।'
            : 'Applicant marked as rejected.',
          true
        );
        await loadWorkspace(selectedRestaurantId, false);
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Failed to update application', false);
      }
    });
  };

  const handleSendAdminMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRestId =
      selectedRestaurantId === -1 ? msgStoreId || restaurant?.id : restaurant?.id;
    if (!targetRestId || !msgText.trim()) return;
    setSendingMsg(true);
    try {
      const res = await apiFetch<{ message: VendorAdminMessage }>('/api/messages/vendor-admin', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: targetRestId,
          message: msgText.trim(),
        }),
      });
      setMessages((prev) => [...prev, res.message]);
      setMsgText('');
      emitLocalRealtimeSignal('message:created', { restaurantId: targetRestId });
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to send message to Admin', false);
    } finally {
      setSendingMsg(false);
    }
  };

  const handleRotatePartnerKey = async () => {
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    setRotatingKey(true);
    setPartnerApiStatus(null);
    try {
      const res = await apiFetch<{
        apiKey: string;
        keyPrefix: string;
        label: string;
        updatedAt: string;
      }>('/api/vendor/api-key/rotate', {
        method: 'POST',
        body: JSON.stringify({ restaurantId: targetRest.id }),
      });
      setRevealedApiKey(res.apiKey);
      setApiKeyInfo({
        hasKey: true,
        keyPrefix: res.keyPrefix,
        label: res.label,
        lastUsedAt: null,
      });
      showNotice(
        lang === 'bn'
          ? 'নতুন পার্টনার API কী তৈরি হয়েছে। এখনই কপি করে সংরক্ষণ করুন।'
          : 'New Partner API key generated. Copy and store it securely.',
        true
      );
    } catch (err: unknown) {
      setPartnerApiStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to generate API key',
      });
    } finally {
      setRotatingKey(false);
    }
  };

  const handlePushPartnerApi = async () => {
    const keyToUse = revealedApiKey.trim();
    if (!keyToUse) {
      setPartnerApiStatus({
        ok: false,
        message:
          lang === 'bn'
            ? 'আগে পার্টনার API কী তৈরি করুন বা আপনার কী দিন।'
            : 'Generate or paste your X-Partner-API-Key first.',
      });
      return;
    }
    setPushingPartnerApi(true);
    setPartnerApiStatus(null);
    try {
      const parsedBody = JSON.parse(partnerJsonInput);
      const res = await fetch('/api/partner/v1/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Partner-API-Key': keyToUse,
        },
        body: JSON.stringify(parsedBody),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || `HTTP ${res.status}`);
      }
      setPartnerApiStatus({
        ok: true,
        message:
          lang === 'bn'
            ? `API দিয়ে ${payload.count || 1}টি প্রোডাক্ট সফলভাবে যোগ হয়েছে!`
            : `Success (HTTP ${res.status}): Imported ${payload.count || 1} product(s) via Partner API.`,
      });
      await loadWorkspace(selectedRestaurantId);
      await onMenuMutated?.();
    } catch (err: unknown) {
      setPartnerApiStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Invalid JSON or Partner API request failed',
      });
    } finally {
      setPushingPartnerApi(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      await apiFetch('/api/vendor/restaurant', {
        method: 'PATCH',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          openingHours: editHours,
          deliveryFee: Number(editFee) || 0,
          minOrder: Number(editMinOrder) || 0,
          deliveryMode: editMode,
          area: editArea.trim() || targetRest.area,
          address: editAddress.trim() || targetRest.address,
          lat: editCoords.lat,
          lng: editCoords.lng,
          logoUrl: editLogoUrl.trim(),
          coverUrl: editCoverUrl.trim(),
          discountPct: Math.max(0, Math.min(90, Math.round(Number(editDiscountPct) || 0))),
          sourceWebsiteUrl: editSourceWebsiteUrl.trim(),
          pricingMode: editPricingMode,
        }),
      });
      showNotice(
        lang === 'bn' ? 'স্টোর সেটিংস ও লোগো আপডেট হয়েছে।' : 'Store settings and branding updated.',
        true
      );
      await loadWorkspace(selectedRestaurantId);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to save store settings', false);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSyncVendorWebsiteMenu = async () => {
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    setSyncingWebsiteMenu(true);
    try {
      const res = await apiFetch<{
        insertedCount: number;
        updatedCount: number;
        sourceKind: string;
      }>('/api/vendor/menu/sync-website', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          sourceWebsiteUrl: editSourceWebsiteUrl.trim() || undefined,
          pricingMode: editPricingMode,
          useFallbackPreset: true,
        }),
      });
      showNotice(
        lang === 'bn'
          ? `ওয়েবসাইট থেকে মেনু সিঙ্ক সম্পন্ন: ${res.insertedCount}টি নতুন, ${res.updatedCount}টি আপডেট হয়েছে।`
          : `Synced website menu (${res.sourceKind}): ${res.insertedCount} added, ${res.updatedCount} updated.`,
        true
      );
      await loadWorkspace(selectedRestaurantId);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Website menu sync failed', false);
    } finally {
      setSyncingWebsiteMenu(false);
    }
  };

  const handleSaveStoreOfferPct = async (nextPct?: number) => {
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    const pct = Math.max(
      0,
      Math.min(90, Math.round(nextPct !== undefined ? nextPct : Number(editDiscountPct) || 0))
    );
    setEditDiscountPct(String(pct));
    setSavingOfferPct(true);
    setFeedback(null);
    try {
      await apiFetch('/api/vendor/restaurant', {
        method: 'PATCH',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          discountPct: pct,
        }),
      });
      showNotice(
        pct > 0
          ? lang === 'bn'
            ? `স্টোর অফার ${pct}% ছাড় চালু করা হয়েছে ও ম্যাপে আপডেট হয়েছে।`
            : `Storewide ${pct}% OFF banner published to Storefront & Map.`
          : lang === 'bn'
          ? 'স্টোর ডিসকাউন্ট ব্যানার ০% করা হয়েছে।'
          : 'Storewide discount banner cleared (0%).',
        true
      );
      await loadWorkspace(selectedRestaurantId, true);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to update store offer', false);
    } finally {
      setSavingOfferPct(false);
    }
  };

  const handleCreateOfferCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    setSavingOfferCoupon(true);
    setFeedback(null);
    try {
      await apiFetch('/api/vendor/coupons', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          code: offerCode.trim().toUpperCase(),
          title: offerTitle.trim(),
          type: offerType,
          value: offerType === 'free_delivery' ? 0 : Math.max(0, Math.round(Number(offerValue) || 0)),
          minOrder: Math.max(0, Math.round(Number(offerMinOrder) || 0)),
          maxDiscount: Math.max(0, Math.round(Number(offerMaxDiscount) || 300)),
          usageLimit: Math.max(1, Math.round(Number(offerUsageLimit) || 500)),
          expiresAt: fromDateTimeLocalInputValue(offerExpiresAt),
          isActive: true,
        }),
      });
      setOfferCode('');
      setOfferTitle('');
      setOfferExpiresAt('');
      showNotice(
        lang === 'bn'
          ? 'নতুন স্টোর অফার কুপন প্রকাশ হয়েছে এবং ম্যাপ ও স্টোরফ্রন্টে যুক্ত হয়েছে।'
          : 'Store offer coupon published to Storefront & Live Map.',
        true
      );
      await loadWorkspace(selectedRestaurantId, true);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to create store offer', false);
    } finally {
      setSavingOfferCoupon(false);
    }
  };

  const handleToggleOfferCoupon = async (coupon: Coupon) => {
    setFeedback(null);
    await withBusy(`coupon-toggle-${coupon.id}`, async () => {
      try {
        await apiFetch(`/api/vendor/coupons/${coupon.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive: !coupon.isActive }),
        });
        showNotice(
          !coupon.isActive
            ? lang === 'bn'
              ? `অফার ${coupon.code} চালু করা হয়েছে।`
              : `Offer ${coupon.code} activated.`
            : lang === 'bn'
            ? `অফার ${coupon.code} বিরতি দেওয়া হয়েছে।`
            : `Offer ${coupon.code} paused.`,
          true
        );
        await loadWorkspace(selectedRestaurantId, true);
        await onMenuMutated?.();
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Failed to update offer status', false);
      }
    });
  };

  const handleSaveEditedOfferCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOfferCoupon) return;
    setSavingOfferCoupon(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/vendor/coupons/${editingOfferCoupon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          code: editingOfferCoupon.code.trim().toUpperCase(),
          title: editingOfferCoupon.title.trim(),
          type: editingOfferCoupon.type,
          value:
            editingOfferCoupon.type === 'free_delivery'
              ? 0
              : Math.max(0, Math.round(Number(editingOfferCoupon.value) || 0)),
          minOrder: Math.max(0, Math.round(Number(editingOfferCoupon.minOrder) || 0)),
          maxDiscount: Math.max(0, Math.round(Number(editingOfferCoupon.maxDiscount) || 300)),
          usageLimit: Math.max(1, Math.round(Number(editingOfferCoupon.usageLimit) || 500)),
          expiresAt: editingOfferCoupon.expiresAt ?? null,
          isActive: editingOfferCoupon.isActive,
        }),
      });
      setEditingOfferCoupon(null);
      showNotice(
        lang === 'bn' ? 'অফার কুপন আপডেট হয়েছে।' : 'Store offer updated.',
        true
      );
      await loadWorkspace(selectedRestaurantId, true);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to save offer changes', false);
    } finally {
      setSavingOfferCoupon(false);
    }
  };

  const handleDeleteOfferCoupon = async (couponId: number) => {
    setFeedback(null);
    await withBusy(`coupon-del-${couponId}`, async () => {
      try {
        await apiFetch(`/api/vendor/coupons/${couponId}`, { method: 'DELETE' });
        setConfirmDeleteOfferId(null);
        showNotice(lang === 'bn' ? 'অফার মুছে ফেলা হয়েছে।' : 'Offer deleted.', true);
        await loadWorkspace(selectedRestaurantId, true);
        await onMenuMutated?.();
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Failed to delete offer', false);
      }
    });
  };

  useEffect(() => {
    const store = activeStoreForActions;
    if (!store) return;
    const savedOverride = deliveryFinancialConfig.restaurantZoneOverrides?.[String(store.id)];
    setZoneDraft({
      restaurantId: store.id,
      zoneName: savedOverride?.zoneName || `${store.area || store.name} Zone`,
      zoneNameBn: savedOverride?.zoneNameBn || `${store.area || store.nameBn} জোন`,
      lat: savedOverride?.lat ?? Number(store.lat) ?? BANGLADESH_AREAS[0].lat,
      lng: savedOverride?.lng ?? Number(store.lng) ?? BANGLADESH_AREAS[0].lng,
      radiusMeters: savedOverride?.radiusMeters ?? 2500,
      deliveryFee: savedOverride?.deliveryFee ?? Number(store.deliveryFee ?? 60),
      isEnabled: savedOverride ? savedOverride.isEnabled : true,
    });
  }, [activeStoreForActions?.id, deliveryFinancialConfig.restaurantZoneOverrides]);

  const handleSaveOwnDeliveryZone = async () => {
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    setSavingZone(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        zoneOverride: RestaurantZoneOverride;
        deliveryFinancialConfig: DeliveryFinancialConfig;
      }>('/api/vendor/delivery-zone', {
        method: 'PATCH',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          zoneName: zoneDraft.zoneName.trim() || `${targetRest.area || targetRest.name} Zone`,
          zoneNameBn: zoneDraft.zoneNameBn.trim() || zoneDraft.zoneName.trim() || `${targetRest.area} জোন`,
          lat: zoneDraft.lat,
          lng: zoneDraft.lng,
          radiusMeters: Math.max(300, Math.min(15000, Math.round(zoneDraft.radiusMeters))),
          deliveryFee: Math.max(0, Math.min(1000, Math.round(zoneDraft.deliveryFee))),
          isEnabled: zoneDraft.isEnabled,
        }),
      });
      setDeliveryFinancialConfig(mergeDeliveryFinancialConfig(res.deliveryFinancialConfig));
      showNotice(
        lang === 'bn'
          ? `${targetRest.nameBn}-এর ডেলিভারি জোন ম্যাপে সফলভাবে সংরক্ষিত হয়েছে!`
          : `Saved custom delivery zone for ${targetRest.name}!`,
        true
      );
      await loadWorkspace(selectedRestaurantId, true);
      await onMenuMutated?.();
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Failed to save restaurant delivery zone', false);
    } finally {
      setSavingZone(false);
    }
  };

  const handleToggleOpen = async () => {
    if (!restaurant) return;
    await withBusy('toggle-open', async () => {
      try {
        await apiFetch('/api/vendor/restaurant', {
          method: 'PATCH',
          body: JSON.stringify({
            restaurantId: restaurant.id,
            isOpen: !restaurant.isOpen,
          }),
        });
        await loadWorkspace(selectedRestaurantId, true);
        await onMenuMutated?.();
      } catch (err: unknown) {
        showNotice(err instanceof Error ? err.message : 'Could not update kitchen status', false);
      }
    });
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRest = activeStoreForActions;
    if (!targetRest) return;
    try {
      await apiFetch('/api/vendor/payouts', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: targetRest.id,
          amount: Number(payoutAmt) || 500,
        }),
      });
      showNotice(lang === 'bn' ? 'পেআউট অনুরোধ পাঠানো হয়েছে।' : 'Payout request submitted.', true);
      await loadWorkspace(selectedRestaurantId);
    } catch (err: unknown) {
      showNotice(err instanceof Error ? err.message : 'Payout request failed', false);
    }
  };

  // Filtered Orders for Orders & Dispatch tab
  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((ord) => {
      if (orderFilter === 'pending' && ord.status !== 'confirmed' && ord.status !== 'accepted') {
        return false;
      }
      if (orderFilter === 'preparing' && ord.status !== 'preparing') return false;
      if (orderFilter === 'ready' && ord.status !== 'ready') return false;
      if (
        orderFilter === 'dispatched' &&
        ord.status !== 'rider_assigned' &&
        ord.status !== 'picked_up' &&
        ord.status !== 'on_the_way'
      ) {
        return false;
      }
      if (orderFilter === 'delivered' && ord.status !== 'delivered') return false;
      if (orderFilter === 'cancelled' && ord.status !== 'cancelled') return false;
      if (!q) return true;
      return (
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q) ||
        ord.deliveryArea.toLowerCase().includes(q) ||
        (ord.restaurantName || '').toLowerCase().includes(q) ||
        (ord.riderName || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  // Order KPI counts
  const pendingOrdersCount = orders.filter((o) =>
    ['confirmed', 'accepted', 'preparing', 'ready'].includes(o.status)
  ).length;
  const activeDeliveryCount = orders.filter((o) =>
    ['rider_assigned', 'picked_up', 'on_the_way'].includes(o.status)
  ).length;

  // Filtered Menu Items & Stock counts
  const stockStats = useMemo(() => {
    const total = menuItems.length;
    const inStock = menuItems.filter(
      (m) => m.inStock && (m.stockQuantity === null || m.stockQuantity === undefined || m.stockQuantity > 0)
    ).length;
    const lowStock = menuItems.filter((m) =>
      isProductLowStock(m.inStock, m.stockQuantity, m.stockUnit)
    ).length;
    const outOfStock = menuItems.filter((m) => !m.inStock || m.stockQuantity === 0).length;
    const hidden = menuItems.filter(
      (m) => !m.isAvailable || m.isVisibleOnStorefront === false
    ).length;
    return { total, inStock, lowStock, outOfStock, hidden };
  }, [menuItems]);

  const filteredMenuItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      const isOut = !item.inStock || item.stockQuantity === 0;
      if (stockFilter === 'in_stock' && isOut) return false;
      if (stockFilter === 'low_stock' && !isProductLowStock(item.inStock, item.stockQuantity, item.stockUnit)) {
        return false;
      }
      if (stockFilter === 'out_of_stock' && !isOut) return false;
      if (stockUnitFilter !== 'all') {
        const resolved = inferProductPackMeta(item.name, item.stockUnit, item.unitMeasure).stockUnit;
        if (resolved !== stockUnitFilter) return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameBn.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.restaurantName || '').toLowerCase().includes(q)
      );
    });
  }, [menuItems, menuSearch, stockFilter, stockUnitFilter]);

  const pendingRiderAppsCount = riderApps.filter((a) => a.status === 'pending').length;
  const ownRiders = useMemo(
    () => availableRiders.filter((r) => r.isOwnRider),
    [availableRiders]
  );

  const vendorLiveMapState = useMemo(
    () =>
      resolveVendorLiveMapState({
        orders,
        riders: availableRiders,
        liveCoordsByRiderUid: liveRiderCoordsByUid,
        selectedOrderId: trackedOrderIdForMap,
        selectedRiderId: editingRiderAreaId,
        activeStore: activeStoreForActions,
        stores: allRestaurants,
      }),
    [
      orders,
      availableRiders,
      liveRiderCoordsByUid,
      trackedOrderIdForMap,
      editingRiderAreaId,
      activeStoreForActions,
      allRestaurants,
    ]
  );

  // Messages scoped to active message restaurant
  const activeMsgStoreId =
    selectedRestaurantId === -1 ? msgStoreId || restaurant?.id || 0 : restaurant?.id || 0;
  const visibleMessages = useMemo(
    () =>
      activeMsgStoreId > 0
        ? messages.filter((m) => m.restaurantId === activeMsgStoreId)
        : messages,
    [messages, activeMsgStoreId]
  );

  const totalGross = ledger.reduce((s, l) => s + l.grossAmount, 0);
  const totalNet = ledger.reduce((s, l) => s + l.netRestaurantAmount, 0);
  const analytics = useMemo(
    () => buildVendorAnalytics(orders, ledger, menuItems),
    [orders, ledger, menuItems]
  );
  const activeTrendSeries =
    trendRange === 'daily' ? analytics.dailySeries : analytics.monthlySeries;
  const topChartItems = analytics.topSellingItems.slice(0, 6).map((item) => ({
    ...item,
    shortName:
      (lang === 'bn' ? item.nameBn : item.name).length > 18
        ? `${(lang === 'bn' ? item.nameBn : item.name).slice(0, 17)}…`
        : lang === 'bn'
        ? item.nameBn
        : item.name,
  }));

  const shopOverviewStats = useMemo(
    () =>
      buildShopPartnerDashboardStats({
        store: activeStoreForActions || restaurant,
        menuItems,
        orders,
        ledger,
        payouts,
        unreadMessages,
      }),
    [activeStoreForActions, restaurant, menuItems, orders, ledger, payouts, unreadMessages]
  );

  const navItems: Array<{
    id: VendorTab;
    labelBn: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'pink' | 'amber';
  }> = [
    {
      id: 'overview',
      labelBn: isShopWorkspace ? 'শপ ড্যাশবোর্ড' : 'ড্যাশবোর্ড ওভারভিউ',
      labelEn: isShopWorkspace ? 'Shop Dashboard' : 'Dashboard Overview',
      icon: LayoutDashboard,
    },
    {
      id: 'orders',
      labelBn: 'অর্ডার ও ডিসপ্যাচ',
      labelEn: 'Orders & Dispatch',
      icon: ClipboardList,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
      badgeTone: 'pink',
    },
    {
      id: 'menu',
      labelBn: 'পণ্য ও স্টক এডিট',
      labelEn: 'Products & Stock',
      icon: Utensils,
      badge: stockStats.outOfStock > 0 ? stockStats.outOfStock : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'offers',
      labelBn: 'অফার ও কুপন',
      labelEn: 'Offers & Coupons',
      icon: Tag,
      badge:
        vendorCoupons.filter((c) => c.isActive).length + ((restaurant?.discountPct ?? 0) > 0 ? 1 : 0) > 0
          ? vendorCoupons.filter((c) => c.isActive).length + ((restaurant?.discountPct ?? 0) > 0 ? 1 : 0)
          : undefined,
      badgeTone: 'pink',
    },
    {
      id: 'riders',
      labelBn: 'ডেলিভারি ম্যান ও রাইডার জব',
      labelEn: 'Delivery Men & Rider Jobs',
      icon: Briefcase,
      badge: pendingRiderAppsCount > 0 ? pendingRiderAppsCount : undefined,
      badgeTone: 'pink',
    },
    {
      id: 'rider-zones',
      labelBn: 'মাই রাইডার জোন',
      labelEn: 'My Rider Zone',
      icon: MapPin,
      badge: ownRiders.length > 0 ? ownRiders.length : undefined,
      badgeTone: 'pink',
    },
    {
      id: 'messages',
      labelBn: 'অ্যাডমিন যোগাযোগ',
      labelEn: 'Contact Admin',
      icon: MessageSquare,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
      badgeTone: 'pink',
    },
    {
      id: 'analytics',
      labelBn: 'বিক্রয় অ্যানালিটিক্স',
      labelEn: 'Analytics',
      icon: BarChart3,
    },
    {
      id: 'earnings',
      labelBn: 'আয় ও পেআউট',
      labelEn: 'Earnings & Payouts',
      icon: Wallet,
    },
    {
      id: 'settings',
      labelBn: 'স্টোর সেটিংস',
      labelEn: 'Store Settings',
      icon: Settings,
    },
    {
      id: 'guide',
      labelBn: 'ওনার গাইড (EN/বাংলা)',
      labelEn: 'Owner Guide (EN/বাংলা)',
      icon: BookOpen,
    },
  ];

  const renderMyRiderZoneEditor = (fullSection = false) => {
    if (ownRiders.length === 0) return null;
    const editingRider = ownRiders.find((r) => r.id === editingRiderAreaId) || ownRiders[0];
    const activeSavedArea =
      editingRider.assignedArea ||
      deliveryFinancialConfig.riderAssignedAreas?.[editingRider.uid] ||
      null;
    const activeDraftForMap =
      editingRiderAreaId === editingRider.id
        ? riderAreaDraft
        : {
            areaName:
              activeSavedArea?.areaName ||
              editingRider.zone ||
              activeStoreForActions?.area ||
              'Delivery Area',
            areaNameBn:
              activeSavedArea?.areaNameBn ||
              activeSavedArea?.areaName ||
              editingRider.zone ||
              'ডেলিভারি এলাকা',
            lat:
              activeSavedArea?.lat ??
              (Number(editingRider.currentLat) ||
                Number(activeStoreForActions?.lat) ||
                BANGLADESH_AREAS[0].lat),
            lng:
              activeSavedArea?.lng ??
              (Number(editingRider.currentLng) ||
                Number(activeStoreForActions?.lng) ||
                BANGLADESH_AREAS[0].lng),
            radiusMeters: activeSavedArea?.radiusMeters ?? 2000,
          };
    const draftConfig = mergeDeliveryFinancialConfig({
      ...deliveryFinancialConfig,
      riderAssignedAreas: {
        ...(deliveryFinancialConfig.riderAssignedAreas || {}),
        [editingRider.uid]: {
          riderUid: editingRider.uid,
          areaName: activeDraftForMap.areaName,
          areaNameBn: activeDraftForMap.areaNameBn,
          lat: activeDraftForMap.lat,
          lng: activeDraftForMap.lng,
          radiusMeters: activeDraftForMap.radiusMeters,
        },
      },
    });
    const overlay = buildRiderAssignedAreaOverlay(editingRider, draftConfig);
    const storeZoneOverlay = activeStoreForActions
      ? buildRestaurantZoneMapOverlay(
          activeStoreForActions,
          deliveryFinancialConfig.restaurantZoneOverrides?.[activeStoreForActions.id]
        )
      : null;
    const matchedPresetZone = ownerZoneOverlays.find(
      (z) =>
        `${z.zoneCode} — ${z.zoneName}`.toLowerCase() ===
          activeDraftForMap.areaName.trim().toLowerCase() ||
        z.zoneName.toLowerCase() === activeDraftForMap.areaName.trim().toLowerCase() ||
        z.zoneCode.toLowerCase() === activeDraftForMap.areaName.trim().toLowerCase()
    );
    const applyZoneSelectionToDraft = (
      zoneName: string,
      zoneNameBn: string,
      lat: number,
      lng: number,
      radiusMeters: number
    ) => {
      setEditingRiderAreaId(editingRider.id);
      setRiderAreaDraft({
        areaName: zoneName,
        areaNameBn: zoneNameBn,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        radiusMeters: Math.max(500, Math.min(10000, radiusMeters)),
      });
    };
    const mapZonesList = [
      ...ownerZoneOverlays.filter((z) => z.zoneCode !== overlay.zoneCode),
      overlay,
    ];
    const hasUnsavedChanges =
      !activeSavedArea ||
      activeSavedArea.areaName !== activeDraftForMap.areaName ||
      Math.abs(activeSavedArea.lat - activeDraftForMap.lat) > 0.0001 ||
      Math.abs(activeSavedArea.lng - activeDraftForMap.lng) > 0.0001 ||
      Math.round(activeSavedArea.radiusMeters) !== Math.round(activeDraftForMap.radiusMeters);

    return (
      <div
        data-testid="vendor-rider-area-editor"
        className={`rounded-2xl border border-[#E21B70]/35 bg-[#FFF9FB] space-y-3 ${
          fullSection ? 'p-5' : 'p-4'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#E21B70]">
              {lang === 'bn'
                ? 'মাই রাইডার জোন ম্যাপ · জোন সিলেক্ট ও এডিট'
                : 'My Rider Zone Map · Select & Edit Zone'}
            </p>
            <h4 className="font-bold text-sm text-[#2E3138]">
              {editingRider.fullName} —{' '}
              {lang === 'bn' ? activeDraftForMap.areaNameBn : activeDraftForMap.areaName}
            </h4>
            <p className="text-[11px] text-neutral-500">
              {lang === 'bn'
                ? 'ম্যাপের যেকোনো জোন ব্যাজে ক্লিক করুন, ড্রপডাউন থেকে জোন সিলেক্ট করুন, অথবা গোলাপি পিন টেনে নিজস্ব রাইডারের জোন এডিট করুন (শুধু ওই রাইডার দেখতে পারবে)।'
                : 'Pick a delivery zone from the selector, tap any zone badge on the map, or click/drag the pink pin to edit this rider zone (visible only to this rider).'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeStoreForActions && (
              <button
                type="button"
                onClick={() => {
                  setEditingRiderAreaId(editingRider.id);
                  setRiderAreaDraft({
                    ...activeDraftForMap,
                    lat: Number(activeStoreForActions.lat) || activeDraftForMap.lat,
                    lng: Number(activeStoreForActions.lng) || activeDraftForMap.lng,
                  });
                }}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-[11px] font-semibold text-neutral-700"
              >
                {lang === 'bn' ? 'রেস্টুরেন্ট পিনে আনুন' : 'Center on Store'}
              </button>
            )}
          </div>
        </div>

        {ownRiders.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-neutral-600 mr-1">
              {lang === 'bn' ? 'রাইডার নির্বাচন:' : 'My Rider:'}
            </span>
            {ownRiders.map((r) => (
              <button
                key={r.uid}
                type="button"
                onClick={() => openOwnRiderAreaEditor(r)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  r.id === editingRider.id
                    ? 'bg-[#E21B70] text-white border-[#E21B70]'
                    : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                }`}
              >
                {r.fullName}
              </button>
            ))}
          </div>
        )}

        <DhakaMapPicker
          mapsApiKey={mapsApiKey}
          lang={lang}
          center={{
            lat: activeDraftForMap.lat,
            lng: activeDraftForMap.lng,
          }}
          markerLabel={`${editingRider.fullName} — ${activeDraftForMap.areaName}`}
          pinType="user"
          userName={editingRider.fullName}
          {...(() => {
            const editingRiderActiveOrder =
              orders.find(
                (o) =>
                  o.riderUid === editingRider.uid &&
                  !['delivered', 'cancelled'].includes(o.status)
              ) || null;
            const liveOverride = liveRiderCoordsByUid[editingRider.uid];
            const liveLat =
              liveOverride && Number.isFinite(liveOverride.lat)
                ? liveOverride.lat
                : Number(editingRider.currentLat) ||
                  Number(activeStoreForActions?.lat) ||
                  activeDraftForMap.lat;
            const liveLng =
              liveOverride && Number.isFinite(liveOverride.lng)
                ? liveOverride.lng
                : Number(editingRider.currentLng) ||
                  Number(activeStoreForActions?.lng) ||
                  activeDraftForMap.lng;
            const targetPoint = editingRiderActiveOrder
              ? editingRiderActiveOrder.status === 'rider_assigned' && activeStoreForActions
                ? { lat: activeStoreForActions.lat, lng: activeStoreForActions.lng }
                : {
                    lat: editingRiderActiveOrder.deliveryLat,
                    lng: editingRiderActiveOrder.deliveryLng,
                  }
              : activeStoreForActions
              ? { lat: activeStoreForActions.lat, lng: activeStoreForActions.lng }
              : undefined;
            return {
              riderPoint: {
                lat: liveLat,
                lng: liveLng,
                label: `${editingRider.fullName} (${
                  editingRiderActiveOrder
                    ? 'Live'
                    : editingRider.isAvailable
                    ? 'Online'
                    : 'Offline'
                })`,
              },
              riderTarget: targetPoint,
              riderVehicleType: editingRider.vehicleType,
              animateRiderVehicle: true,
              cruiseRiderAlongRoute:
                Boolean(editingRiderActiveOrder) &&
                shouldCruiseRiderAlongRoute(editingRiderActiveOrder?.status),
              trackingStatus:
                editingRiderActiveOrder?.status ||
                (editingRider.isAvailable ? 'ready' : 'confirmed'),
            };
          })()}
          extraRiders={ownRiders
            .filter((r) => r.id !== editingRider.id)
            .map((r) => {
              const live = liveRiderCoordsByUid[r.uid];
              return {
                id: r.id,
                label: r.fullName,
                lat:
                  (live && Number.isFinite(live.lat) ? live.lat : Number(r.currentLat)) ||
                  r.assignedArea?.lat ||
                  Number(activeStoreForActions?.lat) ||
                  BANGLADESH_AREAS[0].lat,
                lng:
                  (live && Number.isFinite(live.lng) ? live.lng : Number(r.currentLng)) ||
                  r.assignedArea?.lng ||
                  Number(activeStoreForActions?.lng) ||
                  BANGLADESH_AREAS[0].lng,
                isAvailable: r.isAvailable,
                selected: false,
              };
            })}
          onSelectRiderPin={(id) => {
            const target = ownRiders.find((r) => r.id === id);
            if (target) openOwnRiderAreaEditor(target);
          }}
          riderZones={mapZonesList}
          showRiderZones
          selectedZoneCode={overlay.zoneCode}
          editableZoneCode={overlay.zoneCode}
          onSelectZoneOverlay={(z) => {
            if (z.zoneCode === overlay.zoneCode) return;
            const label = `${z.zoneCode} — ${z.zoneName}`;
            applyZoneSelectionToDraft(
              label,
              `${z.zoneCode} — ${z.zoneNameBn}`,
              z.lat,
              z.lng,
              z.radiusMeters || 2000
            );
          }}
          onMoveEditableZone={({ lat, lng }) => {
            setEditingRiderAreaId(editingRider.id);
            setRiderAreaDraft({
              ...activeDraftForMap,
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
            });
          }}
          onSelectLocation={(loc) => {
            setEditingRiderAreaId(editingRider.id);
            setRiderAreaDraft({
              ...activeDraftForMap,
              lat: Number(loc.lat.toFixed(6)),
              lng: Number(loc.lng.toFixed(6)),
              ...(loc.areaName
                ? {
                    areaName: loc.areaName,
                    areaNameBn: loc.areaName,
                  }
                : {}),
            });
          }}
          disableInteractiveOriginLine
          hidePositioningControls
          fitMode="dhaka_zones"
          interactive
          heightClass={fullSection ? 'h-[360px]' : 'h-[270px]'}
        />

        {fullSection && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-bold text-neutral-600 mr-1">
              {lang === 'bn' ? 'দ্রুত জোন বাছুন:' : 'Quick Zones:'}
            </span>
            {storeZoneOverlay && (
              <button
                type="button"
                onClick={() =>
                  applyZoneSelectionToDraft(
                    storeZoneOverlay.zoneName,
                    storeZoneOverlay.zoneNameBn,
                    storeZoneOverlay.lat,
                    storeZoneOverlay.lng,
                    storeZoneOverlay.radiusMeters
                  )
                }
                className="px-2.5 py-1 rounded-lg border border-[#E21B70]/35 bg-white hover:bg-[#FFF0F6] text-[#E21B70] font-bold"
              >
                {lang === 'bn' ? 'স্টোর জোন' : 'Store Zone'}
              </button>
            )}
            {ownerZoneOverlays.slice(0, 6).map((z) => {
              const active = matchedPresetZone?.zoneCode === z.zoneCode;
              return (
                <button
                  key={z.zoneCode}
                  type="button"
                  onClick={() =>
                    applyZoneSelectionToDraft(
                      `${z.zoneCode} — ${z.zoneName}`,
                      `${z.zoneCode} — ${z.zoneNameBn}`,
                      z.lat,
                      z.lng,
                      z.radiusMeters || 2000
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                    active
                      ? 'bg-[#2E3138] text-white border-[#2E3138]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                  }`}
                >
                  {lang === 'bn' ? z.zoneNameBn : z.zoneName}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">
              {lang === 'bn' ? 'জোন সিলেক্ট করুন' : 'Select Zone Preset'}
            </label>
            <select
              data-testid="vendor-rider-zone-select"
              value={matchedPresetZone?.zoneCode || ''}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__store__' && storeZoneOverlay) {
                  applyZoneSelectionToDraft(
                    storeZoneOverlay.zoneName,
                    storeZoneOverlay.zoneNameBn,
                    storeZoneOverlay.lat,
                    storeZoneOverlay.lng,
                    storeZoneOverlay.radiusMeters
                  );
                  return;
                }
                const picked = ownerZoneOverlays.find((z) => z.zoneCode === val);
                if (picked) {
                  applyZoneSelectionToDraft(
                    `${picked.zoneCode} — ${picked.zoneName}`,
                    `${picked.zoneCode} — ${picked.zoneNameBn}`,
                    picked.lat,
                    picked.lng,
                    picked.radiusMeters || 2000
                  );
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
            >
              <option value="">
                {lang === 'bn' ? 'ম্যাপ / কাস্টম জোন...' : 'Custom / Map Pin'}
              </option>
              {storeZoneOverlay && (
                <option value="__store__">
                  {lang === 'bn'
                    ? `রেস্টুরেন্ট জোন (${storeZoneOverlay.zoneNameBn})`
                    : `Store Zone (${storeZoneOverlay.zoneName})`}
                </option>
              )}
              {ownerZoneOverlays.map((z) => (
                <option key={z.zoneCode} value={z.zoneCode}>
                  {z.zoneCode} — {lang === 'bn' ? z.zoneNameBn : z.zoneName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">
              {lang === 'bn' ? 'জোন / এরিয়ার নাম' : 'Zone / Area Name'}
            </label>
            <input
              type="text"
              data-testid="vendor-rider-area-name-input"
              value={activeDraftForMap.areaName}
              onChange={(e) => {
                setEditingRiderAreaId(editingRider.id);
                setRiderAreaDraft({
                  ...activeDraftForMap,
                  areaName: e.target.value,
                  areaNameBn: e.target.value,
                });
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">
                {lang === 'bn' ? 'রেডিয়াস' : 'Radius'}
              </label>
              <div className="flex items-center gap-1">
                {[1000, 2000, 3000, 5000].map((presetM) => (
                  <button
                    key={presetM}
                    type="button"
                    onClick={() => {
                      setEditingRiderAreaId(editingRider.id);
                      setRiderAreaDraft({
                        ...activeDraftForMap,
                        radiusMeters: presetM,
                      });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                      Math.round(activeDraftForMap.radiusMeters) === presetM
                        ? 'bg-[#E21B70] text-white border-[#E21B70]'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-[#E21B70]'
                    }`}
                  >
                    {presetM / 1000}km
                  </button>
                ))}
                <span className="font-bold text-[#E21B70] tabular-nums ml-1">
                  {(activeDraftForMap.radiusMeters / 1000).toFixed(1)} km
                </span>
              </div>
            </div>
            <input
              type="range"
              min={500}
              max={10000}
              step={100}
              value={activeDraftForMap.radiusMeters}
              onChange={(e) => {
                setEditingRiderAreaId(editingRider.id);
                setRiderAreaDraft({
                  ...activeDraftForMap,
                  radiusMeters: Number(e.target.value),
                });
              }}
              className="w-full accent-[#E21B70]"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="vendor-save-rider-area-btn"
              disabled={savingRiderArea}
              onClick={() => {
                if (editingRiderAreaId !== editingRider.id) {
                  setEditingRiderAreaId(editingRider.id);
                  setRiderAreaDraft(activeDraftForMap);
                }
                void handleSaveOwnRiderArea(editingRider, activeDraftForMap);
              }}
              className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50 shadow-xs"
            >
              {savingRiderArea
                ? lang === 'bn'
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : lang === 'bn'
                ? 'রাইডার জোন সেভ করুন'
                : 'Save Rider Zone'}
            </button>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                hasUnsavedChanges
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {hasUnsavedChanges
                ? lang === 'bn'
                  ? 'সেভ করা হয়নি — সেভ বাটনে ক্লিক করুন'
                  : 'Unsaved edits — click Save Rider Zone'
                : lang === 'bn'
                ? 'ম্যাপ জোন সেভ করা আছে'
                : 'Saved on Map'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
            GPS: {activeDraftForMap.lat.toFixed(4)}, {activeDraftForMap.lng.toFixed(4)}
          </span>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-44 rounded-2xl bg-white border border-neutral-200 flex items-center justify-center text-sm text-neutral-500">
          {initialStoreType === 'shop' || isShopWorkspace
            ? lang === 'bn'
              ? 'শপ পার্টনার ড্যাশবোর্ড লোড হচ্ছে...'
              : 'Loading Shop Partner Hub...'
            : lang === 'bn'
            ? 'রেস্টুরেন্ট ড্যাশবোর্ড লোড হচ্ছে...'
            : 'Loading Restaurant Partner Hub...'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Top Utility Header */}
      <div className="bg-white rounded-2xl border border-neutral-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700 hover:text-[#E21B70] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'স্টোরফ্রন্ট' : 'Storefront'}</span>
          </button>

          {restaurant && !showOnboarding && (
            <div className="flex items-center gap-2.5">
              {restaurant.logoUrl ? (
                <img
                  src={restaurant.logoUrl}
                  alt={restaurant.name}
                  className="w-9 h-9 rounded-lg object-cover border border-neutral-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-bold text-[#2E3138] leading-tight">
                    {isAllStoresView
                      ? lang === 'bn'
                        ? `সকল নিজস্ব স্টোর (${allRestaurants.length})`
                        : `All My Stores & Shops (${allRestaurants.length})`
                      : lang === 'bn'
                      ? restaurant.nameBn
                      : restaurant.name}
                  </h1>
                  <span
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      restaurant.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {restaurant.status}
                  </span>
                  {normalizeStoreType(restaurant.storeType) === 'shop' && (
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70]">
                      {lang === 'bn' ? 'শপ' : 'Shop'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500">
                  {restaurant.area} · {restaurant.cuisine} · Commission {restaurant.commissionRate}%
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {restaurant && !showOnboarding && allRestaurants.length > 1 && (
            <select
              value={selectedRestaurantId ?? restaurant.id}
              onChange={(e) => setSelectedRestaurantId(Number(e.target.value))}
              aria-label="Switch Restaurant Branch"
              className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-semibold text-[#2E3138] max-w-[230px]"
            >
              <option value={-1}>
                {isSuperAdmin
                  ? lang === 'bn'
                    ? `সকল স্টোর (${allRestaurants.length})`
                    : `All My Stores (${allRestaurants.length})`
                  : lang === 'bn'
                  ? `সকল শাখা (${allRestaurants.length})`
                  : `All My Branches (${allRestaurants.length})`}
              </option>
              {allRestaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'bn' ? r.nameBn : r.name}
                </option>
              ))}
            </select>
          )}

          {restaurant && !showOnboarding && !isAllStoresView && (
            <button
              type="button"
              disabled={Boolean(busyActions['toggle-open'])}
              onClick={handleToggleOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-60 ${
                restaurant.isOpen
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              }`}
            >
              {busyActions['toggle-open'] && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {restaurant.isOpen
                  ? isShopWorkspace
                    ? lang === 'bn'
                      ? 'শপ খোলা'
                      : 'Shop Open'
                    : lang === 'bn'
                    ? 'কিচেন খোলা'
                    : 'Kitchen Open'
                  : isShopWorkspace
                  ? lang === 'bn'
                    ? 'শপ বন্ধ'
                    : 'Shop Paused'
                  : lang === 'bn'
                  ? 'কিচেন বন্ধ'
                  : 'Kitchen Paused'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !orderSoundEnabled;
              setOrderSoundEnabled(next);
              if (next) {
                void playOrderAlertChime('new_order', { force: true });
                showNotice(
                  lang === 'bn'
                    ? 'অর্ডার সাউন্ড চালু হয়েছে।'
                    : 'Order alert chime enabled.',
                  true
                );
              } else {
                showNotice(lang === 'bn' ? 'অর্ডার সাউন্ড মিউট হয়েছে।' : 'Order sound muted.', true);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
              orderSoundEnabled
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-neutral-100 text-neutral-600 border-neutral-200'
            }`}
          >
            {orderSoundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-neutral-500" />
            )}
            <span className="hidden sm:inline">
              {orderSoundEnabled
                ? lang === 'bn'
                  ? 'সাউন্ড চালু'
                  : 'Sound On'
                : lang === 'bn'
                ? 'সাউন্ড বন্ধ'
                : 'Muted'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => loadWorkspace(selectedRestaurantId, false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700"
            title={lang === 'bn' ? 'রিফ্রেশ করুন' : 'Refresh workspace'}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'রিফ্রেশ' : 'Sync'}</span>
          </button>

          {restaurant && (
            <button
              type="button"
              data-testid="vendor-header-contact-admin-btn"
              onClick={() => {
                setShowOnboarding(false);
                setTab('messages');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                tab === 'messages' && !showOnboarding
                  ? 'bg-[#E21B70] text-white border-[#E21B70]'
                  : 'bg-[#FFF0F6] text-[#E21B70] border-[#E21B70]/30 hover:bg-[#FFE4EF]'
              }`}
              title={lang === 'bn' ? 'অ্যাডমিনের সাথে যোগাযোগ করুন' : 'Contact Platform Admin'}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'অ্যাডমিন যোগাযোগ' : 'Contact Admin'}</span>
              {unreadMessages > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-bold tabular-nums ${
                    tab === 'messages' && !showOnboarding
                      ? 'bg-white/25 text-white'
                      : 'bg-[#E21B70] text-white'
                  }`}
                >
                  {unreadMessages}
                </span>
              )}
            </button>
          )}

          {restaurant && (
            <button
              type="button"
              onClick={openAddBranchModal}
              className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'শাখা যোগ করুন' : 'Add Branch'}</span>
            </button>
          )}

          {restaurant && isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setShowOnboarding((v) => !v);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#FFF0F6] border border-[#E21B70]/30 text-xs font-semibold text-[#E21B70] hover:bg-[#FFE4EF] inline-flex items-center gap-1"
            >
              {showOnboarding ? (
                <span>{lang === 'bn' ? 'ড্যাশবোর্ডে ফিরুন' : 'Back to Hub'}</span>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন স্টোর' : 'Add Store'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-2 ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-black/5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showOnboarding || !restaurant ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 max-w-3xl mx-auto space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E21B70]">
              {isShopOnboarding
                ? lang === 'bn'
                  ? 'দোকান / শপ পার্টনার অনবোর্ডিং'
                  : 'Shop / Dokan Partner Onboarding'
                : lang === 'bn'
                ? 'রেস্টুরেন্ট ও শপ পার্টনার অনবোর্ডিং'
                : 'Multi-Vendor Onboarding'}
            </p>
            <h2 className="text-2xl font-bold text-[#2E3138] mt-1">
              {isShopOnboarding
                ? lang === 'bn'
                  ? 'Foodron BD-তে আপনার শপ / দোকান যুক্ত করুন'
                  : 'Launch Your Shop on Foodron BD'
                : lang === 'bn'
                ? 'Foodron BD-তে আপনার রেস্টুরেন্ট যুক্ত করুন'
                : 'Launch Your Restaurant on Foodron BD'}
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              {isShopOnboarding
                ? lang === 'bn'
                  ? 'একই নিয়মে ট্রেড লাইসেন্স ও এনআইডি তথ্য দিয়ে সুপারমার্কেট, কাঁচাবাজার বা ফার্মেসি শপ খুলুন।'
                  : 'Register your Supermarket, Kacha Bazar, Fruit Store, or Pharmacy under the same partner rules.'
                : lang === 'bn'
                ? 'ট্রেড লাইসেন্স ও এনআইডি তথ্য দিয়ে আবেদন করুন। অনুমোদনের পর সরাসরি অর্ডার নিন।'
                : 'Complete business verification, store coordinates, and payout setup.'}
            </p>
          </div>

          {!isShopOnboarding && VENDOR_ONBOARDING_GUIDE.guideVideo && (
            <PartnerVideoGuideCard
              video={VENDOR_ONBOARDING_GUIDE.guideVideo}
              appLang={lang}
              variant="collapsible"
              testId="vendor-onboarding-video-guide"
            />
          )}

          <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
            {[
              {
                id: 1 as const,
                label: isShopOnboarding
                  ? lang === 'bn'
                    ? '১. শপ তথ্য'
                    : '1. Shop Profile'
                  : lang === 'bn'
                  ? '১. রেস্টুরেন্ট তথ্য'
                  : '1. Business Profile',
              },
              {
                id: 2 as const,
                label: lang === 'bn' ? '২. ঠিকানা ও ম্যাপ পিন' : '2. Location & Delivery',
              },
              { id: 3 as const, label: lang === 'bn' ? '৩. লাইসেন্স ও পেআউট' : '3. KYC & Payouts' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToOnboardingStep(s.id)}
                className={`py-2.5 px-3 rounded-xl border text-center ${
                  step === s.id
                    ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                    : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {(() => {
            const pCheck = validateBangladeshPhone(phone);
            const eCheck = evaluateEmailGuide(email, lang, true);
            const nCheck = validateBangladeshNid(nidNumber, { required: true });
            const tlCheck = validateBangladeshTradeLicense(tradeLicense);
            const step1Error =
              restName.trim() && restName.trim().length < 2
                ? lang === 'bn'
                  ? 'স্টোরের নাম কমপক্ষে ২ অক্ষর লিখুন।'
                  : 'Store name must be at least 2 characters.'
                : ownerName.trim() && ownerName.trim().length < 2
                ? lang === 'bn'
                  ? 'মালিকের নাম কমপক্ষে ২ অক্ষর লিখুন।'
                  : 'Owner name must be at least 2 characters.'
                : undefined;
            const step2Error =
              phone.trim() && pCheck.valid === false
                ? pCheck.reason
                : eCheck.tone === 'error' || eCheck.tone === 'warning'
                ? eCheck.fixHint || eCheck.message
                : undefined;
            const step3Error =
              tradeLicense.trim() && tlCheck.valid === false
                ? tlCheck.reason
                : nidNumber.trim() && nCheck.valid === false
                ? nCheck.reason
                : undefined;
            const vendorSteps: StepGuideItem[] = [
              {
                id: 'v-step-1',
                stepNumber: 1,
                title: lang === 'bn' ? 'ব্যবসার ও মালিকের তথ্য' : 'Business & Owner Info',
                hint: lang === 'bn' ? 'স্টোরের ধরন, নাম, ধরন ও লোগো দিন।' : 'Pick store type, enter name, cuisine & owner.',
                status: step1Error
                  ? 'error'
                  : restName.trim().length >= 2 && ownerName.trim().length >= 2
                  ? 'done'
                  : step === 1
                  ? 'active'
                  : 'pending',
                errorMessage: step1Error,
              },
              {
                id: 'v-step-2',
                stepNumber: 2,
                title: lang === 'bn' ? 'ঠিকানা, ম্যাপ ও ফোন' : 'Location, Pin & Contact',
                hint: lang === 'bn' ? 'সঠিক এলাকা, ম্যাপ পিন, ফোন ও ইমেইল দিন।' : 'Set area, map pin, valid phone & email.',
                status: step2Error
                  ? 'error'
                  : address.trim().length >= 5 && pCheck.valid && eCheck.tone === 'valid'
                  ? 'done'
                  : step === 2
                  ? 'active'
                  : 'pending',
                errorMessage: step2Error,
              },
              {
                id: 'v-step-3',
                stepNumber: 3,
                title: lang === 'bn' ? 'লাইসেন্স, NID ও পেআউট' : 'KYC, NID & Payout',
                hint: lang === 'bn' ? 'ট্রেড লাইসেন্স, NID ও bKash/ব্যাংক দিয়ে জমা দিন।' : 'Verify trade license, NID & payout account.',
                status: step3Error
                  ? 'error'
                  : tlCheck.valid && nCheck.valid && payoutAccount.trim().length >= 8
                  ? 'done'
                  : step === 3
                  ? 'active'
                  : 'pending',
                errorMessage: step3Error,
              },
            ];
            return (
              <StepGuideSidebar
                compact
                title={lang === 'bn' ? 'পার্টনার আবেদন গাইড' : 'Partner Onboarding Guide'}
                subtitle={
                  lang === 'bn'
                    ? 'প্রতিটি ঘরে মাউস রাখলে লাইভ সহায়তা নোট দেখাবে'
                    : 'Hover or focus any field for dynamic tips'
                }
                steps={vendorSteps}
                lang={lang}
              />
            );
          })()}

          <form onSubmit={handleRegisterRestaurant} noValidate className="space-y-4">
            {step === 1 && (
              <div className="space-y-3">
                {/* Store Type Selection (Restaurant vs Shop/Dokandar) */}
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    {lang === 'bn' ? 'স্টোরের ধরন নির্বাচন করুন' : 'Partner Business Type'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="onboarding-store-type-restaurant"
                      aria-pressed={storeType === 'restaurant'}
                      onClick={() => {
                        setStoreType('restaurant');
                        if ((SHOP_CUISINE_PRESETS as readonly string[]).includes(cuisine)) {
                          setCuisine('Bangladeshi');
                        }
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        storeType === 'restaurant'
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#2E3138]'
                          : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                      }`}
                    >
                      <p className="text-xs font-extrabold flex items-center gap-1.5">
                        <Utensils className="w-3.5 h-3.5 text-[#E21B70]" />
                        <span>{lang === 'bn' ? 'রেস্টুরেন্ট / কিচেন' : 'Restaurant / Kitchen'}</span>
                      </p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {lang === 'bn'
                          ? 'বিরিয়ানি, ফাস্ট ফুড, ক্যাফে ও খাবার ডেলিভারি'
                          : 'Cooked meals, biriyani, cafes & takeaways'}
                      </p>
                    </button>
                    <button
                      type="button"
                      data-testid="onboarding-store-type-shop"
                      aria-pressed={storeType === 'shop'}
                      onClick={() => {
                        setStoreType('shop');
                        if ((CUISINE_PRESET_OPTIONS as readonly string[]).includes(cuisine)) {
                          setCuisine('Supermarket');
                        }
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        storeType === 'shop'
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#2E3138]'
                          : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                      }`}
                    >
                      <p className="text-xs font-extrabold flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-[#E21B70]" />
                        <span>{lang === 'bn' ? 'শপ / দোকান / কাঁচাবাজার' : 'Shop / Grocery / Kacha Bazar'}</span>
                      </p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {lang === 'bn'
                          ? 'সুপারমার্কেট, কাঁচাবাজার, ফল, মাছ-মাংস ও ফার্মেসি'
                          : 'Supermarket, Kacha Bazar, fruits, meat & pharmacy'}
                      </p>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'মালিকের নাম' : 'Owner Full Name'}
                    </label>
                    <input
                      required
                      data-testid="onboarding-owner-name-input"
                      value={ownerName}
                      onChange={(e) => {
                        setOwnerName(e.target.value);
                        setOnboardingStepError(null);
                      }}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {isShopOnboarding
                        ? lang === 'bn'
                          ? 'শপ ক্যাটাগরি'
                          : 'Shop Category'
                        : lang === 'bn'
                        ? 'কুইজিন ধরন'
                        : 'Primary Cuisine'}
                    </label>
                    <SelectWithCustom
                      required
                      lang={lang}
                      value={cuisine}
                      onChange={setCuisine}
                      storageKey={isShopOnboarding ? 'shop_categories' : 'cuisines'}
                      ariaLabel={isShopOnboarding ? 'Shop Category' : 'Primary Cuisine'}
                      placeholder={
                        isShopOnboarding
                          ? lang === 'bn'
                            ? 'শপের ধরন লিখুন (যেমন: সুপারশপ, কাঁচাবাজার)'
                            : 'Custom shop category (e.g. Supermarket, Kacha Bazar)'
                          : lang === 'bn'
                          ? 'কাস্টম কুইজিন লিখুন (যেমন: সি-ফুড, মেজবানি)'
                          : 'Custom cuisine (e.g. Seafood, Mezbani, Thai)'
                      }
                      customOptionLabel={
                        isShopOnboarding
                          ? lang === 'bn'
                            ? '+ কাস্টম শপ ক্যাটাগরি...'
                            : '+ Add Custom Category...'
                          : lang === 'bn'
                          ? '+ কাস্টম কুইজিন যোগ...'
                          : '+ Add Custom Cuisine...'
                      }
                      presets={(isShopOnboarding
                        ? SHOP_CUISINE_PRESETS
                        : CUISINE_PRESET_OPTIONS
                      ).map((c) => ({ value: c, label: c }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {isShopOnboarding ? 'Shop Name (English)' : 'Restaurant Name (English)'}
                    </label>
                    <input
                      required
                      data-testid="onboarding-store-name-input"
                      value={restName}
                      onChange={(e) => {
                        setRestName(e.target.value);
                        setOnboardingStepError(null);
                      }}
                      placeholder={
                        isShopOnboarding
                          ? 'e.g. Mohakhali Kacha Bazar Fresh'
                          : 'e.g. Dhaka Heritage Kitchen'
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {isShopOnboarding
                        ? lang === 'bn'
                          ? 'শপ / দোকানের নাম (বাংলা — ঐচ্ছিক)'
                          : 'Shop Name (Bangla — Optional)'
                        : lang === 'bn'
                        ? 'রেস্টুরেন্টের নাম (বাংলা — ঐচ্ছিক)'
                        : 'Restaurant Name (Bangla — Optional)'}
                    </label>
                    <input
                      value={restNameBn}
                      onChange={(e) => {
                        setRestNameBn(e.target.value);
                        setOnboardingStepError(null);
                      }}
                      placeholder={
                        isShopOnboarding
                          ? 'যেমন: মহাখালী কাঁচাবাজার ফ্রেশ'
                          : 'যেমন: ঢাকা হেরিটেজ কিচেন'
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {isShopOnboarding
                      ? lang === 'bn'
                        ? 'শপ বিবরণ (ঐচ্ছিক)'
                        : 'Shop Description (Optional)'
                      : lang === 'bn'
                      ? 'রেস্টুরেন্ট বিবরণ (ঐচ্ছিক)'
                      : 'Short Description (Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      isShopOnboarding
                        ? 'Fresh vegetables, daily groceries, fruits & essentials delivered fast'
                        : 'Authentic charcoal kababs, biriyani & Bengali platters'
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {isShopOnboarding
                        ? lang === 'bn'
                          ? 'শপ লোগো (ঐচ্ছিক)'
                          : 'Shop Logo (Optional)'
                        : lang === 'bn'
                        ? 'রেস্টুরেন্ট লোগো (ঐচ্ছিক)'
                        : 'Restaurant Logo (Optional)'}
                    </label>
                    <div className="flex items-center gap-2">
                      {regLogoUrl && (
                        <img
                          src={regLogoUrl}
                          alt="Logo preview"
                          className="w-9 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
                        />
                      )}
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-xs font-semibold shrink-0">
                        <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                        <span>{uploadingImage ? 'Uploading...' : 'Upload Logo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) uploadProductPhoto(f, (url) => setRegLogoUrl(url));
                          }}
                        />
                      </label>
                      <input
                        type="text"
                        value={regLogoUrl}
                        onChange={(e) => setRegLogoUrl(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 min-w-0 px-2.5 py-2 text-xs border border-neutral-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'কভার ছবি (ঐচ্ছিক)' : 'Cover Image (Optional)'}
                    </label>
                    <div className="flex items-center gap-2">
                      {regCoverUrl && (
                        <img
                          src={regCoverUrl}
                          alt="Cover preview"
                          className="w-12 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
                        />
                      )}
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-xs font-semibold shrink-0">
                        <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                        <span>{uploadingImage ? 'Uploading...' : 'Upload Cover'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) uploadProductPhoto(f, (url) => setRegCoverUrl(url));
                          }}
                        />
                      </label>
                      <input
                        type="text"
                        value={regCoverUrl}
                        onChange={(e) => setRegCoverUrl(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 min-w-0 px-2.5 py-2 text-xs border border-neutral-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                {onboardingStepError && (
                  <div
                    role="alert"
                    data-testid="onboarding-step-error"
                    className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{onboardingStepError}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    data-testid="onboarding-next-step2-btn"
                    onClick={() => goToOnboardingStep(2)}
                    className="px-5 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                  >
                    {lang === 'bn' ? 'পরবর্তী ধাপ: ঠিকানা' : 'Next: Location'} →
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn'
                        ? 'এলাকা নির্বাচন (শুধুমাত্র ঢাকা সিটি + কাস্টম)'
                        : 'Area (Dhaka City Only + Custom Area)'}
                    </label>
                    <SelectWithCustom
                      required
                      lang={lang}
                      value={area}
                      onChange={setArea}
                      storageKey="bd_areas"
                      ariaLabel="Restaurant city or area"
                      placeholder={
                        lang === 'bn'
                          ? 'ঢাকার এলাকার নাম লিখুন (যেমন: রামপুরা, ধানমন্ডি)'
                          : 'Type Dhaka area (e.g. Rampura, Dhanmondi)'
                      }
                      customOptionLabel={
                        lang === 'bn'
                          ? '+ ঢাকার কাস্টম এলাকা যোগ করুন...'
                          : '+ Add Custom Dhaka Area...'
                      }
                      presets={getBangladeshAreaSelectPresets(lang)}
                      onSelectPreset={(val) => {
                        const found = BANGLADESH_AREAS.find((a) => a.name === val);
                        if (found) {
                          setCoords({ lat: found.lat, lng: found.lng });
                          const formatted = formatResolvedMapAddress({
                            areaName: found.name,
                            lat: found.lat,
                            lng: found.lng,
                          });
                          if (formatted) setAddress(formatted);
                        }
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        {isShopOnboarding
                          ? lang === 'bn'
                            ? 'বিস্তারিত শপ / দোকানের ঠিকানা'
                            : 'Full Shop Address'
                          : lang === 'bn'
                          ? 'বিস্তারিত কিচেন ঠিকানা'
                          : 'Full Kitchen Address'}
                      </label>
                      <button
                        type="button"
                        data-testid="onboarding-fill-area-address-btn"
                        onClick={() => {
                          setAddress(`${area}, Dhaka, Bangladesh`);
                          setOnboardingStepError(null);
                        }}
                        className="text-[11px] font-bold text-[#E21B70] hover:underline"
                      >
                        {lang === 'bn' ? 'এলাকার ঠিকানা বসান' : 'Use Selected Area'}
                      </button>
                    </div>
                    <input
                      required
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        setOnboardingStepError(null);
                      }}
                      placeholder={`Road 12, House 8, ${area}, Bangladesh`}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'ডেলিভারি মডেল' : 'Delivery Fulfillment Mode'}
                    </label>
                    <select
                      value={deliveryMode}
                      onChange={(e) => setDeliveryMode(e.target.value as DeliveryMode)}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                    >
                      <option value="platform">Foodron BD Riders (Platform Fleet)</option>
                      <option value="third_party">Pathao Courier Integration</option>
                      <option value="restaurant">Restaurant Own Fleet</option>
                    </select>
                  </div>
                </div>

                <DhakaMapPicker
                  mapsApiKey={mapsApiKey}
                  lang={lang}
                  center={coords}
                  markerLabel={restName || area}
                  pinType="vendor"
                  restaurantName={restName}
                  interactive
                  heightClass="h-[200px]"
                  onSelectLocation={(c) => {
                    setCoords({ lat: c.lat, lng: c.lng });
                    if (c.areaName) setArea(c.areaName);
                    const formatted = formatResolvedMapAddress({
                      displayName: c.displayName,
                      areaName: c.areaName,
                      lat: c.lat,
                      lng: c.lng,
                    });
                    if (formatted) setAddress(formatted);
                  }}
                />

                {onboardingStepError && (
                  <div
                    role="alert"
                    data-testid="onboarding-step-error"
                    className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{onboardingStepError}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={() => goToOnboardingStep(1)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold"
                  >
                    ← {lang === 'bn' ? 'পূর্ববর্তী' : 'Back'}
                  </button>
                  <button
                    type="button"
                    data-testid="onboarding-next-step3-btn"
                    onClick={() => goToOnboardingStep(3)}
                    className="px-5 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                  >
                    {lang === 'bn' ? 'পরবর্তী: লাইসেন্স ও পেআউট' : 'Next: KYC & Payouts'} →
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'বিজনেস ফোন' : 'Business Phone'}
                    </label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={`w-full px-3 py-2 text-sm border rounded-lg ${
                        phone.trim() && !validateBangladeshPhone(phone).valid
                          ? 'border-red-400 bg-red-50/40'
                          : 'border-neutral-200'
                      }`}
                    />
                    {phone.trim() && (() => {
                      const res = validateBangladeshPhone(phone);
                      return res.valid === false ? (
                        <p className="text-[11px] text-red-600 mt-1">{res.reason}</p>
                      ) : null;
                    })()}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'ব্যবসায়িক ইমেইল' : 'Business Email'}
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'ট্রেড লাইসেন্স নম্বর' : 'Trade License Number'}
                    </label>
                    <input
                      required
                      value={tradeLicense}
                      onChange={(e) => setTradeLicense(e.target.value)}
                      placeholder="e.g. TRAD/DSCC/2026-8841"
                      className={`w-full px-3 py-2 text-sm border rounded-lg ${
                        tradeLicense.trim() && !validateBangladeshTradeLicense(tradeLicense).valid
                          ? 'border-red-400 bg-red-50/40'
                          : 'border-neutral-200'
                      }`}
                    />
                    {tradeLicense.trim() && (() => {
                      const res = validateBangladeshTradeLicense(tradeLicense);
                      return res.valid === false ? (
                        <p className="text-[11px] text-red-600 mt-1">{res.reason}</p>
                      ) : null;
                    })()}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'মালিকের এনআইডি (NID)' : 'Owner NID Number'}
                    </label>
                    <input
                      required
                      value={nidNumber}
                      onChange={(e) => setNidNumber(e.target.value)}
                      placeholder="10, 13, or 17 digit NID"
                      className={`w-full px-3 py-2 text-sm border rounded-lg ${
                        nidNumber.trim() && !validateBangladeshNid(nidNumber, { required: true }).valid
                          ? 'border-red-400 bg-red-50/40'
                          : 'border-neutral-200'
                      }`}
                    />
                    {nidNumber.trim() && (() => {
                      const res = validateBangladeshNid(nidNumber, { required: true });
                      return res.valid === false ? (
                        <p className="text-[11px] text-red-600 mt-1">{res.reason}</p>
                      ) : null;
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'পেআউট মাধ্যম' : 'Payout Method'}
                    </label>
                    <SelectWithCustom
                      required
                      lang={lang}
                      value={payoutMethod}
                      onChange={setPayoutMethod}
                      storageKey="payout_methods"
                      ariaLabel="Payout method"
                      placeholder={
                        lang === 'bn'
                          ? 'কাস্টম পেআউট মাধ্যম (যেমন: Rocket / Upay)'
                          : 'Custom payout method (e.g. Upay / Cellfin)'
                      }
                      customOptionLabel={
                        lang === 'bn' ? '+ কাস্টম পেআউট মাধ্যম যোগ...' : '+ Add Custom Payout Method...'
                      }
                      presets={[
                        { value: 'bkash', label: 'bKash Merchant / Personal' },
                        { value: 'nagad', label: 'Nagad Merchant' },
                        { value: 'rocket', label: 'Rocket Mobile Banking' },
                        { value: 'bank', label: 'Bank Account (BEFTN)' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'অ্যাকাউন্ট নম্বর' : 'Payout Account Number'}
                    </label>
                    <input
                      required
                      value={payoutAccount}
                      onChange={(e) => setPayoutAccount(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 text-emerald-900">
                    <p className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        {restName || (isShopOnboarding ? 'New Shop' : 'New Restaurant')} · {cuisine}
                      </span>
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      {area} — {address || (lang === 'bn' ? 'ঠিকানা দিন' : 'Address needed')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToOnboardingStep(1)}
                    className="text-[11px] font-bold text-[#E21B70] hover:underline"
                  >
                    {lang === 'bn' ? 'তথ্য এডিট করুন' : 'Edit Profile'}
                  </button>
                </div>

                {onboardingStepError && (
                  <div
                    role="alert"
                    data-testid="onboarding-step-error"
                    className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{onboardingStepError}</span>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => goToOnboardingStep(2)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold"
                  >
                    ← {lang === 'bn' ? 'পূর্ববর্তী' : 'Back'}
                  </button>
                  <button
                    type="submit"
                    data-testid="onboarding-submit-btn"
                    disabled={submittingReg}
                    className="px-6 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {submittingReg
                      ? lang === 'bn'
                        ? 'আবেদন জমা হচ্ছে...'
                        : 'Submitting...'
                      : isShopOnboarding
                      ? lang === 'bn'
                        ? 'শপ পার্টনার আবেদন জমা দিন'
                        : 'Submit Shop Partner Application'
                      : lang === 'bn'
                      ? 'আবেদন জমা দিন'
                      : 'Submit Partner Application'}
                  </button>
                </div>
              </div>
            )}
          </form>

          <div
            data-testid="vendor-onboarding-contact-admin"
            className="rounded-2xl border border-[#E21B70]/25 bg-[#FFF0F6]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#2E3138] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? 'অনুমোদন বা সেটআপে সহায়তা প্রয়োজন? সরাসরি অ্যাডমিনের সাথে যোগাযোগ করুন'
                    : 'Need Help or Store Approval? Contact Platform Admin Directly'}
                </span>
              </p>
              <p className="text-[11px] text-neutral-600">
                {lang === 'bn'
                  ? 'যেকোনো রেস্টুরেন্ট বা শপ পার্টনার আবেদন, ডকুমেন্ট ভেরিফিকেশন বা মেনু সেটআপে অ্যাডমিন টিম সরাসরি সাহায্য করে।'
                  : 'All restaurants and shops can reach Platform Admin for approval updates, verification, or setup help.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {restaurant && (
                <button
                  type="button"
                  onClick={() => {
                    setShowOnboarding(false);
                    setTab('messages');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লাইভ চ্যাট' : 'Live Admin Chat'}</span>
                </button>
              )}
              <a
                href="tel:+8801712345678"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold text-[#2E3138]"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>+8801712345678</span>
              </a>
              <a
                href={buildWhatsAppSupportUrl(
                  '8801712345678',
                  `Hello Foodron BD Admin! Partner inquiry from ${user.fullName || user.email}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-xs font-semibold text-emerald-800"
              >
                <span>WhatsApp</span>
              </a>
              <a
                href={buildMessengerUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-xs font-semibold text-sky-800"
              >
                <span>Messenger</span>
              </a>
              <a
                href={`mailto:${PRIMARY_SUPER_ADMIN_EMAIL}?subject=${encodeURIComponent(
                  'Foodron BD Partner Support'
                )}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold text-neutral-700"
              >
                <Mail className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>Email</span>
              </a>
            </div>
          </div>
        </div>
      ) : (
        <>
          {liveNewOrderAlert && (
            <div
              role="status"
              data-testid="vendor-live-order-alert"
              className="rounded-2xl bg-[#FFF0F6] border border-[#E21B70]/40 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#E21B70] text-white flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#2E3138]">
                    {lang === 'bn'
                      ? `নতুন অর্ডার এসেছে! ${liveNewOrderAlert.orderNumber}`
                      : `New Order Arrived! ${liveNewOrderAlert.orderNumber}`}
                  </p>
                  <p className="text-xs text-neutral-600 tabular-nums">
                    {liveNewOrderAlert.customerName}
                    {liveNewOrderAlert.totalAmount > 0
                      ? ` · ${formatBdt(liveNewOrderAlert.totalAmount, lang)}`
                      : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTab('orders');
                    setLiveNewOrderAlert(null);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-bold hover:bg-[#C4135E]"
                >
                  {lang === 'bn' ? 'অর্ডার দেখুন ও ডিসপ্যাচ করুন' : 'View & Dispatch Order'}
                </button>
                <button
                  type="button"
                  onClick={() => setLiveNewOrderAlert(null)}
                  aria-label="Dismiss new order alert"
                  className="p-2 rounded-lg text-neutral-500 hover:bg-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Main SaaS 240px Sidebar + Workspace Shell */}
          <div className="flex flex-col lg:flex-row gap-5 items-start">
            {/* Desktop 240px Left Workspace Sidebar */}
            <aside className="hidden lg:flex lg:w-[216px] xl:w-[240px] shrink-0 flex-col gap-3 sticky top-4 self-start max-h-[calc(100vh-32px)] overflow-y-auto sidebar-thin-scroll">
              <div className="bg-white rounded-2xl border border-neutral-200 p-3 space-y-1">
                <p className="px-2.5 pt-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  {isShopWorkspace
                    ? lang === 'bn'
                      ? 'শপ ওয়ার্কস্পেস'
                      : 'Shop Hub'
                    : lang === 'bn'
                    ? 'স্টোর ওয়ার্কস্পেস'
                    : 'Store & Shop Hub'}
                </p>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`vendor-nav-${item.id}`}
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#E21B70] text-white'
                          : 'text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          {lang === 'bn' ? item.labelBn : item.labelEn}
                        </span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                            active
                              ? 'bg-white/20 text-white'
                              : item.badgeTone === 'amber'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-pink-100 text-[#E21B70]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="bg-white rounded-2xl border border-neutral-200 p-3.5 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-700 font-bold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn' ? 'ওনার আইসোলেশন সক্রিয়' : 'Owner Isolation Active'}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  {isShopWorkspace
                    ? lang === 'bn'
                      ? 'আপনি শুধুমাত্র আপনার নিজের শপের অর্ডার, প্রোডাক্ট স্টক, রাইডার নিয়োগ ও অ্যাডমিন মেসেজ দেখতে ও পরিচালনা করতে পারবেন।'
                      : 'Orders, product inventory, rider dispatch, job posts, and admin messages are strictly scoped to your owned shop(s).'
                    : lang === 'bn'
                    ? 'আপনি শুধুমাত্র আপনার নিজের রেস্টুরেন্টের অর্ডার, স্টক, রাইডার নিয়োগ ও অ্যাডমিন মেসেজ দেখতে ও পরিচালনা করতে পারবেন।'
                    : 'Orders, product stock, rider dispatch, job posts, and admin messages are strictly scoped to your owned restaurant(s).'}
                </p>
              </div>
            </aside>

            {/* Mobile Compact Tab Strip */}
            <div className="lg:hidden w-full overflow-x-auto pb-1">
              <div className="inline-flex gap-1.5 min-w-full">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`vendor-mobile-nav-${item.id}`}
                      onClick={() => selectTab(item.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap ${
                        active
                          ? 'bg-[#E21B70] text-white border-[#E21B70]'
                          : 'bg-white text-neutral-700 border-neutral-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                      {item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-bold tabular-nums ${
                            active ? 'bg-white/20 text-white' : 'bg-pink-100 text-[#E21B70]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Workspace Content */}
            <main className="flex-1 min-w-0 w-full space-y-5">
              {/* Multi-Store Selector Banner if All Stores is active */}
              {isAllStoresView && (
                <div className="bg-white rounded-xl border border-neutral-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-neutral-600">
                    {lang === 'bn'
                      ? 'একাধিক স্টোরের ডেটা একসাথে দেখছেন। নতুন পণ্য/জব বা সেটিংসের জন্য লক্ষ্য স্টোর নির্বাচন করুন:'
                      : 'Viewing combined data across all your stores. Target store for adding items, jobs, or settings:'}
                  </span>
                  <select
                    value={activeStoreForActions?.id || ''}
                    onChange={(e) => setTargetStoreId(Number(e.target.value))}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-neutral-50 font-semibold text-[#2E3138]"
                  >
                    {allRestaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {lang === 'bn' ? r.nameBn : r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Bilingual Owner User Guide Banner (shown on new store creation or until dismissed) */}
              {(() => {
                const storageKey = getGuideStorageKey('vendor', user?.uid);
                let storedDismissed = false;
                try {
                  storedDismissed = localStorage.getItem(storageKey) === '1';
                } catch {
                  storedDismissed = false;
                }
                const showBanner =
                  tab !== 'guide' &&
                  shouldAutoShowOnboardingGuide({
                    role: 'vendor',
                    hasActiveAccount: Boolean(restaurant),
                    justRegistered: justRegisteredVendor,
                    dismissedInStorage: guideBannerDismissed || storedDismissed,
                  });
                if (!showBanner) return null;
                return (
                  <OnboardingGuidePanel
                    role="vendor"
                    appLang={lang}
                    variant="banner"
                    storeType={isShopWorkspace ? 'shop' : 'restaurant'}
                    justCreatedAccount={justRegisteredVendor}
                    onOpenFullGuide={() => {
                      selectTab('guide');
                      setJustRegisteredVendor(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onDismissBanner={() => {
                      setJustRegisteredVendor(false);
                      setGuideBannerDismissed(true);
                      try {
                        localStorage.setItem(storageKey, '1');
                      } catch {
                        // ignore storage errors
                      }
                    }}
                  />
                );
              })()}

              {restaurant && restaurant.status === 'pending' && (
                <div
                  data-testid="vendor-pending-approval-banner"
                  className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-amber-900">
                      {isShopWorkspace
                        ? lang === 'bn'
                          ? 'আপনার শপ অ্যাকাউন্ট অনুমোদনের অপেক্ষায় আছে'
                          : 'Your Shop Partner Account is Pending Admin Approval'
                        : lang === 'bn'
                        ? 'আপনার পার্টনার অ্যাকাউন্ট অনুমোদনের অপেক্ষায় আছে'
                        : 'Your Partner Account is Pending Admin Approval'}
                    </p>
                    <p className="text-[11px] text-amber-800">
                      {isShopWorkspace
                        ? lang === 'bn'
                          ? 'অনুমোদনের আগেই আপনি শপের পণ্য ও স্টক যোগ করতে পারেন এবং দ্রুত অনুমোদনের জন্য অ্যাডমিনকে মেসেজ পাঠাতে পারেন।'
                          : 'While awaiting approval, you can add your Shop products & stock or contact Admin directly for fast review.'
                        : lang === 'bn'
                        ? 'অনুমোদনের আগেই আপনি মেনু যোগ করতে পারেন বা অ্যাডমিনের সাথে যোগাযোগ করতে পারেন।'
                        : 'While awaiting approval, you can set up your menu or message Admin directly.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTab('menu')}
                      className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                    >
                      {isShopWorkspace
                        ? lang === 'bn'
                          ? 'শপের পণ্য যোগ করুন'
                          : 'Add Shop Products'
                        : lang === 'bn'
                        ? 'মেনু যোগ করুন'
                        : 'Add Menu Items'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('messages')}
                      className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-semibold"
                    >
                      {lang === 'bn' ? 'অ্যাডমিনের সাথে যোগাযোগ' : 'Contact Admin'}
                    </button>
                  </div>
                </div>
              )}

              {/* ---------------- TAB 0: SHOP / PARTNER DASHBOARD OVERVIEW ---------------- */}
              {tab === 'overview' && (
                <ShopPartnerOverview
                  lang={lang}
                  summary={shopOverviewStats}
                  menuItems={menuItems}
                  trendRange={trendRange}
                  trendSeries={activeTrendSeries}
                  busyActions={busyActions}
                  isAllStoresView={isAllStoresView}
                  onChangeTrendRange={setTrendRange}
                  onToggleStoreOpen={handleToggleOpen}
                  onNavigateTab={(nextTab) => selectTab(nextTab)}
                  onQuickAddProduct={() => {
                    selectTab('menu');
                    setShowAddProductPanel(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOrderAction={(orderId, nextStatus) => handleOrderStatus(orderId, nextStatus)}
                  onRestockItem={(item) => handleSetItemStock(item, true)}
                />
              )}

              {/* ---------------- TAB 1: ORDERS & DISPATCH ---------------- */}
              {tab === 'orders' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 tabular-nums">
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'আপনার মোট অর্ডার' : 'My Total Orders'}
                      </p>
                      <p className="text-2xl font-bold text-[#2E3138] mt-1">{orders.length}</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {isShopWorkspace
                          ? lang === 'bn'
                            ? 'প্যাকিং / অপেক্ষমাণ'
                            : 'Pending / Packing'
                          : lang === 'bn'
                          ? 'প্রস্তুতি / অপেক্ষমাণ'
                          : 'Pending / Kitchen'}
                      </p>
                      <p className="text-2xl font-bold text-[#E21B70] mt-1">
                        {pendingOrdersCount}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'ডেলিভারির পথে' : 'Out for Delivery'}
                      </p>
                      <p className="text-2xl font-bold text-blue-700 mt-1">
                        {activeDeliveryCount}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {isShopWorkspace
                          ? lang === 'bn'
                            ? 'নিট শপ আয়'
                            : 'Net Shop Earnings'
                          : lang === 'bn'
                          ? 'নিট রেস্টুরেন্ট আয়'
                          : 'Net Vendor Earnings'}
                      </p>
                      <p className="text-2xl font-bold text-emerald-700 mt-1">
                        {formatBdt(totalNet, lang)}
                      </p>
                    </div>
                  </div>

                  {/* Filter + Search Bar */}
                  <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'all' as const, en: 'All', bn: 'সব' },
                        { id: 'pending' as const, en: 'New / Accepted', bn: 'নতুন / গৃহীত' },
                        { id: 'preparing' as const, en: 'Preparing', bn: 'রান্না চলছে' },
                        { id: 'ready' as const, en: 'Ready', bn: 'প্রস্তুত' },
                        { id: 'dispatched' as const, en: 'Rider Assigned', bn: 'রাইডার পথে' },
                        { id: 'delivered' as const, en: 'Delivered', bn: 'সম্পন্ন' },
                        { id: 'cancelled' as const, en: 'Cancelled', bn: 'বাতিল' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setOrderFilter(f.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            orderFilter === f.id
                              ? 'bg-[#2E3138] text-white'
                              : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                          }`}
                        >
                          {lang === 'bn' ? f.bn : f.en}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder={
                          lang === 'bn'
                            ? 'অর্ডার #, কাস্টমার বা এলাকা খুঁজুন...'
                            : 'Search order #, customer, area...'
                        }
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
                      />
                    </div>
                  </div>

                  {/* Live Rider Movement & Delivery Map */}
                  {vendorLiveMapState.center &&
                    (vendorLiveMapState.riderPoint ||
                      vendorLiveMapState.trackableOrders.length > 0) && (
                      <section
                        data-testid="vendor-live-delivery-map-section"
                        className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
                              <Navigation className="w-4 h-4 text-[#E21B70]" />
                              <span>
                                {lang === 'bn'
                                  ? 'লাইভ রাইডার মুভমেন্ট ও ডেলিভারি ম্যাপ'
                                  : 'Live Rider Movement & Delivery Map'}
                              </span>
                            </h2>
                            {vendorLiveMapState.animateRiderVehicle && (
                              <span
                                data-testid="vendor-live-direction-pill"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                <span>
                                  {(() => {
                                    if (!ownerMapTelemetry) {
                                      return vendorLiveMapState.cruiseAlongRoute
                                        ? lang === 'bn'
                                          ? 'লাইভ চলছে'
                                          : 'Moving Live'
                                        : lang === 'bn'
                                        ? 'রাইডার অনলাইন'
                                        : 'Rider Ready';
                                    }
                                    const dir = getCompassDirectionMeta(
                                      ownerMapTelemetry.bearingDeg
                                    );
                                    return ownerMapTelemetry.isMoving
                                      ? lang === 'bn'
                                        ? `${dir.arrow} ${dir.labelBn} চলছে`
                                        : `${dir.arrow} Moving ${dir.code}`
                                      : lang === 'bn'
                                      ? `${dir.arrow} প্রস্তুত (${dir.code})`
                                      : `${dir.arrow} Ready (${dir.code})`;
                                  })()}
                                </span>
                              </span>
                            )}
                          </div>

                          {vendorLiveMapState.focusedOrder && (
                            <span className="text-xs font-semibold text-neutral-600 tabular-nums">
                              #{vendorLiveMapState.focusedOrder.orderNumber} ·{' '}
                              {vendorLiveMapState.focusedOrder.riderName ||
                                vendorLiveMapState.focusedRider?.fullName ||
                                (lang === 'bn' ? 'ডেলিভারি চলছে' : 'Active Delivery')}{' '}
                              → {vendorLiveMapState.focusedOrder.customerName}
                            </span>
                          )}
                        </div>

                        {vendorLiveMapState.trackableOrders.length > 1 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {vendorLiveMapState.trackableOrders.slice(0, 6).map((ord) => {
                              const active =
                                vendorLiveMapState.focusedOrder?.id === ord.id;
                              return (
                                <button
                                  key={ord.id}
                                  type="button"
                                  onClick={() => setTrackedOrderIdForMap(ord.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                    active
                                      ? 'bg-[#E21B70] text-white border-[#E21B70]'
                                      : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                                  }`}
                                >
                                  #{ord.orderNumber}
                                  {ord.riderName ? ` · ${ord.riderName}` : ''}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <DhakaMapPicker
                          mapsApiKey={mapsApiKey}
                          lang={lang}
                          center={vendorLiveMapState.center}
                          markerLabel={vendorLiveMapState.markerLabel}
                          pinType={vendorLiveMapState.pinType}
                          userName={vendorLiveMapState.userName}
                          restaurantName={vendorLiveMapState.restaurantName}
                          secondaryPoint={vendorLiveMapState.secondaryPoint}
                          riderPoint={vendorLiveMapState.riderPoint}
                          riderTarget={vendorLiveMapState.riderTarget}
                          riderVehicleType={vendorLiveMapState.riderVehicleType}
                          animateRiderVehicle={vendorLiveMapState.animateRiderVehicle}
                          cruiseRiderAlongRoute={vendorLiveMapState.cruiseAlongRoute}
                          trackingStatus={vendorLiveMapState.trackingStatus}
                          onVehicleProgressChange={setOwnerMapTelemetry}
                          extraRiders={vendorLiveMapState.extraRiders}
                          showTraffic
                          showDirectionsSummary={Boolean(vendorLiveMapState.focusedOrder)}
                          heightClass="h-[260px] sm:h-[290px]"
                        />
                      </section>
                    )}

                  {/* Orders List */}
                  {filteredOrders.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center text-sm text-neutral-500">
                      {orders.length === 0
                        ? lang === 'bn'
                          ? 'আপনার রেস্টুরেন্টে এখনও কোনো অর্ডার আসেনি।'
                          : 'No orders received for your restaurant yet.'
                        : lang === 'bn'
                        ? 'ফিল্টারের সাথে কোনো অর্ডার মেলেনি।'
                        : 'No orders match your current search or filter.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredOrders.map((ord) => {
                        const isPostDeliveryBkash =
                          ord.paymentSplitMode === 'pay_after_delivery_bkash';
                        const isPrepaidLocked =
                          !isPostDeliveryBkash &&
                          ord.paymentMethod !== 'cod' &&
                          ord.paymentStatus !== 'paid' &&
                          ord.status !== 'cancelled';
                        const isPrepaidVerified =
                          ord.paymentMethod !== 'cod' && ord.paymentStatus === 'paid';
                        const onlineFoodAmount =
                          typeof ord.onlineFoodPaidAmount === 'number' && ord.onlineFoodPaidAmount > 0
                            ? ord.onlineFoodPaidAmount
                            : ord.paymentMethod === 'cod'
                            ? 0
                            : Math.max(0, ord.totalAmount - ord.deliveryFee);
                        const cashToRiderAmount =
                          ord.paymentSplitMode === 'full_online' || isPostDeliveryBkash
                            ? 0
                            : typeof ord.cashDueToRider === 'number'
                            ? ord.cashDueToRider
                            : ord.paymentMethod === 'cod'
                            ? ord.totalAmount
                            : ord.deliveryFee;
                        const isSelfDelivery = ord.deliveryMode === 'restaurant';
                        const canDispatch =
                          !isSelfDelivery &&
                          ord.status !== 'delivered' &&
                          ord.status !== 'cancelled';
                        const selectedRiderUid =
                          riderSelectionByOrder[ord.id] ?? ord.riderUid ?? '';
                        return (
                          <div
                            key={ord.id}
                            data-testid={`vendor-order-card-${ord.id}`}
                            className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0 flex-1">
                                <p className="text-xs font-mono-nums text-neutral-500">
                                  {ord.restaurantName ? `${ord.restaurantName} · ` : ''}
                                  <strong className="text-[#2E3138]">{ord.orderNumber}</strong> ·{' '}
                                  {ord.customerName} ({ord.customerPhone}) ·{' '}
                                  {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                                </p>
                                <p className="font-bold text-sm text-[#2E3138]">
                                  {ord.itemsSnapshotJson
                                    .map(
                                      (i) =>
                                        `${i.quantity}x ${lang === 'bn' ? i.nameBn : i.name}`
                                    )
                                    .join(', ')}
                                </p>
                                {ord.scheduledFor && (
                                  <p
                                    data-testid={`vendor-scheduled-badge-${ord.id}`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold"
                                  >
                                    <Clock className="w-3 h-3 shrink-0" />
                                    <span>
                                      {lang === 'bn' ? 'প্রি-অর্ডার:' : 'Scheduled:'}{' '}
                                      {formatScheduledDeliveryLabel(ord.scheduledFor, lang)}
                                    </span>
                                  </p>
                                )}
                                {ord.itemsSnapshotJson.some((i) => i.specialInstructions?.trim()) && (
                                  <div
                                    data-testid={`vendor-order-item-notes-${ord.id}`}
                                    className="flex flex-wrap gap-1.5 pt-0.5"
                                  >
                                    {ord.itemsSnapshotJson
                                      .filter((i) => i.specialInstructions?.trim())
                                      .map((i, noteIdx) => (
                                        <span
                                          key={`${i.foodItemId}-note-${noteIdx}`}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium"
                                        >
                                          <strong className="font-bold">
                                            {lang === 'bn' ? i.nameBn : i.name}:
                                          </strong>
                                          <span>{i.specialInstructions?.trim()}</span>
                                        </span>
                                      ))}
                                  </div>
                                )}
                                <p className="text-xs text-neutral-600 flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span>
                                    {ord.deliveryArea} — {ord.deliveryAddress}
                                  </span>
                                </p>
                                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                                  {isPrepaidVerified && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                                      <ShieldCheck className="w-3 h-3" />
                                      <span>
                                        {lang === 'bn'
                                          ? `অনলাইন খাবার পেমেন্ট যাচাইকৃত (${formatBdt(onlineFoodAmount, lang)})`
                                          : `Online Food Verified (${formatBdt(onlineFoodAmount, lang)})`}
                                      </span>
                                    </span>
                                  )}
                                  {isPrepaidLocked && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 font-semibold">
                                      <span>
                                        {lang === 'bn'
                                          ? `প্রিপেইড পেমেন্ট বাকি (${formatBdt(onlineFoodAmount, lang)}) — প্রসেসিং লকড`
                                          : `Prepaid Pending (${formatBdt(onlineFoodAmount, lang)}) — Locked`}
                                      </span>
                                    </span>
                                  )}
                                  {isPostDeliveryBkash && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-800 font-semibold">
                                      <span>
                                        {lang === 'bn'
                                          ? 'নিজস্ব ডেলিভারি · ডেলিভারির পর কাস্টমার বিকাশ করবে'
                                          : 'Self-Delivery · bKash Payment After Delivery'}
                                      </span>
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium tabular-nums">
                                    {lang === 'bn'
                                      ? `রাইডারকে ক্যাশ (ডেলিভারি): ${formatBdt(cashToRiderAmount, lang)}`
                                      : `Cash to Rider (Delivery): ${formatBdt(cashToRiderAmount, lang)}`}
                                  </span>
                                </div>
                              </div>

                              <div className="text-right tabular-nums shrink-0">
                                <span
                                  className={`inline-block text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                                    ord.status === 'delivered'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : ord.status === 'cancelled'
                                      ? 'bg-red-50 text-red-700'
                                      : 'bg-[#FFF0F6] text-[#E21B70]'
                                  }`}
                                >
                                  {ord.status.replace(/_/g, ' ')}
                                </span>
                                <p className="text-xs font-bold text-[#2E3138] mt-1">
                                  Total: {formatBdt(ord.totalAmount, lang)}
                                </p>
                                <p className="text-[11px] text-emerald-700 font-semibold">
                                  Net: {formatBdt(ord.restaurantEarnings, lang)}
                                </p>
                              </div>
                            </div>

                            {isPrepaidLocked && (
                              <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                                {lang === 'bn'
                                  ? 'অনলাইনে খাবারের মূল্য পরিশোধ ও যাচাই না হওয়া পর্যন্ত অর্ডার গ্রহণ, রান্না বা রাইডার ডিসপ্যাচ করা যাবে না।'
                                  : 'Online food payment must be verified before kitchen preparation or rider dispatch can proceed.'}
                              </div>
                            )}

                            {/* Action Bar: Kitchen Steps + Rider Assignment + Live Track */}
                            <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {ord.status === 'confirmed' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={
                                        isPrepaidLocked ||
                                        Boolean(busyActions[`order-${ord.id}-accepted`]) ||
                                        Boolean(busyActions[`order-${ord.id}-cancelled`])
                                      }
                                      onClick={() => handleOrderStatus(ord.id, 'accepted')}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      {busyActions[`order-${ord.id}-accepted`] && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      )}
                                      <span>{lang === 'bn' ? 'অর্ডার গ্রহণ করুন' : 'Accept Order'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        Boolean(busyActions[`order-${ord.id}-accepted`]) ||
                                        Boolean(busyActions[`order-${ord.id}-cancelled`])
                                      }
                                      onClick={() => handleOrderStatus(ord.id, 'cancelled')}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold disabled:opacity-50"
                                    >
                                      {busyActions[`order-${ord.id}-cancelled`] && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      )}
                                      <span>{lang === 'bn' ? 'বাতিল' : 'Reject'}</span>
                                    </button>
                                  </>
                                )}
                                {ord.status === 'accepted' && (
                                  <button
                                    type="button"
                                    disabled={isPrepaidLocked || Boolean(busyActions[`order-${ord.id}-preparing`])}
                                    onClick={() => handleOrderStatus(ord.id, 'preparing')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E3138] hover:bg-black text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {busyActions[`order-${ord.id}-preparing`] && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    <span>
                                      {isShopWorkspace
                                        ? lang === 'bn'
                                          ? 'প্যাকিং শুরু করুন'
                                          : 'Start Packing'
                                        : lang === 'bn'
                                        ? 'রান্না শুরু করুন'
                                        : 'Start Preparing'}
                                    </span>
                                  </button>
                                )}
                                {isSelfDelivery &&
                                  (ord.status === 'accepted' ||
                                    ord.status === 'preparing' ||
                                    ord.status === 'ready') && (
                                    <button
                                      type="button"
                                      disabled={
                                        isPrepaidLocked ||
                                        Boolean(busyActions[`order-${ord.id}-on_the_way`])
                                      }
                                      onClick={() => handleOrderStatus(ord.id, 'on_the_way')}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                                    >
                                      {busyActions[`order-${ord.id}-on_the_way`] && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      )}
                                      <span>
                                        {lang === 'bn'
                                          ? 'নিজস্ব রাইডারে ডেলিভারিতে বের হয়েছে'
                                          : 'Out for Self-Delivery'}
                                      </span>
                                    </button>
                                  )}
                                {ord.status === 'preparing' && (
                                  <button
                                    type="button"
                                    disabled={isPrepaidLocked || Boolean(busyActions[`order-${ord.id}-ready`])}
                                    onClick={() => handleOrderStatus(ord.id, 'ready')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {busyActions[`order-${ord.id}-ready`] && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    <span>{lang === 'bn' ? 'পিকআপের জন্য প্রস্তুত' : 'Mark Ready'}</span>
                                  </button>
                                )}
                                {(ord.status === 'ready' ||
                                  ord.status === 'rider_assigned' ||
                                  ord.status === 'picked_up' ||
                                  ord.status === 'on_the_way' ||
                                  (isSelfDelivery && ord.status === 'accepted')) && (
                                  <button
                                    type="button"
                                    disabled={isPrepaidLocked || Boolean(busyActions[`order-${ord.id}-delivered`])}
                                    onClick={() => handleOrderStatus(ord.id, 'delivered')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {busyActions[`order-${ord.id}-delivered`] && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    <span>
                                      {isPostDeliveryBkash
                                        ? lang === 'bn'
                                          ? 'ডেলিভারি সম্পন্ন (বিকাশ চালু করুন)'
                                          : 'Mark Delivered (Enable bKash)'
                                        : lang === 'bn'
                                        ? 'ডেলিভারি সম্পন্ন'
                                        : 'Mark Delivered'}
                                    </span>
                                  </button>
                                )}

                                {onTrackOrder && (
                                  <button
                                    type="button"
                                    onClick={() => onTrackOrder(ord.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700"
                                  >
                                    <Navigation className="w-3.5 h-3.5 text-[#E21B70]" />
                                    <span>{lang === 'bn' ? 'লাইভ ট্র্যাক' : 'Track Live'}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBarcodeTarget({
                                      title: lang === 'bn' ? `অর্ডার #${ord.orderNumber} বারকোড` : `Order #${ord.orderNumber} Barcode`,
                                      subtitle: lang === 'bn' ? 'কিচেন প্যাকিং ও রাইডার হ্যান্ডওভার স্টিকার' : 'Kitchen parcel & rider handover Code 128 label',
                                      codes: buildOrderBarcodeEntries(ord).map((entry) => ({
                                        id: entry.id,
                                        label: lang === 'bn' ? entry.labelBn : entry.labelEn,
                                        value: entry.value,
                                        caption: lang === 'bn' ? entry.captionBn : entry.captionEn,
                                      })),
                                      metaLines: [
                                        `${ord.restaurantName} · ${ord.customerName}`,
                                        `${ord.deliveryArea} · Total: ${formatBdt(ord.totalAmount, lang)}`,
                                      ],
                                    })
                                  }
                                  aria-label={`Barcode for order ${ord.orderNumber}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] bg-neutral-50"
                                >
                                  <Barcode className="w-3.5 h-3.5 text-[#2E3138]" />
                                  <span>{lang === 'bn' ? 'বারকোড' : 'Barcode'}</span>
                                </button>
                              </div>

                              {/* Rider Dispatch Box */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                {ord.riderName && (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                                    <Truck className="w-3.5 h-3.5" />
                                    <span>{ord.riderName}</span>
                                  </span>
                                )}
                                {canDispatch && (
                                  <>
                                    <select
                                      aria-label={`Assign rider for order ${ord.orderNumber}`}
                                      disabled={isPrepaidLocked}
                                      value={selectedRiderUid}
                                      onChange={(e) =>
                                        setRiderSelectionByOrder((prev) => ({
                                          ...prev,
                                          [ord.id]: e.target.value,
                                        }))
                                      }
                                      className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-[#2E3138] max-w-[200px] disabled:opacity-50"
                                    >
                                      <option value="">
                                        {lang === 'bn' ? '-- রাইডার বাছাই --' : '-- Select Rider --'}
                                      </option>
                                      {availableRiders.map((r) => (
                                        <option key={r.uid} value={r.uid}>
                                          {r.isOwnRider ? '★ [Own] ' : ''}
                                          {r.isAvailable ? '● ' : '○ '}
                                          {r.fullName} ({r.zone}
                                          {r.distanceKm !== null ? ` · ${r.distanceKm}km` : ''})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      disabled={
                                        isPrepaidLocked ||
                                        dispatchingOrderId === ord.id ||
                                        !selectedRiderUid
                                      }
                                      onClick={() =>
                                        handleAssignRider(ord.id, { riderUid: selectedRiderUid })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-[#2E3138] hover:bg-black text-white text-xs font-semibold disabled:opacity-40"
                                    >
                                      {dispatchingOrderId === ord.id
                                        ? '...'
                                        : lang === 'bn'
                                        ? 'রাইডার দিন'
                                        : 'Assign'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isPrepaidLocked || dispatchingOrderId === ord.id}
                                      onClick={() =>
                                        handleAssignRider(ord.id, { autoAssignNearest: true })
                                      }
                                      title={
                                        lang === 'bn'
                                          ? 'সবচেয়ে কাছের অনলাইন রাইডার স্বয়ংক্রিয়ভাবে দিন'
                                          : 'Automatically assign nearest online rider'
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-[#FFF0F6] border border-[#E21B70]/30 text-[#E21B70] hover:bg-[#FFE4EF] text-xs font-semibold disabled:opacity-40"
                                    >
                                      {lang === 'bn' ? 'অটো রাইডার' : 'Auto Nearest'}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------------- TAB 2: PRODUCTS & STOCK EDIT ---------------- */}
              {tab === 'menu' && (
                <div className="space-y-4">
                  {/* Stock KPI Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'মোট পণ্য' : 'Total Products'}
                      </p>
                      <p className="text-2xl font-bold text-[#2E3138] mt-1">{stockStats.total}</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'স্টকে আছে' : 'In Stock'}
                      </p>
                      <p className="text-2xl font-bold text-emerald-700 mt-1">
                        {stockStats.inStock}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'কম স্টক' : 'Low Stock'}
                      </p>
                      <p className="text-2xl font-bold text-amber-600 mt-1">
                        {stockStats.lowStock}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'স্টক আউট' : 'Out of Stock'}
                      </p>
                      <p className="text-2xl font-bold text-red-600 mt-1">
                        {stockStats.outOfStock}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4 col-span-2 sm:col-span-1">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'লুকানো / বন্ধ' : 'Unavailable'}
                      </p>
                      <p className="text-2xl font-bold text-neutral-600 mt-1">
                        {stockStats.hidden}
                      </p>
                    </div>
                  </div>

                  {/* Action & Filter Toolbar */}
                  <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {[
                        { id: 'all' as const, en: 'All Items', bn: 'সব পণ্য' },
                        { id: 'in_stock' as const, en: 'In Stock', bn: 'স্টকে আছে' },
                        { id: 'low_stock' as const, en: 'Low Stock', bn: 'কম স্টক' },
                        { id: 'out_of_stock' as const, en: 'Out of Stock', bn: 'স্টক শেষ' },
                      ].map((sf) => (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => setStockFilter(sf.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            stockFilter === sf.id
                              ? 'bg-[#2E3138] text-white'
                              : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                          }`}
                        >
                          {lang === 'bn' ? sf.bn : sf.en}
                        </button>
                      ))}

                      <select
                        data-testid="vendor-stock-unit-filter"
                        aria-label={lang === 'bn' ? 'ইউনিট অনুযায়ী ফিল্টার' : 'Filter by unit'}
                        value={stockUnitFilter}
                        onChange={(e) => setStockUnitFilter(e.target.value as 'all' | ProductStockUnit)}
                        className="px-2.5 py-1.5 text-xs font-semibold border border-neutral-200 rounded-lg bg-white text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                      >
                        <option value="all">{lang === 'bn' ? 'সব ইউনিট' : 'All Units'}</option>
                        {PRODUCT_STOCK_UNITS.map((u) => (
                          <option key={u.value} value={u.value}>
                            {lang === 'bn' ? u.labelBn : u.labelEn}
                          </option>
                        ))}
                      </select>

                      <div className="relative w-52">
                        <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          value={menuSearch}
                          onChange={(e) => setMenuSearch(e.target.value)}
                          placeholder={
                            isShopWorkspace
                              ? lang === 'bn'
                                ? 'শপ পণ্য খুঁজুন...'
                                : 'Search shop products...'
                              : lang === 'bn'
                              ? 'খাবার খুঁজুন...'
                              : 'Search menu...'
                          }
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:border-[#E21B70]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPosSyncPanel((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-xs font-semibold text-neutral-700"
                      >
                        <Code2 className="w-3.5 h-3.5 text-[#E21B70]" />
                        <span>{lang === 'bn' ? 'POS / API সিঙ্ক' : 'Partner POS API'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddProductPanel((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {showAddProductPanel
                            ? lang === 'bn'
                              ? 'ফর্ম বন্ধ করুন'
                              : 'Hide Form'
                            : isShopWorkspace
                            ? lang === 'bn'
                              ? 'নতুন শপ পণ্য যোগ করুন'
                              : 'Add Shop Product'
                            : lang === 'bn'
                            ? 'নতুন খাবার যোগ করুন'
                            : 'Add Menu Item'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Add Product Panel */}
                  {showAddProductPanel && (
                    <form
                      onSubmit={handleAddFoodItem}
                      className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-1.5">
                          <Plus className="w-4 h-4 text-[#E21B70]" />
                          <span>
                            {isShopWorkspace
                              ? lang === 'bn'
                                ? 'নতুন শপ পণ্য যোগ করুন'
                                : 'Publish New Shop Product'
                              : lang === 'bn'
                              ? 'নতুন খাবার যোগ করুন'
                              : 'Publish New Menu Item'}
                            {activeStoreForActions ? ` · ${activeStoreForActions.name}` : ''}
                          </span>
                        </h2>

                        {/* Free TheMealDB Recipe Quick-Fill (for restaurant kitchens) */}
                        {!isShopWorkspace && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={mealQuery}
                              onChange={(e) => setMealQuery(e.target.value)}
                              placeholder="Recipe idea: biryani..."
                              className="px-2.5 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg w-44"
                            />
                            <button
                              type="button"
                              onClick={handleSearchMeals}
                              disabled={loadingMeals}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FFF0F6] border border-[#E21B70]/25 text-[#E21B70] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{loadingMeals ? '...' : lang === 'bn' ? 'আইডিয়া' : 'Quick-Fill'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {mealResults.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto p-2 rounded-xl bg-neutral-50 border border-neutral-200">
                          {mealResults.map((meal) => (
                            <button
                              key={meal.id}
                              type="button"
                              onClick={() => {
                                setNewName(meal.name);
                                setNewCategory(meal.category || 'Main Course');
                                setNewDesc(meal.instructions);
                              }}
                              className="p-2 rounded-lg bg-white hover:border-[#E21B70] border border-neutral-200 flex items-center gap-2 text-left"
                            >
                              <img
                                src={meal.thumbUrl}
                                alt={meal.name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded object-cover shrink-0 bg-neutral-100"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#2E3138] truncate">
                                  {meal.name}
                                </p>
                                <p className="text-[10px] text-neutral-500 truncate">
                                  {meal.category}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Category
                          </label>
                          <SelectWithCustom
                            required
                            lang={lang}
                            value={newCategory}
                            onChange={setNewCategory}
                            storageKey={isShopWorkspace ? 'shop_product_categories' : 'food_categories'}
                            ariaLabel="Product category"
                            placeholder="Custom category..."
                            customOptionLabel={
                              lang === 'bn' ? '+ কাস্টম ক্যাটাগরি যোগ...' : '+ Add Custom Category...'
                            }
                            presets={(isShopWorkspace
                              ? SHOP_PRODUCT_CATEGORIES
                              : FOOD_CATEGORY_PRESET_OPTIONS
                            ).map((cat) => ({
                              value: cat,
                              label: cat,
                            }))}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {isShopWorkspace ? 'Product Name (English)' : 'Dish Name (English)'}
                          </label>
                          <input
                            required
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder={
                              isShopWorkspace
                                ? 'e.g. Fresh Drinking Water 6 x 2L'
                                : 'e.g. Chicken Dum Biriyani'
                            }
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {isShopWorkspace ? 'পণ্যের নাম (বাংলা)' : 'খাবারের নাম (বাংলা)'}
                          </label>
                          <input
                            required
                            value={newNameBn}
                            onChange={(e) => setNewNameBn(e.target.value)}
                            placeholder={
                              isShopWorkspace
                                ? 'যেমন: ফ্রেশ ড্রিংকিং ওয়াটার (৬ x ২ লিটার)'
                                : 'যেমন: চিকেন দম বিরিয়ানি'
                            }
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Price (BDT ৳)
                          </label>
                          <input
                            required
                            type="number"
                            min="20"
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Offer Price (Optional)
                          </label>
                          <input
                            type="number"
                            min="10"
                            placeholder="e.g. 299"
                            value={newDiscountPrice}
                            onChange={(e) => setNewDiscountPrice(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {isShopWorkspace
                              ? lang === 'bn'
                                ? 'পণ্যের ছবি / URL'
                                : 'Product Photo'
                              : lang === 'bn'
                              ? 'ছবি আপলোড / URL'
                              : 'Dish Photo'}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-xs font-semibold shrink-0">
                              <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                              <span>{uploadingImage ? '...' : 'Upload'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) uploadProductPhoto(file, (url) => setNewImageUrl(url));
                                }}
                              />
                            </label>
                            <input
                              type="text"
                              value={newImageUrl}
                              onChange={(e) => setNewImageUrl(e.target.value)}
                              placeholder="https://..."
                              className="flex-1 min-w-0 px-2.5 py-2 text-xs border border-neutral-200 rounded-lg"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Unit, Pack Size & Stock Quantity Setup */}
                      <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#2E3138]">
                            {lang === 'bn'
                              ? 'ইউনিট ও প্রারম্ভিক স্টক পরিমাণ (কেজি / লিটার / পিস)'
                              : 'Measurement Unit & Opening Stock (kg / liter / pic)'}
                          </p>
                          <div className="flex flex-wrap items-center gap-1">
                            {PRODUCT_STOCK_UNITS.map((u) => (
                              <button
                                key={u.value}
                                type="button"
                                data-testid={`add-unit-pill-${u.value}`}
                                onClick={() => setNewStockUnit(u.value)}
                                className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                                  newStockUnit === u.value
                                    ? 'bg-[#E21B70] text-white border-[#E21B70]'
                                    : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                                }`}
                              >
                                {lang === 'bn' ? u.shortBn : u.shortEn}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'ইউনিট নির্বাচন করুন' : 'Unit Type'}
                            </label>
                            <select
                              data-testid="add-product-stock-unit"
                              value={newStockUnit}
                              onChange={(e) => setNewStockUnit(e.target.value as ProductStockUnit)}
                              className="w-full px-3 py-2 text-xs font-semibold border border-neutral-200 rounded-lg bg-white"
                            >
                              {PRODUCT_STOCK_UNITS.map((u) => (
                                <option key={u.value} value={u.value}>
                                  {lang === 'bn' ? u.labelBn : u.labelEn}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                              {lang === 'bn'
                                ? 'প্রতি প্যাকের পরিমাপ (যেমন: 1, 500, 12)'
                                : 'Pack Size / Weight (e.g. 1, 500, 12)'}
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              data-testid="add-product-unit-measure"
                              value={newUnitMeasure}
                              onChange={(e) => setNewUnitMeasure(e.target.value)}
                              placeholder="e.g. 1"
                              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                              {lang === 'bn'
                                ? 'মোট স্টক পরিমাণ (খালি রাখলে আনলিমিটেড)'
                                : 'Opening Stock Qty (blank = ∞ Unlimited)'}
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              data-testid="add-product-stock-qty"
                              value={newStockQuantity}
                              onChange={(e) => setNewStockQuantity(e.target.value)}
                              placeholder="e.g. 25"
                              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Product Variants (Size / Portion) & Optional Add-ons Builder */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
                        <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#2E3138]">
                              {lang === 'bn'
                                ? 'প্রোডাক্ট ভ্যারিয়েন্ট (সাইজ / পরিমাণ)'
                                : 'Product Variants (Size / Portion)'}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setNewVariations([
                                    { name: 'Half', priceDelta: 0 },
                                    { name: 'Regular', priceDelta: 80 },
                                    { name: 'Full', priceDelta: 180 },
                                  ])
                                }
                                className="px-2 py-1 rounded-md border border-neutral-200 bg-white text-[10px] font-semibold text-neutral-700 hover:border-[#E21B70]"
                              >
                                {lang === 'bn' ? 'প্রিসেট' : 'Half/Reg/Full'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setNewVariations((prev) => [
                                    ...prev,
                                    { name: '', priceDelta: 0 },
                                  ])
                                }
                                className="px-2 py-1 rounded-md bg-[#E21B70] text-white text-[10px] font-semibold"
                              >
                                + {lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'Add Variant'}
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            {newVariations.map((v, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={v.name}
                                  onChange={(e) =>
                                    setNewVariations((prev) =>
                                      prev.map((row, i) =>
                                        i === idx ? { ...row, name: e.target.value } : row
                                      )
                                    )
                                  }
                                  placeholder="e.g. Regular, Large, 1:1"
                                  aria-label={`New variant name ${idx + 1}`}
                                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white"
                                />
                                <input
                                  type="number"
                                  value={v.priceDelta}
                                  onChange={(e) =>
                                    setNewVariations((prev) =>
                                      prev.map((row, i) =>
                                        i === idx
                                          ? { ...row, priceDelta: Number(e.target.value) || 0 }
                                          : row
                                      )
                                    )
                                  }
                                  placeholder="+৳"
                                  aria-label={`New variant price adjustment ${idx + 1}`}
                                  className="w-24 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                                />
                                <button
                                  type="button"
                                  aria-label={`Remove variant ${idx + 1}`}
                                  onClick={() =>
                                    setNewVariations((prev) =>
                                      prev.length > 1
                                        ? prev.filter((_, i) => i !== idx)
                                        : [{ name: 'Regular', priceDelta: 0 }]
                                    )
                                  }
                                  className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                          <p className="text-[10px] text-neutral-500">
                            {lang === 'bn'
                              ? 'মূল দামের সাথে +/- টাকা যোগ হবে (যেমন: 0 = বেস দাম, 120 = +৳১২০)।'
                              : 'Price delta added to base price (e.g. 0 = base price, 120 = +৳120).'}
                          </p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#2E3138]">
                              {lang === 'bn'
                                ? 'ঐচ্ছিক অ্যাড-অন / টপিংস'
                                : 'Optional Add-ons / Extras'}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setNewAddons((prev) => [...prev, { name: '', price: 50 }])
                              }
                              className="px-2 py-1 rounded-md border border-neutral-200 bg-white hover:border-[#E21B70] text-[10px] font-semibold text-[#E21B70]"
                            >
                              + {lang === 'bn' ? 'অ্যাড-অন' : 'Add Extra'}
                            </button>
                          </div>
                          {newAddons.length === 0 ? (
                            <p className="text-[11px] text-neutral-500">
                              {lang === 'bn'
                                ? 'অতিরিক্ত চিজ, বোরহানি বা সালাদ যোগ করতে "+ অ্যাড-অন" চাপুন।'
                                : 'Optional extras like Extra Cheese, Borhani, or Egg (+৳).'}
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {newAddons.map((addon, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={addon.name}
                                    onChange={(e) =>
                                      setNewAddons((prev) =>
                                        prev.map((row, i) =>
                                          i === idx ? { ...row, name: e.target.value } : row
                                        )
                                      )
                                    }
                                    placeholder="e.g. Extra Cheese"
                                    aria-label={`New add-on name ${idx + 1}`}
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    value={addon.price}
                                    onChange={(e) =>
                                      setNewAddons((prev) =>
                                        prev.map((row, i) =>
                                          i === idx
                                            ? { ...row, price: Math.max(0, Number(e.target.value) || 0) }
                                            : row
                                        )
                                      )
                                    }
                                    placeholder="৳"
                                    aria-label={`New add-on price ${idx + 1}`}
                                    className="w-24 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Remove add-on ${idx + 1}`}
                                    onClick={() =>
                                      setNewAddons((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <input
                          value={newDesc}
                          onChange={(e) => setNewDesc(e.target.value)}
                          placeholder={lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ...' : 'Short description...'}
                          className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                        />
                        <button
                          type="submit"
                          disabled={addingItem || uploadingImage}
                          className="px-5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
                        >
                          {addingItem
                            ? lang === 'bn'
                              ? 'যোগ হচ্ছে...'
                              : 'Publishing...'
                            : lang === 'bn'
                            ? 'মেনুতে প্রকাশ করুন'
                            : 'Publish Item'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Collapsible Partner Product Sync REST API Integration Card */}
                  {showPosSyncPanel && (
                    <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-1.5">
                            <Code2 className="w-4 h-4 text-[#E21B70]" />
                            <span>
                              {lang === 'bn'
                                ? 'রেস্টুরেন্ট পার্টনার প্রোডাক্ট API (POS / ERP সিঙ্ক)'
                                : 'Restaurant Partner Product API (Automated Menu Sync)'}
                            </span>
                          </h3>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {lang === 'bn'
                              ? 'আপনার নিজস্ব POS, অ্যাপ বা স্ক্রিপ্ট থেকে সরাসরি X-Partner-API-Key ব্যবহার করে নতুন খাবার যোগ বা আপডেট করুন।'
                              : 'Connect your POS or inventory script using X-Partner-API-Key to sync products via REST JSON.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleRotatePartnerKey}
                          disabled={rotatingKey}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${rotatingKey ? 'animate-spin' : ''}`} />
                          <span>
                            {apiKeyInfo?.hasKey
                              ? lang === 'bn'
                                ? 'নতুন API কী (Rotate)'
                                : 'Regenerate Key'
                              : lang === 'bn'
                              ? 'API কী তৈরি করুন'
                              : 'Generate API Key'}
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-neutral-700 inline-flex items-center gap-1">
                              <KeyRound className="w-3.5 h-3.5 text-[#E21B70]" />
                              <span>API Key Status</span>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                apiKeyInfo?.hasKey
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-neutral-200 text-neutral-600'
                              }`}
                            >
                              {apiKeyInfo?.hasKey ? apiKeyInfo.keyPrefix : 'Not Generated'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={revealedApiKey}
                              onChange={(e) => setRevealedApiKey(e.target.value)}
                              placeholder="fbd_live_..."
                              aria-label="Partner API Key"
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white font-mono-nums text-[11px]"
                            />
                            {revealedApiKey && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(revealedApiKey);
                                  setCopiedApiSnippet('key');
                                  setTimeout(() => setCopiedApiSnippet(null), 1500);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-neutral-700 font-semibold inline-flex items-center gap-1"
                              >
                                {copiedApiSnippet === 'key' ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedApiSnippet === 'key' ? 'Copied' : 'Copy'}</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const origin = window.location.origin;
                              const curlCmd = `curl -X POST "${origin}/api/partner/v1/products" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Partner-API-Key: ${
                                revealedApiKey || 'YOUR_PARTNER_API_KEY'
                              }" \\\n  -d '${partnerJsonInput.replace(/\s+/g, ' ')}'`;
                              navigator.clipboard?.writeText(curlCmd);
                              setCopiedApiSnippet('curl');
                              setTimeout(() => setCopiedApiSnippet(null), 1800);
                            }}
                            className="w-full py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-xs font-semibold text-neutral-700 inline-flex items-center justify-center gap-1.5"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#E21B70]" />
                            <span>
                              {copiedApiSnippet === 'curl' ? 'Copied cURL!' : 'Copy cURL Command'}
                            </span>
                          </button>
                        </div>

                        <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                          <label className="block font-bold text-neutral-700">
                            {lang === 'bn'
                              ? 'লাইভ JSON প্রোডাক্ট পুশ করুন'
                              : 'Import JSON via Partner API'}
                          </label>
                          <textarea
                            rows={4}
                            value={partnerJsonInput}
                            onChange={(e) => setPartnerJsonInput(e.target.value)}
                            aria-label="Partner API Product JSON Payload"
                            className="w-full p-2 text-[11px] font-mono-nums bg-white border border-neutral-200 rounded-lg"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-neutral-500">
                              POST /api/partner/v1/products
                            </span>
                            <button
                              type="button"
                              onClick={handlePushPartnerApi}
                              disabled={pushingPartnerApi}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E3138] hover:bg-black text-white text-xs font-semibold disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{pushingPartnerApi ? 'Sending...' : 'Send API Request'}</span>
                            </button>
                          </div>
                          {partnerApiStatus && (
                            <p
                              role="status"
                              className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg ${
                                partnerApiStatus.ok
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {partnerApiStatus.message}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Scannable Products & Stock Table */}
                  <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
                    {filteredMenuItems.length === 0 ? (
                      <div className="p-8 text-center text-sm text-neutral-500">
                        {isShopWorkspace
                          ? lang === 'bn'
                            ? 'কোনো শপ পণ্য পাওয়া যায়নি।'
                            : 'No shop products match your filter.'
                          : lang === 'bn'
                          ? 'কোনো মেনু আইটেম পাওয়া যায়নি।'
                          : 'No menu products match your filter.'}
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100">
                        {filteredMenuItems.map((item) => {
                          const stockDisplay = getProductStockDisplayMeta({
                            inStock: item.inStock,
                            isAvailable: item.isAvailable,
                            stockQuantity: item.stockQuantity,
                            stockUnit: item.stockUnit,
                            unitMeasure: item.unitMeasure,
                            productName: item.name,
                            lang,
                          });
                          return (
                          <div
                            key={item.id}
                            className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-neutral-50/70 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-14 h-14 rounded-xl object-cover shrink-0 bg-neutral-100 border border-neutral-200"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[11px] text-neutral-500 uppercase font-medium">
                                    {item.category}
                                  </span>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200 tabular-nums">
                                    {stockDisplay.packLabel}
                                  </span>
                                  {isAllStoresView && item.restaurantName && (
                                    <span className="text-[11px] text-[#E21B70] font-semibold">
                                      · {item.restaurantName}
                                    </span>
                                  )}
                                  {item.isVisibleOnStorefront === false && (
                                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-50 text-red-700">
                                      {lang === 'bn' ? 'অ্যাডমিন দ্বারা লুকানো' : 'Hidden by Admin'}
                                    </span>
                                  )}
                                </div>
                                <h3 className="font-bold text-sm text-[#2E3138] truncate">
                                  {lang === 'bn' ? item.nameBn : item.name}
                                </h3>
                                <p className="text-xs font-bold text-[#E21B70] tabular-nums">
                                  {formatBdt(item.discountPrice ?? item.price, lang)}
                                  {item.discountPrice && (
                                    <span className="ml-2 text-neutral-400 line-through font-normal">
                                      {formatBdt(item.price, lang)}
                                    </span>
                                  )}
                                </p>
                                {(item.variationsJson?.length > 0 || item.addonsJson?.length > 0) && (
                                  <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                                    {item.variationsJson?.length > 0 &&
                                      `${item.variationsJson.length} variant(s): ${item.variationsJson
                                        .map((v) => v.name)
                                        .join(', ')}`}
                                    {item.addonsJson?.length > 0 &&
                                      ` · ${item.addonsJson.length} add-on(s)`}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 shrink-0">
                              <ProductStockControlBar
                                item={item}
                                lang={lang}
                                busy={Boolean(busyActions[`stock-detail-${item.id}`])}
                                onUpdateStock={handleUpdateItemStockDetails}
                              />

                              <div
                                role="group"
                                aria-label={
                                  lang === 'bn'
                                    ? `${item.nameBn} খাবারের অবস্থা`
                                    : `${item.name} stock status`
                                }
                                className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-50 p-0.5 gap-1 w-fit"
                              >
                                <button
                                  type="button"
                                  data-testid={`vendor-stock-in-${item.id}`}
                                  aria-pressed={item.inStock}
                                  disabled={
                                    Boolean(busyActions[`stock-in-${item.id}`]) ||
                                    Boolean(busyActions[`stock-out-${item.id}`])
                                  }
                                  title="Available · স্টকে আছে"
                                  onClick={() => handleSetItemStock(item, true)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors disabled:opacity-70 ${
                                    item.inStock
                                      ? 'bg-emerald-600 text-white shadow-xs'
                                      : 'bg-white text-neutral-600 hover:bg-emerald-50 hover:text-emerald-700'
                                  }`}
                                >
                                  {busyActions[`stock-in-${item.id}`] ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  )}
                                  <span>{lang === 'bn' ? 'খাবার আছে' : 'Available'}</span>
                                </button>
                                <button
                                  type="button"
                                  data-testid={`vendor-stock-out-${item.id}`}
                                  aria-pressed={!item.inStock}
                                  disabled={
                                    Boolean(busyActions[`stock-in-${item.id}`]) ||
                                    Boolean(busyActions[`stock-out-${item.id}`])
                                  }
                                  title="Sold Out · স্টক শেষ"
                                  onClick={() => handleSetItemStock(item, false)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors disabled:opacity-70 ${
                                    !item.inStock
                                      ? 'bg-red-600 text-white shadow-xs'
                                      : 'bg-white text-neutral-600 hover:bg-red-50 hover:text-red-700'
                                  }`}
                                >
                                  {busyActions[`stock-out-${item.id}`] ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <X className="w-3.5 h-3.5" />
                                  )}
                                  <span>{lang === 'bn' ? 'খাবার শেষ' : 'Sold Out'}</span>
                                </button>
                              </div>

                              <button
                                type="button"
                                disabled={Boolean(busyActions[`avail-${item.id}`])}
                                onClick={() => handleToggleItemAvailable(item)}
                                title={
                                  lang === 'bn'
                                    ? 'মেনুতে দৃশ্যমানতা পরিবর্তন করুন'
                                    : 'Toggle availability on menu'
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-60 ${
                                  item.isAvailable
                                    ? 'border-neutral-200 bg-white text-neutral-700 hover:border-[#E21B70]'
                                    : 'border-neutral-300 bg-neutral-100 text-neutral-500'
                                }`}
                              >
                                {busyActions[`avail-${item.id}`] ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E21B70]" />
                                ) : item.isAvailable ? (
                                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {item.isAvailable
                                    ? lang === 'bn'
                                      ? 'দৃশ্যমান'
                                      : 'Live'
                                    : lang === 'bn'
                                    ? 'বন্ধ'
                                    : 'Off'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setEditingItem({
                                    ...item,
                                    variationsJson:
                                      item.variationsJson && item.variationsJson.length > 0
                                        ? item.variationsJson.map((v) => ({ ...v }))
                                        : [{ name: 'Regular', priceDelta: 0 }],
                                    addonsJson: item.addonsJson
                                      ? item.addonsJson.map((a) => ({ ...a }))
                                      : [],
                                  })
                                }
                                aria-label={`Edit ${item.name}`}
                                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#E21B70] inline-flex items-center gap-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={Boolean(busyActions[`del-item-${item.id}`])}
                                onClick={() => handleDeleteItem(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="p-2 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-60"
                              >
                                {busyActions[`del-item-${item.id}`] ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ---------------- TAB: OFFERS & COUPONS ---------------- */}
              {tab === 'offers' && (
                <div className="space-y-5" data-testid="vendor-offers-tab-panel">
                  {/* Storewide Discount % Banner Control */}
                  <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                          <Tag className="w-4 h-4 text-[#E21B70]" />
                          <span>
                            {lang === 'bn'
                              ? 'স্টোরের মূল অফার (% ছাড়) — ম্যাপ ও কার্ডে দেখাবে'
                              : 'Storewide % OFF Offer Banner — Shown on Map & Cards'}
                          </span>
                        </h2>
                        <p className="text-xs text-neutral-500">
                          {lang === 'bn'
                            ? 'কাস্টমাররা ম্যাপ ও হোমপেজে আপনার রেস্টুরেন্ট পিনে এই অফার ব্যাজ দেখতে পাবে।'
                            : 'Displayed directly on your map pin and storefront restaurant card to attract offer-seekers.'}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-amber-400 text-[#1F2937] text-xs font-extrabold">
                        {(activeStoreForActions?.discountPct ?? 0) > 0
                          ? `${activeStoreForActions?.discountPct}% OFF LIVE`
                          : lang === 'bn'
                          ? 'কোনো % ছাড় নেই'
                          : 'No % Discount'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {[0, 10, 15, 20, 25, 30, 50].map((pct) => {
                        const isCur = Number(editDiscountPct) === pct;
                        return (
                          <button
                            key={pct}
                            type="button"
                            disabled={savingOfferPct}
                            onClick={() => handleSaveStoreOfferPct(pct)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                              isCur
                                ? 'bg-[#E21B70] border-[#E21B70] text-white'
                                : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-[#E21B70]'
                            }`}
                          >
                            {pct === 0 ? (lang === 'bn' ? 'অফার বন্ধ (0%)' : 'Off (0%)') : `${pct}% OFF`}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-end gap-3 pt-1">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          {lang === 'bn' ? 'কাস্টম ছাড় (%)' : 'Custom Discount (%)'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="90"
                          aria-label="Storewide discount percentage"
                          value={editDiscountPct}
                          onChange={(e) => setEditDiscountPct(e.target.value)}
                          className="w-32 px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={savingOfferPct}
                        data-testid="vendor-save-discount-pct-btn"
                        onClick={() => handleSaveStoreOfferPct()}
                        className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
                      >
                        {savingOfferPct
                          ? lang === 'bn'
                            ? 'সংরক্ষণ হচ্ছে...'
                            : 'Saving...'
                          : lang === 'bn'
                          ? 'স্টোর অফার সেভ করুন'
                          : 'Save Store Offer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('menu')}
                        className="px-3.5 py-2 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700"
                      >
                        {lang === 'bn'
                          ? 'আইটেম ভিত্তিক ডিসকাউন্ট দাম এডিট করুন →'
                          : isShopWorkspace
                          ? 'Edit Per-Product Offer Prices →'
                          : 'Edit Per-Dish Offer Prices →'}
                      </button>
                    </div>
                  </div>

                  {/* Store Promo Coupons Builder + List */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <form
                      onSubmit={handleCreateOfferCoupon}
                      className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3 h-fit"
                    >
                      <h3 className="font-bold text-sm text-[#2E3138]">
                        {lang === 'bn'
                          ? 'নতুন স্টোর অফার কুপন তৈরি করুন'
                          : 'Create Store Offer Coupon'}
                      </h3>
                      <p className="text-[11px] text-neutral-500">
                        {lang === 'bn'
                          ? 'শুধু আপনার রেস্টুরেন্টের জন্য কোড বানান — এটি ম্যাপ পিন ও ডেইলি ডিলসে দেখাবে।'
                          : 'Scoped strictly to your restaurant — automatically shown on Live Map & Storefront Deals.'}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          required
                          placeholder="Code (e.g. SAVE100)"
                          value={offerCode}
                          onChange={(e) => setOfferCode(e.target.value)}
                          className="px-3 py-2 text-sm border border-neutral-200 rounded-lg uppercase font-mono-nums"
                        />
                        <select
                          value={offerType}
                          onChange={(e) =>
                            setOfferType(e.target.value as 'fixed' | 'percentage' | 'free_delivery')
                          }
                          aria-label="Store offer discount type"
                          className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                        >
                          <option value="fixed">Fixed ৳ Off</option>
                          <option value="percentage">Percentage % Off</option>
                          <option value="free_delivery">Free Delivery</option>
                        </select>
                      </div>
                      <input
                        required
                        placeholder={
                          lang === 'bn'
                            ? 'অফারের শিরোনাম (যেমন: কাবাব ও বিরিয়ানিতে ৳১০০ ছাড়)'
                            : 'Offer Title (e.g. ৳100 Off Dinner Platter)'
                        }
                        value={offerTitle}
                        onChange={(e) => setOfferTitle(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                      />
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div>
                          <label className="block font-semibold text-neutral-600 mb-1">
                            {offerType === 'percentage'
                              ? 'Discount %'
                              : offerType === 'free_delivery'
                              ? 'Value (৳0 Free)'
                              : 'Discount (৳)'}
                          </label>
                          <input
                            type="number"
                            disabled={offerType === 'free_delivery'}
                            value={offerType === 'free_delivery' ? '0' : offerValue}
                            onChange={(e) => setOfferValue(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums disabled:bg-neutral-100"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-neutral-600 mb-1">
                            Min Order (৳)
                          </label>
                          <input
                            type="number"
                            value={offerMinOrder}
                            onChange={(e) => setOfferMinOrder(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-neutral-600 mb-1">
                            Max Discount (৳)
                          </label>
                          <input
                            type="number"
                            value={offerMaxDiscount}
                            onChange={(e) => setOfferMaxDiscount(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-neutral-600 mb-1">
                            Usage Limit
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={offerUsageLimit}
                            onChange={(e) => setOfferUsageLimit(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                          />
                        </div>
                        <div className="col-span-2 space-y-1.5">
                          <label className="block font-semibold text-neutral-600">
                            {lang === 'bn' ? 'অফার মেয়াদ (ঐচ্ছিক)' : 'Offer Expiry / Valid Until (Optional)'}
                          </label>
                          <input
                            type="datetime-local"
                            value={offerExpiresAt}
                            onChange={(e) => setOfferExpiresAt(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: '+6h', hours: 6 },
                              { label: '+24h', hours: 24 },
                              { label: '+3d', hours: 72 },
                              { label: '+7d', hours: 168 },
                            ].map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() =>
                                  setOfferExpiresAt(
                                    toDateTimeLocalInputValue(
                                      new Date(Date.now() + preset.hours * 3600 * 1000).toISOString()
                                    )
                                  )
                                }
                                className="px-2 py-1 rounded-md border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-[11px] font-semibold text-[#2E3138]"
                              >
                                {preset.label}
                              </button>
                            ))}
                            {offerExpiresAt && (
                              <button
                                type="button"
                                onClick={() => setOfferExpiresAt('')}
                                className="px-2 py-1 rounded-md border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-500 hover:text-red-600"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={savingOfferCoupon}
                        data-testid="vendor-create-offer-btn"
                        className="w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
                      >
                        {savingOfferCoupon
                          ? lang === 'bn'
                            ? 'প্রকাশ হচ্ছে...'
                            : 'Publishing...'
                          : lang === 'bn'
                          ? 'অফার প্রকাশ করুন'
                          : 'Publish Store Offer'}
                      </button>
                    </form>

                    <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
                      <h3 className="font-bold text-sm text-[#2E3138]">
                        {lang === 'bn'
                          ? `আপনার স্টোরের অফার ও কুপন (${vendorCoupons.length})`
                          : `Your Store Offers & Coupons (${vendorCoupons.length})`}
                      </h3>
                      {vendorCoupons.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
                          {lang === 'bn'
                            ? 'এখনো কোনো প্রোমো কুপন তৈরি করা হয়নি। বাম পাশের ফর্ম দিয়ে আপনার প্রথম অফার তৈরি করুন।'
                            : 'No store coupons created yet. Use the form on the left to launch your first promo code.'}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {vendorCoupons.map((c) => {
                            const expMs = c.expiresAt ? Date.parse(c.expiresAt) : Number.NaN;
                            const expMeta = Number.isFinite(expMs)
                              ? formatOfferRemainingTime(expMs, Date.now(), lang, 'coupon_expiry')
                              : null;
                            return (
                            <div
                              key={c.id}
                              data-testid={`vendor-offer-row-${c.code}`}
                              className="rounded-xl border border-neutral-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-0.5 min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="px-2 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] font-mono-nums font-extrabold">
                                    {c.code}
                                  </span>
                                  <span className="font-bold text-[#2E3138]">{c.title}</span>
                                </div>
                                <p className="text-[11px] text-neutral-500 tabular-nums">
                                  {c.type === 'free_delivery'
                                    ? 'Free Delivery'
                                    : c.type === 'percentage'
                                    ? `${c.value}% Off (Max ৳${c.maxDiscount ?? 300})`
                                    : `৳${c.value} Off`}{' '}
                                  · Min ৳{c.minOrder}
                                  {typeof c.usedCount === 'number'
                                    ? ` · Used ${c.usedCount}/${c.usageLimit ?? 500}`
                                    : ''}
                                  {expMeta ? ` · ${expMeta.fullText}` : ''}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setEditingOfferCoupon({ ...c })}
                                  className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(busyActions[`coupon-toggle-${c.id}`])}
                                  onClick={() => handleToggleOfferCoupon(c)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border disabled:opacity-60 ${
                                    c.isActive
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                  }`}
                                >
                                  {busyActions[`coupon-toggle-${c.id}`] && (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  )}
                                  <span>
                                    {c.isActive
                                      ? lang === 'bn'
                                        ? 'চালু'
                                        : 'Active'
                                      : lang === 'bn'
                                      ? 'বন্ধ'
                                      : 'Paused'}
                                  </span>
                                </button>
                                {confirmDeleteOfferId === c.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={Boolean(busyActions[`coupon-del-${c.id}`])}
                                      onClick={() => handleDeleteOfferCoupon(c.id)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600 text-white font-bold disabled:opacity-60"
                                    >
                                      {busyActions[`coupon-del-${c.id}`] && (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      )}
                                      <span>{lang === 'bn' ? 'নিশ্চিত' : 'Confirm'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteOfferId(null)}
                                      className="px-2 py-1 rounded-lg border border-neutral-200 text-neutral-600"
                                    >
                                      ×
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete offer ${c.code}`}
                                    onClick={() => setConfirmDeleteOfferId(c.id)}
                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Inline Modal to Edit Vendor Offer */}
                  {editingOfferCoupon && (
                    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                      <form
                        onSubmit={handleSaveEditedOfferCoupon}
                        className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-sm text-[#2E3138]">
                            {lang === 'bn' ? 'অফার সম্পাদনা করুন' : 'Edit Store Offer'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditingOfferCoupon(null)}
                            className="p-1 rounded-lg text-neutral-500 hover:bg-neutral-100"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            required
                            value={editingOfferCoupon.code}
                            onChange={(e) =>
                              setEditingOfferCoupon({
                                ...editingOfferCoupon,
                                code: e.target.value,
                              })
                            }
                            className="px-3 py-2 text-sm border border-neutral-200 rounded-lg uppercase font-mono-nums"
                          />
                          <select
                            value={editingOfferCoupon.type}
                            onChange={(e) =>
                              setEditingOfferCoupon({
                                ...editingOfferCoupon,
                                type: e.target.value as 'fixed' | 'percentage' | 'free_delivery',
                              })
                            }
                            className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                          >
                            <option value="fixed">Fixed ৳ Off</option>
                            <option value="percentage">Percentage % Off</option>
                            <option value="free_delivery">Free Delivery</option>
                          </select>
                        </div>
                        <input
                          required
                          value={editingOfferCoupon.title}
                          onChange={(e) =>
                            setEditingOfferCoupon({ ...editingOfferCoupon, title: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div>
                            <label className="block font-semibold text-neutral-600 mb-1">Value</label>
                            <input
                              type="number"
                              disabled={editingOfferCoupon.type === 'free_delivery'}
                              value={editingOfferCoupon.value}
                              onChange={(e) =>
                                setEditingOfferCoupon({
                                  ...editingOfferCoupon,
                                  value: Number(e.target.value),
                                })
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-600 mb-1">
                              Min Order (৳)
                            </label>
                            <input
                              type="number"
                              value={editingOfferCoupon.minOrder}
                              onChange={(e) =>
                                setEditingOfferCoupon({
                                  ...editingOfferCoupon,
                                  minOrder: Number(e.target.value),
                                })
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-600 mb-1">
                              Max Discount (৳)
                            </label>
                            <input
                              type="number"
                              value={editingOfferCoupon.maxDiscount}
                              onChange={(e) =>
                                setEditingOfferCoupon({
                                  ...editingOfferCoupon,
                                  maxDiscount: Number(e.target.value),
                                })
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-600 mb-1">
                              Usage Limit
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={editingOfferCoupon.usageLimit ?? 500}
                              onChange={(e) =>
                                setEditingOfferCoupon({
                                  ...editingOfferCoupon,
                                  usageLimit: Number(e.target.value),
                                })
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                          <div className="col-span-2 space-y-1.5">
                            <label className="block font-semibold text-neutral-600">
                              {lang === 'bn' ? 'মেয়াদ শেষের সময় (ঐচ্ছিক)' : 'Offer Expiry / Valid Until (Optional)'}
                            </label>
                            <input
                              type="datetime-local"
                              value={toDateTimeLocalInputValue(editingOfferCoupon.expiresAt)}
                              onChange={(e) =>
                                setEditingOfferCoupon({
                                  ...editingOfferCoupon,
                                  expiresAt: fromDateTimeLocalInputValue(e.target.value),
                                })
                              }
                              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { label: '+6h', hours: 6 },
                                { label: '+24h', hours: 24 },
                                { label: '+3d', hours: 72 },
                                { label: '+7d', hours: 168 },
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() =>
                                    setEditingOfferCoupon({
                                      ...editingOfferCoupon,
                                      expiresAt: new Date(
                                        Date.now() + preset.hours * 3600 * 1000
                                      ).toISOString(),
                                    })
                                  }
                                  className="px-2 py-1 rounded-md border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-[11px] font-semibold text-[#2E3138]"
                                >
                                  {preset.label}
                                </button>
                              ))}
                              {editingOfferCoupon.expiresAt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingOfferCoupon({
                                      ...editingOfferCoupon,
                                      expiresAt: null,
                                    })
                                  }
                                  className="px-2 py-1 rounded-md border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-500 hover:text-red-600"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setEditingOfferCoupon(null)}
                            className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold"
                          >
                            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                          </button>
                          <button
                            type="submit"
                            disabled={savingOfferCoupon}
                            className="px-4 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-bold"
                          >
                            {savingOfferCoupon
                              ? lang === 'bn'
                                ? 'সংরক্ষণ হচ্ছে...'
                                : 'Saving...'
                              : lang === 'bn'
                              ? 'আপডেট করুন'
                              : 'Save Changes'}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* ---------------- TAB 3: DELIVERY MEN & RIDER JOBS ---------------- */}
              {tab === 'riders' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left Column: Direct Add Delivery Man + Post a Rider Job */}
                    <div className="lg:col-span-5 space-y-5">
                      <form
                        onSubmit={handleAddDeliveryMan}
                        className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
                      >
                        <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#E21B70]" />
                          <span>
                            {lang === 'bn'
                              ? 'সরাসরি নিজস্ব ডেলিভারি ম্যান যোগ করুন'
                              : 'Add Delivery Man (Own Rider)'}
                          </span>
                        </h2>
                        <p className="text-xs text-neutral-500">
                          {lang === 'bn'
                            ? 'আপনার রেস্টুরেন্টের নিজস্ব ডেলিভারি ম্যান যোগ করলে সাথে সাথেই অর্ডার ডিসপ্যাচে পাওয়া যাবে।'
                            : 'Register your store delivery person directly for instant order dispatch.'}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'পুরো নাম' : 'Full Name'}
                            </label>
                            <input
                              required
                              value={dmName}
                              onChange={(e) => setDmName(e.target.value)}
                              placeholder="e.g. Arif Hasan"
                              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                            </label>
                            <input
                              required
                              value={dmPhone}
                              onChange={(e) => setDmPhone(e.target.value)}
                              placeholder="017XXXXXXXX"
                              className={`w-full px-3 py-2 text-xs border rounded-lg ${
                                dmPhone.trim() && !validateBangladeshPhone(dmPhone).valid
                                  ? 'border-red-400 bg-red-50/40'
                                  : 'border-neutral-200'
                              }`}
                            />
                            {dmPhone.trim() && (() => {
                              const res = validateBangladeshPhone(dmPhone);
                              return res.valid === false ? (
                                <p className="text-[10px] text-red-600 mt-0.5">{res.reason}</p>
                              ) : null;
                            })()}
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'ইমেইল (লগইনের জন্য)' : 'Email Address'}
                            </label>
                            <input
                              required
                              type="email"
                              value={dmEmail}
                              onChange={(e) => setDmEmail(e.target.value)}
                              placeholder="rider@restaurant.bd"
                              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'পাসওয়ার্ড (ঐচ্ছিক)' : 'Rider Login Password'}
                            </label>
                            <input
                              type="password"
                              value={dmPassword}
                              onChange={(e) => setDmPassword(e.target.value)}
                              placeholder="Min 6 chars (optional)"
                              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'এলাকা / জোন' : 'Working Zone'}
                            </label>
                            <SelectWithCustom
                              required
                              lang={lang}
                              value={dmZone}
                              onChange={setDmZone}
                              storageKey="bd_areas"
                              ariaLabel="Delivery man working zone"
                              customOptionLabel={lang === 'bn' ? '+ কাস্টম জোন...' : '+ Custom Zone...'}
                              presets={getBangladeshAreaSelectPresets(lang)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'যানবাহন' : 'Vehicle Type'}
                            </label>
                            <select
                              value={dmVehicle}
                              onChange={(e) => setDmVehicle(e.target.value)}
                              aria-label="Delivery man vehicle type"
                              className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                            >
                              <option value="Motorbike">Motorbike</option>
                              <option value="Bicycle">Bicycle</option>
                              <option value="E-Bike">E-Bike / Scooter</option>
                              <option value="On Foot">On Foot</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {lang === 'bn'
                              ? 'এনআইডি / ড্রাইভিং লাইসেন্স নম্বর (ঐচ্ছিক)'
                              : 'NID / Driving License (Optional)'}
                          </label>
                          <input
                            value={dmNid}
                            onChange={(e) => setDmNid(e.target.value)}
                            placeholder="10/13/17-digit NID or BRTA License"
                            className={`w-full px-3 py-2 text-xs border rounded-lg ${
                              dmNid.trim() &&
                              !validateRiderNidOrLicense(dmNid, dmVehicle, { optionalForAll: true }).valid
                                ? 'border-red-400 bg-red-50/40'
                                : 'border-neutral-200'
                            }`}
                          />
                          {dmNid.trim() && (() => {
                            const res = validateRiderNidOrLicense(dmNid, dmVehicle, {
                              optionalForAll: true,
                            });
                            return res.valid === false ? (
                              <p className="text-[10px] text-red-600 mt-0.5">{res.reason}</p>
                            ) : null;
                          })()}
                        </div>

                        <button
                          type="submit"
                          disabled={addingDeliveryMan}
                          className="w-full py-2.5 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-semibold disabled:opacity-50"
                        >
                          {addingDeliveryMan
                            ? lang === 'bn'
                              ? 'যোগ হচ্ছে...'
                              : 'Adding Delivery Man...'
                            : lang === 'bn'
                            ? 'ডেলিভারি ম্যান যোগ করুন'
                            : 'Add Delivery Man to Fleet'}
                        </button>
                      </form>

                      {/* Post a Rider Job Form */}
                      <form
                        onSubmit={handlePostRiderJob}
                        className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3 h-fit"
                      >
                        <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-[#E21B70]" />
                          <span>
                            {lang === 'bn'
                              ? 'নতুন রাইডার জব পোস্ট করুন'
                              : 'Post a Restaurant Rider Job'}
                          </span>
                        </h2>
                        <p className="text-xs text-neutral-500">
                          {lang === 'bn'
                            ? 'পোস্ট করলে রাইডার পোর্টালে সবাই আপনার রেস্টুরেন্টের জব দেখতে ও আবেদন করতে পারবে।'
                            : 'Published rider openings appear immediately on the Rider Portal for applicants.'}
                        </p>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {lang === 'bn' ? 'পদের নাম (ইংরেজি)' : 'Job Title (EN)'}
                          </label>
                          <input
                            required
                            value={jobTitle}
                            onChange={(e) => setJobTitle(e.target.value)}
                            placeholder="e.g. Delivery Rider (Evening Shift)"
                            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {lang === 'bn' ? 'পদের নাম (বাংলা)' : 'Job Title (BN)'}
                          </label>
                          <input
                            value={jobTitleBn}
                            onChange={(e) => setJobTitleBn(e.target.value)}
                            placeholder="যেমন: ডেলিভারি রাইডার"
                            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'এলাকা / জোন' : 'Delivery Zone'}
                            </label>
                            <SelectWithCustom
                              required
                              lang={lang}
                              value={jobZone}
                              onChange={setJobZone}
                              storageKey="bd_areas"
                              ariaLabel="Rider job delivery zone"
                              customOptionLabel={lang === 'bn' ? '+ কাস্টম জোন...' : '+ Custom Zone...'}
                              presets={getBangladeshAreaSelectPresets(lang)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'যানবাহন' : 'Vehicle Type'}
                            </label>
                            <select
                              value={jobVehicle}
                              onChange={(e) => setJobVehicle(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                            >
                              <option value="Motorbike">Motorbike</option>
                              <option value="Bicycle">Bicycle</option>
                              <option value="E-Bike">E-Bike / Scooter</option>
                              <option value="Any">Any Vehicle</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="col-span-2">
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'বেতন / আয়' : 'Salary / Pay Range'}
                            </label>
                            <input
                              required
                              value={jobSalary}
                              onChange={(e) => setJobSalary(e.target.value)}
                              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'পদ সংখ্যা' : 'Vacancies'}
                            </label>
                            <input
                              required
                              type="number"
                              min="1"
                              max="50"
                              value={jobVacancies}
                              onChange={(e) => setJobVacancies(e.target.value)}
                              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg tabular-nums"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {lang === 'bn' ? 'ডিউটি সময়' : 'Shift Hours'}
                          </label>
                          <input
                            required
                            value={jobShift}
                            onChange={(e) => setJobShift(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            {lang === 'bn' ? 'শর্তাবলি ও বিবরণ' : 'Requirements / Notes'}
                          </label>
                          <textarea
                            rows={2}
                            value={jobDescription}
                            onChange={(e) => setJobDescription(e.target.value)}
                            placeholder={
                              lang === 'bn'
                                ? 'স্মার্টফোন ও এনআইডি থাকতে হবে, ফুয়েল বোনাস...'
                                : 'Valid license / NID required, per-order bonus included...'
                            }
                            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={postingJob}
                          className="w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
                        >
                          {postingJob
                            ? lang === 'bn'
                              ? 'পোস্ট হচ্ছে...'
                              : 'Publishing...'
                            : lang === 'bn'
                            ? 'রাইডার জব পোস্ট করুন'
                            : 'Publish Rider Job'}
                        </button>
                      </form>
                    </div>

                    {/* Right Column: Own & Approved Riders + Active Jobs + Rider Applicants */}
                    <div className="lg:col-span-7 space-y-4">
                      {/* Own Added Delivery Men & Approved Riders */}
                      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                            <Users className="w-4 h-4 text-[#E21B70]" />
                            <span>
                              {lang === 'bn'
                                ? 'আপনার ডেলিভারি ম্যান ও অনুমোদিত রাইডার'
                                : 'Your Delivery Men & Approved Dispatch Riders'}
                            </span>
                          </h3>
                          <div className="flex items-center gap-2">
                            {ownRiders.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setTab('rider-zones')}
                                className="px-2.5 py-1 rounded-lg border border-[#E21B70]/35 bg-[#FFF0F6] hover:bg-[#FFE4EF] text-[11px] font-bold text-[#E21B70] inline-flex items-center gap-1"
                              >
                                <MapPin className="w-3 h-3" />
                                <span>
                                  {lang === 'bn' ? 'মাই রাইডার জোন খুলুন' : 'Open My Rider Zone'}
                                </span>
                              </button>
                            )}
                            <span className="text-xs text-neutral-500 tabular-nums">
                              {ownRiders.length} own · {availableRiders.length} total
                            </span>
                          </div>
                        </div>
                        {availableRiders.length === 0 ? (
                          <p className="text-xs text-neutral-500">
                            {lang === 'bn'
                              ? 'এখনো কোনো অনুমোদিত রাইডার পাওয়া যায়নি।'
                              : 'No approved riders found yet.'}
                          </p>
                        ) : (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {availableRiders.map((r) => {
                                const savedArea =
                                  r.assignedArea ||
                                  deliveryFinancialConfig.riderAssignedAreas?.[r.uid] ||
                                  null;
                                const isEditingThisArea = editingRiderAreaId === r.id;
                                return (
                                  <div
                                    key={r.uid}
                                    data-testid={`vendor-rider-card-${r.id}`}
                                    className={`p-3 rounded-xl border flex flex-col justify-between gap-2 text-xs ${
                                      isEditingThisArea
                                        ? 'border-[#E21B70] bg-[#FFF5F9] ring-1 ring-[#E21B70]/25'
                                        : r.isOwnRider
                                        ? 'border-[#E21B70]/35 bg-[#FFF0F6]/40'
                                        : 'border-neutral-200'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <p className="font-bold text-[#2E3138] truncate">{r.fullName}</p>
                                          {r.isOwnRider && (
                                            <span className="px-1.5 py-0.5 rounded bg-[#E21B70] text-white text-[9px] font-bold uppercase">
                                              {lang === 'bn' ? 'নিজস্ব' : 'Own'}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-neutral-500 tabular-nums truncate">
                                          {r.phone} · {r.zone} · {r.vehicleType}
                                          {r.distanceKm !== null ? ` · ${r.distanceKm} km` : ''}
                                        </p>
                                        {r.isOwnRider && savedArea && (
                                          <p className="text-[11px] font-semibold text-emerald-700 mt-0.5 truncate">
                                            {lang === 'bn' ? 'ম্যাপ এরিয়া:' : 'Map Area:'}{' '}
                                            {lang === 'bn' ? savedArea.areaNameBn : savedArea.areaName} (
                                            {(savedArea.radiusMeters / 1000).toFixed(1)} km)
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {r.isOwnRider ? (
                                          <>
                                            <button
                                              type="button"
                                              disabled={Boolean(busyActions[`rider-avail-${r.id}`])}
                                              onClick={() => handleToggleOwnRiderAvailability(r)}
                                              className={`inline-flex items-center gap-1 px-2 py-1 rounded font-bold text-[10px] border disabled:opacity-60 ${
                                                r.isAvailable
                                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                  : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                              }`}
                                            >
                                              {busyActions[`rider-avail-${r.id}`] && (
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                              )}
                                              <span>{r.isAvailable ? 'Online' : 'Offline'}</span>
                                            </button>
                                            <button
                                              type="button"
                                              disabled={Boolean(busyActions[`rider-del-${r.id}`])}
                                              onClick={() => handleRemoveOwnRider(r)}
                                              aria-label={`Remove delivery man ${r.fullName}`}
                                              className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-60"
                                            >
                                              {busyActions[`rider-del-${r.id}`] ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                                              ) : (
                                                <Trash2 className="w-3.5 h-3.5" />
                                              )}
                                            </button>
                                          </>
                                        ) : (
                                          <span
                                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                              r.isAvailable
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-neutral-100 text-neutral-500'
                                            }`}
                                          >
                                            {r.isAvailable ? 'Online' : 'Offline'}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {r.isOwnRider && (
                                      <div className="pt-1.5 border-t border-neutral-200/70 flex items-center justify-between gap-2">
                                        <span className="text-[10px] text-neutral-500">
                                          {savedArea
                                            ? lang === 'bn'
                                              ? 'শুধু রাইডার দেখতে পারবে'
                                              : 'Visible only to this rider'
                                            : lang === 'bn'
                                            ? 'ম্যাপে এলাকা নির্ধারণ করুন'
                                            : 'Set rider area on map'}
                                        </span>
                                        <button
                                          type="button"
                                          data-testid={`vendor-edit-rider-area-${r.id}`}
                                          onClick={() => {
                                            openOwnRiderAreaEditor(r);
                                            setTimeout(() => {
                                              document
                                                .querySelector('[data-testid="vendor-rider-area-editor"]')
                                                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                            }, 60);
                                          }}
                                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-colors ${
                                            isEditingThisArea
                                              ? 'bg-[#E21B70] text-white'
                                              : 'bg-white border border-[#E21B70]/40 text-[#E21B70] hover:bg-[#FFF0F6]'
                                          }`}
                                        >
                                          <MapPin className="w-3 h-3" />
                                          <span>
                                            {isEditingThisArea
                                              ? lang === 'bn'
                                                ? 'ম্যাপে নির্বাচিত'
                                                : 'Editing on Map'
                                              : lang === 'bn'
                                              ? 'ম্যাপে জোন এডিট'
                                              : 'Edit Zone on Map'}
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {renderMyRiderZoneEditor(false)}
                          </div>
                        )}
                      </div>

                      {/* Rider Applications */}
                      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-[#E21B70]" />
                            <span>
                              {lang === 'bn'
                                ? 'রাইডার জব আবেদনসমূহ'
                                : 'Rider Job Applications'}
                            </span>
                          </h3>
                          <span className="text-xs text-neutral-500 tabular-nums">
                            {riderApps.length} {lang === 'bn' ? 'টি আবেদন' : 'applicants'}
                          </span>
                        </div>

                        {riderApps.length === 0 ? (
                          <p className="text-xs text-neutral-500 py-4 text-center">
                            {lang === 'bn'
                              ? 'এখনও কোনো রাইডার আবেদন জমা পড়েনি।'
                              : 'No rider applications received yet.'}
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {riderApps.map((app) => (
                              <div
                                key={app.id}
                                className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/70 flex flex-wrap items-center justify-between gap-3"
                              >
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-bold text-[#2E3138]">
                                      {app.fullName}
                                    </p>
                                    <span
                                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                        app.status === 'hired'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : app.status === 'rejected'
                                          ? 'bg-red-100 text-red-700'
                                          : 'bg-amber-100 text-amber-800'
                                      }`}
                                    >
                                      {app.status}
                                    </span>
                                  </div>
                                  <p className="text-xs text-neutral-600 tabular-nums">
                                    {app.phone} · {app.email} · {app.vehicleType} · {app.zone}
                                  </p>
                                  {app.experienceNote && (
                                    <p className="text-[11px] text-neutral-500">
                                      {app.experienceNote}
                                    </p>
                                  )}
                                </div>

                                {app.status === 'pending' && (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={
                                        Boolean(busyActions[`app-${app.id}-hired`]) ||
                                        Boolean(busyActions[`app-${app.id}-rejected`])
                                      }
                                      onClick={() => handleApplicationStatus(app.id, 'hired')}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                                    >
                                      {busyActions[`app-${app.id}-hired`] && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      )}
                                      <span>{lang === 'bn' ? 'নিয়োগ দিন (Hire)' : 'Hire as Rider'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        Boolean(busyActions[`app-${app.id}-hired`]) ||
                                        Boolean(busyActions[`app-${app.id}-rejected`])
                                      }
                                      onClick={() => handleApplicationStatus(app.id, 'rejected')}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold disabled:opacity-60"
                                    >
                                      {busyActions[`app-${app.id}-rejected`] && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      )}
                                      <span>{lang === 'bn' ? 'বাতিল' : 'Reject'}</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Posted Rider Jobs */}
                      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
                        <h3 className="font-bold text-sm text-[#2E3138]">
                          {lang === 'bn' ? 'আপনার প্রকাশিত জব পোস্টসমূহ' : 'Published Rider Jobs'}
                        </h3>
                        {riderJobs.length === 0 ? (
                          <p className="text-xs text-neutral-500 py-4 text-center">
                            {lang === 'bn'
                              ? 'বাম পাশের ফর্ম থেকে প্রথম রাইডার জব পোস্ট করুন।'
                              : 'Post your first rider vacancy using the form on the left.'}
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {riderJobs.map((job) => (
                              <div
                                key={job.id}
                                className="p-3.5 rounded-xl border border-neutral-200 flex flex-wrap items-center justify-between gap-3"
                              >
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-bold text-[#2E3138]">
                                      {lang === 'bn' ? job.titleBn : job.title}
                                    </p>
                                    <span
                                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                        job.isActive
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-neutral-100 text-neutral-600'
                                      }`}
                                    >
                                      {job.isActive ? 'Open' : 'Paused'}
                                    </span>
                                  </div>
                                  <p className="text-xs text-neutral-500 tabular-nums">
                                    {job.restaurantName} · {job.zone} · {job.vehicleType} ·{' '}
                                    {job.salaryRange} · {job.vacancies} seat(s)
                                  </p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={Boolean(busyActions[`job-toggle-${job.id}`])}
                                    onClick={() => handleToggleJobActive(job)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#E21B70] disabled:opacity-60"
                                  >
                                    {busyActions[`job-toggle-${job.id}`] && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E21B70]" />
                                    )}
                                    <span>
                                      {job.isActive
                                        ? lang === 'bn'
                                          ? 'বিরতি দিন'
                                          : 'Pause'
                                        : lang === 'bn'
                                        ? 'চালু করুন'
                                        : 'Activate'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(busyActions[`job-del-${job.id}`])}
                                    onClick={() => handleDeleteRiderJob(job.id)}
                                    aria-label={`Delete rider job ${job.title}`}
                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-60"
                                  >
                                    {busyActions[`job-del-${job.id}`] ? (
                                      <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                                    ) : (
                                      <Trash2 className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- TAB 3B: MY RIDER ZONE ---------------- */}
              {tab === 'rider-zones' && (
                <div data-testid="vendor-my-rider-zone-section" className="space-y-4">
                  <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#E21B70]">
                        {lang === 'bn'
                          ? 'রেস্টুরেন্ট ওনার · নিজস্ব রাইডার জোন কন্ট্রোল'
                          : 'Restaurant Owner · Own Rider Zone Control'}
                      </p>
                      <h2 className="text-lg font-bold text-[#2E3138] flex items-center gap-2 mt-0.5">
                        <MapPin className="w-5 h-5 text-[#E21B70]" />
                        <span>{lang === 'bn' ? 'মাই রাইডার জোন' : 'My Rider Zone'}</span>
                      </h2>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {lang === 'bn'
                          ? 'আপনার নিজস্ব ডেলিভারি ম্যানদের জন্য ম্যাপে ডেলিভারি জোন সিলেক্ট, এডিট ও সংরক্ষণ করুন। প্রতিটি জোন শুধু ওই নির্দিষ্ট রাইডার দেখতে পারবে।'
                          : 'Select, edit, and save delivery operating zones on the map for your own delivery men. Each assigned zone is visible only to that rider.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs tabular-nums">
                        <span className="text-neutral-500">
                          {lang === 'bn' ? 'নিজস্ব রাইডার: ' : 'My Riders: '}
                        </span>
                        <span className="font-bold text-[#2E3138]">{ownRiders.length}</span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs tabular-nums">
                        <span className="text-emerald-700">
                          {lang === 'bn' ? 'জোন সেট করা: ' : 'Assigned Zones: '}
                        </span>
                        <span className="font-bold text-emerald-800">
                          {
                            ownRiders.filter(
                              (r) =>
                                Boolean(r.assignedArea) ||
                                Boolean(deliveryFinancialConfig.riderAssignedAreas?.[r.uid])
                            ).length
                          }
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('riders')}
                        className="px-3 py-2 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'bn' ? 'ডেলিভারি ম্যান যোগ / পরিচালনা' : 'Add / Manage Riders'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {ownRiders.length === 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <form
                        onSubmit={handleAddDeliveryMan}
                        className="lg:col-span-5 bg-white rounded-2xl border border-[#E21B70]/25 p-5 space-y-3"
                      >
                        <div>
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#E21B70]">
                            {lang === 'bn' ? 'দ্রুত শুরু করুন' : 'Quick Setup'}
                          </p>
                          <h3 className="text-sm font-bold text-[#2E3138] mt-0.5">
                            {lang === 'bn'
                              ? 'নিজস্ব ডেলিভারি ম্যান যোগ করে জোন দিন'
                              : 'Add Your Own Delivery Man & Assign Zone'}
                          </h3>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {lang === 'bn'
                              ? 'রাইডার যোগ করলেই সাথে সাথে ম্যাপে জোন সেট করতে পারবেন।'
                              : 'Register your store delivery person here to assign their map zone right away.'}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'পুরো নাম' : 'Full Name'}
                            </label>
                            <input
                              required
                              value={dmName}
                              onChange={(e) => setDmName(e.target.value)}
                              placeholder="e.g. Arif Hasan"
                              className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                            </label>
                            <input
                              required
                              value={dmPhone}
                              onChange={(e) => setDmPhone(e.target.value)}
                              placeholder="017XXXXXXXX"
                              className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'ইমেইল (রাইডার লগইন)' : 'Email Address'}
                            </label>
                            <input
                              required
                              type="email"
                              value={dmEmail}
                              onChange={(e) => setDmEmail(e.target.value)}
                              placeholder="rider@restaurant.bd"
                              className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'প্রাথমিক জোন' : 'Initial Zone'}
                            </label>
                            <SelectWithCustom
                              required
                              lang={lang}
                              value={dmZone}
                              onChange={setDmZone}
                              storageKey="bd_areas"
                              ariaLabel="Initial delivery zone"
                              customOptionLabel={lang === 'bn' ? '+ কাস্টম জোন...' : '+ Custom Zone...'}
                              presets={getBangladeshAreaSelectPresets(lang)}
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'যানবাহন' : 'Vehicle Type'}
                            </label>
                            <select
                              value={dmVehicle}
                              onChange={(e) => setDmVehicle(e.target.value)}
                              className="w-full px-2.5 py-2 border border-neutral-200 rounded-lg bg-white"
                            >
                              <option value="Motorbike">Motorbike</option>
                              <option value="Bicycle">Bicycle</option>
                              <option value="E-Bike">E-Bike / Scooter</option>
                              <option value="On Foot">On Foot</option>
                            </select>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={addingDeliveryMan}
                          className="w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
                        >
                          {addingDeliveryMan
                            ? lang === 'bn'
                              ? 'যোগ হচ্ছে...'
                              : 'Adding Delivery Man...'
                            : lang === 'bn'
                            ? 'ডেলিভারি ম্যান যোগ করুন ও জোন খুলুন'
                            : 'Add Delivery Man & Open Map Zone'}
                        </button>
                      </form>

                      <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-4 space-y-2">
                        <p className="text-xs font-bold text-[#2E3138]">
                          {lang === 'bn'
                            ? 'ঢাকা ও স্টোর ডেলিভারি জোন প্রিভিউ'
                            : 'Store & Dhaka Delivery Zones Preview'}
                        </p>
                        <DhakaMapPicker
                          mapsApiKey={mapsApiKey}
                          lang={lang}
                          center={{
                            lat: Number(activeStoreForActions?.lat) || BANGLADESH_AREAS[0].lat,
                            lng: Number(activeStoreForActions?.lng) || BANGLADESH_AREAS[0].lng,
                          }}
                          markerLabel={
                            activeStoreForActions
                              ? lang === 'bn'
                                ? activeStoreForActions.nameBn
                                : activeStoreForActions.name
                              : 'Dhaka Delivery Zones'
                          }
                          pinType="vendor"
                          restaurantName={activeStoreForActions?.name}
                          riderPoint={vendorLiveMapState.riderPoint}
                          riderTarget={vendorLiveMapState.riderTarget}
                          riderVehicleType={vendorLiveMapState.riderVehicleType}
                          animateRiderVehicle={vendorLiveMapState.animateRiderVehicle}
                          cruiseRiderAlongRoute={vendorLiveMapState.cruiseAlongRoute}
                          trackingStatus={vendorLiveMapState.trackingStatus}
                          extraRiders={vendorLiveMapState.extraRiders}
                          riderZones={
                            activeStoreForActions
                              ? [
                                  ...ownerZoneOverlays,
                                  buildRestaurantZoneMapOverlay(
                                    activeStoreForActions,
                                    deliveryFinancialConfig.restaurantZoneOverrides?.[
                                      activeStoreForActions.id
                                    ]
                                  ),
                                ]
                              : ownerZoneOverlays
                          }
                          showRiderZones
                          disableInteractiveOriginLine
                          hidePositioningControls
                          fitMode="dhaka_zones"
                          heightClass="h-[320px]"
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                            {lang === 'bn'
                              ? `নিজস্ব ডেলিভারি ম্যান তালিকা (${ownRiders.length})`
                              : `Select Rider to Edit Zone (${ownRiders.length})`}
                          </h3>
                          <span className="text-[11px] text-neutral-500">
                            {lang === 'bn'
                              ? 'যেকোনো রাইডার কার্ডে ক্লিক করলে নিচের ম্যাপে তার জোন খুলবে'
                              : 'Click any rider card to focus and edit their zone on the map'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {ownRiders.map((r) => {
                            const savedArea =
                              r.assignedArea ||
                              deliveryFinancialConfig.riderAssignedAreas?.[r.uid] ||
                              null;
                            const isSelected =
                              (editingRiderAreaId ?? ownRiders[0]?.id) === r.id;
                            return (
                              <div
                                key={r.uid}
                                data-testid={`my-rider-zone-card-${r.id}`}
                                className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2.5 text-xs ${
                                  isSelected
                                    ? 'border-[#E21B70] bg-[#FFF5F9] ring-1 ring-[#E21B70]/25'
                                    : 'border-neutral-200 bg-white hover:border-[#E21B70]/50'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="font-bold text-[#2E3138] truncate">
                                        {r.fullName}
                                      </p>
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                          r.isAvailable
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-neutral-100 text-neutral-500'
                                        }`}
                                      >
                                        {r.isAvailable ? 'Online' : 'Offline'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-neutral-500 tabular-nums truncate mt-0.5">
                                      {r.phone} · {r.vehicleType}
                                    </p>
                                    <p className="text-[11px] font-semibold text-emerald-700 mt-1 truncate">
                                      {savedArea
                                        ? `${
                                            lang === 'bn'
                                              ? savedArea.areaNameBn
                                              : savedArea.areaName
                                          } (${(savedArea.radiusMeters / 1000).toFixed(1)} km)`
                                        : r.zone}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={Boolean(busyActions[`rider-avail-${r.id}`])}
                                    onClick={() => handleToggleOwnRiderAvailability(r)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-200 bg-white text-[10px] font-bold text-neutral-600 hover:border-[#E21B70] shrink-0 disabled:opacity-60"
                                  >
                                    {busyActions[`rider-avail-${r.id}`] && (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    )}
                                    <span>{r.isAvailable ? 'Set Offline' : 'Set Online'}</span>
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => openOwnRiderAreaEditor(r)}
                                  className={`w-full py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center justify-center gap-1.5 transition-colors ${
                                    isSelected
                                      ? 'bg-[#E21B70] text-white'
                                      : 'bg-[#FFF0F6] text-[#E21B70] hover:bg-[#FFE4EF]'
                                  }`}
                                >
                                  <MapPin className="w-3.5 h-3.5" />
                                  <span>
                                    {isSelected
                                      ? lang === 'bn'
                                        ? 'ম্যাপে নির্বাচিত'
                                        : 'Active on Map'
                                      : lang === 'bn'
                                      ? 'ম্যাপে জোন এডিট করুন'
                                      : 'Select & Edit Zone'}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {renderMyRiderZoneEditor(true)}
                    </>
                  )}
                </div>
              )}

              {/* ---------------- TAB 4: CONTACT ADMIN ---------------- */}
              {tab === 'messages' && (
                <div
                  data-testid="vendor-messages-panel"
                  className="bg-white rounded-2xl border border-neutral-200 overflow-hidden flex flex-col min-h-[580px] max-h-[680px]"
                >
                  <div className="px-5 py-3.5 border-b border-neutral-200 flex flex-col gap-3 bg-neutral-50/70">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-[#E21B70]" />
                          <span>
                            {lang === 'bn'
                              ? 'অ্যাডমিন ও সাপোর্ট টিমের সাথে সরাসরি যোগাযোগ'
                              : 'Direct Contact with Platform Admin'}
                          </span>
                          {activeStoreForActions && (
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                normalizeStoreType(activeStoreForActions.storeType) === 'shop'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-[#FFF0F6] text-[#E21B70]'
                              }`}
                            >
                              {normalizeStoreType(activeStoreForActions.storeType) === 'shop'
                                ? lang === 'bn'
                                  ? 'শপ'
                                  : 'Shop'
                                : lang === 'bn'
                                ? 'রেস্টুরেন্ট'
                                : 'Restaurant'}
                            </span>
                          )}
                        </h2>
                        <p className="text-[11px] text-neutral-500">
                          {lang === 'bn'
                            ? 'পেআউট, রাইডার, অর্ডার, অনুমোদন বা মেনু/স্টক সংক্রান্ত যেকোনো সাহায্য সরাসরি অ্যাডমিনকে জানান।'
                            : 'Contact Admin directly for store approvals, payouts, dispatch support, or menu/stock updates.'}
                        </p>
                      </div>

                      {allRestaurants.length > 1 && (
                        <select
                          value={activeMsgStoreId}
                          onChange={(e) => setMsgStoreId(Number(e.target.value))}
                          aria-label="Select store thread"
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#2E3138]"
                        >
                          {allRestaurants.map((r) => (
                            <option key={r.id} value={r.id}>
                              {normalizeStoreType(r.storeType) === 'shop' ? '[Shop] ' : '[Rest] '}
                              {lang === 'bn' ? r.nameBn : r.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div
                      data-testid="vendor-admin-direct-contact-bar"
                      className="flex flex-wrap items-center gap-2"
                    >
                      <a
                        href="tel:+8801712345678"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-50 text-[11px] font-semibold text-[#2E3138]"
                      >
                        <Phone className="w-3 h-3 text-emerald-600" />
                        <span>
                          {lang === 'bn' ? 'অ্যাডমিন কল:' : 'Call Admin:'} +8801712345678
                        </span>
                      </a>
                      <a
                        href={buildWhatsAppSupportUrl(
                          '8801712345678',
                          `Hello Foodron BD Admin! From ${
                            activeStoreForActions?.name || restaurant?.name || user.fullName
                          }`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-800"
                      >
                        <span>WhatsApp</span>
                      </a>
                      <a
                        href={buildMessengerUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[11px] font-semibold text-sky-800"
                      >
                        <span>Messenger</span>
                      </a>
                      <a
                        href={`mailto:${PRIMARY_SUPER_ADMIN_EMAIL}?subject=${encodeURIComponent(
                          `Store Support - ${
                            activeStoreForActions?.name || restaurant?.name || 'Partner'
                          }`
                        )}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-50 text-[11px] font-semibold text-neutral-700"
                      >
                        <Mail className="w-3 h-3 text-[#E21B70]" />
                        <span>{PRIMARY_SUPER_ADMIN_EMAIL}</span>
                      </a>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#FAFAFB]">
                    {visibleMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center text-xs text-neutral-500 gap-2">
                        <MessageSquare className="w-6 h-6 text-[#E21B70]/60" />
                        <p>
                          {lang === 'bn'
                            ? 'এখনো কোনো মেসেজ নেই। নিচের কুইক টপিক বা বক্স থেকে অ্যাডমিনকে মেসেজ পাঠান।'
                            : 'No messages yet. Pick a quick topic or send a direct message to Admin below.'}
                        </p>
                      </div>
                    ) : (
                      visibleMessages.map((msg) => {
                        const isFromAdmin =
                          msg.senderRole === 'admin' || msg.senderRole === 'super_admin';
                        const isMine = !isFromAdmin;
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                                isMine
                                  ? 'bg-[#E21B70] text-white'
                                  : 'bg-white border border-neutral-200 text-[#2E3138]'
                              }`}
                            >
                              <p
                                className={`text-[10px] font-bold uppercase ${
                                  isMine ? 'text-white/80' : 'text-[#E21B70]'
                                }`}
                              >
                                {isMine
                                  ? msg.senderName
                                  : `Admin · ${msg.senderName}`}
                              </p>
                              <p className="whitespace-pre-wrap leading-relaxed text-[13px]">
                                {msg.message}
                              </p>
                              <p
                                className={`text-[10px] tabular-nums ${
                                  isMine ? 'text-white/75' : 'text-neutral-400'
                                }`}
                              >
                                {new Date(msg.createdAt).toLocaleString()}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <div className="px-3.5 pt-2.5 pb-1 border-t border-neutral-200 bg-neutral-50/60 flex flex-wrap gap-1.5">
                    {(lang === 'bn'
                      ? [
                          {
                            label: 'অনুমোদন / ভেরিফিকেশন',
                            text: 'হ্যালো অ্যাডমিন, আমাদের স্টোর অনুমোদন ও ভেরিফিকেশন স্ট্যাটাসটি একটু চেক করবেন কি?',
                          },
                          {
                            label: 'পেআউট সহায়তা',
                            text: 'হ্যালো অ্যাডমিন, আমাদের পেআউট সেটেলমেন্ট নিয়ে একটু কথা বলতে চাই।',
                          },
                          {
                            label: 'মেনু / স্টক আপডেট',
                            text: 'হ্যালো অ্যাডমিন, আমাদের পণ্য/মেনু ও স্টক আপডেট সংক্রান্ত সহায়তা প্রয়োজন।',
                          },
                          {
                            label: 'রাইডার ডিসপ্যাচ',
                            text: 'হ্যালো অ্যাডমিন, চলমান অর্ডারের রাইডার ডিসপ্যাচ সাপোর্ট প্রয়োজন।',
                          },
                        ]
                      : [
                          {
                            label: 'Approval Check',
                            text: 'Hello Admin, please check our store approval and verification status.',
                          },
                          {
                            label: 'Payout Support',
                            text: 'Hello Admin, we need an update regarding our pending payout settlement.',
                          },
                          {
                            label: 'Menu / Stock Help',
                            text: 'Hello Admin, we need assistance with our product/menu listing and stock.',
                          },
                          {
                            label: 'Rider Dispatch',
                            text: 'Hello Admin, we need rider dispatch support for an active order.',
                          },
                        ]
                    ).map((topic) => (
                      <button
                        key={topic.label}
                        type="button"
                        onClick={() => setMsgText(topic.text)}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] hover:text-[#E21B70] text-[11px] font-semibold text-neutral-700"
                      >
                        + {topic.label}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={handleSendAdminMessage}
                    className="p-3.5 bg-white flex items-center gap-2"
                  >
                    <input
                      type="text"
                      data-testid="vendor-message-input"
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'অ্যাডমিনকে মেসেজ লিখুন...'
                          : 'Write a message to Foodron BD Admin...'
                      }
                      className="flex-1 px-3.5 py-2 text-xs sm:text-sm border border-neutral-200 rounded-xl focus:outline-none focus:border-[#E21B70]"
                    />
                    <button
                      type="submit"
                      data-testid="vendor-message-send-btn"
                      disabled={sendingMsg || !msgText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'পাঠান' : 'Send'}</span>
                    </button>
                  </form>
                </div>
              )}

              {/* ---------------- TAB 5: ANALYTICS ---------------- */}
              {tab === 'analytics' && (
                <div className="space-y-6" data-testid="vendor-analytics-panel">
                  <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-bold text-base text-[#2E3138]">
                        {lang === 'bn'
                          ? isShopWorkspace
                            ? 'দৈনিক ও মাসিক অর্ডার, আয় এবং শীর্ষ বিক্রিত পণ্য বিশ্লেষণ'
                            : 'দৈনিক ও মাসিক অর্ডার, আয় এবং জনপ্রিয় খাবার বিশ্লেষণ'
                          : isShopWorkspace
                          ? 'Order Trends, Revenue & Top-Selling Product Analytics'
                          : 'Order Trends, Revenue & Top-Selling Food Analytics'}
                      </h2>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {lang === 'bn'
                          ? isShopWorkspace
                            ? 'আপনার শপের রিয়েল-টাইম অর্ডার ডেটা থেকে তৈরি চার্ট'
                            : 'আপনার কিচেনের রিয়েল-টাইম অর্ডার ডেটা থেকে তৈরি চার্ট'
                          : isShopWorkspace
                          ? 'Live performance metrics computed from non-cancelled shop orders'
                          : 'Live performance metrics computed from non-cancelled restaurant orders'}
                      </p>
                    </div>

                    <div className="inline-flex rounded-xl border border-neutral-200 p-1 bg-neutral-50">
                      <button
                        type="button"
                        onClick={() => setTrendRange('daily')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          trendRange === 'daily'
                            ? 'bg-[#E21B70] text-white'
                            : 'text-neutral-600 hover:text-[#2E3138]'
                        }`}
                      >
                        {lang === 'bn' ? 'দৈনিক' : 'Daily View'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrendRange('monthly')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          trendRange === 'monthly'
                            ? 'bg-[#E21B70] text-white'
                            : 'text-neutral-600 hover:text-[#2E3138]'
                        }`}
                      >
                        {lang === 'bn' ? 'মাসিক' : 'Monthly View'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'সক্রিয় অর্ডার' : 'Active Orders'}
                      </p>
                      <p className="text-2xl font-bold text-[#2E3138] mt-1">
                        {analytics.totalOrders}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'ডেলিভারি সম্পন্ন' : 'Delivered'}
                      </p>
                      <p className="text-2xl font-bold text-emerald-700 mt-1">
                        {analytics.deliveredOrders}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'গড় অর্ডার মূল্য' : 'Avg Order Value'}
                      </p>
                      <p className="text-2xl font-bold text-[#2E3138] mt-1">
                        {formatBdt(analytics.avgOrderValue, lang)}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'মোট আয় (নিট)' : 'Net Food Revenue'}
                      </p>
                      <p className="text-2xl font-bold text-[#E21B70] mt-1">
                        {formatBdt(analytics.netVendorRevenue, lang)}
                      </p>
                    </div>
                  </div>

                  {activeTrendSeries.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center text-sm text-neutral-500">
                      {lang === 'bn'
                        ? 'চার্ট দেখার জন্য এখনও কোনো অর্ডার ডেটা নেই।'
                        : 'No order data yet to render revenue trends.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-5">
                        <h3 className="font-bold text-sm text-[#2E3138] mb-1">
                          {trendRange === 'daily'
                            ? lang === 'bn'
                              ? 'দৈনিক বিক্রয় ও নিট আয় (৳)'
                              : 'Daily Gross Sales vs Net Vendor Revenue (৳)'
                            : lang === 'bn'
                            ? 'মাসিক বিক্রয় ও নিট আয় (৳)'
                            : 'Monthly Gross Sales vs Net Vendor Revenue (৳)'}
                        </h3>
                        <p className="text-xs text-neutral-500 mb-4">
                          {lang === 'bn'
                            ? 'কমিশন বাদে রেস্টুরেন্টের প্রকৃত আয়'
                            : 'Comparing gross food sales and net vendor payout'}
                        </p>
                        <div className="h-[280px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            {activeTrendSeries.length < 2 ? (
                              <BarChart
                                data={activeTrendSeries}
                                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="#eceef2" />
                                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} />
                                <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} />
                                <Tooltip
                                  formatter={(val: unknown) => [
                                    `৳${Number(val || 0).toLocaleString()}`,
                                    undefined,
                                  ]}
                                  contentStyle={{
                                    borderRadius: 12,
                                    borderColor: '#e5e7eb',
                                    fontSize: 12,
                                  }}
                                />
                                <Legend wrapperStyle={{ fontSize: 12 }} />
                                <Bar
                                  dataKey="grossRevenue"
                                  name={lang === 'bn' ? 'মোট বিক্রয় (৳)' : 'Gross Sales (৳)'}
                                  fill="#2E3138"
                                  radius={[6, 6, 0, 0]}
                                  maxBarSize={72}
                                />
                                <Bar
                                  dataKey="netRevenue"
                                  name={lang === 'bn' ? 'নিট আয় (৳)' : 'Net Earnings (৳)'}
                                  fill="#E21B70"
                                  radius={[6, 6, 0, 0]}
                                  maxBarSize={72}
                                />
                              </BarChart>
                            ) : (
                              <AreaChart
                                data={activeTrendSeries}
                                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                              >
                                <defs>
                                  <linearGradient id="vendorNetGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#E21B70" stopOpacity={0.28} />
                                    <stop offset="95%" stopColor="#E21B70" stopOpacity={0.02} />
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#eceef2" />
                                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} />
                                <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} />
                                <Tooltip
                                  formatter={(val: unknown) => [
                                    `৳${Number(val || 0).toLocaleString()}`,
                                    undefined,
                                  ]}
                                  contentStyle={{
                                    borderRadius: 12,
                                    borderColor: '#e5e7eb',
                                    fontSize: 12,
                                  }}
                                />
                                <Legend wrapperStyle={{ fontSize: 12 }} />
                                <Area
                                  type="monotone"
                                  dataKey="grossRevenue"
                                  name={lang === 'bn' ? 'মোট বিক্রয় (৳)' : 'Gross Sales (৳)'}
                                  stroke="#2E3138"
                                  strokeWidth={2}
                                  fillOpacity={0.08}
                                  fill="#2E3138"
                                />
                                <Area
                                  type="monotone"
                                  dataKey="netRevenue"
                                  name={lang === 'bn' ? 'নিট আয় (৳)' : 'Net Earnings (৳)'}
                                  stroke="#E21B70"
                                  strokeWidth={2.5}
                                  fillOpacity={1}
                                  fill="url(#vendorNetGrad)"
                                />
                              </AreaChart>
                            )}
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-5">
                        <h3 className="font-bold text-sm text-[#2E3138] mb-1">
                          {trendRange === 'daily'
                            ? lang === 'bn'
                              ? 'দৈনিক অর্ডার সংখ্যা'
                              : 'Daily Order Volume'
                            : lang === 'bn'
                            ? 'মাসিক অর্ডার সংখ্যা'
                            : 'Monthly Order Volume'}
                        </h3>
                        <p className="text-xs text-neutral-500 mb-4">
                          {lang === 'bn'
                            ? 'প্রতিদিন বা প্রতি মাসে প্রাপ্ত অর্ডার'
                            : 'Total non-cancelled orders per period'}
                        </p>
                        <div className="h-[280px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={activeTrendSeries}
                              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="#eceef2" />
                              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} />
                              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7280' }} />
                              <Tooltip
                                contentStyle={{
                                  borderRadius: 12,
                                  borderColor: '#e5e7eb',
                                  fontSize: 12,
                                }}
                              />
                              <Bar
                                dataKey="orders"
                                name={lang === 'bn' ? 'অর্ডার সংখ্যা' : 'Orders'}
                                fill="#E21B70"
                                radius={[6, 6, 0, 0]}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200 p-5">
                        <h3 className="font-bold text-sm text-[#2E3138] mb-1">
                          {lang === 'bn'
                            ? 'সবচেয়ে বেশি বিক্রিত খাবার'
                            : 'Top-Selling Food Items (Units Sold)'}
                        </h3>
                        <p className="text-xs text-neutral-500 mb-4">
                          {lang === 'bn'
                            ? 'পরিমাণ অনুযায়ী সেরা ৬টি আইটেম'
                            : 'Ranked by total portions ordered'}
                        </p>
                        {topChartItems.length === 0 ? (
                          <p className="text-xs text-neutral-500 py-10 text-center">
                            No dish breakdown yet.
                          </p>
                        ) : (
                          <div className="h-[260px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                layout="vertical"
                                data={topChartItems}
                                margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="#eceef2" />
                                <XAxis
                                  type="number"
                                  allowDecimals={false}
                                  tick={{ fontSize: 11, fill: '#6b7280' }}
                                />
                                <YAxis
                                  type="category"
                                  dataKey="shortName"
                                  width={125}
                                  tick={{ fontSize: 11, fill: '#2E3138' }}
                                />
                                <Tooltip
                                  contentStyle={{
                                    borderRadius: 12,
                                    borderColor: '#e5e7eb',
                                    fontSize: 12,
                                  }}
                                />
                                <Bar
                                  dataKey="quantitySold"
                                  name={lang === 'bn' ? 'বিক্রিত সংখ্যা' : 'Units Sold'}
                                  radius={[0, 6, 6, 0]}
                                >
                                  {topChartItems.map((_, idx) => (
                                    <Cell
                                      key={`cell-${idx}`}
                                      fill={
                                        idx === 0 ? '#E21B70' : idx === 1 ? '#C4135E' : '#33373D'
                                      }
                                    />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200 p-5 overflow-x-auto">
                        <h3 className="font-bold text-sm text-[#2E3138] mb-3">
                          {lang === 'bn'
                            ? 'শীর্ষ বিক্রিত পণ্যের তালিকা'
                            : isShopWorkspace
                            ? 'Top Product Revenue Breakdown'
                            : 'Top Dish Revenue Breakdown'}
                        </h3>
                        <table className="w-full text-xs text-left tabular-nums">
                          <thead>
                            <tr className="border-b border-neutral-200 text-neutral-500">
                              <th className="py-2">#</th>
                              <th className="py-2">{isShopWorkspace ? 'Product' : 'Dish'}</th>
                              <th className="py-2 text-right">Qty Sold</th>
                              <th className="py-2 text-right">Revenue</th>
                            </tr>
                          </thead>
                          <tbody>
                            {analytics.topSellingItems.slice(0, 8).map((item, idx) => (
                              <tr
                                key={`${item.foodItemId}-${item.name}`}
                                className="border-b border-neutral-100"
                              >
                                <td className="py-2.5 font-bold text-[#E21B70]">{idx + 1}</td>
                                <td className="py-2.5">
                                  <p className="font-semibold text-[#2E3138]">
                                    {lang === 'bn' ? item.nameBn : item.name}
                                  </p>
                                  <p className="text-[11px] text-neutral-400">{item.category}</p>
                                </td>
                                <td className="py-2.5 text-right font-semibold">
                                  {item.quantitySold}
                                </td>
                                <td className="py-2.5 text-right font-bold text-emerald-700">
                                  {formatBdt(item.revenue, lang)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ---------------- TAB 6: EARNINGS & PAYOUTS ---------------- */}
              {tab === 'earnings' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'মোট সেটেলড বিক্রয়' : 'Settled Gross Sales'}
                      </p>
                      <p className="text-2xl font-bold text-[#2E3138] mt-1">
                        {formatBdt(totalGross, lang)}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                      <p className="text-xs text-neutral-500">
                        {lang === 'bn' ? 'রেস্টুরেন্ট নিট আয়' : 'Net Vendor Earnings'}
                      </p>
                      <p className="text-2xl font-bold text-[#E21B70] mt-1">
                        {formatBdt(totalNet, lang)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8 bg-white rounded-2xl border border-neutral-200 p-5 overflow-x-auto">
                      <h2 className="font-bold text-sm text-[#2E3138] mb-3">
                        {lang === 'bn' ? 'কমিশন ও নিট আয়ের হিসাব' : 'Immutable Commission Ledger'}
                      </h2>
                      <table className="w-full text-xs text-left tabular-nums">
                        <thead>
                          <tr className="border-b border-neutral-200 text-neutral-500">
                            <th className="py-2">Type</th>
                            <th className="py-2">Note</th>
                            <th className="py-2 text-right">Gross</th>
                            <th className="py-2 text-right">Commission</th>
                            <th className="py-2 text-right">Net Vendor</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ledger.map((row) => (
                            <tr key={row.id} className="border-b border-neutral-100">
                              <td className="py-2.5 font-semibold uppercase">
                                {row.entryType.replace('_', ' ')}
                              </td>
                              <td className="py-2.5 text-neutral-600">{row.note}</td>
                              <td className="py-2.5 text-right">
                                {formatBdt(row.grossAmount, lang)}
                              </td>
                              <td className="py-2.5 text-right text-amber-700">
                                {formatBdt(row.commissionAmount, lang)}
                              </td>
                              <td className="py-2.5 text-right font-bold text-emerald-700">
                                {formatBdt(row.netRestaurantAmount, lang)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="lg:col-span-4 space-y-4">
                      <form
                        onSubmit={handleRequestPayout}
                        className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
                      >
                        <h2 className="font-bold text-sm text-[#2E3138]">
                          {lang === 'bn' ? 'পেআউট অনুরোধ করুন' : 'Request Vendor Payout'}
                        </h2>
                        <p className="text-xs text-neutral-500">
                          {(activeStoreForActions || restaurant).payoutMethod.toUpperCase()} ·{' '}
                          {(activeStoreForActions || restaurant).payoutAccount}
                        </p>
                        <input
                          type="number"
                          min="100"
                          value={payoutAmt}
                          onChange={(e) => setPayoutAmt(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                        />
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-[#E21B70] text-white text-xs font-semibold"
                        >
                          {lang === 'bn' ? 'পেআউট সাবমিট করুন' : 'Submit Payout Request'}
                        </button>
                      </form>

                      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-2.5">
                        <h3 className="font-bold text-xs text-neutral-700 uppercase">
                          {lang === 'bn' ? 'সাম্প্রতিক পেআউট' : 'Payout History'}
                        </h3>
                        {payouts.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-xs border-b border-neutral-100 pb-2"
                          >
                            <div>
                              <p className="font-semibold text-[#2E3138] tabular-nums">
                                {formatBdt(p.amount, lang)}
                              </p>
                              <p className="text-neutral-500 uppercase">{p.method}</p>
                            </div>
                            <span className="font-bold uppercase text-neutral-700">{p.status}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- TAB 7: STORE SETTINGS ---------------- */}
              {tab === 'settings' && (
                <div className="space-y-5 max-w-2xl">
                  <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm text-[#2E3138]">
                          {lang === 'bn'
                            ? `রেস্টুরেন্ট শাখা সমূহ (${allRestaurants.length})`
                            : `Restaurant Branches (${allRestaurants.length})`}
                        </h3>
                        <p className="text-[11px] text-neutral-500">
                          {lang === 'bn'
                            ? 'একজন মালিক ১টি রেস্টুরেন্ট খুলতে পারবেন এবং তার অধীনে যেকোনো এলাকায় নতুন শাখা যোগ করতে পারবেন।'
                            : '1 restaurant per owner account — expand across Bangladesh by adding new branches under your restaurant.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openAddBranchModal}
                        className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'নতুন শাখা যোগ' : 'Add Branch'}</span>
                      </button>
                    </div>

                    <div className="divide-y divide-neutral-100 border-t border-neutral-100">
                      {allRestaurants.map((b) => (
                        <div
                          key={b.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#2E3138] truncate">
                              {lang === 'bn' ? b.nameBn : b.name}
                            </p>
                            <p className="text-[11px] text-neutral-500 truncate">
                              {b.area} · {b.address}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                b.status === 'approved'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {b.status}
                            </span>
                            {restaurant?.id !== b.id && (
                              <button
                                type="button"
                                onClick={() => setSelectedRestaurantId(b.id)}
                                className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-[11px] font-semibold"
                              >
                                {lang === 'bn' ? 'দেখুন' : 'Switch'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Restaurant Owner Own Delivery Zone Map Editor (Strictly Own Restaurant Only) */}
                  {activeStoreForActions && (() => {
                    const targetRest = activeStoreForActions;
                    const canEditOwnZone = isSuperAdmin || ownRestaurantIds.includes(targetRest.id);
                    const vendorZoneOverlay = buildRestaurantZoneMapOverlay(targetRest, zoneDraft);
                    return (
                      <div
                        data-testid="vendor-delivery-zone-card"
                        className="bg-white rounded-2xl border border-[#E21B70]/25 p-5 sm:p-6 space-y-4 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] text-[10px] font-extrabold uppercase tracking-wider">
                                {lang === 'bn' ? 'নিজস্ব ডেলিভারি জোন' : 'Own Restaurant Zone'}
                              </span>
                              <span className="text-[11px] font-semibold text-neutral-500">
                                {lang === 'bn' ? targetRest.nameBn : targetRest.name}
                              </span>
                            </div>
                            <h2 className="font-bold text-base text-[#2E3138] mt-1">
                              {lang === 'bn'
                                ? 'আপনার রেস্টুরেন্টের ডেলিভারি জোন ম্যাপে এডিট করুন'
                                : 'Edit Your Restaurant Delivery Zone on Map'}
                            </h2>
                            <p className="text-xs text-neutral-500">
                              {lang === 'bn'
                                ? 'ম্যাপে ক্লিক বা পিন টেনে শুধু আপনার নিজের রেস্টুরেন্টের কাভারেজ এলাকা, রেডিয়াস ও ডেলিভারি ফি নির্ধারণ করুন।'
                                : 'Click the map or drag the pink pin to adjust only your own restaurant delivery area, coverage radius, and delivery fee.'}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setZoneDraft((prev) => ({
                                ...prev,
                                lat: Number(targetRest.lat) || prev.lat,
                                lng: Number(targetRest.lng) || prev.lng,
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-[11px] font-semibold text-neutral-700"
                          >
                            {lang === 'bn' ? 'স্টোর পিনে সেন্টার করুন' : 'Center on Store Pin'}
                          </button>
                        </div>

                        <DhakaMapPicker
                          mapsApiKey={mapsApiKey}
                          lang={lang}
                          center={{ lat: zoneDraft.lat, lng: zoneDraft.lng }}
                          markerLabel={lang === 'bn' ? targetRest.nameBn : targetRest.name}
                          pinType="vendor"
                          restaurantName={targetRest.name}
                          riderZones={[vendorZoneOverlay]}
                          showRiderZones
                          selectedZoneCode={vendorZoneOverlay.zoneCode}
                          editableZoneCode={canEditOwnZone ? vendorZoneOverlay.zoneCode : null}
                          onMoveEditableZone={({ lat, lng }) => {
                            if (!canEditOwnZone) return;
                            setZoneDraft((prev) => ({
                              ...prev,
                              lat: Number(lat.toFixed(6)),
                              lng: Number(lng.toFixed(6)),
                            }));
                          }}
                          disableInteractiveOriginLine
                          hidePositioningControls
                          interactive={canEditOwnZone}
                          heightClass="h-[270px]"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'জোনের নাম (English)' : 'Zone Name (EN)'}
                            </label>
                            <input
                              type="text"
                              disabled={!canEditOwnZone}
                              value={zoneDraft.zoneName}
                              onChange={(e) =>
                                setZoneDraft((prev) => ({ ...prev, zoneName: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'জোনের নাম (বাংলা)' : 'Zone Name (BN)'}
                            </label>
                            <input
                              type="text"
                              disabled={!canEditOwnZone}
                              value={zoneDraft.zoneNameBn}
                              onChange={(e) =>
                                setZoneDraft((prev) => ({ ...prev, zoneNameBn: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <div className="flex items-center justify-between mb-1">
                              <label className="font-semibold text-neutral-700">
                                {lang === 'bn' ? 'ডেলিভারি কাভারেজ রেডিয়াস' : 'Delivery Coverage Radius'}
                              </label>
                              <span className="font-extrabold text-[#E21B70] tabular-nums">
                                {(zoneDraft.radiusMeters / 1000).toFixed(1)} km ({zoneDraft.radiusMeters} m)
                              </span>
                            </div>
                            <input
                              type="range"
                              aria-label="Restaurant delivery coverage radius"
                              disabled={!canEditOwnZone}
                              min={500}
                              max={10000}
                              step={100}
                              value={zoneDraft.radiusMeters}
                              onChange={(e) =>
                                setZoneDraft((prev) => ({
                                  ...prev,
                                  radiusMeters: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-[#E21B70]"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'জোন ডেলিভারি ফি (৳)' : 'Zone Delivery Fee (৳)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              disabled={!canEditOwnZone}
                              value={zoneDraft.deliveryFee}
                              onChange={(e) =>
                                setZoneDraft((prev) => ({
                                  ...prev,
                                  deliveryFee: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-bold tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-neutral-700 mb-1">
                              {lang === 'bn' ? 'জোন সেন্টার GPS' : 'Zone Center Coordinates'}
                            </label>
                            <div className="px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 text-[11px] font-mono-nums text-neutral-600 truncate">
                              {zoneDraft.lat.toFixed(4)}, {zoneDraft.lng.toFixed(4)}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100 text-xs">
                          <label className="inline-flex items-center gap-2 font-semibold text-neutral-700 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={!canEditOwnZone}
                              checked={zoneDraft.isEnabled}
                              onChange={(e) =>
                                setZoneDraft((prev) => ({ ...prev, isEnabled: e.target.checked }))
                              }
                              className="accent-[#E21B70]"
                            />
                            <span>
                              {lang === 'bn'
                                ? 'কাস্টমারদের জন্য নিজস্ব ডেলিভারি জোন চালু রাখুন'
                                : 'Enable custom restaurant delivery zone for customers'}
                            </span>
                          </label>

                          <button
                            type="button"
                            data-testid="vendor-save-zone-btn"
                            disabled={savingZone || !canEditOwnZone}
                            onClick={handleSaveOwnDeliveryZone}
                            className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
                          >
                            {savingZone
                              ? lang === 'bn'
                                ? 'সংরক্ষণ হচ্ছে...'
                                : 'Saving Zone...'
                              : lang === 'bn'
                              ? 'নিজস্ব জোন সংরক্ষণ করুন'
                              : 'Save My Delivery Zone'}
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4"
                  >
                    <h2 className="font-bold text-base text-[#2E3138]">
                      {lang === 'bn'
                        ? 'লোগো, ব্র্যান্ডিং ও ডেলিভারি সেটিংস'
                        : 'Restaurant Branding, Logo & Delivery Settings'}
                    </h2>

                  <div className="grid grid-cols-1 gap-4 p-4 rounded-xl bg-[#FAFAFB] border border-neutral-200">
                    <div className="space-y-1.5 text-xs">
                      <label className="block font-semibold text-neutral-700">
                        {lang === 'bn' ? 'রেস্টুরেন্ট লোগো ছবি (Logo)' : 'Restaurant Logo Image'}
                      </label>
                      <div className="flex items-center gap-2.5">
                        {editLogoUrl ? (
                          <img
                            src={editLogoUrl}
                            alt="Restaurant logo"
                            className="w-12 h-12 rounded-xl object-cover border border-neutral-200 bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl border border-dashed border-neutral-300 bg-white flex items-center justify-center text-neutral-400 shrink-0">
                            <Store className="w-5 h-5" />
                          </div>
                        )}
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] font-semibold shrink-0">
                          <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                          <span>{uploadingImage ? 'Uploading...' : 'Upload Logo'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) uploadProductPhoto(f, (url) => setEditLogoUrl(url));
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={editLogoUrl}
                          onChange={(e) => setEditLogoUrl(e.target.value)}
                          placeholder="https://... or /uploads/..."
                          className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                        />
                        {editLogoUrl && (
                          <button
                            type="button"
                            onClick={() => setEditLogoUrl('')}
                            aria-label="Clear restaurant logo"
                            className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-500 hover:text-red-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <label className="block font-semibold text-neutral-700">
                        {lang === 'bn'
                          ? 'রেস্টুরেন্ট কভার ছবি (Cover Banner)'
                          : 'Storefront Cover Image'}
                      </label>
                      <div className="flex items-center gap-2.5">
                        {editCoverUrl && (
                          <img
                            src={editCoverUrl}
                            alt="Restaurant cover"
                            className="w-16 h-12 rounded-lg object-cover border border-neutral-200 bg-neutral-100 shrink-0"
                          />
                        )}
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] font-semibold shrink-0">
                          <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                          <span>{uploadingImage ? 'Uploading...' : 'Upload Cover'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) uploadProductPhoto(f, (url) => setEditCoverUrl(url));
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={editCoverUrl}
                          onChange={(e) => setEditCoverUrl(e.target.value)}
                          placeholder="https://... or /uploads/..."
                          className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Opening Hours
                      </label>
                      <input
                        value={editHours}
                        onChange={(e) => setEditHours(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Delivery Mode
                      </label>
                      <select
                        value={editMode}
                        onChange={(e) => setEditMode(e.target.value as DeliveryMode)}
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                      >
                        <option value="platform">Foodron Own Rider</option>
                        <option value="third_party">Pathao Courier</option>
                        <option value="restaurant">Restaurant Own Fleet (Self-Delivery)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        {lang === 'bn' ? 'প্রাইসিং মোড' : 'Affiliate Pricing Mode'}
                      </label>
                      <select
                        value={editPricingMode}
                        onChange={(e) =>
                          setEditPricingMode(
                            e.target.value as 'commission_deduct' | 'affiliate_markup'
                          )
                        }
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                      >
                        <option value="affiliate_markup">Affiliate Markup (Base + Comm%)</option>
                        <option value="commission_deduct">Standard Commission Deduct</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        {lang === 'bn' ? 'রেস্টুরেন্ট ওয়েবসাইট মেনু URL' : 'Partner Menu Website URL'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={editSourceWebsiteUrl}
                          onChange={(e) => setEditSourceWebsiteUrl(e.target.value)}
                          placeholder="https://kacchibhai.com/menu"
                          className="flex-1 min-w-0 px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={syncingWebsiteMenu}
                          onClick={handleSyncVendorWebsiteMenu}
                          className="px-3 py-2 rounded-lg bg-[#2E3138] hover:bg-black text-white text-xs font-semibold shrink-0 disabled:opacity-50"
                        >
                          {syncingWebsiteMenu
                            ? lang === 'bn'
                              ? 'সিঙ্ক...'
                              : 'Sync...'
                            : lang === 'bn'
                            ? 'মেনু সিঙ্ক'
                            : 'Sync Menu'}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        {lang === 'bn'
                          ? 'ব্যবসার এলাকা (শুধুমাত্র ঢাকা সিটি + কাস্টম)'
                          : 'Business Area (Dhaka City Only + Custom)'}
                      </label>
                      <SelectWithCustom
                        required
                        lang={lang}
                        value={editArea}
                        onChange={setEditArea}
                        storageKey="bd_areas"
                        ariaLabel="Store business area"
                        placeholder={
                          lang === 'bn'
                            ? 'ঢাকার এলাকার নাম লিখুন (যেমন: মিরপুর ডিওএইচএস)'
                            : 'Type Dhaka area (e.g. Mirpur DOHS)'
                        }
                        customOptionLabel={
                          lang === 'bn'
                            ? '+ কাস্টম এলাকা যোগ করুন...'
                            : '+ Add Custom Area in Bangladesh...'
                        }
                        presets={getBangladeshAreaSelectPresets(lang)}
                        onSelectPreset={(val) => {
                          const found = BANGLADESH_AREAS.find((a) => a.name === val);
                          if (found) {
                            setEditCoords({ lat: found.lat, lng: found.lng });
                            const formatted = formatResolvedMapAddress({
                              areaName: found.name,
                              lat: found.lat,
                              lng: found.lng,
                            });
                            if (formatted) setEditAddress(formatted);
                          }
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        {lang === 'bn' ? 'স্টোর ঠিকানা' : 'Store Street Address'}
                      </label>
                      <input
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder={`Full address in ${editArea}, Bangladesh`}
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <DhakaMapPicker
                        mapsApiKey={mapsApiKey}
                        lang={lang}
                        center={editCoords}
                        markerLabel={(activeStoreForActions || restaurant).name}
                        pinType="vendor"
                        restaurantName={(activeStoreForActions || restaurant).name}
                        interactive
                        heightClass="h-[190px]"
                        onSelectLocation={(c) => {
                          setEditCoords({ lat: c.lat, lng: c.lng });
                          if (c.areaName) setEditArea(c.areaName);
                          const formatted = formatResolvedMapAddress({
                            displayName: c.displayName,
                            areaName: c.areaName,
                            lat: c.lat,
                            lng: c.lng,
                          });
                          if (formatted) setEditAddress(formatted);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Delivery Fee (BDT ৳)
                      </label>
                      <input
                        type="number"
                        value={editFee}
                        onChange={(e) => setEditFee(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Minimum Order (BDT ৳)
                      </label>
                      <input
                        type="number"
                        value={editMinOrder}
                        onChange={(e) => setEditMinOrder(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        {lang === 'bn' ? 'স্টোর অফার ডিসকাউন্ট (%)' : 'Storewide Offer Discount (%)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="90"
                        value={editDiscountPct}
                        onChange={(e) => setEditDiscountPct(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingSettings || uploadingImage}
                    className="px-5 py-2.5 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {savingSettings
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'সেটিংস ও লোগো সংরক্ষণ করুন'
                      : 'Save Settings & Branding'}
                  </button>
                  </form>
                </div>
              )}

              {/* ---------------- TAB 10: OWNER USER GUIDE (EN + বাংলা) ---------------- */}
              {tab === 'guide' && (
                <OnboardingGuidePanel
                  role="vendor"
                  appLang={lang}
                  variant="full"
                  storeType={isShopWorkspace ? 'shop' : 'restaurant'}
                  justCreatedAccount={justRegisteredVendor}
                  onNavigateTab={(targetTab) => selectTab(targetTab as VendorTab)}
                />
              )}
            </main>
          </div>

          {/* Edit Product & Stock Modal */}
          {editingItem && (
            <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
              <form
                onSubmit={handleSaveEditedItem}
                className="bg-white rounded-2xl border border-neutral-200 max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-[#2E3138]">
                    {lang === 'bn' ? 'প্রোডাক্ট ও স্টক সম্পাদনা' : 'Edit Product & Stock'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    aria-label="Close edit item dialog"
                    className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Stock & Availability Switches */}
                <div className="space-y-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#2E3138]">
                      {lang === 'bn' ? 'খাবারের স্টক অবস্থা' : 'Food Stock Status'}
                    </span>
                    <div
                      role="group"
                      aria-label={lang === 'bn' ? 'খাবারের স্টক অবস্থা' : 'Food Stock Status'}
                      className="inline-flex items-center gap-1.5"
                    >
                      <button
                        type="button"
                        data-testid="vendor-modal-stock-in"
                        aria-pressed={editingItem.inStock}
                        onClick={() => setEditingItem({ ...editingItem, inStock: true })}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          editingItem.inStock
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                            : 'bg-white border-neutral-200 text-neutral-600 hover:border-emerald-400 hover:text-emerald-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'খাবার আছে' : 'Available'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="vendor-modal-stock-out"
                        aria-pressed={!editingItem.inStock}
                        onClick={() => setEditingItem({ ...editingItem, inStock: false })}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          !editingItem.inStock
                            ? 'bg-red-600 border-red-600 text-white shadow-xs'
                            : 'bg-white border-neutral-200 text-neutral-600 hover:border-red-400 hover:text-red-700'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'খাবার শেষ' : 'Sold Out'}</span>
                      </button>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E3138] cursor-pointer pt-1 border-t border-neutral-200/80 w-full">
                    <input
                      type="checkbox"
                      checked={editingItem.isAvailable}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, isAvailable: e.target.checked })
                      }
                    />
                    <span>{lang === 'bn' ? 'মেনুতে দৃশ্যমান' : 'Available on Menu'}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Category
                    </label>
                    <SelectWithCustom
                      required
                      lang={lang}
                      value={editingItem.category}
                      onChange={(val) => setEditingItem({ ...editingItem, category: val })}
                      storageKey={isShopWorkspace ? 'shop_product_categories' : 'food_categories'}
                      ariaLabel="Edit product category"
                      customOptionLabel={
                        lang === 'bn' ? '+ কাস্টম ক্যাটাগরি যোগ...' : '+ Add Custom Category...'
                      }
                      presets={(isShopWorkspace
                        ? [...SHOP_PRODUCT_CATEGORIES, ...FOOD_CATEGORY_PRESET_OPTIONS]
                        : FOOD_CATEGORY_PRESET_OPTIONS
                      ).map((cat) => ({
                        value: cat,
                        label: cat,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Name (EN)
                    </label>
                    <input
                      required
                      value={editingItem.name}
                      onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Name (BN)
                    </label>
                    <input
                      required
                      value={editingItem.nameBn}
                      onChange={(e) => setEditingItem({ ...editingItem, nameBn: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Price (৳)
                    </label>
                    <input
                      required
                      type="number"
                      min="10"
                      value={editingItem.price}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, price: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Offer Price (Optional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editingItem.discountPrice ?? ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          discountPrice: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingItem.isPopular}
                        onChange={(e) =>
                          setEditingItem({ ...editingItem, isPopular: e.target.checked })
                        }
                      />
                      <span>{isShopWorkspace ? 'Bestseller Product' : 'Popular Dish'}</span>
                    </label>
                  </div>
                </div>

                {/* Unit, Pack Size & Numeric Stock inside Edit Modal */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'ইউনিট (Unit)' : 'Stock Unit'}
                    </label>
                    <select
                      data-testid="edit-product-stock-unit"
                      value={
                        inferProductPackMeta(
                          editingItem.name,
                          editingItem.stockUnit,
                          editingItem.unitMeasure
                        ).stockUnit
                      }
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          stockUnit: e.target.value as ProductStockUnit,
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-semibold border border-neutral-200 rounded-lg bg-white"
                    >
                      {PRODUCT_STOCK_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                          {lang === 'bn' ? u.labelBn : u.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'প্যাক সাইজ (যেমন 1, 500)' : 'Pack Size (e.g. 1, 500)'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      data-testid="edit-product-unit-measure"
                      value={editingItem.unitMeasure ?? ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          unitMeasure: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      placeholder="1"
                      className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'বর্তমান স্টক (খালি = ∞)' : 'Stock Quantity (blank = ∞)'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      data-testid="edit-product-stock-qty"
                      value={editingItem.stockQuantity ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const parsed = raw === '' ? null : Math.max(0, Number(raw));
                        setEditingItem({
                          ...editingItem,
                          stockQuantity: parsed,
                          inStock: parsed === null ? editingItem.inStock : parsed > 0,
                        });
                      }}
                      placeholder="∞ Unlimited"
                      className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-700">
                    {isShopWorkspace ? 'Product Image' : 'Dish Image'}
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-xs font-semibold">
                      <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                      <span>Upload New</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            uploadProductPhoto(file, (url) =>
                              setEditingItem((prev) => (prev ? { ...prev, imageUrl: url } : null))
                            );
                          }
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={editingItem.imageUrl}
                      onChange={(e) => setEditingItem({ ...editingItem, imageUrl: e.target.value })}
                      className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>

                {/* Product Variants (Size / Portion) & Add-ons inside Edit Modal */}
                <div className="space-y-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#2E3138]">
                      {lang === 'bn'
                        ? 'প্রোডাক্ট ভ্যারিয়েন্ট (সাইজ / পরিমাণ)'
                        : 'Product Variants (Size / Portion)'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingItem({
                          ...editingItem,
                          variationsJson: [
                            ...(editingItem.variationsJson || []),
                            { name: '', priceDelta: 0 },
                          ],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#E21B70] text-white text-[10px] font-semibold"
                    >
                      + {lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'Add Variant'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(editingItem.variationsJson || []).map((v, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={v.name}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              variationsJson: editingItem.variationsJson.map((row, i) =>
                                i === idx ? { ...row, name: e.target.value } : row
                              ),
                            })
                          }
                          placeholder="e.g. Half, Regular, Large"
                          aria-label={`Edit variant name ${idx + 1}`}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white"
                        />
                        <input
                          type="number"
                          value={v.priceDelta}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              variationsJson: editingItem.variationsJson.map((row, i) =>
                                i === idx
                                  ? { ...row, priceDelta: Number(e.target.value) || 0 }
                                  : row
                              ),
                            })
                          }
                          placeholder="+৳"
                          aria-label={`Edit variant price adjustment ${idx + 1}`}
                          className="w-24 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                        />
                        <button
                          type="button"
                          aria-label={`Delete edit variant ${idx + 1}`}
                          onClick={() =>
                            setEditingItem({
                              ...editingItem,
                              variationsJson:
                                editingItem.variationsJson.length > 1
                                  ? editingItem.variationsJson.filter((_, i) => i !== idx)
                                  : [{ name: 'Regular', priceDelta: 0 }],
                            })
                          }
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-200">
                    <span className="text-xs font-bold text-[#2E3138]">
                      {lang === 'bn' ? 'অতিরিক্ত অ্যাড-অন' : 'Optional Add-ons'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingItem({
                          ...editingItem,
                          addonsJson: [
                            ...(editingItem.addonsJson || []),
                            { name: '', price: 50 },
                          ],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white text-[#E21B70] text-[10px] font-semibold"
                    >
                      + {lang === 'bn' ? 'অ্যাড-অন' : 'Add Extra'}
                    </button>
                  </div>
                  {(editingItem.addonsJson || []).length > 0 && (
                    <div className="space-y-1.5">
                      {editingItem.addonsJson.map((addon, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={addon.name}
                            onChange={(e) =>
                              setEditingItem({
                                ...editingItem,
                                addonsJson: editingItem.addonsJson.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row
                                ),
                              })
                            }
                            placeholder="e.g. Borhani, Extra Cheese"
                            aria-label={`Edit add-on name ${idx + 1}`}
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white"
                          />
                          <input
                            type="number"
                            min="0"
                            value={addon.price}
                            onChange={(e) =>
                              setEditingItem({
                                ...editingItem,
                                addonsJson: editingItem.addonsJson.map((row, i) =>
                                  i === idx
                                    ? {
                                        ...row,
                                        price: Math.max(0, Number(e.target.value) || 0),
                                      }
                                    : row
                                ),
                              })
                            }
                            placeholder="৳"
                            aria-label={`Edit add-on price ${idx + 1}`}
                            className="w-24 px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                          />
                          <button
                            type="button"
                            aria-label={`Delete edit add-on ${idx + 1}`}
                            onClick={() =>
                              setEditingItem({
                                ...editingItem,
                                addonsJson: editingItem.addonsJson.filter((_, i) => i !== idx),
                              })
                            }
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={editingItem.description}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, description: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingEditItem}
                    className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {savingEditItem
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'পরিবর্তন সংরক্ষণ'
                      : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Add New Restaurant Branch Modal */}
          {showAddBranchModal && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Add restaurant branch"
              className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
            >
              <form
                onSubmit={handleCreateBranch}
                className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl my-8"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#E21B70]">
                      {lang === 'bn'
                        ? 'মাল্টি-ব্রাঞ্চ এক্সপানশন'
                        : 'Multi-Branch Expansion'}
                    </p>
                    <h3 className="font-bold text-lg text-[#2E3138]">
                      {isShopWorkspace
                        ? lang === 'bn'
                          ? 'নতুন শপ শাখা যোগ করুন'
                          : 'Add New Shop Branch'
                        : lang === 'bn'
                        ? 'নতুন শাখা যোগ করুন'
                        : 'Add New Restaurant Branch'}
                    </h3>
                    {(primaryOwnedRestaurant || restaurant) && (
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {isShopWorkspace
                          ? lang === 'bn'
                            ? 'মূল শপ:'
                            : 'Primary Shop:'
                          : lang === 'bn'
                          ? 'মূল রেস্টুরেন্ট:'
                          : 'Primary Restaurant:'}{' '}
                        <span className="font-bold text-[#2E3138]">
                          {(primaryOwnedRestaurant || restaurant)!.name}
                        </span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddBranchModal(false)}
                    aria-label="Close add branch modal"
                    className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label
                      htmlFor="branch-name-en"
                      className="block font-semibold text-neutral-700 mb-1"
                    >
                      {lang === 'bn' ? 'শাখার নাম (English)' : 'Branch Name (English)'} *
                    </label>
                    <input
                      id="branch-name-en"
                      required
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      placeholder="e.g. Banani Branch"
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="branch-name-bn"
                      className="block font-semibold text-neutral-700 mb-1"
                    >
                      {lang === 'bn' ? 'শাখার নাম (বাংলা, ঐচ্ছিক)' : 'Branch Name (Bangla, Optional)'}
                    </label>
                    <input
                      id="branch-name-bn"
                      value={branchNameBn}
                      onChange={(e) => setBranchNameBn(e.target.value)}
                      placeholder="যেমন: বনানী শাখা"
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'শাখার শহর / এলাকা' : 'Branch City / Area'} *
                    </label>
                    <SelectWithCustom
                      required
                      lang={lang}
                      value={branchArea}
                      onChange={setBranchArea}
                      storageKey="bd_areas"
                      ariaLabel="Branch area"
                      placeholder="Select or enter branch area"
                      presets={getBangladeshAreaSelectPresets(lang)}
                      onSelectPreset={(val) => {
                        const found = BANGLADESH_AREAS.find((a) => a.name === val);
                        if (found) {
                          setBranchCoords({ lat: found.lat, lng: found.lng });
                          if (!branchName.trim()) setBranchName(`${found.name} Branch`);
                        }
                      }}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="branch-phone"
                      className="block font-semibold text-neutral-700 mb-1"
                    >
                      {lang === 'bn' ? 'শাখার ফোন নম্বর' : 'Branch Phone'} *
                    </label>
                    <input
                      id="branch-phone"
                      required
                      value={branchPhone}
                      onChange={(e) => setBranchPhone(e.target.value)}
                      placeholder="+880 1711-000000"
                      className={`w-full px-3 py-2 text-sm border rounded-lg font-mono ${
                        branchPhone.trim() && !validateBangladeshPhone(branchPhone).valid
                          ? 'border-red-400 bg-red-50/40'
                          : 'border-neutral-200'
                      }`}
                    />
                    {branchPhone.trim() && (() => {
                      const res = validateBangladeshPhone(branchPhone);
                      return res.valid === false ? (
                        <p className="text-[11px] text-red-600 mt-1">{res.reason}</p>
                      ) : null;
                    })()}
                  </div>
                </div>

                <div className="text-xs">
                  <label
                    htmlFor="branch-address"
                    className="block font-semibold text-neutral-700 mb-1"
                  >
                    {lang === 'bn' ? 'শাখার সম্পূর্ণ ঠিকানা' : 'Branch Street Address'} *
                  </label>
                  <input
                    id="branch-address"
                    required
                    value={branchAddress}
                    onChange={(e) => setBranchAddress(e.target.value)}
                    placeholder={`Road, House, ${branchArea}, Bangladesh`}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>

                <div>
                  <DhakaMapPicker
                    mapsApiKey={mapsApiKey}
                    lang={lang}
                    center={branchCoords}
                    markerLabel={branchName || branchArea}
                    pinType="vendor"
                    restaurantName={branchName || (primaryOwnedRestaurant || restaurant)?.name}
                    interactive
                    heightClass="h-[180px]"
                    onSelectLocation={(loc) => {
                      setBranchCoords({ lat: loc.lat, lng: loc.lng });
                      if (loc.areaName && loc.areaName !== 'Current GPS') {
                        setBranchArea(loc.areaName);
                      }
                      const formatted = formatResolvedMapAddress({
                        displayName: loc.displayName,
                        areaName: loc.areaName,
                        lat: loc.lat,
                        lng: loc.lng,
                      });
                      if (formatted && !branchAddress.trim()) {
                        setBranchAddress(formatted);
                      }
                    }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'ডেলিভারি ফি (৳)' : 'Delivery Fee (৳)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={branchDeliveryFee}
                      onChange={(e) => setBranchDeliveryFee(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'মিনিমাম অর্ডার' : 'Min Order (৳)'}
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={5000}
                      value={branchMinOrder}
                      onChange={(e) => setBranchMinOrder(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      {lang === 'bn' ? 'ডেলিভারি' : 'Delivery Mode'}
                    </label>
                    <select
                      value={branchDeliveryMode}
                      onChange={(e) => setBranchDeliveryMode(e.target.value as DeliveryMode)}
                      className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                    >
                      <option value="platform">Foodron Rider</option>
                      <option value="third_party">Pathao Courier</option>
                      <option value="restaurant">Own Fleet</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={branchCopyMenu}
                    onChange={(e) => setBranchCopyMenu(e.target.checked)}
                    className="w-4 h-4 accent-[#E21B70] rounded"
                  />
                  <span className="font-semibold text-[#2E3138]">
                    {isShopWorkspace
                      ? lang === 'bn'
                        ? 'মূল শপের বর্তমান পণ্যগুলো এই শাখায় কপি করুন'
                        : 'Copy existing products from main shop to this branch'
                      : lang === 'bn'
                      ? 'মূল রেস্টুরেন্টের বর্তমান মেনু আইটেমগুলো এই শাখায় কপি করুন'
                      : 'Copy existing menu items from main restaurant to this branch'}
                  </span>
                </label>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddBranchModal(false)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={creatingBranch}
                    className="px-5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {creatingBranch
                      ? lang === 'bn'
                        ? 'শাখা তৈরি হচ্ছে...'
                        : 'Adding Branch...'
                      : lang === 'bn'
                      ? 'শাখা তৈরি করুন'
                      : 'Create Branch'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}

      {barcodeTarget && (
        <BarcodeModal
          open={Boolean(barcodeTarget)}
          onClose={() => setBarcodeTarget(null)}
          title={barcodeTarget.title}
          subtitle={barcodeTarget.subtitle}
          codes={barcodeTarget.codes}
          metaLines={barcodeTarget.metaLines}
          lang={lang}
        />
      )}
    </div>
  );
}
