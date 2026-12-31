import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Barcode,
  Bell,
  Bike,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  CreditCard,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LayoutTemplate,
  Loader2,
  LocateFixed,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ScanBarcode,
  Search,
  Send,
  Server,
  Settings,
  Shield,
  ShoppingBag,
  Sliders,
  Sparkles,
  Star,
  Store,
  Tag,
  Trash2,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, getAuthToken } from '../lib/api';
import { AdminSeoSection } from './AdminSeoSection';
import { BANGLADESH_AREAS, DHAKA_DELIVERY_ZONES, getBangladeshAreaSelectPresets } from '../lib/i18n';
import {
  emitLocalRealtimeSignal,
  playOrderAlertChime,
  useOrderSoundSetting,
  useRealtimeEvents,
} from '../lib/realtime';
import { DhakaMapPicker } from './DhakaMapPicker';
import { AdminRidersPanel } from './AdminRidersPanel';
import { SelectWithCustom } from './SelectWithCustom';
import { QRCodeModal } from './QRCodeModal';
import { BarcodeModal, type BarcodeCodeOption } from './BarcodeModal';
import { buildOrderBarcodeEntries, matchesBarcodeLookup } from '../lib/barcode';
import { compressImageFileToDataUrl } from '../lib/image-upload';
import {
  ALTERNATE_FOODRON_MONOGRAM_LOGO_URL,
  ALTERNATE_FOODRON_WING_LOGO_URL,
  BrandLogo,
  OFFICIAL_FOODRON_LOGO_URL,
} from './BrandLogo';
import { DhakaRestaurantsImportModal } from './DhakaRestaurantsImportModal';
import type { CuratedDhakaRestaurant } from '../lib/dhaka-restaurants-catalog';
import {
  validateBangladeshPhone,
  validateContactPhone,
  validateRiderNidOrLicense,
} from '../lib/order-security';
import {
  ADMIN_PIN_DEFAULT_EMAIL,
  AI_PROVIDER_PRESETS,
  type AiProviderType,
  buildDhakaZoneMapOverlays,
  buildWhatsAppSupportUrl,
  calculateSplitOrderFinancials,
  canActorDeleteUserAccount,
  canActorModifyUserAccount,
  CUISINE_PRESET_OPTIONS,
  DEFAULT_DELIVERY_FINANCIAL_CONFIG,
  type DeliveryFinancialConfig,
  deleteCustomZoneFromFinancialConfig,
  detectOrderBatchChanges,
  DHAKA_ZONE_PRESETS,
  FOOD_CATEGORY_PRESET_OPTIONS,
  formatBdt,
  formatResolvedMapAddress,
  getDishStockStatusMeta,
  getOrderEmailTemplatePreview,
  isOwnerRestaurant,
  isProtectedSuperAdminEmail,
  mergeDeliveryFinancialConfig,
  normalizeGoogleAnalyticsId,
  normalizeGoogleSiteVerificationToken,
  normalizeGoogleTagManagerId,
  normalizeMetaPixelId,
  ORDER_EMAIL_TEMPLATE_PRESETS,
  OrderStatus,
  PRIMARY_SUPER_ADMIN_EMAIL,
  RECOMMENDED_BANGLADESH_SEO_PRESET,
  resolveEmailLogRecipientRole,
  ROLE_EMAIL_TEMPLATE_PRESETS,
  type SeoAuditReport,
  VEHICLE_TYPE_PRESET_OPTIONS,
  type ZoneMapAreaOverride,
} from '../lib/marketplace-logic';
import { computeAffiliateMarkedUpPrice } from '../lib/affiliate-restaurant-logic';
import {
  formatOfferRemainingTime,
  fromDateTimeLocalInputValue,
  toDateTimeLocalInputValue,
} from '../lib/offer-countdown';
import {
  computeRestaurantLiveStatus,
  FOODRON_SERVICE_AREAS,
  getFoodronOrderStatusLabel,
  type AvailabilityOverride,
} from '../lib/foodron-directory-logic';
import {
  buildAllStoreContactThreads,
  filterAdminShopProducts,
  filterAdminShops,
  filterStoreContactThreads,
  IMG_SHOP_BANNER,
  normalizeStoreType,
  partitionStoresByType,
  SHOP_CUISINE_PRESETS,
  SHOP_PRODUCT_CATEGORIES,
  summarizeAdminShopsOverview,
} from '../lib/foodron-shops-logic';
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
import { DEFAULT_STOREFRONT_CONFIG, mergeStorefrontConfig } from '../lib/storefront-config';
import { BannerEditorModal } from './BannerEditorModal';
import type {
  AdminAiProvider,
  AdminEmailSettingsView,
  AdminPaymentGateway,
  AppUser,
  AuditLogItem,
  BackendStatusSummary,
  Coupon,
  CustomPromoBanner,
  DhakaZoneCoverageItem,
  FoodItem,
  FoodronServiceAreaItem,
  Lang,
  LedgerEntry,
  OrderEmailLog,
  OrderRecord,
  PaymentTransactionRecord,
  PayoutRecord,
  PlatformSettings,
  Restaurant,
  ReviewItem,
  RiderRecord,
  RiderWalletLedgerEntry,
  StorefrontConfig,
  VendorAdminMessage,
} from '../types/marketplace';

interface AdminUserRow {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  role: string;
  status: string;
}

interface AdminDashboardProps {
  lang: Lang;
  mapsApiKey?: string;
  currentUser: AppUser;
  onRestaurantsMutated: () => Promise<void>;
  onOpenVendorStore?: (restaurantId: number) => void;
  onTrackOrder?: (orderId: number) => void;
  onBack: () => void;
}

interface ProductFormState {
  id?: number;
  restaurantId: number;
  category: string;
  name: string;
  nameBn: string;
  description: string;
  imageUrl: string;
  price: string;
  basePrice: string;
  discountPrice: string;
  stockUnit: ProductStockUnit;
  unitMeasure: string;
  stockQuantity: string;
  inStock: boolean;
  isAvailable: boolean;
  isVisibleOnStorefront: boolean;
  isPopular: boolean;
  variations: Array<{ name: string; priceDelta: string }>;
  addons: Array<{ name: string; price: string }>;
}

interface RestaurantFormState {
  id?: number;
  name: string;
  nameBn: string;
  storeType: 'restaurant' | 'shop';
  cuisine: string;
  area: string;
  address: string;
  phone: string;
  email: string;
  lat: number;
  lng: number;
  description: string;
  logoUrl: string;
  coverUrl: string;
  deliveryTimeMin: string;
  deliveryFee: string;
  minOrder: string;
  priceTier: string;
  discountPct: string;
  openingHours: string;
  openingTime: string;
  closingTime: string;
  orderingEnabled: boolean;
  availabilityOverride: AvailabilityOverride;
  deliveryMode: 'platform' | 'restaurant' | 'third_party';
  sourceWebsiteUrl: string;
  pricingMode: 'commission_deduct' | 'affiliate_markup';
  commissionType: 'percentage' | 'fixed';
  commissionRate: string;
  fixedCommission: string;
  subscriptionPlan: 'free' | 'basic' | 'premium' | 'enterprise';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  isOpen: boolean;
  isSponsored: boolean;
  isNew: boolean;
}

interface OrderEditFormState {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  deliveryArea: string;
  deliveryInstructions: string;
  estimatedMinutes: string;
  deliveryFee: string;
  serviceFee: string;
  discountAmount: string;
  paymentMethod: string;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentSplitMode:
    | 'online_food_cash_delivery'
    | 'full_online'
    | 'legacy_cod'
    | 'pay_after_delivery_bkash';
  cashCollectionStatus: 'pending' | 'collected' | 'reversed';
  note: string;
}

interface CouponFormState {
  id: number;
  code: string;
  title: string;
  type: 'percentage' | 'fixed' | 'free_delivery';
  value: string;
  minOrder: string;
  maxDiscount: string;
  usageLimit: string;
  restaurantId: string;
  expiresAt: string;
  isActive: boolean;
}

interface UserFormState {
  id?: number;
  uid?: string;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  status: 'active' | 'suspended';
  password: string;
}

interface RiderFormState {
  id?: number;
  fullName: string;
  phone: string;
  email: string;
  vehicleType: string;
  zone: string;
  nidNumber: string;
  restaurantId: string;
  status: 'pending' | 'approved' | 'suspended';
  isAvailable: boolean;
}

interface ReviewFormState {
  id: number;
  customerName: string;
  rating: string;
  foodRating: string;
  comment: string;
}

interface DeleteConfirmState {
  kind: 'restaurant' | 'order' | 'user' | 'rider' | 'review' | 'coupon' | 'product';
  id: number;
  label: string;
}

interface GatewayFormState {
  isNew: boolean;
  code: string;
  name: string;
  nameBn: string;
  providerType: 'mfs' | 'card' | 'wallet' | 'cod' | 'custom';
  mode: 'sandbox' | 'live';
  isActive: boolean;
  apiBaseUrl: string;
  merchantId: string;
  apiKey: string;
  apiSecret: string;
  webhookSecret: string;
  instructions: string;
  sortOrder: string;
}

interface AiProviderFormState {
  isNew: boolean;
  code: string;
  name: string;
  providerType: AiProviderType;
  model: string;
  apiBaseUrl: string;
  apiKey: string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: string;
}

interface MessageThreadSummary {
  restaurantId: number;
  restaurantName: string;
  ownerUid: string;
  lastMessage: string;
  lastSenderRole: string;
  lastAt: string;
  unreadForAdmin: number;
  unreadForVendor: number;
}

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'pending_confirmation',
  'accepted',
  'rejected',
  'preparing',
  'ready',
  'on_the_way',
  'delivered',
  'cancelled',
];

function normalizeOrderStatusOptionValue(status: OrderStatus): OrderStatus {
  if (status === 'confirmed') return 'pending_confirmation';
  if (status === 'rider_assigned') return 'ready';
  if (status === 'picked_up') return 'on_the_way';
  return ORDER_STATUS_OPTIONS.includes(status) ? status : 'pending_confirmation';
}

export function AdminDashboard({
  lang,
  mapsApiKey = '',
  currentUser,
  onRestaurantsMutated,
  onOpenVendorStore,
  onTrackOrder,
  onBack,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<
    | 'overview'
    | 'frontend'
    | 'seo'
    | 'backend'
    | 'products'
    | 'restaurants'
    | 'shops'
    | 'orders'
    | 'riders'
    | 'messages'
    | 'finance'
    | 'coupons'
    | 'users'
  >('overview');
  const [loading, setLoading] = useState(true);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [products, setProducts] = useState<FoodItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [riders, setRiders] = useState<RiderRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [dhakaZoneCoverage, setDhakaZoneCoverage] = useState<DhakaZoneCoverageItem[]>([]);
  const [serviceAreas, setServiceAreas] = useState<FoodronServiceAreaItem[]>([]);
  const [savingServiceAreaCode, setSavingServiceAreaCode] = useState<string | null>(null);
  const [deliveryFinancialConfig, setDeliveryFinancialConfig] =
    useState<DeliveryFinancialConfig>(DEFAULT_DELIVERY_FINANCIAL_CONFIG);
  const [savingFinancialConfig, setSavingFinancialConfig] = useState(false);
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [riderWalletLedger, setRiderWalletLedger] = useState<RiderWalletLedgerEntry[]>([]);
  const [txFilter, setTxFilter] = useState<
    'all' | 'food_payment' | 'delivery_cash' | 'reversals' | 'settlements'
  >('all');
  const [settleModalRider, setSettleModalRider] = useState<RiderRecord | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMethod, setSettleMethod] = useState('cash');
  const [settleRef, setSettleRef] = useState('');
  const [settleNote, setSettleNote] = useState('');
  const [settlingCommission, setSettlingCommission] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Global Platform Settings Form
  const [platformName, setPlatformName] = useState('Foodron BD');
  const [defaultCommissionPct, setDefaultCommissionPct] = useState('15.00');
  const [defaultDeliveryFee, setDefaultDeliveryFee] = useState('49');
  const [serviceFee, setServiceFee] = useState('10');
  const [minOrderDefault, setMinOrderDefault] = useState('150');
  const [savingSettings, setSavingSettings] = useState(false);

  // Admin Panel Security PIN Change Form
  const [pinAdminEmail, setPinAdminEmail] = useState(ADMIN_PIN_DEFAULT_EMAIL);
  const [adminPinEmails, setAdminPinEmails] = useState<string[]>(() =>
    Array.from(
      new Set(
        [PRIMARY_SUPER_ADMIN_EMAIL, ADMIN_PIN_DEFAULT_EMAIL]
          .map((em) => String(em || '').trim().toLowerCase())
          .filter(Boolean)
      )
    )
  );
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinMsg, setPinMsg] = useState<string | null>(null);

  // Backend Control State
  const [backendStatus, setBackendStatus] = useState<BackendStatusSummary | null>(null);
  const [loadingBackend, setLoadingBackend] = useState(false);
  const [broadcastTarget, setBroadcastTarget] = useState<
    'all' | 'customer' | 'restaurant_owner' | 'rider' | 'admin'
  >('all');
  const [broadcastType, setBroadcastType] = useState<'system' | 'promo' | 'order'>('system');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [runningReseed, setRunningReseed] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [clearingLogs, setClearingLogs] = useState(false);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [busyActions, setBusyActions] = useState<Record<string, boolean>>({});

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

  // Order Invoice Email (Gmail SMTP / Custom SMTP / Resend) State
  const [emailSettings, setEmailSettings] = useState<AdminEmailSettingsView | null>(null);
  const [emailProviderMode, setEmailProviderMode] = useState<'gmail' | 'smtp' | 'resend'>('gmail');
  const [emailSmtpHost, setEmailSmtpHost] = useState('smtp.gmail.com');
  const [emailSmtpPort, setEmailSmtpPort] = useState('465');
  const [emailSmtpSecure, setEmailSmtpSecure] = useState(true);
  const [emailSmtpUser, setEmailSmtpUser] = useState('');
  const [emailSmtpPass, setEmailSmtpPass] = useState('');
  const [emailFromAddress, setEmailFromAddress] = useState('');
  const [emailNotifyEmail, setEmailNotifyEmail] = useState(PRIMARY_SUPER_ADMIN_EMAIL);
  const [emailResendKey, setEmailResendKey] = useState('');
  const [savingEmailSettings, setSavingEmailSettings] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [emailVerifyStatus, setEmailVerifyStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState(PRIMARY_SUPER_ADMIN_EMAIL);
  const [previewTemplateStatus, setPreviewTemplateStatus] = useState<string>('confirmed');
  const [emailLogs, setEmailLogs] = useState<OrderEmailLog[]>([]);
  const [resendingLogId, setResendingLogId] = useState<number | null>(null);
  const [orderSoundEnabled, setOrderSoundEnabled] = useOrderSoundSetting();
  const orderSnapshotMapRef = useRef<Map<number, { status: string; paymentStatus?: string }> | null>(
    null
  );

  // Frontend / Storefront Customization Form
  const [storefrontForm, setStorefrontForm] = useState<StorefrontConfig>(DEFAULT_STOREFRONT_CONFIG);
  const [savingFrontend, setSavingFrontend] = useState(false);
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [editingBannerItem, setEditingBannerItem] = useState<CustomPromoBanner | null>(null);
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<string | null>(null);
  const [savingActiveBarToggle, setSavingActiveBarToggle] = useState(false);
  const [checkingSeo, setCheckingSeo] = useState(false);
  const [seoCheckResult, setSeoCheckResult] = useState<{
    ok: boolean;
    sitemapUrl: string;
    robotsUrl: string;
    indexedUrls: number;
    approvedRestaurants?: number;
    approvedShops?: number;
    totalMenuItems?: number;
    googleVerificationConfigured: boolean;
    robotsOk: boolean;
    audit?: SeoAuditReport;
  } | null>(null);
  const [copiedSitemap, setCopiedSitemap] = useState(false);

  // Order & Dispatch Filter
  const [orderFilter, setOrderFilter] = useState<
    'all' | 'pending_confirmation' | 'accepted' | 'rejected' | 'active' | 'closed'
  >('all');
  const [orderBarcodeSearch, setOrderBarcodeSearch] = useState('');

  // Product Catalog Filter & Modal
  const [productSearch, setProductSearch] = useState('');
  const [productStoreTypeFilter, setProductStoreTypeFilter] = useState<'all' | 'restaurant' | 'shop'>('all');
  const [productRestFilter, setProductRestFilter] = useState<string>('all');
  const [productVisibilityFilter, setProductVisibilityFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [productUnitFilter, setProductUnitFilter] = useState<'all' | ProductStockUnit>('all');
  const [productStockFilter, setProductStockFilter] = useState<
    'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
  >('all');
  const [productOwnershipFilter, setProductOwnershipFilter] = useState<'all' | 'own' | 'partner'>('all');
  const [restaurantOwnershipFilter, setRestaurantOwnershipFilter] = useState<'all' | 'own' | 'partner'>('all');
  const [restaurantZoneFilter, setRestaurantZoneFilter] = useState<string>('all');
  // Shop Management Filters
  const [shopOwnershipFilter, setShopOwnershipFilter] = useState<'all' | 'own' | 'partner'>('all');
  const [shopCategoryFilter, setShopCategoryFilter] = useState<string>('All');
  const [shopStatusFilter, setShopStatusFilter] = useState<
    'all' | 'pending' | 'approved' | 'suspended' | 'rejected'
  >('all');
  const [shopZoneFilter, setShopZoneFilter] = useState<string>('all');
  const [shopSearch, setShopSearch] = useState('');
  const [shopProductFilterId, setShopProductFilterId] = useState<string>('all');
  const [shopProductStockFilter, setShopProductStockFilter] = useState<
    'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'hidden'
  >('all');
  const [shopProductUnitFilter, setShopProductUnitFilter] = useState<'all' | ProductStockUnit>('all');
  const [shopProductSearch, setShopProductSearch] = useState('');
  const [productModal, setProductModal] = useState<ProductFormState | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Payment Gateway API Integrations state
  const [paymentGateways, setPaymentGateways] = useState<AdminPaymentGateway[]>([]);
  const [gatewayModal, setGatewayModal] = useState<GatewayFormState | null>(null);
  const [savingGateway, setSavingGateway] = useState(false);
  const [testingGatewayCode, setTestingGatewayCode] = useState<string | null>(null);
  const [gatewayTestResults, setGatewayTestResults] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [copiedWebhookCode, setCopiedWebhookCode] = useState<string | null>(null);

  // Multi-AI Provider Integrations (Gemini, NVIDIA NIM, OpenRouter, ChatGPT/OpenAI, Groq, DeepSeek, Claude, Custom)
  const [aiProviders, setAiProviders] = useState<AdminAiProvider[]>([]);
  const [aiProviderModal, setAiProviderModal] = useState<AiProviderFormState | null>(null);
  const [savingAiProvider, setSavingAiProvider] = useState(false);
  const [testingAiCode, setTestingAiCode] = useState<string | null>(null);
  const [showAiApiKey, setShowAiApiKey] = useState(false);
  const [quickNvidiaApiKey, setQuickNvidiaApiKey] = useState('');
  const [quickNvidiaModel, setQuickNvidiaModel] = useState('nvidia/nemotron-3.5-lightning-30b-a3b');
  const [quickNvidiaMakeDefault, setQuickNvidiaMakeDefault] = useState(false);
  const [savingQuickNvidia, setSavingQuickNvidia] = useState(false);
  const [aiTestResults, setAiTestResults] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  // Vendor <-> Admin Messaging Inbox State
  const [vendorMessages, setVendorMessages] = useState<VendorAdminMessage[]>([]);
  const [messageThreads, setMessageThreads] = useState<MessageThreadSummary[]>([]);
  const [selectedMessageRestId, setSelectedMessageRestId] = useState<number | null>(null);
  const [messageSearch, setMessageSearch] = useState('');
  const [messageStoreTypeFilter, setMessageStoreTypeFilter] = useState<
    'all' | 'restaurant' | 'shop' | 'unread'
  >('all');
  const [adminReplyText, setAdminReplyText] = useState('');
  const [sendingAdminReply, setSendingAdminReply] = useState(false);

  // Restaurant Create / Edit Modal
  const [restaurantModal, setRestaurantModal] = useState<RestaurantFormState | null>(null);
  const [syncMenuModal, setSyncMenuModal] = useState<{
    restaurantId: number;
    restaurantName: string;
    sourceWebsiteUrl: string;
    pricingMode: 'commission_deduct' | 'affiliate_markup';
    rawFeedPayload: string;
    error: string | null;
  } | null>(null);
  const [syncingMenuModal, setSyncingMenuModal] = useState(false);
  const [syncingAllMenus, setSyncingAllMenus] = useState(false);
  const [dhakaImportOpen, setDhakaImportOpen] = useState(false);
  const [savingRestaurant, setSavingRestaurant] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // New coupon form & edit modal
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [couponType, setCouponType] = useState<'percentage' | 'fixed' | 'free_delivery'>('fixed');
  const [value, setValue] = useState('100');
  const [minOrder, setMinOrder] = useState('350');
  const [couponMaxDiscount, setCouponMaxDiscount] = useState('300');
  const [couponUsageLimit, setCouponUsageLimit] = useState('1000');
  const [couponRestId, setCouponRestId] = useState('');
  const [couponExpiresAt, setCouponExpiresAt] = useState('');
  const [couponModal, setCouponModal] = useState<CouponFormState | null>(null);
  const [savingCoupon, setSavingCoupon] = useState(false);

  // Full Admin Control Modals (Orders, Users, Riders, Reviews, Safe Delete)
  const [orderEditModal, setOrderEditModal] = useState<OrderEditFormState | null>(null);
  const [savingOrderEdit, setSavingOrderEdit] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [userModal, setUserModal] = useState<UserFormState | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [riderModal, setRiderModal] = useState<RiderFormState | null>(null);
  const [savingRider, setSavingRider] = useState(false);
  const [reviewModal, setReviewModal] = useState<ReviewFormState | null>(null);
  const [savingReview, setSavingReview] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
  const [deletingEntity, setDeletingEntity] = useState(false);

  // Admin Live Rider Fleet Control state
  const [selectedRiderId, setSelectedRiderId] = useState<number | null>(null);
  const [editingZoneCode, setEditingZoneCode] = useState<string>('ZONE 01');
  const [savingZoneMap, setSavingZoneMap] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [qrTarget, setQrTarget] = useState<{ title: string; subtitle?: string; value: string } | null>(null);
  const [barcodeTarget, setBarcodeTarget] = useState<{
    title: string;
    subtitle?: string;
    codes: BarcodeCodeOption[];
    metaLines?: string[];
  } | null>(null);

  const handleDownloadProjectZip = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setErrorMsg('Admin session required to download source ZIP.');
      return;
    }
    setDownloadingZip(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/export/project-zip', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(errBody?.error || `ZIP download failed (${response.status})`);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = 'foodora-bd-project.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to download project ZIP');
    } finally {
      setDownloadingZip(false);
    }
  }, []);

  const adminZoneOverlays = useMemo(
    () =>
      buildDhakaZoneMapOverlays(dhakaZoneCoverage, deliveryFinancialConfig, {
        includeDisabled: true,
      }),
    [dhakaZoneCoverage, deliveryFinancialConfig]
  );

  const editingZoneOverlay = useMemo(
    () =>
      adminZoneOverlays.find((z) => z.zoneCode === editingZoneCode) ||
      adminZoneOverlays[0] ||
      null,
    [adminZoneOverlays, editingZoneCode]
  );

  const updateZoneMapArea = useCallback(
    (
      zoneCode: string,
      patch: Partial<ZoneMapAreaOverride> & { deliveryFee?: number }
    ) => {
      setDeliveryFinancialConfig((prev) => {
        const merged = mergeDeliveryFinancialConfig(prev);
        const preset = DHAKA_ZONE_PRESETS.find((p) => p.code === zoneCode);
        const existing = merged.zoneMapAreas?.[zoneCode];
        const nextArea: ZoneMapAreaOverride = {
          code: zoneCode,
          name: patch.name ?? existing?.name ?? preset?.name ?? zoneCode,
          nameBn: patch.nameBn ?? existing?.nameBn ?? preset?.nameBn ?? zoneCode,
          lat:
            typeof patch.lat === 'number' && Number.isFinite(patch.lat)
              ? Number(patch.lat.toFixed(6))
              : existing?.lat ?? preset?.lat ?? 23.7949,
          lng:
            typeof patch.lng === 'number' && Number.isFinite(patch.lng)
              ? Number(patch.lng.toFixed(6))
              : existing?.lng ?? preset?.lng ?? 90.4144,
          radiusMeters:
            typeof patch.radiusMeters === 'number' && Number.isFinite(patch.radiusMeters)
              ? Math.max(400, Math.min(15000, Math.round(patch.radiusMeters)))
              : existing?.radiusMeters ?? preset?.radiusMeters ?? 2200,
          isEnabled:
            typeof patch.isEnabled === 'boolean'
              ? patch.isEnabled
              : existing?.isEnabled ?? true,
          isCustom: existing?.isCustom ?? !preset,
        };
        const nextZoneFees = { ...merged.zoneFees };
        if (typeof patch.deliveryFee === 'number' && Number.isFinite(patch.deliveryFee)) {
          nextZoneFees[zoneCode] = Math.max(0, Math.round(patch.deliveryFee));
        } else if (typeof nextZoneFees[zoneCode] !== 'number') {
          nextZoneFees[zoneCode] = preset?.defaultDeliveryFee ?? 60;
        }
        return {
          ...merged,
          zoneFees: nextZoneFees,
          zoneMapAreas: {
            ...(merged.zoneMapAreas || {}),
            [zoneCode]: nextArea,
          },
        };
      });
    },
    []
  );

  const handleAddCustomZoneOnMap = () => {
    const existingNums = adminZoneOverlays
      .map((z) => {
        const m = z.zoneCode.match(/(\d+)/);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => Number.isFinite(n));
    const nextNum = Math.max(12, ...existingNums) + 1;
    const nextCode = `ZONE ${String(nextNum).padStart(2, '0')}`;
    const baseCenter = editingZoneOverlay || { lat: 23.7805, lng: 90.405 };
    updateZoneMapArea(nextCode, {
      name: `Custom Zone ${nextNum}`,
      nameBn: `কাস্টম জোন ${nextNum}`,
      lat: Number((baseCenter.lat + 0.012).toFixed(5)),
      lng: Number((baseCenter.lng + 0.012).toFixed(5)),
      radiusMeters: 2200,
      deliveryFee: 60,
      isEnabled: true,
    });
    setEditingZoneCode(nextCode);
    setFeedback(
      lang === 'bn'
        ? `${nextCode} তৈরি হয়েছে — ম্যাপে ক্লিক করে পজিশন ঠিক করুন এবং সংরক্ষণ করুন।`
        : `${nextCode} added — click map or drag its pink pin to position it, then Save Zone Map.`
    );
  };

  const handleDeleteCustomZoneOnMap = (zoneCode: string) => {
    if (DHAKA_ZONE_PRESETS.some((p) => p.code === zoneCode)) return;
    setDeliveryFinancialConfig((prev) => deleteCustomZoneFromFinancialConfig(prev, zoneCode));
    setEditingZoneCode('ZONE 01');
    setFeedback(
      lang === 'bn'
        ? `${zoneCode} মুছে ফেলা হয়েছে — পরিবর্তন স্থায়ী করতে "Save Zone Map" ক্লিক করুন।`
        : `${zoneCode} removed — click Save Zone Map to persist.`
    );
  };

  const handleSaveZoneMapConfig = async () => {
    setSavingZoneMap(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ deliveryFinancialConfig: DeliveryFinancialConfig }>(
        '/api/admin/delivery-financial-config',
        {
          method: 'PATCH',
          body: JSON.stringify(deliveryFinancialConfig),
        }
      );
      setDeliveryFinancialConfig(mergeDeliveryFinancialConfig(res.deliveryFinancialConfig));
      setFeedback(
        lang === 'bn'
          ? 'ম্যাপের রাইডার জোন এরিয়া ও ফি সফলভাবে সংরক্ষিত হয়েছে!'
          : 'Rider zone map areas, radius, and fees saved!'
      );
      await loadAdmin(true);
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save zone map settings');
    } finally {
      setSavingZoneMap(false);
    }
  };

  const loadBackendStatus = useCallback(async () => {
    setLoadingBackend(true);
    try {
      const [statusRes, emailRes, logsRes] = await Promise.all([
        apiFetch<BackendStatusSummary>('/api/admin/backend/status'),
        apiFetch<{ settings: AdminEmailSettingsView }>('/api/admin/email-settings').catch(() => null),
        apiFetch<{ logs: OrderEmailLog[] }>('/api/admin/email-logs?limit=20').catch(() => null),
      ]);
      setBackendStatus(statusRes);
      if (emailRes?.settings) {
        const s = emailRes.settings;
        setEmailSettings(s);
        setEmailProviderMode(s.provider);
        setEmailSmtpHost(s.smtpHost || 'smtp.gmail.com');
        setEmailSmtpPort(String(s.smtpPort || 465));
        setEmailSmtpSecure(Boolean(s.smtpSecure));
        setEmailSmtpUser(s.smtpUser || '');
        setEmailFromAddress(s.fromAddress || '');
        setEmailNotifyEmail(s.notifyEmail || PRIMARY_SUPER_ADMIN_EMAIL);
      }
      if (logsRes?.logs) {
        setEmailLogs(logsRes.logs);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load backend status');
    } finally {
      setLoadingBackend(false);
    }
  }, []);

  const loadAdmin = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch<{
        restaurants: Restaurant[];
        products: FoodItem[];
        orders: OrderRecord[];
        users: AdminUserRow[];
        ledger: LedgerEntry[];
        payouts: PayoutRecord[];
        coupons: Coupon[];
        riders: RiderRecord[];
        reviews?: ReviewItem[];
        dhakaZoneCoverage?: DhakaZoneCoverageItem[];
        serviceAreas?: FoodronServiceAreaItem[];
        emailLogs?: OrderEmailLog[];
        deliveryFinancialConfig?: DeliveryFinancialConfig | null;
        paymentTransactions?: PaymentTransactionRecord[];
        riderWalletLedger?: RiderWalletLedgerEntry[];
        auditLogs: AuditLogItem[];
        settings: PlatformSettings | null;
        adminPinEmails?: string[];
      }>('/api/admin/workspace');
      if (!res || typeof res !== 'object') {
        throw new Error('Empty admin workspace response');
      }
      if (
        silent &&
        !Array.isArray(res.restaurants) &&
        !Array.isArray(res.orders) &&
        !Array.isArray(res.riders)
      ) {
        return;
      }
      setRestaurants(Array.isArray(res.restaurants) ? res.restaurants : []);
      setProducts(Array.isArray(res.products) ? res.products : []);
      if (Array.isArray(res.serviceAreas)) {
        setServiceAreas(res.serviceAreas);
      }
      if (Array.isArray(res.emailLogs)) {
        setEmailLogs(res.emailLogs);
      }

      const safeResOrders = Array.isArray(res.orders) ? res.orders : [];
      const changes = detectOrderBatchChanges(orderSnapshotMapRef.current, safeResOrders);
      orderSnapshotMapRef.current = changes.nextMap;
      if (silent && changes.newOrders.length > 0) {
        const newest = changes.newOrders[0];
        void playOrderAlertChime('new_order', {
          dedupKey: `order_created_${String(newest.id)}`,
        });
        setFeedback(
          lang === 'bn'
            ? `নতুন অর্ডার এসেছে: ${newest.orderNumber} (${newest.restaurantName})`
            : `New order received: ${newest.orderNumber} (${newest.restaurantName})`
        );
      } else if (silent && changes.updatedOrders.length > 0) {
        const changed = changes.updatedOrders[0];
        void playOrderAlertChime('status_update', {
          dedupKey: `order_status_${String(changed.id)}_${changed.status}`,
        });
        setFeedback(
          lang === 'bn'
            ? `অর্ডার আপডেট হয়েছে: ${changed.orderNumber} (${changed.status.replace(/_/g, ' ')})`
            : `Order updated: ${changed.orderNumber} (${changed.status.replace(/_/g, ' ')})`
        );
      }

      setOrders(safeResOrders);
      setUsers(Array.isArray(res.users) ? res.users : []);
      setLedger(Array.isArray(res.ledger) ? res.ledger : []);
      setPayouts(Array.isArray(res.payouts) ? res.payouts : []);
      setCoupons(Array.isArray(res.coupons) ? res.coupons : []);
      setRiders(Array.isArray(res.riders) ? res.riders : []);
      setReviews(Array.isArray(res.reviews) ? res.reviews : []);
      setDhakaZoneCoverage(Array.isArray(res.dhakaZoneCoverage) ? res.dhakaZoneCoverage : []);
      setPaymentTransactions(Array.isArray(res.paymentTransactions) ? res.paymentTransactions : []);
      setRiderWalletLedger(Array.isArray(res.riderWalletLedger) ? res.riderWalletLedger : []);
      setAuditLogs(Array.isArray(res.auditLogs) ? res.auditLogs : []);
      setSettings(res.settings ?? null);
      if (Array.isArray(res.adminPinEmails) && res.adminPinEmails.length > 0) {
        setAdminPinEmails(
          Array.from(
            new Set(
              res.adminPinEmails
                .map((em) => String(em || '').trim().toLowerCase())
                .filter(Boolean)
            )
          )
        );
      }
      if (res.settings && !silent) {
        setPlatformName(res.settings.platformName);
        setDefaultCommissionPct(String(res.settings.defaultCommissionPct));
        setDefaultDeliveryFee(String(res.settings.defaultDeliveryFee));
        setServiceFee(String(res.settings.serviceFee));
        setMinOrderDefault(String(res.settings.minOrderDefault));
        setStorefrontForm(mergeStorefrontConfig(res.settings.storefrontConfig));
        setDeliveryFinancialConfig(
          mergeDeliveryFinancialConfig(
            res.deliveryFinancialConfig || res.settings.deliveryFinancialConfig
          )
        );
      } else if (res.deliveryFinancialConfig && !silent) {
        setDeliveryFinancialConfig(mergeDeliveryFinancialConfig(res.deliveryFinancialConfig));
      }
      if (!silent) {
        try {
          const [gwRes, aiRes] = await Promise.all([
            apiFetch<{ paymentGateways: AdminPaymentGateway[] }>('/api/admin/payment-gateways'),
            apiFetch<{ aiProviders: AdminAiProvider[] }>('/api/admin/ai-providers').catch(() => ({
              aiProviders: [],
            })),
          ]);
          setPaymentGateways(gwRes.paymentGateways || []);
          setAiProviders(aiRes.aiProviders || []);
        } catch {
          // non-blocking
        }
      }
      try {
        const msgRes = await apiFetch<{
          messages: VendorAdminMessage[];
          threads: MessageThreadSummary[];
        }>('/api/messages/vendor-admin');
        setVendorMessages(msgRes.messages || []);
        setMessageThreads(msgRes.threads || []);
        setSelectedMessageRestId((prev) =>
          prev && (msgRes.threads || []).some((t) => t.restaurantId === prev)
            ? prev
            : msgRes.threads?.[0]?.restaurantId ?? null
        );
      } catch {
        // non-blocking
      }
    } catch (err) {
      console.error('Failed to load admin workspace:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadAdmin(false);
  }, [loadAdmin]);

  useRealtimeEvents({
    enabled: Boolean(currentUser?.uid),
    token: getAuthToken(),
    pollFallbackMs: 4000,
    onSync: () => loadAdmin(true),
    onEvent: (ev) => {
      if (
        ev.type === 'order:created' ||
        ev.type === 'order:updated' ||
        ev.type === 'notification:created' ||
        ev.type === 'message:created'
      ) {
        if (ev.type === 'order:created') {
          void playOrderAlertChime('new_order', {
            dedupKey: `order_created_${String(ev.payload.orderId || ev.payload.orderNumber || '')}`,
          });
          setFeedback(
            lang === 'bn'
              ? `নতুন অর্ডার এসেছে: ${String(ev.payload.orderNumber || '')}`
              : `New order received: ${String(ev.payload.orderNumber || '')}`
          );
        } else if (ev.type === 'order:updated') {
          void playOrderAlertChime('status_update', {
            dedupKey: `order_status_${String(ev.payload.orderId || '')}_${String(ev.payload.status || '')}`,
          });
        } else if (ev.type === 'message:created' && ev.payload.senderUid !== currentUser.uid) {
          setFeedback(
            lang === 'bn'
              ? `${String(ev.payload.restaurantName || 'রেস্টুরেন্ট')} থেকে নতুন মেসেজ এসেছে`
              : `New message from ${String(ev.payload.restaurantName || 'Restaurant')}`
          );
        }
        loadAdmin(true);
      } else if (
        ev.type === 'rider:location' &&
        typeof ev.payload.lat === 'number' &&
        typeof ev.payload.lng === 'number'
      ) {
        const nextLat = Number(ev.payload.lat);
        const nextLng = Number(ev.payload.lng);
        const targetUid = typeof ev.payload.riderUid === 'string' ? ev.payload.riderUid : '';
        const targetId = Number(ev.payload.riderId || 0);
        const updatedAt =
          typeof ev.payload.updatedAt === 'string'
            ? ev.payload.updatedAt
            : new Date().toISOString();
        setRiders((prev) =>
          prev.map((r) =>
            (targetUid && r.uid === targetUid) || (targetId > 0 && r.id === targetId)
              ? {
                  ...r,
                  currentLat: nextLat,
                  currentLng: nextLng,
                  locationUpdatedAt: updatedAt,
                }
              : r
          )
        );
      }
    },
  });

  useEffect(() => {
    if (tab === 'backend') {
      loadBackendStatus();
    }
  }, [tab, loadBackendStatus]);

  const myRestaurants = useMemo(
    () => (restaurants || []).filter((r) => isOwnerRestaurant(r.ownerUid, currentUser.uid)),
    [restaurants, currentUser.uid]
  );

  const myRestaurantIds = useMemo(
    () => new Set(myRestaurants.map((r) => r.id)),
    [myRestaurants]
  );

  const { restaurants: restaurantStores, shops: shopStores } = useMemo(
    () => partitionStoresByType(restaurants || []),
    [restaurants]
  );

  const shopIdSet = useMemo(() => new Set(shopStores.map((s) => s.id)), [shopStores]);

  const productCategoriesByShopId = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const p of products || []) {
      if (!shopIdSet.has(p.restaurantId)) continue;
      const list = map.get(p.restaurantId) || [];
      if (p.category && !list.includes(p.category)) {
        list.push(p.category);
      }
      map.set(p.restaurantId, list);
    }
    return map;
  }, [products, shopIdSet]);

  const productCountByStoreId = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of products || []) {
      counts.set(p.restaurantId, (counts.get(p.restaurantId) || 0) + 1);
    }
    return counts;
  }, [products]);

  const filteredRestaurants = useMemo(() => {
    return restaurantStores.filter((r) => {
      if (restaurantOwnershipFilter === 'own' && !myRestaurantIds.has(r.id)) return false;
      if (restaurantOwnershipFilter === 'partner' && myRestaurantIds.has(r.id)) return false;
      if (restaurantZoneFilter !== 'all') {
        const restAreaLower = String(r.area || '').trim().toLowerCase();
        if (
          restaurantZoneFilter === 'gulshan' ||
          restaurantZoneFilter === 'banani' ||
          restaurantZoneFilter === 'bashundhara'
        ) {
          if (!restAreaLower.includes(restaurantZoneFilter)) return false;
        } else {
          const zoneObj = DHAKA_DELIVERY_ZONES.find((z) => z.code === restaurantZoneFilter);
          if (zoneObj) {
            const matchesZone =
              restAreaLower.includes(zoneObj.name.toLowerCase()) ||
              zoneObj.areas.some(
                (a) =>
                  restAreaLower === a.name.toLowerCase() ||
                  restAreaLower.includes(a.name.toLowerCase()) ||
                  a.name.toLowerCase().includes(restAreaLower)
              );
            if (!matchesZone) return false;
          } else if (restaurantZoneFilter === 'NATIONWIDE') {
            const inAnyDhakaZone = DHAKA_DELIVERY_ZONES.some((z) =>
              z.areas.some(
                (a) =>
                  restAreaLower === a.name.toLowerCase() ||
                  restAreaLower.includes(a.name.toLowerCase())
              )
            );
            if (inAnyDhakaZone) return false;
          }
        }
      }
      return true;
    });
  }, [restaurantStores, restaurantOwnershipFilter, restaurantZoneFilter, myRestaurantIds]);

  const filteredShops = useMemo(
    () =>
      filterAdminShops(shopStores, {
        ownershipFilter: shopOwnershipFilter,
        myStoreIds: myRestaurantIds,
        categoryFilter: shopCategoryFilter,
        statusFilter: shopStatusFilter,
        zoneFilter: shopZoneFilter,
        searchQuery: shopSearch,
        productCategoriesByShopId,
      }),
    [
      shopStores,
      shopOwnershipFilter,
      myRestaurantIds,
      shopCategoryFilter,
      shopStatusFilter,
      shopZoneFilter,
      shopSearch,
      productCategoriesByShopId,
    ]
  );

  const filteredShopProducts = useMemo(
    () =>
      filterAdminShopProducts(products || [], shopIdSet, {
        shopIdFilter: shopProductFilterId,
        stockFilter: shopProductStockFilter,
        unitFilter: shopProductUnitFilter,
        searchQuery: shopProductSearch,
      }),
    [products, shopIdSet, shopProductFilterId, shopProductStockFilter, shopProductUnitFilter, shopProductSearch]
  );

  const shopSummary = useMemo(
    () =>
      summarizeAdminShopsOverview({
        shops: shopStores,
        myStoreIds: myRestaurantIds,
        products: products || [],
        orders: orders || [],
      }),
    [shopStores, myRestaurantIds, products, orders]
  );

  const enrichedMessageThreads = useMemo(
    () =>
      buildAllStoreContactThreads({
        stores: restaurants || [],
        threads: messageThreads || [],
      }),
    [restaurants, messageThreads]
  );

  const filteredMessageThreads = useMemo(
    () =>
      filterStoreContactThreads(enrichedMessageThreads, {
        storeTypeFilter:
          messageStoreTypeFilter === 'restaurant' || messageStoreTypeFilter === 'shop'
            ? messageStoreTypeFilter
            : 'all',
        onlyUnread: messageStoreTypeFilter === 'unread',
        searchQuery: messageSearch,
      }),
    [enrichedMessageThreads, messageStoreTypeFilter, messageSearch]
  );

  const activeMessageThread = useMemo(
    () =>
      enrichedMessageThreads.find((t) => t.restaurantId === selectedMessageRestId) || null,
    [enrichedMessageThreads, selectedMessageRestId]
  );

  const restaurantNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const r of (restaurants || [])) {
      map.set(r.id, lang === 'bn' ? r.nameBn : r.name);
    }
    return map;
  }, [restaurants, lang]);

  const filteredProducts = useMemo(() => {
    return (products || []).filter((item) => {
      if (productStoreTypeFilter === 'shop' && !shopIdSet.has(item.restaurantId)) {
        return false;
      }
      if (productStoreTypeFilter === 'restaurant' && shopIdSet.has(item.restaurantId)) {
        return false;
      }
      if (productOwnershipFilter === 'own' && !myRestaurantIds.has(item.restaurantId)) {
        return false;
      }
      if (productOwnershipFilter === 'partner' && myRestaurantIds.has(item.restaurantId)) {
        return false;
      }
      if (productRestFilter !== 'all' && item.restaurantId !== Number(productRestFilter)) {
        return false;
      }
      const isShown = item.isVisibleOnStorefront !== false && item.isAvailable !== false;
      if (productVisibilityFilter === 'visible' && !isShown) return false;
      if (productVisibilityFilter === 'hidden' && isShown) return false;
      const isOut = !item.inStock || item.stockQuantity === 0;
      if (productStockFilter === 'in_stock' && isOut) return false;
      if (productStockFilter === 'low_stock' && !isProductLowStock(item.inStock, item.stockQuantity, item.stockUnit)) {
        return false;
      }
      if (productStockFilter === 'out_of_stock' && !isOut) return false;
      if (productUnitFilter !== 'all') {
        const resolved = inferProductPackMeta(item.name, item.stockUnit, item.unitMeasure).stockUnit;
        if (resolved !== productUnitFilter) return false;
      }
      if (productSearch.trim()) {
        const q = productSearch.trim().toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.nameBn.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    products,
    productStoreTypeFilter,
    shopIdSet,
    productRestFilter,
    productVisibilityFilter,
    productStockFilter,
    productUnitFilter,
    productOwnershipFilter,
    myRestaurantIds,
    productSearch,
  ]);

  const handleUploadImage = async (file: File, onUploaded: (url: string) => void) => {
    if (file.size > 4.5 * 1024 * 1024) {
      const msg =
        lang === 'bn'
          ? 'ছবির সাইজ ৪.৫ এমবি-র কম হতে হবে।'
          : 'Image must be smaller than 4.5 MB.';
      setModalError(msg);
      setFeedback(msg);
      return;
    }
    setUploadingPhoto(true);
    setModalError(null);
    setFeedback(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxDim: 900, quality: 0.78 });
      const res = await apiFetch<{ imageUrl: string }>('/api/upload-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      onUploaded(res.imageUrl);
      setFeedback(lang === 'bn' ? 'ছবি সফলভাবে আপলোড হয়েছে।' : 'Image uploaded successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Image upload failed';
      setModalError(msg);
      setFeedback(msg);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          platformName: platformName.trim(),
          defaultCommissionPct: defaultCommissionPct.trim(),
          defaultDeliveryFee: Number(defaultDeliveryFee) || 0,
          serviceFee: Number(serviceFee) || 0,
          minOrderDefault: Number(minOrderDefault) || 0,
        }),
      });
      setFeedback(
        lang === 'bn'
          ? 'প্ল্যাটফর্ম সিস্টেম সেটিংস সংরক্ষণ করা হয়েছে।'
          : 'Global system settings saved.'
      );
      await loadAdmin();
      await onRestaurantsMutated();
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    const trimmedEmail = pinAdminEmail.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setPinMsg(lang === 'bn' ? 'সঠিক অ্যাডমিন ইমেইল দিন।' : 'Please enter a valid Admin email.');
      return;
    }
    if (newPin.trim().length < 4) {
      setPinMsg(lang === 'bn' ? 'নতুন PIN কমপক্ষে ৪ অক্ষরের হতে হবে।' : 'New PIN must be at least 4 characters.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinMsg(lang === 'bn' ? 'নতুন PIN দুইবার মিলছে না।' : 'New PIN and confirmation do not match.');
      return;
    }
    setSavingPin(true);
    try {
      await apiFetch('/api/admin/pin', {
        method: 'POST',
        body: JSON.stringify({
          adminEmail: trimmedEmail,
          currentPin: currentPin.trim(),
          newPin: newPin.trim(),
        }),
      });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setFeedback(
        lang === 'bn'
          ? `${trimmedEmail} এর জন্য অ্যাডমিন PIN সংরক্ষণ হয়েছে।`
          : `Admin Panel PIN saved for ${trimmedEmail}.`
      );
      await loadAdmin();
    } catch (err: unknown) {
      setPinMsg(err instanceof Error ? err.message : 'Failed to update Admin PIN');
    } finally {
      setSavingPin(false);
    }
  };

  const handleSaveFrontendConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFrontend(true);
    try {
      const sanitizedForm: StorefrontConfig = {
        ...storefrontForm,
        googleSiteVerification: normalizeGoogleSiteVerificationToken(
          storefrontForm.googleSiteVerification
        ),
        googleAnalyticsId: normalizeGoogleAnalyticsId(storefrontForm.googleAnalyticsId),
        googleTagManagerId: normalizeGoogleTagManagerId(storefrontForm.googleTagManagerId),
        metaPixelId: normalizeMetaPixelId(storefrontForm.metaPixelId),
      };
      setStorefrontForm(sanitizedForm);
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ storefrontConfig: sanitizedForm }),
      });
      setFeedback(
        lang === 'bn'
          ? 'ফ্রন্টএন্ড কন্ট্রোল, SEO ও ট্র্যাকিং ট্যাগ লাইভ আপডেট হয়েছে।'
          : 'Frontend storefront controls, SEO & tracking tags saved and published live!'
      );
      await loadAdmin();
      await onRestaurantsMutated();
    } finally {
      setSavingFrontend(false);
    }
  };

  const handleResetFrontendConfig = async () => {
    setStorefrontForm(DEFAULT_STOREFRONT_CONFIG);
    setSavingFrontend(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ storefrontConfig: DEFAULT_STOREFRONT_CONFIG }),
      });
      setFeedback(
        lang === 'bn'
          ? 'ফ্রন্টএন্ড ডিফল্ট থিমে রিসেট হয়েছে।'
          : 'Storefront controls reset to defaults.'
      );
      await loadAdmin();
      await onRestaurantsMutated();
    } finally {
      setSavingFrontend(false);
    }
  };

  const handleQuickStorefrontPatch = async (
    patch: Partial<StorefrontConfig>,
    successMsg: string
  ) => {
    setSavingActiveBarToggle(true);
    setErrorMsg(null);
    try {
      const nextConfig: StorefrontConfig = { ...storefrontForm, ...patch };
      setStorefrontForm(nextConfig);
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ storefrontConfig: nextConfig }),
      });
      setFeedback(successMsg);
      await loadAdmin(true);
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update Active Delivery Bar setting');
    } finally {
      setSavingActiveBarToggle(false);
    }
  };

  const handleToggleSetting = async (key: keyof PlatformSettings, val: boolean) => {
    setErrorMsg(null);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ [key]: val }),
      });
      setFeedback(`Updated ${String(key)} to ${val ? 'ON' : 'OFF'}.`);
      await loadAdmin();
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update gateway setting');
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setSendingBroadcast(true);
    try {
      await apiFetch('/api/admin/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({
          targetRole: broadcastTarget,
          title: broadcastTitle,
          message: broadcastMessage,
          type: broadcastType,
        }),
      });
      setBroadcastTitle('');
      setBroadcastMessage('');
      setFeedback(
        lang === 'bn'
          ? 'সার্ভার নোটিফিকেশন সফলভাবে পাঠানো হয়েছে।'
          : `Server notification broadcast sent to "${broadcastTarget}".`
      );
      await loadAdmin();
      await loadBackendStatus();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send broadcast');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleSaveEmailSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setEmailVerifyStatus(null);
    setSavingEmailSettings(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        settings: AdminEmailSettingsView;
        verified?: boolean;
        verifyMessage?: string;
        verifyError?: string;
      }>('/api/admin/email-settings', {
        method: 'PUT',
        body: JSON.stringify({
          provider: emailProviderMode,
          smtpHost: emailProviderMode === 'gmail' ? 'smtp.gmail.com' : emailSmtpHost.trim(),
          smtpPort: Number(emailSmtpPort) || 465,
          smtpSecure: emailSmtpSecure,
          smtpUser: emailSmtpUser.trim(),
          smtpPass: emailSmtpPass.trim() || undefined,
          fromAddress: emailFromAddress.trim() || undefined,
          notifyEmail: emailNotifyEmail.trim() || undefined,
          resendApiKey: emailResendKey.trim() || undefined,
        }),
      });
      setEmailSettings(res.settings);
      setEmailNotifyEmail(res.settings.notifyEmail || PRIMARY_SUPER_ADMIN_EMAIL);
      setEmailSmtpPass('');
      setEmailResendKey('');
      if (res.settings.configured) {
        if (res.verified) {
          setEmailVerifyStatus({ ok: true, message: res.verifyMessage || 'SMTP verified & ready.' });
          setFeedback(
            lang === 'bn'
              ? 'SMTP কানেকশন যাচাই ও সেভ হয়েছে — এখন কাস্টমারদের ইমেইলে সব অর্ডার আপডেট যাবে!'
              : res.verifyMessage || `Email transport verified (${res.settings.activeProvider.toUpperCase()} live).`
          );
        } else {
          setEmailVerifyStatus({
            ok: false,
            message: res.verifyError || res.verifyMessage || 'SMTP verification failed.',
          });
          setErrorMsg(res.verifyError || 'Settings saved, but SMTP verification failed.');
        }
      } else {
        setFeedback('Settings saved — enter your Gmail App Password or Resend API key to enable live inbox delivery.');
      }
      await loadBackendStatus();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save email settings');
    } finally {
      setSavingEmailSettings(false);
    }
  };

  const handleVerifySmtp = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setEmailVerifyStatus(null);
    setVerifyingEmail(true);
    try {
      const res = await apiFetch<{ ok: boolean; message: string; error?: string }>(
        '/api/admin/email-settings/verify',
        { method: 'POST' }
      );
      setEmailVerifyStatus({ ok: true, message: res.message });
      setFeedback(res.message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'SMTP verification failed';
      setEmailVerifyStatus({ ok: false, message: msg });
      setErrorMsg(msg);
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent, customStatus?: string) => {
    e.preventDefault();
    if (!testEmailRecipient.trim()) return;
    setErrorMsg(null);
    setFeedback(null);
    setTestingEmail(true);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>('/api/admin/email-settings/test', {
        method: 'POST',
        body: JSON.stringify({
          to: testEmailRecipient.trim(),
          templateStatus: customStatus || previewTemplateStatus,
        }),
      });
      setFeedback(res.message);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Test email failed');
    } finally {
      setTestingEmail(false);
    }
  };

  const handleResendEmailLog = async (logId: number) => {
    setErrorMsg(null);
    setFeedback(null);
    setResendingLogId(logId);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>(`/api/admin/email-logs/${logId}/resend`, {
        method: 'POST',
      });
      setFeedback(res.message);
      await loadBackendStatus();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to resend email');
    } finally {
      setResendingLogId(null);
    }
  };

  const handleVerifySeedData = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setRunningReseed(true);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>('/api/admin/backend/reseed', {
        method: 'POST',
      });
      setFeedback(
        lang === 'bn'
          ? 'ডাটাবেস সিড ও কনফিগারেশন যাচাই সম্পন্ন হয়েছে।'
          : res.message || 'Database seed integrity verified.'
      );
      await loadAdmin();
      await loadBackendStatus();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Seed verification failed');
    } finally {
      setRunningReseed(false);
    }
  };

  const handleDownloadJsonBackup = async () => {
    setErrorMsg(null);
    setDownloadingBackup(true);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/admin/backend/backup', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to download backup');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `foodora-bd-db-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback(
        lang === 'bn'
          ? 'স্যানিটাইজড ডাটাবেস ব্যাকআপ (JSON) ডাউনলোড হয়েছে।'
          : 'Sanitized PostgreSQL database backup downloaded.'
      );
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Backup download failed');
    } finally {
      setDownloadingBackup(false);
    }
  };

  const handleClearAuditLogs = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setClearingLogs(true);
    try {
      const res = await apiFetch<{ ok: boolean; clearedCount: number; message: string }>(
        '/api/admin/audit-logs',
        { method: 'DELETE' }
      );
      setAuditLogs([]);
      setConfirmClearLogs(false);
      setBackendStatus((prev) =>
        prev
          ? {
              ...prev,
              tableCounts: {
                ...prev.tableCounts,
                auditLogs: 0,
              },
            }
          : prev
      );
      setFeedback(
        lang === 'bn'
          ? `ডাটাবেস থেকে ${res.clearedCount}টি অডিট লগ সফলভাবে ক্লিয়ার করা হয়েছে।`
          : res.message || `Cleared ${res.clearedCount} database audit logs.`
      );
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clear database logs');
    } finally {
      setClearingLogs(false);
    }
  };

  const openCreateProductModal = (preferredRestaurantId?: number) => {
    const preferShop =
      preferredRestaurantId != null
        ? shopIdSet.has(preferredRestaurantId)
        : tab === 'shops' || productStoreTypeFilter === 'shop';
    const defaultRestId =
      preferredRestaurantId ||
      (preferShop ? shopStores[0]?.id : undefined) ||
      myRestaurants[0]?.id ||
      restaurants[0]?.id ||
      1;
    const isTargetShop = shopIdSet.has(defaultRestId);
    setProductModal({
      restaurantId: defaultRestId,
      category: isTargetShop ? SHOP_PRODUCT_CATEGORIES[0] : 'Main Course',
      name: '',
      nameBn: '',
      description: '',
      imageUrl: '',
      price: isTargetShop ? '180' : '350',
      basePrice: '',
      discountPrice: '',
      stockUnit: isTargetShop ? 'kg' : 'pcs',
      unitMeasure: '1',
      stockQuantity: '25',
      inStock: true,
      isAvailable: true,
      isVisibleOnStorefront: true,
      isPopular: true,
      variations: [{ name: isTargetShop ? 'Standard Pack' : 'Regular', priceDelta: '0' }],
      addons: [],
    });
  };

  const openEditGatewayModal = (gw: AdminPaymentGateway) => {
    setErrorMsg(null);
    setGatewayModal({
      isNew: false,
      code: gw.code,
      name: gw.name,
      nameBn: gw.nameBn,
      providerType: gw.providerType,
      mode: gw.mode,
      isActive: gw.isActive,
      apiBaseUrl: gw.apiBaseUrl,
      merchantId: gw.merchantId,
      apiKey: gw.apiKeyPreview || '',
      apiSecret: gw.apiSecretPreview || '',
      webhookSecret: gw.webhookSecretPreview || '',
      instructions: gw.instructions,
      sortOrder: String(gw.sortOrder),
    });
  };

  const openAddFutureGatewayModal = (preset?: {
    code: string;
    name: string;
    nameBn: string;
    providerType: 'mfs' | 'card' | 'wallet' | 'custom';
    apiBaseUrl: string;
    instructions: string;
  }) => {
    setErrorMsg(null);
    setGatewayModal({
      isNew: true,
      code: preset?.code || '',
      name: preset?.name || '',
      nameBn: preset?.nameBn || '',
      providerType: preset?.providerType || 'mfs',
      mode: 'sandbox',
      isActive: true,
      apiBaseUrl: preset?.apiBaseUrl || '',
      merchantId: '',
      apiKey: '',
      apiSecret: '',
      webhookSecret: '',
      instructions: preset?.instructions || '',
      sortOrder: String(paymentGateways.length + 1),
    });
  };

  const handleSaveGatewayModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gatewayModal) return;
    setSavingGateway(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/admin/payment-gateways', {
        method: 'PUT',
        body: JSON.stringify({
          code: gatewayModal.code,
          name: gatewayModal.name,
          nameBn: gatewayModal.nameBn || gatewayModal.name,
          providerType: gatewayModal.providerType,
          mode: gatewayModal.mode,
          isActive: gatewayModal.isActive,
          apiBaseUrl: gatewayModal.apiBaseUrl,
          merchantId: gatewayModal.merchantId,
          apiKey: gatewayModal.apiKey,
          apiSecret: gatewayModal.apiSecret,
          webhookSecret: gatewayModal.webhookSecret,
          instructions: gatewayModal.instructions,
          sortOrder: Number(gatewayModal.sortOrder) || 10,
        }),
      });
      setFeedback(
        lang === 'bn'
          ? `${gatewayModal.name} পেমেন্ট গেটওয়ে API সেভ হয়েছে এবং চেকআউটে যুক্ত হয়েছে।`
          : `Saved ${gatewayModal.name} payment gateway integration.`
      );
      setGatewayModal(null);
      await loadAdmin();
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save payment gateway');
    } finally {
      setSavingGateway(false);
    }
  };

  const handleToggleGatewayActive = async (gw: AdminPaymentGateway) => {
    try {
      await apiFetch('/api/admin/payment-gateways', {
        method: 'PUT',
        body: JSON.stringify({
          code: gw.code,
          name: gw.name,
          nameBn: gw.nameBn,
          providerType: gw.providerType,
          mode: gw.mode,
          isActive: !gw.isActive,
          apiBaseUrl: gw.apiBaseUrl,
          merchantId: gw.merchantId,
          instructions: gw.instructions,
          sortOrder: gw.sortOrder,
        }),
      });
      await loadAdmin();
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to toggle gateway');
    }
  };

  const handleTestGateway = async (code: string) => {
    setTestingGatewayCode(code);
    try {
      const res = await apiFetch<{ ok: boolean; configured: boolean; mode: string; message: string }>(
        `/api/admin/payment-gateways/${code}/test`,
        { method: 'POST' }
      );
      setGatewayTestResults((prev) => ({ ...prev, [code]: { ok: res.ok, message: res.message } }));
    } catch (err: unknown) {
      setGatewayTestResults((prev) => ({
        ...prev,
        [code]: { ok: false, message: err instanceof Error ? err.message : 'Test failed' },
      }));
    } finally {
      setTestingGatewayCode(null);
    }
  };

  const handleDeleteGateway = async (code: string) => {
    try {
      await apiFetch(`/api/admin/payment-gateways/${code}`, { method: 'DELETE' });
      setFeedback(`Removed custom payment gateway "${code}".`);
      await loadAdmin();
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove gateway');
    }
  };

  // Multi-AI Provider Handlers
  const openEditAiProviderModal = (p: AdminAiProvider) => {
    setShowAiApiKey(false);
    setAiProviderModal({
      isNew: false,
      code: p.code,
      name: p.name,
      providerType: p.providerType,
      model: p.model,
      apiBaseUrl: p.apiBaseUrl || '',
      apiKey: p.providerType === 'gemini' ? '' : p.hasApiKey ? p.apiKeyPreview || '••••' : '',
      isActive: p.isActive,
      isDefault: p.isDefault,
      sortOrder: String(p.sortOrder ?? 10),
    });
  };

  const openAddAiProviderModal = (preset?: {
    code: string;
    name: string;
    providerType: AiProviderType;
    model: string;
    apiBaseUrl: string;
  }) => {
    setShowAiApiKey(false);
    setAiProviderModal({
      isNew: true,
      code: preset?.code || '',
      name: preset?.name || '',
      providerType: preset?.providerType || 'custom_openai',
      model: preset?.model || 'gpt-4o-mini',
      apiBaseUrl: preset?.apiBaseUrl || 'https://api.openai.com/v1',
      apiKey: '',
      isActive: true,
      isDefault: false,
      sortOrder: String(aiProviders.length + 1),
    });
  };

  const saveAiProviderAndMaybeTest = async (runTestAfterSave: boolean) => {
    if (!aiProviderModal) return;
    setSavingAiProvider(true);
    setErrorMsg(null);
    const savedCode = aiProviderModal.code;
    const savedName = aiProviderModal.name;
    try {
      await apiFetch('/api/admin/ai-providers', {
        method: 'PUT',
        body: JSON.stringify({
          code: aiProviderModal.code,
          name: aiProviderModal.name,
          providerType: aiProviderModal.providerType,
          model: aiProviderModal.model,
          apiBaseUrl: aiProviderModal.apiBaseUrl,
          apiKey: aiProviderModal.providerType === 'gemini' ? undefined : aiProviderModal.apiKey,
          isActive: aiProviderModal.isActive,
          isDefault: aiProviderModal.isDefault,
          sortOrder: Number(aiProviderModal.sortOrder) || 10,
        }),
      });
      const aiRes = await apiFetch<{ aiProviders: AdminAiProvider[] }>('/api/admin/ai-providers');
      setAiProviders(aiRes.aiProviders || []);
      setAiProviderModal(null);
      if (runTestAfterSave) {
        await handleTestAiProvider(savedCode);
      }
      setFeedback(
        lang === 'bn'
          ? `${savedName} AI API কনফিগারেশন সংরক্ষণ হয়েছে।`
          : `Saved ${savedName} AI provider settings.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save AI provider');
    } finally {
      setSavingAiProvider(false);
    }
  };

  const handleSaveAiProviderModal = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAiProviderAndMaybeTest(false);
  };

  const handleQuickSaveAndTestNvidia = async (e: React.FormEvent) => {
    e.preventDefault();
    const existingNvidia = aiProviders.find((p) => p.code === 'nvidia');
    const cleanKey = quickNvidiaApiKey.trim();
    if (!cleanKey && !existingNvidia?.hasApiKey) {
      setErrorMsg(
        lang === 'bn'
          ? 'NVIDIA NIM API Key পেস্ট করুন।'
          : 'Please paste your NVIDIA NIM API Key first.'
      );
      return;
    }
    setSavingQuickNvidia(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/admin/ai-providers', {
        method: 'PUT',
        body: JSON.stringify({
          code: 'nvidia',
          name: existingNvidia?.name || 'NVIDIA NIM AI',
          providerType: 'nvidia',
          model: quickNvidiaModel.trim() || 'nvidia/nemotron-3.5-lightning-30b-a3b',
          apiBaseUrl: 'https://integrate.api.nvidia.com/v1',
          ...(cleanKey ? { apiKey: cleanKey } : {}),
          isActive: true,
          isDefault: quickNvidiaMakeDefault || Boolean(existingNvidia?.isDefault),
          sortOrder: existingNvidia?.sortOrder ?? 4,
        }),
      });
      setQuickNvidiaApiKey('');
      const aiRes = await apiFetch<{ aiProviders: AdminAiProvider[] }>('/api/admin/ai-providers');
      setAiProviders(aiRes.aiProviders || []);
      await handleTestAiProvider('nvidia');
      setFeedback(
        lang === 'bn'
          ? 'NVIDIA NIM AI API সেভ ও টেস্ট সম্পন্ন হয়েছে।'
          : 'Saved and tested NVIDIA NIM AI configuration.'
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to configure NVIDIA API');
    } finally {
      setSavingQuickNvidia(false);
    }
  };

  const handleToggleAiProviderActive = async (p: AdminAiProvider) => {
    try {
      await apiFetch('/api/admin/ai-providers', {
        method: 'PUT',
        body: JSON.stringify({
          code: p.code,
          name: p.name,
          providerType: p.providerType,
          model: p.model,
          apiBaseUrl: p.apiBaseUrl,
          isActive: !p.isActive,
          isDefault: p.isDefault,
          sortOrder: p.sortOrder,
        }),
      });
      const aiRes = await apiFetch<{ aiProviders: AdminAiProvider[] }>('/api/admin/ai-providers');
      setAiProviders(aiRes.aiProviders || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update AI provider');
    }
  };

  const handleSetDefaultAiProvider = async (p: AdminAiProvider) => {
    try {
      await apiFetch('/api/admin/ai-providers', {
        method: 'PUT',
        body: JSON.stringify({
          code: p.code,
          name: p.name,
          providerType: p.providerType,
          model: p.model,
          apiBaseUrl: p.apiBaseUrl,
          isActive: true,
          isDefault: true,
          sortOrder: p.sortOrder,
        }),
      });
      setFeedback(`${p.name} set as default AI Help provider.`);
      const aiRes = await apiFetch<{ aiProviders: AdminAiProvider[] }>('/api/admin/ai-providers');
      setAiProviders(aiRes.aiProviders || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to set default AI provider');
    }
  };

  const handleTestAiProvider = async (code: string) => {
    setTestingAiCode(code);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>(
        `/api/admin/ai-providers/${code}/test`,
        { method: 'POST' }
      );
      setAiTestResults((prev) => ({ ...prev, [code]: res }));
    } catch (err: unknown) {
      setAiTestResults((prev) => ({
        ...prev,
        [code]: { ok: false, message: err instanceof Error ? err.message : 'AI test failed' },
      }));
    } finally {
      setTestingAiCode(null);
    }
  };

  const handleDeleteAiProvider = async (code: string) => {
    try {
      await apiFetch(`/api/admin/ai-providers/${code}`, { method: 'DELETE' });
      setFeedback(`Removed custom AI provider "${code}".`);
      const aiRes = await apiFetch<{ aiProviders: AdminAiProvider[] }>('/api/admin/ai-providers');
      setAiProviders(aiRes.aiProviders || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete AI provider');
    }
  };

  const handleSelectMessageThread = async (restId: number) => {
    setSelectedMessageRestId(restId);
    try {
      await apiFetch('/api/messages/vendor-admin/read', {
        method: 'PATCH',
        body: JSON.stringify({ restaurantId: restId }),
      });
      await loadAdmin(true);
    } catch {
      // ignore
    }
  };

  const handleOpenStoreContact = (storeId: number) => {
    setMessageSearch('');
    setMessageStoreTypeFilter('all');
    setTab('messages');
    void handleSelectMessageThread(storeId);
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMessageRestId || !adminReplyText.trim()) return;
    setSendingAdminReply(true);
    try {
      await apiFetch('/api/messages/vendor-admin', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: selectedMessageRestId,
          message: adminReplyText.trim(),
        }),
      });
      setAdminReplyText('');
      emitLocalRealtimeSignal('message:created', { restaurantId: selectedMessageRestId });
      await loadAdmin(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send reply');
    } finally {
      setSendingAdminReply(false);
    }
  };

  const openEditProductModal = (item: FoodItem) => {
    const inferredPack = inferProductPackMeta(item.name, item.stockUnit, item.unitMeasure);
    setProductModal({
      id: item.id,
      restaurantId: item.restaurantId,
      category: item.category,
      name: item.name,
      nameBn: item.nameBn,
      description: item.description || '',
      imageUrl: item.imageUrl || '',
      price: String(item.price),
      basePrice: item.basePrice ? String(item.basePrice) : '',
      discountPrice: item.discountPrice ? String(item.discountPrice) : '',
      stockUnit: inferredPack.stockUnit,
      unitMeasure: inferredPack.unitMeasure !== null ? String(inferredPack.unitMeasure) : '',
      stockQuantity:
        item.stockQuantity !== null && item.stockQuantity !== undefined
          ? String(item.stockQuantity)
          : '',
      inStock: item.inStock,
      isAvailable: item.isAvailable,
      isVisibleOnStorefront: item.isVisibleOnStorefront !== false,
      isPopular: item.isPopular,
      variations:
        Array.isArray(item.variationsJson) && item.variationsJson.length > 0
          ? item.variationsJson.map((v) => ({
              name: v.name,
              priceDelta: String(v.priceDelta ?? 0),
            }))
          : [{ name: 'Regular', priceDelta: '0' }],
      addons: Array.isArray(item.addonsJson)
        ? item.addonsJson.map((a) => ({ name: a.name, price: String(a.price ?? 0) }))
        : [],
    });
  };

  const handleSaveProductModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productModal) return;
    setSavingProduct(true);
    try {
      const cleanVariations = productModal.variations
        .map((v) => ({
          name: v.name.trim(),
          priceDelta: Math.round(Number(v.priceDelta) || 0),
        }))
        .filter((v) => v.name.length > 0);
      const cleanAddons = productModal.addons
        .map((a) => ({
          name: a.name.trim(),
          price: Math.max(0, Math.round(Number(a.price) || 0)),
        }))
        .filter((a) => a.name.length > 0);
      const parsedBasePrice = productModal.basePrice.trim()
        ? Math.round(Number(productModal.basePrice))
        : null;
      const targetRest = restaurants.find((r) => r.id === Number(productModal.restaurantId));
      const computedMarkedUpPrice =
        parsedBasePrice && parsedBasePrice > 0 && targetRest?.pricingMode === 'affiliate_markup'
          ? computeAffiliateMarkedUpPrice({
              basePrice: parsedBasePrice,
              pricingMode: targetRest.pricingMode,
              commissionType: targetRest.commissionType,
              commissionRate: targetRest.commissionRate,
              fixedCommission: targetRest.fixedCommission,
            }).customerPrice
          : Number(productModal.price) || 100;
      const parsedMeasure = sanitizePositiveDecimal(productModal.unitMeasure, false);
      const parsedQty =
        productModal.stockQuantity.trim() === ''
          ? null
          : sanitizePositiveDecimal(productModal.stockQuantity, true);
      const syncedInStock =
        parsedQty === 0 ? false : parsedQty !== null && parsedQty > 0 ? true : productModal.inStock;
      const payload = {
        restaurantId: Number(productModal.restaurantId),
        category: productModal.category.trim(),
        name: productModal.name.trim(),
        nameBn: productModal.nameBn.trim() || productModal.name.trim(),
        description: productModal.description.trim(),
        imageUrl: productModal.imageUrl.trim(),
        price: computedMarkedUpPrice,
        basePrice: parsedBasePrice && parsedBasePrice > 0 ? parsedBasePrice : null,
        discountPrice: productModal.discountPrice ? Number(productModal.discountPrice) : null,
        stockUnit: productModal.stockUnit,
        unitMeasure: parsedMeasure,
        stockQuantity: parsedQty,
        inStock: syncedInStock,
        isAvailable: productModal.isAvailable,
        isVisibleOnStorefront: productModal.isVisibleOnStorefront,
        isPopular: productModal.isPopular,
        variationsJson:
          cleanVariations.length > 0 ? cleanVariations : [{ name: 'Regular', priceDelta: 0 }],
        addonsJson: cleanAddons,
      };

      if (productModal.id) {
        await apiFetch(`/api/admin/products/${productModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setFeedback(lang === 'bn' ? 'পণ্য ও স্টক আপডেট সম্পন্ন হয়েছে।' : `Updated "${payload.name}".`);
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback(lang === 'bn' ? 'নতুন পণ্য আপলোড হয়েছে।' : `Uploaded "${payload.name}".`);
      }
      setProductModal(null);
      await loadAdmin();
      await onRestaurantsMutated();
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickProductToggle = async (
    item: FoodItem,
    field: 'inStock' | 'isPopular' | 'isVisibleOnStorefront'
  ) => {
    const busyKey =
      field === 'isVisibleOnStorefront'
        ? `prod-vis-${item.id}`
        : field === 'isPopular'
        ? `prod-pop-${item.id}`
        : `prod-stock-${item.id}`;
    await withBusy(busyKey, async () => {
      const currentVal =
        field === 'isVisibleOnStorefront' ? item.isVisibleOnStorefront !== false : item[field];
      await apiFetch(`/api/admin/products/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: !currentVal }),
      });
      if (field === 'isVisibleOnStorefront') {
        setFeedback(
          !currentVal
            ? lang === 'bn'
              ? `"${item.nameBn}" ওয়েবসাইটে দেখানো হচ্ছে।`
              : `"${item.name}" is now visible on the storefront.`
            : lang === 'bn'
            ? `"${item.nameBn}" ওয়েবসাইট থেকে লুকানো হয়েছে।`
            : `"${item.name}" is now hidden from the storefront.`
        );
      }
      await loadAdmin();
      await onRestaurantsMutated();
    });
  };

  const handleSetProductStock = async (item: FoodItem, nextInStock: boolean) => {
    if (item.inStock === nextInStock) return;
    const busyKey = `prod-stock-${nextInStock ? 'in' : 'out'}-${item.id}`;
    await withBusy(busyKey, async () => {
      const restockPatch =
        nextInStock && item.stockQuantity === 0
          ? resolveRestockPayloadForUnit(item.stockUnit, item.stockQuantity)
          : { inStock: nextInStock };
      await apiFetch(`/api/admin/products/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify(restockPatch),
      });
      const stockMeta = getDishStockStatusMeta(nextInStock, item.isAvailable, lang);
      setFeedback(
        lang === 'bn'
          ? `"${item.nameBn}" এখন "${stockMeta.labelBn}" হিসেবে সেট করা হয়েছে।`
          : `"${item.name}" marked "${stockMeta.labelEn}".`
      );
      await loadAdmin();
      await onRestaurantsMutated();
    });
  };

  const handleUpdateProductStockDetails = async (
    item: FoodItem,
    patch: {
      inStock?: boolean;
      stockUnit?: ProductStockUnit;
      stockQuantity?: number | null;
      unitMeasure?: number | null;
    }
  ) => {
    const busyKey = `prod-stock-detail-${item.id}`;
    await withBusy(busyKey, async () => {
      await apiFetch(`/api/admin/products/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const displayMeta = getProductStockDisplayMeta({
        inStock: patch.inStock ?? item.inStock,
        isAvailable: item.isAvailable,
        stockQuantity: patch.stockQuantity !== undefined ? patch.stockQuantity : item.stockQuantity,
        stockUnit: patch.stockUnit ?? item.stockUnit,
        unitMeasure: patch.unitMeasure !== undefined ? patch.unitMeasure : item.unitMeasure,
        productName: item.name,
        lang,
      });
      setFeedback(
        lang === 'bn'
          ? `"${item.nameBn}": ${displayMeta.label}`
          : `"${item.name}": ${displayMeta.label}`
      );
      await loadAdmin();
      await onRestaurantsMutated();
    });
  };

  const handleDeleteProduct = async (item: FoodItem) => {
    await withBusy(`prod-del-${item.id}`, async () => {
      await apiFetch(`/api/admin/products/${item.id}`, { method: 'DELETE' });
      setFeedback(lang === 'bn' ? 'পণ্য মুছে ফেলা হয়েছে।' : `Deleted "${item.name}".`);
      await loadAdmin();
      await onRestaurantsMutated();
    });
  };

  const openCreateRestaurantModal = () => {
    setModalError(null);
    setRestaurantModal({
      name: '',
      nameBn: '',
      storeType: 'restaurant',
      cuisine: 'Bangladeshi',
      area: FOODRON_SERVICE_AREAS[0].name,
      address: '',
      phone: '+8801710000000',
      email: 'partner@foodron.bd',
      lat: FOODRON_SERVICE_AREAS[0].lat,
      lng: FOODRON_SERVICE_AREAS[0].lng,
      description: '',
      logoUrl: '',
      coverUrl: '',
      deliveryTimeMin: '25',
      deliveryFee: '60',
      minOrder: '250',
      priceTier: '৳৳',
      discountPct: '0',
      openingHours: '11:00 AM - 11:00 PM',
      openingTime: '11:00',
      closingTime: '23:00',
      orderingEnabled: true,
      availabilityOverride: 'open_now',
      deliveryMode: 'platform',
      sourceWebsiteUrl: '',
      pricingMode: 'affiliate_markup',
      commissionType: 'percentage',
      commissionRate: '15.00',
      fixedCommission: '0',
      subscriptionPlan: 'basic',
      status: 'approved',
      isOpen: true,
      isSponsored: false,
      isNew: false,
    });
  };

  const openCreateShopModal = () => {
    setModalError(null);
    setRestaurantModal({
      name: '',
      nameBn: '',
      storeType: 'shop',
      cuisine: 'Supermarket',
      area: FOODRON_SERVICE_AREAS[0].name,
      address: '',
      phone: '+8801710000000',
      email: 'shop@foodron.bd',
      lat: FOODRON_SERVICE_AREAS[0].lat,
      lng: FOODRON_SERVICE_AREAS[0].lng,
      description: '',
      logoUrl: '',
      coverUrl: IMG_SHOP_BANNER,
      deliveryTimeMin: '22',
      deliveryFee: '49',
      minOrder: '200',
      priceTier: '৳৳',
      discountPct: '0',
      openingHours: '8:00 AM - 11:00 PM',
      openingTime: '08:00',
      closingTime: '23:00',
      orderingEnabled: true,
      availabilityOverride: 'open_now',
      deliveryMode: 'platform',
      sourceWebsiteUrl: '',
      pricingMode: 'affiliate_markup',
      commissionType: 'percentage',
      commissionRate: '12.00',
      fixedCommission: '0',
      subscriptionPlan: 'basic',
      status: 'approved',
      isOpen: true,
      isSponsored: false,
      isNew: true,
    });
  };

  const openEditRestaurantModal = (r: Restaurant) => {
    setModalError(null);
    setRestaurantModal({
      id: r.id,
      name: r.name,
      nameBn: r.nameBn,
      storeType: r.storeType === 'shop' ? 'shop' : 'restaurant',
      cuisine: r.cuisine,
      area: r.area,
      address: r.address,
      phone: r.phone || '+8801710000000',
      email: r.email || 'partner@foodron.bd',
      lat: Number(r.lat) || FOODRON_SERVICE_AREAS[0].lat,
      lng: Number(r.lng) || FOODRON_SERVICE_AREAS[0].lng,
      description: r.description,
      logoUrl: r.logoUrl || '',
      coverUrl: r.coverUrl,
      deliveryTimeMin: String(r.deliveryTimeMin || 25),
      deliveryFee: String(r.deliveryFee),
      minOrder: String(r.minOrder),
      priceTier: r.priceTier || '৳৳',
      discountPct: String(r.discountPct),
      openingHours: r.openingHours,
      openingTime: r.openingTime || '11:00',
      closingTime: r.closingTime || '23:00',
      orderingEnabled: Boolean(r.orderingEnabled),
      availabilityOverride: (r.availabilityOverride as AvailabilityOverride) || 'auto',
      deliveryMode: r.deliveryMode,
      sourceWebsiteUrl: r.sourceWebsiteUrl || '',
      pricingMode: r.pricingMode === 'affiliate_markup' ? 'affiliate_markup' : 'commission_deduct',
      commissionType: r.commissionType || 'percentage',
      commissionRate: r.commissionRate,
      fixedCommission: String(r.fixedCommission || 0),
      subscriptionPlan: r.subscriptionPlan,
      status: r.status,
      isOpen: r.isOpen,
      isSponsored: r.isSponsored,
      isNew: r.isNew,
    });
  };

  const handleSaveRestaurantModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantModal) return;
    const rawPhone = restaurantModal.phone.trim() || '+8801710000000';
    const phoneCheck = validateContactPhone(rawPhone);
    if (phoneCheck.valid === false) {
      setModalError(phoneCheck.reason);
      return;
    }
    setSavingRestaurant(true);
    setModalError(null);
    try {
      const payload = {
        name: restaurantModal.name.trim(),
        nameBn: restaurantModal.nameBn.trim() || restaurantModal.name.trim(),
        storeType: restaurantModal.storeType,
        cuisine: restaurantModal.cuisine.trim(),
        area: restaurantModal.area.trim(),
        address: restaurantModal.address.trim(),
        phone: restaurantModal.phone.trim() || '+8801710000000',
        email: restaurantModal.email.trim() || 'partner@foodron.bd',
        lat: restaurantModal.lat,
        lng: restaurantModal.lng,
        description: restaurantModal.description.trim(),
        logoUrl: restaurantModal.logoUrl.trim(),
        coverUrl: restaurantModal.coverUrl.trim(),
        deliveryTimeMin: Math.max(5, Math.round(Number(restaurantModal.deliveryTimeMin) || 25)),
        deliveryFee: Number(restaurantModal.deliveryFee) || 0,
        minOrder: Number(restaurantModal.minOrder) || 0,
        priceTier: restaurantModal.priceTier.trim() || '৳৳',
        discountPct: Number(restaurantModal.discountPct) || 0,
        openingHours: restaurantModal.openingHours.trim(),
        openingTime: restaurantModal.openingTime.trim() || '11:00',
        closingTime: restaurantModal.closingTime.trim() || '23:00',
        orderingEnabled: Boolean(restaurantModal.orderingEnabled),
        availabilityOverride: restaurantModal.availabilityOverride,
        deliveryMode: restaurantModal.deliveryMode,
        sourceWebsiteUrl: restaurantModal.sourceWebsiteUrl.trim(),
        pricingMode: restaurantModal.pricingMode,
        commissionType: restaurantModal.commissionType,
        commissionRate: restaurantModal.commissionRate.trim(),
        fixedCommission: Math.max(0, Math.round(Number(restaurantModal.fixedCommission) || 0)),
        subscriptionPlan: restaurantModal.subscriptionPlan,
        status: restaurantModal.status,
        isOpen: restaurantModal.isOpen,
        isSponsored: restaurantModal.isSponsored,
        isNew: restaurantModal.isNew,
      };
      if (restaurantModal.id) {
        await apiFetch(`/api/admin/restaurants/${restaurantModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setFeedback(
          payload.storeType === 'shop'
            ? `Updated shop "${payload.name}".`
            : `Updated restaurant "${payload.name}".`
        );
      } else {
        await apiFetch('/api/admin/restaurants', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback(
          payload.storeType === 'shop'
            ? `Created shop "${payload.name}".`
            : `Created restaurant "${payload.name}".`
        );
      }
      setRestaurantModal(null);
      await loadAdmin();
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Failed to save restaurant');
    } finally {
      setSavingRestaurant(false);
    }
  };

  const handleQuickSyncRestaurantMenu = async (rest: Restaurant) => {
    const busyKey = `rest-${rest.id}-sync`;
    await withBusy(busyKey, async () => {
      try {
        const res = await apiFetch<{
          insertedCount: number;
          updatedCount: number;
          sourceKind: string;
        }>(`/api/admin/restaurants/${rest.id}/sync-website-menu`, {
          method: 'POST',
          body: JSON.stringify({
            sourceWebsiteUrl: rest.sourceWebsiteUrl || undefined,
            pricingMode: rest.pricingMode === 'affiliate_markup' ? 'affiliate_markup' : undefined,
            useFallbackPreset: true,
          }),
        });
        setFeedback(
          lang === 'bn'
            ? `"${rest.name}" মেনু সিঙ্ক সম্পন্ন: ${res.insertedCount}টি নতুন ও ${res.updatedCount}টি আপডেট হয়েছে।`
            : `Synced "${rest.name}" menu (${res.sourceKind}): ${res.insertedCount} added, ${res.updatedCount} updated.`
        );
        await loadAdmin(true);
        await onRestaurantsMutated();
      } catch (err: unknown) {
        setSyncMenuModal({
          restaurantId: rest.id,
          restaurantName: rest.name,
          sourceWebsiteUrl: rest.sourceWebsiteUrl || '',
          pricingMode: rest.pricingMode === 'affiliate_markup' ? 'affiliate_markup' : 'commission_deduct',
          rawFeedPayload: '',
          error: err instanceof Error ? err.message : 'Website sync failed',
        });
      }
    });
  };

  const handleSubmitSyncMenuModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncMenuModal) return;
    setSyncingMenuModal(true);
    setSyncMenuModal((prev) => (prev ? { ...prev, error: null } : null));
    try {
      const res = await apiFetch<{
        insertedCount: number;
        updatedCount: number;
        sourceKind: string;
      }>(`/api/admin/restaurants/${syncMenuModal.restaurantId}/sync-website-menu`, {
        method: 'POST',
        body: JSON.stringify({
          sourceWebsiteUrl: syncMenuModal.sourceWebsiteUrl.trim() || undefined,
          rawFeedPayload: syncMenuModal.rawFeedPayload.trim() || undefined,
          pricingMode: syncMenuModal.pricingMode,
          useFallbackPreset: true,
        }),
      });
      setFeedback(
        lang === 'bn'
          ? `"${syncMenuModal.restaurantName}" মেনু সিঙ্ক সম্পন্ন: ${res.insertedCount}টি নতুন, ${res.updatedCount}টি আপডেট।`
          : `Synced "${syncMenuModal.restaurantName}" (${res.sourceKind}): ${res.insertedCount} added, ${res.updatedCount} updated.`
      );
      setSyncMenuModal(null);
      await loadAdmin(true);
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setSyncMenuModal((prev) =>
        prev ? { ...prev, error: err instanceof Error ? err.message : 'Website menu sync failed' } : null
      );
    } finally {
      setSyncingMenuModal(false);
    }
  };

  const handleSyncAllPartnerMenus = async () => {
    setSyncingAllMenus(true);
    try {
      const res = await apiFetch<{
        syncedCount: number;
        results: Array<{ name: string; status: string; insertedCount?: number; updatedCount?: number }>;
      }>('/api/admin/restaurants/sync-all-menus', {
        method: 'POST',
      });
      setFeedback(
        lang === 'bn'
          ? `${res.syncedCount}টি পার্টনার রেস্টুরেন্টের মেনু ও দাম ওয়েবসাইট থেকে আপডেট করা হয়েছে।`
          : `Synced live menus & pricing across ${res.syncedCount} partner restaurant(s).`
      );
      await loadAdmin(true);
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Bulk website menu sync failed');
    } finally {
      setSyncingAllMenus(false);
    }
  };

  const handleUpdateRestaurant = async (
    id: number,
    patch: Partial<{
      status: 'pending' | 'approved' | 'rejected' | 'suspended';
      commissionRate: string;
      subscriptionPlan: 'free' | 'basic' | 'premium' | 'enterprise';
      isSponsored: boolean;
      isOpen: boolean;
      orderingEnabled: boolean;
      availabilityOverride: AvailabilityOverride;
      openingTime: string;
      closingTime: string;
      openingHours: string;
      email: string;
      discountPct: number;
    }>
  ) => {
    const fieldKey =
      patch.orderingEnabled !== undefined
        ? `rest-${id}-ordering`
        : patch.availabilityOverride !== undefined
        ? `rest-${id}-avail`
        : patch.isSponsored !== undefined
        ? `rest-${id}-sponsor`
        : patch.isOpen !== undefined
        ? `rest-${id}-open`
        : patch.status !== undefined
        ? `rest-${id}-status`
        : `rest-${id}-update`;
    await withBusy(fieldKey, async () => {
      await apiFetch(`/api/admin/restaurants/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setFeedback(lang === 'bn' ? 'রেস্টুরেন্ট তথ্য আপডেট হয়েছে।' : 'Restaurant configuration saved.');
      await loadAdmin();
      await onRestaurantsMutated();
    });
  };

  const handleUpdateServiceArea = async (
    code: string,
    patch: { isActive?: boolean; deliveryFee?: number; minOrder?: number }
  ) => {
    setSavingServiceAreaCode(code);
    try {
      await apiFetch(`/api/admin/service-areas/${encodeURIComponent(code)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setFeedback(
        lang === 'bn'
          ? `${code.toUpperCase()} সার্ভিস এরিয়া আপডেট হয়েছে।`
          : `Updated ${code.toUpperCase()} service area settings.`
      );
      await loadAdmin(true);
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update service area');
    } finally {
      setSavingServiceAreaCode(null);
    }
  };

  const handleOrderOverride = async (
    orderId: number,
    patch: { status: OrderStatus; riderUid?: string | null }
  ) => {
    await apiFetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    emitLocalRealtimeSignal('order:updated', { orderId, status: patch.status });
    setFeedback(`Order #${orderId} updated.`);
    await loadAdmin(true);
  };

  const openEditOrderModal = (o: OrderRecord) => {
    setErrorMsg(null);
    setModalError(null);
    setOrderEditModal({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerEmail: o.customerEmail || '',
      deliveryAddress: o.deliveryAddress,
      deliveryArea: o.deliveryArea,
      deliveryInstructions: o.deliveryInstructions || '',
      estimatedMinutes: String(o.estimatedMinutes || 25),
      deliveryFee: String(o.deliveryFee ?? 0),
      serviceFee: String(o.serviceFee ?? 0),
      discountAmount: String(o.discountAmount ?? 0),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      paymentSplitMode:
        o.paymentSplitMode === 'full_online' ||
        o.paymentSplitMode === 'legacy_cod' ||
        o.paymentSplitMode === 'pay_after_delivery_bkash'
          ? o.paymentSplitMode
          : 'online_food_cash_delivery',
      cashCollectionStatus:
        o.cashCollectionStatus === 'collected' || o.cashCollectionStatus === 'reversed'
          ? o.cashCollectionStatus
          : 'pending',
      note: '',
    });
  };

  const handleSaveOrderEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderEditModal) return;
    const phoneCheck = validateContactPhone(orderEditModal.customerPhone);
    if (phoneCheck.valid === false) {
      setModalError(phoneCheck.reason);
      return;
    }
    setSavingOrderEdit(true);
    setErrorMsg(null);
    setModalError(null);
    try {
      await apiFetch(`/api/admin/orders/${orderEditModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          customerName: orderEditModal.customerName.trim(),
          customerPhone: orderEditModal.customerPhone.trim(),
          customerEmail: orderEditModal.customerEmail.trim(),
          deliveryAddress: orderEditModal.deliveryAddress.trim(),
          deliveryArea: orderEditModal.deliveryArea.trim(),
          deliveryInstructions: orderEditModal.deliveryInstructions.trim(),
          estimatedMinutes: Math.max(5, Math.round(Number(orderEditModal.estimatedMinutes) || 25)),
          deliveryFee: Math.max(0, Math.round(Number(orderEditModal.deliveryFee) || 0)),
          serviceFee: Math.max(0, Math.round(Number(orderEditModal.serviceFee) || 0)),
          discountAmount: Math.max(0, Math.round(Number(orderEditModal.discountAmount) || 0)),
          paymentMethod: orderEditModal.paymentMethod,
          paymentStatus: orderEditModal.paymentStatus,
          paymentSplitMode: orderEditModal.paymentSplitMode,
          cashCollectionStatus: orderEditModal.cashCollectionStatus,
          note: orderEditModal.note.trim() || undefined,
        }),
      });
      emitLocalRealtimeSignal('order:updated', { orderId: orderEditModal.id });
      setFeedback(
        lang === 'bn'
          ? `অর্ডার ${orderEditModal.orderNumber} সফলভাবে আপডেট হয়েছে।`
          : `Order ${orderEditModal.orderNumber} details updated.`
      );
      setOrderEditModal(null);
      await loadAdmin(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update order');
    } finally {
      setSavingOrderEdit(false);
    }
  };

  const handleRefundOrder = async (orderId: number) => {
    await apiFetch(`/api/admin/orders/${orderId}/refund`, {
      method: 'PATCH',
      body: JSON.stringify({ reason: 'Cancelled & refunded by Super Admin' }),
    });
    emitLocalRealtimeSignal('order:updated', { orderId, status: 'cancelled' });
    setFeedback(
      lang === 'bn'
        ? 'অর্ডার বাতিল ও কমিশন রিভার্সাল সম্পন্ন হয়েছে।'
        : 'Order cancelled and commission reversed in ledger.'
    );
    await loadAdmin(true);
  };

  const handlePayoutDecision = async (id: number, status: 'paid' | 'rejected') => {
    await apiFetch(`/api/admin/payouts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadAdmin();
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) return;
    setErrorMsg(null);
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          type: couponType,
          value: Number(value) || 0,
          minOrder: Number(minOrder) || 0,
          maxDiscount: Number(couponMaxDiscount) || 300,
          usageLimit: Math.max(1, Number(couponUsageLimit) || 1000),
          restaurantId: couponRestId ? Number(couponRestId) : null,
          expiresAt: fromDateTimeLocalInputValue(couponExpiresAt),
        }),
      });
      setCode('');
      setTitle('');
      setCouponRestId('');
      setCouponExpiresAt('');
      setFeedback(lang === 'bn' ? 'নতুন কুপন প্রকাশিত হয়েছে।' : 'Promo coupon published.');
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create coupon');
    }
  };

  const openEditCouponModal = (c: Coupon) => {
    setErrorMsg(null);
    setCouponModal({
      id: c.id,
      code: c.code,
      title: c.title,
      type: c.type,
      value: String(c.value ?? 0),
      minOrder: String(c.minOrder ?? 0),
      maxDiscount: String(c.maxDiscount ?? 300),
      usageLimit: String(c.usageLimit ?? 1000),
      restaurantId: c.restaurantId ? String(c.restaurantId) : '',
      expiresAt: toDateTimeLocalInputValue(c.expiresAt),
      isActive: c.isActive,
    });
  };

  const handleSaveCouponModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponModal) return;
    setSavingCoupon(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/coupons/${couponModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          code: couponModal.code.trim().toUpperCase(),
          title: couponModal.title.trim(),
          type: couponModal.type,
          value: Math.max(0, Number(couponModal.value) || 0),
          minOrder: Math.max(0, Number(couponModal.minOrder) || 0),
          maxDiscount: Math.max(0, Number(couponModal.maxDiscount) || 0),
          usageLimit: Math.max(1, Number(couponModal.usageLimit) || 1000),
          restaurantId: couponModal.restaurantId ? Number(couponModal.restaurantId) : null,
          expiresAt: fromDateTimeLocalInputValue(couponModal.expiresAt),
          isActive: couponModal.isActive,
        }),
      });
      setFeedback(
        lang === 'bn'
          ? `কুপন "${couponModal.code.toUpperCase()}" আপডেট হয়েছে।`
          : `Updated coupon "${couponModal.code.toUpperCase()}".`
      );
      setCouponModal(null);
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save coupon');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCoupon = async (c: Coupon) => {
    await withBusy(`coupon-toggle-${c.id}`, async () => {
      await apiFetch(`/api/admin/coupons/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      await loadAdmin();
    });
  };

  const handleDeleteCoupon = async (id: number) => {
    await withBusy(`coupon-del-${id}`, async () => {
      await apiFetch(`/api/admin/coupons/${id}`, { method: 'DELETE' });
      await loadAdmin();
    });
  };

  const handleUpdateUser = async (
    u: AdminUserRow,
    patch: Partial<{ role: string; status: string }>
  ) => {
    setErrorMsg(null);
    const nextRole = patch.role ?? u.role;
    const nextStatus = patch.status ?? u.status;
    const decision = canActorModifyUserAccount({
      actorUid: currentUser.uid,
      actorRole: currentUser.role,
      targetUid: u.uid,
      targetEmail: u.email,
      currentRole: u.role,
      nextRole,
      nextStatus,
    });
    if (!decision.allowed) {
      setErrorMsg(decision.reason || 'Role change is restricted.');
      return;
    }
    await withBusy(`user-${u.id}-status`, async () => {
      try {
        await apiFetch(`/api/admin/users/${u.id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        setFeedback(`Updated user ${u.email}.`);
        await loadAdmin();
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to update user');
      }
    });
  };

  const openCreateUserModal = () => {
    setErrorMsg(null);
    setModalError(null);
    setUserModal({
      email: '',
      fullName: '',
      phone: '',
      role: 'customer',
      status: 'active',
      password: '',
    });
  };

  const openEditUserModal = (u: AdminUserRow) => {
    setErrorMsg(null);
    setModalError(null);
    setUserModal({
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone || '',
      role: u.role,
      status: u.status === 'suspended' ? 'suspended' : 'active',
      password: '',
    });
  };

  const handleSaveUserModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userModal) return;
    if (userModal.phone.trim()) {
      const phoneCheck = validateContactPhone(userModal.phone);
      if (phoneCheck.valid === false) {
        setModalError(phoneCheck.reason);
        return;
      }
    }
    setSavingUser(true);
    setErrorMsg(null);
    setModalError(null);
    try {
      if (userModal.id) {
        await apiFetch(`/api/admin/users/${userModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: userModal.fullName.trim(),
            phone: userModal.phone.trim(),
            email: userModal.email.trim().toLowerCase(),
            role: userModal.role,
            status: userModal.status,
            ...(userModal.password.trim().length >= 6
              ? { newPassword: userModal.password.trim() }
              : {}),
          }),
        });
        setFeedback(`Updated user ${userModal.email}.`);
      } else {
        await apiFetch('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            email: userModal.email.trim().toLowerCase(),
            fullName: userModal.fullName.trim(),
            phone: userModal.phone.trim(),
            role: userModal.role,
            status: userModal.status,
            ...(userModal.password.trim().length >= 6
              ? { password: userModal.password.trim() }
              : {}),
          }),
        });
        setFeedback(`Created user ${userModal.email}.`);
      }
      setUserModal(null);
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save user');
    } finally {
      setSavingUser(false);
    }
  };

  const openCreateRiderModal = () => {
    setErrorMsg(null);
    setModalError(null);
    setRiderModal({
      fullName: '',
      phone: '',
      email: '',
      vehicleType: 'Motorbike',
      zone: DHAKA_ZONE_PRESETS[0]?.label || 'Gulshan / Banani',
      nidNumber: '',
      restaurantId: '',
      status: 'approved',
      isAvailable: true,
    });
  };

  const openEditRiderModal = (r: RiderRecord) => {
    setErrorMsg(null);
    setModalError(null);
    setRiderModal({
      id: r.id,
      fullName: r.fullName,
      phone: r.phone,
      email: r.email,
      vehicleType: r.vehicleType,
      zone: r.zone,
      nidNumber: r.nidNumber || '',
      restaurantId: r.restaurantId ? String(r.restaurantId) : '',
      status:
        r.status === 'pending' || r.status === 'suspended' ? r.status : 'approved',
      isAvailable: r.isAvailable,
    });
  };

  const handleSaveRiderModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!riderModal) return;
    const phoneCheck = validateBangladeshPhone(riderModal.phone);
    if (phoneCheck.valid === false) {
      setModalError(phoneCheck.reason);
      return;
    }
    const nidCheck = validateRiderNidOrLicense(
      riderModal.nidNumber,
      riderModal.vehicleType || 'Motorbike',
      { optionalForAll: true }
    );
    if (nidCheck.valid === false) {
      setModalError(nidCheck.reason);
      return;
    }
    setSavingRider(true);
    setErrorMsg(null);
    setModalError(null);
    try {
      const payload = {
        fullName: riderModal.fullName.trim(),
        phone: phoneCheck.normalized,
        email: riderModal.email.trim().toLowerCase(),
        vehicleType: riderModal.vehicleType.trim() || 'Motorbike',
        zone: riderModal.zone.trim() || 'Gulshan / Banani',
        nidNumber: nidCheck.normalized,
        restaurantId: riderModal.restaurantId ? Number(riderModal.restaurantId) : null,
        status: riderModal.status,
        isAvailable: riderModal.isAvailable,
      };
      if (riderModal.id) {
        await apiFetch(`/api/admin/riders/${riderModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setFeedback(`Updated rider ${payload.fullName}.`);
      } else {
        await apiFetch('/api/admin/riders', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback(`Added rider ${payload.fullName}.`);
      }
      setRiderModal(null);
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save rider');
    } finally {
      setSavingRider(false);
    }
  };

  const openEditReviewModal = (rev: ReviewItem) => {
    setErrorMsg(null);
    setReviewModal({
      id: rev.id,
      customerName: rev.customerName,
      rating: String(rev.rating),
      foodRating: String(rev.foodRating),
      comment: rev.comment || '',
    });
  };

  const handleSaveReviewModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSavingReview(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/reviews/${reviewModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          customerName: reviewModal.customerName.trim(),
          rating: Math.max(1, Math.min(5, Math.round(Number(reviewModal.rating) || 5))),
          foodRating: Math.max(1, Math.min(5, Math.round(Number(reviewModal.foodRating) || 5))),
          comment: reviewModal.comment.trim(),
        }),
      });
      setFeedback(lang === 'bn' ? 'রিভিউ আপডেট ও রেটিং রিক্যালকুলেট হয়েছে।' : 'Review updated and restaurant rating recalculated.');
      setReviewModal(null);
      await loadAdmin();
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update review');
    } finally {
      setSavingReview(false);
    }
  };

  const executeConfirmDelete = async () => {
    if (!deleteConfirm) return;
    setDeletingEntity(true);
    setErrorMsg(null);
    try {
      if (deleteConfirm.kind === 'restaurant') {
        await apiFetch(`/api/admin/restaurants/${deleteConfirm.id}`, { method: 'DELETE' });
        await onRestaurantsMutated();
      } else if (deleteConfirm.kind === 'order') {
        await apiFetch(`/api/admin/orders/${deleteConfirm.id}`, { method: 'DELETE' });
      } else if (deleteConfirm.kind === 'user') {
        await apiFetch(`/api/admin/users/${deleteConfirm.id}`, { method: 'DELETE' });
      } else if (deleteConfirm.kind === 'rider') {
        await apiFetch(`/api/admin/riders/${deleteConfirm.id}`, { method: 'DELETE' });
      } else if (deleteConfirm.kind === 'review') {
        await apiFetch(`/api/admin/reviews/${deleteConfirm.id}`, { method: 'DELETE' });
        await onRestaurantsMutated();
      } else if (deleteConfirm.kind === 'coupon') {
        await apiFetch(`/api/admin/coupons/${deleteConfirm.id}`, { method: 'DELETE' });
      } else if (deleteConfirm.kind === 'product') {
        await apiFetch(`/api/admin/products/${deleteConfirm.id}`, { method: 'DELETE' });
        await onRestaurantsMutated();
      }
      setFeedback(`Deleted ${deleteConfirm.kind}: ${deleteConfirm.label}.`);
      setDeleteConfirm(null);
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingEntity(false);
    }
  };

  const handleUpdateRider = async (
    r: RiderRecord,
    patch: Partial<{
      status: string;
      isAvailable: boolean;
      zone: string;
      vehicleType: string;
      currentLat: number;
      currentLng: number;
      assignedArea: {
        areaName?: string;
        areaNameBn?: string;
        lat: number;
        lng: number;
        radiusMeters?: number;
      };
    }>
  ) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<{
        rider: RiderRecord;
        deliveryFinancialConfig?: DeliveryFinancialConfig;
      }>(`/api/admin/riders/${r.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (res.deliveryFinancialConfig) {
        setDeliveryFinancialConfig(mergeDeliveryFinancialConfig(res.deliveryFinancialConfig));
      }
      setFeedback(`Updated rider ${r.fullName}.`);
      await loadAdmin(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update rider');
    }
  };

  const handleSaveDeliveryFinancialConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFinancialConfig(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ deliveryFinancialConfig: DeliveryFinancialConfig }>(
        '/api/admin/delivery-financial-config',
        {
          method: 'PATCH',
          body: JSON.stringify(deliveryFinancialConfig),
        }
      );
      setDeliveryFinancialConfig(mergeDeliveryFinancialConfig(res.deliveryFinancialConfig));
      setFeedback(
        lang === 'bn'
          ? 'ডেলিভারি চার্জ, রাইডার আয় ও কমিশন নীতি সংরক্ষিত হয়েছে!'
          : 'Zone/distance delivery pricing & rider commission rules saved!'
      );
      await loadAdmin(true);
      await onRestaurantsMutated();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save delivery financial config'
      );
    } finally {
      setSavingFinancialConfig(false);
    }
  };

  const handleSettleRiderCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleModalRider) return;
    const amt = Math.round(Number(settleAmount));
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg('Enter a valid positive settlement amount.');
      return;
    }
    setSettlingCommission(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/riders/${encodeURIComponent(settleModalRider.uid)}/settle-commission`, {
        method: 'POST',
        body: JSON.stringify({
          amount: amt,
          method: settleMethod,
          referenceId: settleRef.trim(),
          note: settleNote.trim(),
        }),
      });
      setFeedback(
        lang === 'bn'
          ? `${settleModalRider.fullName}-এর ৳${amt} কমিশন সেটেলমেন্ট রেকর্ড হয়েছে।`
          : `Recorded ৳${amt} commission settlement for ${settleModalRider.fullName}.`
      );
      setSettleModalRider(null);
      setSettleAmount('');
      setSettleRef('');
      setSettleNote('');
      await loadAdmin();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record settlement');
    } finally {
      setSettlingCommission(false);
    }
  };

  const safeRiders = Array.isArray(riders) ? riders : [];
  const safeOrders = Array.isArray(orders) ? orders : [];
  const safeLedger = Array.isArray(ledger) ? ledger : [];
  const safeRestaurants = Array.isArray(restaurants) ? restaurants : [];
  const activeDeliveryOrders = useMemo(
    () =>
      safeOrders.filter(
        (o) => o.status !== 'delivered' && o.status !== 'cancelled' && o.status !== 'rejected'
      ),
    [safeOrders]
  );
  const pendingConfirmationOrders = useMemo(
    () => safeOrders.filter((o) => o.status === 'pending_confirmation'),
    [safeOrders]
  );
  const acceptedOrders = useMemo(
    () => safeOrders.filter((o) => o.status === 'accepted'),
    [safeOrders]
  );
  const rejectedOrders = useMemo(
    () => safeOrders.filter((o) => o.status === 'rejected'),
    [safeOrders]
  );
  const assignableOrders = activeDeliveryOrders;
  const filteredOrders = useMemo(() => {
    const byStatus =
      orderFilter === 'pending_confirmation'
        ? pendingConfirmationOrders
        : orderFilter === 'accepted'
        ? acceptedOrders
        : orderFilter === 'rejected'
        ? rejectedOrders
        : orderFilter === 'active'
        ? activeDeliveryOrders
        : orderFilter === 'closed'
        ? safeOrders.filter(
            (o) => o.status === 'delivered' || o.status === 'cancelled' || o.status === 'rejected'
          )
        : safeOrders;
    if (!orderBarcodeSearch.trim()) return byStatus;
    return byStatus.filter((o) => matchesBarcodeLookup(o, orderBarcodeSearch));
  }, [
    safeOrders,
    orderFilter,
    pendingConfirmationOrders,
    acceptedOrders,
    rejectedOrders,
    activeDeliveryOrders,
    orderBarcodeSearch,
  ]);

  const gmv = safeOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((s, o) => s + o.totalAmount, 0);
  const netCommission = safeLedger.reduce((s, l) => s + l.commissionAmount, 0);
  const pendingCount = safeRestaurants.filter((r) => r.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-[#E21B70]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'bn' ? 'মার্কেটপ্লেসে ফিরুন' : 'Back to Storefront'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sound Notification Chime Control */}
          <button
            type="button"
            onClick={() => {
              const next = !orderSoundEnabled;
              setOrderSoundEnabled(next);
              if (next) {
                void playOrderAlertChime('new_order', { force: true });
                setFeedback(
                  lang === 'bn'
                    ? 'অর্ডার নোটিফিকেশন সাউন্ড চালু হয়েছে (নতুন অর্ডার/আপডেটে বাজবে)।'
                    : 'Order notification sound enabled (chimes on new incoming orders and updates).'
                );
              } else {
                setFeedback(
                  lang === 'bn' ? 'অর্ডার সাউন্ড মিউট করা হয়েছে।' : 'Order sound chime muted.'
                );
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
              orderSoundEnabled
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                : 'bg-neutral-100 text-neutral-600 border-neutral-300 hover:bg-neutral-200'
            }`}
            title={lang === 'bn' ? 'অর্ডার নোটিফিকেশন সাউন্ড কন্ট্রোল' : 'Order sound alert toggle'}
          >
            {orderSoundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
            )}
            <span>
              {orderSoundEnabled
                ? lang === 'bn'
                  ? 'সাউন্ড সক্রিয় 🔔'
                  : 'Sound Active 🔔'
                : lang === 'bn'
                ? 'সাউন্ড মিউট 🔕'
                : 'Sound Muted 🔕'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              void playOrderAlertChime('new_order', { force: true });
              setFeedback(
                lang === 'bn'
                  ? 'অর্ডার সাউন্ড টেস্ট বাজানো হয়েছে!'
                  : 'Order alert chime audio test played successfully!'
              );
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition-colors"
            title={lang === 'bn' ? 'অর্ডার সাউন্ড টেস্ট করুন' : 'Test order notification chime'}
          >
            <Bell className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
            <span>{lang === 'bn' ? 'টেস্ট সাউন্ড' : 'Test Chime'}</span>
          </button>

          {/* Continuous Realtime Sync Indicator */}
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-pink-50 border border-pink-200 text-[#E21B70] text-xs font-semibold"
            title={
              lang === 'bn'
                ? 'ম্যানুয়াল রিলোড ছাড়া প্রতি ৪ সেকেন্ডে স্বয়ংক্রিয়ভাবে নতুন অর্ডার ও স্ট্যাটাস আপডেট হবে।'
                : 'Realtime live sync active. Automatically checks and updates new orders every 4s without manual reload.'
            }
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>{lang === 'bn' ? 'অটো-আপডেট লাইভ' : 'Auto-Sync Live'}</span>
          </div>

          <button
            type="button"
            disabled={downloadingZip}
            onClick={() => void handleDownloadProjectZip()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
          >
            {downloadingZip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{lang === 'bn' ? 'প্রোজেক্ট ZIP ডাউনলোড' : 'Download Project ZIP'}</span>
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#2E3138] text-white text-xs font-semibold">
            <Shield className="w-3.5 h-3.5 text-[#E21B70]" />
            <span>
              {currentUser.role === 'super_admin'
                ? lang === 'bn'
                  ? 'সুপার অ্যাডমিন কন্ট্রোল'
                  : 'Super Admin Control'
                : lang === 'bn'
                ? 'অ্যাডমিন কন্ট্রোল'
                : 'Admin Control'}
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
            className="text-red-700 hover:text-red-950"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 tabular-nums">
        <button
          type="button"
          onClick={() => setTab('finance')}
          className="text-left bg-white rounded-2xl border border-neutral-200 hover:border-[#E21B70] p-4 transition-colors cursor-pointer card-hover-effect"
        >
          <p className="text-xs text-neutral-500 flex items-center justify-between gap-1">
            <span>{lang === 'bn' ? 'মোট GMV' : 'Gross Merchandise Value'}</span>
            <span className="text-[10px] font-bold text-[#E21B70]">→</span>
          </p>
          <p className="text-2xl font-bold text-[#2E3138] mt-1">{formatBdt(gmv, lang)}</p>
        </button>
        <button
          type="button"
          onClick={() => setTab('finance')}
          className="text-left bg-white rounded-2xl border border-neutral-200 hover:border-[#E21B70] p-4 transition-colors cursor-pointer card-hover-effect"
        >
          <p className="text-xs text-neutral-500 flex items-center justify-between gap-1">
            <span>{lang === 'bn' ? 'প্ল্যাটফর্ম কমিশন' : 'Net Commission'}</span>
            <span className="text-[10px] font-bold text-[#E21B70]">→</span>
          </p>
          <p className="text-2xl font-bold text-[#E21B70] mt-1">{formatBdt(netCommission, lang)}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('orders');
            setOrderFilter('active');
          }}
          className="text-left bg-gradient-to-br from-[#FFF0F6] to-white rounded-2xl border border-[#E21B70]/30 hover:border-[#E21B70] p-4 transition-colors cursor-pointer card-hover-effect"
        >
          <p className="text-xs text-[#E21B70] font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{lang === 'bn' ? 'অ্যাক্টিভ ডেলিভারি অর্ডার' : 'Active Delivery Orders'}</span>
          </p>
          <p className="text-2xl font-bold text-[#2E3138] mt-1">{activeDeliveryOrders.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setTab('products')}
          className="text-left bg-white rounded-2xl border border-neutral-200 hover:border-[#E21B70] p-4 transition-colors cursor-pointer card-hover-effect"
        >
          <p className="text-xs text-neutral-500 flex items-center justify-between gap-1">
            <span>{lang === 'bn' ? 'মোট পণ্য (মেনু)' : 'Total Menu Products'}</span>
            <span className="text-[10px] font-bold text-[#E21B70]">→</span>
          </p>
          <p className="text-2xl font-bold text-[#2E3138] mt-1">{products.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setTab('restaurants')}
          className="text-left bg-white rounded-2xl border border-neutral-200 hover:border-amber-500 p-4 transition-colors cursor-pointer card-hover-effect"
        >
          <p className="text-xs text-neutral-500 flex items-center justify-between gap-1">
            <span>{lang === 'bn' ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approvals'}</span>
            <span className="text-[10px] font-bold text-amber-600">→</span>
          </p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</p>
        </button>
        <button
          type="button"
          onClick={() => setTab('riders')}
          className="text-left bg-white rounded-2xl border border-neutral-200 hover:border-[#E21B70] p-4 transition-colors cursor-pointer card-hover-effect"
        >
          <p className="text-xs text-neutral-500 flex items-center justify-between">
            <span>{lang === 'bn' ? 'সক্রিয় রাইডার' : 'Active Riders'}</span>
            <span className="text-[10px] font-bold text-[#E21B70]">
              {lang === 'bn' ? 'লিস্ট ও ট্র্যাক →' : 'List & Track →'}
            </span>
          </p>
          <p className="text-2xl font-bold text-[#2E3138] mt-1">{riders.length}</p>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview' as const, labelBn: 'সিস্টেম কন্ট্রোল ও এক্সপোর্ট', labelEn: 'System Control & Export', icon: Sliders },
          { id: 'frontend' as const, labelBn: 'ফ্রন্টএন্ড কন্ট্রোল', labelEn: 'Frontend Control', icon: LayoutTemplate },
          { id: 'seo' as const, labelBn: 'SEO ও অ্যানালিটিক্স', labelEn: 'SEO & Analytics', icon: Globe },
          { id: 'backend' as const, labelBn: 'ব্যাকএন্ড কন্ট্রোল', labelEn: 'Backend Control', icon: Server },
          { id: 'products' as const, labelBn: 'প্রোডাক্ট আপলোড ও এডিট', labelEn: 'Products & Catalog', icon: Package },
          {
            id: 'restaurants' as const,
            labelBn: `রেস্টুরেন্ট (${restaurantStores.length})`,
            labelEn: `Restaurants (${restaurantStores.length})`,
            icon: Store,
          },
          {
            id: 'shops' as const,
            labelBn: `শপ ম্যানেজমেন্ট (${shopStores.length})`,
            labelEn: `Shops (${shopStores.length})`,
            icon: ShoppingBag,
          },
          {
            id: 'orders' as const,
            labelBn: `অর্ডার ও ডিসপ্যাচ (${activeDeliveryOrders.length})`,
            labelEn: `Orders & Dispatch (${activeDeliveryOrders.length})`,
            icon: RotateCcw,
          },
          {
            id: 'riders' as const,
            labelBn: `রাইডার লিস্ট ও ট্র্যাক (${riders.length})`,
            labelEn: `Riders & Live Track (${riders.length})`,
            icon: Bike,
          },
          {
            id: 'messages' as const,
            labelBn: `সকল প্রতিষ্ঠান যোগাযোগ (${enrichedMessageThreads.reduce((s, t) => s + t.unreadForAdmin, 0)})`,
            labelEn: `Store & Shop Contact (${enrichedMessageThreads.reduce((s, t) => s + t.unreadForAdmin, 0)})`,
            icon: MessageSquare,
          },
          { id: 'finance' as const, labelBn: 'কমিশন ও পেআউট', labelEn: 'Ledger & Pricing', icon: Wallet },
          { id: 'coupons' as const, labelBn: 'অফার ও কুপন', labelEn: 'Offers & Coupons', icon: Tag },
          {
            id: 'users' as const,
            labelBn: `ইউজার ও রোল (${users.length})`,
            labelEn: `Users & Roles (${users.length})`,
            icon: Users,
          },
        ].map((tItem) => {
          const Icon = tItem.icon;
          return (
            <button
              key={tItem.id}
              type="button"
              data-testid={`admin-tab-${tItem.id}`}
              onClick={() => setTab(tItem.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                tab === tItem.id
                  ? 'bg-[#E21B70] text-white border-[#E21B70]'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? tItem.labelBn : tItem.labelEn}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-white border border-neutral-200 flex items-center justify-center text-sm text-neutral-500">
          {lang === 'bn' ? 'অ্যাডমিন সিস্টেম লোড হচ্ছে...' : 'Loading Whole-System Admin Control...'}
        </div>
      ) : tab === 'overview' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Owner's Own Restaurant & Business Card */}
          <div className="lg:col-span-12 bg-gradient-to-r from-[#FFF0F6] via-white to-white rounded-2xl border border-[#E21B70]/25 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#E21B70] text-white text-[10px] font-bold uppercase tracking-wider">
                  {lang === 'bn' ? 'আমার নিজস্ব ব্যবসা' : 'My Own Restaurant Business'}
                </span>
                <span className="text-xs font-semibold text-neutral-600">
                  {myRestaurants.length > 0
                    ? `${myRestaurants.length} ${lang === 'bn' ? 'টি নিজস্ব স্টোর সক্রিয়' : 'own store(s) active'}`
                    : lang === 'bn'
                    ? 'আপনার নিজস্ব রেস্টুরেন্ট খুলুন'
                    : 'Run your own store alongside partners'}
                </span>
              </div>
              <h2 className="font-bold text-base text-[#2E3138]">
                {myRestaurants.length > 0
                  ? lang === 'bn'
                    ? `আমার স্টোর: ${myRestaurants.map((r) => r.nameBn).join(', ')}`
                    : `Your Own Store(s): ${myRestaurants.map((r) => r.name).join(', ')}`
                  : lang === 'bn'
                  ? 'মার্কেটপ্লেসের পাশাপাশি আপনার নিজের রেস্টুরেন্ট চালু করুন ও পণ্য আপলোড করুন'
                  : 'Launch your own restaurant store alongside partners and upload products directly'}
              </h2>
              <p className="text-xs text-neutral-600">
                {lang === 'bn'
                  ? 'আপনি ও আপনার রেস্টুরেন্ট পার্টনাররা আলাদাভাবে নিজেদের পণ্য আপলোড ও এডিট করতে পারবেন, এবং পেমেন্ট/API ইন্টিগ্রেশন নিয়ন্ত্রণ করতে পারবেন।'
                  : 'You and your partner restaurants manage separate products, menus, orders, and Partner API keys independently.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {myRestaurants.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => openCreateProductModal(myRestaurants[0].id)}
                    className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'আমার স্টোরে পণ্য আপলোড' : 'Upload to My Store'}</span>
                  </button>
                  {onOpenVendorStore && (
                    <button
                      type="button"
                      onClick={() => onOpenVendorStore(myRestaurants[0].id)}
                      className="px-4 py-2 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Store className="w-3.5 h-3.5 text-[#E21B70]" />
                      <span>{lang === 'bn' ? 'আমার স্টোর ড্যাশবোর্ড' : 'Open My Store Hub'}</span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={openCreateRestaurantModal}
                  className="px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'আমার নিজস্ব রেস্টুরেন্ট চালু করুন' : 'Launch My Own Restaurant'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('shops')}
                className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] inline-flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? `শপ ম্যানেজমেন্ট (${shopStores.length})`
                    : `Shop Management (${shopStores.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={openCreateShopModal}
                className="px-3.5 py-2 rounded-xl border border-[#E21B70]/35 bg-[#FFF0F6] hover:bg-[#FFE3EE] text-xs font-bold text-[#E21B70] inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'নতুন শপ খুলুন' : 'Launch New Shop'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('users')}
                className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] inline-flex items-center gap-1.5"
              >
                <Bike className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>{lang === 'bn' ? 'লাইভ রাইডার GPS কন্ট্রোল' : 'Live Rider GPS Control'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('backend')}
                className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] inline-flex items-center gap-1.5"
              >
                <CreditCard className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>{lang === 'bn' ? 'পেমেন্ট ও API ইন্টিগ্রেশন' : 'Payment & API Integrations'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('frontend')}
                className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] inline-flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-[#E21B70]" />
                <span>{lang === 'bn' ? 'Google SEO ও সার্চ কনসোল' : 'Google SEO Settings'}</span>
              </button>
            </div>
          </div>

          {/* Global Numeric & Brand Config */}
          <form
            onSubmit={handleSaveGlobalSettings}
            className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn' ? 'গ্লোবাল প্ল্যাটফর্ম সিস্টেম সেটিংস' : 'Global Platform Parameters'}
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Platform Brand Name</label>
                <input
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Default Commission (%)</label>
                <input
                  value={defaultCommissionPct}
                  onChange={(e) => setDefaultCommissionPct(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Default Delivery Fee (৳)</label>
                <input
                  type="number"
                  value={defaultDeliveryFee}
                  onChange={(e) => setDefaultDeliveryFee(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Platform Service Fee (৳)</label>
                <input
                  type="number"
                  value={serviceFee}
                  onChange={(e) => setServiceFee(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Default Minimum Order (৳)</label>
                <input
                  type="number"
                  value={minOrderDefault}
                  onChange={(e) => setMinOrderDefault(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
            >
              {savingSettings ? 'Saving...' : lang === 'bn' ? 'সিস্টেম সেটিংস সেভ করুন' : 'Save System Settings'}
            </button>
          </form>

          {/* Payment Gateways, Couriers & Clean ZIP Export */}
          <div className="lg:col-span-6 space-y-6">
            {currentUser.role === 'super_admin' && (
              <form
                onSubmit={handleUpdateAdminPin}
                className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? 'অ্যাডমিন প্যানেল সিকিউরিটি PIN তৈরি / পরিবর্তন'
                        : 'Admin Panel PIN Create & Security'}
                    </span>
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {adminPinEmails.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setPinAdminEmail(em)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                          pinAdminEmail.trim().toLowerCase() === em
                            ? 'bg-[#FFF0F6] border-[#E21B70] text-[#E21B70]'
                            : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:border-neutral-300'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                {pinMsg && (
                  <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {pinMsg}
                  </p>
                )}
                <div className="text-xs">
                  <label className="block font-semibold text-neutral-700 mb-1">
                    {lang === 'bn' ? 'অ্যাডমিন ইমেইল (PIN Mail)' : 'Admin Email (Create / Update PIN for)'}
                  </label>
                  <input
                    type="email"
                    required
                    value={pinAdminEmail}
                    onChange={(e) => setPinAdminEmail(e.target.value)}
                    placeholder="raqkibrony@gmail.com"
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Current PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      required
                      minLength={4}
                      maxLength={16}
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value)}
                      placeholder="••••"
                      className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">New PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      required
                      minLength={4}
                      maxLength={16}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="4–16 chars"
                      className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Confirm PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      required
                      minLength={4}
                      maxLength={16}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value)}
                      placeholder="Repeat PIN"
                      className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingPin}
                  className="px-4 py-2 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-semibold disabled:opacity-50"
                >
                  {savingPin
                    ? 'Saving...'
                    : lang === 'bn'
                    ? 'PIN সেভ / তৈরি করুন'
                    : 'Create / Update Admin PIN'}
                </button>
              </form>
            )}
            <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
              <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? 'পেমেন্ট গেটওয়ে ও ডেলিভারি কুরিয়ার কন্ট্রোল'
                    : 'Payment Gateways & Pathao Courier Toggles'}
                </span>
              </h2>
              {settings && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    { key: 'pathaoEnabled' as const, label: 'Pathao Courier Dispatch' },
                    { key: 'pathaoSandbox' as const, label: 'Pathao Sandbox Mode' },
                    { key: 'bkashEnabled' as const, label: 'bKash Tokenized Checkout' },
                    { key: 'bkashSandbox' as const, label: 'bKash Sandbox Mode' },
                    { key: 'sslcommerzEnabled' as const, label: 'SSLCommerz Cards/MFS' },
                    { key: 'sslcommerzSandbox' as const, label: 'SSLCommerz Sandbox Mode' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-200"
                    >
                      <span className="font-semibold text-[#2E3138]">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleSetting(item.key, !settings[item.key])}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          settings[item.key]
                            ? 'bg-emerald-600 text-white'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {settings[item.key] ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#2E3138] text-white rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF7EB3]">
                    Portable Source Bundle
                  </p>
                  <h3 className="font-bold text-base mt-0.5">
                    {lang === 'bn'
                      ? 'সম্পূর্ণ প্রোজেক্ট ZIP ডাউনলোড ও অন্য অ্যাকাউন্টে ওপেন'
                      : 'Export Clean Project ZIP (Error-Free)'}
                  </h3>
                  <p className="text-xs text-neutral-300 mt-1">
                    Downloads full TypeScript frontend + Express backend + Drizzle schema without node_modules or secret keys.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingZip}
                  onClick={() => void handleDownloadProjectZip()}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-bold"
                >
                  {downloadingZip ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>Download ZIP</span>
                </button>
              </div>
            </div>
          </div>

          {/* System Audit Logs */}
          <div className="lg:col-span-12 bg-white rounded-2xl border border-neutral-200 p-5 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h2 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#E21B70]" />
                <span>{lang === 'bn' ? 'সিস্টেম অডিট লগ' : 'Live System Audit Trail'}</span>
                <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[11px] font-semibold tabular-nums">
                  {auditLogs.length}
                </span>
              </h2>
              {auditLogs.length > 0 && (
                <div className="flex items-center gap-2">
                  {confirmClearLogs ? (
                    <>
                      <button
                        type="button"
                        data-testid="admin-clear-logs-confirm"
                        disabled={clearingLogs}
                        onClick={handleClearAuditLogs}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60"
                      >
                        {clearingLogs ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {clearingLogs
                            ? lang === 'bn'
                              ? 'ক্লিয়ার হচ্ছে...'
                              : 'Clearing...'
                            : lang === 'bn'
                            ? 'হ্যাঁ, সব লগ মুছুন'
                            : 'Confirm Clear Logs'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={clearingLogs}
                        onClick={() => setConfirmClearLogs(false)}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:bg-neutral-50"
                      >
                        {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="admin-clear-logs-btn"
                      onClick={() => setConfirmClearLogs(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'ডাটাবেস লগ ক্লিয়ার' : 'Clear Database Logs'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-neutral-500">
                {lang === 'bn' ? 'ডাটাবেসে কোনো অডিট লগ নেই।' : 'No admin mutations logged yet.'}
              </p>
            ) : (
              <table className="w-full text-xs text-left tabular-nums">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2">Action</th>
                    <th className="py-2">Target</th>
                    <th className="py-2">Actor</th>
                    <th className="py-2">Details</th>
                    <th className="py-2 text-right">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.slice(0, 15).map((log) => (
                    <tr key={log.id} className="border-b border-neutral-100">
                      <td className="py-2 font-bold uppercase text-[#E21B70]">{log.action}</td>
                      <td className="py-2 text-neutral-700">
                        {log.targetType} #{log.targetId}
                      </td>
                      <td className="py-2 text-neutral-500">{log.actorUid}</td>
                      <td className="py-2 text-neutral-600 max-w-md truncate">{log.details}</td>
                      <td className="py-2 text-right text-neutral-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : tab === 'backend' ? (
        <div className="space-y-6">
          {/* Header Banner */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-base text-[#2E3138] flex items-center gap-2">
                <Server className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? 'ব্যাকএন্ড, ডাটাবেস ও সার্ভার কন্ট্রোল সেন্টার'
                    : 'Backend, Database & Server Control Center'}
                </span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                {lang === 'bn'
                  ? 'সরাসরি PostgreSQL/Supabase হেলথ, API ইন্টিগ্রেশন, পেমেন্ট গেটওয়ে মোড, নোটিফিকেশন ব্রডকাস্ট ও ডাটাবেস ব্যাকআপ নিয়ন্ত্রণ করুন।'
                  : 'Inspect live PostgreSQL/Supabase health, API integrations, server fee rules, notification broadcasts, and database backups.'}
              </p>
            </div>
            <button
              type="button"
              onClick={loadBackendStatus}
              disabled={loadingBackend}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-300 hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBackend ? 'animate-spin' : ''}`} />
              <span>{lang === 'bn' ? 'হেলথ চেক রিফ্রেশ' : 'Refresh DB Health'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Database & Runtime Inspector */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#E21B70]" />
                  <span>
                    {lang === 'bn'
                      ? 'ডাটাবেস কানেকশন ও টেবিল রেকর্ডস'
                      : 'PostgreSQL / Supabase Runtime & Table Counts'}
                  </span>
                </h3>
                {backendStatus && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold tabular-nums">
                    Connected · {backendStatus.latencyMs}ms
                  </span>
                )}
              </div>

              {loadingBackend && !backendStatus ? (
                <div className="py-8 text-center text-xs text-neutral-500">
                  Running live backend diagnostics...
                </div>
              ) : backendStatus ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                      <p className="text-[11px] text-neutral-500">Runtime Engine</p>
                      <p className="font-bold text-[#2E3138] mt-0.5">
                        {backendStatus.runtime === 'vercel-serverless'
                          ? 'Vercel Serverless'
                          : 'Node.js Express'}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                      <p className="text-[11px] text-neutral-500">DB Driver</p>
                      <p className="font-bold text-[#2E3138] mt-0.5">
                        {backendStatus.databaseProvider === 'supabase-or-external-url'
                          ? 'Supabase / External PG'
                          : backendStatus.databaseProvider === 'cloudsql-pg'
                          ? 'Cloud SQL PG'
                          : 'Local Postgres'}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                      <p className="text-[11px] text-neutral-500">SSL Mode</p>
                      <p className="font-bold text-[#2E3138] mt-0.5">
                        {backendStatus.sslActive ? 'TLS / SSL Active' : 'Private Socket'}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                      <p className="text-[11px] text-neutral-500">Checked At</p>
                      <p className="font-bold text-[#2E3138] mt-0.5 tabular-nums">
                        {new Date(backendStatus.checkedAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 text-xs tabular-nums pt-1">
                    {[
                      { label: 'Users', count: backendStatus.tableCounts.users },
                      { label: 'Restaurants', count: backendStatus.tableCounts.restaurants },
                      { label: 'Menu Items', count: backendStatus.tableCounts.foodItems },
                      { label: 'Orders', count: backendStatus.tableCounts.orders },
                      { label: 'Riders', count: backendStatus.tableCounts.riders },
                      { label: 'Coupons', count: backendStatus.tableCounts.coupons },
                      { label: 'Notifications', count: backendStatus.tableCounts.notifications },
                      { label: 'Ledger', count: backendStatus.tableCounts.commissionLedger },
                      { label: 'Audit Logs', count: backendStatus.tableCounts.auditLogs },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="p-2.5 rounded-xl border border-neutral-200 bg-white text-center"
                      >
                        <p className="text-base font-bold text-[#2E3138]">{row.count}</p>
                        <p className="text-[11px] text-neutral-500">{row.label}</p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-neutral-500">Could not load backend runtime metrics.</p>
              )}
            </div>

            {/* Env Integration Readiness Matrix */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
              <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? 'API ও এনভায়রনমেন্ট কনফিগ স্ট্যাটাস'
                    : 'Server Environment Readiness'}
                </span>
              </h3>
              <p className="text-[11px] text-neutral-500">
                Secret values remain hidden on the server; only connection readiness is shown.
              </p>

              {backendStatus && (
                <div className="space-y-2 text-xs">
                  {[
                    {
                      label: 'PostgreSQL / Supabase Connection',
                      ready: backendStatus.integrations.databaseConfigured,
                      fallbackText: 'Not Configured',
                    },
                    {
                      label: 'Supabase Auth (Google OAuth & JWT)',
                      ready: backendStatus.integrations.supabaseAuthConfigured,
                      fallbackText: 'Client Verify Mode',
                    },
                    {
                      label: 'Google Maps Platform API Key',
                      ready: backendStatus.integrations.googleMapsConfigured,
                      fallbackText: 'Interactive Fallback Map',
                    },
                    {
                      label: 'bKash Live Merchant Credentials',
                      ready: backendStatus.integrations.bkashLiveConfigured,
                      fallbackText: 'Sandbox Simulation',
                    },
                    {
                      label: 'SSLCommerz Live Store Credentials',
                      ready: backendStatus.integrations.sslcommerzLiveConfigured,
                      fallbackText: 'Sandbox Simulation',
                    },
                    {
                      label: 'Pathao Courier API Credentials',
                      ready: backendStatus.integrations.pathaoLiveConfigured,
                      fallbackText: 'Sandbox Simulation',
                    },
                    {
                      label: 'Order Invoice Email (Gmail SMTP / Resend)',
                      ready: Boolean(backendStatus.integrations.emailConfigured),
                      fallbackText: 'Tracking Inbox Only',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-200"
                    >
                      <span className="font-medium text-[#2E3138]">{item.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          item.ready
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {item.ready ? 'Configured' : item.fallbackText}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Server Notification Broadcast Engine */}
            <form
              onSubmit={handleSendBroadcast}
              className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
            >
              <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? 'সার্ভার নোটিফিকেশন ব্রডকাস্ট'
                    : 'Server Broadcast Notification Engine'}
                </span>
              </h3>
              <p className="text-xs text-neutral-500">
                Push live notifications directly to customer, vendor, rider, or all accounts via the backend.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Target Audience</label>
                  <select
                    value={broadcastTarget}
                    onChange={(e) =>
                      setBroadcastTarget(
                        e.target.value as 'all' | 'customer' | 'restaurant_owner' | 'rider' | 'admin'
                      )
                    }
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white"
                  >
                    <option value="all">All Users (Global Broadcast)</option>
                    <option value="customer">Customers Only</option>
                    <option value="restaurant_owner">Restaurant Partners</option>
                    <option value="rider">Delivery Riders</option>
                    <option value="admin">Admins</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Notification Type</label>
                  <select
                    value={broadcastType}
                    onChange={(e) =>
                      setBroadcastType(e.target.value as 'system' | 'promo' | 'order')
                    }
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white"
                  >
                    <option value="system">System Alert</option>
                    <option value="promo">Promo Offer</option>
                    <option value="order">Dispatch Notice</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-neutral-700 mb-1">Title</label>
                  <input
                    required
                    minLength={3}
                    maxLength={120}
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="e.g. Eid Flash Free Delivery Tonight!"
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-neutral-700 mb-1">Message</label>
                  <textarea
                    required
                    rows={2}
                    minLength={5}
                    maxLength={500}
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder="Message stored in PostgreSQL notifications table..."
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={sendingBroadcast}
                className="px-5 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
              >
                {sendingBroadcast
                  ? 'Sending...'
                  : lang === 'bn'
                  ? 'ব্রডকাস্ট পাঠান'
                  : 'Send Server Broadcast'}
              </button>
            </form>

            {/* Gmail SMTP / Custom SMTP / Resend Order Invoice Email Delivery */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#E21B70]" />
                  <span>
                    {lang === 'bn'
                      ? 'অর্ডার ইনভয়েস ইমেইল ডেলিভারি (Gmail SMTP / Resend)'
                      : 'Order Invoice Email Setup (Gmail SMTP / Resend)'}
                  </span>
                </h3>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    emailSettings?.configured
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {emailSettings?.configured
                    ? `Live (${emailSettings.activeProvider.toUpperCase()})`
                    : 'Not Configured'}
                </span>
              </div>
              <p className="text-xs text-neutral-500">
                {lang === 'bn'
                  ? 'কাস্টমারদের Gmail/ইমেইলে স্বয়ংক্রিয়ভাবে অর্ডার ইনভয়েস (INV-) ও লাইভ আপডেট পাঠাতে আপনার Gmail + App Password অথবা Resend API Key যুক্ত করুন।'
                  : 'Connect a Gmail + Google App Password (recommended) or Resend API key so every order sends a real itemized invoice (INV-) directly to customer Gmail inboxes.'}
              </p>

              {emailProviderMode === 'gmail' && (
                <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-2.5 text-[11px] text-blue-900 leading-relaxed">
                  <strong>{lang === 'bn' ? 'Gmail App Password গাইড:' : 'Gmail App Password Guide:'}</strong>{' '}
                  {lang === 'bn'
                    ? 'Google Account → Security → 2-Step Verification চালু করে App Passwords থেকে ১৬-অক্ষরের পাসওয়ার্ড তৈরি করে এখানে দিন (স্পেস থাকলেও অটো-ঠিক হবে)। কাস্টমারের সব অর্ডার আপডেট (Confirmed, Preparing, Rider Assigned, On the way, Delivered, Cancelled) স্বয়ংক্রিয়ভাবে তাদের মেইলে যাবে।'
                    : 'Enable Google 2-Step Verification → Security → App Passwords to generate a 16-character password (spaces are stripped automatically). All customer order updates & invoices will automatically send.'}
                </div>
              )}

              {emailProviderMode === 'resend' && (
                <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-2.5 text-[11px] text-blue-900 leading-relaxed">
                  <strong>{lang === 'bn' ? 'Resend API গাইড:' : 'Resend API Guide:'}</strong>{' '}
                  {lang === 'bn'
                    ? 'কাস্টম ডোমেইন ভেরিফাই না থাকলে From Address হিসেবে Foodron BD <onboarding@resend.dev> রাখুন (ফ্রি প্ল্যানে শুধু আপনার Resend অ্যাকাউন্ট ইমেইলে টেস্ট যাবে, সব কাস্টমারের কাছে পাঠাতে একটি ডোমেইন ভেরিফাই করুন)।'
                    : 'Use Foodron BD <onboarding@resend.dev> if no custom domain is verified yet (note: Resend sandbox only sends to your own Resend account email until you verify a domain).'}
                </div>
              )}

              <form onSubmit={handleSaveEmailSettings} className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'gmail', label: 'Gmail SMTP' },
                      { id: 'smtp', label: 'Custom SMTP' },
                      { id: 'resend', label: 'Resend API' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setEmailProviderMode(opt.id);
                        if (opt.id === 'gmail') {
                          setEmailSmtpHost('smtp.gmail.com');
                          setEmailSmtpPort('465');
                          setEmailSmtpSecure(true);
                          if (emailFromAddress.includes('onboarding@resend.dev')) {
                            setEmailFromAddress('');
                          }
                        } else if (opt.id === 'resend') {
                          if (
                            !emailFromAddress ||
                            emailFromAddress.toLowerCase().includes('@foodora.bd') ||
                            emailFromAddress.toLowerCase().includes('@foodronbd.com')
                          ) {
                            setEmailFromAddress('Foodron BD <onboarding@resend.dev>');
                          }
                        }
                      }}
                      className={`py-2 px-2.5 rounded-lg border font-bold transition-colors ${
                        emailProviderMode === opt.id
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                          : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {emailProviderMode === 'resend' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-neutral-700 mb-1">
                        Resend API Key {emailSettings?.hasResendKey ? `(${emailSettings.resendKeyPreview})` : ''}
                      </label>
                      <input
                        type="password"
                        value={emailResendKey}
                        onChange={(e) => setEmailResendKey(e.target.value)}
                        placeholder={emailSettings?.hasResendKey ? 'Leave blank to keep saved key' : 're_xxxxxxxxx'}
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-neutral-700 mb-1">From Address</label>
                      <input
                        value={emailFromAddress}
                        onChange={(e) => setEmailFromAddress(e.target.value)}
                        placeholder="Foodron BD <onboarding@resend.dev>"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {emailProviderMode === 'smtp' && (
                      <>
                        <div>
                          <label className="block font-semibold text-neutral-700 mb-1">SMTP Host</label>
                          <input
                            value={emailSmtpHost}
                            onChange={(e) => setEmailSmtpHost(e.target.value)}
                            placeholder="smtp.example.com"
                            className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-neutral-700 mb-1">Port</label>
                          <input
                            type="number"
                            value={emailSmtpPort}
                            onChange={(e) => {
                              setEmailSmtpPort(e.target.value);
                              setEmailSmtpSecure(e.target.value === '465');
                            }}
                            placeholder="465"
                            className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                          />
                        </div>
                      </>
                    )}
                    <div>
                      <label className="block font-semibold text-neutral-700 mb-1">
                        {emailProviderMode === 'gmail' ? 'Gmail Address' : 'SMTP Username'}
                      </label>
                      <input
                        type="email"
                        value={emailSmtpUser}
                        onChange={(e) => setEmailSmtpUser(e.target.value)}
                        placeholder="your-store@gmail.com"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-700 mb-1">
                        {emailProviderMode === 'gmail' ? 'Gmail App Password' : 'SMTP Password'}
                        {emailSettings?.hasSmtpPass ? ` (${emailSettings.smtpPassPreview})` : ''}
                      </label>
                      <input
                        type="password"
                        value={emailSmtpPass}
                        onChange={(e) => setEmailSmtpPass(e.target.value)}
                        placeholder={
                          emailSettings?.hasSmtpPass
                            ? 'Leave blank to keep saved password'
                            : '16-char Google App Password'
                        }
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-neutral-700 mb-1">
                        Sender Name &amp; Email (Optional)
                      </label>
                      <input
                        value={emailFromAddress}
                        onChange={(e) => setEmailFromAddress(e.target.value)}
                        placeholder={`Foodron BD <${emailSmtpUser || 'orders@foodronbd.com'}>`}
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    {lang === 'bn'
                      ? 'অ্যাডমিন / স্টোর অর্ডার অ্যালার্ট ইমেইল (নতুন অর্ডার ও আপডেট)'
                      : 'Admin / Owner Order Alert Email (Receives New Orders & Updates)'}
                  </label>
                  <input
                    type="email"
                    value={emailNotifyEmail}
                    onChange={(e) => setEmailNotifyEmail(e.target.value)}
                    placeholder={PRIMARY_SUPER_ADMIN_EMAIL}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingEmailSettings}
                    className="px-4 py-2 rounded-xl bg-[#2E3138] hover:bg-black text-white font-semibold disabled:opacity-50"
                  >
                    {savingEmailSettings
                      ? 'Saving & Verifying...'
                      : emailProviderMode === 'resend'
                      ? lang === 'bn'
                        ? 'সেভ ও Resend যাচাই করুন'
                        : 'Save & Verify Resend'
                      : lang === 'bn'
                      ? 'সেভ ও SMTP যাচাই করুন'
                      : 'Save & Verify SMTP'}
                  </button>
                  <button
                    type="button"
                    disabled={verifyingEmail}
                    onClick={handleVerifySmtp}
                    className="px-3.5 py-2 rounded-xl border border-neutral-300 hover:border-[#2E3138] text-neutral-700 font-semibold disabled:opacity-50"
                  >
                    {verifyingEmail ? 'Checking...' : 'Test Connection'}
                  </button>
                </div>
              </form>

              {emailVerifyStatus && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs font-medium border ${
                    emailVerifyStatus.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {emailVerifyStatus.message}
                </div>
              )}

              {!emailSettings?.configured && (
                <div className="rounded-lg px-3 py-2 text-[11px] font-medium border bg-amber-50 border-amber-200 text-amber-900">
                  {lang === 'bn'
                    ? 'লাইভ Gmail ডেলিভারির জন্য আপনার Gmail এবং ১৬-অক্ষরের Google App Password দিয়ে Save & Verify SMTP চাপুন। এখন টেস্ট পাঠালে নিচের Delivery Logs-এ সেভ হবে।'
                    : 'SMTP/Resend credentials are not saved yet. Save Gmail + 16-char Google App Password above for real inbox delivery; otherwise test emails are recorded in Delivery Logs below.'}
                </div>
              )}

              {testEmailRecipient.toLowerCase().includes('@gmial.com') && (
                <div className="rounded-lg px-3 py-2 text-[11px] font-medium border bg-amber-50 border-amber-200 text-amber-900 flex items-center justify-between gap-2">
                  <span>
                    {lang === 'bn'
                      ? 'ডোমেইন টাইপো ধরা পড়েছে: @gmial.com সম্ভবত @gmail.com হবে।'
                      : 'Possible email typo detected: @gmial.com should usually be @gmail.com.'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTestEmailRecipient((prev) => prev.replace(/@gmial\.com/gi, '@gmail.com'))
                    }
                    className="px-2 py-1 rounded bg-amber-900 text-white font-semibold shrink-0 hover:bg-black"
                  >
                    Fix to @gmail.com
                  </button>
                </div>
              )}

              <form onSubmit={(e) => handleSendTestEmail(e)} className="pt-2 border-t border-neutral-100 flex gap-2 text-xs">
                <input
                  type="email"
                  required
                  value={testEmailRecipient}
                  onChange={(e) => setTestEmailRecipient(e.target.value)}
                  placeholder="raqkibrony@gmail.com"
                  className="flex-1 min-w-0 px-3 py-2 border border-neutral-200 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={testingEmail}
                  className="px-3.5 py-2 rounded-lg border border-[#E21B70] text-[#E21B70] hover:bg-[#FFF0F6] font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{testingEmail ? 'Sending...' : 'Send Test Email'}</span>
                </button>
              </form>
            </div>

            {/* Interactive Order Update Email Templates & Live Delivery Logs */}
            <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                      <LayoutTemplate className="w-4 h-4 text-[#E21B70]" />
                      <span>
                        {lang === 'bn'
                          ? 'অর্ডার আপডেট ইমেইল টেমপ্লেট (কাস্টমার মেইল প্রিভিউ)'
                          : 'Role-Based Order Email Templates (Customer, Owner, Rider, Admin)'}
                      </span>
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {lang === 'bn'
                        ? 'প্রতিটি টেমপ্লেটে প্রাপকের ভূমিকা (Customer / Restaurant Owner / Rider / Admin) এবং Dear নাম সহ প্রিভিউ:'
                        : 'Clear recipient role headers & personalized "Dear [Name]" greetings for Customer, Restaurant Owner, Rider & Admin:'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={testingEmail || !testEmailRecipient.trim()}
                    onClick={(e) => handleSendTestEmail(e, previewTemplateStatus)}
                    className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Send className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'এই টেমপ্লেট টেস্ট পাঠান' : 'Send Selected Template Test'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ROLE_EMAIL_TEMPLATE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`email-template-preset-${preset.id}`}
                      onClick={() => setPreviewTemplateStatus(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors inline-flex items-center gap-1.5 ${
                        previewTemplateStatus === preset.id
                          ? 'bg-[#2E3138] text-white border-[#2E3138]'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: preset.badgeColor }}
                      />
                      <span>{lang === 'bn' ? preset.titleBn : preset.titleEn}</span>
                    </button>
                  ))}
                </div>

                {(() => {
                  const activePreset =
                    ROLE_EMAIL_TEMPLATE_PRESETS.find((p) => p.id === previewTemplateStatus) ||
                    ROLE_EMAIL_TEMPLATE_PRESETS[0];
                  const preview = getOrderEmailTemplatePreview(
                    previewTemplateStatus,
                    typeof window !== 'undefined' ? window.location.origin : 'https://foodora.bd',
                    testEmailRecipient || PRIMARY_SUPER_ADMIN_EMAIL
                  );
                  return (
                    <div className="rounded-xl border border-neutral-200 overflow-hidden bg-neutral-50">
                      <div className="px-3 py-2 bg-neutral-100 border-b border-neutral-200 text-[11px] text-neutral-700 flex items-center justify-between gap-2">
                        <span className="truncate">
                          <strong>Subject:</strong> {preview.subject}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
                          style={{ backgroundColor: activePreset.badgeColor }}
                        >
                          {lang === 'bn'
                            ? `প্রাপক: ${activePreset.roleLabelBn}`
                            : `To: ${activePreset.roleLabelEn}`}
                        </span>
                      </div>
                      <iframe
                        title="Order Email Template Preview"
                        srcDoc={preview.html}
                        sandbox=""
                        className="w-full h-[340px] bg-white border-0"
                      />
                    </div>
                  );
                })()}
              </div>

              <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#E21B70]" />
                    <span>
                      {lang === 'bn' ? 'ইমেইল ডেলিভারি লগ ও রিসেন্ড' : 'Order Email Logs & Resend'}
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => loadBackendStatus()}
                    className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-neutral-600"
                    title="Refresh email logs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {emailLogs.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-8 text-center">
                    {lang === 'bn'
                      ? 'এখনো কোনো অর্ডার ইমেইল লগ নেই।'
                      : 'No order email logs recorded yet.'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[410px] overflow-y-auto pr-1">
                    {emailLogs.map((log) => {
                      const isSent = log.providerStatus === 'sent';
                      const role = resolveEmailLogRecipientRole(log.statusEvent, log.subject);
                      const rolePill =
                        role === 'admin'
                          ? { label: 'Admin', cls: 'bg-neutral-900 text-white' }
                          : role === 'restaurant'
                          ? { label: 'Restaurant Owner', cls: 'bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/30' }
                          : role === 'rider'
                          ? { label: 'Rider', cls: 'bg-blue-50 text-blue-700 border border-blue-200' }
                          : { label: 'Customer', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' };
                      return (
                        <div
                          key={log.id}
                          className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-50/70 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${rolePill.cls}`}>
                                {rolePill.label}
                              </span>
                              <span className="font-bold text-[#2E3138] truncate">
                                {log.orderNumber} · {log.statusEvent}
                              </span>
                            </div>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                isSent
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isSent ? `Sent (${log.deliveryProvider})` : log.providerStatus}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-600 truncate">To: {log.recipientEmail}</p>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[10px] text-neutral-400">
                              {new Date(log.sentAt).toLocaleString()}
                            </span>
                            <button
                              type="button"
                              disabled={resendingLogId === log.id}
                              onClick={() => handleResendEmailLog(log.id)}
                              className="px-2 py-0.5 rounded border border-neutral-300 hover:border-[#E21B70] text-[10px] font-bold text-neutral-700 hover:text-[#E21B70] disabled:opacity-50"
                            >
                              {resendingLogId === log.id ? 'Sending...' : 'Resend'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Gateway Modes + Extensible Payment API Integrations */}
            <div className="lg:col-span-12 bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? 'এক্সটেনসিবল পেমেন্ট গেটওয়ে API ইন্টিগ্রেশন (bKash, Nagad, SSLCommerz ও ভবিষ্যতের গেটওয়ে)'
                        : 'Payment Gateway API Integrations (bKash, Nagad, SSLCommerz & Future Gateways)'}
                    </span>
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {lang === 'bn'
                      ? 'এখানে বিকাশ, নগদ, SSLCommerz বা ভবিষ্যতে Rocket, Upay, ShurjoPay, Stripe-এর API Key যুক্ত ও পরিচালনা করুন। সক্রিয় গেটওয়ে চেকআউটে দেখা যাবে।'
                      : 'Configure Merchant IDs, API Keys, Endpoints, Sandbox/Live modes, or add future bKash-style MFS/Card gateways. API secrets stay encrypted server-side.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openAddFutureGatewayModal({
                        code: 'rocket',
                        name: 'DBBL Rocket',
                        nameBn: 'রকেট (Rocket)',
                        providerType: 'mfs',
                        apiBaseUrl: 'https://api.rocket.com.bd/v1',
                        instructions: 'Pay securely via DBBL Rocket MFS wallet.',
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700"
                  >
                    + Rocket Preset
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openAddFutureGatewayModal({
                        code: 'upay',
                        name: 'Upay MFS',
                        nameBn: 'উপায় (Upay)',
                        providerType: 'mfs',
                        apiBaseUrl: 'https://api.upaybd.com/v1',
                        instructions: 'Instant MFS checkout with Upay.',
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700"
                  >
                    + Upay Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddFutureGatewayModal()}
                    className="px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'নতুন পেমেন্ট গেটওয়ে যুক্ত করুন' : 'Add Future Payment Gateway'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {paymentGateways.map((gw) => {
                  const testRes = gatewayTestResults[gw.code];
                  const isBuiltin = ['bkash', 'nagad', 'sslcommerz', 'cod'].includes(gw.code);
                  return (
                    <div
                      key={gw.code}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        gw.isActive ? 'border-neutral-200 bg-white' : 'border-neutral-200 bg-neutral-50 opacity-80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm text-[#2E3138]">
                              {lang === 'bn' ? gw.nameBn : gw.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 font-mono-nums text-[10px] uppercase">
                              {gw.code}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px] uppercase">
                              {gw.providerType}
                            </span>
                            {gw.code !== 'cod' && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  gw.mode === 'live'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {gw.mode}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            {gw.isConfigured
                              ? `Merchant: ${gw.merchantId || 'Env Configured'} · Key: ${gw.apiKeyPreview || 'Ready'}`
                              : 'Sandbox ready · Add API keys to enable live production transactions'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleGatewayActive(gw)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                            gw.isActive
                              ? 'bg-emerald-600 text-white'
                              : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          {gw.isActive ? 'ACTIVE' : 'DISABLED'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-neutral-50 border border-neutral-200 text-[11px]">
                        <span className="truncate font-mono-nums text-neutral-600">
                          Webhook: {gw.webhookUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(gw.webhookUrl);
                            setCopiedWebhookCode(gw.code);
                            setTimeout(() => setCopiedWebhookCode(null), 1500);
                          }}
                          className="shrink-0 text-[#E21B70] font-semibold inline-flex items-center gap-1"
                        >
                          {copiedWebhookCode === gw.code ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      {testRes && (
                        <p
                          className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
                            testRes.ok
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-red-50 border-red-200 text-red-700'
                          }`}
                        >
                          {testRes.message}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => openEditGatewayModal(gw)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'API কনফিগার করুন' : 'Configure API'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={testingGatewayCode === gw.code}
                          onClick={() => handleTestGateway(gw.code)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-emerald-500 font-semibold text-neutral-700 disabled:opacity-50"
                        >
                          {testingGatewayCode === gw.code ? 'Testing...' : 'Test Config'}
                        </button>
                        {!isBuiltin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteGateway(gw.code)}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* AI Help Multi-API Providers (Gemini, ChatGPT/OpenAI, Groq, DeepSeek, Claude & Custom) */}
            <div className="lg:col-span-12 bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? 'AI হেল্প API ইন্টিগ্রেশন (Foodron AI, OpenRouter, Gemini, ChatGPT ও কাস্টম)'
                        : 'AI Help API Integrations (Foodron Own AI, OpenRouter, Gemini, ChatGPT & Custom)'}
                    </span>
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {lang === 'bn'
                      ? 'বিল্ট-ইন Foodron Own AI ছাড়াও OpenRouter (Gemma 4), Gemini, ChatGPT, Groq বা কাস্টম AI API যোগ করুন।'
                      : 'Keep built-in Foodron Own AI or connect OpenRouter (Gemma 4), Google Gemini, ChatGPT (OpenAI), Groq, DeepSeek, Claude, or custom OpenAI-compatible APIs.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {AI_PROVIDER_PRESETS.map((preset) => (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => openAddAiProviderModal(preset)}
                      className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700"
                    >
                      + {preset.name.split(' ')[0]}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => openAddAiProviderModal()}
                    className="px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'নতুন AI API যোগ করুন' : 'Add Custom AI API'}</span>
                  </button>
                </div>
              </div>

              {(() => {
                const nvidiaCard = aiProviders.find((p) => p.code === 'nvidia');
                const nvidiaTest = aiTestResults['nvidia'];
                return (
                  <form
                    onSubmit={handleQuickSaveAndTestNvidia}
                    data-testid="quick-nvidia-setup"
                    className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                          {lang === 'bn'
                            ? '১-ক্লিক NVIDIA NIM AI সেটআপ'
                            : '1-Step Quick NVIDIA NIM Setup'}
                        </p>
                        <h4 className="font-bold text-sm text-[#2E3138]">
                          {lang === 'bn'
                            ? 'NVIDIA API Key দিন এবং সাথে সাথে চালু করুন (Endpoint অটো-সেট)'
                            : 'Paste NVIDIA API Key & Save (Auto-configured for integrate.api.nvidia.com)'}
                        </h4>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                          nvidiaCard?.hasApiKey
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-emerald-200 text-emerald-800'
                        }`}
                      >
                        {nvidiaCard?.hasApiKey
                          ? `Key Saved (${nvidiaCard.apiKeyPreview || 'Ready'})`
                          : lang === 'bn'
                          ? 'Key যোগ করা হয়নি'
                          : 'Needs API Key'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-5">
                        <label className="block font-semibold text-neutral-700 mb-1">
                          {lang === 'bn' ? 'NVIDIA API Key (nvapi-...)' : 'NVIDIA API Key (nvapi-...)'}
                        </label>
                        <div className="relative">
                          <input
                            type={showAiApiKey ? 'text' : 'password'}
                            data-testid="quick-nvidia-key-input"
                            value={quickNvidiaApiKey}
                            onChange={(e) => setQuickNvidiaApiKey(e.target.value)}
                            placeholder={
                              nvidiaCard?.hasApiKey
                                ? `Saved (${nvidiaCard.apiKeyPreview}) — paste new key to replace`
                                : 'nvapi-... (from build.nvidia.com)'
                            }
                            className="w-full pr-9 pl-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-mono-nums"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAiApiKey((v) => !v)}
                            aria-label={showAiApiKey ? 'Hide API key' : 'Show API key'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                          >
                            {showAiApiKey ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-4">
                        <label className="block font-semibold text-neutral-700 mb-1">
                          {lang === 'bn' ? 'NVIDIA মডেল বাছুন' : 'NVIDIA Model'}
                        </label>
                        <select
                          data-testid="quick-nvidia-model-select"
                          value={quickNvidiaModel}
                          onChange={(e) => setQuickNvidiaModel(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                        >
                          <option value="nvidia/nemotron-3.5-lightning-30b-a3b">
                            nvidia/nemotron-3.5-lightning-30b-a3b (Recommended)
                          </option>
                          <option value="nvidia/nemotron-3.5-bolt-e4b">
                            nvidia/nemotron-3.5-bolt-e4b (Ultra Fast)
                          </option>
                          <option value="nvidia/nemotron-3.5-super-vl-120b-a12b">
                            nvidia/nemotron-3.5-super-vl-120b-a12b
                          </option>
                          <option value="nvidia/nemotron-3-ultra-550b-a55b">
                            nvidia/nemotron-3-ultra-550b-a55b
                          </option>
                          <option value="google/gemma-3-12b-it">
                            google/gemma-3-12b-it
                          </option>
                          <option value="mistralai/mistral-large-4-1t-a52b">
                            mistralai/mistral-large-4-1t-a52b
                          </option>
                        </select>
                      </div>

                      <div className="sm:col-span-3 flex items-center gap-2">
                        <button
                          type="submit"
                          data-testid="quick-nvidia-save-test-btn"
                          disabled={savingQuickNvidia}
                          className="w-full px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                        >
                          {savingQuickNvidia
                            ? lang === 'bn'
                              ? 'সেভ ও টেস্ট হচ্ছে...'
                              : 'Saving & Testing...'
                            : lang === 'bn'
                            ? 'সেভ ও টেস্ট করুন'
                            : 'Save & Test NVIDIA API'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 font-semibold text-neutral-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quickNvidiaMakeDefault}
                          onChange={(e) => setQuickNvidiaMakeDefault(e.target.checked)}
                          className="accent-emerald-600"
                        />
                        <span>
                          {lang === 'bn'
                            ? 'NVIDIA কে ডিফল্ট AI হিসেবে সেট করুন'
                            : 'Set NVIDIA NIM as Default AI Assistant'}
                        </span>
                      </label>
                      {nvidiaTest && (
                        <span
                          data-testid="quick-nvidia-test-status"
                          className={`px-2.5 py-1 rounded-lg border font-semibold ${
                            nvidiaTest.ok
                              ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                              : 'bg-red-50 border-red-200 text-red-700'
                          }`}
                        >
                          {nvidiaTest.message}
                        </span>
                      )}
                    </div>
                  </form>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {aiProviders.map((provider) => {
                  const testRes = aiTestResults[provider.code];
                  return (
                    <div
                      key={provider.code}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        provider.isActive
                          ? 'border-neutral-200 bg-white'
                          : 'border-neutral-200 bg-neutral-50 opacity-80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Bot className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                            <span className="font-bold text-sm text-[#2E3138] truncate">
                              {provider.name}
                            </span>
                            {provider.isDefault && (
                              <span className="px-1.5 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] text-[10px] font-bold uppercase">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-neutral-600 mt-0.5 font-mono-nums truncate">
                            {provider.providerType} · {provider.model}
                          </p>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            {provider.providerType === 'foodora'
                              ? provider.apiKeyPreview || 'Built-in Foodron AI Ready'
                              : provider.providerType === 'pollinations'
                              ? 'Free Keyless AI Ready'
                              : provider.providerType === 'gemini'
                              ? provider.isConfigured
                                ? 'Server Env Key Ready'
                                : 'Set GEMINI_API_KEY in Secrets'
                              : provider.hasApiKey
                              ? `API Key: ${provider.apiKeyPreview}`
                              : provider.providerType === 'openrouter'
                              ? 'Add OpenRouter API key or set OPENROUTER_API_KEY'
                              : 'No API key added yet'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleAiProviderActive(provider)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                            provider.isActive
                              ? 'bg-emerald-600 text-white'
                              : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          {provider.isActive ? 'ACTIVE' : 'OFF'}
                        </button>
                      </div>

                      {testRes && (
                        <p
                          className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
                            testRes.ok
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-red-50 border-red-200 text-red-700'
                          }`}
                        >
                          {testRes.message}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => openEditAiProviderModal(provider)}
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'কনফিগার' : 'Configure'}</span>
                        </button>
                        {!provider.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultAiProvider(provider)}
                            className="px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] font-semibold text-neutral-700"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={testingAiCode === provider.code}
                          onClick={() => handleTestAiProvider(provider.code)}
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-emerald-500 font-semibold text-neutral-700 disabled:opacity-50"
                        >
                          {testingAiCode === provider.code ? 'Testing...' : 'Test'}
                        </button>
                        {provider.code !== 'gemini' && provider.code !== 'foodora' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAiProvider(provider.code)}
                            className="px-2 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Courier & Gateway Quick Switches + Super Admin DB Backup & Seed Repair */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
              <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? 'কুরিয়ার ও কুইক গেটওয়ে টগল'
                    : 'Courier & Quick Integration Toggles'}
                </span>
              </h3>
              {settings && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    { key: 'pathaoEnabled' as const, label: 'Pathao Courier Dispatch' },
                    { key: 'pathaoSandbox' as const, label: 'Pathao Sandbox Mode' },
                    { key: 'bkashEnabled' as const, label: 'bKash Tokenized API' },
                    { key: 'bkashSandbox' as const, label: 'bKash Sandbox Mode' },
                    { key: 'sslcommerzEnabled' as const, label: 'SSLCommerz MFS/Card' },
                    { key: 'sslcommerzSandbox' as const, label: 'SSLCommerz Sandbox Mode' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-200"
                    >
                      <span className="font-semibold text-[#2E3138]">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleSetting(item.key, !settings[item.key])}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          settings[item.key]
                            ? 'bg-emerald-600 text-white'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {settings[item.key] ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-6">

              <div className="bg-[#2E3138] text-white rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF7EB3]">
                      Super Admin Maintenance
                    </p>
                    <h3 className="font-bold text-sm mt-0.5">
                      {lang === 'bn'
                        ? 'ডাটাবেস ব্যাকআপ ও সিড মেইনটেন্যান্স'
                        : 'Database Backup, Seed Check & Supabase Export'}
                    </h3>
                  </div>
                  {currentUser.role !== 'super_admin' && (
                    <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-semibold">
                      Super Admin Only
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-300">
                  Safely verify seed defaults (without erasing live orders), export sanitized PostgreSQL data as JSON, or download clean React + Node.js source for Vercel/Supabase.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={runningReseed || currentUser.role !== 'super_admin'}
                    onClick={handleVerifySeedData}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold disabled:opacity-40"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{runningReseed ? 'Checking...' : 'Verify Seed Integrity'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingBackup || currentUser.role !== 'super_admin'}
                    onClick={handleDownloadJsonBackup}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>{downloadingBackup ? 'Exporting...' : 'Export JSON Backup'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="admin-backend-clear-logs-btn"
                    disabled={clearingLogs}
                    onClick={() => {
                      if (confirmClearLogs) {
                        void handleClearAuditLogs();
                      } else {
                        setConfirmClearLogs(true);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {clearingLogs ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {clearingLogs
                        ? lang === 'bn'
                          ? 'লগ ক্লিয়ার হচ্ছে...'
                          : 'Clearing Logs...'
                        : confirmClearLogs
                        ? lang === 'bn'
                          ? 'নিশ্চিত লগ ক্লিয়ার করুন'
                          : 'Click Again to Confirm Clear'
                        : lang === 'bn'
                        ? 'ডাটাবেস লগ ক্লিয়ার করুন'
                        : 'Clear Database Logs'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingZip}
                    onClick={() => void handleDownloadProjectZip()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-bold"
                  >
                    {downloadingZip ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Download Project ZIP</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : tab === 'seo' ? (
        <AdminSeoSection
          lang={lang}
          storefrontForm={storefrontForm}
          setStorefrontForm={setStorefrontForm}
          onSave={handleSaveFrontendConfig}
          saving={savingFrontend}
          seoCheckResult={seoCheckResult}
          setSeoCheckResult={setSeoCheckResult}
          checkingSeo={checkingSeo}
          setCheckingSeo={setCheckingSeo}
          setErrorMsg={setErrorMsg}
          restaurantsCount={restaurantStores.length}
          shopsCount={shopStores.length}
          productsCount={products.length}
        />
      ) : tab === 'frontend' ? (
        <form onSubmit={handleSaveFrontendConfig} className="space-y-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-base text-[#2E3138]">
                {lang === 'bn'
                  ? 'সম্পূর্ণ ফ্রন্টএন্ড ও স্টোরফ্রন্ট কন্ট্রোল সেন্টার'
                  : 'Complete Frontend & Storefront Control Center'}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                {lang === 'bn'
                  ? 'যেকোনো সময় হোমপেজের ব্র্যান্ডিং, হিরো ব্যানার, সেকশন ভিজিবিলিটি, অ্যানাউন্সমেন্ট বার ও ফুটার পরিবর্তন করুন।'
                  : 'Control storefront branding, hero banner, section visibility toggles, announcement bar, promo ticket, and footer live.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetFrontendConfig}
                disabled={savingFrontend}
                className="px-3.5 py-2 rounded-xl border border-neutral-300 hover:border-neutral-400 text-xs font-semibold text-neutral-700"
              >
                {lang === 'bn' ? 'ডিফল্ট রিসেট' : 'Reset Defaults'}
              </button>
              <button
                type="submit"
                disabled={savingFrontend}
                className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
              >
                {savingFrontend
                  ? 'Publishing...'
                  : lang === 'bn'
                  ? 'সেভ ও পাবলিশ করুন'
                  : 'Save & Publish to Frontend'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Brand, Theme Color & Section Visibility */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
              <h3 className="font-bold text-sm text-[#2E3138]">
                {lang === 'bn' ? 'ব্র্যান্ডিং ও সেকশন অন/অফ' : 'Brand Identity & Section Toggles'}
              </h3>

              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <BrandLogo
                    brandPrefix={storefrontForm.brandPrefix}
                    brandSuffix={storefrontForm.brandSuffix}
                    accentColor={storefrontForm.accentColor}
                    logoUrl={storefrontForm.brandLogoUrl}
                    variant="preview"
                    subtitle={lang === 'bn' ? 'অফিসিয়াল ব্র্যান্ড লোগো প্রিভিউ' : 'Live Brand Logo Preview'}
                  />
                  <a
                    href="/foodron-brand-emblem.svg"
                    download="foodron-bd-logo.svg"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Vector SVG</span>
                  </a>
                  <a
                    href={storefrontForm.brandLogoUrl || OFFICIAL_FOODRON_LOGO_URL}
                    download="foodron-bd-crest.jpg"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E21B70]/40 bg-white hover:bg-[#FFF0F6] text-[#E21B70] text-xs font-semibold shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download High-Res JPG</span>
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[11px] font-semibold text-neutral-500">Presets:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setStorefrontForm((prev) => ({
                        ...prev,
                        brandLogoUrl: OFFICIAL_FOODRON_LOGO_URL,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                      storefrontForm.brandLogoUrl === OFFICIAL_FOODRON_LOGO_URL
                        ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <img
                      src={OFFICIAL_FOODRON_LOGO_URL}
                      alt="Foodron F-Crest"
                      className="w-4 h-4 rounded object-cover"
                    />
                    <span>F-Crest (Official)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStorefrontForm((prev) => ({
                        ...prev,
                        brandLogoUrl: ALTERNATE_FOODRON_WING_LOGO_URL,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                      storefrontForm.brandLogoUrl === ALTERNATE_FOODRON_WING_LOGO_URL
                        ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <img
                      src={ALTERNATE_FOODRON_WING_LOGO_URL}
                      alt="Foodron F-Wing"
                      className="w-4 h-4 rounded object-cover"
                    />
                    <span>F-Wing Express</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStorefrontForm((prev) => ({
                        ...prev,
                        brandLogoUrl: ALTERNATE_FOODRON_MONOGRAM_LOGO_URL,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                      storefrontForm.brandLogoUrl === ALTERNATE_FOODRON_MONOGRAM_LOGO_URL
                        ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <img
                      src={ALTERNATE_FOODRON_MONOGRAM_LOGO_URL}
                      alt="Foodron F-Spoon"
                      className="w-4 h-4 rounded object-cover"
                    />
                    <span>F-Spoon Ribbon</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    value={storefrontForm.brandLogoUrl}
                    onChange={(e) => setStorefrontForm({ ...storefrontForm, brandLogoUrl: e.target.value })}
                    placeholder={OFFICIAL_FOODRON_LOGO_URL}
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg font-mono-nums"
                  />
                  <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] cursor-pointer font-semibold">
                    <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                    <span>{uploadingPhoto ? 'Uploading...' : 'Upload Logo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          handleUploadImage(f, (url) =>
                            setStorefrontForm((prev) => ({ ...prev, brandLogoUrl: url }))
                          );
                        }
                      }}
                    />
                  </label>
                  {storefrontForm.brandLogoUrl !== DEFAULT_STOREFRONT_CONFIG.brandLogoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setStorefrontForm((prev) => ({
                          ...prev,
                          brandLogoUrl: DEFAULT_STOREFRONT_CONFIG.brandLogoUrl,
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-600 font-semibold"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Brand Prefix</label>
                  <input
                    value={storefrontForm.brandPrefix}
                    onChange={(e) => setStorefrontForm({ ...storefrontForm, brandPrefix: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Brand Suffix</label>
                  <input
                    value={storefrontForm.brandSuffix}
                    onChange={(e) => setStorefrontForm({ ...storefrontForm, brandSuffix: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="text-xs space-y-1.5">
                <label className="block font-semibold text-neutral-700">Primary Theme Accent Color</label>
                <div className="flex flex-wrap items-center gap-2">
                  {['#E21B70', '#C4135E', '#059669', '#2563EB', '#EA580C', '#111827'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setStorefrontForm({ ...storefrontForm, accentColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-7 h-7 rounded-lg border-2 ${
                        storefrontForm.accentColor.toUpperCase() === hex.toUpperCase()
                          ? 'border-[#2E3138] scale-110'
                          : 'border-white'
                      }`}
                      title={hex}
                    />
                  ))}
                  <input
                    type="text"
                    value={storefrontForm.accentColor}
                    onChange={(e) => setStorefrontForm({ ...storefrontForm, accentColor: e.target.value })}
                    className="w-24 px-2.5 py-1.5 border border-neutral-200 rounded-lg font-mono-nums text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 space-y-2 text-xs">
                <p className="font-bold text-neutral-700">Storefront Sections Visibility</p>
                {[
                  { key: 'showTopPartnerBar' as const, label: 'Top Partner / Rider / Admin Bar' },
                  { key: 'announcementBarEnabled' as const, label: 'Top Flash Announcement Bar' },
                  { key: 'showActiveDeliveryBar' as const, label: 'Active Delivery Order Tracking Bar' },
                  { key: 'showPickupTab' as const, label: 'Pickup Tab in Sub-Navigation' },
                  { key: 'showHero' as const, label: 'Homepage Hero Promotional Banner' },
                  { key: 'showPromoTicket' as const, label: 'Left Sidebar Promo Code Card' },
                  { key: 'showCuisineRibbon' as const, label: 'Explore by Cuisine Tiles' },
                  { key: 'showDailyDeals' as const, label: 'Daily Vouchers & Deals Row' },
                  { key: 'maintenanceMode' as const, label: 'Maintenance Notice Banner' },
                ].map((toggle) => {
                  const enabled = Boolean(storefrontForm[toggle.key]);
                  return (
                    <div
                      key={toggle.key}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-200"
                    >
                      <span className="font-medium text-[#2E3138]">{toggle.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setStorefrontForm({ ...storefrontForm, [toggle.key]: !enabled })
                        }
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          enabled ? 'bg-emerald-600 text-white' : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {enabled ? 'VISIBLE' : 'HIDDEN'}
                      </button>
                    </div>
                  );
                })}
                <div className="p-2.5 rounded-xl border border-neutral-200 space-y-1.5 bg-[#FFF9FB]">
                  <label className="block font-semibold text-[#2E3138]">
                    {lang === 'bn'
                      ? 'স্টোরফ্রন্ট পিনড অ্যাক্টিভ ডেলিভারি অর্ডার'
                      : 'Featured Storefront Active Delivery Order'}
                  </label>
                  <select
                    value={storefrontForm.featuredActiveOrderId || ''}
                    onChange={(e) =>
                      setStorefrontForm({
                        ...storefrontForm,
                        featuredActiveOrderId: e.target.value,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-neutral-200 rounded-lg bg-white text-xs font-medium"
                  >
                    <option value="">
                      {lang === 'bn'
                        ? 'অটো — সর্বশেষ অ্যাক্টিভ ডেলিভারি অর্ডার'
                        : 'Auto — Latest Active Delivery Order'}
                    </option>
                    {activeDeliveryOrders.map((o) => (
                      <option key={o.id} value={String(o.id)}>
                        {o.orderNumber} · {o.restaurantName} ({o.deliveryArea})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Hero Banner, Announcement, Promo Ticket & Footer Editor */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-[#2E3138]">
                  {lang === 'bn' ? 'হিরো ব্যানার কন্ট্রোল' : 'Hero Banner Content & Image'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Badge (EN)</label>
                    <input
                      value={storefrontForm.heroBadgeEn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroBadgeEn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Badge (বাংলা)</label>
                    <input
                      value={storefrontForm.heroBadgeBn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroBadgeBn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Headline (EN)</label>
                    <input
                      value={storefrontForm.heroTitleEn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroTitleEn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Headline (বাংলা)</label>
                    <input
                      value={storefrontForm.heroTitleBn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroTitleBn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Subtitle (EN)</label>
                    <textarea
                      rows={2}
                      value={storefrontForm.heroSubEn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroSubEn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Subtitle (বাংলা)</label>
                    <textarea
                      rows={2}
                      value={storefrontForm.heroSubBn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroSubBn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero CTA Button (EN)</label>
                    <input
                      value={storefrontForm.heroBtnEn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroBtnEn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero CTA Button (বাংলা)</label>
                    <input
                      value={storefrontForm.heroBtnBn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroBtnBn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Trust Badge (EN)</label>
                    <input
                      value={storefrontForm.heroTrustEn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroTrustEn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Trust Badge (বাংলা)</label>
                    <input
                      value={storefrontForm.heroTrustBn}
                      onChange={(e) => setStorefrontForm({ ...storefrontForm, heroTrustBn: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-neutral-700 mb-1">Hero Banner Image</label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={storefrontForm.heroImageUrl}
                        onChange={(e) => setStorefrontForm({ ...storefrontForm, heroImageUrl: e.target.value })}
                        className="flex-1 min-w-[200px] px-3 py-2 border border-neutral-200 rounded-lg"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 hover:border-[#E21B70] cursor-pointer font-semibold">
                        <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                        <span>{uploadingPhoto ? 'Uploading...' : 'Upload Image'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleUploadImage(f, (url) =>
                                setStorefrontForm((prev) => ({ ...prev, heroImageUrl: url }))
                              );
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Custom Promotional Banners Manager (Add / Edit / Delete / Toggle) */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-[#2E3138]">
                      {lang === 'bn' ? 'প্রোমোশনাল ব্যানার (Add / Edit / Delete)' : 'Custom Promotional Banners'}
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      {lang === 'bn'
                        ? 'হোমপেজে হিরো সেকশনের নিচে দেখানো ব্যানারগুলো এখান থেকে যোগ, এডিট বা ডিলিট করুন।'
                        : 'Add, edit, hide, or delete promotional banners displayed on the storefront homepage.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="admin-banner-add-btn"
                    onClick={() => {
                      setEditingBannerItem(null);
                      setBannerModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'নতুন ব্যানার' : 'Add Banner'}</span>
                  </button>
                </div>

                {storefrontForm.customBanners.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-4 text-center text-neutral-500">
                    {lang === 'bn' ? 'কোনো ব্যানার যোগ করা হয়নি।' : 'No custom banners configured yet.'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {storefrontForm.customBanners.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-2.5 bg-neutral-50/70"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-16 h-11 rounded-lg overflow-hidden bg-neutral-200 shrink-0">
                            {b.imageUrl && (
                              <img
                                src={b.imageUrl}
                                alt={b.titleEn}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[#2E3138] truncate">
                              {lang === 'bn' ? b.titleBn || b.titleEn : b.titleEn || b.titleBn}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                              <span
                                className={`font-semibold ${
                                  b.isActive ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {b.isActive
                                  ? lang === 'bn'
                                    ? 'চালু'
                                    : 'Active'
                                  : lang === 'bn'
                                  ? 'লুকানো'
                                  : 'Hidden'}
                              </span>
                              {b.badgeEn && <span className="truncate">· {b.badgeEn}</span>}
                            </div>
                          </div>
                        </div>

                        {confirmDeleteBannerId === b.id ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const next = storefrontForm.customBanners.filter((x) => x.id !== b.id);
                                setConfirmDeleteBannerId(null);
                                void handleQuickStorefrontPatch(
                                  { customBanners: next },
                                  lang === 'bn' ? 'ব্যানার ডিলিট হয়েছে।' : 'Banner deleted.'
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                            >
                              {lang === 'bn' ? 'মুছুন' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBannerId(null)}
                              className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white font-semibold cursor-pointer"
                            >
                              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const next = storefrontForm.customBanners.map((x) =>
                                  x.id === b.id ? { ...x, isActive: !x.isActive } : x
                                );
                                void handleQuickStorefrontPatch(
                                  { customBanners: next },
                                  b.isActive
                                    ? lang === 'bn'
                                      ? 'ব্যানার লুকানো হয়েছে।'
                                      : 'Banner hidden.'
                                    : lang === 'bn'
                                    ? 'ব্যানার চালু করা হয়েছে।'
                                    : 'Banner activated.'
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:border-neutral-400 font-semibold text-neutral-700 cursor-pointer"
                            >
                              {b.isActive
                                ? lang === 'bn'
                                  ? 'লুকান'
                                  : 'Hide'
                                : lang === 'bn'
                                ? 'দেখান'
                                : 'Show'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBannerItem(b);
                                setBannerModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] hover:text-[#E21B70] font-semibold text-neutral-700 cursor-pointer"
                            >
                              {lang === 'bn' ? 'এডিট' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBannerId(b.id)}
                              className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white font-semibold text-rose-700 cursor-pointer"
                            >
                              {lang === 'bn' ? 'ডিলিট' : 'Delete'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <BannerEditorModal
                open={bannerModalOpen}
                lang={lang}
                initialBanner={editingBannerItem}
                saving={savingActiveBarToggle}
                onClose={() => {
                  setBannerModalOpen(false);
                  setEditingBannerItem(null);
                }}
                onSave={async (saved) => {
                  const exists = storefrontForm.customBanners.some((x) => x.id === saved.id);
                  const next = exists
                    ? storefrontForm.customBanners.map((x) => (x.id === saved.id ? saved : x))
                    : [...storefrontForm.customBanners, saved];
                  await handleQuickStorefrontPatch(
                    { customBanners: next },
                    exists
                      ? lang === 'bn'
                        ? 'ব্যানার আপডেট হয়েছে।'
                        : 'Banner updated live.'
                      : lang === 'bn'
                      ? 'নতুন ব্যানার যোগ হয়েছে।'
                      : 'New banner added live.'
                  );
                  setBannerModalOpen(false);
                  setEditingBannerItem(null);
                }}
              />

              <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-[#2E3138]">
                  {lang === 'bn'
                    ? 'অ্যানাউন্সমেন্ট বার, প্রোমো কার্ড ও ফুটার কন্ট্রোল'
                    : 'Announcement Bar, Sidebar Promo, Section Titles & Footer'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Announcement Ticker (EN)</label>
                    <input
                      value={storefrontForm.announcementTextEn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, announcementTextEn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Announcement Ticker (বাংলা)</label>
                    <input
                      value={storefrontForm.announcementTextBn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, announcementTextBn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Sidebar Promo Code</label>
                    <input
                      value={storefrontForm.promoCode}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, promoCode: e.target.value.toUpperCase() })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Sidebar Promo Text (EN)</label>
                    <input
                      value={storefrontForm.promoDescEn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, promoDescEn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Sidebar Promo Text (বাংলা)</label>
                    <input
                      value={storefrontForm.promoDescBn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, promoDescBn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Restaurants Heading (EN)</label>
                    <input
                      value={storefrontForm.restaurantsHeadingEn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, restaurantsHeadingEn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Restaurants Heading (বাংলা)</label>
                    <input
                      value={storefrontForm.restaurantsHeadingBn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, restaurantsHeadingBn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Daily Deals Heading (EN)</label>
                    <input
                      value={storefrontForm.dailyDealsTitleEn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, dailyDealsTitleEn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Daily Deals Heading (বাংলা)</label>
                    <input
                      value={storefrontForm.dailyDealsTitleBn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, dailyDealsTitleBn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Dhaka Zones Line 1</label>
                    <input
                      value={storefrontForm.footerZonesLine1}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, footerZonesLine1: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Dhaka Zones Line 2</label>
                    <input
                      value={storefrontForm.footerZonesLine2}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, footerZonesLine2: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Footer Description (EN)</label>
                    <input
                      value={storefrontForm.footerDescEn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, footerDescEn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Footer Description (বাংলা)</label>
                    <input
                      value={storefrontForm.footerDescBn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, footerDescBn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Footer Copyright</label>
                    <input
                      value={storefrontForm.footerCopyright}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, footerCopyright: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Maintenance Notice Text</label>
                    <input
                      value={storefrontForm.maintenanceMessage}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, maintenanceMessage: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      Facebook Messenger Support URL
                    </label>
                    <input
                      type="url"
                      value={storefrontForm.messengerUrl}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, messengerUrl: e.target.value })
                      }
                      placeholder="https://www.facebook.com/messages/t/mdrakib.roni.1"
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      X (Twitter) Profile / Support URL
                    </label>
                    <input
                      type="url"
                      value={storefrontForm.xUrl}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, xUrl: e.target.value })
                      }
                      placeholder="https://x.com/MrRH16400648"
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      WhatsApp Contact &amp; Support Number
                    </label>
                    <input
                      value={storefrontForm.whatsappNumber}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, whatsappNumber: e.target.value })
                      }
                      placeholder="+8801712345678"
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      Customer Support Email
                    </label>
                    <input
                      type="email"
                      value={storefrontForm.supportEmail}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, supportEmail: e.target.value })
                      }
                      placeholder="support@foodronbd.com"
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Google SEO & Search Console Control Panel */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#E21B70]" />
                      <span>
                        {lang === 'bn'
                          ? 'Google SEO ও Search Console কনফিগারেশন'
                          : 'Google SEO, Meta Tags & Search Console'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      Dynamic Schema.org Product/Restaurant JSON-LD, XML Sitemap, and Google Search Console verification.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setTab('seo')}
                      className="px-2.5 py-1 rounded-lg bg-[#E21B70] text-white font-bold inline-flex items-center gap-1 hover:bg-[#C4135E] cursor-pointer"
                    >
                      <Globe className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'পূর্ণ SEO ও অ্যানালিটিক্স ট্যাব খুলুন →' : 'Open Full SEO & Analytics Tab →'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStorefrontForm({
                          ...storefrontForm,
                          seoTitleEn: RECOMMENDED_BANGLADESH_SEO_PRESET.seoTitleEn,
                          seoTitleBn: RECOMMENDED_BANGLADESH_SEO_PRESET.seoTitleBn,
                          seoDescriptionEn: RECOMMENDED_BANGLADESH_SEO_PRESET.seoDescriptionEn,
                          seoDescriptionBn: RECOMMENDED_BANGLADESH_SEO_PRESET.seoDescriptionBn,
                          seoKeywords: RECOMMENDED_BANGLADESH_SEO_PRESET.seoKeywords,
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#FFF0F6] border border-[#E21B70]/30 text-[#E21B70] font-bold inline-flex items-center gap-1 hover:bg-[#FFE4EF]"
                    >
                      <span>{lang === 'bn' ? 'অটো সেরা SEO পূরণ' : 'Apply Recommended BD SEO'}</span>
                    </button>
                    <a
                      href="/sitemap.xml"
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold inline-flex items-center gap-1 hover:bg-emerald-100"
                    >
                      <span>/sitemap.xml</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="/robots.txt"
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-700 font-semibold inline-flex items-center gap-1 hover:bg-neutral-200"
                    >
                      <span>/robots.txt</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Google SEO Title (EN)</label>
                    <input
                      value={storefrontForm.seoTitleEn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, seoTitleEn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Google SEO Title (BN)</label>
                    <input
                      value={storefrontForm.seoTitleBn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, seoTitleBn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-neutral-700 mb-1">Meta Description (EN)</label>
                    <textarea
                      rows={2}
                      value={storefrontForm.seoDescriptionEn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, seoDescriptionEn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-neutral-700 mb-1">Meta Description (BN)</label>
                    <textarea
                      rows={2}
                      value={storefrontForm.seoDescriptionBn}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, seoDescriptionBn: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">
                      Google Search Console Verification Code
                    </label>
                    <input
                      value={storefrontForm.googleSiteVerification}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const contentMatch = raw.match(/content\s*=\s*["']([^"']+)["']/i);
                        setStorefrontForm({
                          ...storefrontForm,
                          googleSiteVerification: contentMatch?.[1]?.trim() || raw,
                        });
                      }}
                      placeholder="Paste content token or full <meta name=&quot;google-site-verification&quot; ...> tag"
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg font-mono-nums"
                    />
                    <p className="text-[10px] text-neutral-500 mt-1">
                      {lang === 'bn'
                        ? 'টোকেন বা পুরো <meta> ট্যাগ পেস্ট করে Save করুন। Vercel সাইটের ক্ষেত্রে লাইভ সাইটের Admin Panel বা Vercel Env (GOOGLE_SITE_VERIFICATION) ব্যবহার করুন।'
                        : 'Paste the content token or full <meta> tag, then click Save Storefront Changes above.'}
                    </p>
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Target Keywords</label>
                    <input
                      value={storefrontForm.seoKeywords}
                      onChange={(e) =>
                        setStorefrontForm({ ...storefrontForm, seoKeywords: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg"
                    />
                  </div>
                </div>

                {/* Self-Service Tracking & Marketing Tags (GA4, Google Tag Manager, Meta Pixel) */}
                <div className="p-3.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#2E3138]">
                        {lang === 'bn'
                          ? 'অ্যানালিটিক্স, Google Tag Manager ও Pixel ট্যাগ'
                          : 'Google Analytics, Tag Manager & Meta Pixel Tags'}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {lang === 'bn'
                          ? 'শুধু ID অথবা পুরো <script> ট্যাগ পেস্ট করলেই অটো-সেট হয়ে যাবে — তারপর Save করুন।'
                          : 'Paste your tag ID or the full <script> snippet — we auto-extract the ID safely.'}
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={savingFrontend}
                      className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
                    >
                      {savingFrontend
                        ? lang === 'bn'
                          ? 'সেভ হচ্ছে...'
                          : 'Saving...'
                        : lang === 'bn'
                        ? 'ট্যাগ ও SEO সেভ করুন'
                        : 'Save Tags & SEO'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-neutral-700">
                          Google Analytics (GA4 ID)
                        </label>
                        {normalizeGoogleAnalyticsId(storefrontForm.googleAnalyticsId) && (
                          <span className="text-[10px] font-bold text-emerald-700">Active</span>
                        )}
                      </div>
                      <input
                        value={storefrontForm.googleAnalyticsId}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const extracted = normalizeGoogleAnalyticsId(raw);
                          setStorefrontForm({
                            ...storefrontForm,
                            googleAnalyticsId:
                              raw.includes('<') && extracted ? extracted : raw,
                          });
                        }}
                        onBlur={(e) => {
                          const cleaned = normalizeGoogleAnalyticsId(e.target.value);
                          if (cleaned || !e.target.value.trim()) {
                            setStorefrontForm({
                              ...storefrontForm,
                              googleAnalyticsId: cleaned,
                            });
                          }
                        }}
                        placeholder="G-XXXXXXXXXX or paste gtag script"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white font-mono-nums"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-neutral-700">
                          Google Tag Manager (GTM)
                        </label>
                        {normalizeGoogleTagManagerId(storefrontForm.googleTagManagerId) && (
                          <span className="text-[10px] font-bold text-emerald-700">Active</span>
                        )}
                      </div>
                      <input
                        value={storefrontForm.googleTagManagerId}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const extracted = normalizeGoogleTagManagerId(raw);
                          setStorefrontForm({
                            ...storefrontForm,
                            googleTagManagerId:
                              raw.includes('<') && extracted ? extracted : raw,
                          });
                        }}
                        onBlur={(e) => {
                          const cleaned = normalizeGoogleTagManagerId(e.target.value);
                          if (cleaned || !e.target.value.trim()) {
                            setStorefrontForm({
                              ...storefrontForm,
                              googleTagManagerId: cleaned,
                            });
                          }
                        }}
                        placeholder="GTM-XXXXXXX or paste GTM script"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white font-mono-nums"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-neutral-700">
                          Meta / Facebook Pixel ID
                        </label>
                        {normalizeMetaPixelId(storefrontForm.metaPixelId) && (
                          <span className="text-[10px] font-bold text-emerald-700">Active</span>
                        )}
                      </div>
                      <input
                        value={storefrontForm.metaPixelId}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const extracted = normalizeMetaPixelId(raw);
                          setStorefrontForm({
                            ...storefrontForm,
                            metaPixelId:
                              raw.includes('<') && extracted ? extracted : raw,
                          });
                        }}
                        onBlur={(e) => {
                          const cleaned = normalizeMetaPixelId(e.target.value);
                          if (cleaned || !e.target.value.trim()) {
                            setStorefrontForm({
                              ...storefrontForm,
                              metaPixelId: cleaned,
                            });
                          }
                        }}
                        placeholder="123456789012345 or paste Pixel script"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white font-mono-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Google Search Snippet Preview + Search Console Submission Helper */}
                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Google Search Result Preview
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setCheckingSeo(true);
                          try {
                            const res = await apiFetch<{
                              ok: boolean;
                              sitemapUrl: string;
                              robotsUrl: string;
                              indexedUrls: number;
                              approvedRestaurants?: number;
                              approvedShops?: number;
                              totalMenuItems?: number;
                              googleVerificationConfigured: boolean;
                              robotsOk: boolean;
                              audit?: SeoAuditReport;
                            }>('/api/admin/seo-check');
                            setSeoCheckResult(res);
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error ? err.message : 'SEO check failed'
                            );
                          } finally {
                            setCheckingSeo(false);
                          }
                        }}
                        disabled={checkingSeo}
                        className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-[11px] font-semibold text-[#2E3138] hover:border-[#E21B70] disabled:opacity-50"
                      >
                        {checkingSeo ? 'Checking...' : 'Run Live SEO Audit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const sitemapUrl = `${
                            typeof window !== 'undefined'
                              ? window.location.origin
                              : 'https://foodronbd.vercel.app'
                          }/sitemap.xml`;
                          navigator.clipboard?.writeText(sitemapUrl);
                          setCopiedSitemap(true);
                          setTimeout(() => setCopiedSitemap(false), 1800);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-[11px] font-semibold text-[#2E3138] hover:border-[#E21B70] inline-flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedSitemap ? 'Copied!' : 'Copy Sitemap URL'}</span>
                      </button>
                      <a
                        href="https://search.google.com/search-console/welcome"
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-[#E21B70] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#C4135E]"
                      >
                        <span>Open Google Search Console</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-700 truncate">
                    {typeof window !== 'undefined'
                      ? window.location.origin
                      : 'https://foodronbd.vercel.app'}
                    /
                  </p>
                  <p className="text-sm font-semibold text-[#1a0dab] truncate">
                    {lang === 'bn' ? storefrontForm.seoTitleBn : storefrontForm.seoTitleEn}
                  </p>
                  <p className="text-xs text-neutral-600 line-clamp-2">
                    {lang === 'bn' ? storefrontForm.seoDescriptionBn : storefrontForm.seoDescriptionEn}
                  </p>
                  {seoCheckResult && (
                    <div className="pt-2.5 border-t border-neutral-200 space-y-2.5 text-[11px] text-neutral-700">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Sitemap Live ({seoCheckResult.indexedUrls} URLs)
                          </span>
                          <span>·</span>
                          <span>
                            Stores: {seoCheckResult.approvedRestaurants ?? 0} Restaurants +{' '}
                            {seoCheckResult.approvedShops ?? 0} Shops
                          </span>
                          <span>·</span>
                          <span>Menu/Items: {seoCheckResult.totalMenuItems ?? 0}</span>
                        </div>
                        {seoCheckResult.audit && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              seoCheckResult.audit.score >= 85
                                ? 'bg-emerald-100 text-emerald-800'
                                : seoCheckResult.audit.score >= 65
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            SEO Score: {seoCheckResult.audit.score}/100 ({seoCheckResult.audit.grade})
                          </span>
                        )}
                      </div>
                      {seoCheckResult.audit && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {seoCheckResult.audit.checks.map((chk) => (
                            <div
                              key={chk.key}
                              className={`px-2.5 py-1.5 rounded-lg border flex items-start justify-between gap-2 ${
                                chk.status === 'pass'
                                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                  : chk.status === 'warn'
                                  ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                                  : 'bg-rose-50/70 border-rose-200 text-rose-900'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="font-semibold truncate">{chk.label}</p>
                                <p className="text-[10px] opacity-85 truncate">{chk.detail}</p>
                              </div>
                              <span className="font-bold uppercase text-[10px] shrink-0">
                                {chk.status === 'pass' ? 'OK' : chk.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="pt-2 border-t border-neutral-200/80 text-[11px] text-neutral-600">
                    <p className="font-bold text-[#2E3138] mb-1">
                      {lang === 'bn'
                        ? 'গুগলে দ্রুত র‍্যাংক করার ৪টি ধাপ:'
                        : 'Google Ranking Action Plan (4 Steps):'}
                    </p>
                    <ol className="list-decimal list-inside space-y-0.5">
                      <li>
                        {lang === 'bn'
                          ? 'আপনার লাইভ ডোমেইন Google Search Console-এ Add করে Verification Code উপরে পেস্ট ও Save করুন।'
                          : 'Add your live domain to Google Search Console and verify ownership using the code above.'}
                      </li>
                      <li>
                        {lang === 'bn'
                          ? 'Search Console-এর Sitemaps মেনুতে আপনার সাইটের /sitemap.xml লিংক সাবমিট করুন।'
                          : 'Submit your /sitemap.xml URL in Google Search Console Sitemaps so all restaurants, shops & products index fast.'}
                      </li>
                      <li>
                        {lang === 'bn'
                          ? 'Google Business Profile তৈরি করে ঢাকার লোকেশন, ফোন নম্বর ও এই ওয়েবসাইট লিংক দিন।'
                          : 'Create a free Google Business Profile for Foodron BD (Dhaka) with matching phone & website URL.'}
                      </li>
                      <li>
                        {lang === 'bn'
                          ? 'Facebook, WhatsApp ও ডেলিভারি বক্সে প্রতিটি শপ/রেস্টুরেন্টের (?restaurant=...) লিংক শেয়ার করে ব্যাকলিংক ও ট্রাফিক বাড়ান।'
                          : 'Share direct store links (?restaurant=...) across Facebook & WhatsApp to build clicks, CTR & local authority.'}
                      </li>
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      ) : tab === 'products' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'পণ্য বা ক্যাটাগরি খুঁজুন...' : 'Search product name or category...'}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-200 rounded-xl"
                />
              </div>
              <select
                value={productStoreTypeFilter}
                onChange={(e) => {
                  setProductStoreTypeFilter(e.target.value as 'all' | 'restaurant' | 'shop');
                  setProductRestFilter('all');
                }}
                aria-label="Filter products by store type"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">
                  {lang === 'bn' ? 'সব স্টোর (রেস্টুরেন্ট + শপ)' : 'All Store Types'}
                </option>
                <option value="restaurant">
                  {lang === 'bn' ? 'শুধু রেস্টুরেন্ট' : 'Restaurants Only'}
                </option>
                <option value="shop">
                  {lang === 'bn' ? 'শুধু শপ (গ্রোসারি / ফার্মেসি)' : 'Shops Only'}
                </option>
              </select>
              <select
                value={productOwnershipFilter}
                onChange={(e) =>
                  setProductOwnershipFilter(e.target.value as 'all' | 'own' | 'partner')
                }
                aria-label="Filter products by ownership"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">
                  {lang === 'bn' ? 'সব মালিকানা (নিজস্ব + পার্টনার)' : 'All Stores (Own + Partner)'}
                </option>
                <option value="own">
                  {lang === 'bn' ? 'আমার নিজস্ব স্টোরের পণ্য' : 'My Own Store Products'}
                </option>
                <option value="partner">
                  {lang === 'bn' ? 'পার্টনার স্টোরের পণ্য' : 'Partner Store Products'}
                </option>
              </select>
              <select
                value={productRestFilter}
                onChange={(e) => setProductRestFilter(e.target.value)}
                aria-label="Filter products by restaurant or shop"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white"
              >
                <option value="all">{lang === 'bn' ? 'সব রেস্টুরেন্ট ও শপ' : 'All Stores'}</option>
                {(productStoreTypeFilter === 'shop'
                  ? shopStores
                  : productStoreTypeFilter === 'restaurant'
                  ? restaurantStores
                  : restaurants
                ).map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {myRestaurantIds.has(r.id) ? '★ ' : ''}
                    {r.storeType === 'shop' ? '[Shop] ' : ''}
                    {lang === 'bn' ? r.nameBn : r.name}
                  </option>
                ))}
              </select>
              <select
                value={productVisibilityFilter}
                onChange={(e) =>
                  setProductVisibilityFilter(e.target.value as 'all' | 'visible' | 'hidden')
                }
                aria-label="Filter products by storefront visibility"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">
                  {lang === 'bn' ? 'সব দৃশ্যমানতা' : `All Visibility (${products.length})`}
                </option>
                <option value="visible">
                  {lang === 'bn'
                    ? 'ওয়েবসাইটে দৃশ্যমান'
                    : `Shown on Website (${products.filter((p) => p.isVisibleOnStorefront !== false && p.isAvailable !== false).length})`}
                </option>
                <option value="hidden">
                  {lang === 'bn'
                    ? 'ওয়েবসাইট থেকে লুকানো'
                    : `Hidden from Website (${products.filter((p) => p.isVisibleOnStorefront === false || p.isAvailable === false).length})`}
                </option>
              </select>
              <select
                value={productStockFilter}
                onChange={(e) =>
                  setProductStockFilter(
                    e.target.value as 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
                  )
                }
                aria-label="Filter products by stock status"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">{lang === 'bn' ? 'সব স্টক' : 'All Stock'}</option>
                <option value="in_stock">{lang === 'bn' ? 'স্টকে আছে' : 'In Stock'}</option>
                <option value="low_stock">{lang === 'bn' ? 'কম স্টক' : 'Low Stock'}</option>
                <option value="out_of_stock">{lang === 'bn' ? 'স্টক শেষ' : 'Out of Stock'}</option>
              </select>
              <select
                data-testid="admin-catalog-unit-filter"
                value={productUnitFilter}
                onChange={(e) => setProductUnitFilter(e.target.value as 'all' | ProductStockUnit)}
                aria-label="Filter products by unit"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">{lang === 'bn' ? 'সব ইউনিট' : 'All Units'}</option>
                {PRODUCT_STOCK_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {lang === 'bn' ? u.labelBn : u.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => openCreateProductModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন পণ্য আপলোড করুন' : 'Upload / Add Product'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredProducts.map((item) => {
              const shownOnSite = item.isVisibleOnStorefront !== false && item.isAvailable !== false;
              const isMine = myRestaurantIds.has(item.restaurantId);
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
                  className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                    shownOnSite ? 'border-neutral-200' : 'border-red-200 bg-red-50/30'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className={`w-16 h-16 rounded-xl object-cover shrink-0 bg-neutral-100 ${
                        shownOnSite ? '' : 'opacity-60 grayscale'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            isMine
                              ? 'bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/25'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {isMine ? 'My Store' : 'Partner'}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600">
                          {item.category}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200 tabular-nums">
                          {stockDisplay.packLabel}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            shownOnSite
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {shownOnSite
                            ? lang === 'bn'
                              ? 'সাইটে দৃশ্যমান'
                              : 'Shown on Site'
                            : lang === 'bn'
                            ? 'লুকানো'
                            : 'Hidden from Site'}
                        </span>
                        {item.isPopular && (
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70]">
                            Featured
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm text-[#2E3138] truncate mt-1">
                        {lang === 'bn' ? item.nameBn : item.name}
                      </h3>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {restaurantNameMap.get(item.restaurantId) || `Rest #${item.restaurantId}`}
                      </p>
                      <p className="text-xs font-bold text-[#E21B70] tabular-nums mt-0.5">
                        {formatBdt(item.discountPrice ?? item.price, lang)}
                        {item.discountPrice && (
                          <span className="ml-1.5 text-neutral-400 line-through font-normal">
                            {formatBdt(item.price, lang)}
                          </span>
                        )}
                        {typeof item.basePrice === 'number' && item.basePrice > 0 && (
                          <span className="ml-2 text-[11px] font-medium text-neutral-500">
                            · Base {formatBdt(item.basePrice, lang)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <ProductStockControlBar
                    compact
                    item={item}
                    lang={lang}
                    busy={Boolean(busyActions[`prod-stock-detail-${item.id}`])}
                    onUpdateStock={handleUpdateProductStockDetails}
                  />

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-100">
                    <button
                      type="button"
                      disabled={Boolean(busyActions[`prod-vis-${item.id}`])}
                      onClick={() => handleQuickProductToggle(item, 'isVisibleOnStorefront')}
                      aria-label={
                        shownOnSite ? `Hide ${item.name} from website` : `Show ${item.name} on website`
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 disabled:opacity-60 ${
                        shownOnSite
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                          : 'border-red-200 bg-red-50 text-red-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
                      }`}
                    >
                      {busyActions[`prod-vis-${item.id}`] ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : shownOnSite ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {shownOnSite
                          ? lang === 'bn'
                            ? 'দৃশ্যমান'
                            : 'Shown'
                          : lang === 'bn'
                          ? 'লুকানো'
                          : 'Hidden'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyActions[`prod-pop-${item.id}`])}
                      onClick={() => handleQuickProductToggle(item, 'isPopular')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border disabled:opacity-60 ${
                        item.isPopular
                          ? 'border-[#E21B70]/30 bg-[#FFF0F6] text-[#E21B70]'
                          : 'border-neutral-200 text-neutral-600'
                      }`}
                    >
                      {busyActions[`prod-pop-${item.id}`] && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      <span>{item.isPopular ? 'Featured' : 'Feature'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditProductModal(item)}
                      aria-label={`Edit product ${item.name}`}
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700 inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <div
                      role="group"
                      aria-label={
                        lang === 'bn'
                          ? `${item.nameBn} খাবারের অবস্থা`
                          : `${item.name} stock status`
                      }
                      className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-50 p-0.5 gap-1"
                    >
                      <button
                        type="button"
                        data-testid={`admin-stock-in-${item.id}`}
                        aria-pressed={item.inStock}
                        disabled={
                          Boolean(busyActions[`prod-stock-in-${item.id}`]) ||
                          Boolean(busyActions[`prod-stock-out-${item.id}`])
                        }
                        title="Available · খাবার আছে"
                        onClick={() => handleSetProductStock(item, true)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors disabled:opacity-70 ${
                          item.inStock
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white text-neutral-600 hover:bg-emerald-50 hover:text-emerald-700'
                        }`}
                      >
                        {busyActions[`prod-stock-in-${item.id}`] ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>{lang === 'bn' ? 'খাবার আছে' : 'Available'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-stock-out-${item.id}`}
                        aria-pressed={!item.inStock}
                        disabled={
                          Boolean(busyActions[`prod-stock-in-${item.id}`]) ||
                          Boolean(busyActions[`prod-stock-out-${item.id}`])
                        }
                        title="Sold Out · খাবার শেষ"
                        onClick={() => handleSetProductStock(item, false)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors disabled:opacity-70 ${
                          !item.inStock
                            ? 'bg-red-600 text-white shadow-xs'
                            : 'bg-white text-neutral-600 hover:bg-red-50 hover:text-red-700'
                        }`}
                      >
                        {busyActions[`prod-stock-out-${item.id}`] ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <X className="w-3.5 h-3.5" />
                        )}
                        <span>{lang === 'bn' ? 'খাবার শেষ' : 'Sold Out'}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyActions[`prod-del-${item.id}`])}
                      onClick={() => handleDeleteProduct(item)}
                      aria-label={`Delete product ${item.name}`}
                      className="p-2 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-60"
                    >
                      {busyActions[`prod-del-${item.id}`] ? (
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
        </div>
      ) : tab === 'restaurants' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                { id: 'all' as const, label: `All Restaurants (${restaurantStores.length})` },
                {
                  id: 'own' as const,
                  label: `My Own (${restaurantStores.filter((r) => myRestaurantIds.has(r.id)).length})`,
                },
                {
                  id: 'partner' as const,
                  label: `Partners (${restaurantStores.filter((r) => !myRestaurantIds.has(r.id)).length})`,
                },
              ].map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => setRestaurantOwnershipFilter(flt.id)}
                  className={`px-3.5 py-1.5 rounded-xl font-semibold border transition-colors ${
                    restaurantOwnershipFilter === flt.id
                      ? 'bg-[#2E3138] text-white border-[#2E3138]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={syncingAllMenus}
                onClick={handleSyncAllPartnerMenus}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70] text-[#2E3138] text-xs font-semibold disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#E21B70] ${syncingAllMenus ? 'animate-spin' : ''}`} />
                <span>
                  {syncingAllMenus
                    ? lang === 'bn'
                      ? 'সিঙ্ক হচ্ছে...'
                      : 'Syncing...'
                    : lang === 'bn'
                    ? 'সব পার্টনার মেনু সিঙ্ক'
                    : 'Sync All Partner Menus'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDhakaImportOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-semibold"
              >
                <Sparkles className="w-4 h-4 text-[#FF6AA8]" />
                <span>
                  {lang === 'bn' ? 'ঢাকার সেরা রেস্টুরেন্ট যুক্ত করুন' : 'Add Dhaka Best Restaurants'}
                </span>
              </button>
              <button
                type="button"
                onClick={openCreateRestaurantModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'আমার / নতুন রেস্টুরেন্ট চালু করুন' : 'Launch Own / New Restaurant'}</span>
              </button>
            </div>
          </div>

          {/* FOODRON Service Areas Manager (Gulshan, Banani, Bashundhara R/A) */}
          <div
            data-testid="admin-service-areas-panel"
            className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  {lang === 'bn'
                    ? 'প্রধান রেস্টুরেন্ট হাব নিয়ন্ত্রণ (মোট ১৩টি ঢাকা সিটি ডেলিভারি এলাকা চালু)'
                    : 'Core Restaurant Hubs (3 Managed Hubs · 13 Dhaka City Delivery Areas Active)'}
                </p>
                <p className="text-xs text-neutral-500">
                  {lang === 'bn'
                    ? 'গুলশান, বনানী ও বসুন্ধরা হাবের ফি/অর্ডার নিয়ন্ত্রণ করুন। চেকআউটে ধানমন্ডি, উত্তরা, মিরপুর, মোহাম্মদপুর, মতিঝিল, বাড্ডা, রামপুরা, খিলগাঁও, তেজগাঁও ও পুরান ঢাকাসহ মোট ১৩টি ঢাকা এলাকায় ডেলিভারি চালু আছে।'
                    : 'Control Gulshan, Banani & Bashundhara hub status/fees. Checkout delivers to 13 Dhaka City areas including Dhanmondi, Uttara, Mirpur, Mohammadpur, Motijheel, Badda, Rampura, Khilgaon, Tejgaon & Old Dhaka.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setRestaurantZoneFilter('all')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                    restaurantZoneFilter === 'all'
                      ? 'bg-[#2E3138] text-white border-[#2E3138]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  {lang === 'bn'
                    ? `সব এলাকা (${restaurantStores.length}টি)`
                    : `All Areas (${restaurantStores.length})`}
                </button>
                {FOODRON_SERVICE_AREAS.map((sa) => (
                  <button
                    key={sa.code}
                    type="button"
                    onClick={() => setRestaurantZoneFilter(sa.code)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                      restaurantZoneFilter === sa.code
                        ? 'bg-[#E21B70] text-white border-[#E21B70]'
                        : 'bg-[#FFF9FB] text-neutral-700 border-neutral-200 hover:border-[#E21B70]/50'
                    }`}
                  >
                    {lang === 'bn' ? sa.nameBn : sa.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {FOODRON_SERVICE_AREAS.map((preset) => {
                const liveArea = serviceAreas.find((s) => s.code === preset.code);
                const isActive = liveArea ? Boolean(liveArea.isActive) : true;
                const fee = liveArea?.deliveryFee ?? 60;
                const minOrd = liveArea?.minOrder ?? 250;
                const restCount = restaurantStores.filter((r) =>
                  String(r.area || '').toLowerCase().includes(preset.code)
                ).length;
                return (
                  <div
                    key={preset.code}
                    data-testid={`admin-service-area-${preset.code}`}
                    className={`rounded-xl border p-3 space-y-2 text-xs ${
                      isActive
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-neutral-200 bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#2E3138]">
                          {preset.name} ({preset.nameBn})
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {restCount} {lang === 'bn' ? 'টি রেস্টুরেন্ট' : 'restaurants'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingServiceAreaCode === preset.code}
                        onClick={() =>
                          handleUpdateServiceArea(preset.code, { isActive: !isActive })
                        }
                        className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
                          isActive
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-neutral-600 border-neutral-300'
                        }`}
                      >
                        {isActive ? 'Active' : 'Paused'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-neutral-600 font-semibold">
                        Delivery Fee (৳)
                        <input
                          type="number"
                          min={0}
                          max={500}
                          defaultValue={fee}
                          key={`sa-fee-${preset.code}-${fee}`}
                          onBlur={(e) => {
                            const val = Math.max(0, Math.min(500, Math.round(Number(e.target.value) || 0)));
                            if (val !== fee) {
                              handleUpdateServiceArea(preset.code, { deliveryFee: val });
                            }
                          }}
                          className="mt-0.5 w-full px-2 py-1 rounded border border-neutral-200 bg-white text-[#2E3138] font-bold tabular-nums"
                        />
                      </label>
                      <label className="text-[11px] text-neutral-600 font-semibold">
                        Min Order (৳)
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          defaultValue={minOrd}
                          key={`sa-min-${preset.code}-${minOrd}`}
                          onBlur={(e) => {
                            const val = Math.max(0, Math.min(10000, Math.round(Number(e.target.value) || 0)));
                            if (val !== minOrd) {
                              handleUpdateServiceArea(preset.code, { minOrder: val });
                            }
                          }}
                          className="mt-0.5 w-full px-2 py-1 rounded border border-neutral-200 bg-white text-[#2E3138] font-bold tabular-nums"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            {filteredRestaurants.map((rest) => {
              const isMine = myRestaurantIds.has(rest.id);
              const liveStatus = computeRestaurantLiveStatus(rest);
              const isOrderingEnabled = Boolean(rest.orderingEnabled);
              return (
                <div
                  key={rest.id}
                  data-testid={`admin-restaurant-card-${rest.id}`}
                  className="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                      <img
                        src={rest.coverUrl}
                        alt={rest.name}
                        className="w-14 h-14 rounded-xl object-cover bg-neutral-100"
                      />
                      {rest.logoUrl && (
                        <img
                          src={rest.logoUrl}
                          alt={`${rest.name} logo`}
                          className="w-6 h-6 rounded-lg object-cover border-2 border-white shadow-xs bg-white absolute -bottom-1 -right-1"
                        />
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-sm text-[#2E3138]">
                          {rest.name} ({rest.nameBn})
                        </h3>
                        {rest.storeType === 'shop' && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Shop
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            isMine
                              ? 'bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/25'
                              : isOrderingEnabled
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {isMine
                            ? 'My Store'
                            : isOrderingEnabled
                            ? 'Ordering Enabled'
                            : 'Directory Only'}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            liveStatus.code === 'open_now'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : liveStatus.code === 'ordering_paused' ||
                                liveStatus.code === 'temporarily_unavailable'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-neutral-100 text-neutral-700 border border-neutral-200'
                          }`}
                        >
                          {lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}
                        </span>
                        <span
                          className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                            rest.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : rest.status === 'pending'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {rest.status}
                        </span>
                        {rest.discountPct > 0 && isOrderingEnabled && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400 text-[#1F2937]">
                            🏷️ {rest.discountPct}% OFF
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500">
                        {rest.area} · {rest.cuisine} · {rest.openingHours} · Fee ৳{rest.deliveryFee} · Min ৳{rest.minOrder}
                        {rest.email ? ` · Gmail: ${rest.email}` : ''}
                      </p>
                      <p className="text-[11px] text-neutral-400 truncate max-w-xl">
                        {rest.address}
                        {rest.menuVerifiedAt
                          ? ` · Menu verified ${new Date(rest.menuVerifiedAt).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      data-testid={`admin-toggle-ordering-${rest.id}`}
                      disabled={Boolean(busyActions[`rest-${rest.id}-ordering`])}
                      onClick={() =>
                        handleUpdateRestaurant(rest.id, { orderingEnabled: !isOrderingEnabled })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-bold disabled:opacity-60 ${
                        isOrderingEnabled
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      {busyActions[`rest-${rest.id}-ordering`] && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      <span>
                        {isOrderingEnabled ? 'Ordering Enabled ✓' : 'Enable Ordering'}
                      </span>
                    </button>

                    <select
                      data-testid={`admin-avail-select-${rest.id}`}
                      value={(rest.availabilityOverride as AvailabilityOverride) || 'auto'}
                      disabled={Boolean(busyActions[`rest-${rest.id}-avail`])}
                      aria-label={`Availability override for ${rest.name}`}
                      onChange={(e) =>
                        handleUpdateRestaurant(rest.id, {
                          availabilityOverride: e.target.value as AvailabilityOverride,
                        })
                      }
                      className="px-2 py-1 border border-neutral-200 rounded bg-white font-semibold text-[#2E3138]"
                    >
                      <option value="auto">Auto (Dhaka Hours)</option>
                      <option value="open_now">Force Open Now</option>
                      <option value="closed">Force Closed</option>
                      <option value="temporarily_unavailable">Temporarily Unavailable</option>
                      <option value="ordering_paused">Ordering Paused</option>
                    </select>

                    <button
                      type="button"
                      disabled={Boolean(busyActions[`rest-${rest.id}-sync`])}
                      onClick={() => handleQuickSyncRestaurantMenu(rest)}
                      aria-label={`Sync website menu for ${rest.name}`}
                      className="px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${
                          busyActions[`rest-${rest.id}-sync`] ? 'animate-spin' : ''
                        }`}
                      />
                      <span>{lang === 'bn' ? 'মেনু সিঙ্ক' : 'Sync Menu'}</span>
                    </button>
                    {onOpenVendorStore && (
                      <button
                        type="button"
                        onClick={() => onOpenVendorStore(rest.id)}
                        className="px-2.5 py-1 rounded border border-[#E21B70]/40 bg-[#FFF0F6] text-[#E21B70] hover:bg-[#FFE4EF] font-semibold inline-flex items-center gap-1"
                      >
                        <Store className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'মেনু ও দাম' : 'Manage Menu'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`admin-contact-rest-${rest.id}`}
                      onClick={() => handleOpenStoreContact(rest.id)}
                      className="px-2.5 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold inline-flex items-center gap-1"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'যোগাযোগ' : 'Contact'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditRestaurantModal(rest)}
                      aria-label={`Edit restaurant ${rest.name}`}
                      className="px-2.5 py-1 rounded border border-neutral-200 hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                  <label className="inline-flex items-center gap-1 text-neutral-600">
                    <span>Comm %</span>
                    <input
                      type="text"
                      defaultValue={rest.commissionRate}
                      onBlur={(e) => {
                        if (e.target.value !== rest.commissionRate) {
                          handleUpdateRestaurant(rest.id, { commissionRate: e.target.value });
                        }
                      }}
                      className="w-14 px-2 py-1 border border-neutral-200 rounded text-center tabular-nums"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={Boolean(busyActions[`rest-${rest.id}-open`])}
                    onClick={() => handleUpdateRestaurant(rest.id, { isOpen: !rest.isOpen })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-semibold disabled:opacity-60 ${
                      rest.isOpen
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {busyActions[`rest-${rest.id}-open`] && (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    )}
                    <span>{rest.isOpen ? 'Active' : 'Closed'}</span>
                  </button>

                  {rest.status !== 'approved' ? (
                    <button
                      type="button"
                      disabled={Boolean(busyActions[`rest-${rest.id}-status`])}
                      onClick={() => handleUpdateRestaurant(rest.id, { status: 'approved' })}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 text-white font-semibold disabled:opacity-60"
                    >
                      {busyActions[`rest-${rest.id}-status`] && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      <span>{lang === 'bn' ? 'অনুমোদন দিন' : 'Approve'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(busyActions[`rest-${rest.id}-status`])}
                      onClick={() => handleUpdateRestaurant(rest.id, { status: 'suspended' })}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded border border-red-200 text-red-600 font-semibold disabled:opacity-60"
                    >
                      {busyActions[`rest-${rest.id}-status`] && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      <span>{lang === 'bn' ? 'স্থগিত করুন' : 'Suspend'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setDeleteConfirm({ kind: 'restaurant', id: rest.id, label: rest.name })
                    }
                    aria-label={`Delete restaurant ${rest.name}`}
                    className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              );
            })}
          </div>

          {/* Customer Reviews Moderation & Control */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                  <Star className="w-4 h-4 text-[#E21B70]" />
                  <span>
                    {lang === 'bn'
                      ? `কাস্টমার রিভিউ ও রেটিং কন্ট্রোল (${reviews.length})`
                      : `Customer Reviews & Rating Moderation (${reviews.length})`}
                  </span>
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  {lang === 'bn'
                    ? 'রিভিউ এডিট বা ডিলিট করলে সংশ্লিষ্ট রেস্টুরেন্টের গড় রেটিং স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                    : 'Edit or delete customer reviews; parent restaurant rating & review counts recalculate automatically.'}
                </p>
              </div>
            </div>
            {reviews.length === 0 ? (
              <p className="text-xs text-neutral-500">
                {lang === 'bn' ? 'এখনো কোনো রিভিউ পাওয়া যায়নি।' : 'No customer reviews submitted yet.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-neutral-200 p-3 flex flex-wrap items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#2E3138]">{rev.customerName}</span>
                        <span className="px-2 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] font-bold">
                          ★ {rev.rating}/5 (Food {rev.foodRating}/5)
                        </span>
                        <span className="text-neutral-500">
                          {restaurantNameMap.get(rev.restaurantId) || `Restaurant #${rev.restaurantId}`}
                        </span>
                      </div>
                      <p className="text-neutral-700 leading-relaxed">
                        {rev.comment || (lang === 'bn' ? 'কোনো মন্তব্য নেই' : 'No written comment')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditReviewModal(rev)}
                        aria-label={`Edit review by ${rev.customerName}`}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfirm({
                            kind: 'review',
                            id: rev.id,
                            label: `${rev.customerName} (${rev.rating}★)`,
                          })
                        }
                        aria-label={`Delete review by ${rev.customerName}`}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'shops' ? (
        <div data-testid="admin-shops-panel" className="space-y-5">
          {/* Shop Management KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums">
            <div className="bg-white rounded-2xl border border-neutral-200 p-4">
              <p className="text-[11px] font-semibold text-neutral-500">
                {lang === 'bn' ? 'মোট নিবন্ধিত শপ' : 'Total Shops'}
              </p>
              <p className="text-2xl font-extrabold text-[#2E3138] mt-1">{shopSummary.totalShops}</p>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                {shopSummary.ownShops} {lang === 'bn' ? 'নিজস্ব' : 'Own'} · {shopSummary.partnerShops}{' '}
                {lang === 'bn' ? 'পার্টনার' : 'Partner'}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-neutral-200 p-4">
              <p className="text-[11px] font-semibold text-neutral-500">
                {lang === 'bn' ? 'লাইভ ওপেন শপ' : 'Live Open Shops'}
              </p>
              <p className="text-2xl font-extrabold text-emerald-600 mt-1">
                {shopSummary.liveOpenShops}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                {shopSummary.orderingEnabledShops}{' '}
                {lang === 'bn' ? 'অর্ডারিং চালু' : 'ordering active'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setShopStatusFilter((prev) => (prev === 'pending' ? 'all' : 'pending'))
              }
              className={`text-left rounded-2xl border p-4 transition-colors ${
                shopStatusFilter === 'pending'
                  ? 'bg-amber-50 border-amber-400'
                  : 'bg-white border-neutral-200 hover:border-amber-300'
              }`}
            >
              <p className="text-[11px] font-semibold text-neutral-500 flex items-center justify-between">
                <span>{lang === 'bn' ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approval'}</span>
                {shopSummary.pendingShops > 0 && (
                  <span className="text-[10px] font-bold text-amber-700">
                    {lang === 'bn' ? 'ফিল্টার' : 'Filter'}
                  </span>
                )}
              </p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1">
                {shopSummary.pendingShops}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                {shopSummary.approvedShops} {lang === 'bn' ? 'অনুমোদিত' : 'approved'} ·{' '}
                {shopSummary.suspendedShops} {lang === 'bn' ? 'স্থগিত' : 'suspended'}
              </p>
            </button>
            <div className="bg-white rounded-2xl border border-neutral-200 p-4">
              <p className="text-[11px] font-semibold text-neutral-500">
                {lang === 'bn' ? 'শপ ক্যাটালগ পণ্য' : 'Shop Products (SKUs)'}
              </p>
              <p className="text-2xl font-extrabold text-[#2E3138] mt-1">
                {shopSummary.totalShopProducts}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                {shopSummary.outOfStockShopProducts} {lang === 'bn' ? 'স্টক শেষ' : 'out of stock'} ·{' '}
                {shopSummary.hiddenShopProducts} {lang === 'bn' ? 'লুকানো' : 'hidden'}
              </p>
            </div>
            <div className="bg-gradient-to-br from-[#FFF0F6] to-white rounded-2xl border border-[#E21B70]/25 p-4 col-span-2 sm:col-span-1">
              <p className="text-[11px] font-semibold text-[#E21B70]">
                {lang === 'bn' ? 'শপ অর্ডার ও বিক্রি' : 'Shop Orders & Sales'}
              </p>
              <p className="text-2xl font-extrabold text-[#2E3138] mt-1">
                {formatBdt(shopSummary.shopRevenueBdt, lang)}
              </p>
              <p className="text-[11px] text-neutral-600 mt-0.5">
                {shopSummary.activeShopOrders} {lang === 'bn' ? 'সক্রিয়' : 'active'} ·{' '}
                {shopSummary.deliveredShopOrders} {lang === 'bn' ? 'ডেলিভার্ড' : 'delivered'}
              </p>
            </div>
          </div>

          {/* Shop Filters & Action Toolbar */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {[
                  {
                    id: 'all' as const,
                    label:
                      lang === 'bn'
                        ? `সব শপ (${shopStores.length})`
                        : `All Shops (${shopStores.length})`,
                  },
                  {
                    id: 'own' as const,
                    label:
                      lang === 'bn'
                        ? `নিজস্ব শপ (${shopSummary.ownShops})`
                        : `My Own Shops (${shopSummary.ownShops})`,
                  },
                  {
                    id: 'partner' as const,
                    label:
                      lang === 'bn'
                        ? `পার্টনার শপ (${shopSummary.partnerShops})`
                        : `Partner Shops (${shopSummary.partnerShops})`,
                  },
                ].map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setShopOwnershipFilter(flt.id)}
                    className={`px-3.5 py-1.5 rounded-xl font-semibold border transition-colors ${
                      shopOwnershipFilter === flt.id
                        ? 'bg-[#2E3138] text-white border-[#2E3138]'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    {flt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/?tab=shops"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70] text-[#2E3138] text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{lang === 'bn' ? 'লাইভ শপস পেজ দেখুন' : 'View Live Shops'}</span>
                </a>
                {shopStores.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openCreateProductModal(filteredShops[0]?.id ?? shopStores[0]?.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E21B70]/35 bg-[#FFF0F6] hover:bg-[#FFE3EE] text-[#E21B70] text-xs font-bold"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'শপ পণ্য যোগ করুন' : 'Add Shop Product'}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="admin-launch-shop-btn"
                  onClick={openCreateShopModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'নতুন শপ চালু করুন' : 'Launch Own / New Shop'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={shopSearch}
                  onChange={(e) => setShopSearch(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'শপের নাম, ক্যাটাগরি, এলাকা বা ফোন খুঁজুন...'
                      : 'Search shop name, category, area, email...'
                  }
                  className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-200 rounded-xl"
                />
              </div>

              <select
                value={shopCategoryFilter}
                onChange={(e) => setShopCategoryFilter(e.target.value)}
                aria-label="Filter shops by category"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="All">
                  {lang === 'bn' ? 'সব শপ ক্যাটাগরি' : 'All Shop Categories'}
                </option>
                {SHOP_CUISINE_PRESETS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={shopStatusFilter}
                onChange={(e) =>
                  setShopStatusFilter(
                    e.target.value as 'all' | 'pending' | 'approved' | 'suspended' | 'rejected'
                  )
                }
                aria-label="Filter shops by approval status"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">{lang === 'bn' ? 'সব স্ট্যাটাস' : 'All Statuses'}</option>
                <option value="approved">{lang === 'bn' ? 'অনুমোদিত (Approved)' : 'Approved'}</option>
                <option value="pending">{lang === 'bn' ? 'অপেক্ষমাণ (Pending)' : 'Pending Approval'}</option>
                <option value="suspended">{lang === 'bn' ? 'স্থগিত (Suspended)' : 'Suspended'}</option>
                <option value="rejected">{lang === 'bn' ? 'বাতিল (Rejected)' : 'Rejected'}</option>
              </select>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setShopZoneFilter('all')}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                    shopZoneFilter === 'all'
                      ? 'bg-[#2E3138] text-white border-[#2E3138]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  {lang === 'bn' ? 'সব জোন' : 'All Zones'}
                </button>
                {FOODRON_SERVICE_AREAS.map((sa) => (
                  <button
                    key={sa.code}
                    type="button"
                    onClick={() => setShopZoneFilter(sa.code)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                      shopZoneFilter === sa.code
                        ? 'bg-[#E21B70] text-white border-[#E21B70]'
                        : 'bg-[#FFF9FB] text-neutral-700 border-neutral-200 hover:border-[#E21B70]/50'
                    }`}
                  >
                    {lang === 'bn' ? sa.nameBn : sa.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Shop Directory Cards */}
          <div className="space-y-3">
            {filteredShops.length === 0 ? (
              <div className="bg-white rounded-2xl border border-neutral-200 p-8 text-center space-y-3">
                <ShoppingBag className="w-8 h-8 text-[#E21B70] mx-auto opacity-80" />
                <div className="space-y-1">
                  <p className="font-bold text-sm text-[#2E3138]">
                    {lang === 'bn' ? 'কোনো শপ পাওয়া যায়নি' : 'No shops match the current filters'}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {lang === 'bn'
                      ? 'ফিল্টার রিসেট করুন অথবা নতুন একটি গ্রোসারি / ফার্মেসি / কাঁচাবাজার শপ যুক্ত করুন।'
                      : 'Reset your filters or launch a new Supermarket, Kacha Bazar, or Pharmacy shop.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2">
                  {(shopSearch ||
                    shopCategoryFilter !== 'All' ||
                    shopStatusFilter !== 'all' ||
                    shopZoneFilter !== 'all' ||
                    shopOwnershipFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setShopSearch('');
                        setShopCategoryFilter('All');
                        setShopStatusFilter('all');
                        setShopZoneFilter('all');
                        setShopOwnershipFilter('all');
                      }}
                      className="px-3.5 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                    >
                      {lang === 'bn' ? 'ফিল্টার রিসেট' : 'Reset Filters'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openCreateShopModal}
                    className="px-4 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold"
                  >
                    {lang === 'bn' ? '+ নতুন শপ চালু করুন' : '+ Launch New Shop'}
                  </button>
                </div>
              </div>
            ) : (
              filteredShops.map((shop) => {
                const isMine = myRestaurantIds.has(shop.id);
                const liveStatus = computeRestaurantLiveStatus(shop);
                const isOrderingEnabled = Boolean(shop.orderingEnabled);
                const skuCount = productCountByStoreId.get(shop.id) || 0;
                return (
                  <div
                    key={shop.id}
                    data-testid={`admin-shop-card-${shop.id}`}
                    className="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={shop.coverUrl || IMG_SHOP_BANNER}
                          alt={shop.name}
                          className="w-14 h-14 rounded-xl object-cover bg-neutral-100"
                        />
                        {shop.logoUrl && (
                          <img
                            src={shop.logoUrl}
                            alt={`${shop.name} logo`}
                            className="w-6 h-6 rounded-lg object-cover border-2 border-white shadow-xs bg-white absolute -bottom-1 -right-1"
                          />
                        )}
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-sm text-[#2E3138]">
                            {shop.name} ({shop.nameBn})
                          </h3>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {shop.cuisine || 'Shop'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200 tabular-nums">
                            {skuCount} {lang === 'bn' ? 'টি পণ্য' : skuCount === 1 ? 'item' : 'items'}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                              isMine
                                ? 'bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/25'
                                : isOrderingEnabled
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {isMine
                              ? 'My Own Shop'
                              : isOrderingEnabled
                              ? 'Ordering Enabled'
                              : 'Directory Only'}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              liveStatus.code === 'open_now'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : liveStatus.code === 'ordering_paused' ||
                                  liveStatus.code === 'temporarily_unavailable'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-neutral-100 text-neutral-700 border border-neutral-200'
                            }`}
                          >
                            {lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}
                          </span>
                          <span
                            className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                              shop.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : shop.status === 'pending'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {shop.status}
                          </span>
                          {shop.discountPct > 0 && isOrderingEnabled && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400 text-[#1F2937]">
                              {shop.discountPct}% OFF
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500">
                          {shop.area} · {shop.openingHours} · Fee ৳{shop.deliveryFee} · Min ৳
                          {shop.minOrder}
                          {shop.phone ? ` · ${shop.phone}` : ''}
                          {shop.email ? ` · ${shop.email}` : ''}
                        </p>
                        <p className="text-[11px] text-neutral-400 truncate max-w-xl">
                          {shop.address}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        data-testid={`admin-shop-toggle-ordering-${shop.id}`}
                        disabled={Boolean(busyActions[`rest-${shop.id}-ordering`])}
                        onClick={() =>
                          handleUpdateRestaurant(shop.id, { orderingEnabled: !isOrderingEnabled })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-bold disabled:opacity-60 ${
                          isOrderingEnabled
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {busyActions[`rest-${shop.id}-ordering`] && (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        )}
                        <span>{isOrderingEnabled ? 'Ordering Enabled ✓' : 'Enable Ordering'}</span>
                      </button>

                      <select
                        data-testid={`admin-shop-avail-select-${shop.id}`}
                        value={(shop.availabilityOverride as AvailabilityOverride) || 'auto'}
                        disabled={Boolean(busyActions[`rest-${shop.id}-avail`])}
                        aria-label={`Availability override for ${shop.name}`}
                        onChange={(e) =>
                          handleUpdateRestaurant(shop.id, {
                            availabilityOverride: e.target.value as AvailabilityOverride,
                          })
                        }
                        className="px-2 py-1 border border-neutral-200 rounded bg-white font-semibold text-[#2E3138]"
                      >
                        <option value="auto">Auto (Dhaka Hours)</option>
                        <option value="open_now">Force Open Now</option>
                        <option value="closed">Force Closed</option>
                        <option value="temporarily_unavailable">Temporarily Unavailable</option>
                        <option value="ordering_paused">Ordering Paused</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => openCreateProductModal(shop.id)}
                        className="px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'পণ্য যোগ' : 'Add Product'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setShopProductFilterId((prev) =>
                            prev === String(shop.id) ? 'all' : String(shop.id)
                          )
                        }
                        className={`px-2.5 py-1 rounded border font-semibold inline-flex items-center gap-1 ${
                          shopProductFilterId === String(shop.id)
                            ? 'border-[#2E3138] bg-[#2E3138] text-white'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-[#E21B70]'
                        }`}
                      >
                        <Package className="w-3 h-3" />
                        <span>
                          {lang === 'bn' ? `পণ্য দেখুন (${skuCount})` : `Items (${skuCount})`}
                        </span>
                      </button>

                      {onOpenVendorStore && (
                        <button
                          type="button"
                          onClick={() => onOpenVendorStore(shop.id)}
                          className="px-2.5 py-1 rounded border border-[#E21B70]/40 bg-[#FFF0F6] text-[#E21B70] hover:bg-[#FFE4EF] font-semibold inline-flex items-center gap-1"
                        >
                          <Store className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'শপ প্যানেল' : 'Shop Hub'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`admin-contact-shop-${shop.id}`}
                        onClick={() => handleOpenStoreContact(shop.id)}
                        className="px-2.5 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'যোগাযোগ' : 'Contact'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditRestaurantModal(shop)}
                        aria-label={`Edit shop ${shop.name}`}
                        className="px-2.5 py-1 rounded border border-neutral-200 hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <label className="inline-flex items-center gap-1 text-neutral-600">
                        <span>Comm %</span>
                        <input
                          type="text"
                          defaultValue={shop.commissionRate}
                          onBlur={(e) => {
                            if (e.target.value !== shop.commissionRate) {
                              handleUpdateRestaurant(shop.id, { commissionRate: e.target.value });
                            }
                          }}
                          className="w-14 px-2 py-1 border border-neutral-200 rounded text-center tabular-nums"
                        />
                      </label>

                      <button
                        type="button"
                        disabled={Boolean(busyActions[`rest-${shop.id}-open`])}
                        onClick={() => handleUpdateRestaurant(shop.id, { isOpen: !shop.isOpen })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-semibold disabled:opacity-60 ${
                          shop.isOpen
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {busyActions[`rest-${shop.id}-open`] && (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        )}
                        <span>{shop.isOpen ? 'Active' : 'Closed'}</span>
                      </button>

                      {shop.status !== 'approved' ? (
                        <button
                          type="button"
                          disabled={Boolean(busyActions[`rest-${shop.id}-status`])}
                          onClick={() => handleUpdateRestaurant(shop.id, { status: 'approved' })}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 text-white font-semibold disabled:opacity-60"
                        >
                          {busyActions[`rest-${shop.id}-status`] && (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          )}
                          <span>{lang === 'bn' ? 'অনুমোদন দিন' : 'Approve'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(busyActions[`rest-${shop.id}-status`])}
                          onClick={() => handleUpdateRestaurant(shop.id, { status: 'suspended' })}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded border border-red-200 text-red-600 font-semibold disabled:opacity-60"
                        >
                          {busyActions[`rest-${shop.id}-status`] && (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          )}
                          <span>{lang === 'bn' ? 'স্থগিত করুন' : 'Suspend'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfirm({ kind: 'restaurant', id: shop.id, label: shop.name })
                        }
                        aria-label={`Delete shop ${shop.name}`}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Shop Products & Inventory Quick Manager */}
          <div
            data-testid="admin-shop-inventory-panel"
            className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-[#2E3138] flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#E21B70]" />
                  <span>
                    {lang === 'bn'
                      ? `শপ প্রোডাক্ট ও ইনভেন্টরি ম্যানেজার (${filteredShopProducts.length})`
                      : `Shop Products & Inventory Manager (${filteredShopProducts.length})`}
                  </span>
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  {lang === 'bn'
                    ? 'শপগুলোর প্রতিটি পণ্যের স্টক, সাইটে প্রদর্শন এবং মূল্য দ্রুত নিয়ন্ত্রণ করুন।'
                    : 'Manage grocery, pharmacy, fruits & daily essential SKUs across all shops.'}
                </p>
              </div>
              {shopStores.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    openCreateProductModal(
                      shopProductFilterId !== 'all'
                        ? Number(shopProductFilterId)
                        : filteredShops[0]?.id ?? shopStores[0]?.id
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন শপ পণ্য' : 'New Shop Product'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={shopProductSearch}
                  onChange={(e) => setShopProductSearch(e.target.value)}
                  placeholder={
                    lang === 'bn' ? 'শপ পণ্য বা ক্যাটাগরি খুঁজুন...' : 'Search shop product or category...'
                  }
                  className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-200 rounded-xl"
                />
              </div>

              <select
                value={shopProductFilterId}
                onChange={(e) => setShopProductFilterId(e.target.value)}
                aria-label="Filter shop products by shop"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">
                  {lang === 'bn' ? `সব শপ (${shopStores.length})` : `All Shops (${shopStores.length})`}
                </option>
                {shopStores.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {lang === 'bn' ? s.nameBn : s.name}
                  </option>
                ))}
              </select>

              <select
                value={shopProductStockFilter}
                onChange={(e) =>
                  setShopProductStockFilter(
                    e.target.value as 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'hidden'
                  )
                }
                aria-label="Filter shop products by stock status"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">{lang === 'bn' ? 'সব স্টক অবস্থা' : 'All Inventory'}</option>
                <option value="in_stock">{lang === 'bn' ? 'স্টকে আছে' : 'In Stock & Visible'}</option>
                <option value="low_stock">{lang === 'bn' ? 'কম স্টক' : 'Low Stock'}</option>
                <option value="out_of_stock">{lang === 'bn' ? 'স্টক শেষ' : 'Out of Stock'}</option>
                <option value="hidden">{lang === 'bn' ? 'সাইট থেকে লুকানো' : 'Hidden from Site'}</option>
              </select>

              <select
                data-testid="admin-shop-unit-filter"
                value={shopProductUnitFilter}
                onChange={(e) =>
                  setShopProductUnitFilter(e.target.value as 'all' | ProductStockUnit)
                }
                aria-label="Filter shop products by unit"
                className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white font-semibold"
              >
                <option value="all">{lang === 'bn' ? 'সব ইউনিট' : 'All Units'}</option>
                {PRODUCT_STOCK_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {lang === 'bn' ? u.labelBn : u.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {filteredShopProducts.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 text-center">
                {lang === 'bn'
                  ? 'এই ফিল্টারে কোনো শপ পণ্য পাওয়া যায়নি।'
                  : 'No shop products match the selected filter.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[580px] overflow-y-auto pr-1">
                {filteredShopProducts.map((item) => {
                  const shownOnSite =
                    item.isVisibleOnStorefront !== false && item.isAvailable !== false;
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
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                        shownOnSite ? 'border-neutral-200 bg-white' : 'border-red-200 bg-red-50/30'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={item.imageUrl || IMG_SHOP_BANNER}
                          alt={item.name}
                          className={`w-14 h-14 rounded-xl object-cover shrink-0 bg-neutral-100 ${
                            shownOnSite ? '' : 'opacity-60 grayscale'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {item.category}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200 tabular-nums">
                              {stockDisplay.packLabel}
                            </span>
                            {!shownOnSite && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                                {lang === 'bn' ? 'লুকানো' : 'Hidden'}
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-xs text-[#2E3138] truncate mt-1">
                            {lang === 'bn' ? item.nameBn : item.name}
                          </h4>
                          <p className="text-[11px] text-neutral-500 truncate">
                            {restaurantNameMap.get(item.restaurantId) || `Shop #${item.restaurantId}`}
                          </p>
                          <p className="text-xs font-bold text-[#E21B70] tabular-nums mt-0.5">
                            {formatBdt(item.discountPrice ?? item.price, lang)}
                            {item.discountPrice && (
                              <span className="ml-1.5 text-neutral-400 line-through font-normal">
                                {formatBdt(item.price, lang)}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <ProductStockControlBar
                        compact
                        item={item}
                        lang={lang}
                        busy={Boolean(busyActions[`prod-stock-detail-${item.id}`])}
                        onUpdateStock={handleUpdateProductStockDetails}
                      />

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-100">
                        <button
                          type="button"
                          disabled={Boolean(busyActions[`prod-vis-${item.id}`])}
                          onClick={() => handleQuickProductToggle(item, 'isVisibleOnStorefront')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 disabled:opacity-60 ${
                            shownOnSite
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {shownOnSite ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          <span>{shownOnSite ? 'Shown' : 'Hidden'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={
                            Boolean(busyActions[`prod-stock-in-${item.id}`]) ||
                            Boolean(busyActions[`prod-stock-out-${item.id}`])
                          }
                          onClick={() => handleSetProductStock(item, !item.inStock)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 disabled:opacity-60 ${
                            item.inStock
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {item.inStock ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <X className="w-3 h-3" />
                          )}
                          <span>{item.inStock ? 'In Stock' : 'Out of Stock'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProductModal(item)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-[11px] font-semibold text-neutral-700 inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyActions[`prod-del-${item.id}`])}
                          onClick={() => handleDeleteProduct(item)}
                          aria-label={`Delete product ${item.name}`}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'orders' ? (
        <div className="space-y-5">
          {/* Active Delivery Order Control Center */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Bike className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>
                      {lang === 'bn'
                        ? `অ্যাক্টিভ ডেলিভারি অর্ডার কন্ট্রোল (${activeDeliveryOrders.length})`
                        : `Active Delivery Order Control (${activeDeliveryOrders.length})`}
                    </span>
                  </h2>
                  <p className="text-xs text-neutral-500">
                    {lang === 'bn'
                      ? 'চলমান ডেলিভারি অর্ডার মনিটর করুন, রাইডার অ্যাসাইন করুন এবং হোমপেজ লাইভ ট্র্যাকিং বার নিয়ন্ত্রণ করুন।'
                      : 'Monitor live delivery orders, assign riders, track ETA on map, and control the Storefront Active Delivery Order bar.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingActiveBarToggle}
                  onClick={() =>
                    handleQuickStorefrontPatch(
                      { showActiveDeliveryBar: !storefrontForm.showActiveDeliveryBar },
                      !storefrontForm.showActiveDeliveryBar
                        ? lang === 'bn'
                          ? 'স্টোরফ্রন্টে Active Delivery Order বার চালু করা হয়েছে।'
                          : 'Storefront Active Delivery Order bar enabled.'
                        : lang === 'bn'
                        ? 'স্টোরফ্রন্টে Active Delivery Order বার বন্ধ করা হয়েছে।'
                        : 'Storefront Active Delivery Order bar hidden.'
                    )
                  }
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    storefrontForm.showActiveDeliveryBar
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-neutral-100 text-neutral-600 border-neutral-200 hover:bg-neutral-200'
                  }`}
                >
                  {lang === 'bn'
                    ? `হোমপেজ Active Delivery Bar: ${storefrontForm.showActiveDeliveryBar ? 'ON' : 'OFF'}`
                    : `Storefront Active Delivery Bar: ${storefrontForm.showActiveDeliveryBar ? 'ON' : 'OFF'}`}
                </button>
              </div>
            </div>

            {activeDeliveryOrders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-500 text-center">
                {lang === 'bn'
                  ? 'এই মুহূর্তে কোনো চলমান ডেলিভারি অর্ডার নেই।'
                  : 'No active delivery orders in progress right now.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeDeliveryOrders.map((o) => {
                  const isPinned = String(storefrontForm.featuredActiveOrderId || '') === String(o.id);
                  return (
                    <div
                      key={o.id}
                      className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${
                        isPinned
                          ? 'border-[#E21B70] bg-gradient-to-br from-[#FFF0F6] via-white to-emerald-50'
                          : 'border-emerald-200/80 bg-[#F9FFFC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono-nums font-bold text-[#2E3138] flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            <span>{o.orderNumber}</span>
                          </p>
                          <p className="font-semibold text-neutral-700 truncate mt-0.5">
                            {o.restaurantName}
                          </p>
                          <p className="text-[11px] text-neutral-500 truncate">
                            {o.customerName} · {o.deliveryArea} · ~{o.estimatedMinutes || 25} min ETA
                          </p>
                        </div>
                        <span className="font-bold text-[#E21B70] shrink-0">
                          {formatBdt(o.totalAmount, lang)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={normalizeOrderStatusOptionValue(o.status)}
                          aria-label={`Active order status for ${o.orderNumber}`}
                          onChange={(e) =>
                            handleOrderOverride(o.id, { status: e.target.value as OrderStatus })
                          }
                          className="px-2 py-1 border border-neutral-200 rounded-lg bg-white font-semibold text-[#2E3138]"
                        >
                          {ORDER_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {getFoodronOrderStatusLabel(st, lang)}
                            </option>
                          ))}
                        </select>
                        <select
                          value={o.riderUid || ''}
                          aria-label={`Assign rider for active ${o.orderNumber}`}
                          onChange={(e) =>
                            handleOrderOverride(o.id, {
                              status: o.status === 'ready' && e.target.value ? 'rider_assigned' : o.status,
                              riderUid: e.target.value || null,
                            })
                          }
                          className="px-2 py-1 border border-neutral-200 rounded-lg bg-white"
                        >
                          <option value="">Unassigned</option>
                          {riders.map((r) => (
                            <option key={r.uid} value={r.uid}>
                              {r.fullName} ({r.zone})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={savingActiveBarToggle}
                          onClick={() =>
                            handleQuickStorefrontPatch(
                              {
                                showActiveDeliveryBar: true,
                                featuredActiveOrderId: isPinned ? '' : String(o.id),
                              },
                              isPinned
                                ? 'Unpinned active order (auto mode restored).'
                                : `Pinned ${o.orderNumber} to Storefront Active Delivery Bar.`
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                            isPinned
                              ? 'bg-[#E21B70] text-white border-[#E21B70]'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                          }`}
                        >
                          {isPinned
                            ? lang === 'bn'
                              ? 'স্টোরফ্রন্টে পিনড'
                              : 'Pinned to Bar'
                            : lang === 'bn'
                            ? 'বার-এ পিন করুন'
                            : 'Pin to Storefront'}
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditOrderModal(o)}
                            aria-label={`Edit order ${o.orderNumber}`}
                            className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-[#2E3138] font-semibold inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {onTrackOrder && (
                            <button
                              type="button"
                              onClick={() => onTrackOrder(o.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#2E3138] hover:bg-black text-white font-semibold inline-flex items-center gap-1"
                            >
                              <LocateFixed className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'লাইভ ট্র্যাক' : 'Track Live'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setQrTarget({
                                title: lang === 'bn' ? `অর্ডার #${o.orderNumber} QR কোড` : `Order #${o.orderNumber} QR`,
                                subtitle: lang === 'bn' ? 'স্ক্যান করে লাইভ ট্র্যাকিং খুলুন' : 'Scan to open order live tracking',
                                value: `${window.location.origin}/?view=tracking&orderId=${o.id}${o.trackingToken ? `&token=${o.trackingToken}` : ''}`,
                              })
                            }
                            aria-label={`QR Code for order ${o.orderNumber}`}
                            className="px-2.5 py-1 rounded-lg border border-pink-200 bg-[#FFF0F6] text-[#E21B70] hover:bg-[#FFE3EF] font-semibold inline-flex items-center gap-1"
                          >
                            <QrCode className="w-3 h-3" />
                            <span>QR</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setBarcodeTarget({
                                title: lang === 'bn' ? `অর্ডার #${o.orderNumber} বারকোড` : `Order #${o.orderNumber} Barcode`,
                                subtitle: lang === 'bn' ? 'ইনভয়েস ও পার্সেল স্ক্যানার লেবেল' : 'Invoice, parcel & consignment Code 128 label',
                                codes: buildOrderBarcodeEntries(o).map((entry) => ({
                                  id: entry.id,
                                  label: lang === 'bn' ? entry.labelBn : entry.labelEn,
                                  value: entry.value,
                                  caption: lang === 'bn' ? entry.captionBn : entry.captionEn,
                                })),
                                metaLines: [
                                  `${o.restaurantName} · ${o.customerName} (${o.deliveryArea})`,
                                  `Total: ${formatBdt(o.totalAmount, lang)} (${o.paymentMethod.toUpperCase()})`,
                                ],
                              })
                            }
                            aria-label={`Barcode for order ${o.orderNumber}`}
                            className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white text-[#2E3138] hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                          >
                            <Barcode className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'বারকোড' : 'Barcode'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({ kind: 'order', id: o.id, label: o.orderNumber })
                            }
                            aria-label={`Delete order ${o.orderNumber}`}
                            className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {[
                  {
                    id: 'all' as const,
                    label: lang === 'bn' ? `সব অর্ডার (${orders.length})` : `All Orders (${orders.length})`,
                  },
                  {
                    id: 'pending_confirmation' as const,
                    label:
                      lang === 'bn'
                        ? `রেস্টুরেন্ট পেন্ডিং (${pendingConfirmationOrders.length})`
                        : `Pending Confirmation (${pendingConfirmationOrders.length})`,
                  },
                  {
                    id: 'accepted' as const,
                    label:
                      lang === 'bn'
                        ? `গৃহীত (${acceptedOrders.length})`
                        : `Accepted (${acceptedOrders.length})`,
                  },
                  {
                    id: 'rejected' as const,
                    label:
                      lang === 'bn'
                        ? `বাতিল / রিজেক্টেড (${rejectedOrders.length})`
                        : `Rejected (${rejectedOrders.length})`,
                  },
                  {
                    id: 'active' as const,
                    label:
                      lang === 'bn'
                        ? `চলমান অর্ডার (${activeDeliveryOrders.length})`
                        : `Active (${activeDeliveryOrders.length})`,
                  },
                  {
                    id: 'closed' as const,
                    label:
                      lang === 'bn'
                        ? `সম্পন্ন / বাতিল (${orders.length - activeDeliveryOrders.length})`
                        : `Closed (${orders.length - activeDeliveryOrders.length})`,
                  },
                ].map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setOrderFilter(flt.id)}
                    className={`px-3 py-1.5 rounded-xl border font-semibold transition-colors ${
                      orderFilter === flt.id
                        ? 'bg-[#E21B70] text-white border-[#E21B70]'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    {flt.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-80">
                <ScanBarcode className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={orderBarcodeSearch}
                  onChange={(e) => setOrderBarcodeSearch(e.target.value)}
                  aria-label={lang === 'bn' ? 'বারকোড বা অর্ডার নম্বর স্ক্যান করুন' : 'Scan or search barcode, order number, or consignment'}
                  placeholder={
                    lang === 'bn'
                      ? 'বারকোড / FD-1001 খুঁজুন...'
                      : 'Scan barcode or FD-1001...'
                  }
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:border-[#E21B70] text-xs font-mono-nums outline-none"
                />
              </div>
            </div>

            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-2">Order</th>
                  <th className="py-2">Restaurant</th>
                  <th className="py-2">Customer</th>
                  <th className="py-2">Status Control</th>
                  <th className="py-2">Assign Rider</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="border-b border-neutral-100">
                    <td className="py-2.5 font-mono-nums font-semibold">
                      {o.orderNumber}
                      <div className="text-[11px] text-neutral-400">
                        {o.paymentMethod.toUpperCase()} ({o.paymentStatus})
                      </div>
                    </td>
                    <td className="py-2.5">{o.restaurantName}</td>
                    <td className="py-2.5">
                      {o.customerName}
                      <div className="text-neutral-400">{o.deliveryArea}</div>
                    </td>
                    <td className="py-2.5">
                      <select
                        value={normalizeOrderStatusOptionValue(o.status)}
                        aria-label={`Order status for ${o.orderNumber}`}
                        onChange={(e) =>
                          handleOrderOverride(o.id, { status: e.target.value as OrderStatus })
                        }
                        className="px-2 py-1 border border-neutral-200 rounded bg-white font-semibold text-[#2E3138]"
                      >
                        {ORDER_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {getFoodronOrderStatusLabel(st, lang)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5">
                      <select
                        value={o.riderUid || ''}
                        aria-label={`Assign rider for ${o.orderNumber}`}
                        onChange={(e) =>
                          handleOrderOverride(o.id, {
                            status: o.status === 'ready' && e.target.value ? 'rider_assigned' : o.status,
                            riderUid: e.target.value || null,
                          })
                        }
                        className="px-2 py-1 border border-neutral-200 rounded bg-white"
                      >
                        <option value="">Unassigned</option>
                        {riders.map((r) => (
                          <option key={r.uid} value={r.uid}>
                            {r.fullName} ({r.zone})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 text-right font-semibold">{formatBdt(o.totalAmount, lang)}</td>
                    <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      {o.status === 'pending_confirmation' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOrderOverride(o.id, { status: 'accepted' })}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            {lang === 'bn' ? 'Accept' : 'Accept'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOrderOverride(o.id, { status: 'rejected' })}
                            className="px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-bold"
                          >
                            {lang === 'bn' ? 'Reject' : 'Reject'}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditOrderModal(o)}
                        aria-label={`Edit order ${o.orderNumber}`}
                        className="px-2 py-1 rounded border border-neutral-200 text-[#2E3138] font-semibold hover:border-[#E21B70] inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      {onTrackOrder && (
                        <button
                          type="button"
                          onClick={() => onTrackOrder(o.id)}
                          className="px-2 py-1 rounded border border-neutral-200 text-[#2E3138] font-semibold hover:border-[#E21B70]"
                        >
                          Track
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setBarcodeTarget({
                            title: lang === 'bn' ? `অর্ডার #${o.orderNumber} বারকোড` : `Order #${o.orderNumber} Barcode`,
                            subtitle: lang === 'bn' ? 'ইনভয়েস ও পার্সেল স্ক্যানার লেবেল' : 'Invoice, parcel & consignment Code 128 label',
                            codes: buildOrderBarcodeEntries(o).map((entry) => ({
                              id: entry.id,
                              label: lang === 'bn' ? entry.labelBn : entry.labelEn,
                              value: entry.value,
                              caption: lang === 'bn' ? entry.captionBn : entry.captionEn,
                            })),
                            metaLines: [
                              `${o.restaurantName} · ${o.customerName} (${o.deliveryArea})`,
                              `Total: ${formatBdt(o.totalAmount, lang)} (${o.paymentMethod.toUpperCase()})`,
                            ],
                          })
                        }
                        aria-label={`Table Barcode for order ${o.orderNumber}`}
                        className="px-2 py-1 rounded border border-neutral-200 text-[#2E3138] font-semibold hover:border-[#E21B70] inline-flex items-center gap-1"
                      >
                        <Barcode className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'বারকোড' : 'Barcode'}</span>
                      </button>
                      {o.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleRefundOrder(o.id)}
                          className="px-2.5 py-1 rounded border border-red-200 text-red-600 font-semibold hover:bg-red-50"
                        >
                          {lang === 'bn' ? 'রিফান্ড ও রিভার্স' : 'Cancel & Refund'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfirm({ kind: 'order', id: o.id, label: o.orderNumber })
                        }
                        aria-label={`Delete order ${o.orderNumber}`}
                        className="p-1.5 rounded border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-700 align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Restaurant & Customer Order Email Delivery Logs */}
          <div
            data-testid="admin-order-email-logs-card"
            className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#E21B70]" />
                <h3 className="font-bold text-sm text-[#2E3138]">
                  {lang === 'bn'
                    ? `অর্ডার ইমেইল ডেলিভারি লগ (${emailLogs.length})`
                    : `Restaurant & Customer Email Delivery Logs (${emailLogs.length})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => loadAdmin(true)}
                className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-neutral-700 inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
              </button>
            </div>
            {emailLogs.length === 0 ? (
              <p className="text-xs text-neutral-500">
                {lang === 'bn'
                  ? 'এখনো কোনো অর্ডার ইমেইল পাঠানো হয়নি।'
                  : 'No restaurant or customer order emails logged yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500">
                      <th className="py-2">Order</th>
                      <th className="py-2">Recipient Email</th>
                      <th className="py-2">Event / Subject</th>
                      <th className="py-2">Delivery Status</th>
                      <th className="py-2 text-right">Time / Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {emailLogs.slice(0, 25).map((log) => {
                      const role = resolveEmailLogRecipientRole(log.statusEvent, log.subject);
                      const rolePill =
                        role === 'admin'
                          ? { label: 'Admin', cls: 'bg-neutral-900 text-white' }
                          : role === 'restaurant'
                          ? { label: 'Restaurant Owner', cls: 'bg-[#FFF0F6] text-[#E21B70] border border-[#E21B70]/30' }
                          : role === 'rider'
                          ? { label: 'Rider', cls: 'bg-blue-50 text-blue-700 border border-blue-200' }
                          : { label: 'Customer', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' };
                      return (
                      <tr key={log.id} className="border-b border-neutral-100">
                        <td className="py-2 font-mono-nums font-bold">{log.orderNumber}</td>
                        <td className="py-2">
                          <span className={`inline-block mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${rolePill.cls}`}>
                            {rolePill.label}
                          </span>
                          <span>{log.recipientEmail}</span>
                        </td>
                        <td className="py-2">
                          <span className="font-semibold text-[#2E3138]">{log.statusEvent}</span>
                          <div className="text-[11px] text-neutral-400 truncate max-w-xs">{log.subject}</div>
                        </td>
                        <td className="py-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              log.providerStatus === 'sent'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {log.providerStatus === 'sent'
                              ? `Sent (${log.deliveryProvider})`
                              : `${log.providerStatus} (${log.deliveryProvider})`}
                          </span>
                        </td>
                        <td className="py-2 text-right whitespace-nowrap space-x-2">
                          <span className="text-[11px] text-neutral-400">
                            {new Date(log.sentAt).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            disabled={resendingLogId === log.id}
                            onClick={() => handleResendEmailLog(log.id)}
                            className="px-2 py-0.5 rounded border border-neutral-200 hover:border-[#E21B70] text-[11px] font-bold"
                          >
                            {resendingLogId === log.id ? 'Sending...' : 'Resend'}
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'finance' ? (
        <div className="space-y-6">
          {/* Delivery Charge, Zone/Distance Pricing & Rider Commission Configurator */}
          <form
            onSubmit={handleSaveDeliveryFinancialConfig}
            data-testid="admin-delivery-financial-config-form"
            className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-base text-[#2E3138]">
                  {lang === 'bn'
                    ? 'ডেলিভারি চার্জ (ঢাকা জোন ও দূরত্ব) এবং রাইডার কমিশন নীতি'
                    : 'Delivery Charge (Zone & Distance) & Rider Commission Configuration'}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {lang === 'bn'
                    ? 'গ্রাহক অনলাইনে খাবারের দাম দেবে এবং রাইডার হাতে ডেলিভারি চার্জ নেবে। Foodron কমিশন রাইডার ওয়ালেটে বকেয়া থাকবে।'
                    : 'Customers pay food price online; riders collect delivery charge in cash and owe Foodron commission in their wallet.'}
                </p>
              </div>
              <button
                type="submit"
                disabled={savingFinancialConfig}
                className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
              >
                {savingFinancialConfig
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving Rules...'
                  : lang === 'bn'
                  ? 'নীতি সংরক্ষণ করুন'
                  : 'Save Pricing & Commission Rules'}
              </button>
            </div>

            {/* 12 Dhaka Zones Delivery Charge Grid */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-600 mb-2">
                {lang === 'bn'
                  ? 'ঢাকার ১২টি জোনের ডেলিভারি চার্জ (৳)'
                  : 'Dhaka 12-Zone Base Delivery Charge (৳)'}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {DHAKA_ZONE_PRESETS.map((z) => (
                  <div
                    key={z.code}
                    className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#2E3138] truncate">{z.code}</p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {lang === 'bn' ? z.nameBn : z.name}
                      </p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      aria-label={`Delivery fee for ${z.label}`}
                      value={deliveryFinancialConfig.zoneFees[z.code] ?? z.defaultDeliveryFee}
                      onChange={(e) => {
                        const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          zoneFees: { ...prev.zoneFees, [z.code]: val },
                        }));
                      }}
                      className="w-16 px-2 py-1 rounded-lg border border-neutral-300 bg-white text-right font-bold tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Distance Pricing Rules */}
              <div className="rounded-xl border border-neutral-200 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[#2E3138]">
                    {lang === 'bn' ? 'দূরত্ব-ভিত্তিক চার্জ' : 'Distance Pricing Rules'}
                  </h3>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deliveryFinancialConfig.distancePricing.enabled}
                      onChange={(e) =>
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          distancePricing: {
                            ...prev.distancePricing,
                            enabled: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span>{lang === 'bn' ? 'সক্রিয়' : 'Enabled'}</span>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Base Km</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={deliveryFinancialConfig.distancePricing.baseDistanceKm}
                      onChange={(e) =>
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          distancePricing: {
                            ...prev.distancePricing,
                            baseDistanceKm: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Base Fee (৳)</label>
                    <input
                      type="number"
                      min={0}
                      value={deliveryFinancialConfig.distancePricing.baseFee}
                      onChange={(e) =>
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          distancePricing: {
                            ...prev.distancePricing,
                            baseFee: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Per Extra Km (৳)</label>
                    <input
                      type="number"
                      min={0}
                      value={deliveryFinancialConfig.distancePricing.perKmFee}
                      onChange={(e) =>
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          distancePricing: {
                            ...prev.distancePricing,
                            perKmFee: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Min / Max (৳)</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min={0}
                        value={deliveryFinancialConfig.distancePricing.minFee}
                        onChange={(e) =>
                          setDeliveryFinancialConfig((prev) => ({
                            ...prev,
                            distancePricing: {
                              ...prev.distancePricing,
                              minFee: Math.max(0, Math.round(Number(e.target.value) || 0)),
                            },
                          }))
                        }
                        className="w-1/2 px-2 py-1.5 rounded-lg border border-neutral-200 tabular-nums"
                      />
                      <input
                        type="number"
                        min={10}
                        value={deliveryFinancialConfig.distancePricing.maxFee}
                        onChange={(e) =>
                          setDeliveryFinancialConfig((prev) => ({
                            ...prev,
                            distancePricing: {
                              ...prev.distancePricing,
                              maxFee: Math.max(10, Math.round(Number(e.target.value) || 10)),
                            },
                          }))
                        }
                        className="w-1/2 px-2 py-1.5 rounded-lg border border-neutral-200 tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Rider Earning vs Foodron Commission Split */}
              <div className="rounded-xl border border-neutral-200 p-4 space-y-3 text-xs">
                <h3 className="font-bold text-[#2E3138]">
                  {lang === 'bn'
                    ? 'রাইডার আয় ও Foodron কমিশন'
                    : 'Rider Earning & Foodron Commission'}
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Rule Mode</label>
                    <select
                      value={deliveryFinancialConfig.riderEarningRule.mode}
                      onChange={(e) =>
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          riderEarningRule: {
                            ...prev.riderEarningRule,
                            mode: e.target.value === 'fixed' ? 'fixed' : 'percentage',
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white font-semibold"
                    >
                      <option value="percentage">Percentage of Delivery Fee (%)</option>
                      <option value="fixed">Fixed Rider Earning (৳)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">
                      {deliveryFinancialConfig.riderEarningRule.mode === 'percentage'
                        ? 'Rider Share (%)'
                        : 'Rider Fixed (৳)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={deliveryFinancialConfig.riderEarningRule.mode === 'percentage' ? 100 : 1000}
                      value={deliveryFinancialConfig.riderEarningRule.value}
                      onChange={(e) =>
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          riderEarningRule: {
                            ...prev.riderEarningRule,
                            value: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 font-bold tabular-nums"
                    />
                  </div>
                </div>
                {(() => {
                  const sampleSplit = calculateSplitOrderFinancials({
                    subtotal: 500,
                    discountAmount: 0,
                    deliveryFee: 60,
                    serviceFee: 0,
                    commissionType: 'percentage',
                    commissionRate: 15,
                    fixedCommission: 0,
                    paymentMethod: 'bkash',
                    riderEarningRule: deliveryFinancialConfig.riderEarningRule,
                  });
                  return (
                    <div className="rounded-lg bg-purple-50 border border-purple-200 p-2.5 space-y-1 text-[11px] text-purple-950 tabular-nums">
                      <p className="font-bold">Live Preview on ৳60 Delivery Charge:</p>
                      <p>
                        Cash Collected: <strong>৳60</strong> → Rider Keeps:{' '}
                        <strong className="text-emerald-700">
                          ৳{sampleSplit.riderEarningAmount}
                        </strong>{' '}
                        · Owed to Foodron:{' '}
                        <strong className="text-[#E21B70]">
                          ৳{sampleSplit.foodoraDeliveryCommission}
                        </strong>
                      </p>
                    </div>
                  );
                })()}
              </div>

              {/* Settlement Rules */}
              <div className="rounded-xl border border-neutral-200 p-4 space-y-2.5 text-xs">
                <h3 className="font-bold text-[#2E3138]">
                  {lang === 'bn' ? 'কমিশন সেটেলমেন্ট নিয়ম' : 'Commission Settlement Rules'}
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">
                      Max Outstanding Cap (৳)
                    </label>
                    <input
                      type="number"
                      min={50}
                      value={deliveryFinancialConfig.settlementRules.maxOutstandingLimit}
                      onChange={(e) =>
                        setDeliveryFinancialConfig((prev) => ({
                          ...prev,
                          settlementRules: {
                            ...prev.settlementRules,
                            maxOutstandingLimit: Math.max(
                              50,
                              Math.round(Number(e.target.value) || 50)
                            ),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 tabular-nums"
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-1">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deliveryFinancialConfig.settlementRules.autoBlockDispatchAboveLimit}
                        onChange={(e) =>
                          setDeliveryFinancialConfig((prev) => ({
                            ...prev,
                            settlementRules: {
                              ...prev.settlementRules,
                              autoBlockDispatchAboveLimit: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span>Block Dispatch Above Cap</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deliveryFinancialConfig.settlementRules.requireCashConfirmation}
                        onChange={(e) =>
                          setDeliveryFinancialConfig((prev) => ({
                            ...prev,
                            settlementRules: {
                              ...prev.settlementRules,
                              requireCashConfirmation: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span>Require Cash Confirm Checkbox</span>
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    Rider Settlement Instructions (No Automated Payouts)
                  </label>
                  <textarea
                    rows={2}
                    value={deliveryFinancialConfig.settlementRules.settlementInstructions}
                    onChange={(e) =>
                      setDeliveryFinancialConfig((prev) => ({
                        ...prev,
                        settlementRules: {
                          ...prev.settlementRules,
                          settlementInstructions: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 text-[11px]"
                  />
                </div>
              </div>
            </div>
          </form>

          {/* Complete Financial Records: Split Payment Transactions & Rider Wallet Ledger */}
          <div
            data-testid="admin-split-financial-records"
            className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-sm text-[#2E3138]">
                  {lang === 'bn'
                    ? 'সম্পূর্ণ পেমেন্ট ও ডেলিভারি লেনদেন রেকর্ড'
                    : 'Complete Split Payment & Rider Commission Records'}
                </h2>
                <p className="text-[11px] text-neutral-500">
                  {lang === 'bn'
                    ? 'অনলাইন ফুড পেমেন্ট, রাইডার ক্যাশ সংগ্রহ, রিফান্ড/রিভার্সাল এবং রাইডার কমিশন সেটেলমেন্ট'
                    : 'Separate records for Online Food Payments, Delivery Cash Collections, Refunds/Reversals & Rider Settlements'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  { id: 'all' as const, label: `All (${paymentTransactions.length})` },
                  { id: 'food_payment' as const, label: 'Food Payments (Online)' },
                  { id: 'delivery_cash' as const, label: 'Delivery Cash (Rider)' },
                  { id: 'reversals' as const, label: 'Refunds & Reversals' },
                  {
                    id: 'settlements' as const,
                    label: `Rider Wallet Ledger (${riderWalletLedger.length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTxFilter(f.id)}
                    className={`px-3 py-1 rounded-lg font-semibold border ${
                      txFilter === f.id
                        ? 'bg-[#E21B70] text-white border-[#E21B70]'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {txFilter === 'settlements' ? (
              <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                <table className="w-full text-xs text-left tabular-nums">
                  <thead className="bg-neutral-50 text-neutral-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Rider UID</th>
                      <th className="px-3 py-2">Entry Type</th>
                      <th className="px-3 py-2">Order / Ref</th>
                      <th className="px-3 py-2 text-right">Cash Collected</th>
                      <th className="px-3 py-2 text-right">Rider Share</th>
                      <th className="px-3 py-2 text-right">Commission +/-</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {riderWalletLedger.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-4 text-center text-neutral-500">
                          No rider wallet entries recorded yet.
                        </td>
                      </tr>
                    ) : (
                      riderWalletLedger.map((entry) => (
                        <tr key={entry.id}>
                          <td className="px-3 py-2 font-mono text-[11px]">{entry.riderUid}</td>
                          <td className="px-3 py-2 font-semibold capitalize">
                            {entry.entryType.replace(/_/g, ' ')}
                          </td>
                          <td className="px-3 py-2 text-neutral-600">
                            {entry.orderNumber || entry.referenceId || `#${entry.id}`}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {formatBdt(entry.cashCollected, lang)}
                          </td>
                          <td className="px-3 py-2 text-right text-emerald-700 font-semibold">
                            {formatBdt(entry.riderEarningDelta, lang)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {entry.commissionSettledDelta > 0 ? (
                              <span className="text-emerald-700">
                                Settled {formatBdt(entry.commissionSettledDelta, lang)}
                              </span>
                            ) : (
                              <span>{formatBdt(entry.commissionOwedDelta, lang)}</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                <table className="w-full text-xs text-left tabular-nums">
                  <thead className="bg-neutral-50 text-neutral-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Order</th>
                      <th className="px-3 py-2">Transaction Kind</th>
                      <th className="px-3 py-2">Method &amp; Flow</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {(() => {
                      const rows = paymentTransactions.filter((t) => {
                        if (txFilter === 'food_payment') return t.txKind === 'food_payment';
                        if (txFilter === 'delivery_cash') return t.txKind === 'delivery_cash';
                        if (txFilter === 'reversals') {
                          return t.txKind === 'food_refund' || t.txKind === 'delivery_reversal';
                        }
                        return true;
                      });
                      if (rows.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} className="px-3 py-4 text-center text-neutral-500">
                              No split payment transactions in this filter yet.
                            </td>
                          </tr>
                        );
                      }
                      return rows.map((tx) => (
                        <tr key={tx.id}>
                          <td className="px-3 py-2 font-mono font-semibold text-[#2E3138]">
                            {tx.orderNumber}
                          </td>
                          <td className="px-3 py-2 capitalize font-semibold">
                            {tx.txKind.replace(/_/g, ' ')}
                          </td>
                          <td className="px-3 py-2 text-neutral-600">
                            {tx.paymentMethod.toUpperCase()} · {tx.payerRole} → {tx.recipientRole}
                            {tx.gatewayTxId ? ` (${tx.gatewayTxId})` : ''}
                          </td>
                          <td className="px-3 py-2 uppercase font-bold text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                tx.status === 'succeeded'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : tx.status === 'refunded' || tx.status === 'cancelled'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-[#2E3138]">
                            {formatBdt(tx.amount, lang)}
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-5 overflow-x-auto">
              <h2 className="font-bold text-sm text-[#2E3138] mb-3">
                {lang === 'bn' ? 'প্ল্যাটফর্ম কমিশন লেজার' : 'Platform Commission Ledger'}
              </h2>
              <table className="w-full text-xs text-left tabular-nums">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2">Entry</th>
                    <th className="py-2">Note</th>
                    <th className="py-2 text-right">Commission</th>
                    <th className="py-2 text-right">Vendor Net</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((l) => (
                    <tr key={l.id} className="border-b border-neutral-100">
                      <td className="py-2 font-semibold uppercase">{l.entryType.replace('_', ' ')}</td>
                      <td className="py-2 text-neutral-600">{l.note}</td>
                      <td
                        className={`py-2 text-right font-bold ${
                          l.commissionAmount < 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatBdt(l.commissionAmount, lang)}
                      </td>
                      <td className="py-2 text-right">{formatBdt(l.netRestaurantAmount, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
              <h2 className="font-bold text-sm text-[#2E3138]">
                {lang === 'bn' ? 'রেস্টুরেন্ট পেআউট অনুমোদন' : 'Restaurant Payout Queue'}
              </h2>
              {payouts.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl border border-neutral-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#2E3138]">{p.restaurantName}</p>
                    <p className="text-neutral-500 tabular-nums">
                      {formatBdt(p.amount, lang)} · {p.method.toUpperCase()} ({p.accountNumber})
                    </p>
                  </div>
                  {p.status === 'pending' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePayoutDecision(p.id, 'paid')}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                      >
                        Pay
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePayoutDecision(p.id, 'rejected')}
                        className="px-2.5 py-1 rounded border border-red-200 text-red-600 font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="font-bold uppercase text-neutral-600">{p.status}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : tab === 'coupons' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateCoupon}
            className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-5 space-y-3 h-fit"
          >
            <h2 className="font-bold text-sm text-[#2E3138]">
              {lang === 'bn' ? 'নতুন অফার ও প্রোমো কুপন তৈরি করুন' : 'Create Offer / Promo Coupon'}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Code (e.g. EID100)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-200 rounded-lg uppercase"
              />
              <select
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as 'percentage' | 'fixed' | 'free_delivery')}
                className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
              >
                <option value="fixed">Fixed BDT Off</option>
                <option value="percentage">Percentage Off</option>
                <option value="free_delivery">Free Delivery</option>
              </select>
            </div>
            <input
              required
              placeholder="Campaign Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                placeholder="Value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-200 rounded-lg"
              />
              <input
                type="number"
                placeholder="Min Order (৳)"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-200 rounded-lg"
              />
              <input
                type="number"
                placeholder="Max Discount (৳)"
                value={couponMaxDiscount}
                onChange={(e) => setCouponMaxDiscount(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-200 rounded-lg"
              />
              <input
                type="number"
                placeholder="Usage Limit"
                value={couponUsageLimit}
                onChange={(e) => setCouponUsageLimit(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-200 rounded-lg"
              />
            </div>
            <select
              value={couponRestId}
              onChange={(e) => setCouponRestId(e.target.value)}
              aria-label="Coupon restaurant scope"
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
            >
              <option value="">All Restaurants (Platform-wide)</option>
              {restaurants.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  Only: {r.name}
                </option>
              ))}
            </select>
            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-neutral-700">
                {lang === 'bn' ? 'মেয়াদ শেষের সময় (ঐচ্ছিক)' : 'Offer Expiry / Valid Until (Optional)'}
              </label>
              <input
                type="datetime-local"
                value={couponExpiresAt}
                onChange={(e) => setCouponExpiresAt(e.target.value)}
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
                      setCouponExpiresAt(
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
                {couponExpiresAt && (
                  <button
                    type="button"
                    onClick={() => setCouponExpiresAt('')}
                    className="px-2 py-1 rounded-md border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-500 hover:text-red-600"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#E21B70] text-white text-xs font-semibold"
            >
              {lang === 'bn' ? 'অফার / কুপন প্রকাশ করুন' : 'Publish Offer / Coupon'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-5 space-y-2.5">
            <h3 className="font-bold text-sm text-[#2E3138]">
              {lang === 'bn'
                ? `সকল অফার ও কুপন (${coupons.length})`
                : `Marketplace & Restaurant Offers (${coupons.length})`}
            </h3>
            {coupons.map((c) => {
              const expMs = c.expiresAt ? Date.parse(c.expiresAt) : Number.NaN;
              const expMeta = Number.isFinite(expMs)
                ? formatOfferRemainingTime(expMs, Date.now(), lang, 'coupon_expiry')
                : null;
              return (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-neutral-100 pb-2.5"
              >
                <div>
                  <span className="font-mono-nums font-bold text-[#E21B70]">{c.code}</span> — {c.title}
                  <p className="text-[11px] text-neutral-400 tabular-nums">
                    Type: {c.type} · Value: {c.value} · Min ৳{c.minOrder} · Max ৳{c.maxDiscount ?? 300}
                    {typeof c.usedCount === 'number' ? ` · Used ${c.usedCount}/${c.usageLimit ?? 1000}` : ''}
                    {c.restaurantId
                      ? ` · ${restaurantNameMap.get(c.restaurantId) || `Rest #${c.restaurantId}`}`
                      : ''}
                    {expMeta ? ` · ${expMeta.fullText}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditCouponModal(c)}
                    aria-label={`Edit coupon ${c.code}`}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyActions[`coupon-toggle-${c.id}`])}
                    onClick={() => handleToggleCoupon(c)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold disabled:opacity-60 ${
                      c.isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                    }`}
                  >
                    {busyActions[`coupon-toggle-${c.id}`] && (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    )}
                    <span>{c.isActive ? 'Active' : 'Paused'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm({ kind: 'coupon', id: c.id, label: c.code })}
                    aria-label={`Delete coupon ${c.code}`}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      ) : tab === 'users' ? (
        <div className="space-y-5">
          {/* Admin & Super Admin Governance Policy */}
          <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[#E21B70] shrink-0" />
              <div>
                <p className="font-bold text-[#2E3138]">
                  {lang === 'bn'
                    ? 'সুপার অ্যাডমিন ও রোল অ্যাক্সেস কন্ট্রোল'
                    : 'Admin & Super Admin Access Governance'}
                </p>
                <p className="text-neutral-600 mt-0.5">
                  {lang === 'bn'
                    ? `পাবলিক সাইট থেকে কেউ সুপার অ্যাডমিন হতে পারবে না। শুধুমাত্র যাচাইকৃত সুপার অ্যাডমিন (${PRIMARY_SUPER_ADMIN_EMAIL}, ${ADMIN_PIN_DEFAULT_EMAIL}) অ্যাডমিন/সুপার অ্যাডমিন রোল নিয়ন্ত্রণ করবেন।`
                    : `Public role-switching to Super Admin is locked. Only verified Super Admins can assign or modify Admin & Super Admin roles, and ${PRIMARY_SUPER_ADMIN_EMAIL} & ${ADMIN_PIN_DEFAULT_EMAIL} are protected.`}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#2E3138] text-white font-semibold">
              {currentUser.email} ({currentUser.role})
            </span>
          </div>

          {/* 12-Zone Dhaka Rider Coverage Grid + Interactive Map Zone Editor */}
          {adminZoneOverlays.length > 0 && (
            <div
              data-testid="admin-dhaka-zone-coverage-grid"
              className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm text-[#2E3138]">
                    {lang === 'bn'
                      ? 'ঢাকার রাইডার জোন ম্যাপ এডিটর ও কাভারেজ ম্যাট্রিক্স'
                      : 'Dhaka Rider Zone Coverage & Interactive Map Editor'}
                  </h2>
                  <p className="text-[11px] text-neutral-500">
                    {lang === 'bn'
                      ? 'যেকোনো জোন সিলেক্ট করে ম্যাপে পিন সরান, রেডিয়াস (মি.) এবং ডেলিভারি রেট সরাসরি এডিট করুন'
                      : 'Click any zone card or map marker to move its center on the map, adjust coverage radius, or add custom zones'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                    {adminZoneOverlays.filter((z) => z.hasActiveCoverage && z.isEnabled !== false).length} /{' '}
                    {adminZoneOverlays.filter((z) => z.isEnabled !== false).length} Zones Covered
                  </span>
                  <button
                    type="button"
                    data-testid="admin-add-zone-btn"
                    onClick={handleAddCustomZoneOnMap}
                    className="px-3 py-1.5 rounded-lg border border-[#E21B70]/40 bg-[#FFF0F6] hover:bg-[#FCE6EE] text-[#E21B70] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'নতুন জোন যোগ করুন' : 'Add Zone on Map'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="admin-save-zone-map-btn"
                    disabled={savingZoneMap}
                    onClick={handleSaveZoneMapConfig}
                    className="px-3.5 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
                  >
                    {savingZoneMap
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'জোন ম্যাপ সংরক্ষণ করুন'
                      : 'Save Zone Map'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
                {adminZoneOverlays.map((z) => {
                  const isEditingThis = editingZoneOverlay?.zoneCode === z.zoneCode;
                  return (
                    <button
                      key={z.zoneCode}
                      type="button"
                      data-testid={`admin-zone-card-${z.zoneCode}`}
                      onClick={() => setEditingZoneCode(z.zoneCode)}
                      className={`text-left rounded-xl border p-3 space-y-1 transition-all ${
                        isEditingThis
                          ? 'border-[#E21B70] ring-2 ring-[#E21B70]/25 bg-[#FFF5F9]'
                          : z.isEnabled === false
                          ? 'border-neutral-200 bg-neutral-100 opacity-70 hover:border-neutral-400'
                          : z.hasActiveCoverage
                          ? 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-500'
                          : 'border-neutral-200 bg-neutral-50 hover:border-[#E21B70]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-[#2E3138]">{z.zoneCode}</span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            isEditingThis
                              ? 'bg-[#E21B70] text-white'
                              : z.isEnabled === false
                              ? 'bg-neutral-300 text-neutral-700'
                              : z.hasActiveCoverage
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isEditingThis
                            ? lang === 'bn'
                              ? 'এডিট হচ্ছে'
                              : 'Editing'
                            : z.isEnabled === false
                            ? lang === 'bn'
                              ? 'বন্ধ'
                              : 'Disabled'
                            : z.hasActiveCoverage
                            ? 'Ready'
                            : 'Needs Riders'}
                        </span>
                      </div>
                      <p className="font-semibold text-neutral-700 truncate">
                        {lang === 'bn' ? z.zoneNameBn : z.zoneName}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-neutral-600 tabular-nums pt-0.5">
                        <span>
                          {z.onlineCount} online / {z.approvedCount} ok · {(z.radiusMeters / 1000).toFixed(1)} km
                        </span>
                        <span className="font-bold text-[#E21B70]">৳{z.deliveryFee}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Map & Selected Zone Inspector */}
              {editingZoneOverlay && (
                <div
                  data-testid="admin-zone-map-editor"
                  className="pt-3 border-t border-neutral-100 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                >
                  <div className="lg:col-span-7 space-y-2">
                    <DhakaMapPicker
                      mapsApiKey={mapsApiKey}
                      lang={lang}
                      center={{
                        lat: editingZoneOverlay.lat,
                        lng: editingZoneOverlay.lng,
                      }}
                      markerLabel={`${editingZoneOverlay.zoneCode} — ${editingZoneOverlay.zoneName}`}
                      riderZones={adminZoneOverlays}
                      showRiderZones
                      selectedZoneCode={editingZoneOverlay.zoneCode}
                      editableZoneCode={editingZoneOverlay.zoneCode}
                      onSelectZoneOverlay={(z) => setEditingZoneCode(z.zoneCode)}
                      onMoveEditableZone={({ zoneCode, lat, lng }) =>
                        updateZoneMapArea(zoneCode, { lat, lng })
                      }
                      fitMode="dhaka_zones"
                      hideUserMarker
                      hidePositioningControls
                      disableInteractiveOriginLine
                      interactive
                      heightClass="h-[340px] sm:h-[400px]"
                    />
                    <p className="text-[11px] text-neutral-500">
                      {lang === 'bn'
                        ? 'টিপস: যেকোনো জোন ব্যাজ সিলেক্ট করে ম্যাপের যেকোনো জায়গায় ক্লিক করুন অথবা গোলাপি পিনটি টেনে জোন এরিয়া সরান।'
                        : 'Tip: Select a zone badge or card, then click anywhere on the map or drag its pink pin to reposition that zone.'}
                    </p>
                  </div>

                  <div
                    data-testid="admin-zone-inspector"
                    className="lg:col-span-5 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#E21B70]">
                          {lang === 'bn' ? 'সিলেক্টেড জোন প্রোপার্টি' : 'Editing Zone Properties'}
                        </p>
                        <h3 className="font-extrabold text-sm text-[#2E3138]">
                          {editingZoneOverlay.zoneCode} —{' '}
                          {lang === 'bn' ? editingZoneOverlay.zoneNameBn : editingZoneOverlay.zoneName}
                        </h3>
                      </div>
                      <select
                        aria-label="Select zone to edit on map"
                        value={editingZoneOverlay.zoneCode}
                        onChange={(e) => setEditingZoneCode(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white font-bold text-xs"
                      >
                        {adminZoneOverlays.map((z) => (
                          <option key={z.zoneCode} value={z.zoneCode}>
                            {z.zoneCode} — {z.zoneName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-semibold text-neutral-700 mb-1">
                          {lang === 'bn' ? 'জোন নাম (English)' : 'Zone Name (EN)'}
                        </label>
                        <input
                          type="text"
                          value={editingZoneOverlay.zoneName}
                          onChange={(e) =>
                            updateZoneMapArea(editingZoneOverlay.zoneCode, {
                              name: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-neutral-700 mb-1">
                          {lang === 'bn' ? 'জোন নাম (বাংলা)' : 'Zone Name (BN)'}
                        </label>
                        <input
                          type="text"
                          value={editingZoneOverlay.zoneNameBn}
                          onChange={(e) =>
                            updateZoneMapArea(editingZoneOverlay.zoneCode, {
                              nameBn: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-neutral-700">
                          {lang === 'bn' ? 'কাভারেজ রেডিয়াস' : 'Coverage Radius'}
                        </label>
                        <span className="font-extrabold text-[#E21B70] tabular-nums">
                          {(editingZoneOverlay.radiusMeters / 1000).toFixed(1)} km ({editingZoneOverlay.radiusMeters} m)
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Zone coverage radius meters"
                        min={500}
                        max={8000}
                        step={100}
                        value={editingZoneOverlay.radiusMeters}
                        onChange={(e) =>
                          updateZoneMapArea(editingZoneOverlay.zoneCode, {
                            radiusMeters: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#E21B70]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-semibold text-neutral-700 mb-1">
                          {lang === 'bn' ? 'ডেলিভারি ফি (৳)' : 'Delivery Fee (৳)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={editingZoneOverlay.deliveryFee}
                          onChange={(e) =>
                            updateZoneMapArea(editingZoneOverlay.zoneCode, {
                              deliveryFee: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-neutral-700 mb-1">
                          {lang === 'bn' ? 'সেন্টার কোঅর্ডিনেট' : 'Center Coordinates'}
                        </label>
                        <div className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-[11px] font-mono-nums text-neutral-600 truncate">
                          {editingZoneOverlay.lat.toFixed(4)}, {editingZoneOverlay.lng.toFixed(4)}
                        </div>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 font-semibold text-neutral-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={editingZoneOverlay.isEnabled !== false}
                        onChange={(e) =>
                          updateZoneMapArea(editingZoneOverlay.zoneCode, {
                            isEnabled: e.target.checked,
                          })
                        }
                        className="accent-[#E21B70]"
                      />
                      <span>
                        {lang === 'bn'
                          ? 'কাস্টমার ও রাইডার ম্যাপে এই জোন চালু রাখুন'
                          : 'Zone active & visible on customer & rider maps'}
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200">
                      {DHAKA_ZONE_PRESETS.some((p) => p.code === editingZoneOverlay.zoneCode) ? (
                        <button
                          type="button"
                          onClick={() => {
                            const preset = DHAKA_ZONE_PRESETS.find(
                              (p) => p.code === editingZoneOverlay.zoneCode
                            );
                            if (preset) {
                              updateZoneMapArea(preset.code, {
                                name: preset.name,
                                nameBn: preset.nameBn,
                                lat: preset.lat,
                                lng: preset.lng,
                                radiusMeters: preset.radiusMeters,
                                deliveryFee: preset.defaultDeliveryFee,
                                isEnabled: true,
                              });
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-[#E21B70] text-[11px] font-semibold text-neutral-700 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'ডিফল্ট রিসেট' : 'Reset Default'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid={`admin-delete-zone-btn-${editingZoneOverlay.zoneCode}`}
                          onClick={() => handleDeleteCustomZoneOnMap(editingZoneOverlay.zoneCode)}
                          className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[11px] font-semibold text-red-700 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'কাস্টম জোন মুছুন' : 'Delete Custom Zone'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={savingZoneMap}
                        onClick={handleSaveZoneMapConfig}
                        className="px-4 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
                      >
                        {savingZoneMap
                          ? lang === 'bn'
                            ? 'সংরক্ষণ হচ্ছে...'
                            : 'Saving...'
                          : lang === 'bn'
                          ? 'জোন পরিবর্তন সেভ করুন'
                          : 'Save Zone Changes'}
                      </button>
                    </div>

                    {Object.values(deliveryFinancialConfig.restaurantZoneOverrides || {}).length > 0 && (
                      <div className="pt-2 border-t border-neutral-200 text-[11px] text-neutral-600">
                        <span className="font-bold text-[#2E3138]">
                          {lang === 'bn' ? 'রেস্টুরেন্ট কাস্টম জোন:' : 'Restaurant Owner Custom Zones:'}
                        </span>{' '}
                        {Object.values(deliveryFinancialConfig.restaurantZoneOverrides || {})
                          .map((ov) => `${ov.zoneName} (৳${ov.deliveryFee}, ${(ov.radiusMeters / 1000).toFixed(1)} km)`)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Shortcut Banner to Dedicated Riders & Live Track Tab */}
          <div className="bg-gradient-to-r from-[#FFF5F9] via-white to-emerald-50/40 rounded-2xl border border-[#E21B70]/25 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E21B70] text-white flex items-center justify-center shrink-0">
                <Bike className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-[#2E3138]">
                  {lang === 'bn'
                    ? `সব রাইডার লিস্ট, লাইভ ট্র্যাকিং, সম্পূর্ণ তথ্য ও যোগাযোগ (${riders.length})`
                    : `All Riders Directory, Live Map Tracking, Full Info & Contact (${riders.length})`}
                </h2>
                <p className="text-[11px] text-neutral-600 mt-0.5">
                  {lang === 'bn'
                    ? `অনুমোদনের অপেক্ষায়: ${riders.filter((r) => r.status === 'pending').length} জন · অনলাইন: ${riders.filter((r) => r.status === 'approved' && r.isAvailable).length} জন`
                    : `Pending approval: ${riders.filter((r) => r.status === 'pending').length} · Online ready: ${riders.filter((r) => r.status === 'approved' && r.isAvailable).length} · Call / WhatsApp / SMS / App Alert`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('riders')}
              className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'রাইডার লিস্ট ও ট্র্যাক খুলুন →' : 'Open Riders & Live Track →'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6">
            <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-[#2E3138]">Platform Users & Roles ({users.length})</h2>
                <button
                  type="button"
                  onClick={openCreateUserModal}
                  className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন ইউজার' : 'Add User'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'নাম বা ইমেইল খুঁজুন...' : 'Search name or email...'}
                  className="px-2.5 py-1.5 border border-neutral-200 rounded-lg"
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  aria-label="Filter users by role"
                  className="px-2.5 py-1.5 border border-neutral-200 rounded-lg bg-white font-semibold"
                >
                  <option value="all">All Roles</option>
                  <option value="customer">customer</option>
                  <option value="restaurant_owner">restaurant_owner</option>
                  <option value="rider">rider</option>
                  <option value="admin">admin</option>
                  <option value="super_admin">super_admin</option>
                </select>
              </div>
              {users
                .filter((u) => {
                  const roleOk = userRoleFilter === 'all' || u.role === userRoleFilter;
                  const q = userSearch.trim().toLowerCase();
                  const qOk =
                    !q ||
                    u.fullName.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q);
                  return roleOk && qOk;
                })
                .map((u) => {
                const isPrimaryOwner = isProtectedSuperAdminEmail(u.email);
                const canManagePrivileged = currentUser.role === 'super_admin';
                const rowLocked =
                  isPrimaryOwner ||
                  (!canManagePrivileged && (u.role === 'super_admin' || u.role === 'admin'));
                const deleteCheck = canActorDeleteUserAccount({
                  actorUid: currentUser.uid,
                  actorRole: currentUser.role,
                  targetUid: u.uid,
                  targetEmail: u.email,
                  targetRole: u.role,
                });
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-neutral-100 pb-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-semibold text-[#2E3138]">{u.fullName}</p>
                        {isPrimaryOwner && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FFF0F6] text-[#E21B70] text-[10px] font-bold">
                            PRIMARY OWNER
                          </span>
                        )}
                      </div>
                      <p className="text-neutral-500">
                        {u.email}
                        {u.phone ? ` · ${u.phone}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={u.role}
                        disabled={rowLocked}
                        aria-label={`Role for ${u.email}`}
                        onChange={(e) => handleUpdateUser(u, { role: e.target.value })}
                        className="px-2 py-1 border border-neutral-200 rounded bg-white font-semibold disabled:opacity-50"
                      >
                        <option value="customer">customer</option>
                        <option value="restaurant_owner">restaurant_owner</option>
                        <option value="rider">rider</option>
                        {canManagePrivileged && <option value="admin">admin</option>}
                        {canManagePrivileged && <option value="super_admin">super_admin</option>}
                        {!canManagePrivileged && (u.role === 'admin' || u.role === 'super_admin') && (
                          <option value={u.role}>{u.role}</option>
                        )}
                      </select>
                      <button
                        type="button"
                        disabled={rowLocked}
                        onClick={() => openEditUserModal(u)}
                        aria-label={`Edit user ${u.email}`}
                        className="px-2 py-1 rounded border border-neutral-200 hover:border-[#E21B70] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={
                          isPrimaryOwner ||
                          currentUser.uid === u.uid ||
                          rowLocked ||
                          Boolean(busyActions[`user-${u.id}-status`])
                        }
                        onClick={() =>
                          handleUpdateUser(u, { status: u.status === 'suspended' ? 'active' : 'suspended' })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-semibold disabled:opacity-40 ${
                          u.status === 'suspended'
                            ? 'border-emerald-200 text-emerald-700'
                            : 'border-red-200 text-red-600'
                        }`}
                      >
                        {busyActions[`user-${u.id}-status`] && (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        )}
                        <span>{u.status === 'suspended' ? 'Activate' : 'Suspend'}</span>
                      </button>
                      {deleteCheck.allowed && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({ kind: 'user', id: u.id, label: u.email })
                          }
                          aria-label={`Delete user ${u.email}`}
                          className="p-1.5 rounded border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        </div>
      ) : tab === 'riders' ? (
        <AdminRidersPanel
          lang={lang}
          mapsApiKey={mapsApiKey}
          riders={safeRiders}
          orders={safeOrders}
          restaurants={safeRestaurants}
          dhakaZoneCoverage={dhakaZoneCoverage}
          deliveryFinancialConfig={deliveryFinancialConfig}
          adminZoneOverlays={adminZoneOverlays}
          selectedRiderId={selectedRiderId}
          onSelectRiderId={setSelectedRiderId}
          onUpdateRider={handleUpdateRider}
          onOrderOverride={(orderId, patch) =>
            handleOrderOverride(orderId, patch as { status: OrderStatus; riderUid?: string | null })
          }
          onTrackOrder={onTrackOrder}
          onOpenCreateRider={openCreateRiderModal}
          onOpenEditRider={openEditRiderModal}
          onDeleteRider={(r) => setDeleteConfirm({ kind: 'rider', id: r.id, label: r.fullName })}
          onOpenSettleModal={(r) => {
            setSettleModalRider(r);
            setSettleAmount(String(Math.max(0, r.walletSummary?.outstandingCommission || 0)));
          }}
          onRefresh={() => loadAdmin()}
          onFeedback={setFeedback}
          onError={setErrorMsg}
        />
      ) : tab === 'messages' ? (
        <div
          data-testid="admin-messages-panel"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-white rounded-2xl border border-neutral-200 p-5 min-h-[560px]"
        >
          {/* All Establishments (Restaurants & Shops) Thread List */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-neutral-200 pb-4 lg:pb-0 lg:pr-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? `সকল প্রতিষ্ঠান (${filteredMessageThreads.length})`
                    : `All Establishments (${filteredMessageThreads.length})`}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => void loadAdmin(true)}
                className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:border-[#E21B70]"
                title="Refresh messages"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={messageSearch}
                onChange={(e) => setMessageSearch(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'রেস্টুরেন্ট বা শপের নাম, এলাকা, ফোন খুঁজুন...'
                    : 'Search store, shop, area, phone...'
                }
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-200 rounded-xl focus:outline-none focus:border-[#E21B70]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {[
                {
                  id: 'all' as const,
                  label:
                    lang === 'bn'
                      ? `সব (${enrichedMessageThreads.length})`
                      : `All (${enrichedMessageThreads.length})`,
                },
                {
                  id: 'restaurant' as const,
                  label:
                    lang === 'bn'
                      ? `রেস্টুরেন্ট (${restaurantStores.length})`
                      : `Restaurants (${restaurantStores.length})`,
                },
                {
                  id: 'shop' as const,
                  label:
                    lang === 'bn'
                      ? `শপ (${shopStores.length})`
                      : `Shops (${shopStores.length})`,
                },
                {
                  id: 'unread' as const,
                  label:
                    lang === 'bn'
                      ? `অপঠিত (${enrichedMessageThreads.filter((t) => t.unreadForAdmin > 0).length})`
                      : `Unread (${enrichedMessageThreads.filter((t) => t.unreadForAdmin > 0).length})`,
                },
              ].map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => setMessageStoreTypeFilter(flt.id)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                    messageStoreTypeFilter === flt.id
                      ? 'bg-[#2E3138] text-white border-[#2E3138]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredMessageThreads.length === 0 ? (
                <p className="text-xs text-neutral-500 text-center py-8">
                  {lang === 'bn'
                    ? 'কোনো প্রতিষ্ঠান পাওয়া যায়নি।'
                    : 'No matching establishments found.'}
                </p>
              ) : (
                filteredMessageThreads.map((t) => {
                  const isSelected = selectedMessageRestId === t.restaurantId;
                  return (
                    <button
                      key={t.restaurantId}
                      type="button"
                      data-testid={`admin-message-thread-${t.restaurantId}`}
                      onClick={() => void handleSelectMessageThread(t.restaurantId)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        isSelected
                          ? 'bg-[#FFF0F6] border-[#E21B70]'
                          : 'bg-[#FAFAFB] border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                              t.storeType === 'shop'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {t.storeType === 'shop' ? 'Shop' : 'Rest'}
                          </span>
                          <span className="text-xs font-bold text-[#2E3138] truncate">
                            {lang === 'bn' ? t.restaurantNameBn : t.restaurantName}
                          </span>
                        </div>
                        {t.unreadForAdmin > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E21B70] text-white text-[10px] font-bold tabular-nums shrink-0">
                            {t.unreadForAdmin}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-500 truncate mt-1">
                        {t.lastMessage ||
                          (t.area
                            ? `${t.area} · ${
                                lang === 'bn' ? 'যোগাযোগ শুরু করুন' : 'Tap to contact'
                              }`
                            : lang === 'bn'
                            ? 'এখনো কোনো মেসেজ নেই'
                            : 'No messages yet')}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Conversation */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-3">
            {selectedMessageRestId && activeMessageThread ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-[#2E3138]">
                        {lang === 'bn'
                          ? activeMessageThread.restaurantNameBn
                          : activeMessageThread.restaurantName}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          activeMessageThread.storeType === 'shop'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {activeMessageThread.storeType === 'shop' ? 'Shop' : 'Restaurant'}
                      </span>
                      {activeMessageThread.area && (
                        <span className="text-[11px] text-neutral-500">
                          · {activeMessageThread.area}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      {lang === 'bn'
                        ? 'সরাসরি ২-মুখী ইন-অ্যাপ চ্যাট ও ফোন/ইমেইল/হোয়াটসঅ্যাপ যোগাযোগ'
                        : 'Direct 2-way in-app chat & Phone / Email / WhatsApp contact'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {activeMessageThread.phone && (
                      <>
                        <a
                          href={`tel:${activeMessageThread.phone.replace(/[^\d+]/g, '')}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-[#E21B70] text-neutral-700 font-semibold"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#E21B70]" />
                          <span>{activeMessageThread.phone}</span>
                        </a>
                        <a
                          href={buildWhatsAppSupportUrl(
                            activeMessageThread.phone,
                            `Hello ${activeMessageThread.restaurantName}, message from Foodron BD Admin:`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold"
                        >
                          <span>WhatsApp</span>
                        </a>
                      </>
                    )}
                    {activeMessageThread.email && (
                      <a
                        href={`mailto:${activeMessageThread.email}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'ইমেইল' : 'Email'}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[340px] p-3 bg-[#FAFAFB] rounded-xl border border-neutral-200">
                  {vendorMessages.filter((m) => m.restaurantId === selectedMessageRestId)
                    .length === 0 ? (
                    <p className="text-xs text-neutral-500 text-center py-10">
                      {lang === 'bn'
                        ? `"${activeMessageThread.restaurantNameBn}"-কে সরাসরি মেসেজ পাঠান। প্রতিষ্ঠানটিও তাদের ড্যাশবোর্ড থেকে উত্তর দিতে পারবে।`
                        : `Start a direct conversation with ${activeMessageThread.restaurantName}. They can reply right from their Store/Shop Hub.`}
                    </p>
                  ) : (
                    vendorMessages
                      .filter((m) => m.restaurantId === selectedMessageRestId)
                      .map((m) => {
                        const fromAdmin =
                          m.senderRole === 'admin' || m.senderRole === 'super_admin';
                        return (
                          <div
                            key={m.id}
                            className={`flex ${fromAdmin ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs ${
                                fromAdmin
                                  ? 'bg-[#2E3138] text-white'
                                  : 'bg-white border border-neutral-200 text-[#2E3138]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3 text-[10px] opacity-75 mb-1">
                                <span className="font-semibold">{m.senderName}</span>
                                <span>{new Date(m.createdAt).toLocaleTimeString()}</span>
                              </div>
                              <p className="whitespace-pre-wrap leading-relaxed">{m.message}</p>
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>

                {/* Quick Admin Contact Templates */}
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    lang === 'bn'
                      ? 'আপনার প্রতিষ্ঠানের মেনু ও স্টক আপডেট যাচাই করুন।'
                      : 'Please review and confirm your live menu & product stock.',
                    lang === 'bn'
                      ? 'আপনার স্টোরটি অনুমোদিত হয়েছে — এখন লাইভ অর্ডার নিতে পারবেন।'
                      : 'Your store is approved and live for customer orders!',
                    lang === 'bn'
                      ? 'পেআউট ও কমিশন হিসাব সংক্রান্ত যেকোনো তথ্যের জন্য রিপ্লাই দিন।'
                      : 'Let us know if you need any payout or settlement support.',
                  ].map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setAdminReplyText(tpl)}
                      className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-neutral-700 transition-colors"
                    >
                      + {tpl}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSendAdminReply} className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={adminReplyText}
                    onChange={(e) => setAdminReplyText(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? `"${activeMessageThread.restaurantNameBn}"-কে মেসেজ লিখুন...`
                        : `Message ${activeMessageThread.restaurantName}...`
                    }
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#E21B70]"
                  />
                  <button
                    type="submit"
                    disabled={sendingAdminReply || !adminReplyText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'পাঠান' : 'Send'}</span>
                  </button>
                </form>
              </>
            ) : (
              <p className="text-xs text-neutral-500 text-center py-12">
                {lang === 'bn'
                  ? 'বাম দিক থেকে যেকোনো রেস্টুরেন্ট বা শপ নির্বাচন করুন।'
                  : 'Select any restaurant or shop from the list to contact.'}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {/* Upload / Edit Product Modal */}
      {productModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProductModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {productModal.id
                  ? lang === 'bn'
                    ? 'পণ্য সম্পাদনা করুন'
                    : 'Edit Product'
                  : lang === 'bn'
                  ? 'নতুন পণ্য আপলোড করুন'
                  : 'Upload New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModal(null)}
                aria-label="Close product modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {normalizeStoreType(
                    restaurants.find((r) => r.id === productModal.restaurantId)?.storeType
                  ) === 'shop'
                    ? 'Shop'
                    : 'Restaurant'}
                </label>
                <select
                  value={productModal.restaurantId}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    const nextStore = restaurants.find((r) => r.id === nextId);
                    const isNextShop = normalizeStoreType(nextStore?.storeType) === 'shop';
                    setProductModal({
                      ...productModal,
                      restaurantId: nextId,
                      category:
                        !productModal.id &&
                        isNextShop &&
                        productModal.category === 'Main Course'
                          ? SHOP_PRODUCT_CATEGORIES[0]
                          : !productModal.id &&
                            !isNextShop &&
                            productModal.category === SHOP_PRODUCT_CATEGORIES[0]
                          ? 'Main Course'
                          : productModal.category,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.storeType === 'shop' ? '[Shop] ' : ''}
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Category</label>
                <SelectWithCustom
                  required
                  lang={lang}
                  value={productModal.category}
                  onChange={(val) => setProductModal({ ...productModal, category: val })}
                  storageKey="food_categories"
                  ariaLabel="Product category"
                  placeholder="e.g. Biriyani, Iftar, Seafood"
                  customOptionLabel={
                    lang === 'bn' ? '+ কাস্টম ক্যাটাগরি যোগ...' : '+ Add Custom Category...'
                  }
                  presets={(
                    normalizeStoreType(
                      restaurants.find((r) => r.id === productModal.restaurantId)?.storeType
                    ) === 'shop'
                      ? [...SHOP_PRODUCT_CATEGORIES, ...FOOD_CATEGORY_PRESET_OPTIONS]
                      : FOOD_CATEGORY_PRESET_OPTIONS
                  ).map((cat) => ({ value: cat, label: cat }))}
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Product Name (English)</label>
                <input
                  required
                  value={productModal.name}
                  onChange={(e) => setProductModal({ ...productModal, name: e.target.value })}
                  placeholder="e.g. Royal Mutton Kacchi"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">পণ্যের নাম (বাংলা)</label>
                <input
                  required
                  value={productModal.nameBn}
                  onChange={(e) => setProductModal({ ...productModal, nameBn: e.target.value })}
                  placeholder="যেমন: রয়েল মাটন কাচ্চি"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'কাস্টমার দাম (BDT ৳)' : 'Storefront Price (BDT ৳)'}
                </label>
                <input
                  required
                  type="number"
                  min="10"
                  value={productModal.price}
                  onChange={(e) => setProductModal({ ...productModal, price: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn'
                    ? 'রেস্টুরেন্ট মূল দাম (অপশনাল ৳)'
                    : 'Partner Base Menu Price (Optional ৳)'}
                </label>
                <input
                  type="number"
                  min="10"
                  placeholder="e.g. 420"
                  value={productModal.basePrice}
                  onChange={(e) => {
                    const nextBaseStr = e.target.value;
                    const nextBase = Math.round(Number(nextBaseStr));
                    const targetRest = restaurants.find(
                      (r) => r.id === Number(productModal.restaurantId)
                    );
                    if (
                      nextBaseStr.trim() &&
                      nextBase > 0 &&
                      targetRest?.pricingMode === 'affiliate_markup'
                    ) {
                      const markedUp = computeAffiliateMarkedUpPrice({
                        basePrice: nextBase,
                        pricingMode: targetRest.pricingMode,
                        commissionType: targetRest.commissionType,
                        commissionRate: targetRest.commissionRate,
                        fixedCommission: targetRest.fixedCommission,
                      }).customerPrice;
                      setProductModal({
                        ...productModal,
                        basePrice: nextBaseStr,
                        price: String(markedUp),
                      });
                    } else {
                      setProductModal({ ...productModal, basePrice: nextBaseStr });
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Discount Price (Optional ৳)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 299"
                  value={productModal.discountPrice}
                  onChange={(e) =>
                    setProductModal({ ...productModal, discountPrice: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            {/* Unit (kg / liter / pic), Pack Size & Numeric Stock Quantity */}
            <div className="rounded-xl border border-neutral-200 p-3.5 space-y-2.5 text-xs bg-neutral-50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#2E3138]">
                  {lang === 'bn'
                    ? 'ইউনিট ও স্টক পরিমাণ (কেজি / লিটার / পিস)'
                    : 'Unit & Stock Quantity (kg / liter / pic)'}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {PRODUCT_STOCK_UNITS.map((u) => (
                    <button
                      key={u.value}
                      type="button"
                      onClick={() => setProductModal({ ...productModal, stockUnit: u.value })}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors ${
                        productModal.stockUnit === u.value
                          ? 'bg-[#E21B70] text-white border-[#E21B70]'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                      }`}
                    >
                      {lang === 'bn' ? u.shortBn : u.shortEn}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {lang === 'bn' ? 'ইউনিট' : 'Unit'}
                  </label>
                  <select
                    value={productModal.stockUnit}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        stockUnit: e.target.value as ProductStockUnit,
                      })
                    }
                    className="w-full px-2.5 py-2 text-xs font-semibold border border-neutral-200 rounded-lg bg-white"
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
                    {lang === 'bn' ? 'প্যাক সাইজ (1, 500)' : 'Pack Size (1, 500)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={productModal.unitMeasure}
                    onChange={(e) =>
                      setProductModal({ ...productModal, unitMeasure: e.target.value })
                    }
                    placeholder="1"
                    className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {lang === 'bn' ? 'মোট স্টক (খালি = ∞)' : 'Stock Qty (blank = ∞)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={productModal.stockQuantity}
                    onChange={(e) => {
                      const val = e.target.value;
                      const num = val.trim() === '' ? null : Number(val);
                      setProductModal({
                        ...productModal,
                        stockQuantity: val,
                        inStock: num === null ? productModal.inStock : num > 0,
                      });
                    }}
                    placeholder="25"
                    className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-neutral-700">
                Product Photo (File Upload or URL)
              </label>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] font-semibold">
                  <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        handleUploadImage(f, (url) =>
                          setProductModal((prev) => (prev ? { ...prev, imageUrl: url } : null))
                        );
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={productModal.imageUrl}
                  onChange={(e) => setProductModal({ ...productModal, imageUrl: e.target.value })}
                  placeholder="https://... or leave blank for restaurant cover"
                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                />
              </div>
              {productModal.imageUrl && (
                <img
                  src={productModal.imageUrl}
                  alt="Preview"
                  className="w-20 h-20 rounded-xl object-cover border border-neutral-200 mt-1"
                />
              )}
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-neutral-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={productModal.description}
                onChange={(e) => setProductModal({ ...productModal, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
              />
            </div>

            {/* Product Size / Portion Variations Editor */}
            <div className="rounded-xl border border-neutral-200 p-3 space-y-2 text-xs bg-neutral-50/70">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#2E3138]">Portion / Size Variations</span>
                <button
                  type="button"
                  onClick={() =>
                    setProductModal({
                      ...productModal,
                      variations: [...productModal.variations, { name: '', priceDelta: '0' }],
                    })
                  }
                  className="px-2 py-1 rounded border border-neutral-300 bg-white hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Size</span>
                </button>
              </div>
              {productModal.variations.map((v, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Size (e.g. Half / Full / 12 inch)"
                    value={v.name}
                    onChange={(e) => {
                      const next = [...productModal.variations];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setProductModal({ ...productModal, variations: next });
                    }}
                    className="col-span-7 px-2.5 py-1.5 border border-neutral-200 rounded-lg bg-white"
                  />
                  <input
                    type="number"
                    placeholder="+৳ Delta"
                    value={v.priceDelta}
                    onChange={(e) => {
                      const next = [...productModal.variations];
                      next[idx] = { ...next[idx], priceDelta: e.target.value };
                      setProductModal({ ...productModal, variations: next });
                    }}
                    className="col-span-3 px-2.5 py-1.5 border border-neutral-200 rounded-lg bg-white tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setProductModal({
                        ...productModal,
                        variations:
                          productModal.variations.length > 1
                            ? productModal.variations.filter((_, i) => i !== idx)
                            : [{ name: 'Regular', priceDelta: '0' }],
                      })
                    }
                    aria-label={`Remove variation ${idx + 1}`}
                    className="col-span-2 p-1.5 rounded-lg border border-neutral-200 text-neutral-500 hover:text-red-600 flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Product Optional Add-ons Editor */}
            <div className="rounded-xl border border-neutral-200 p-3 space-y-2 text-xs bg-neutral-50/70">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#2E3138]">Optional Add-ons (Extras)</span>
                <button
                  type="button"
                  onClick={() =>
                    setProductModal({
                      ...productModal,
                      addons: [...productModal.addons, { name: '', price: '0' }],
                    })
                  }
                  className="px-2 py-1 rounded border border-neutral-300 bg-white hover:border-[#E21B70] font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Add-on</span>
                </button>
              </div>
              {productModal.addons.length === 0 ? (
                <p className="text-[11px] text-neutral-500">No optional add-ons configured.</p>
              ) : (
                productModal.addons.map((a, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      placeholder="Add-on name (e.g. Extra Egg / Cheese)"
                      value={a.name}
                      onChange={(e) => {
                        const next = [...productModal.addons];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setProductModal({ ...productModal, addons: next });
                      }}
                      className="col-span-7 px-2.5 py-1.5 border border-neutral-200 rounded-lg bg-white"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="৳ Price"
                      value={a.price}
                      onChange={(e) => {
                        const next = [...productModal.addons];
                        next[idx] = { ...next[idx], price: e.target.value };
                        setProductModal({ ...productModal, addons: next });
                      }}
                      className="col-span-3 px-2.5 py-1.5 border border-neutral-200 rounded-lg bg-white tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProductModal({
                          ...productModal,
                          addons: productModal.addons.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label={`Remove add-on ${idx + 1}`}
                      className="col-span-2 p-1.5 rounded-lg border border-neutral-200 text-neutral-500 hover:text-red-600 flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-2">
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
                  data-testid="admin-modal-stock-in"
                  aria-pressed={productModal.inStock}
                  onClick={() => setProductModal({ ...productModal, inStock: true })}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    productModal.inStock
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-white border-neutral-200 text-neutral-600 hover:border-emerald-400 hover:text-emerald-700'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'খাবার আছে' : 'Available'}</span>
                </button>
                <button
                  type="button"
                  data-testid="admin-modal-stock-out"
                  aria-pressed={!productModal.inStock}
                  onClick={() => setProductModal({ ...productModal, inStock: false })}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    !productModal.inStock
                      ? 'bg-red-600 border-red-600 text-white shadow-xs'
                      : 'bg-white border-neutral-200 text-neutral-600 hover:border-red-400 hover:text-red-700'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'খাবার শেষ' : 'Sold Out'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-neutral-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#E21B70]">
                <input
                  type="checkbox"
                  checked={productModal.isVisibleOnStorefront}
                  onChange={(e) =>
                    setProductModal({ ...productModal, isVisibleOnStorefront: e.target.checked })
                  }
                />
                <span>
                  {lang === 'bn'
                    ? 'ওয়েবসাইটে দেখান (Storefront Visible)'
                    : 'Show on Website (Customer Storefront)'}
                </span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productModal.isAvailable}
                  onChange={(e) =>
                    setProductModal({ ...productModal, isAvailable: e.target.checked })
                  }
                />
                <span>Available on Menu</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productModal.isPopular}
                  onChange={(e) =>
                    setProductModal({ ...productModal, isPopular: e.target.checked })
                  }
                />
                <span>Featured on Homepage</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct || uploadingPhoto}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingProduct
                  ? 'Saving...'
                  : productModal.id
                  ? 'Save Product Changes'
                  : 'Publish Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Restaurant Modal */}
      {restaurantModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRestaurantModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {restaurantModal.id
                  ? restaurantModal.storeType === 'shop'
                    ? 'Edit Shop'
                    : 'Edit Restaurant'
                  : restaurantModal.storeType === 'shop'
                  ? 'Launch Approved Shop'
                  : 'Create Approved Restaurant'}
              </h3>
              <button
                type="button"
                onClick={() => setRestaurantModal(null)}
                aria-label="Close restaurant modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Name (EN)</label>
                <input
                  required
                  value={restaurantModal.name}
                  onChange={(e) => setRestaurantModal({ ...restaurantModal, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Name (BN)</label>
                <input
                  required
                  value={restaurantModal.nameBn}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, nameBn: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Store Type</label>
                <select
                  value={restaurantModal.storeType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'restaurant' | 'shop';
                    setRestaurantModal({
                      ...restaurantModal,
                      storeType: nextType,
                      cuisine:
                        nextType === 'shop' &&
                        (restaurantModal.cuisine === 'Bangladeshi' || !restaurantModal.cuisine)
                          ? 'Supermarket'
                          : nextType === 'restaurant' && restaurantModal.cuisine === 'Supermarket'
                          ? 'Bangladeshi'
                          : restaurantModal.cuisine,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="restaurant">Restaurant</option>
                  <option value="shop">Shop (Grocery / Pharmacy / Bazar)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {restaurantModal.storeType === 'shop' ? 'Shop Category' : 'Category / Cuisine'}
                </label>
                <SelectWithCustom
                  required
                  lang={lang}
                  value={restaurantModal.cuisine}
                  onChange={(val) => setRestaurantModal({ ...restaurantModal, cuisine: val })}
                  storageKey={restaurantModal.storeType === 'shop' ? 'shop_categories' : 'cuisines'}
                  ariaLabel="Store category or cuisine"
                  placeholder={
                    restaurantModal.storeType === 'shop'
                      ? 'Custom category (e.g. Supermarket, Kacha Bazar)'
                      : lang === 'bn'
                      ? 'কাস্টম কুইজিন লিখুন (যেমন: মেজবানি)'
                      : 'Custom cuisine (e.g. Seafood, Mezbani)'
                  }
                  customOptionLabel={
                    lang === 'bn' ? '+ কাস্টম ধরন যোগ...' : '+ Add Custom Category...'
                  }
                  presets={(restaurantModal.storeType === 'shop'
                    ? SHOP_CUISINE_PRESETS
                    : CUISINE_PRESET_OPTIONS
                  ).map((c) => ({ value: c, label: c }))}
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn'
                    ? 'এলাকা (শুধুমাত্র ঢাকা সিটি + কাস্টম)'
                    : 'Area (Dhaka City Only + Custom)'}
                </label>
                <SelectWithCustom
                  required
                  lang={lang}
                  value={restaurantModal.area}
                  onChange={(val) => setRestaurantModal({ ...restaurantModal, area: val })}
                  storageKey="bd_areas"
                  ariaLabel="Restaurant city or area"
                  placeholder={
                    lang === 'bn'
                      ? 'ঢাকার এলাকা লিখুন (যেমন: রামপুরা, ধানমন্ডি)'
                      : 'Custom Dhaka area (e.g. Rampura, Dhanmondi)'
                  }
                  customOptionLabel={
                    lang === 'bn'
                      ? '+ ঢাকার কাস্টম এলাকা যোগ করুন...'
                      : '+ Add Custom Dhaka Area...'
                  }
                  presets={getBangladeshAreaSelectPresets(lang)}
                  onSelectPreset={(val) => {
                    const found = BANGLADESH_AREAS.find((a) => a.name === val);
                    const formatted = found
                      ? formatResolvedMapAddress({ areaName: found.name, lat: found.lat, lng: found.lng })
                      : '';
                    setRestaurantModal((prev) =>
                      prev
                        ? {
                            ...prev,
                            area: val,
                            ...(found ? { lat: found.lat, lng: found.lng } : {}),
                            ...(formatted ? { address: formatted } : {}),
                          }
                        : null
                    );
                  }}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Address</label>
                <input
                  required
                  value={restaurantModal.address}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, address: e.target.value })
                  }
                  placeholder={`House/Road, ${restaurantModal.area}, Bangladesh`}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? 'রেস্টুরেন্ট পিন অবস্থান (ঢাকা সিটি)'
                        : 'Restaurant Map Pin (Dhaka City Only)'}
                    </span>
                  </span>
                </label>
                <DhakaMapPicker
                  mapsApiKey={mapsApiKey}
                  lang={lang}
                  center={{ lat: restaurantModal.lat, lng: restaurantModal.lng }}
                  markerLabel={restaurantModal.name || restaurantModal.area}
                  pinType="vendor"
                  restaurantName={restaurantModal.name}
                  interactive
                  heightClass="h-[190px]"
                  onSelectLocation={(c) => {
                    const formatted = formatResolvedMapAddress({
                      displayName: c.displayName,
                      areaName: c.areaName,
                      lat: c.lat,
                      lng: c.lng,
                    });
                    setRestaurantModal((prev) =>
                      prev
                        ? {
                            ...prev,
                            lat: c.lat,
                            lng: c.lng,
                            area: c.areaName || prev.area,
                            ...(formatted ? { address: formatted } : {}),
                          }
                        : null
                    );
                  }}
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Delivery Fee (৳)</label>
                <input
                  type="number"
                  value={restaurantModal.deliveryFee}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, deliveryFee: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Minimum Order (৳)</label>
                <input
                  type="number"
                  value={restaurantModal.minOrder}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, minOrder: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Discount Badge (%)</label>
                <input
                  type="number"
                  value={restaurantModal.discountPct}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, discountPct: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Opening Hours Label</label>
                <input
                  value={restaurantModal.openingHours}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, openingHours: e.target.value })
                  }
                  placeholder="11:00 AM - 11:00 PM"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Opens (24h Dhaka)</label>
                  <input
                    type="time"
                    value={restaurantModal.openingTime}
                    onChange={(e) =>
                      setRestaurantModal({ ...restaurantModal, openingTime: e.target.value })
                    }
                    className="w-full px-2.5 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Closes (24h Dhaka)</label>
                  <input
                    type="time"
                    value={restaurantModal.closingTime}
                    onChange={(e) =>
                      setRestaurantModal({ ...restaurantModal, closingTime: e.target.value })
                    }
                    className="w-full px-2.5 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Availability Override</label>
                <select
                  value={restaurantModal.availabilityOverride}
                  onChange={(e) =>
                    setRestaurantModal({
                      ...restaurantModal,
                      availabilityOverride: e.target.value as AvailabilityOverride,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="auto">Auto (Opening Hours)</option>
                  <option value="open_now">Open Now</option>
                  <option value="closed">Closed</option>
                  <option value="temporarily_unavailable">Temporarily Unavailable</option>
                  <option value="ordering_paused">Ordering Paused</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Contact Phone</label>
                <input
                  value={restaurantModal.phone}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Contact Email</label>
                <input
                  type="email"
                  value={restaurantModal.email}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, email: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Delivery Time (min)</label>
                <input
                  type="number"
                  min="5"
                  value={restaurantModal.deliveryTimeMin}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, deliveryTimeMin: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Price Tier</label>
                <input
                  value={restaurantModal.priceTier}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, priceTier: e.target.value })
                  }
                  placeholder="৳৳"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Delivery Mode</label>
                <select
                  value={restaurantModal.deliveryMode}
                  onChange={(e) =>
                    setRestaurantModal({
                      ...restaurantModal,
                      deliveryMode: e.target.value as RestaurantFormState['deliveryMode'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="platform">Foodron Platform Fleet</option>
                  <option value="restaurant">Own Restaurant Rider (Self-Delivery)</option>
                  <option value="third_party">3rd Party Courier</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'প্রাইসিং মডেল (Affiliate)' : 'Commission Pricing Mode'}
                </label>
                <select
                  value={restaurantModal.pricingMode}
                  onChange={(e) =>
                    setRestaurantModal({
                      ...restaurantModal,
                      pricingMode: e.target.value as 'commission_deduct' | 'affiliate_markup',
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="affiliate_markup">Affiliate Markup (Base Price + Comm%)</option>
                  <option value="commission_deduct">Standard (Deduct Comm% from Menu)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn'
                    ? 'পার্টনার ওয়েবসাইট / মেনু URL (Auto-Sync)'
                    : 'Partner Website / Menu URL (for Auto-Sync)'}
                </label>
                <input
                  type="url"
                  value={restaurantModal.sourceWebsiteUrl}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, sourceWebsiteUrl: e.target.value })
                  }
                  placeholder="https://kacchibhai.com/menu"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Store Status</label>
                <select
                  value={restaurantModal.status}
                  onChange={(e) =>
                    setRestaurantModal({
                      ...restaurantModal,
                      status: e.target.value as RestaurantFormState['status'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="approved">approved</option>
                  <option value="pending">pending</option>
                  <option value="suspended">suspended</option>
                  <option value="rejected">rejected</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Commission Type</label>
                <select
                  value={restaurantModal.commissionType}
                  onChange={(e) =>
                    setRestaurantModal({
                      ...restaurantModal,
                      commissionType: e.target.value as 'percentage' | 'fixed',
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Per Order (৳)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Commission Rate (%)</label>
                <input
                  value={restaurantModal.commissionRate}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, commissionRate: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Fixed Commission (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={restaurantModal.fixedCommission}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, fixedCommission: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Subscription Plan</label>
                <select
                  value={restaurantModal.subscriptionPlan}
                  onChange={(e) =>
                    setRestaurantModal({
                      ...restaurantModal,
                      subscriptionPlan: e.target.value as RestaurantFormState['subscriptionPlan'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="free">Free</option>
                  <option value="basic">Basic</option>
                  <option value="premium">Premium</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Store Description</label>
                <textarea
                  rows={2}
                  value={restaurantModal.description}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1 font-semibold text-neutral-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-emerald-700">
                  <input
                    type="checkbox"
                    data-testid="restaurant-modal-ordering-enabled"
                    checked={restaurantModal.orderingEnabled}
                    onChange={(e) =>
                      setRestaurantModal({ ...restaurantModal, orderingEnabled: e.target.checked })
                    }
                  />
                  <span>Ordering Enabled (Live Customer Email Orders)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restaurantModal.isOpen}
                    onChange={(e) =>
                      setRestaurantModal({ ...restaurantModal, isOpen: e.target.checked })
                    }
                  />
                  <span>Store Active</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restaurantModal.isSponsored}
                    onChange={(e) =>
                      setRestaurantModal({ ...restaurantModal, isSponsored: e.target.checked })
                    }
                  />
                  <span>Sponsored Highlight</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restaurantModal.isNew}
                    onChange={(e) =>
                      setRestaurantModal({ ...restaurantModal, isNew: e.target.checked })
                    }
                  />
                  <span>New Badge</span>
                </label>
              </div>
            </div>

            {modalError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-neutral-700">
                {lang === 'bn' ? 'রেস্টুরেন্ট লোগো ছবি (Logo)' : 'Restaurant Logo Image'}
              </label>
              <div className="flex items-center gap-2.5">
                {restaurantModal.logoUrl ? (
                  <img
                    src={restaurantModal.logoUrl}
                    alt="Restaurant logo preview"
                    className="w-11 h-11 rounded-xl object-cover border border-neutral-200 bg-white shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 flex items-center justify-center text-neutral-400 shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                )}
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] font-semibold shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) {
                        handleUploadImage(f, (url) =>
                          setRestaurantModal((prev) => (prev ? { ...prev, logoUrl: url } : null))
                        );
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={restaurantModal.logoUrl}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, logoUrl: e.target.value })
                  }
                  placeholder="https://... or /uploads/..."
                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                />
                {restaurantModal.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setRestaurantModal({ ...restaurantModal, logoUrl: '' })}
                    aria-label="Clear logo"
                    className="p-2 rounded-lg border border-neutral-200 text-neutral-500 hover:text-red-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-neutral-700">
                {lang === 'bn' ? 'কভার ব্যানার ছবি (Cover Image)' : 'Cover Image'}
              </label>
              <div className="flex items-center gap-2.5">
                {restaurantModal.coverUrl && (
                  <img
                    src={restaurantModal.coverUrl}
                    alt="Restaurant cover preview"
                    className="w-16 h-11 rounded-lg object-cover border border-neutral-200 bg-neutral-100 shrink-0"
                  />
                )}
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] font-semibold shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#E21B70]" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Cover'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) {
                        handleUploadImage(f, (url) =>
                          setRestaurantModal((prev) => (prev ? { ...prev, coverUrl: url } : null))
                        );
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={restaurantModal.coverUrl}
                  onChange={(e) =>
                    setRestaurantModal({ ...restaurantModal, coverUrl: e.target.value })
                  }
                  placeholder="https://... or /uploads/..."
                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRestaurantModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRestaurant || uploadingPhoto}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingRestaurant
                  ? 'Saving...'
                  : restaurantModal.storeType === 'shop'
                  ? 'Save Shop'
                  : 'Save Restaurant'}
              </button>
            </div>
          </form>
        </div>
      )}

      {dhakaImportOpen && (
        <DhakaRestaurantsImportModal
          lang={lang}
          existingRestaurants={restaurants.map((r) => ({ id: r.id, name: r.name, slug: r.slug }))}
          onClose={() => setDhakaImportOpen(false)}
          onImported={async ({ addedCount, skippedCount }) => {
            await loadAdmin();
            await onRestaurantsMutated();
            setFeedback(
              lang === 'bn'
                ? `${addedCount}টি ঢাকার রেস্টুরেন্ট সাইটে যুক্ত হয়েছে${skippedCount > 0 ? ` (${skippedCount}টি আগে থেকেই ছিল)` : ''}।`
                : `Added ${addedCount} Dhaka restaurant(s) to the live storefront${skippedCount > 0 ? ` (${skippedCount} already existed)` : ''}.`
            );
          }}
          onFillSingleRestaurant={(preset: CuratedDhakaRestaurant) => {
            setModalError(null);
            setRestaurantModal({
              name: preset.name,
              nameBn: preset.nameBn,
              storeType: 'restaurant',
              cuisine: preset.cuisine,
              area: preset.area,
              address: preset.address,
              phone: preset.phone,
              email: preset.email,
              lat: preset.lat,
              lng: preset.lng,
              description: preset.description,
              logoUrl: '',
              coverUrl: preset.coverUrl,
              deliveryTimeMin: String(preset.deliveryTimeMin),
              deliveryFee: String(preset.deliveryFee),
              minOrder: String(preset.minOrder),
              priceTier: preset.priceTier,
              discountPct: '0',
              openingHours: preset.openingHours,
              openingTime: '11:00',
              closingTime: '23:00',
              orderingEnabled: true,
              availabilityOverride: 'open_now',
              deliveryMode: preset.deliveryMode || 'restaurant',
              sourceWebsiteUrl: preset.sourceWebsiteUrl || '',
              pricingMode: preset.pricingMode || 'affiliate_markup',
              commissionType: 'percentage',
              commissionRate: preset.commissionRate || '15.00',
              fixedCommission: '0',
              subscriptionPlan: 'basic',
              status: 'approved',
              isOpen: true,
              isSponsored: preset.isSponsored,
              isNew: true,
            });
          }}
        />
      )}

      {/* Partner Restaurant Website Menu Sync Modal */}
      {syncMenuModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitSyncMenuModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-[#2E3138]">
                  {lang === 'bn'
                    ? `${syncMenuModal.restaurantName} — ওয়েবসাইট মেনু সিঙ্ক`
                    : `${syncMenuModal.restaurantName} — Website Menu Sync`}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {lang === 'bn'
                    ? 'পার্টনার ওয়েবসাইট থেকে আপডেটেড মেনু, দাম ও তথ্য নিয়ে কমিশন যোগ করে সাইটে দেখাবে।'
                    : 'Fetches updated dishes and prices from the partner website and applies your affiliate markup.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyncMenuModal(null)}
                aria-label="Close website sync modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {syncMenuModal.error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {syncMenuModal.error}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'পার্টনার ওয়েবসাইট / মেনু URL' : 'Partner Menu Website URL'}
                </label>
                <input
                  type="url"
                  value={syncMenuModal.sourceWebsiteUrl}
                  onChange={(e) =>
                    setSyncMenuModal({ ...syncMenuModal, sourceWebsiteUrl: e.target.value })
                  }
                  placeholder="https://kacchibhai.com/menu"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn' ? 'প্রাইসিং মোড' : 'Pricing Mode'}
                </label>
                <select
                  value={syncMenuModal.pricingMode}
                  onChange={(e) =>
                    setSyncMenuModal({
                      ...syncMenuModal,
                      pricingMode: e.target.value as 'commission_deduct' | 'affiliate_markup',
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="affiliate_markup">Affiliate Markup (Base Price + Comm%)</option>
                  <option value="commission_deduct">Standard (Keep Base Menu Price)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {lang === 'bn'
                    ? 'কাস্টম মেনু JSON / HTML ফিড (যদি ওয়েবসাইট স্ক্র্যাপিং ব্লক করে)'
                    : 'Optional JSON / HTML Menu Feed (if site blocks automated fetch)'}
                </label>
                <textarea
                  rows={5}
                  value={syncMenuModal.rawFeedPayload}
                  onChange={(e) =>
                    setSyncMenuModal({ ...syncMenuModal, rawFeedPayload: e.target.value })
                  }
                  placeholder='[{"name":"Basmati Kacchi (Half)","basePrice":480,"category":"Kacchi"}]'
                  className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSyncMenuModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={syncingMenuModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingMenuModal ? 'animate-spin' : ''}`} />
                <span>
                  {syncingMenuModal
                    ? lang === 'bn'
                      ? 'সিঙ্ক হচ্ছে...'
                      : 'Syncing...'
                    : lang === 'bn'
                    ? 'এখনই মেনু সিঙ্ক করুন'
                    : 'Fetch & Sync Menu'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Gateway API Configuration Modal (bKash / Nagad / SSLCommerz / Future Gateways) */}
      {gatewayModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveGatewayModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-[#2E3138]">
                  {gatewayModal.isNew
                    ? lang === 'bn'
                      ? 'নতুন পেমেন্ট গেটওয়ে API যোগ করুন'
                      : 'Add Payment Gateway Integration'
                    : lang === 'bn'
                    ? `${gatewayModal.name} পেমেন্ট API সেটআপ`
                    : `Configure ${gatewayModal.name} API`}
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  {lang === 'bn'
                    ? 'সার্ভার-সাইডে সিক্রেট সংরক্ষিত থাকবে; কখনো ক্লায়েন্টে এক্সপোজ হবে না।'
                    : 'Credentials are stored server-side only; masked previews keep existing secrets intact.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGatewayModal(null)}
                aria-label="Close gateway modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Gateway Code (slug)
                </label>
                <input
                  required
                  disabled={!gatewayModal.isNew}
                  value={gatewayModal.code}
                  onChange={(e) => setGatewayModal({ ...gatewayModal, code: e.target.value })}
                  placeholder="e.g. bkash, rocket, upay, shurjopay"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums disabled:bg-neutral-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Provider Type</label>
                <select
                  value={gatewayModal.providerType}
                  onChange={(e) =>
                    setGatewayModal({
                      ...gatewayModal,
                      providerType: e.target.value as GatewayFormState['providerType'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="mfs">Mobile Banking (MFS — bKash/Nagad/Rocket)</option>
                  <option value="card">Card / SSL Gateway (SSLCommerz/Stripe)</option>
                  <option value="wallet">Digital Wallet</option>
                  <option value="cod">Cash on Delivery (COD)</option>
                  <option value="custom">Custom REST Gateway</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Display Name (EN)</label>
                <input
                  required
                  value={gatewayModal.name}
                  onChange={(e) => setGatewayModal({ ...gatewayModal, name: e.target.value })}
                  placeholder="e.g. bKash Checkout"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">নাম (বাংলা)</label>
                <input
                  value={gatewayModal.nameBn}
                  onChange={(e) => setGatewayModal({ ...gatewayModal, nameBn: e.target.value })}
                  placeholder="যেমন: বিকাশ পেমেন্ট"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Environment Mode</label>
                <select
                  value={gatewayModal.mode}
                  onChange={(e) =>
                    setGatewayModal({
                      ...gatewayModal,
                      mode: e.target.value as 'sandbox' | 'live',
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="sandbox">Sandbox / Test Mode</option>
                  <option value="live">Live Production</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Checkout Order</label>
                <input
                  type="number"
                  min="1"
                  value={gatewayModal.sortOrder}
                  onChange={(e) => setGatewayModal({ ...gatewayModal, sortOrder: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">API Base URL</label>
                <input
                  type="url"
                  value={gatewayModal.apiBaseUrl}
                  onChange={(e) =>
                    setGatewayModal({ ...gatewayModal, apiBaseUrl: e.target.value })
                  }
                  placeholder="https://tokenized.pay.bka.sh/v1.2.0-beta"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Merchant / Store ID
                </label>
                <input
                  value={gatewayModal.merchantId}
                  onChange={(e) =>
                    setGatewayModal({ ...gatewayModal, merchantId: e.target.value })
                  }
                  placeholder="Merchant or Store ID"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  API Key / App Key
                </label>
                <input
                  value={gatewayModal.apiKey}
                  onChange={(e) => setGatewayModal({ ...gatewayModal, apiKey: e.target.value })}
                  placeholder="Leave •••• unchanged or paste new key"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  API Secret / Password
                </label>
                <input
                  value={gatewayModal.apiSecret}
                  onChange={(e) => setGatewayModal({ ...gatewayModal, apiSecret: e.target.value })}
                  placeholder="Leave •••• unchanged or paste secret"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Webhook Signature Secret
                </label>
                <input
                  value={gatewayModal.webhookSecret}
                  onChange={(e) =>
                    setGatewayModal({ ...gatewayModal, webhookSecret: e.target.value })
                  }
                  placeholder="Optional x-webhook-secret"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">
                  Customer Checkout Note / Instructions
                </label>
                <input
                  value={gatewayModal.instructions}
                  onChange={(e) =>
                    setGatewayModal({ ...gatewayModal, instructions: e.target.value })
                  }
                  placeholder="e.g. Pay instantly via bKash wallet or OTP verification"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E3138] cursor-pointer">
              <input
                type="checkbox"
                checked={gatewayModal.isActive}
                onChange={(e) => setGatewayModal({ ...gatewayModal, isActive: e.target.checked })}
              />
              <span>
                {lang === 'bn'
                  ? 'কাস্টমার চেকআউটে চালু রাখুন (Active at Checkout)'
                  : 'Enable at Customer Checkout (Active)'}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGatewayModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingGateway}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingGateway ? 'Saving...' : 'Save Gateway API'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* AI Provider API Configuration Modal */}
      {aiProviderModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveAiProviderModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-[#2E3138]">
                  {aiProviderModal.isNew
                    ? lang === 'bn'
                      ? 'নতুন AI API যুক্ত করুন (ChatGPT / Groq / Custom)'
                      : 'Add AI Help Provider API'
                    : `Configure ${aiProviderModal.name}`}
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  {aiProviderModal.providerType === 'foodora'
                    ? 'Foodron Own AI runs natively with bilingual Foodron BD support and optional Gemini enhancement.'
                    : aiProviderModal.providerType === 'pollinations'
                    ? 'Pollinations Free AI works out-of-the-box without requiring any API key.'
                    : aiProviderModal.providerType === 'gemini'
                    ? 'Google Gemini uses the server GEMINI_API_KEY environment secret.'
                    : aiProviderModal.providerType === 'openrouter'
                    ? 'OpenRouter supports Gemma 4 (google/gemma-4-31b-it:free) & free fallback routing (paste key below or set OPENROUTER_API_KEY).'
                    : 'External AI API keys are saved strictly server-side and never sent to browsers.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAiProviderModal(null)}
                aria-label="Close AI provider modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Provider Code</label>
                <input
                  required
                  disabled={!aiProviderModal.isNew}
                  value={aiProviderModal.code}
                  onChange={(e) => setAiProviderModal({ ...aiProviderModal, code: e.target.value })}
                  placeholder="e.g. openrouter, chatgpt, groq"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums disabled:bg-neutral-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Provider Type</label>
                <select
                  disabled={aiProviderModal.code === 'gemini' || aiProviderModal.code === 'foodora'}
                  value={aiProviderModal.providerType}
                  onChange={(e) => {
                    const nextType = e.target.value as AiProviderType;
                    const defaultUrls: Record<string, string> = {
                      foodora: '',
                      pollinations: 'https://text.pollinations.ai',
                      gemini: '',
                      openrouter: 'https://openrouter.ai/api/v1',
                      openai: 'https://api.openai.com/v1',
                      groq: 'https://api.groq.com/openai/v1',
                      deepseek: 'https://api.deepseek.com/v1',
                      anthropic: 'https://api.anthropic.com',
                      mistral: 'https://api.mistral.ai/v1',
                      xai: 'https://api.x.ai/v1',
                      together: 'https://api.together.xyz/v1',
                      cerebras: 'https://api.cerebras.ai/v1',
                      perplexity: 'https://api.perplexity.ai',
                      cohere: 'https://api.cohere.com/compatibility/v1',
                      huggingface: 'https://router.huggingface.co/v1',
                      nvidia: 'https://integrate.api.nvidia.com/v1',
                      custom_openai: aiProviderModal.apiBaseUrl || 'https://api.openai.com/v1',
                    };
                    const defaultModels: Record<string, string> = {
                      pollinations: 'openai-fast',
                      openrouter: 'google/gemma-4-31b-it:free',
                      openai: 'gpt-4o-mini',
                      groq: 'llama-3.3-70b-versatile',
                      deepseek: 'deepseek-chat',
                      anthropic: 'claude-3-5-haiku-latest',
                      mistral: 'mistral-small-latest',
                      xai: 'grok-2-latest',
                      together: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
                      cerebras: 'llama-3.3-70b',
                      perplexity: 'sonar',
                      cohere: 'command-a-03-2025',
                      huggingface: 'Qwen/Qwen2.5-72B-Instruct',
                      nvidia: 'nvidia/nemotron-3.5-lightning-30b-a3b',
                    };
                    setAiProviderModal({
                      ...aiProviderModal,
                      providerType: nextType,
                      apiBaseUrl: defaultUrls[nextType] ?? aiProviderModal.apiBaseUrl,
                      model: defaultModels[nextType] || aiProviderModal.model,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white disabled:bg-neutral-100"
                >
                  <option value="foodora">Foodron Own AI (Built-in)</option>
                  <option value="pollinations">Pollinations Free AI (No Key Needed)</option>
                  <option value="openrouter">OpenRouter (Gemma 4 / Reasoning)</option>
                  <option value="nvidia">NVIDIA NIM AI (integrate.api.nvidia.com)</option>
                  <option value="gemini">Google Gemini 4 (Server Env)</option>
                  <option value="openai">ChatGPT / OpenAI</option>
                  <option value="groq">Groq Cloud (Llama)</option>
                  <option value="deepseek">DeepSeek</option>
                  <option value="anthropic">Anthropic Claude</option>
                  <option value="mistral">Mistral AI</option>
                  <option value="xai">xAI Grok</option>
                  <option value="together">Together AI</option>
                  <option value="cerebras">Cerebras AI</option>
                  <option value="perplexity">Perplexity Sonar</option>
                  <option value="cohere">Cohere Command</option>
                  <option value="huggingface">HuggingFace Router</option>
                  <option value="custom_openai">Custom OpenAI-Compatible</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Display Name</label>
                <input
                  required
                  value={aiProviderModal.name}
                  onChange={(e) => setAiProviderModal({ ...aiProviderModal, name: e.target.value })}
                  placeholder="e.g. NVIDIA NIM AI"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Model Name</label>
                <input
                  required
                  value={aiProviderModal.model}
                  onChange={(e) =>
                    setAiProviderModal({ ...aiProviderModal, model: e.target.value })
                  }
                  placeholder="e.g. nvidia/nemotron-3.5-lightning-30b-a3b"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                />
              </div>

              {aiProviderModal.providerType === 'nvidia' && (
                <div className="sm:col-span-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-neutral-500 mr-1">
                    Popular NVIDIA Models:
                  </span>
                  {[
                    'nvidia/nemotron-3.5-lightning-30b-a3b',
                    'nvidia/nemotron-3.5-bolt-e4b',
                    'nvidia/nemotron-3-ultra-550b-a55b',
                    'google/gemma-3-12b-it',
                  ].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAiProviderModal({ ...aiProviderModal, model: m })}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-mono-nums ${
                        aiProviderModal.model === m
                          ? 'bg-[#2E3138] text-white border-[#2E3138]'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}

              {aiProviderModal.providerType !== 'gemini' && aiProviderModal.providerType !== 'foodora' && (
                <>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-neutral-700 mb-1">
                      API Base URL (HTTPS)
                    </label>
                    <input
                      required
                      type="url"
                      value={aiProviderModal.apiBaseUrl}
                      onChange={(e) =>
                        setAiProviderModal({ ...aiProviderModal, apiBaseUrl: e.target.value })
                      }
                      placeholder="https://integrate.api.nvidia.com/v1"
                      className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                    />
                  </div>
                  {aiProviderModal.providerType !== 'pollinations' && (
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-neutral-700 mb-1">
                        API Key (Secret)
                      </label>
                      <div className="relative">
                        <input
                          type={showAiApiKey ? 'text' : 'password'}
                          value={aiProviderModal.apiKey}
                          onChange={(e) =>
                            setAiProviderModal({ ...aiProviderModal, apiKey: e.target.value })
                          }
                          placeholder="Paste your secret API key (leave •••• unchanged to keep current key)"
                          className="w-full pr-10 pl-3 py-2 text-sm border border-neutral-200 rounded-lg font-mono-nums"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAiApiKey((v) => !v)}
                          aria-label={showAiApiKey ? 'Hide API key' : 'Show API key'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                        >
                          {showAiApiKey ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-[#2E3138] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiProviderModal.isActive}
                  onChange={(e) =>
                    setAiProviderModal({ ...aiProviderModal, isActive: e.target.checked })
                  }
                />
                <span>{lang === 'bn' ? 'AI Help উইজেটে চালু রাখুন' : 'Active in AI Help Widget'}</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#2E3138] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiProviderModal.isDefault}
                  onChange={(e) =>
                    setAiProviderModal({ ...aiProviderModal, isDefault: e.target.checked })
                  }
                />
                <span>{lang === 'bn' ? 'ডিফল্ট AI ইঞ্জিন' : 'Set as Default Engine'}</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAiProviderModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAiProvider}
                onClick={() => saveAiProviderAndMaybeTest(true)}
                className="px-4 py-2 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-bold disabled:opacity-50"
              >
                {savingAiProvider ? 'Saving...' : 'Save & Test Connection'}
              </button>
              <button
                type="submit"
                disabled={savingAiProvider}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingAiProvider ? 'Saving...' : 'Save AI API'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Edit Order Details & Split Financial Modal */}
      {orderEditModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveOrderEditModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {lang === 'bn'
                  ? `অর্ডার এডিট করুন — ${orderEditModal.orderNumber}`
                  : `Edit Order — ${orderEditModal.orderNumber}`}
              </h3>
              <button
                type="button"
                onClick={() => setOrderEditModal(null)}
                aria-label="Close order edit modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {modalError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {modalError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Customer Name</label>
                <input
                  required
                  value={orderEditModal.customerName}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, customerName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Customer Phone</label>
                <input
                  required
                  value={orderEditModal.customerPhone}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, customerPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Customer Email</label>
                <input
                  type="email"
                  value={orderEditModal.customerEmail}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, customerEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Delivery Area</label>
                <input
                  required
                  value={orderEditModal.deliveryArea}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, deliveryArea: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Delivery Address</label>
                <input
                  required
                  value={orderEditModal.deliveryAddress}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, deliveryAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">ETA (Minutes)</label>
                <input
                  type="number"
                  min="5"
                  value={orderEditModal.estimatedMinutes}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, estimatedMinutes: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Delivery Fee (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={orderEditModal.deliveryFee}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, deliveryFee: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Service Fee (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={orderEditModal.serviceFee}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, serviceFee: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Discount Amount (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={orderEditModal.discountAmount}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, discountAmount: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Payment Method</label>
                <select
                  value={orderEditModal.paymentMethod}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, paymentMethod: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="card">Card / SSL</option>
                  <option value="cod">Cash on Delivery</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Payment Status</label>
                <select
                  value={orderEditModal.paymentStatus}
                  onChange={(e) =>
                    setOrderEditModal({
                      ...orderEditModal,
                      paymentStatus: e.target.value as OrderEditFormState['paymentStatus'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="pending">pending</option>
                  <option value="paid">paid</option>
                  <option value="failed">failed</option>
                  <option value="refunded">refunded</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Payment Split Mode</label>
                <select
                  value={orderEditModal.paymentSplitMode}
                  onChange={(e) =>
                    setOrderEditModal({
                      ...orderEditModal,
                      paymentSplitMode: e.target.value as OrderEditFormState['paymentSplitMode'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="online_food_cash_delivery">Online Food + Cash Delivery</option>
                  <option value="pay_after_delivery_bkash">Self-Delivery + bKash After Delivery</option>
                  <option value="full_online">Full Online Paid</option>
                  <option value="legacy_cod">Cash on Delivery</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Cash Collection</label>
                <select
                  value={orderEditModal.cashCollectionStatus}
                  onChange={(e) =>
                    setOrderEditModal({
                      ...orderEditModal,
                      cashCollectionStatus: e.target.value as OrderEditFormState['cashCollectionStatus'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="pending">pending</option>
                  <option value="collected">collected</option>
                  <option value="reversed">reversed</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Delivery Instructions</label>
                <input
                  value={orderEditModal.deliveryInstructions}
                  onChange={(e) =>
                    setOrderEditModal({ ...orderEditModal, deliveryInstructions: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Admin Audit Note</label>
                <input
                  value={orderEditModal.note}
                  onChange={(e) => setOrderEditModal({ ...orderEditModal, note: e.target.value })}
                  placeholder="Optional reason for editing this order"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOrderEditModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingOrderEdit}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingOrderEdit ? 'Saving...' : 'Save Order Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Coupon Modal */}
      {couponModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCouponModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {lang === 'bn' ? 'কুপন এডিট করুন' : `Edit Coupon — ${couponModal.code}`}
              </h3>
              <button
                type="button"
                onClick={() => setCouponModal(null)}
                aria-label="Close coupon modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Code</label>
                <input
                  required
                  value={couponModal.code}
                  onChange={(e) =>
                    setCouponModal({ ...couponModal, code: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg uppercase font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Type</label>
                <select
                  value={couponModal.type}
                  onChange={(e) =>
                    setCouponModal({
                      ...couponModal,
                      type: e.target.value as CouponFormState['type'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="fixed">Fixed BDT Off</option>
                  <option value="percentage">Percentage Off</option>
                  <option value="free_delivery">Free Delivery</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Title</label>
                <input
                  required
                  value={couponModal.title}
                  onChange={(e) => setCouponModal({ ...couponModal, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Value</label>
                <input
                  type="number"
                  min="0"
                  value={couponModal.value}
                  onChange={(e) => setCouponModal({ ...couponModal, value: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Min Order (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={couponModal.minOrder}
                  onChange={(e) => setCouponModal({ ...couponModal, minOrder: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Max Discount (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={couponModal.maxDiscount}
                  onChange={(e) => setCouponModal({ ...couponModal, maxDiscount: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Usage Limit</label>
                <input
                  type="number"
                  min="1"
                  value={couponModal.usageLimit}
                  onChange={(e) => setCouponModal({ ...couponModal, usageLimit: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Restaurant Scope</label>
                <select
                  value={couponModal.restaurantId}
                  onChange={(e) => setCouponModal({ ...couponModal, restaurantId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="">All Restaurants (Platform-wide)</option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={String(r.id)}>
                      Only: {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <label className="block font-semibold text-neutral-700">
                  {lang === 'bn' ? 'মেয়াদ শেষের সময় (ঐচ্ছিক)' : 'Offer Expiry / Valid Until (Optional)'}
                </label>
                <input
                  type="datetime-local"
                  value={couponModal.expiresAt}
                  onChange={(e) => setCouponModal({ ...couponModal, expiresAt: e.target.value })}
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
                        setCouponModal({
                          ...couponModal,
                          expiresAt: toDateTimeLocalInputValue(
                            new Date(Date.now() + preset.hours * 3600 * 1000).toISOString()
                          ),
                        })
                      }
                      className="px-2 py-1 rounded-md border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-[11px] font-semibold text-[#2E3138]"
                    >
                      {preset.label}
                    </button>
                  ))}
                  {couponModal.expiresAt && (
                    <button
                      type="button"
                      onClick={() => setCouponModal({ ...couponModal, expiresAt: '' })}
                      className="px-2 py-1 rounded-md border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-500 hover:text-red-600"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E3138] cursor-pointer">
              <input
                type="checkbox"
                checked={couponModal.isActive}
                onChange={(e) => setCouponModal({ ...couponModal, isActive: e.target.checked })}
              />
              <span>Coupon Active</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCouponModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCoupon}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingCoupon ? 'Saving...' : 'Save Coupon'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Platform User Modal */}
      {userModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveUserModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {userModal.id ? `Edit User — ${userModal.email}` : 'Add Platform User'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModal(null)}
                aria-label="Close user modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {modalError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {modalError}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Full Name</label>
                <input
                  required
                  value={userModal.fullName}
                  onChange={(e) => setUserModal({ ...userModal, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Email</label>
                <input
                  required
                  type="email"
                  disabled={Boolean(userModal.id && isProtectedSuperAdminEmail(userModal.email))}
                  value={userModal.email}
                  onChange={(e) => setUserModal({ ...userModal, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg disabled:bg-neutral-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Phone</label>
                <input
                  value={userModal.phone}
                  onChange={(e) => setUserModal({ ...userModal, phone: e.target.value })}
                  placeholder="+8801..."
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Role</label>
                  <select
                    disabled={Boolean(userModal.id && isProtectedSuperAdminEmail(userModal.email))}
                    value={userModal.role}
                    onChange={(e) => setUserModal({ ...userModal, role: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white disabled:bg-neutral-100"
                  >
                    <option value="customer">customer</option>
                    <option value="restaurant_owner">restaurant_owner</option>
                    <option value="rider">rider</option>
                    {currentUser.role === 'super_admin' && <option value="admin">admin</option>}
                    {currentUser.role === 'super_admin' && (
                      <option value="super_admin">super_admin</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Status</label>
                  <select
                    disabled={Boolean(
                      userModal.id &&
                        (isProtectedSuperAdminEmail(userModal.email) ||
                          userModal.uid === currentUser.uid)
                    )}
                    value={userModal.status}
                    onChange={(e) =>
                      setUserModal({
                        ...userModal,
                        status: e.target.value as 'active' | 'suspended',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white disabled:bg-neutral-100"
                  >
                    <option value="active">active</option>
                    <option value="suspended">suspended</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {userModal.id ? 'Reset Password (optional, min 6 chars)' : 'Initial Password (optional)'}
                </label>
                <input
                  type="password"
                  value={userModal.password}
                  onChange={(e) => setUserModal({ ...userModal, password: e.target.value })}
                  placeholder={userModal.id ? 'Leave blank to keep unchanged' : 'Min 6 characters'}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingUser ? 'Saving...' : userModal.id ? 'Save User' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Rider Modal */}
      {riderModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRiderModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {riderModal.id ? `Edit Rider — ${riderModal.fullName}` : 'Add Delivery Rider'}
              </h3>
              <button
                type="button"
                onClick={() => setRiderModal(null)}
                aria-label="Close rider modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {modalError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {modalError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">Full Name</label>
                <input
                  required
                  value={riderModal.fullName}
                  onChange={(e) => setRiderModal({ ...riderModal, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Phone</label>
                <input
                  required
                  value={riderModal.phone}
                  onChange={(e) => setRiderModal({ ...riderModal, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Email</label>
                <input
                  required
                  type="email"
                  value={riderModal.email}
                  onChange={(e) => setRiderModal({ ...riderModal, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Vehicle Type</label>
                <input
                  value={riderModal.vehicleType}
                  onChange={(e) => setRiderModal({ ...riderModal, vehicleType: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Zone / Area</label>
                <input
                  required
                  value={riderModal.zone}
                  onChange={(e) => setRiderModal({ ...riderModal, zone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">NID Number</label>
                <input
                  value={riderModal.nidNumber}
                  onChange={(e) => setRiderModal({ ...riderModal, nidNumber: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Status</label>
                <select
                  value={riderModal.status}
                  onChange={(e) =>
                    setRiderModal({
                      ...riderModal,
                      status: e.target.value as RiderFormState['status'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="approved">approved</option>
                  <option value="pending">pending</option>
                  <option value="suspended">suspended</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-neutral-700 mb-1">
                  Assigned Restaurant (Optional)
                </label>
                <select
                  value={riderModal.restaurantId}
                  onChange={(e) => setRiderModal({ ...riderModal, restaurantId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="">Platform Fleet (All Restaurants)</option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={String(r.id)}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E3138] cursor-pointer">
              <input
                type="checkbox"
                checked={riderModal.isAvailable}
                onChange={(e) => setRiderModal({ ...riderModal, isAvailable: e.target.checked })}
              />
              <span>Online & Available for Dispatch</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRiderModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRider}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingRider ? 'Saving...' : riderModal.id ? 'Save Rider' : 'Create Rider'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Review Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveReviewModal}
            className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {lang === 'bn' ? 'কাস্টমার রিভিউ এডিট করুন' : 'Edit Customer Review'}
              </h3>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                aria-label="Close review modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Customer Name</label>
                <input
                  required
                  value={reviewModal.customerName}
                  onChange={(e) =>
                    setReviewModal({ ...reviewModal, customerName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Overall Rating (1–5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    required
                    value={reviewModal.rating}
                    onChange={(e) => setReviewModal({ ...reviewModal, rating: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Food Rating (1–5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    required
                    value={reviewModal.foodRating}
                    onChange={(e) => setReviewModal({ ...reviewModal, foodRating: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Comment</label>
                <textarea
                  rows={3}
                  value={reviewModal.comment}
                  onChange={(e) => setReviewModal({ ...reviewModal, comment: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingReview}
                className="px-5 py-2 rounded-xl bg-[#E21B70] text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingReview ? 'Saving...' : 'Save Review'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rider Commission Settlement Modal */}
      {settleModalRider && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSettleRiderCommission}
            data-testid="admin-rider-settlement-form"
            className="bg-white rounded-2xl border border-purple-300 max-w-lg w-full p-5 space-y-3 text-xs shadow-xl"
          >
            <div className="flex items-center justify-between">
              <p className="font-bold text-sm text-purple-950">
                Record Commission Settlement — {settleModalRider.fullName}
              </p>
              <button
                type="button"
                onClick={() => setSettleModalRider(null)}
                aria-label="Close commission settlement modal"
                className="p-1 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="number"
                required
                min={1}
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                placeholder="Amount (৳)"
                className="px-2.5 py-2 rounded-lg border border-neutral-300 bg-white font-bold tabular-nums"
              />
              <select
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-neutral-300 bg-white font-semibold"
              >
                <option value="cash">Cash Handover</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="bank">Bank Transfer</option>
              </select>
              <input
                type="text"
                value={settleRef}
                onChange={(e) => setSettleRef(e.target.value)}
                placeholder="Ref / Tx ID (optional)"
                className="px-2.5 py-2 rounded-lg border border-neutral-300 bg-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={settleNote}
                onChange={(e) => setSettleNote(e.target.value)}
                placeholder="Settlement note (optional)"
                className="flex-1 px-2.5 py-2 rounded-lg border border-neutral-300 bg-white"
              />
              <button
                type="submit"
                disabled={settlingCommission}
                className="px-4 py-2 rounded-lg bg-[#E21B70] text-white font-bold disabled:opacity-50"
              >
                {settlingCommission ? 'Saving...' : 'Confirm Settlement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Safe Confirmation Delete Dialog */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-confirm-title"
            className="bg-white rounded-2xl border border-neutral-200 max-w-sm w-full p-6 space-y-4 shadow-xl"
          >
            <div className="space-y-1.5">
              <h3 id="delete-confirm-title" className="font-bold text-base text-[#2E3138]">
                {lang === 'bn' ? 'স্থায়ীভাবে মুছে ফেলতে চান?' : `Delete ${deleteConfirm.kind}?`}
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                {deleteConfirm.kind === 'restaurant'
                  ? `Are you sure you want to delete "${deleteConfirm.label}"? All of its menu items, orders, reviews, and payout records will also be permanently deleted.`
                  : `Are you sure you want to permanently delete "${deleteConfirm.label}"? This action cannot be undone.`}
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingEntity}
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingEntity}
                onClick={executeConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {deletingEntity ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {qrTarget && (
        <QRCodeModal
          open={Boolean(qrTarget)}
          onClose={() => setQrTarget(null)}
          title={qrTarget.title}
          subtitle={qrTarget.subtitle}
          value={qrTarget.value}
          lang={lang}
        />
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
