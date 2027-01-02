import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDualGlowStyle } from './lib/dual-glow';
import { buildRestaurantCuisinePills } from './lib/restaurant-cuisine-pills';
import {
  loadRecentlyViewedSlugs,
  pushRecentlyViewedSlug,
  saveRecentlyViewedSlugs,
} from './lib/storefront-enhancements';
import {
  AlertCircle,
  ArrowUp,
  Bell,
  BellRing,
  Bike,
  Calendar,
  Check,
  ChevronDown,
  ClipboardList,
  CloudRain,
  CloudSun,
  Copy,
  ExternalLink,
  Filter,
  Heart,
  History,
  KeyRound,
  LayoutGrid,
  Loader2,
  LocateFixed,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Moon,
  Pencil,
  Phone,
  PlayCircle,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Sun,
  Tag,
  Trash2,
  User,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AddressSearchInput, saveRecentAddress } from './components/AddressSearchInput';
import { AdminDashboard } from './components/AdminDashboard';
import { AiHelpWidget } from './components/AiHelpWidget';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { GlobalFieldGuideOverlay } from './components/FieldGuideTooltip';
import { BrandLogo } from './components/BrandLogo';
import { RestaurantLogoBadge } from './components/RestaurantLogoBadge';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CustomerDashboard } from './components/CustomerDashboard';
import { DhakaMapPicker, type NearbyRestaurantMapPin } from './components/DhakaMapPicker';
import { DesktopMegaMenuPanel, MobileMegaMenuDrawer } from './components/MegaMenu';
import { LottieIcon } from './components/LottieIcon';
import { NearbyRestaurantsMapSection } from './components/NearbyRestaurantsMapSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import deliveryRiderAnimation from './assets/lottie/deliveryRider.json';
import foodBagAnimation from './assets/lottie/foodBag.json';
import hotFoodClocheAnimation from './assets/lottie/hotFoodCloche.json';
import { MobileCardSlider } from './components/MobileCardSlider';
import { OrderTrackingView } from './components/OrderTrackingView';
import { PartnerVideoGuideCard } from './components/PartnerVideoGuideCard';
import { RestaurantDetailView } from './components/RestaurantDetailView';
import { RiderDashboard } from './components/RiderDashboard';
import { SearchBarWithDropdown } from './components/SearchBarWithDropdown';
import { SidebarOfferSlider } from './components/SidebarOfferSlider';
import { SiteGuideVideoModal, type GuideVideoTabId } from './components/SiteGuideVideoModal';
import { VendorDashboard } from './components/VendorDashboard';
import { RIDER_ONBOARDING_GUIDE, VENDOR_ONBOARDING_GUIDE } from './lib/partner-guides';
import { buildSidebarOffers } from './lib/sidebar-offers';
import { formatOfferRemainingTime, isCouponExpired } from './lib/offer-countdown';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { apiFetch, getAuthToken } from './lib/api';
import { matchDhakaOnlyDeliveryArea } from './lib/all-bangladesh-delivery';
import {
  CUISINE_CATEGORIES,
  FOODRON_PUBLIC_AREA_PRESETS,
  localizeCouponTitle,
  t,
} from './lib/i18n';
import {
  computeRestaurantLiveStatus,
  formatDhakaDateTimeStatus,
  normalizeFoodronServiceArea,
} from './lib/foodron-directory-logic';
import {
  buildTimeMarqueeItems,
  type MarqueeTickerItem,
} from './lib/marquee-offers';
import {
  SHOP_CATEGORIES,
  filterCatalogByStoreType,
  formatShopCardVoucherBadge,
  formatShopsCountHeading,
  matchesShopCategoryFilter,
  resolveAccountChoiceConfig,
  type PartnerAccountChoice,
} from './lib/foodron-shops-logic';
import {
  emitLocalRealtimeSignal,
  playOrderAlertChime,
  triggerBrowserPushNotification,
  useAudioUnlockPrompt,
  useBrowserPushSetting,
  useOrderSoundSetting,
  useRealtimeEvents,
} from './lib/realtime';
import {
  filterNotificationsByTab,
  getNotificationTypeLabel,
  type NotificationFilterTab,
} from './lib/notifications-logic';
import {
  buildMegaMenuQuickPicks,
  computeCuisineMenuSummaries,
  resolveMegaMenuQuickFilter,
  type MegaMenuQuickPickId,
} from './lib/mega-menu-logic';
import {
  buildInstantSearchResults,
  matchesSearchTokens,
  type SearchDiscoveryTab,
  type SearchDiscoveryTile,
} from './lib/search-logic';
import {
  buildDhakaZoneMapOverlays,
  buildMessengerUrl,
  buildProductRichJsonLdNode,
  buildReorderCartPayload,
  buildRestaurantUnavailableMessage,
  buildWhatsAppSupportUrl,
  buildXProfileUrl,
  calculateCartSubtotal,
  canAddToSingleRestaurantCart,
  type CartItemInput,
  type DeliveryFinancialConfig,
  doesRestaurantHaveActiveOffer,
  filterStorefrontProducts,
  formatBdt,
  formatDurationEstimate,
  formatMapRestaurantOfferBadge,
  getDishStockStatusMeta,
  matchCanonicalAreaFromHints,
  normalizeGoogleAnalyticsId,
  normalizeGoogleSiteVerificationToken,
  normalizeGoogleTagManagerId,
  normalizeMetaPixelId,
  resolveAbsoluteSeoUrl,
  resolveNearestAreaFromList,
  shouldRestoreTrackedOrderShortcut,
  summarizeCustomerLocationOffers,
  summarizeRestaurantsByLocation,
} from './lib/marketplace-logic';
import { mergeStorefrontConfig } from './lib/storefront-config';
import { getActiveOrderBannerState } from './lib/active-order-banner';
import { CustomPromoBannerSection } from './components/CustomPromoBannerSection';
import type {
  Coupon,
  CustomPromoBanner,
  DhakaZoneCoverageItem,
  FoodItem,
  FoodronServiceAreaItem,
  Lang,
  NotificationItem,
  OrderRecord,
  PlatformSettings,
  PublicPaymentGateway,
  Restaurant,
  ReviewItem,
  StorefrontProduct,
} from './types/marketplace';

type ViewMode =
  | { type: 'home' }
  | { type: 'restaurant'; slug: string }
  | { type: 'tracking'; orderId: number; token?: string }
  | { type: 'customer' }
  | {
      type: 'vendor';
      onboarding?: boolean;
      restaurantId?: number;
      initialStoreType?: 'restaurant' | 'shop';
    }
  | { type: 'rider'; onboarding?: boolean }
  | { type: 'admin' };

const STORAGE_CART_KEY = 'foodora_bd_cart_v1';
const STORAGE_CART_REST_KEY = 'foodora_bd_cart_rest_v1';
const STORAGE_AREA_KEY = 'foodora_bd_area_v1';
const STORAGE_LOCATION_ACTIVE_KEY = 'foodora_bd_location_active_v1';
const STORAGE_LANG_KEY = 'foodora_bd_lang_v1';
const STORAGE_LAST_ORDER_KEY = 'foodora_bd_last_order_v1';

interface TrackedOrderShortcut {
  orderId: number;
  trackingToken?: string;
  orderNumber?: string;
  restaurantName?: string;
  estimatedMinutes?: number;
  status?: string;
  isSandbox?: boolean;
}

function MarketplaceApp() {
  const {
    user,
    loading: authLoading,
    error: authError,
    googleRedirectUrl,
    clearError,
    clearGoogleRedirectUrl,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    unlockAdminWithPin,
    requestPasswordReset,
    confirmPasswordReset,
    passwordRecoveryPending,
    completeSupabasePasswordRecovery,
    dismissPasswordRecovery,
    signInSandboxPersona,
    signOut,
    refreshUser,
  } = useAuth();

  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });
  const [orderSoundEnabled, setOrderSoundEnabled] = useOrderSoundSetting();
  const [mapsApiKey, setMapsApiKey] = useState(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [publicSettings, setPublicSettings] = useState<PlatformSettings | null>(null);
  const [publicGateways, setPublicGateways] = useState<PublicPaymentGateway[]>([]);
  const [deliveryFinancialConfig, setDeliveryFinancialConfig] =
    useState<DeliveryFinancialConfig | null>(null);
  const [dhakaZoneCoverage, setDhakaZoneCoverage] = useState<DhakaZoneCoverageItem[]>([]);
  const [serviceAreas, setServiceAreas] = useState<FoodronServiceAreaItem[]>([]);
  const [gmpQuotaBanner, setGmpQuotaBanner] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window as unknown as { __foodoraGmpBlockKind?: string }).__foodoraGmpBlockKind === 'quota'
  );

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [storefrontProducts, setStorefrontProducts] = useState<StorefrontProduct[]>([]);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);

  const [view, setView] = useState<ViewMode>(() => {
    const params = new URLSearchParams(window.location.search);
    const orderParam = Number(params.get('order'));
    const tokenParam = params.get('token')?.trim() || undefined;
    if (Number.isInteger(orderParam) && orderParam > 0) {
      return { type: 'tracking', orderId: orderParam, token: tokenParam };
    }
    const restParam = params.get('restaurant')?.trim();
    if (restParam) {
      return { type: 'restaurant', slug: restParam };
    }
    const pathMatch = window.location.pathname.match(/^\/restaurant\/([^/]+)\/?$/);
    if (pathMatch?.[1]) {
      return { type: 'restaurant', slug: decodeURIComponent(pathMatch[1]) };
    }
    return { type: 'home' };
  });

  // Restaurant detail state
  const [detailData, setDetailData] = useState<{
    restaurant: Restaurant;
    items: FoodItem[];
    reviews: ReviewItem[];
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Selected delivery area (FOODRON serves ONLY Gulshan, Banani & Bashundhara R/A)
  const [selectedArea, setSelectedArea] = useState<{
    name: string;
    nameBn: string;
    lat: number;
    lng: number;
    displayName?: string;
  }>(() => {
    try {
      const areaParam = new URLSearchParams(window.location.search).get('area')?.trim();
      if (areaParam) {
        const canonicalParam = normalizeFoodronServiceArea(areaParam);
        if (canonicalParam) {
          const matchedPreset = FOODRON_PUBLIC_AREA_PRESETS.find(
            (a) => a.name.toLowerCase() === canonicalParam.name.toLowerCase()
          );
          if (matchedPreset) return matchedPreset;
        }
      }
      const raw = localStorage.getItem(STORAGE_AREA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { name?: string };
        const canonicalSaved = parsed?.name ? normalizeFoodronServiceArea(parsed.name) : null;
        if (canonicalSaved) {
          const matchedPreset = FOODRON_PUBLIC_AREA_PRESETS.find(
            (a) => a.name.toLowerCase() === canonicalSaved.name.toLowerCase()
          );
          if (matchedPreset) return matchedPreset;
        }
      }
    } catch {
      // ignore
    }
    return FOODRON_PUBLIC_AREA_PRESETS[0];
  });
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [splitMapOpen, setSplitMapOpen] = useState(false);
  const [locationModalTab, setLocationModalTab] = useState<'map' | 'zones'>('map');
  const [locationModalSelectedRestId, setLocationModalSelectedRestId] = useState<number | null>(null);
  const [locationRouteOrigin, setLocationRouteOrigin] = useState<{
    name: string;
    nameBn: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [emailTrackModalOpen, setEmailTrackModalOpen] = useState(false);
  const [videoGuideModalOpen, setVideoGuideModalOpen] = useState(false);
  const [videoGuideInitialTab, setVideoGuideInitialTab] = useState<GuideVideoTabId>('site');
  const [trackLookupMode, setTrackLookupMode] = useState<'orderId' | 'email'>('orderId');
  const [trackEmailInput, setTrackEmailInput] = useState('');
  const [trackOrderNumInput, setTrackOrderNumInput] = useState('');
  const [trackLookupLoading, setTrackLookupLoading] = useState(false);
  const [trackLookupError, setTrackLookupError] = useState<string | null>(null);
  const [lastTrackedOrder, setLastTrackedOrder] = useState<TrackedOrderShortcut | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LAST_ORDER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as TrackedOrderShortcut;
      if (shouldRestoreTrackedOrderShortcut(parsed)) {
        return parsed;
      }
      localStorage.removeItem(STORAGE_LAST_ORDER_KEY);
      return null;
    } catch {
      return null;
    }
  });
  const [featuredActiveOrder, setFeaturedActiveOrder] = useState<TrackedOrderShortcut | null>(null);

  // Filters
  const [fulfillmentTab, setFulfillmentTab] = useState<'delivery' | 'pickup' | 'shops'>(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab')?.trim().toLowerCase();
      if (tabParam === 'shops' || window.location.pathname === '/shops') return 'shops';
      if (tabParam === 'pickup') return 'pickup';
    } catch {
      // ignore
    }
    return 'delivery';
  });
  const [searchQuery, setSearchQuery] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('q')?.trim() || '';
    } catch {
      return '';
    }
  });
  const [selectedCuisine, setSelectedCuisine] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('cuisine')?.trim() || 'All';
    } catch {
      return 'All';
    }
  });
  const [sortBy, setSortBy] = useState<'relevance' | 'rating' | 'fastest' | 'lowFee'>('relevance');
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [onlyFreeFirst, setOnlyFreeFirst] = useState(false);
  const [onlyAvailableHere, setOnlyAvailableHere] = useState(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [onlyFastDelivery, setOnlyFastDelivery] = useState(false);
  const [minRatingFilter, setMinRatingFilter] = useState<0 | 4 | 4.5>(0);
  const [customerLocationActive, setCustomerLocationActive] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LOCATION_ACTIVE_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  });
  const [priceTierFilter, setPriceTierFilter] = useState<string>('');
  const [deliveryFleetFilter, setDeliveryFleetFilter] = useState<'all' | 'platform' | 'third_party'>('all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileSidebarOffersOpen, setMobileSidebarOffersOpen] = useState(false);
  const [nightMode, setNightMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('foodron_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    root.classList.toggle('dark', nightMode);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
    });
    try {
      localStorage.setItem('foodron_theme', nightMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      root.classList.remove('theme-switching');
    };
  }, [nightMode]);

  // Cart state
  const [cartItems, setCartItems] = useState<CartItemInput[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [cartRestaurant, setCartRestaurant] = useState<Restaurant | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CART_REST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [pendingSwitchItem, setPendingSwitchItem] = useState<{
    restaurant: Restaurant;
    item: CartItemInput;
  } | null>(null);

  // Favorites, Notifications, Auth Modal, Toast
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [recentlyViewedSlugs, setRecentlyViewedSlugs] = useState<string[]>(() =>
    loadRecentlyViewedSlugs()
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const knownNotifIdsRef = useRef<Set<number>>(new Set());
  const hasHydratedNotifsRef = useRef<boolean>(false);
  const { needsUnlock: audioNeedsUnlock, unlockAudio } = useAudioUnlockPrompt();
  const {
    supported: pushSupported,
    permission: pushPermission,
    enabled: pushEnabled,
    togglePush,
  } = useBrowserPushSetting();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<NotificationFilterTab>('all');
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileMegaMenuOpen, setMobileMegaMenuOpen] = useState(false);
  const megaMenuContainerRef = useRef<HTMLElement | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [authRole, setAuthRole] = useState<'customer' | 'restaurant_owner' | 'rider'>('customer');
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetInfo, setResetInfo] = useState<{
    message: string;
    previewCode?: string;
    isAdminAccount?: boolean;
  } | null>(null);
  const [supaRecoveryPassword, setSupaRecoveryPassword] = useState('');
  const [supaRecoverySaving, setSupaRecoverySaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Free API state: Open-Meteo live Dhaka weather + OpenStreetMap Nominatim search
  const [weather, setWeather] = useState<{
    tempC: number;
    labelEn: string;
    labelBn: string;
    isRaining: boolean;
    rainBufferMin: number;
  } | null>(null);
  const [nowClock, setNowClock] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowClock(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const dhakaDateTime = useMemo(
    () => formatDhakaDateTimeStatus(nowClock, lang, { includeSeconds: true }),
    [nowClock, lang]
  );
  const [locatingGps, setLocatingGps] = useState(false);
  const [pendingAdminRedirect, setPendingAdminRedirect] = useState(false);
  const [pendingVendorRedirect, setPendingVendorRedirect] = useState(false);
  const [showAdminPinBox, setShowAdminPinBox] = useState(false);
  const [adminPinEmail, setAdminPinEmail] = useState('raqkibrony@gmail.com');
  const [adminPinInput, setAdminPinInput] = useState('');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Listen for Google Maps quota / auth fallback event (Case A)
  useEffect(() => {
    const handler = () => setGmpQuotaBanner(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Sync cart & area to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cartItems));
      localStorage.setItem(STORAGE_CART_REST_KEY, JSON.stringify(cartRestaurant));
    } catch {
      // ignore
    }
  }, [cartItems, cartRestaurant]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AREA_KEY, JSON.stringify(selectedArea));
    } catch {
      // ignore
    }
  }, [selectedArea]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOCATION_ACTIVE_KEY, customerLocationActive ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [customerLocationActive]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore
    }
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    try {
      if (lastTrackedOrder && !lastTrackedOrder.isSandbox) {
        localStorage.setItem(STORAGE_LAST_ORDER_KEY, JSON.stringify(lastTrackedOrder));
      } else {
        localStorage.removeItem(STORAGE_LAST_ORDER_KEY);
      }
    } catch {
      // ignore
    }
  }, [lastTrackedOrder]);

  // Global Escape key close for active modals & cart drawer
  useEffect(() => {
    const anyModalOpen =
      locationModalOpen ||
      emailTrackModalOpen ||
      authModalOpen ||
      Boolean(pendingSwitchItem) ||
      cartOpen;
    if (!anyModalOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (locationModalOpen) {
        setLocationModalOpen(false);
      } else if (emailTrackModalOpen) {
        setEmailTrackModalOpen(false);
      } else if (authModalOpen) {
        setAuthModalOpen(false);
      } else if (pendingSwitchItem) {
        setPendingSwitchItem(null);
      } else if (cartOpen) {
        setCartOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [locationModalOpen, emailTrackModalOpen, authModalOpen, pendingSwitchItem, cartOpen]);

  // Sync URL query param for tracking, shops, & restaurant deep-link SEO persistence across reload
  useEffect(() => {
    const url = new URL(window.location.href);
    if (view.type === 'tracking') {
      url.searchParams.set('order', String(view.orderId));
      if (view.token) {
        url.searchParams.set('token', view.token);
      } else {
        url.searchParams.delete('token');
      }
      url.searchParams.delete('restaurant');
      url.searchParams.delete('tab');
    } else if (view.type === 'restaurant') {
      url.searchParams.set('restaurant', view.slug);
      url.searchParams.delete('order');
      url.searchParams.delete('token');
      url.searchParams.delete('tab');
    } else {
      url.searchParams.delete('order');
      url.searchParams.delete('token');
      url.searchParams.delete('restaurant');
      if (view.type === 'home' && fulfillmentTab === 'shops') {
        url.searchParams.set('tab', 'shops');
      } else {
        url.searchParams.delete('tab');
      }
    }
    window.history.replaceState({}, '', url.toString());
  }, [view, fulfillmentTab]);

  const sc = useMemo(
    () => mergeStorefrontConfig(publicSettings?.storefrontConfig),
    [publicSettings]
  );

  const handlePersistCustomBanners = useCallback(
    async (nextBanners: CustomPromoBanner[]) => {
      try {
        const res = await apiFetch<{ settings: PlatformSettings }>('/api/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            storefrontConfig: {
              ...(publicSettings?.storefrontConfig || {}),
              customBanners: nextBanners,
            },
          }),
        });
        if (res?.settings) {
          setPublicSettings(res.settings);
        } else {
          setPublicSettings((prev) =>
            prev
              ? {
                  ...prev,
                  storefrontConfig: {
                    ...(prev.storefrontConfig || {}),
                    customBanners: nextBanners,
                  },
                }
              : prev
          );
        }
        showToast(lang === 'bn' ? 'ব্যানার আপডেট হয়েছে।' : 'Banner updated live.');
      } catch (err: unknown) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'bn'
            ? 'ব্যানার সেভ করা যায়নি।'
            : 'Could not save banner changes.'
        );
        throw err;
      }
    },
    [lang, publicSettings?.storefrontConfig]
  );

  useEffect(() => {
    if (!sc.showPickupTab && fulfillmentTab === 'pickup') {
      setFulfillmentTab('delivery');
    }
  }, [sc.showPickupTab, fulfillmentTab]);

  const isShopsMode = fulfillmentTab === 'shops';

  const switchFulfillmentTab = useCallback((next: 'delivery' | 'pickup' | 'shops') => {
    setFulfillmentTab((prev) => {
      if ((prev === 'shops') !== (next === 'shops')) {
        setSelectedCuisine('All');
      }
      return next;
    });
  }, []);

  // Close notifications dropdown automatically when clicking outside or pressing Escape
  useEffect(() => {
    if (!notifOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (notifContainerRef.current && target && !notifContainerRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  // Close desktop Mega Menu on outside click or Escape key
  useEffect(() => {
    if (!megaMenuOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (megaMenuContainerRef.current && target && !megaMenuContainerRef.current.contains(target)) {
        setMegaMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMegaMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [megaMenuOpen]);

  const loadStorefront = useCallback(async () => {
    setLoadingStore(true);
    try {
      const [cfgRes, restRes, prodRes, coupRes, saRes] = await Promise.allSettled([
        apiFetch<{
          mapsApiKey: string;
          settings?: PlatformSettings | null;
          paymentGateways?: PublicPaymentGateway[];
          deliveryFinancialConfig?: DeliveryFinancialConfig | null;
          dhakaZoneCoverage?: DhakaZoneCoverageItem[];
          featuredActiveOrder?: TrackedOrderShortcut | null;
        }>('/api/public-config'),
        apiFetch<{ restaurants: Restaurant[] }>('/api/restaurants'),
        apiFetch<{ products: StorefrontProduct[] }>('/api/products'),
        apiFetch<{ coupons: Coupon[] }>('/api/coupons'),
        apiFetch<{ serviceAreas?: FoodronServiceAreaItem[] }>('/api/service-areas'),
      ]);
      if (cfgRes.status === 'fulfilled') {
        const cfg = cfgRes.value;
        setMapsApiKey(
          cfg.mapsApiKey || (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
        );
        setPublicSettings(cfg.settings || null);
        setPublicGateways(cfg.paymentGateways || []);
        setDeliveryFinancialConfig(
          cfg.deliveryFinancialConfig || cfg.settings?.deliveryFinancialConfig || null
        );
        setDhakaZoneCoverage(cfg.dhakaZoneCoverage || []);
        setFeaturedActiveOrder(cfg.featuredActiveOrder || null);
      } else {
        setMapsApiKey((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '');
      }
      if (saRes.status === 'fulfilled') {
        setServiceAreas(Array.isArray(saRes.value.serviceAreas) ? saRes.value.serviceAreas : []);
      }
      if (restRes.status === 'fulfilled') {
        setRestaurants(restRes.value.restaurants);
      }
      if (prodRes.status === 'fulfilled') {
        setStorefrontProducts(prodRes.value.products || []);
      }
      if (coupRes.status === 'fulfilled') {
        setCoupons(coupRes.value.coupons);
      }
      if (
        cfgRes.status === 'rejected' &&
        restRes.status === 'rejected' &&
        coupRes.status === 'rejected'
      ) {
        console.error('Failed to load storefront data:', cfgRes.reason || restRes.reason);
      }
    } catch (err) {
      console.error('Failed to load storefront data:', err);
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  // Load restaurant detail automatically if opened via SEO ?restaurant=slug deep link
  useEffect(() => {
    if (view.type !== 'restaurant') return;
    if (detailData?.restaurant.slug === view.slug) return;
    let cancelled = false;
    setLoadingDetail(true);
    apiFetch<{
      restaurant: Restaurant;
      items: FoodItem[];
      reviews: ReviewItem[];
    }>(`/api/restaurants/${encodeURIComponent(view.slug)}`)
      .then((res) => {
        if (!cancelled) setDetailData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, detailData?.restaurant.slug]);

  // Dynamic Google SEO Metadata, Search Console Verification, OpenGraph & Schema.org JSON-LD
  useEffect(() => {
    try {
      const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
        if (!content) return;
        let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
        if (!tag) {
          tag = document.createElement('meta');
          tag.setAttribute(attr, key);
          document.head.appendChild(tag);
        }
        tag.content = content;
      };

      const activeRestaurant =
        view.type === 'restaurant' && detailData?.restaurant.slug === view.slug
          ? detailData.restaurant
          : null;
      const activeIsShop = activeRestaurant?.storeType === 'shop';
      const activeShopsTab = view.type === 'home' && fulfillmentTab === 'shops';

      const pageTitle = activeRestaurant
        ? lang === 'bn'
          ? activeIsShop
            ? `${activeRestaurant.nameBn} — গ্রোসারি ও অনলাইন অর্ডার | Foodron BD`
            : `${activeRestaurant.nameBn} — মেনু ও অনলাইন অর্ডার | Foodron BD`
          : activeIsShop
          ? `${activeRestaurant.name} — Groceries & Online Order | Foodron BD`
          : `${activeRestaurant.name} — Menu & Online Food Order | Foodron BD`
        : activeShopsTab
        ? lang === 'bn'
          ? 'ফুডরন বিডি শপস — ঢাকায় অনলাইন গ্রোসারি, কাঁচাবাজার ও ফার্মেসি'
          : 'Foodron BD Shops — Online Grocery, Kacha Bazar & Pharmacy in Dhaka'
        : lang === 'bn'
        ? sc.seoTitleBn
        : sc.seoTitleEn;

      const pageDesc = activeRestaurant
        ? lang === 'bn'
          ? `${activeRestaurant.nameBn} (${activeRestaurant.area}) থেকে অনলাইনে ${activeRestaurant.cuisine} অর্ডার করুন। দ্রুত ডেলিভারি ও বিকাশ/নগদ পেমেন্ট।`
          : activeIsShop
          ? `Order groceries, ${activeRestaurant.cuisine} & essentials online from ${activeRestaurant.name} in ${activeRestaurant.area}, Bangladesh on Foodron BD.`
          : `Order ${activeRestaurant.cuisine} online from ${activeRestaurant.name} in ${activeRestaurant.area}, Bangladesh. Fast delivery with bKash, Nagad & COD.`
        : activeShopsTab
        ? lang === 'bn'
          ? 'ঢাকায় কাঁচাবাজার, সুপারশপ, ফল, মাছ-মাংস ও ফার্মেসি পণ্য অনলাইনে অর্ডার করুন। দ্রুত ডেলিভারি ও বিকাশ/নগদ পেমেন্ট।'
          : 'Shop fresh groceries, kacha bazar, fruits, meat, fish & pharmacy items online in Dhaka with fast delivery on Foodron BD.'
        : lang === 'bn'
        ? sc.seoDescriptionBn
        : sc.seoDescriptionEn;

      document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
      document.title = pageTitle;

      const canonicalUrl = activeRestaurant
        ? `${window.location.origin}/?restaurant=${encodeURIComponent(activeRestaurant.slug)}`
        : activeShopsTab
        ? `${window.location.origin}/?tab=shops`
        : `${window.location.origin}/`;
      const socialImageUrl = resolveAbsoluteSeoUrl(
        window.location.origin,
        activeRestaurant?.coverUrl || sc.heroImageUrl,
        '/og-banner.jpg'
      );

      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonicalUrl;

      for (const hreflang of ['en-BD', 'bn-BD', 'x-default'] as const) {
        let alt = document.querySelector<HTMLLinkElement>(
          `link[rel="alternate"][hreflang="${hreflang}"]`
        );
        if (!alt) {
          alt = document.createElement('link');
          alt.rel = 'alternate';
          alt.hreflang = hreflang;
          document.head.appendChild(alt);
        }
        alt.href = canonicalUrl;
      }

      upsertMeta('name', 'description', pageDesc);
      upsertMeta('name', 'keywords', sc.seoKeywords);
      upsertMeta('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1');
      const normalizedVerification = normalizeGoogleSiteVerificationToken(
        sc.googleSiteVerification
      );
      if (normalizedVerification) {
        upsertMeta('name', 'google-site-verification', normalizedVerification);
      }
      upsertMeta('property', 'og:site_name', 'Foodron BD');
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:title', pageTitle);
      upsertMeta('property', 'og:description', pageDesc);
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:image', socialImageUrl);
      upsertMeta('property', 'og:image:width', '1200');
      upsertMeta('property', 'og:image:height', '630');
      upsertMeta('property', 'og:image:alt', pageTitle);
      upsertMeta('name', 'twitter:card', 'summary_large_image');
      upsertMeta('name', 'twitter:url', canonicalUrl);
      upsertMeta('name', 'twitter:title', pageTitle);
      upsertMeta('name', 'twitter:description', pageDesc);
      upsertMeta('name', 'twitter:image', socialImageUrl);
      upsertMeta('name', 'twitter:image:alt', pageTitle);

      const existingJsonLdScripts = Array.from(
        document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')
      );
      let jsonLdEl = existingJsonLdScripts[0] || null;
      existingJsonLdScripts.slice(1).forEach((extra) => extra.remove());
      if (!jsonLdEl) {
        jsonLdEl = document.createElement('script');
        jsonLdEl.type = 'application/ld+json';
        document.head.appendChild(jsonLdEl);
      }
      jsonLdEl.id = 'foodora-seo-jsonld';

      const reviewCountsByRestId = new Map(
        restaurants.map((r) => [r.id, Math.max(1, Number(r.reviewCount) || 12)])
      );
      const safeLogoUrl = resolveAbsoluteSeoUrl(
        window.location.origin,
        sc.brandLogoUrl,
        '/foodron-logo-crest.jpg'
      );
      const safeOgImage = resolveAbsoluteSeoUrl(
        window.location.origin,
        sc.heroImageUrl,
        '/og-banner.jpg'
      );

      const structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            name: 'Foodron BD',
            url: `${window.location.origin}/`,
            inLanguage: ['en-BD', 'bn-BD'],
            potentialAction: {
              '@type': 'SearchAction',
              target: `${window.location.origin}/?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
          {
            '@type': 'Organization',
            name: 'Foodron BD',
            url: `${window.location.origin}/`,
            logo: safeLogoUrl,
            image: safeOgImage,
            areaServed: {
              '@type': 'Country',
              name: 'Bangladesh',
            },
          },
          {
            '@type': 'FoodEstablishment',
            name: 'Foodron BD',
            url: `${window.location.origin}/`,
            image: safeOgImage,
            telephone: '+8801712345678',
            priceRange: '৳৳',
            servesCuisine: ['Bangladeshi', 'Kacchi Biriyani', 'Burgers', 'Pizza', 'Kabab'],
            address: {
              '@type': 'PostalAddress',
              streetAddress: 'Gulshan Avenue, Gulshan 2',
              addressLocality: 'Dhaka',
              addressRegion: 'Dhaka',
              postalCode: '1212',
              addressCountry: 'BD',
            },
            areaServed: 'Bangladesh',
            description: pageDesc,
          },
          ...(activeRestaurant
            ? [
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    {
                      '@type': 'ListItem',
                      position: 1,
                      name: 'Home',
                      item: `${window.location.origin}/`,
                    },
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: activeRestaurant.area || 'Dhaka',
                      item: `${window.location.origin}/?area=${encodeURIComponent(
                        activeRestaurant.area || 'Dhaka'
                      )}`,
                    },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: activeRestaurant.name,
                      item: canonicalUrl,
                    },
                  ],
                },
              ]
            : []),
          {
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'How does food delivery work on Foodron BD?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Add dishes from Dhaka restaurants to your cart, where Pathao Food, Foodron Express Rider, or restaurant rider delivery is automatically calculated, then pay via bKash, Nagad, SSLCommerz, or Cash on Delivery.',
                },
              },
              {
                '@type': 'Question',
                name: 'Which areas in Dhaka are covered for FOODRON orders?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'FOODRON delivers inside Dhaka city only, covering Gulshan, Banani, Bashundhara R/A, Dhanmondi, Uttara, Mirpur, Mohammadpur, Motijheel, Badda, Rampura, Khilgaon, Tejgaon, and Old Dhaka.',
                },
              },
            ],
          },
          ...(storefrontProducts.length > 0
            ? [
                {
                  '@type': 'ItemList',
                  name: pageTitle,
                  numberOfItems: storefrontProducts.length,
                  itemListElement: storefrontProducts.slice(0, 24).map((p, idx) => ({
                    '@type': 'ListItem',
                    position: idx + 1,
                    url: `${window.location.origin}/?restaurant=${encodeURIComponent(p.restaurantSlug)}`,
                    item: buildProductRichJsonLdNode({
                      origin: window.location.origin,
                      id: p.id,
                      name: p.name,
                      category: p.category,
                      description: p.description,
                      imageUrl: p.imageUrl,
                      price: p.price,
                      discountPrice: p.discountPrice,
                      inStock: p.inStock,
                      isAvailable: p.isAvailable,
                      deliveryFee: p.deliveryFee,
                      restaurantName: p.restaurantName,
                      restaurantSlug: p.restaurantSlug,
                      restaurantCuisine: p.restaurantCuisine,
                      rating: p.rating,
                      reviewCount: reviewCountsByRestId.get(p.restaurantId) ?? 12,
                    }),
                  })),
                },
              ]
            : []),
          ...(activeRestaurant
            ? [
                {
                  '@type': activeIsShop ? 'GroceryStore' : 'Restaurant',
                  name: activeRestaurant.name,
                  url: canonicalUrl,
                  ...(activeIsShop ? {} : { servesCuisine: activeRestaurant.cuisine }),
                  telephone: activeRestaurant.phone || '+8801710000000',
                  priceRange: activeRestaurant.priceTier || '৳৳',
                  image: resolveAbsoluteSeoUrl(
                    window.location.origin,
                    activeRestaurant.coverUrl,
                    '/og-banner.jpg'
                  ),
                  address: {
                    '@type': 'PostalAddress',
                    streetAddress:
                      activeRestaurant.address || `${activeRestaurant.area || 'Dhaka'}, Bangladesh`,
                    addressLocality: activeRestaurant.area || 'Dhaka',
                    addressRegion: activeRestaurant.area || 'Bangladesh',
                    addressCountry: 'BD',
                  },
                  aggregateRating: {
                    '@type': 'AggregateRating',
                    ratingValue: Number(activeRestaurant.rating) || 4.5,
                    bestRating: 5,
                    worstRating: 1,
                    reviewCount: Math.max(1, activeRestaurant.reviewCount || 1),
                  },
                },
              ]
            : (activeShopsTab
                ? restaurants.filter((r) => r.storeType === 'shop')
                : restaurants
              )
                .slice(0, 14)
                .map((r) => ({
                  '@type': r.storeType === 'shop' ? 'GroceryStore' : 'Restaurant',
                  name: r.name,
                  url: `${window.location.origin}/?restaurant=${encodeURIComponent(r.slug)}`,
                  ...(r.storeType === 'shop' ? {} : { servesCuisine: r.cuisine }),
                  telephone: r.phone || '+8801710000000',
                  priceRange: r.priceTier || '৳৳',
                  image: resolveAbsoluteSeoUrl(window.location.origin, r.coverUrl, '/og-banner.jpg'),
                  address: {
                    '@type': 'PostalAddress',
                    streetAddress: r.address || `${r.area || 'Dhaka'}, Bangladesh`,
                    addressLocality: r.area || 'Dhaka',
                    addressRegion: r.area || 'Bangladesh',
                    addressCountry: 'BD',
                  },
                  aggregateRating: {
                    '@type': 'AggregateRating',
                    ratingValue: Number(r.rating) || 4.5,
                    bestRating: 5,
                    worstRating: 1,
                    reviewCount: Math.max(1, r.reviewCount || 1),
                  },
                }))),
        ],
      };

      jsonLdEl.textContent = JSON.stringify(structuredData);

      // Sync optional Analytics / Tag Manager / Meta Pixel tags configured in Admin Panel
      const gaId = normalizeGoogleAnalyticsId(sc.googleAnalyticsId);
      const existingGaSrc = document.getElementById('foodron-ga4-src') as HTMLScriptElement | null;
      const existingGaCfg = document.getElementById('foodron-ga4-cfg') as HTMLScriptElement | null;
      if (gaId) {
        if (existingGaSrc?.getAttribute('data-tag-id') !== gaId) {
          existingGaSrc?.remove();
          existingGaCfg?.remove();
          const s1 = document.createElement('script');
          s1.id = 'foodron-ga4-src';
          s1.async = true;
          s1.setAttribute('data-tag-id', gaId);
          s1.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
          document.head.appendChild(s1);

          const s2 = document.createElement('script');
          s2.id = 'foodron-ga4-cfg';
          s2.setAttribute('data-tag-id', gaId);
          s2.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`;
          document.head.appendChild(s2);
        }
      } else {
        existingGaSrc?.remove();
        existingGaCfg?.remove();
      }

      const gtmId = normalizeGoogleTagManagerId(sc.googleTagManagerId);
      const existingGtm = document.getElementById('foodron-gtm-src') as HTMLScriptElement | null;
      if (gtmId) {
        if (existingGtm?.getAttribute('data-tag-id') !== gtmId) {
          existingGtm?.remove();
          const gtmScript = document.createElement('script');
          gtmScript.id = 'foodron-gtm-src';
          gtmScript.setAttribute('data-tag-id', gtmId);
          gtmScript.text = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`;
          document.head.appendChild(gtmScript);
        }
      } else {
        existingGtm?.remove();
      }

      const pixelId = normalizeMetaPixelId(sc.metaPixelId);
      const existingPixel = document.getElementById('foodron-fbpixel-src') as HTMLScriptElement | null;
      if (pixelId) {
        if (existingPixel?.getAttribute('data-tag-id') !== pixelId) {
          existingPixel?.remove();
          const pxScript = document.createElement('script');
          pxScript.id = 'foodron-fbpixel-src';
          pxScript.setAttribute('data-tag-id', pixelId);
          pxScript.text = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`;
          document.head.appendChild(pxScript);
        }
      } else {
        existingPixel?.remove();
      }
    } catch {
      // non-fatal SEO injection guard
    }
  }, [storefrontProducts, restaurants, sc, lang, view, detailData]);

  // Real-time storefront analytics beacon (anonymous session ID, non-blocking)
  const sendRealtimeAnalyticsEvent = useCallback(
    (
      eventType:
        | 'page_view'
        | 'heartbeat'
        | 'restaurant_view'
        | 'search'
        | 'add_to_cart'
        | 'order_placed',
      path: string,
      label?: string
    ) => {
      try {
        const key = 'foodron_analytics_sid_v1';
        let sid = window.sessionStorage.getItem(key) || '';
        if (!sid || sid.length < 6) {
          sid = `sid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
          window.sessionStorage.setItem(key, sid);
        }
        const isMobile =
          window.innerWidth < 768 ||
          /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
        const payload = JSON.stringify({
          sessionId: sid,
          eventType,
          path,
          label: label || '',
          device: isMobile ? 'mobile' : 'desktop',
          referrer: document.referrer || '',
        });
        fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {
          // silent non-blocking telemetry
        });
      } catch {
        // ignore storage/network failures
      }
    },
    []
  );

  const lastTrackedPathRef = useRef<string>('');
  useEffect(() => {
    const viewPath =
      view.type === 'home'
        ? '/'
        : view.type === 'restaurant'
        ? `/restaurant/${view.slug}`
        : `/${view.type}`;
    const viewLabel =
      view.type === 'home'
        ? 'Home Storefront'
        : view.type === 'restaurant'
        ? detailData?.restaurant?.slug === view.slug
          ? detailData.restaurant.name
          : view.slug
        : view.type === 'tracking'
        ? 'Order Tracking'
        : view.type === 'customer'
        ? 'Customer Account'
        : view.type === 'vendor'
        ? 'Partner Dashboard'
        : view.type === 'rider'
        ? 'Rider Hub'
        : 'Admin Console';

    if (lastTrackedPathRef.current !== viewPath) {
      lastTrackedPathRef.current = viewPath;
      sendRealtimeAnalyticsEvent(
        view.type === 'restaurant' ? 'restaurant_view' : 'page_view',
        viewPath,
        viewLabel
      );
    }

    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendRealtimeAnalyticsEvent('heartbeat', viewPath, viewLabel);
      }
    }, 30_000);

    return () => window.clearInterval(heartbeatTimer);
  }, [view, detailData?.restaurant?.name, detailData?.restaurant?.slug, sendRealtimeAnalyticsEvent]);

  // Load favorites, notifications & latest active order when user session is active
  const prevUserUidRef = useRef<string | null>(null);

  useEffect(() => {
    const nextUid = user?.uid || null;
    if (prevUserUidRef.current !== nextUid) {
      prevUserUidRef.current = nextUid;
      setFavoriteIds([]);
      setNotifications([]);
      knownNotifIdsRef.current = new Set();
      hasHydratedNotifsRef.current = false;
      if (nextUid) {
        setLastTrackedOrder(null);
      }
    }
  }, [user?.uid]);

  const refreshPublicBanner = useCallback(async () => {
    try {
      const cfgRes = await apiFetch<{
        featuredActiveOrder?: TrackedOrderShortcut | null;
        settings?: PlatformSettings | null;
        deliveryFinancialConfig?: DeliveryFinancialConfig | null;
        dhakaZoneCoverage?: DhakaZoneCoverageItem[];
      }>('/api/public-config');
      setFeaturedActiveOrder(cfgRes.featuredActiveOrder || null);
      if (cfgRes.settings) {
        setPublicSettings(cfgRes.settings);
      }
      if (cfgRes.deliveryFinancialConfig || cfgRes.settings?.deliveryFinancialConfig) {
        setDeliveryFinancialConfig(
          cfgRes.deliveryFinancialConfig || cfgRes.settings?.deliveryFinancialConfig || null
        );
      }
      if (cfgRes.dhakaZoneCoverage) {
        setDhakaZoneCoverage(cfgRes.dhakaZoneCoverage);
      }
    } catch {
      // ignore non-critical background refresh
    }
  }, []);

  const loadUserSignals = useCallback(async () => {
    if (!user) {
      setFavoriteIds([]);
      setNotifications([]);
      knownNotifIdsRef.current = new Set();
      hasHydratedNotifsRef.current = false;
      return;
    }
    try {
      const [favRes, notifRes, ordersRes] = await Promise.all([
        apiFetch<{ favorites: Array<{ restaurantId: number }> }>('/api/customer/favorites'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
        apiFetch<{
          orders: Array<{
            id: number;
            orderNumber: string;
            trackingToken?: string;
            restaurantName: string;
            estimatedMinutes: number;
            status: string;
          }>;
        }>('/api/customer/orders').catch(() => ({ orders: [] })),
      ]);
      const safeFavs = Array.isArray(favRes?.favorites) ? favRes.favorites : [];
      const safeNotifs = Array.isArray(notifRes?.notifications) ? notifRes.notifications : [];
      const safeOrders = Array.isArray(ordersRes?.orders) ? ordersRes.orders : [];

      setFavoriteIds(safeFavs.map((f) => f.restaurantId));

      if (hasHydratedNotifsRef.current) {
        const freshNotif = safeNotifs.find(
          (n) => !n.isRead && !knownNotifIdsRef.current.has(n.id)
        );
        if (freshNotif) {
          const isNewOrder = freshNotif.title.toLowerCase().includes('new order');
          const dKey =
            isNewOrder && freshNotif.relatedOrderId
              ? `order_created_${freshNotif.relatedOrderId}`
              : `notif_${freshNotif.id}`;
          void playOrderAlertChime(isNewOrder ? 'new_order' : 'status_update', {
            dedupKey: dKey,
          });
          triggerBrowserPushNotification({
            title: freshNotif.title,
            body: freshNotif.message,
            tag: dKey,
          });
          showToast(freshNotif.title);
        }
      }
      knownNotifIdsRef.current = new Set(safeNotifs.map((n) => n.id));
      hasHydratedNotifsRef.current = true;
      setNotifications(safeNotifs);

      if (!user.isSandbox) {
        const activeOrder = safeOrders.find(
          (o) => o.status !== 'delivered' && o.status !== 'cancelled'
        );
        if (activeOrder) {
          setLastTrackedOrder({
            orderId: activeOrder.id,
            trackingToken: activeOrder.trackingToken,
            orderNumber: activeOrder.orderNumber,
            restaurantName: activeOrder.restaurantName,
            estimatedMinutes: activeOrder.estimatedMinutes,
            status: activeOrder.status,
          });
        } else {
          setLastTrackedOrder((prev) => (prev && !prev.isSandbox ? null : prev));
        }
      }
    } catch {
      // ignore if guest
    }
  }, [user, showToast]);

  useEffect(() => {
    loadUserSignals();
  }, [loadUserSignals]);

  useRealtimeEvents({
    enabled: Boolean(user?.uid || lastTrackedOrder?.orderId),
    token: getAuthToken(),
    orderId: lastTrackedOrder?.orderId ?? null,
    trackingToken: lastTrackedOrder?.trackingToken ?? null,
    pollFallbackMs: 4000,
    onSync: () => {
      void loadUserSignals();
      void refreshPublicBanner();
    },
    onEvent: (ev) => {
      if (ev.type === 'order:created') {
        const isOwnerMatch =
          user?.role === 'restaurant_owner' &&
          (!ev.payload.restaurantOwnerUid || ev.payload.restaurantOwnerUid === user.uid);
        if (
          isOwnerMatch ||
          user?.role === 'rider' ||
          user?.role === 'admin' ||
          user?.role === 'super_admin'
        ) {
          const newOrderMsg =
            lang === 'bn'
              ? `নতুন অর্ডার এসেছে: ${String(ev.payload.orderNumber || '')}`
              : `New order arrived: ${String(ev.payload.orderNumber || '')}`;
          void playOrderAlertChime('new_order', {
            dedupKey: `order_created_${String(ev.payload.orderId || ev.payload.orderNumber || '')}`,
          });
          triggerBrowserPushNotification({
            title: newOrderMsg,
            body: String(ev.payload.restaurantName || 'Foodron BD'),
            tag: `order_created_${String(ev.payload.orderId || ev.payload.orderNumber || '')}`,
          });
          showToast(newOrderMsg);
        }
        void loadUserSignals();
        void refreshPublicBanner();
      } else if (ev.type === 'order:updated') {
        const ordNum = String(ev.payload.orderNumber || '');
        const st = String(ev.payload.status || '').replace(/_/g, ' ');
        const isMyTrackedOrder =
          (lastTrackedOrder?.orderId && lastTrackedOrder.orderId === Number(ev.payload.orderId)) ||
          (user?.uid && ev.payload.customerUid === user.uid);
        if (ordNum && st && isMyTrackedOrder) {
          const statusMsg =
            lang === 'bn'
              ? `অর্ডার ${ordNum} আপডেট: ${st}`
              : `Order ${ordNum} updated: ${st}`;
          void playOrderAlertChime('status_update', {
            dedupKey: `order_status_${String(ev.payload.orderId || '')}_${String(ev.payload.status || '')}`,
          });
          triggerBrowserPushNotification({
            title: statusMsg,
            body: String(ev.payload.restaurantName || 'Foodron BD'),
            tag: `order_status_${String(ev.payload.orderId || '')}_${String(ev.payload.status || '')}`,
          });
          showToast(statusMsg);
        }
        if (lastTrackedOrder?.orderId === Number(ev.payload.orderId)) {
          if (ev.payload.status === 'delivered' || ev.payload.status === 'cancelled') {
            setLastTrackedOrder(null);
          } else if (typeof ev.payload.status === 'string') {
            const nextStatus = ev.payload.status;
            setLastTrackedOrder((prev) => (prev ? { ...prev, status: nextStatus } : prev));
          }
        }
        void loadUserSignals();
        void refreshPublicBanner();
      } else if (ev.type === 'notification:created') {
        if (ev.payload.title) {
          const titleStr = String(ev.payload.title);
          const bodyStr = String(ev.payload.message || '');
          const isNewOrder = titleStr.toLowerCase().includes('new order');
          const dKey =
            isNewOrder && ev.payload.relatedOrderId
              ? `order_created_${String(ev.payload.relatedOrderId)}`
              : `notif_rt_${titleStr}`;
          void playOrderAlertChime(isNewOrder ? 'new_order' : 'status_update', {
            dedupKey: dKey,
          });
          triggerBrowserPushNotification({
            title: titleStr,
            body: bodyStr,
            tag: dKey,
          });
          showToast(titleStr);
        }
        void loadUserSignals();
      }
    },
  });

  const handleNotificationClick = useCallback(
    async (n: NotificationItem) => {
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)));
      setNotifOpen(false);
      apiFetch(`/api/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});

      if (n.relatedOrderId) {
        setView({ type: 'tracking', orderId: n.relatedOrderId });
      } else if (user?.role === 'restaurant_owner') {
        setView({ type: 'vendor' });
      } else if (user?.role === 'rider') {
        setView({ type: 'rider' });
      } else if (user?.role === 'super_admin' || user?.role === 'admin') {
        setView({ type: 'admin' });
      } else {
        setView({ type: 'customer' });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user?.role]
  );

  // Fetch live Dhaka zone weather from Open-Meteo proxy
  useEffect(() => {
    let cancelled = false;
    apiFetch<{
      weather: {
        tempC: number;
        labelEn: string;
        labelBn: string;
        isRaining: boolean;
        rainBufferMin: number;
      };
    }>(`/api/free/weather?lat=${selectedArea.lat}&lng=${selectedArea.lng}`)
      .then((res) => {
        if (!cancelled) setWeather(res.weather);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedArea.lat, selectedArea.lng]);

  const handleUseCurrentGps = (scrollToMap = false) => {
    const focusTopMap = () => {
      if (!scrollToMap) return;
      if (view.type !== 'home') {
        setView({ type: 'home' });
      }
      window.setTimeout(() => {
        document
          .getElementById('nearby-restaurants-map')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    };

    if (!navigator.geolocation) {
      focusTopMap();
      showToast(lang === 'bn' ? 'জিপিএস সমর্থিত নয় — ম্যাপে এলাকা ট্যাপ করুন' : 'Geolocation unavailable — tap the map to choose area');
      return;
    }

    const applyDetectedCoords = async (lat: number, lng: number) => {
      const nearest = resolveNearestAreaFromList(lat, lng, FOODRON_PUBLIC_AREA_PRESETS);
      const fallbackPreset = nearest.area || FOODRON_PUBLIC_AREA_PRESETS[0];
      let areaName = fallbackPreset.name;
      let areaNameBn = fallbackPreset.nameBn;
      let displayName = `${fallbackPreset.name}, Dhaka`;

      try {
        const res = await apiFetch<{ areaName: string; displayName: string }>(
          `/api/free/reverse-geocode?lat=${lat}&lng=${lng}&lang=${lang}`
        );
        const canonical = normalizeFoodronServiceArea(res.areaName || res.displayName);
        if (canonical) {
          areaName = canonical.name;
          areaNameBn = canonical.nameBn;
          displayName = res.displayName || `${canonical.name}, Dhaka`;
        } else {
          const hint = matchCanonicalAreaFromHints(
            [res.areaName, res.displayName],
            lat,
            lng,
            FOODRON_PUBLIC_AREA_PRESETS
          );
          const presetMatch = FOODRON_PUBLIC_AREA_PRESETS.find(
            (a) => a.name.toLowerCase() === (hint || '').toLowerCase()
          );
          if (presetMatch) {
            areaName = presetMatch.name;
            areaNameBn = presetMatch.nameBn;
          }
          displayName = res.displayName || `${areaName}, Dhaka`;
        }
      } catch {
        // Keep nearest FOODRON service area fallback when reverse-geocode fails
      }

      const nextArea = {
        name: areaName,
        nameBn: areaNameBn,
        lat,
        lng,
        displayName,
      };
      setSelectedArea(nextArea);
      setCustomerLocationActive(true);
      saveRecentAddress({
        shortName: nextArea.name,
        shortNameBn: nextArea.nameBn,
        displayName,
        lat,
        lng,
      });
      focusTopMap();
      showToast(
        lang === 'bn' ? `অবস্থান সেট হয়েছে: ${areaNameBn}` : `Delivery zone set: ${areaName}`
      );
    };

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await applyDetectedCoords(pos.coords.latitude, pos.coords.longitude);
        } finally {
          setLocatingGps(false);
        }
      },
      (err) => {
        if (err && err.code !== 1) {
          // Retry once with fast Wi-Fi/network positioning on timeout or unavailable fix
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              try {
                await applyDetectedCoords(pos.coords.latitude, pos.coords.longitude);
              } finally {
                setLocatingGps(false);
              }
            },
            () => {
              setLocatingGps(false);
              focusTopMap();
              showToast(
                lang === 'bn'
                  ? 'জিপিএস পাওয়া যায়নি — ম্যাপে ট্যাপ করে অবস্থান দিন'
                  : 'Could not lock GPS — tap map or search to set area'
              );
            },
            { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
          );
          return;
        }
        setLocatingGps(false);
        focusTopMap();
        showToast(
          lang === 'bn'
            ? 'লোকেশন পারমিশন বন্ধ আছে — ম্যাপে পিন বসিয়ে এলাকা দিন'
            : 'Location permission blocked — tap any point on the map to locate'
        );
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    );
  };

  const openRestaurant = useCallback(async (slug: string) => {
    setRecentlyViewedSlugs((prev) => {
      const next = pushRecentlyViewedSlug(prev, slug, 6);
      saveRecentlyViewedSlugs(next);
      return next;
    });
    setView({ type: 'restaurant', slug });
    setLoadingDetail(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const res = await apiFetch<{
        restaurant: Restaurant;
        items: FoodItem[];
        reviews: ReviewItem[];
      }>(`/api/restaurants/${slug}`);
      setDetailData(res);
    } catch (err) {
      console.error('Failed to load restaurant detail:', err);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const handleToggleFavorite = async (restaurantId: number) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const res = await apiFetch<{ favorited: boolean }>('/api/customer/favorites', {
      method: 'POST',
      body: JSON.stringify({ restaurantId }),
    });
    setFavoriteIds((prev) =>
      res.favorited ? [...prev, restaurantId] : prev.filter((id) => id !== restaurantId)
    );
  };

  const handleAddToCart = (restaurant: Restaurant, item: CartItemInput) => {
    const allowed = canAddToSingleRestaurantCart(cartItems, restaurant.id);
    if (!allowed) {
      setPendingSwitchItem({ restaurant, item });
      return;
    }
    setCartRestaurant(restaurant);
    setCartItems((prev) => [...prev, item]);
    sendRealtimeAnalyticsEvent('add_to_cart', `/restaurant/${restaurant.slug}`, item.name);
    showToast(
      lang === 'bn' ? `${item.nameBn} কার্টে যোগ হয়েছে` : `${item.name} added to cart`
    );
  };

  const handleQuickAddProduct = (product: StorefrontProduct) => {
    const matchedRest = restaurants.find((r) => r.id === product.restaurantId);
    const liveStatus = computeRestaurantLiveStatus(
      matchedRest || {
        isOpen: product.isOpen,
        orderingEnabled: true,
      }
    );
    if (!liveStatus.canOrder) {
      showToast(
        !liveStatus.orderingEnabled
          ? lang === 'bn'
            ? liveStatus.directoryNoticeBn || buildRestaurantUnavailableMessage(product.restaurantName, 'approved', false, lang)
            : liveStatus.directoryNoticeEn || buildRestaurantUnavailableMessage(product.restaurantName, 'approved', false, lang)
          : buildRestaurantUnavailableMessage(product.restaurantName, 'approved', false, lang)
      );
      return;
    }
    if (!product.inStock) {
      showToast(lang === 'bn' ? 'দুঃখিত, খাবারটি স্টকে নেই' : 'Sorry, this dish is out of stock');
      return;
    }
    const matched: Restaurant =
      matchedRest || {
        id: product.restaurantId,
        ownerUid: '',
        name: product.restaurantName,
        nameBn: product.restaurantNameBn,
        slug: product.restaurantSlug,
        cuisine: product.restaurantCuisine,
        area: product.restaurantArea,
        address: product.restaurantArea,
        lat: selectedArea.lat,
        lng: selectedArea.lng,
        phone: '',
        email: '',
        description: '',
        logoUrl: product.restaurantLogoUrl,
        coverUrl: product.restaurantCoverUrl || product.imageUrl,
        tradeLicense: null,
        nidNumber: null,
        payoutMethod: 'bkash',
        payoutAccount: '',
        rating: product.rating,
        reviewCount: 0,
        deliveryTimeMin: product.deliveryTimeMin,
        deliveryFee: product.deliveryFee,
        minOrder: product.minOrder,
        discountPct: 0,
        priceTier: '৳৳',
        openingHours: '10:00 AM - 11:30 PM',
        isOpen: product.isOpen,
        isSponsored: false,
        isNew: false,
        deliveryMode: product.deliveryMode,
        commissionRate: '15.00',
        commissionType: 'percentage',
        fixedCommission: 0,
        subscriptionPlan: 'basic',
        status: 'approved',
      };

    handleAddToCart(matched, {
      foodItemId: product.id,
      restaurantId: product.restaurantId,
      name: product.name,
      nameBn: product.nameBn,
      basePrice: product.price,
      discountPrice: product.discountPrice,
      variationName: product.variationsJson?.[0]?.name || 'Regular',
      variationDelta: product.variationsJson?.[0]?.priceDelta || 0,
      addons: [],
      quantity: 1,
      imageUrl: product.imageUrl,
    });
  };

  const confirmSwitchRestaurantCart = () => {
    if (!pendingSwitchItem) return;
    setCartRestaurant(pendingSwitchItem.restaurant);
    setCartItems([pendingSwitchItem.item]);
    setPendingSwitchItem(null);
    showToast(
      lang === 'bn' ? 'নতুন রেস্টুরেন্টের কার্ট শুরু হয়েছে' : 'Started new cart for this restaurant'
    );
  };

  const handleKeepExistingAndAdd = () => {
    if (!pendingSwitchItem) return;
    setCartItems((prev) => [...prev, pendingSwitchItem.item]);
    setPendingSwitchItem(null);
    showToast(
      lang === 'bn'
        ? `${pendingSwitchItem.item.nameBn} আগের খাবারের সাথে কার্টে যুক্ত হয়েছে`
        : `${pendingSwitchItem.item.name} added to cart with existing items`
    );
  };

  const handleUpdateQty = (idx: number, delta: number) => {
    setCartItems((prev) => {
      const next = prev
        .map((it, i) => (i === idx ? { ...it, quantity: it.quantity + delta } : it))
        .filter((it) => it.quantity > 0);
      if (next.length === 0) setCartRestaurant(null);
      return next;
    });
  };

  const handleUpdateCartItemInstructions = (idx: number, value: string) => {
    const capped = value.slice(0, 250);
    setCartItems((prev) =>
      prev.map((it, i) =>
        i === idx ? { ...it, specialInstructions: capped } : it
      )
    );
  };

  const handleRemoveCartItem = (idx: number) => {
    setCartItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length === 0) setCartRestaurant(null);
      return next;
    });
  };

  const handleClearCart = () => {
    setCartItems([]);
    setCartRestaurant(null);
  };

  const handleReorderOrder = (order: OrderRecord) => {
    const result = buildReorderCartPayload(order, restaurants, storefrontProducts, (): Restaurant => {
      const matchingProd = storefrontProducts.find((p) => p.restaurantId === order.restaurantId);
      return {
        id: order.restaurantId,
        ownerUid: '',
        name: order.restaurantName,
        nameBn: matchingProd?.restaurantNameBn || order.restaurantName,
        slug: matchingProd?.restaurantSlug || `restaurant-${order.restaurantId}`,
        cuisine: matchingProd?.restaurantCuisine || 'Restaurant',
        area: order.deliveryArea || matchingProd?.restaurantArea || selectedArea.name,
        address: order.restaurantAddress || order.deliveryArea || selectedArea.name,
        lat: order.restaurantLat ?? selectedArea.lat,
        lng: order.restaurantLng ?? selectedArea.lng,
        phone: order.restaurantPhone || '',
        email: '',
        description: '',
        logoUrl:
          matchingProd?.restaurantLogoUrl ||
          order.itemsSnapshotJson[0]?.imageUrl ||
          '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg',
        coverUrl:
          matchingProd?.restaurantCoverUrl ||
          order.itemsSnapshotJson[0]?.imageUrl ||
          '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg',
        tradeLicense: null,
        nidNumber: null,
        payoutMethod: 'bkash',
        payoutAccount: '',
        rating: String(matchingProd?.rating ?? '4.8'),
        reviewCount: 0,
        deliveryTimeMin: order.estimatedMinutes || matchingProd?.deliveryTimeMin || 30,
        deliveryFee: order.deliveryFee ?? matchingProd?.deliveryFee ?? 40,
        minOrder: matchingProd?.minOrder ?? 0,
        discountPct: 0,
        priceTier: '৳৳',
        openingHours: '10:00 AM - 11:30 PM',
        isOpen: matchingProd?.isOpen ?? true,
        isSponsored: false,
        isNew: false,
        deliveryMode: order.deliveryMode || matchingProd?.deliveryMode || 'foodora',
        commissionRate: '15.00',
        commissionType: 'percentage',
        fixedCommission: 0,
        subscriptionPlan: 'basic',
        status: 'approved' as const,
      };
    });

    if (!result.ok) {
      showToast(lang === 'bn' ? result.reasonBn : result.reasonEn);
      return;
    }

    setPendingSwitchItem(null);
    setCartRestaurant(result.restaurant);
    setCartItems(result.items);
    setCartOpen(true);

    if (result.skippedOutOfStockNames.length > 0) {
      showToast(
        lang === 'bn'
          ? `${result.items.length}টি খাবার কার্টে যোগ হয়েছে (${result.skippedOutOfStockNames.join(', ')} স্টক আউট থাকায় বাদ দেওয়া হয়েছে)`
          : `Added ${result.items.length} item${result.items.length > 1 ? 's' : ''} to cart (skipped out of stock: ${result.skippedOutOfStockNames.join(', ')})`
      );
    } else {
      showToast(
        lang === 'bn'
          ? `${result.restaurant.name}-এর পূর্বের অর্ডার কার্টে যোগ হয়েছে`
          : `Populated cart with your previous order from ${result.restaurant.name}`
      );
    }
  };

  const handleSwitchWorkspace = async (
    role: 'customer' | 'restaurant_owner' | 'shop_partner' | 'rider',
    targetView: ViewMode
  ) => {
    setPendingVendorRedirect(false);
    setPendingAdminRedirect(false);
    await signInSandboxPersona(role);
    setAuthModalOpen(false);
    setView(targetView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isPrivilegedAdmin = Boolean(user && (user.role === 'admin' || user.role === 'super_admin'));

  useEffect(() => {
    if (pendingAdminRedirect && isPrivilegedAdmin) {
      setPendingAdminRedirect(false);
      setAuthModalOpen(false);
      setView({ type: 'admin' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [pendingAdminRedirect, isPrivilegedAdmin]);

  const [pendingVendorStoreType, setPendingVendorStoreType] = useState<'restaurant' | 'shop'>('restaurant');

  useEffect(() => {
    if (pendingVendorRedirect && user) {
      setPendingVendorRedirect(false);
      setAuthModalOpen(false);
      setView({
        type: 'vendor',
        onboarding: user.role !== 'restaurant_owner',
        initialStoreType: pendingVendorStoreType,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [pendingVendorRedirect, pendingVendorStoreType, user]);

  const openPartnerPortal = useCallback(
    (onboarding = true, preferredStoreType: 'restaurant' | 'shop' = 'restaurant') => {
      const hasRealPartnerOrUser =
        Boolean(user) &&
        (!user!.isSandbox ||
          (!onboarding &&
            (user!.role === 'restaurant_owner' ||
              user!.role === 'admin' ||
              user!.role === 'super_admin')));
      if (hasRealPartnerOrUser) {
        setView({ type: 'vendor', onboarding, initialStoreType: preferredStoreType });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      clearError();
      setPendingAdminRedirect(false);
      setShowAdminPinBox(false);
      setPendingVendorStoreType(preferredStoreType);
      setPendingVendorRedirect(true);
      setAuthMode('register');
      setAuthRole('restaurant_owner');
      setAuthModalOpen(true);
    },
    [user, clearError]
  );

  const openAdminOrPromptSignIn = useCallback(() => {
    if (isPrivilegedAdmin) {
      setView({ type: 'admin' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    clearError();
    setPendingVendorRedirect(false);
    setPendingAdminRedirect(true);
    setShowAdminPinBox(true);
    setAuthModalOpen(true);
  }, [isPrivilegedAdmin, clearError]);

  const activeModeRestaurants = useMemo(
    () => filterCatalogByStoreType(restaurants, isShopsMode ? 'shop' : 'restaurant'),
    [restaurants, isShopsMode]
  );

  const activeModeProducts = useMemo(
    () => filterCatalogByStoreType(storefrontProducts, isShopsMode ? 'shop' : 'restaurant'),
    [storefrontProducts, isShopsMode]
  );

  const sidebarOffers = useMemo(
    () =>
      buildSidebarOffers({
        coupons,
        products: activeModeProducts,
        restaurants: activeModeRestaurants,
        lang,
      }),
    [coupons, activeModeProducts, activeModeRestaurants, lang]
  );

  const allBannerOffers = useMemo(
    () =>
      buildSidebarOffers({
        coupons,
        products: activeModeProducts,
        restaurants: activeModeRestaurants,
        lang,
        maxProductOffers: 100,
        maxStoreOffers: 100,
      }),
    [coupons, activeModeProducts, activeModeRestaurants, lang]
  );

  const storeProductCategoriesById = useMemo(() => {
    const map = new Map<number, Set<string>>();
    for (const p of activeModeProducts) {
      let set = map.get(p.restaurantId);
      if (!set) {
        set = new Set<string>();
        map.set(p.restaurantId, set);
      }
      set.add(p.category);
      set.add(p.name);
    }
    return map;
  }, [activeModeProducts]);

  const effectiveSummaryFulfillmentTab: 'delivery' | 'pickup' = isShopsMode
    ? 'delivery'
    : fulfillmentTab;

  const customerLocationSummary = useMemo(
    () =>
      summarizeCustomerLocationOffers(
        activeModeRestaurants,
        coupons,
        selectedArea.lat,
        selectedArea.lng,
        {
          maxDeliveryRadiusKm: 8,
          fulfillmentTab: effectiveSummaryFulfillmentTab,
          deliveryFinancialConfig,
          lang,
        }
      ),
    [
      activeModeRestaurants,
      coupons,
      selectedArea.lat,
      selectedArea.lng,
      effectiveSummaryFulfillmentTab,
      deliveryFinancialConfig,
      lang,
    ]
  );

  const locationDirectory = useMemo(
    () =>
      summarizeRestaurantsByLocation(
        activeModeRestaurants,
        coupons,
        selectedArea.lat,
        selectedArea.lng,
        {
          maxDeliveryRadiusKm: 8,
          fulfillmentTab: effectiveSummaryFulfillmentTab,
          deliveryFinancialConfig,
          lang,
        }
      ),
    [
      activeModeRestaurants,
      coupons,
      selectedArea.lat,
      selectedArea.lng,
      effectiveSummaryFulfillmentTab,
      deliveryFinancialConfig,
      lang,
    ]
  );

  const locationModalPins = useMemo<NearbyRestaurantMapPin[]>(
    () =>
      locationDirectory.entries.map((entry) => {
        const liveStatus = computeRestaurantLiveStatus(entry.restaurant);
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
          deliveryTimeMin: entry.locationEval.estimatedMinutes,
          deliveryFee: entry.locationEval.estimatedDeliveryFee,
          distanceKm: entry.locationEval.distanceKm,
          isOpen: liveStatus.isOpenNow,
          discountPct: entry.restaurant.discountPct,
          offerBadge: entry.offerBadge.badgeShortText || null,
          couponCode: entry.offerBadge.couponCode || null,
        };
      }),
    [locationDirectory.entries]
  );

  const filteredProducts = useMemo(() => {
    const base = filterStorefrontProducts(activeModeProducts, {
      cuisine: isShopsMode ? 'All' : selectedCuisine,
      query: searchQuery,
      onlyDiscount,
      deliveryFleet: deliveryFleetFilter,
    });
    if (isShopsMode && selectedCuisine !== 'All') {
      return base.filter((p) =>
        matchesShopCategoryFilter(selectedCuisine, p.restaurantCuisine, [p.category, p.name])
      );
    }
    return base;
  }, [activeModeProducts, isShopsMode, selectedCuisine, searchQuery, onlyDiscount, deliveryFleetFilter]);

  const matchingRestaurantIdsByDish = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return new Set<number>();
    return new Set(filteredProducts.map((p) => p.restaurantId));
  }, [filteredProducts, searchQuery]);

  const restaurantCuisinePills = useMemo(
    () =>
      isShopsMode ? [] : buildRestaurantCuisinePills(activeModeRestaurants, selectedCuisine),
    [isShopsMode, activeModeRestaurants, selectedCuisine]
  );

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim();
    const evals = customerLocationSummary.evaluationsById;
    const list = activeModeRestaurants.filter((r) => {
      if (selectedCuisine !== 'All') {
        if (isShopsMode) {
          const prodCats = Array.from(storeProductCategoriesById.get(r.id) || []);
          if (!matchesShopCategoryFilter(selectedCuisine, r.cuisine, prodCats)) {
            return false;
          }
        } else if (!r.cuisine.toLowerCase().includes(selectedCuisine.toLowerCase())) {
          return false;
        }
      }
      if (onlyDiscount && !doesRestaurantHaveActiveOffer(r, coupons)) return false;
      if (onlyFreeFirst && r.deliveryFee > 50) return false;
      if (onlyOpenNow && !computeRestaurantLiveStatus(r).isOpenNow) return false;
      if (onlyFastDelivery && r.deliveryTimeMin > 30) return false;
      if (minRatingFilter > 0 && (Number(r.rating) || 0) < minRatingFilter) return false;
      if (customerLocationActive && onlyAvailableHere && !evals[r.id]?.isAvailableAtLocation) {
        return false;
      }
      if (priceTierFilter && r.priceTier !== priceTierFilter) return false;
      if (deliveryFleetFilter !== 'all' && r.deliveryMode !== deliveryFleetFilter) return false;
      if (q) {
        return (
          matchesSearchTokens(q, [r.name, r.nameBn, r.cuisine, r.area, r.address]) ||
          matchingRestaurantIdsByDish.has(r.id)
        );
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'rating') {
      sorted.sort((a, b) => Number(b.rating) - Number(a.rating));
    } else if (sortBy === 'fastest') {
      sorted.sort((a, b) => a.deliveryTimeMin - b.deliveryTimeMin);
    } else if (sortBy === 'lowFee') {
      sorted.sort((a, b) => a.deliveryFee - b.deliveryFee);
    } else {
      sorted.sort((a, b) => {
        if (customerLocationActive) {
          const availA = evals[a.id]?.isAvailableAtLocation ? 1 : 0;
          const availB = evals[b.id]?.isAvailableAtLocation ? 1 : 0;
          if (availA !== availB) return availB - availA;
          const distA = evals[a.id]?.distanceKm ?? 999;
          const distB = evals[b.id]?.distanceKm ?? 999;
          if (Math.abs(distA - distB) > 0.3) return distA - distB;
        }
        if (a.isSponsored !== b.isSponsored) return a.isSponsored ? -1 : 1;
        return Number(b.rating) - Number(a.rating);
      });
    }
    return sorted;
  }, [
    activeModeRestaurants,
    isShopsMode,
    storeProductCategoriesById,
    coupons,
    customerLocationSummary.evaluationsById,
    customerLocationActive,
    onlyAvailableHere,
    selectedCuisine,
    onlyDiscount,
    onlyFreeFirst,
    onlyOpenNow,
    onlyFastDelivery,
    minRatingFilter,
    priceTierFilter,
    deliveryFleetFilter,
    searchQuery,
    matchingRestaurantIdsByDish,
    sortBy,
  ]);

  const instantSearchResult = useMemo(
    () =>
      buildInstantSearchResults({
        query: searchQuery,
        filteredProducts,
        filteredRestaurants,
        allProducts: activeModeProducts,
        allRestaurants: activeModeRestaurants,
      }),
    [searchQuery, filteredProducts, filteredRestaurants, activeModeProducts, activeModeRestaurants]
  );

  const hasActiveSearchOcclusionFilters =
    selectedCuisine !== 'All' ||
    onlyDiscount ||
    onlyFreeFirst ||
    onlyOpenNow ||
    onlyFastDelivery ||
    minRatingFilter > 0 ||
    onlyAvailableHere ||
    Boolean(priceTierFilter) ||
    deliveryFleetFilter !== 'all';

  const activeFilterCountTotal =
    (onlyDiscount ? 1 : 0) +
    (onlyFreeFirst ? 1 : 0) +
    (onlyOpenNow ? 1 : 0) +
    (onlyFastDelivery ? 1 : 0) +
    (minRatingFilter > 0 ? 1 : 0) +
    (onlyAvailableHere ? 1 : 0) +
    (priceTierFilter ? 1 : 0) +
    (deliveryFleetFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'relevance' ? 1 : 0);

  const resetCatalogFiltersKeepingSearch = () => {
    setSelectedCuisine('All');
    setOnlyDiscount(false);
    setOnlyFreeFirst(false);
    setOnlyOpenNow(false);
    setOnlyFastDelivery(false);
    setMinRatingFilter(0);
    setOnlyAvailableHere(false);
    setPriceTierFilter('');
    setDeliveryFleetFilter('all');
  };

  const scrollToStorefrontSection = (elementId: string) => {
    const target = document.getElementById(elementId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const timeMarqueeItems = useMemo(
    () =>
      buildTimeMarqueeItems({
        lang,
        coupons,
        restaurants,
        notifications,
        activeOrders: [lastTrackedOrder, featuredActiveOrder],
        announcementEnabled: sc.announcementBarEnabled,
        announcementTextEn: sc.announcementTextEn,
        announcementTextBn: sc.announcementTextBn,
      }),
    [
      lang,
      coupons,
      restaurants,
      notifications,
      lastTrackedOrder,
      featuredActiveOrder,
      sc.announcementBarEnabled,
      sc.announcementTextEn,
      sc.announcementTextBn,
    ]
  );

  const marqueeDurationSec = Math.max(24, timeMarqueeItems.length * 6);

  const handleMarqueeItemClick = useCallback(
    (item: MarqueeTickerItem) => {
      if (item.orderId) {
        setView({
          type: 'tracking',
          orderId: item.orderId,
          token: item.trackingToken,
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (item.couponCode) {
        try {
          navigator.clipboard?.writeText(item.couponCode);
        } catch {
          // ignore clipboard restrictions
        }
        setCopiedCode(item.couponCode);
      }
      if (item.restaurantSlug) {
        if (item.couponCode) {
          showToast(
            lang === 'bn'
              ? `কুপন ${item.couponCode} কপি হয়েছে — স্টোর খোলা হচ্ছে`
              : `Coupon ${item.couponCode} copied — opening store`
          );
        }
        void openRestaurant(item.restaurantSlug);
        return;
      }
      if (item.couponCode) {
        showToast(
          lang === 'bn'
            ? `কুপন ${item.couponCode} কপি হয়েছে — অফার রেস্টুরেন্ট দেখুন`
            : `Coupon ${item.couponCode} copied — showing offer stores`
        );
      }
      setView({ type: 'home' });
      setOnlyDiscount(true);
      window.setTimeout(() => {
        const target =
          document.getElementById('storefront-daily-deals-section') ||
          document.getElementById('all-restaurants-heading');
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    },
    [lang, openRestaurant, showToast]
  );

  const renderMarqueeTrack = (scope: 'desktop' | 'mobile') => (
    <div
      className="foodron-marquee-viewport flex-1 min-w-0"
      role="region"
      aria-label={lang === 'bn' ? 'লাইভ অফার ও আপডেট নোটিশ' : 'Live offers and update notices'}
      style={{ '--foodron-marquee-duration': `${marqueeDurationSec}s` } as React.CSSProperties}
    >
      <div className="foodron-marquee-track">
        {[0, 1].map((dupIdx) => (
          <div
            key={`${scope}-track-${dupIdx}`}
            aria-hidden={dupIdx === 1 ? true : undefined}
            className="flex items-center gap-5 pr-5 shrink-0"
          >
            {timeMarqueeItems.map((item) => {
              const badgeClass =
                item.kind === 'order_update'
                  ? 'text-emerald-700 font-extrabold'
                  : item.kind === 'coupon'
                  ? 'text-[#E21B70] font-extrabold font-mono-nums'
                  : item.kind === 'discount'
                  ? 'text-[#C4135E] font-extrabold'
                  : 'text-amber-700 font-extrabold';
              return (
                <button
                  key={`${scope}-${dupIdx}-${item.id}`}
                  type="button"
                  tabIndex={dupIdx === 1 ? -1 : 0}
                  data-testid={dupIdx === 0 ? `marquee-item-${scope}-${item.id}` : undefined}
                  onClick={() => handleMarqueeItemClick(item)}
                  className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-[#2E3138] hover:text-[#E21B70] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E21B70] focus-visible:rounded"
                >
                  <span className={badgeClass}>{item.badge}</span>
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span className="font-medium">{item.text}</span>
                  {item.meta && (
                    <>
                      <span aria-hidden="true" className="text-neutral-300">
                        ·
                      </span>
                      <span className="text-[#E21B70] font-bold">{item.meta}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  const focusStorefrontSearchForRewrite = () => {
    if (typeof window === 'undefined') return;
    const isMobileViewport = window.innerWidth < 1024;
    const targetInput = document.getElementById(
      isMobileViewport ? 'mobile-search-input' : 'desktop-search-input'
    ) as HTMLInputElement | null;
    if (!targetInput) return;
    targetInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    targetInput.focus();
    try {
      targetInput.select();
    } catch {
      // Ignore selection restrictions on some mobile inputs
    }
    targetInput.click();
  };

  const megaMenuCuisines = useMemo(() => {
    if (!isShopsMode) {
      return computeCuisineMenuSummaries(
        CUISINE_CATEGORIES,
        activeModeRestaurants,
        activeModeProducts
      );
    }
    return SHOP_CATEGORIES.filter((c) => c.id !== 'All').map((c) => {
      const restaurantCount = activeModeRestaurants.filter((r) =>
        matchesShopCategoryFilter(
          c.id,
          r.cuisine,
          Array.from(storeProductCategoriesById.get(r.id) || [])
        )
      ).length;
      const productCount = activeModeProducts.filter((p) =>
        matchesShopCategoryFilter(c.id, p.restaurantCuisine, [p.category, p.name])
      ).length;
      return {
        id: c.id,
        labelEn: c.labelEn,
        labelBn: c.labelBn,
        img: c.img,
        restaurantCount,
        productCount,
      };
    });
  }, [isShopsMode, activeModeRestaurants, activeModeProducts, storeProductCategoriesById]);

  const megaMenuQuickPicks = useMemo(
    () => buildMegaMenuQuickPicks(activeModeRestaurants, coupons),
    [activeModeRestaurants, coupons]
  );
  const megaMenuAreas = useMemo(() => FOODRON_PUBLIC_AREA_PRESETS, []);

  const handleMegaMenuSelectCuisine = (cuisineId: string) => {
    setView({ type: 'home' });
    setSelectedCuisine(cuisineId);
    if (cuisineId === 'All') {
      setOnlyDiscount(false);
      setOnlyFreeFirst(false);
      setPriceTierFilter('');
      setSortBy('relevance');
    }
    requestAnimationFrame(() => {
      scrollToStorefrontSection(
        cuisineId === 'All' ? 'all-restaurants-heading' : 'homepage-products-heading'
      );
    });
  };

  const handleMegaMenuSelectQuickPick = (pickId: MegaMenuQuickPickId) => {
    const patch = resolveMegaMenuQuickFilter(pickId);
    setView({ type: 'home' });
    if (patch.selectedCuisine !== undefined) setSelectedCuisine(patch.selectedCuisine);
    if (patch.sortBy !== undefined) setSortBy(patch.sortBy);
    if (patch.onlyDiscount !== undefined) setOnlyDiscount(patch.onlyDiscount);
    if (patch.onlyFreeFirst !== undefined) setOnlyFreeFirst(patch.onlyFreeFirst);
    if (patch.priceTierFilter !== undefined) setPriceTierFilter(patch.priceTierFilter);
    if (patch.fulfillmentTab !== undefined) switchFulfillmentTab(patch.fulfillmentTab);
    requestAnimationFrame(() => {
      scrollToStorefrontSection(patch.scrollTargetId);
    });
  };

  const handleSearchDiscoveryTab = useCallback(
    (tab: SearchDiscoveryTab) => {
      if (tab === 'shops' || tab === 'delivery' || tab === 'pickup') {
        switchFulfillmentTab(tab);
      } else {
        setSelectedCuisine('All');
        setOnlyDiscount(false);
        setMinRatingFilter(0);
      }
    },
    [switchFulfillmentTab]
  );

  const handleSearchDiscoveryTile = useCallback(
    (tile: SearchDiscoveryTile, activeTab: SearchDiscoveryTab) => {
      setView({ type: 'home' });
      const resolvedTab = tile.targetTab ?? (activeTab === 'all' ? undefined : activeTab);
      if (resolvedTab === 'shops' || resolvedTab === 'delivery' || resolvedTab === 'pickup') {
        switchFulfillmentTab(resolvedTab);
      }

      if (tile.action === 'offers') {
        setOnlyDiscount(true);
        setMinRatingFilter(0);
        setSelectedCuisine('All');
        setSearchQuery('');
      } else if (tile.action === 'rating') {
        setMinRatingFilter(tile.minRating ?? 4.5);
        setOnlyDiscount(false);
        setSelectedCuisine('All');
        setSearchQuery('');
      } else if (tile.action === 'fast_delivery') {
        setSortBy('fastest');
        setOnlyDiscount(false);
        setMinRatingFilter(0);
        setSelectedCuisine('All');
        setSearchQuery('');
      } else if (tile.action === 'pickup_filter') {
        switchFulfillmentTab('pickup');
        setOnlyDiscount(false);
        setMinRatingFilter(0);
        setSelectedCuisine('All');
        setSearchQuery('');
      } else if (tile.action === 'shop_category') {
        switchFulfillmentTab('shops');
        setOnlyDiscount(false);
        setMinRatingFilter(0);
        setSearchQuery('');
        setSelectedCuisine(tile.categoryId || 'All');
      } else if (tile.action === 'cuisine') {
        setOnlyDiscount(false);
        setMinRatingFilter(0);
        setSearchQuery('');
        setSelectedCuisine(tile.categoryId || 'All');
      } else if (tile.action === 'search') {
        setOnlyDiscount(false);
        setMinRatingFilter(0);
        setSelectedCuisine('All');
        setSearchQuery(tile.query || '');
      }

      requestAnimationFrame(() => {
        scrollToStorefrontSection(
          tile.action === 'search' ? 'homepage-products-heading' : 'all-restaurants-heading'
        );
      });
    },
    [switchFulfillmentTab]
  );

  const handleSelectPopularSearchChip = useCallback(
    (term: string, activeTab: SearchDiscoveryTab) => {
      if (activeTab === 'shops' || activeTab === 'delivery' || activeTab === 'pickup') {
        switchFulfillmentTab(activeTab);
      }
      setSelectedCuisine('All');
      setOnlyDiscount(false);
      setMinRatingFilter(0);
      setSearchQuery(term);
    },
    [switchFulfillmentTab]
  );

  const handleMegaMenuSelectArea = (area: (typeof FOODRON_PUBLIC_AREA_PRESETS)[number]) => {
    setView({ type: 'home' });
    setSelectedArea({
      name: area.name,
      nameBn: area.nameBn,
      lat: area.lat,
      lng: area.lng,
    });
    setCustomerLocationActive(true);
    showToast(
      lang === 'bn'
        ? `ডেলিভারি এলাকা আপডেট: ${area.nameBn}`
        : `Delivery area updated: ${area.name}`
    );
  };

  const visibleHomepageProducts = useMemo(() => {
    const source = searchQuery.trim() ? instantSearchResult.matchedProducts : filteredProducts;
    return showAllProducts ? source : source.slice(0, 8);
  }, [searchQuery, instantSearchResult.matchedProducts, filteredProducts, showAllProducts]);

  const totalCartItems = cartItems.reduce((s, i) => s + i.quantity, 0);
  const totalCartSubtotal = useMemo(() => calculateCartSubtotal(cartItems), [cartItems]);
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;
  const readNotifsCount = notifications.length - unreadNotifs;
  const filteredNotifications = useMemo(
    () => filterNotificationsByTab(notifications, notifTab),
    [notifications, notifTab]
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#2E3138] overflow-x-clip">
      {/* GMP Quota Exceeded Banner (Case A) */}
      {gmpQuotaBanner && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-between gap-3"
        >
          <span className="flex-1">
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            type="button"
            onClick={() => setGmpQuotaBanner(false)}
            className="font-semibold underline shrink-0 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Announcement Ticker Controlled via Admin -> Frontend Control */}
      {sc.announcementBarEnabled && (
        <div
          data-testid="storefront-announcement-bar"
          style={{ backgroundColor: sc.accentColor }}
          className="text-white text-xs py-2 px-4 text-center font-semibold flex items-center justify-center gap-3"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'bn' ? sc.announcementTextBn : sc.announcementTextEn}</span>
          <button
            type="button"
            onClick={() => {
              setView({ type: 'home' });
              setOnlyDiscount(true);
            }}
            className="underline font-extrabold whitespace-nowrap shrink-0 hover:opacity-90"
          >
            {lang === 'bn' ? 'অফার দেখুন →' : 'View Deals →'}
          </button>
        </div>
      )}

      {/* Maintenance Notice Controlled via Admin -> Frontend Control */}
      {sc.maintenanceMode && (
        <div
          role="status"
          data-testid="storefront-maintenance-banner"
          className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 font-semibold flex items-center justify-center gap-2 text-center"
        >
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{sc.maintenanceMessage}</span>
        </div>
      )}

      {/* Top Accent Partner Bar (Controlled via Admin -> Frontend Control) */}
      {sc.showTopPartnerBar && (
        <div style={{ backgroundColor: sc.accentColor }} className="text-white text-xs border-b border-black/5">
          <div className="max-w-[1400px] mx-auto px-2 sm:px-5 lg:px-6 h-10 flex items-center justify-between sm:justify-center lg:justify-between gap-1 sm:gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] font-medium text-white/90 whitespace-nowrap shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-white/85 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'ফুডরনের সাথে ব্যবসা ও ম্যানেজমেন্ট:'
                  : 'Grow or manage with Foodron:'}
              </span>
            </span>

            <div className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => openPartnerPortal(false)}
                className="px-2 min-[380px]:px-2.5 sm:px-3 py-1 rounded-lg hover:bg-white/15 font-semibold text-[10.5px] min-[380px]:text-[11px] sm:text-xs inline-flex items-center gap-1 min-[380px]:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t(lang, 'partnerCta')}</span>
                <span className="sm:hidden">{lang === 'bn' ? 'পার্টনার' : 'Partner'}</span>
              </button>

              <button
                type="button"
                data-testid="topbar-open-shop-btn"
                onClick={() =>
                  openPartnerPortal(user?.role !== 'restaurant_owner', 'shop')
                }
                className="px-2 min-[380px]:px-2.5 sm:px-3 py-1 rounded-lg bg-white/18 hover:bg-white/25 border border-white/30 font-semibold text-[10.5px] min-[380px]:text-[11px] sm:text-xs inline-flex items-center gap-1 min-[380px]:gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.06)] cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {user?.role === 'restaurant_owner'
                    ? lang === 'bn'
                      ? 'শপ ড্যাশবোর্ড'
                      : 'Shop Dashboard'
                    : lang === 'bn'
                    ? 'শপ / দোকান খুলুন'
                    : 'Open a Shop'}
                </span>
                <span className="sm:hidden">
                  {user?.role === 'restaurant_owner'
                    ? lang === 'bn'
                      ? 'শপ হাব'
                      : 'Shop Hub'
                    : lang === 'bn'
                    ? 'শপ খুলুন'
                    : 'Open Shop'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setView({ type: 'rider', onboarding: true });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-2 min-[380px]:px-2.5 sm:px-3 py-1 rounded-lg hover:bg-white/15 font-semibold text-[10.5px] min-[380px]:text-[11px] sm:text-xs inline-flex items-center gap-1 min-[380px]:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Bike className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t(lang, 'riderCta')}</span>
                <span className="sm:hidden">{lang === 'bn' ? 'রাইডার' : 'Rider'}</span>
              </button>

              <span aria-hidden="true" className="hidden sm:inline-block w-px h-3.5 bg-white/25 mx-0.5 shrink-0" />

              <button
                type="button"
                onClick={openAdminOrPromptSignIn}
                className="px-2 min-[380px]:px-2.5 sm:px-3 py-1 rounded-lg hover:bg-white/15 font-semibold text-[10.5px] min-[380px]:text-[11px] sm:text-xs text-white/95 inline-flex items-center gap-1 min-[380px]:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {isPrivilegedAdmin
                    ? t(lang, 'adminCta')
                    : lang === 'bn'
                    ? 'অ্যাডমিন প্যানেল'
                    : 'Admin Panel'}
                </span>
                <span className="sm:hidden">{lang === 'bn' ? 'অ্যাডমিন' : 'Admin'}</span>
              </button>

              <PWAInstallButton lang={lang} variant="topbar" />
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Tier Clean White Header (sticky on storefront views; static in workspace dashboards so scrolled cards are never clipped) */}
      <header
        ref={megaMenuContainerRef}
        className={`${
          view.type === 'vendor' || view.type === 'admin' || view.type === 'rider'
            ? 'relative'
            : 'sticky top-0'
        } z-40 bg-white border-b border-neutral-200 shadow-[0_2px_8px_rgba(0,0,0,0.04)]`}
      >
        {/* Top Row: Responsive Brand Logo, Unified Location Group, Auth, Track, Orders, Lang, Notifications, Cart */}
        <div className="max-w-[1400px] mx-auto px-2 sm:px-5 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-1 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-3 xl:gap-4 shrink-0 lg:flex-1 lg:min-w-0">
            <button
              type="button"
              data-testid="mobile-mega-menu-trigger"
              aria-label={lang === 'bn' ? 'এক্সপ্লোর মেনু খুলুন' : 'Open Browse Menu'}
              aria-expanded={mobileMegaMenuOpen}
              onClick={() => setMobileMegaMenuOpen(true)}
              className="lg:hidden w-7 h-7 min-[420px]:w-8 min-[420px]:h-8 sm:w-9 sm:h-9 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70]/50 hover:bg-[#FFF5F9] flex items-center justify-center text-[#2E3138] shrink-0 transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setView({ type: 'home' })}
              aria-label={`${sc.brandPrefix}${sc.brandSuffix} Home`}
              className="flex items-center shrink-0 group whitespace-nowrap cursor-pointer"
            >
              <BrandLogo
                brandPrefix={sc.brandPrefix}
                brandSuffix={sc.brandSuffix}
                accentColor={sc.accentColor}
                logoUrl={sc.brandLogoUrl}
                variant="header"
              />
            </button>

            {/* Unified Location Selector + Area Toggle + GPS Control (lg+) */}
            <div className="hidden lg:inline-flex items-center rounded-xl bg-[#F7F7F8] border border-neutral-200/90 p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] min-w-0 max-w-[440px] xl:max-w-[520px]">
              <button
                type="button"
                data-testid="header-deliver-to-btn"
                onClick={() => {
                  setLocationRouteOrigin({
                    name: selectedArea.name,
                    nameBn: selectedArea.nameBn,
                    lat: selectedArea.lat,
                    lng: selectedArea.lng,
                  });
                  setLocationModalTab('map');
                  setLocationModalOpen(true);
                }}
                aria-label={lang === 'bn' ? 'ডেলিভারি লোকেশন পরিবর্তন করুন' : 'Change delivery location'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] hover:bg-white text-xs text-[#2E3138] min-w-0 transition-colors cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                <span className="flex items-center gap-1 min-w-0">
                  <span className="hidden xl:inline text-[11px] font-medium text-neutral-500 shrink-0 whitespace-nowrap">
                    {lang === 'bn' ? 'লোকেশন:' : 'Deliver to:'}
                  </span>
                  <span className="font-semibold truncate max-w-[140px] xl:max-w-[190px]">
                    {lang === 'bn' ? selectedArea.nameBn : selectedArea.name}, BD
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </button>

              <span aria-hidden="true" className="w-px h-4 bg-neutral-200/90 shrink-0" />

              <button
                type="button"
                data-testid="customer-location-toggle-btn"
                onClick={() => setCustomerLocationActive((v) => !v)}
                aria-pressed={customerLocationActive}
                title={
                  lang === 'bn'
                    ? 'লোকেশন অন/অফ করে আপনার এলাকার অফার ও চালু রেস্টুরেন্ট দেখুন'
                    : 'Toggle customer location to filter available restaurants & local offers'
                }
                className={`inline-flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  customerLocationActive
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80'
                    : 'text-neutral-500 hover:bg-white hover:text-[#2E3138]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    customerLocationActive ? 'bg-emerald-500' : 'bg-neutral-400'
                  }`}
                />
                <span className="hidden xl:inline">
                  {customerLocationActive
                    ? lang === 'bn'
                      ? 'লোকেশন চালু'
                      : 'Location On'
                    : lang === 'bn'
                    ? 'লোকেশন বন্ধ'
                    : 'Location Off'}
                </span>
                <span className="xl:hidden">
                  {customerLocationActive
                    ? lang === 'bn'
                      ? 'চালু'
                      : 'Area On'
                    : lang === 'bn'
                    ? 'বন্ধ'
                    : 'Area Off'}
                </span>
              </button>

              <span aria-hidden="true" className="w-px h-4 bg-neutral-200/90 shrink-0" />

              <button
                type="button"
                data-testid="header-locate-me-btn"
                disabled={locatingGps}
                onClick={() => handleUseCurrentGps(true)}
                className="inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold text-[#E21B70] hover:bg-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
                title={lang === 'bn' ? 'আমার বর্তমান অবস্থান ম্যাপে দেখুন' : 'Use GPS to detect my current location'}
              >
                {locatingGps ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="hidden xl:inline">
                  {locatingGps
                    ? lang === 'bn'
                      ? 'খুঁজছে...'
                      : 'Locating...'
                    : lang === 'bn'
                    ? 'জিপিএস'
                    : 'Use GPS'}
                </span>
                <span className="xl:hidden">{locatingGps ? '...' : 'GPS'}</span>
              </button>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {authLoading ? (
              <div className="w-8 sm:w-20 h-8 sm:h-9 rounded-xl bg-neutral-100" />
            ) : user ? (
              <>
                {user.role === 'restaurant_owner' && (
                  <button
                    type="button"
                    data-testid="header-partner-dashboard-btn"
                    onClick={() => {
                      setView({
                        type: 'vendor',
                        onboarding: false,
                        initialStoreType: isShopsMode ? 'shop' : 'restaurant',
                      });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="h-8 sm:h-9 inline-flex items-center gap-1.5 px-2 sm:px-3 rounded-xl bg-[#FFF0F6] hover:bg-[#FFE4EF] text-[#E21B70] border border-[#E21B70]/30 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">
                      {isShopsMode
                        ? lang === 'bn'
                          ? 'শপ ড্যাশবোর্ড'
                          : 'Shop Dashboard'
                        : lang === 'bn'
                        ? 'পার্টনার ড্যাশবোর্ড'
                        : 'Partner Hub'}
                    </span>
                  </button>
                )}
                {isPrivilegedAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setView({ type: 'vendor' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hidden 2xl:inline-flex h-9 items-center gap-1.5 px-2.5 rounded-xl bg-[#FFF0F6] hover:bg-[#FFE4EF] text-[#E21B70] border border-[#E21B70]/30 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'bn' ? 'আমার স্টোর' : 'My Store'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setView({ type: 'admin' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      aria-label="Open Admin Dashboard"
                      className="hidden lg:inline-flex h-9 items-center gap-1.5 px-2.5 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                      <span className="hidden 2xl:inline">
                        {user.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                      </span>
                      <span className="2xl:hidden">Admin</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label="Account and Workspace"
                  onClick={() => {
                    clearError();
                    setAuthModalOpen(true);
                  }}
                  className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border border-neutral-200 bg-white hover:border-[#2E3138]/40 hover:bg-neutral-50 text-xs font-semibold text-[#2E3138] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#E21B70] shrink-0" />
                  <span className="hidden md:inline max-w-[78px] truncate">
                    {user.fullName.split(' ')[0]}
                  </span>
                  {!user.isSandbox && (
                    <span className="hidden 2xl:inline px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      {user.role === 'super_admin' ? 'ADMIN' : user.role.toUpperCase()}
                    </span>
                  )}
                </button>
                {user.isSandbox && (
                  <button
                    type="button"
                    onClick={() => {
                      clearError();
                      setShowAdminPinBox(false);
                      setPendingAdminRedirect(false);
                      setAuthMode('register');
                      setAuthModalOpen(true);
                    }}
                    className="hidden xl:inline-flex h-9 items-center gap-1.5 px-2.5 rounded-xl border border-[#E21B70]/35 bg-[#FFF5F9] hover:bg-[#FFE8F1] text-[#C4135E] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'bn' ? 'সাইন আপ' : 'Sign Up'}</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                aria-label={lang === 'bn' ? 'লগইন / অ্যাকাউন্ট তৈরি' : 'Login or Create Account'}
                onClick={() => {
                  clearError();
                  setAuthModalOpen(true);
                }}
                className="w-7 h-7 min-[420px]:w-8 min-[420px]:h-8 sm:w-auto sm:h-9 sm:px-3 xl:px-3.5 rounded-xl bg-[#2E3138] hover:bg-[#1E2025] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">
                  {lang === 'bn' ? 'লগইন / সাইন আপ' : 'Login / Sign Up'}
                </span>
                <span className="hidden sm:inline xl:hidden">
                  {lang === 'bn' ? 'লগইন' : 'Login'}
                </span>
              </button>
            )}

            <button
              type="button"
              aria-label={lang === 'bn' ? 'রাইডার ট্র্যাক' : 'Track Rider'}
              onClick={() => {
                if (lastTrackedOrder && view.type !== 'tracking') {
                  setView({
                    type: 'tracking',
                    orderId: lastTrackedOrder.orderId,
                    token: lastTrackedOrder.trackingToken,
                  });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return;
                }
                setTrackLookupError(null);
                if (!trackEmailInput && user && !user.isSandbox && user.email) {
                  setTrackEmailInput(user.email);
                }
                setEmailTrackModalOpen(true);
              }}
              className={`hidden sm:inline-flex h-9 items-center gap-1.5 px-2.5 xl:px-3 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                lastTrackedOrder
                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 hover:border-emerald-500'
                  : 'border-neutral-200 bg-white hover:border-[#E21B70]/50 hover:bg-[#FFF5F9] text-[#2E3138]'
              }`}
            >
              <Bike className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
              {lastTrackedOrder && (
                <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              )}
              <span className="hidden xl:inline">
                {lastTrackedOrder
                  ? lang === 'bn'
                    ? 'লাইভ রাইডার ট্র্যাক'
                    : 'Track Live'
                  : lang === 'bn'
                  ? 'অর্ডার ট্র্যাক'
                  : 'Track Order'}
              </span>
              <span className="hidden md:inline xl:hidden">
                {lang === 'bn' ? 'ট্র্যাক' : 'Track'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setView({ type: 'customer' })}
              className="hidden md:inline-flex h-9 items-center gap-1.5 px-2.5 xl:px-3 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70]/50 hover:bg-[#FFF5F9] text-[#2E3138] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
              <span>{t(lang, 'myOrders')}</span>
            </button>

            {/* Segmented EN | বাংলা Toggle */}
            <div
              role="group"
              aria-label="Language switcher"
              className="h-7 min-[420px]:h-8 sm:h-9 inline-flex items-center rounded-xl border border-neutral-200 bg-[#F7F7F8] p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`h-full px-1.5 sm:px-2 rounded-[9px] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-white text-[#2E3138] shadow-xs font-bold'
                    : 'text-neutral-500 hover:text-[#2E3138]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`h-full px-1.5 sm:px-2 rounded-[9px] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-white text-[#2E3138] shadow-xs font-bold'
                    : 'text-neutral-500 hover:text-[#2E3138]'
                }`}
              >
                <span className="min-[440px]:hidden">বাং</span>
                <span className="hidden min-[440px]:inline">বাংলা</span>
              </button>
            </div>

            {/* Night / Light Mode Toggle */}
            <button
              type="button"
              data-testid="night-mode-toggle"
              aria-label={
                nightMode
                  ? lang === 'bn'
                    ? 'লাইট মোড চালু করুন'
                    : 'Switch to light mode'
                  : lang === 'bn'
                  ? 'নাইট মোড চালু করুন'
                  : 'Switch to night mode'
              }
              aria-pressed={nightMode}
              title={
                nightMode
                  ? lang === 'bn'
                    ? 'লাইট মোড'
                    : 'Light Mode'
                  : lang === 'bn'
                  ? 'নাইট মোড'
                  : 'Night Mode'
              }
              onClick={() => setNightMode((prev) => !prev)}
              className={`w-7 h-7 min-[420px]:w-8 min-[420px]:h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer shrink-0 ${
                nightMode
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : 'border-neutral-200 bg-white text-[#2E3138] hover:border-[#E21B70]/50 hover:bg-[#FFF5F9] hover:text-[#E21B70]'
              }`}
            >
              {nightMode ? (
                <Sun className="w-4 h-4 shrink-0" />
              ) : (
                <Moon className="w-4 h-4 shrink-0" />
              )}
            </button>

            {/* Notifications (Click-outside closes + Clickable navigation links) */}
            <div ref={notifContainerRef} className="sm:relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((v) => !v)}
                className={`relative w-7 h-7 min-[420px]:w-8 min-[420px]:h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  notifOpen
                    ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                    : 'border-neutral-200 bg-white hover:border-[#E21B70]/50 hover:bg-[#FFF5F9] text-neutral-700'
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs > 0 && (
                  <span
                    style={{ backgroundColor: sc.accentColor }}
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                  >
                    {unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Notifications menu"
                  data-testid="notifications-popover"
                  className="absolute inset-x-3 top-full mt-2 sm:inset-x-auto sm:right-0 sm:w-[400px] bg-white rounded-2xl border border-neutral-200 shadow-2xl p-3 z-50 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100">
                    <span className="text-xs font-bold text-[#2E3138] flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-[#E21B70]" />
                      <span>{lang === 'bn' ? 'বিজ্ঞপ্তি ও আপডেট' : 'Notifications & Updates'}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid="notif-sound-toggle"
                        onClick={() => setOrderSoundEnabled(!orderSoundEnabled)}
                        aria-label={orderSoundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
                        title={
                          orderSoundEnabled
                            ? lang === 'bn'
                              ? 'অ্যালার্ট সাউন্ড চালু'
                              : 'Alert sound on'
                            : lang === 'bn'
                            ? 'অ্যালার্ট সাউন্ড বন্ধ'
                            : 'Alert sound muted'
                        }
                        className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                          orderSoundEnabled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-500'
                        }`}
                      >
                        {orderSoundEnabled ? (
                          <Volume2 className="w-3 h-3" />
                        ) : (
                          <VolumeX className="w-3 h-3" />
                        )}
                        <span>{lang === 'bn' ? 'সাউন্ড' : 'Sound'}</span>
                      </button>

                      {pushSupported && (
                        <button
                          type="button"
                          data-testid="notif-push-toggle"
                          onClick={async () => {
                            const ok = await togglePush();
                            if (!ok && window.Notification?.permission === 'denied') {
                              showToast(
                                lang === 'bn'
                                  ? 'ব্রাউজার সেটিংস থেকে Notification পারমিশন Allow করুন'
                                  : 'Please allow browser notifications in site settings'
                              );
                            } else if (ok) {
                              showToast(
                                lang === 'bn'
                                  ? 'ডেস্কটপ পুশ নোটিফিকেশন চালু হয়েছে'
                                  : 'Desktop push alerts enabled'
                              );
                            }
                          }}
                          aria-pressed={pushEnabled}
                          title={
                            pushPermission === 'denied'
                              ? 'Blocked in browser settings'
                              : pushEnabled
                              ? 'Desktop push enabled'
                              : 'Enable desktop push notifications'
                          }
                          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                            pushEnabled
                              ? 'border-[#E21B70]/40 bg-[#FFF0F6] text-[#E21B70]'
                              : 'border-neutral-200 bg-white text-neutral-600 hover:border-[#E21B70]'
                          }`}
                        >
                          <BellRing className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'পুশ' : 'Push'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Segmented Filter Tabs + Bulk Actions */}
                  {user && notifications.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl border border-neutral-200/70">
                        {(
                          [
                            { id: 'all' as const, en: `All (${notifications.length})`, bn: `সব (${notifications.length})` },
                            { id: 'unread' as const, en: `Unread (${unreadNotifs})`, bn: `অপঠিত (${unreadNotifs})` },
                            { id: 'order' as const, en: 'Orders', bn: 'অর্ডার' },
                            { id: 'system' as const, en: 'Alerts', bn: 'সিস্টেম' },
                          ] as const
                        ).map((tabItem) => (
                          <button
                            key={tabItem.id}
                            type="button"
                            data-testid={`notif-filter-${tabItem.id}`}
                            onClick={() => setNotifTab(tabItem.id)}
                            className={`flex-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
                              notifTab === tabItem.id
                                ? 'bg-white text-[#2E3138] shadow-xs'
                                : 'text-neutral-600 hover:text-[#2E3138]'
                            }`}
                          >
                            {lang === 'bn' ? tabItem.bn : tabItem.en}
                          </button>
                        ))}
                      </div>

                      {(unreadNotifs > 0 || readNotifsCount > 0) && (
                        <div className="flex items-center justify-between px-0.5 text-[11px]">
                          {unreadNotifs > 0 ? (
                            <button
                              type="button"
                              data-testid="notif-mark-all-read"
                              onClick={async () => {
                                setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                                await apiFetch('/api/notifications/read-all', { method: 'POST' }).catch(
                                  () => {}
                                );
                              }}
                              className="font-semibold text-[#E21B70] hover:underline"
                            >
                              {lang === 'bn' ? 'সব পড়া হয়েছে' : 'Mark all read'}
                            </button>
                          ) : (
                            <span className="text-neutral-400">
                              {lang === 'bn' ? 'সব বিজ্ঞপ্তি পড়া হয়েছে' : 'All caught up'}
                            </span>
                          )}

                          {readNotifsCount > 0 && (
                            <button
                              type="button"
                              data-testid="notif-clear-read"
                              onClick={async () => {
                                setNotifications((prev) => prev.filter((n) => !n.isRead));
                                await apiFetch('/api/notifications/clear-read', {
                                  method: 'DELETE',
                                }).catch(() => {});
                              }}
                              className="font-semibold text-neutral-500 hover:text-red-600 transition-colors"
                            >
                              {lang === 'bn' ? 'পড়া মুছুন' : 'Clear read'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100">
                    {!user ? (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          clearError();
                          setAuthModalOpen(true);
                        }}
                        className="w-full text-left p-3 rounded-xl hover:bg-[#FFF0F6] transition-colors space-y-1"
                      >
                        <p className="text-xs font-bold text-[#2E3138]">
                          {lang === 'bn' ? 'অর্ডার আপডেট দেখতে সাইন ইন করুন' : 'Sign in for live order updates'}
                        </p>
                        <p className="text-[11px] text-[#E21B70] font-semibold inline-flex items-center gap-1">
                          <span>{lang === 'bn' ? 'লগইন / Google সাইন ইন খুলুন' : 'Open Sign In / Google Login'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </p>
                      </button>
                    ) : filteredNotifications.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (notifications.length > 0 && notifTab !== 'all') {
                            setNotifTab('all');
                            return;
                          }
                          setNotifOpen(false);
                          setView({ type: 'customer' });
                        }}
                        className="w-full text-center py-6 px-3 rounded-xl hover:bg-[#FFF0F6]/60 transition-colors space-y-1.5"
                      >
                        <p className="text-xs text-neutral-500">
                          {notifications.length > 0 && notifTab !== 'all'
                            ? lang === 'bn'
                              ? 'এই ক্যাটাগরিতে কোনো বিজ্ঞপ্তি নেই'
                              : 'No notifications in this filter'
                            : lang === 'bn'
                            ? 'কোনো নতুন বিজ্ঞপ্তি নেই'
                            : 'No new notifications right now'}
                        </p>
                        <p className="text-[11px] font-semibold text-[#E21B70] inline-flex items-center gap-1">
                          <span>
                            {notifications.length > 0 && notifTab !== 'all'
                              ? lang === 'bn'
                                ? 'সব বিজ্ঞপ্তি দেখুন →'
                                : 'Show All Notifications →'
                              : lang === 'bn'
                              ? 'আমার অর্ডার দেখুন →'
                              : 'View My Orders & Activity →'}
                          </span>
                        </p>
                      </button>
                    ) : (
                      filteredNotifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-2 py-2 rounded-xl hover:bg-[#FFF0F6]/70 transition-colors flex items-start gap-2 group ${
                            n.isRead ? 'opacity-80' : 'bg-[#FFF9FB]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleNotificationClick(n)}
                            className="flex-1 min-w-0 text-left flex items-start gap-2.5"
                          >
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                n.isRead ? 'bg-neutral-300' : 'bg-[#E21B70]'
                              }`}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-xs font-bold text-[#2E3138] group-hover:text-[#E21B70] transition-colors">
                                {n.title}
                              </p>
                              <p className="text-[11px] text-neutral-600 leading-relaxed">
                                {n.message}
                              </p>
                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <span className="text-[10px] text-neutral-400 tabular-nums">
                                  {getNotificationTypeLabel(n.type, lang)} ·{' '}
                                  {new Date(n.createdAt).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                                <span className="text-[11px] font-bold text-[#E21B70] inline-flex items-center gap-1 group-hover:underline">
                                  <span>
                                    {n.relatedOrderId
                                      ? lang === 'bn'
                                        ? 'অর্ডার ট্র্যাক'
                                        : 'Track Order'
                                      : lang === 'bn'
                                      ? 'পোর্টাল খুলুন'
                                      : 'Open Details'}
                                  </span>
                                  <ExternalLink className="w-3 h-3" />
                                </span>
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            data-testid={`notif-delete-${n.id}`}
                            aria-label={`Delete notification: ${n.title}`}
                            onClick={async () => {
                              setNotifications((prev) => prev.filter((item) => item.id !== n.id));
                              await apiFetch(`/api/notifications/${n.id}`, {
                                method: 'DELETE',
                              }).catch(() => {});
                            }}
                            className="p-1 rounded-lg text-neutral-300 hover:text-red-600 hover:bg-white transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {user && (
                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          setView({
                            type:
                              user.role === 'restaurant_owner'
                                ? 'vendor'
                                : user.role === 'rider'
                                ? 'rider'
                                : user.role === 'super_admin' || user.role === 'admin'
                                ? 'admin'
                                : 'customer',
                          });
                        }}
                        className="text-[11px] font-bold text-[#E21B70] hover:underline inline-flex items-center gap-1"
                      >
                        <span>{lang === 'bn' ? 'সব অর্ডার ও কার্যক্রম দেখুন →' : 'View All Orders & Activity →'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-semibold text-neutral-400 hover:text-neutral-600"
                      >
                        {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Cart Button */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open Cart"
              style={{ backgroundColor: sc.accentColor }}
              className="h-7 min-[420px]:h-8 sm:h-9 px-1.5 min-[420px]:px-2 sm:px-3.5 rounded-xl hover:opacity-95 text-white text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 tabular-nums whitespace-nowrap shrink-0 shadow-xs transition-opacity cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t(lang, 'cart')}</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[11px] font-bold leading-none">
                {totalCartItems}
              </span>
            </button>
          </div>
        </div>

        {/* Responsive Mobile & Tablet "Deliver to:" Row inside Header (< lg) */}
        <div className="lg:hidden border-t border-neutral-100 bg-[#FAFAFB] px-2.5 sm:px-5 py-1.5">
          <div className="max-w-[1400px] mx-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              data-testid="mobile-header-deliver-to-btn"
              onClick={() => {
                setLocationRouteOrigin({
                  name: selectedArea.name,
                  nameBn: selectedArea.nameBn,
                  lat: selectedArea.lat,
                  lng: selectedArea.lng,
                });
                setLocationModalTab('map');
                setLocationModalOpen(true);
              }}
              aria-label={lang === 'bn' ? 'ডেলিভারি লোকেশন পরিবর্তন করুন' : 'Change delivery location'}
              className="flex-1 min-w-0 flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#FFF0F6] border border-neutral-200/90 hover:border-[#E21B70]/40 text-xs text-[#2E3138] transition-colors"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                <span className="text-[11px] font-medium text-neutral-500 shrink-0 whitespace-nowrap">
                  {lang === 'bn' ? 'লোকেশন:' : 'Deliver to:'}
                </span>
                <span className="font-bold truncate">
                  {lang === 'bn' ? selectedArea.nameBn : selectedArea.name}, BD
                </span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            </button>

            <button
              type="button"
              data-testid="mobile-customer-location-toggle-btn"
              onClick={() => setCustomerLocationActive((v) => !v)}
              aria-pressed={customerLocationActive}
              aria-label={
                customerLocationActive
                  ? lang === 'bn'
                    ? 'লোকেশন চালু আছে'
                    : 'Location ON'
                  : lang === 'bn'
                  ? 'লোকেশন বন্ধ আছে'
                  : 'Location OFF'
              }
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                customerLocationActive
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-neutral-100 border-neutral-200 text-neutral-600'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  customerLocationActive ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-400'
                }`}
              />
              <span className="sm:hidden">{customerLocationActive ? 'ON' : 'OFF'}</span>
              <span className="hidden sm:inline">
                {customerLocationActive
                  ? lang === 'bn'
                    ? 'লোকেশন ON'
                    : 'Location ON'
                  : lang === 'bn'
                  ? 'লোকেশন OFF'
                  : 'Location OFF'}
              </span>
            </button>

            <button
              type="button"
              data-testid="mobile-locate-me-btn"
              disabled={locatingGps}
              onClick={() => handleUseCurrentGps(true)}
              aria-label={lang === 'bn' ? 'আমার অবস্থান খুঁজুন' : 'Locate Me'}
              className="px-2.5 py-1.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 shadow-xs disabled:opacity-60 transition-colors"
            >
              {locatingGps ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="sm:hidden">{locatingGps ? '...' : 'GPS'}</span>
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
          </div>
        </div>

        {/* Sub-Navigation Row on Storefront Home (Mega Menu Trigger + Delivery / Pickup Tabs + Pill Search) */}
        {view.type === 'home' && (
          <div className="hidden lg:block border-t border-neutral-100 bg-white">
            <div className="max-w-[1400px] mx-auto px-4 xl:px-6 h-12 flex items-center justify-between gap-3 xl:gap-6">
              <div className="flex items-center gap-3.5 xl:gap-6 h-full">
                <button
                  type="button"
                  data-testid="desktop-mega-menu-trigger"
                  aria-expanded={megaMenuOpen}
                  aria-controls="foodron-desktop-mega-menu"
                  onClick={() => setMegaMenuOpen((prev) => !prev)}
                  className={`h-8 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    megaMenuOpen
                      ? 'bg-[#FFF0F6] border-[#E21B70]/45 text-[#E21B70]'
                      : 'bg-neutral-50 border-neutral-200 hover:border-[#E21B70]/50 text-[#2E3138]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                  <span>{lang === 'bn' ? 'মেনু ও ক্যাটাগরি' : 'Explore Menu'}</span>
                  {selectedCuisine !== 'All' && (
                    <span className="text-[11px] font-semibold text-[#E21B70] truncate max-w-[90px]">
                      · {selectedCuisine}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-neutral-500 transition-transform duration-150 ${
                      megaMenuOpen ? 'rotate-180 text-[#E21B70]' : ''
                    }`}
                  />
                </button>

                <span className="h-5 w-px bg-neutral-200 shrink-0" aria-hidden="true" />

                <button
                  type="button"
                  data-testid="tab-delivery"
                  onClick={() => switchFulfillmentTab('delivery')}
                  style={
                    fulfillmentTab === 'delivery'
                      ? { borderColor: sc.accentColor, color: sc.accentColor }
                      : undefined
                  }
                  className={`h-full inline-flex items-center gap-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    fulfillmentTab === 'delivery'
                      ? 'border-[#E21B70] text-[#E21B70]'
                      : 'border-transparent text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  <Bike className="w-4 h-4" />
                  <span>{t(lang, 'delivery')}</span>
                </button>
                {sc.showPickupTab && (
                  <button
                    type="button"
                    data-testid="tab-pickup"
                    onClick={() => switchFulfillmentTab('pickup')}
                    style={
                      fulfillmentTab === 'pickup'
                        ? { borderColor: sc.accentColor, color: sc.accentColor }
                        : undefined
                    }
                    className={`h-full inline-flex items-center gap-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      fulfillmentTab === 'pickup'
                        ? 'border-[#E21B70] text-[#E21B70]'
                        : 'border-transparent text-neutral-600 hover:text-[#2E3138]'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t(lang, 'pickup')}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="tab-shops"
                  onClick={() => switchFulfillmentTab('shops')}
                  className={`h-full inline-flex items-center gap-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    fulfillmentTab === 'shops'
                      ? 'border-[#843189] text-[#843189]'
                      : 'border-transparent text-neutral-600 hover:text-[#843189]'
                  }`}
                >
                  <Store className="w-4 h-4" />
                  <span>{t(lang, 'shops')}</span>
                </button>

                {weather && (
                  <span
                    data-testid="dhaka-weather-status"
                    className="hidden xl:inline-flex items-center gap-1.5 text-xs text-neutral-600 tabular-nums whitespace-nowrap shrink-0"
                  >
                    {weather.isRaining ? (
                      <CloudRain className="w-3.5 h-3.5 text-[#E21B70]" />
                    ) : (
                      <CloudSun className="w-3.5 h-3.5 text-[#E21B70]" />
                    )}
                    <span>
                      {weather.tempC}°C · {lang === 'bn' ? weather.labelBn : weather.labelEn}
                      {weather.rainBufferMin > 0
                        ? lang === 'bn'
                          ? ` (+${weather.rainBufferMin} মি. রাইডার সময়)`
                          : ` (+${weather.rainBufferMin}m rider buffer)`
                        : ''}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 xl:gap-4">
                <div className="w-56 xl:w-96">
                  <SearchBarWithDropdown
                    value={searchQuery}
                    onChange={setSearchQuery}
                    lang={lang}
                    placeholder={
                      isShopsMode ? t(lang, 'searchShopsPlaceholder') : t(lang, 'searchPlaceholder')
                    }
                    searchResult={instantSearchResult}
                    hasActiveFilters={hasActiveSearchOcclusionFilters}
                    onClearFilters={resetCatalogFiltersKeepingSearch}
                    onAddProduct={handleQuickAddProduct}
                    onOpenRestaurant={openRestaurant}
                    onViewAllResults={() => {
                      const targetId =
                        filteredProducts.length > 0
                          ? 'homepage-products-heading'
                          : 'all-restaurants-heading';
                      scrollToStorefrontSection(targetId);
                    }}
                    variant="desktop"
                    testIdPrefix="desktop-search"
                    inputId="desktop-search-input"
                    activeFulfillmentTab={isShopsMode ? 'shops' : fulfillmentTab}
                    onSelectDiscoveryTab={handleSearchDiscoveryTab}
                    onSelectDiscoveryTile={handleSearchDiscoveryTile}
                    onSelectPopularChip={handleSelectPopularSearchChip}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => openPartnerPortal(true, isShopsMode ? 'shop' : 'restaurant')}
                  className="text-xs font-bold text-[#E21B70] hover:underline whitespace-nowrap shrink-0"
                >
                  <span className="hidden xl:inline">
                    {isShopsMode
                      ? lang === 'bn'
                        ? '+ আপনার শপ / দোকান যুক্ত করুন'
                        : '+ List Your Shop'
                      : lang === 'bn'
                      ? '+ আপনার রেস্টুরেন্ট যুক্ত করুন'
                      : '+ List Your Restaurant'}
                  </span>
                  <span className="xl:hidden">
                    {isShopsMode
                      ? lang === 'bn'
                        ? '+ শপ যোগ'
                        : '+ Add Shop'
                      : lang === 'bn'
                      ? '+ পার্টনার'
                      : '+ Partner'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        <DesktopMegaMenuPanel
          open={megaMenuOpen && view.type === 'home'}
          lang={lang}
          accentColor={sc.accentColor}
          cuisines={megaMenuCuisines}
          quickPicks={megaMenuQuickPicks}
          featuredAreas={megaMenuAreas}
          selectedCuisine={selectedCuisine}
          selectedAreaName={selectedArea.name}
          fulfillmentTab={fulfillmentTab}
          onlyDiscount={onlyDiscount}
          onlyFreeFirst={onlyFreeFirst}
          sortBy={sortBy}
          priceTierFilter={priceTierFilter}
          totalRestaurantsCount={activeModeRestaurants.length}
          promoCode={sc.showPromoTicket ? sc.promoCode : undefined}
          copiedPromo={copiedCode === sc.promoCode}
          onCopyPromo={() => {
            navigator.clipboard?.writeText(sc.promoCode);
            setCopiedCode(sc.promoCode);
            showToast(lang === 'bn' ? `${sc.promoCode} কপি হয়েছে` : `Copied ${sc.promoCode}`);
          }}
          onSelectCuisine={handleMegaMenuSelectCuisine}
          onSelectQuickPick={handleMegaMenuSelectQuickPick}
          onSelectArea={handleMegaMenuSelectArea}
          onOpenAllAreasModal={() => {
            setLocationRouteOrigin({
              name: selectedArea.name,
              nameBn: selectedArea.nameBn,
              lat: selectedArea.lat,
              lng: selectedArea.lng,
            });
            setLocationModalTab('zones');
            setLocationModalOpen(true);
          }}
          onOpenPartnerPortal={() => openPartnerPortal(true, isShopsMode ? 'shop' : 'restaurant')}
          onOpenRiderPortal={() => {
            setView({ type: 'rider', onboarding: true });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenTrackOrder={() => {
            if (lastTrackedOrder) {
              setView({
                type: 'tracking',
                orderId: lastTrackedOrder.orderId,
                token: lastTrackedOrder.trackingToken,
              });
              window.scrollTo({ top: 0, behavior: 'smooth' });
              return;
            }
            setTrackLookupError(null);
            if (!trackEmailInput && user && !user.isSandbox && user.email) {
              setTrackEmailInput(user.email);
            }
            setEmailTrackModalOpen(true);
          }}
          onOpenCustomerOrders={() => setView({ type: 'customer' })}
          onOpenLiveSupport={() => window.dispatchEvent(new CustomEvent('foodora:open-live-chat'))}
          onOpenVideoGuide={() => {
            setVideoGuideInitialTab('site');
            setVideoGuideModalOpen(true);
          }}
          onClose={() => setMegaMenuOpen(false)}
        />
      </header>

      <PWAInstallButton lang={lang} variant="mobileBanner" />

      {/* Mobile & Tablet Search Bar right under Sticky Header (keeps sticky header compact <= 15% cap) */}
      {view.type === 'home' && (
        <div className="lg:hidden border-b border-neutral-100 bg-white px-2.5 sm:px-5 py-2">
          <SearchBarWithDropdown
            value={searchQuery}
            onChange={setSearchQuery}
            lang={lang}
            placeholder={
              isShopsMode ? t(lang, 'searchShopsPlaceholder') : t(lang, 'searchPlaceholder')
            }
            searchResult={instantSearchResult}
            hasActiveFilters={hasActiveSearchOcclusionFilters}
            onClearFilters={resetCatalogFiltersKeepingSearch}
            onAddProduct={handleQuickAddProduct}
            onOpenRestaurant={openRestaurant}
            onViewAllResults={() => {
              const targetId =
                filteredProducts.length > 0
                  ? 'homepage-products-heading'
                  : 'all-restaurants-heading';
              scrollToStorefrontSection(targetId);
            }}
            variant="mobile"
            testIdPrefix="mobile-search"
            inputId="mobile-search-input"
            activeFulfillmentTab={isShopsMode ? 'shops' : fulfillmentTab}
            onSelectDiscoveryTab={handleSearchDiscoveryTab}
            onSelectDiscoveryTile={handleSearchDiscoveryTile}
            onSelectPopularChip={handleSelectPopularSearchChip}
          />
        </div>
      )}

      {/* Non-sticky Desktop Live Time & Marquee Offers / Update Notices Strip */}
      {view.type === 'home' && (
        <div className="hidden lg:block bg-white border-b border-neutral-100">
          <div className="max-w-[1400px] mx-auto px-4 xl:px-6 py-2">
            <div
              data-testid="desktop-live-datetime"
              className="flex items-center gap-3 rounded-xl px-3.5 py-1.5 samsung-edge-glitter-border text-xs text-[#2E3138] min-w-0"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums whitespace-nowrap shrink-0">
                <Calendar className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                <span>{dhakaDateTime.fullLabel}</span>
              </span>
              <span className="h-4 w-px bg-neutral-200 shrink-0" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#E21B70] whitespace-nowrap shrink-0">
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'অফার ও নোটিশ' : 'Offers & Updates'}</span>
              </span>
              {renderMarqueeTrack('desktop')}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Router */}
      <main className="flex-1">
        {view.type === 'restaurant' ? (
          loadingDetail || !detailData ? (
            <div className="max-w-6xl mx-auto px-4 py-10">
              <div className="h-56 rounded-2xl bg-white border border-neutral-200 flex items-center justify-center text-sm text-neutral-500">
                {lang === 'bn' ? 'মেনু লোড হচ্ছে...' : 'Loading restaurant menu...'}
              </div>
            </div>
          ) : (
            <RestaurantDetailView
              restaurant={detailData.restaurant}
              items={detailData.items}
              reviews={detailData.reviews}
              lang={lang}
              mapsApiKey={mapsApiKey}
              selectedArea={selectedArea}
              isFavorited={favoriteIds.includes(detailData.restaurant.id)}
              onToggleFavorite={handleToggleFavorite}
              onAddToCart={(item) => handleAddToCart(detailData.restaurant, item)}
              cartItems={cartItems}
              cartRestaurant={cartRestaurant}
              serviceFee={publicSettings?.serviceFee ?? 10}
              coupons={coupons}
              onCopyCoupon={(code) => {
                setCopiedCode(code);
                showToast(lang === 'bn' ? `কুপন ${code} কপি হয়েছে` : `Coupon ${code} copied`);
              }}
              onUpdateCartQty={handleUpdateQty}
              onRemoveCartItem={handleRemoveCartItem}
              onOpenCheckout={() => setCartOpen(true)}
              onBack={() => setView({ type: 'home' })}
            />
          )
        ) : view.type === 'tracking' ? (
          <OrderTrackingView
            orderId={view.orderId}
            initialToken={view.token}
            lang={lang}
            mapsApiKey={mapsApiKey}
            paymentGateways={publicGateways}
            onBack={() => setView({ type: 'home' })}
          />
        ) : view.type === 'customer' ? (
          user ? (
            <CustomerDashboard
              user={user}
              lang={lang}
              mapsApiKey={mapsApiKey}
              restaurants={restaurants}
              favoriteIds={favoriteIds}
              onToggleFavorite={handleToggleFavorite}
              onSelectRestaurant={openRestaurant}
              onTrackOrder={(orderId) => setView({ type: 'tracking', orderId })}
              onReorderOrder={handleReorderOrder}
              onSelectDefaultAddress={(areaName, lat, lng) => {
                const canonical = normalizeFoodronServiceArea(areaName);
                const found = canonical
                  ? FOODRON_PUBLIC_AREA_PRESETS.find(
                      (a) => a.name.toLowerCase() === canonical.name.toLowerCase()
                    )
                  : undefined;
                setSelectedArea({
                  name: found?.name || areaName,
                  nameBn: found?.nameBn || areaName,
                  lat,
                  lng,
                });
                showToast(lang === 'bn' ? 'ডেলিভারি ঠিকানা আপডেট হয়েছে' : 'Delivery location updated');
              }}
              onBack={() => setView({ type: 'home' })}
            />
          ) : (
            <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-[#2E3138]">
                {lang === 'bn' ? 'আপনার অর্ডার ও প্রোফাইল দেখুন' : 'View Your Orders & Saved Addresses'}
              </h1>
              <p className="text-sm text-neutral-600">
                {lang === 'bn'
                  ? 'আপনার পূর্বের সব অর্ডার দেখতে সাইন ইন করুন, অথবা গেস্ট হিসেবে অর্ডার করলে ইমেইল দিয়ে লাইভ রাইডার ট্র্যাক করুন।'
                  : 'Sign in to view your full order history, or look up any guest order live using your checkout email.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setAuthMode('login');
                    setAuthModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold"
                >
                  {lang === 'bn' ? 'সাইন ইন / নতুন অ্যাকাউন্ট' : 'Sign In / Create Account'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrackLookupError(null);
                    setEmailTrackModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-xs font-bold text-[#2E3138]"
                >
                  {lang === 'bn' ? 'ইমেইলে অর্ডার ট্র্যাক করুন' : 'Track Order by Email'}
                </button>
              </div>
            </div>
          )
        ) : view.type === 'vendor' && user ? (
          <VendorDashboard
            user={user}
            lang={lang}
            mapsApiKey={mapsApiKey}
            initialOnboarding={view.onboarding}
            initialStoreType={view.initialStoreType ?? (isShopsMode ? 'shop' : 'restaurant')}
            initialRestaurantId={view.restaurantId ?? null}
            onRefreshUser={refreshUser}
            onMenuMutated={loadStorefront}
            onTrackOrder={(orderId) => setView({ type: 'tracking', orderId })}
            onBack={() => setView({ type: 'home' })}
          />
        ) : view.type === 'rider' ? (
          <RiderDashboard
            user={user}
            lang={lang}
            mapsApiKey={mapsApiKey}
            initialOnboarding={view.onboarding}
            onRefreshUser={refreshUser}
            onTrackOrder={(orderId) => setView({ type: 'tracking', orderId })}
            onBack={() => setView({ type: 'home' })}
          />
        ) : view.type === 'admin' ? (
          isPrivilegedAdmin && user ? (
            <AdminDashboard
              lang={lang}
              mapsApiKey={mapsApiKey}
              currentUser={user}
              onRestaurantsMutated={loadStorefront}
              onTrackOrder={(orderId) => {
                setView({ type: 'tracking', orderId });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenVendorStore={(restaurantId) => {
                setView({ type: 'vendor', restaurantId });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBack={() => {
                void loadStorefront();
                setView({ type: 'home' });
              }}
            />
          ) : (
            <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center mx-auto">
                <Shield className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-[#2E3138]">
                {lang === 'bn' ? 'অ্যাডমিন / সুপার অ্যাডমিন অ্যাক্সেস সংরক্ষিত' : 'Admin & Super Admin Access Restricted'}
              </h1>
              <p className="text-sm text-neutral-600">
                {lang === 'bn'
                  ? 'শুধুমাত্র অনুমোদিত অ্যাডমিন বা সুপার অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন করে এই কন্ট্রোল প্যানেল ব্যবহার করা যাবে।'
                  : 'Only verified Admin or Super Admin accounts can access the platform control panel.'}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setAuthModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold"
                >
                  {lang === 'bn' ? 'অ্যাডমিন সাইন ইন' : 'Sign In as Admin'}
                </button>
                <button
                  type="button"
                  onClick={() => setView({ type: 'home' })}
                  className="px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700"
                >
                  {lang === 'bn' ? 'হোমে ফিরুন' : 'Back to Storefront'}
                </button>
              </div>
            </div>
          )
        ) : (
          /* Storefront Homepage (Foodpanda BD Visual Architecture) */
          <div className="max-w-[1400px] mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-5 flex flex-col lg:flex-row gap-5 lg:gap-6 xl:gap-7">
            {/* Left Sidebar (Dark Promo Card + Clean Filter Panel — hidden in full-width Image-2 Shops view) */}
            {!isShopsMode && (
              <aside
                data-testid="storefront-sticky-sidebar"
                className="hidden lg:block lg:w-[224px] xl:w-[248px] 2xl:w-[264px] shrink-0 lg:space-y-4 xl:space-y-5"
              >
              {/* Live Available Offers Slider — Top of Left Sidebar with Dual-Glow Left Border */}
              <SidebarOfferSlider
                offers={sidebarOffers}
                lang={lang}
                accentColor={sc.accentColor}
                copiedCode={copiedCode}
                onCopyCode={(code) => {
                  navigator.clipboard?.writeText(code)?.catch(() => {});
                  setCopiedCode(code);
                  showToast(lang === 'bn' ? `কুপন ${code} কপি হয়েছে` : `Coupon ${code} copied`);
                }}
                onOpenRestaurant={(slug) => void openRestaurant(slug)}
                onQuickAddProduct={handleQuickAddProduct}
                onFilterDeals={() => setOnlyDiscount(true)}
              />

              {/* Brand-Matched Rose-Blush Promo Ticket Card (Controlled via Admin -> Frontend Control) */}
              {sc.showPromoTicket && (
                <div
                  data-quad-stagger="1"
                  className="rounded-2xl live-offer-dual-glow quad-glow-color-cycle card-hover-effect"
                >
                  <div className="relative z-[1] rounded-[15px] bg-gradient-to-br from-[#FFF5F9] via-white to-[#FFEAF2] text-[#2E3138] p-3.5 xl:p-4 space-y-2.5 xl:space-y-3">
                    <div className="bg-white/95 text-[#2E3138] rounded-xl p-3 border border-[#FBCFE8] hover:border-[#E21B70]/45 flex items-center justify-between gap-2 shadow-2xs transition-colors">
                      <div>
                        <p
                          style={{ color: sc.accentColor }}
                          className="text-[10px] font-bold uppercase tracking-wider"
                        >
                          {lang === 'bn' ? 'প্রথম অর্ডার কোড' : 'First Order Code'}
                        </p>
                        <p className="text-sm font-extrabold font-mono-nums tracking-wide">{sc.promoCode}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Copy ${sc.promoCode} promo code`}
                        onClick={() => {
                          navigator.clipboard?.writeText(sc.promoCode)?.catch(() => {});
                          setCopiedCode(sc.promoCode);
                          showToast(
                            lang === 'bn' ? `${sc.promoCode} কপি হয়েছে` : `Copied ${sc.promoCode}`
                          );
                        }}
                        className={`p-2 rounded-lg transition-all cursor-pointer active:scale-95 ${
                          copiedCode === sc.promoCode
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-[#FFF0F6] text-[#E21B70] hover:bg-[#E21B70] hover:text-white'
                        }`}
                      >
                        {copiedCode === sc.promoCode ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[#4A2535] font-medium">
                      {lang === 'bn' ? sc.promoDescBn : sc.promoDescEn}
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeModeRestaurants[0]) openRestaurant(activeModeRestaurants[0].slug);
                        }}
                        style={{ backgroundColor: sc.accentColor }}
                        className="py-1.5 rounded-lg text-white hover:opacity-95 text-[11px] font-bold transition-all shadow-[0_6px_14px_-4px_rgba(226,27,112,0.45)] hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                      >
                        {lang === 'bn' ? sc.heroBtnBn : sc.heroBtnEn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOnlyDiscount((v) => !v)}
                        className={`py-1.5 rounded-lg border text-[11px] font-bold transition-all hover:-translate-y-0.5 active:translate-y-0 cursor-pointer ${
                          onlyDiscount
                            ? 'bg-[#E21B70] border-[#E21B70] text-white'
                            : 'bg-white border-[#E21B70]/30 hover:border-[#E21B70] hover:bg-[#FFF0F6]/70 text-[#E21B70]'
                        }`}
                      >
                        {lang === 'bn' ? 'অফার দেখুন' : 'View Deals'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Clean Filters Card */}
              <div
                data-quad-stagger="2"
                data-testid="sidebar-sticky-filters-card"
                className="rounded-2xl live-offer-dual-glow quad-glow-color-cycle lg:sticky lg:top-[126px]"
              >
                <div className="relative z-[1] rounded-[15px] bg-white p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold text-[13px] text-[#2E3138] flex items-center gap-1.5 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-[#FFF0F6] text-[#E21B70] inline-flex items-center justify-center shrink-0">
                        <Filter className="w-3 h-3" />
                      </span>
                      <span>{t(lang, 'filters')}</span>
                      {activeFilterCountTotal > 0 && (
                        <span
                          data-testid="sidebar-active-filter-badge"
                          className="px-1.5 py-0.5 rounded-full bg-[#E21B70] text-white text-[9.5px] font-extrabold leading-none tabular-nums"
                        >
                          {activeFilterCountTotal}
                        </span>
                      )}
                    </h2>
                    <button
                      type="button"
                      data-testid="sidebar-clear-filters-btn"
                      onClick={() => {
                        setSelectedCuisine('All');
                        setSortBy('relevance');
                        setOnlyDiscount(false);
                        setOnlyFreeFirst(false);
                        setOnlyOpenNow(false);
                        setOnlyFastDelivery(false);
                        setMinRatingFilter(0);
                        setOnlyAvailableHere(false);
                        setPriceTierFilter('');
                        setDeliveryFleetFilter('all');
                        setSearchQuery('');
                      }}
                      className="text-[10.5px] font-semibold text-[#E21B70] hover:bg-[#FFF0F6] px-1.5 py-0.5 rounded-md transition-colors cursor-pointer shrink-0"
                    >
                      {t(lang, 'clearFilters')}
                    </button>
                  </div>

                  {/* Live Match Count */}
                  <p
                    data-testid="sidebar-filter-result-count"
                    className="text-[10.5px] font-semibold text-neutral-500 -mt-1.5 tabular-nums"
                  >
                    {lang === 'bn'
                      ? `${filteredRestaurants.length}টি স্টোর পাওয়া গেছে`
                      : `${filteredRestaurants.length} ${filteredRestaurants.length === 1 ? 'store' : 'stores'} found`}
                  </p>

                  {/* Quick Toggles (Open Now & Fast Delivery) */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="filter-open-now-btn"
                      onClick={() => setOnlyOpenNow((v) => !v)}
                      className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer truncate ${
                        onlyOpenNow
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-neutral-200 text-neutral-700 hover:border-emerald-400'
                      }`}
                    >
                      {lang === 'bn' ? 'এখন খোলা' : 'Open Now'}
                    </button>
                    <button
                      type="button"
                      data-testid="filter-fast-delivery-btn"
                      onClick={() => setOnlyFastDelivery((v) => !v)}
                      className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer truncate ${
                        onlyFastDelivery
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                          : 'border-neutral-200 text-neutral-700 hover:border-[#E21B70]/45'
                      }`}
                    >
                      {lang === 'bn' ? '≤ ৩০ মিনিট' : '≤ 30 min'}
                    </button>
                  </div>

                  {/* Sort By (Compact 2-Col Chips) */}
                  <div className="space-y-1 pt-2 border-t border-neutral-100">
                    <p className="text-[10.5px] font-bold text-neutral-700">{t(lang, 'sortBy')}</p>
                    <div className="grid grid-cols-2 gap-1">
                      {[
                        { id: 'relevance' as const, label: t(lang, 'relevance') },
                        { id: 'rating' as const, label: t(lang, 'rating') },
                        { id: 'fastest' as const, label: t(lang, 'fastest') },
                        { id: 'lowFee' as const, label: t(lang, 'lowFee') },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`filter-sort-${opt.id}`}
                          onClick={() => setSortBy(opt.id)}
                          className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-semibold transition-colors cursor-pointer truncate ${
                            sortBy === opt.id
                              ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70] font-bold'
                              : 'border-neutral-200 text-neutral-700 hover:border-[#E21B70]/40'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Rating Filter */}
                  <div className="space-y-1 pt-2 border-t border-neutral-100">
                    <p className="text-[10.5px] font-bold text-neutral-700">
                      {lang === 'bn' ? 'রেটিং' : 'Min Rating'}
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {([
                        { val: 0 as const, label: lang === 'bn' ? 'সব' : 'All' },
                        { val: 4 as const, label: '4.0+ ★' },
                        { val: 4.5 as const, label: '4.5+ ★' },
                      ]).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          data-testid={`filter-rating-${opt.val}`}
                          onClick={() => setMinRatingFilter(opt.val)}
                          className={`py-1 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer ${
                            minRatingFilter === opt.val
                              ? 'border-amber-500 bg-amber-50 text-amber-800'
                              : 'border-neutral-200 text-neutral-600 hover:border-amber-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Offers */}
                  <div className="space-y-0.5 pt-2 border-t border-neutral-100">
                    <p className="text-[10.5px] font-bold text-neutral-700 mb-0.5">{t(lang, 'offers')}</p>
                    <label
                      className={`flex items-center gap-1.5 text-[11px] leading-tight cursor-pointer rounded-md px-1.5 py-[3px] -mx-1.5 transition-colors ${
                        onlyDiscount
                          ? 'bg-[#FFF0F6]/75 text-[#2E3138] font-semibold'
                          : 'text-neutral-700 hover:bg-neutral-50 hover:text-[#2E3138]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={onlyDiscount}
                        onChange={(e) => setOnlyDiscount(e.target.checked)}
                        className="accent-[#E21B70] w-3 h-3 shrink-0"
                      />
                      <span>{t(lang, 'hasDiscount')}</span>
                    </label>
                    <label
                      className={`flex items-center gap-1.5 text-[11px] leading-tight cursor-pointer rounded-md px-1.5 py-[3px] -mx-1.5 transition-colors ${
                        onlyFreeFirst
                          ? 'bg-[#FFF0F6]/75 text-[#2E3138] font-semibold'
                          : 'text-neutral-700 hover:bg-neutral-50 hover:text-[#2E3138]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={onlyFreeFirst}
                        onChange={(e) => setOnlyFreeFirst(e.target.checked)}
                        className="accent-[#E21B70] w-3 h-3 shrink-0"
                      />
                      <span>{t(lang, 'freeFirstOrder')}</span>
                    </label>
                    {customerLocationActive && (
                      <label
                        className={`flex items-center gap-1.5 text-[11px] leading-tight font-semibold cursor-pointer rounded-md px-1.5 py-[3px] -mx-1.5 transition-colors ${
                          onlyAvailableHere
                            ? 'bg-emerald-50 text-emerald-900'
                            : 'text-emerald-800 hover:bg-emerald-50/60 hover:text-emerald-950'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={onlyAvailableHere}
                          onChange={(e) => setOnlyAvailableHere(e.target.checked)}
                          className="accent-emerald-600 w-3 h-3 shrink-0"
                        />
                        <span className="truncate">
                          {lang === 'bn'
                            ? `আমার লোকেশনে চালু (${customerLocationSummary.availableCount})`
                            : `Available Here (${customerLocationSummary.availableCount})`}
                        </span>
                      </label>
                    )}
                  </div>

                  {/* Delivery Fleet (Compact 3-Col Chips) */}
                  <div className="space-y-1 pt-2 border-t border-neutral-100">
                    <p className="text-[10.5px] font-bold text-neutral-700">{t(lang, 'deliveryFilter')}</p>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: 'all' as const, label: lang === 'bn' ? 'সব' : 'All' },
                        { id: 'platform' as const, label: 'Foodron' },
                        { id: 'third_party' as const, label: 'Pathao' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`filter-fleet-${opt.id}`}
                          onClick={() => setDeliveryFleetFilter(opt.id)}
                          className={`py-1 px-1 rounded-lg border text-[10.5px] font-semibold transition-colors cursor-pointer truncate ${
                            deliveryFleetFilter === opt.id
                              ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70] font-bold'
                              : 'border-neutral-200 text-neutral-600 hover:border-[#E21B70]/40'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Price Tier */}
                  <div className="space-y-1 pt-2 border-t border-neutral-100">
                    <p className="text-[10.5px] font-bold text-neutral-700">{t(lang, 'priceRange')}</p>
                    <div className="grid grid-cols-3 gap-1">
                      {['৳', '৳৳', '৳৳৳'].map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setPriceTierFilter((p) => (p === tier ? '' : tier))}
                          className={`py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                            priceTierFilter === tier
                              ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70] shadow-2xs'
                              : 'border-neutral-200 text-neutral-600 hover:border-[#E21B70]/40 hover:text-[#2E3138]'
                          }`}
                        >
                          {tier}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              </aside>
            )}

            {/* Main Storefront Column */}
            <div className="flex-1 min-w-0 space-y-6">
              {/* Compact Offers & Promotional Banner Slider beside Sidebar (All Live Offers + Time Left + Add to Cart + Admin Edit/Delete) */}
              <CustomPromoBannerSection
                banners={sc.customBanners}
                offers={allBannerOffers}
                lang={lang}
                isAdmin={Boolean(isPrivilegedAdmin && user)}
                copiedCode={copiedCode}
                onCopyCode={(code) => {
                  navigator.clipboard?.writeText(code)?.catch(() => {});
                  setCopiedCode(code);
                  showToast(lang === 'bn' ? `কুপন ${code} কপি হয়েছে` : `Coupon ${code} copied`);
                }}
                onQuickAddProduct={handleQuickAddProduct}
                onOpenRestaurant={(slug) => void openRestaurant(slug)}
                onFilterDeals={() => setOnlyDiscount(true)}
                onPersistBanners={handlePersistCustomBanners}
              />

              {/* Active Order Live Rider Tracking Shortcut Banner */}
              {sc.showActiveDeliveryBar !== false && (lastTrackedOrder || featuredActiveOrder) && (() => {
                const bannerOrder = (lastTrackedOrder || featuredActiveOrder)!;
                const matchedBannerRest = bannerOrder.restaurantName
                  ? restaurants.find(
                      (r) =>
                        r.name.toLowerCase() === bannerOrder.restaurantName!.toLowerCase() ||
                        r.nameBn === bannerOrder.restaurantName
                    )
                  : undefined;
                const bannerState = getActiveOrderBannerState({
                  status: bannerOrder.status,
                  estimatedMinutes: bannerOrder.estimatedMinutes,
                  lang,
                });
                const etaMinutes = bannerState.etaMinutes;
                const progressWidthClass =
                  bannerState.progressPercent >= 100
                    ? 'w-full'
                    : bannerState.progressPercent >= 78
                    ? 'w-[78%]'
                    : bannerState.progressPercent >= 60
                    ? 'w-[60%]'
                    : bannerState.progressPercent >= 46
                    ? 'w-[46%]'
                    : bannerState.progressPercent >= 32
                    ? 'w-[32%]'
                    : 'w-[16%]';
                const dotLeftClass =
                  bannerState.progressPercent >= 100
                    ? 'left-[calc(100%-5px)]'
                    : bannerState.progressPercent >= 78
                    ? 'left-[78%]'
                    : bannerState.progressPercent >= 60
                    ? 'left-[60%]'
                    : bannerState.progressPercent >= 46
                    ? 'left-[46%]'
                    : bannerState.progressPercent >= 32
                    ? 'left-[32%]'
                    : 'left-[16%]';
                return (
                  <div
                    data-testid="active-rider-shortcut-bar"
                    className="rounded-2xl live-offer-dual-glow"
                  >
                    <div className="relative z-[1] rounded-[15px] bg-white px-3.5 py-3 sm:px-5 sm:py-3.5 flex flex-wrap md:flex-nowrap items-center justify-between gap-3.5">
                      {/* Left: Rider Icon + Order Headline & Restaurant */}
                      <div className="flex items-center gap-3 min-w-0 flex-1 md:flex-none md:max-w-[340px]">
                        <div className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-[#FFF0F6] to-[#ECFDF5] border border-emerald-200/80 flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(16,185,129,0.12)]">
                          <LottieIcon animationData={deliveryRiderAnimation} className="w-9 h-9" />
                          <span
                            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse"
                            aria-hidden="true"
                          />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#2E3138] leading-tight">
                            <span className="truncate">{bannerState.headline}</span>
                            {bannerOrder.orderNumber && (
                              <>
                                <span aria-hidden="true" className="text-neutral-300 font-normal">·</span>
                                <span className="font-mono-nums text-[11px] font-bold text-[#E21B70] shrink-0">
                                  {bannerOrder.orderNumber}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            {matchedBannerRest && (
                              <RestaurantLogoBadge
                                slug={matchedBannerRest.slug}
                                name={matchedBannerRest.name}
                                logoUrl={matchedBannerRest.logoUrl}
                                variant="inline"
                                sizeClassName="w-5 h-5"
                              />
                            )}
                            <p className="text-[11.5px] font-medium text-neutral-600 truncate">
                              {bannerOrder.restaurantName || (lang === 'bn' ? 'ফুডরন পার্টনার' : 'Foodron Partner')}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Center: Sleek Live Delivery Route Progress (Desktop) */}
                      <div
                        className="hidden md:flex flex-col justify-center gap-1.5 flex-1 max-w-[260px] lg:max-w-[300px] px-2"
                        aria-hidden="true"
                      >
                        <div className="relative h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                          <div className={`absolute inset-y-0 left-0 ${progressWidthClass} rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-[#E21B70] transition-all duration-300`} />
                          <span className={`absolute top-1/2 ${dotLeftClass} -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#E21B70] shadow-xs transition-all duration-300`} />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-semibold tracking-tight">
                          {bannerState.steps.map((step, stepIdx) => (
                            <span
                              key={stepIdx}
                              className={
                                step.state === 'done'
                                  ? 'text-emerald-700'
                                  : step.state === 'active'
                                  ? 'text-[#E21B70] font-bold'
                                  : 'text-neutral-400'
                              }
                            >
                              {step.label}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Right: ETA Summary + Primary Track Action */}
                      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-100">
                        {etaMinutes !== null && (
                          <div className="flex sm:flex-col items-baseline sm:items-end gap-1.5 sm:gap-0 leading-tight tabular-nums">
                            <span className="text-sm font-extrabold text-[#2E3138]">
                              {lang === 'bn'
                                ? `প্রায় ${formatDurationEstimate(etaMinutes, 'bn')}`
                                : `~${formatDurationEstimate(etaMinutes, 'en', 'compact')}`}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                              {bannerState.etaSubLabel}
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setView({
                              type: 'tracking',
                              orderId: bannerOrder.orderId,
                              token: bannerOrder.trackingToken,
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-[0_6px_16px_-4px_rgba(226,27,112,0.45)] hover:shadow-[0_8px_20px_-4px_rgba(226,27,112,0.55)] transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                        >
                          <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                          <span>{lang === 'bn' ? 'রাইডার অবস্থান দেখুন' : 'Track Rider & ETA'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Mobile Mode Switcher + Date/Time + Weather + Filters */}
              <div className="lg:hidden space-y-2.5">
                <div
                  data-testid="mobile-live-datetime"
                  className="rounded-xl px-3 py-2 samsung-edge-glitter-border text-[11px] text-[#2E3138] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold tabular-nums">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Calendar className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                      <span className="truncate">{dhakaDateTime.fullLabel}</span>
                    </span>
                    {weather && (
                      <span className="inline-flex items-center gap-1 text-neutral-600 shrink-0 whitespace-nowrap">
                        {weather.isRaining ? (
                          <CloudRain className="w-3.5 h-3.5 text-[#E21B70]" />
                        ) : (
                          <CloudSun className="w-3.5 h-3.5 text-[#E21B70]" />
                        )}
                        <span>{weather.tempC}°C</span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-1.5 border-t border-neutral-100 min-w-0">
                    <Megaphone className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                    {renderMarqueeTrack('mobile')}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 bg-[#F7F7F7]">
                    <button
                      type="button"
                      data-testid="mobile-tab-delivery"
                      onClick={() => switchFulfillmentTab('delivery')}
                      style={fulfillmentTab === 'delivery' ? { backgroundColor: sc.accentColor } : undefined}
                      className={`px-3 py-1 rounded-md font-bold ${
                        fulfillmentTab === 'delivery' ? 'text-white' : 'text-neutral-600'
                      }`}
                    >
                      {t(lang, 'delivery')}
                    </button>
                    {sc.showPickupTab && (
                      <button
                        type="button"
                        data-testid="mobile-tab-pickup"
                        onClick={() => switchFulfillmentTab('pickup')}
                        style={fulfillmentTab === 'pickup' ? { backgroundColor: sc.accentColor } : undefined}
                        className={`px-3 py-1 rounded-md font-bold ${
                          fulfillmentTab === 'pickup' ? 'text-white' : 'text-neutral-600'
                        }`}
                      >
                        {t(lang, 'pickup')}
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="mobile-tab-shops"
                      onClick={() => switchFulfillmentTab('shops')}
                      style={fulfillmentTab === 'shops' ? { backgroundColor: sc.accentColor } : undefined}
                      className={`px-3 py-1 rounded-md font-bold ${
                        fulfillmentTab === 'shops' ? 'text-white' : 'text-neutral-600'
                      }`}
                    >
                      {t(lang, 'shops')}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 ml-auto">
                    {weather && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-neutral-600 tabular-nums">
                        {weather.isRaining ? (
                          <CloudRain className="w-3.5 h-3.5 text-[#E21B70]" />
                        ) : (
                          <CloudSun className="w-3.5 h-3.5 text-[#E21B70]" />
                        )}
                        <span>{weather.tempC}°C · {lang === 'bn' ? weather.labelBn : weather.labelEn}</span>
                      </span>
                    )}
                    {(() => {
                      const activeFilterCount = activeFilterCountTotal;
                      return (
                        <button
                          type="button"
                          data-testid="mobile-filters-toggle-btn"
                          aria-expanded={mobileFiltersOpen}
                          onClick={() => setMobileFiltersOpen((v) => !v)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            mobileFiltersOpen || activeFilterCount > 0
                              ? 'bg-[#FFF0F6] border-[#E21B70]/50 text-[#E21B70]'
                              : 'bg-white border-neutral-200 text-[#2E3138] hover:border-[#E21B70]/40'
                          }`}
                        >
                          <Filter className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                          <span>{t(lang, 'filters')}</span>
                          {activeFilterCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#E21B70] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                              {activeFilterCount}
                            </span>
                          )}
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {/* Mobile & Tablet Quick Access to Live Offers + Promo Code Sidebar */}
                {!isShopsMode && (sidebarOffers.length > 0 || sc.showPromoTicket) && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      {sidebarOffers.length > 0 && (
                        <button
                          type="button"
                          data-testid="mobile-sidebar-offers-toggle"
                          aria-expanded={mobileSidebarOffersOpen}
                          onClick={() => setMobileSidebarOffersOpen((v) => !v)}
                          className={`flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            mobileSidebarOffersOpen
                              ? 'bg-[#FFF0F6] border-[#E21B70]/45 text-[#E21B70]'
                              : 'bg-white border-neutral-200 text-[#2E3138] hover:border-[#E21B70]/40'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                            <Sparkles className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
                            <span className="truncate">
                              {lang === 'bn'
                                ? `চলমান অফার (${sidebarOffers.length})`
                                : `Live Offers (${sidebarOffers.length})`}
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                              mobileSidebarOffersOpen ? 'rotate-180 text-[#E21B70]' : 'text-neutral-400'
                            }`}
                          />
                        </button>
                      )}
                      {sc.showPromoTicket && (
                        <button
                          type="button"
                          data-testid="mobile-sidebar-copy-promo"
                          onClick={() => {
                            navigator.clipboard?.writeText(sc.promoCode)?.catch(() => {});
                            setCopiedCode(sc.promoCode);
                            showToast(
                              lang === 'bn' ? `${sc.promoCode} কপি হয়েছে` : `Copied ${sc.promoCode}`
                            );
                          }}
                          className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            copiedCode === sc.promoCode
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                              : 'bg-[#FFF5F9] border-[#FBCFE8] text-[#E21B70] hover:bg-[#FFEAF2]'
                          }`}
                        >
                          {copiedCode === sc.promoCode ? (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="font-mono-nums">{sc.promoCode}</span>
                        </button>
                      )}
                    </div>

                    {mobileSidebarOffersOpen && (
                      <div
                        data-testid="mobile-sidebar-offers-panel"
                        className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start py-1.5 px-1.5 -mx-1.5"
                      >
                        <SidebarOfferSlider
                          offers={sidebarOffers}
                          lang={lang}
                          accentColor={sc.accentColor}
                          copiedCode={copiedCode}
                          onCopyCode={(code) => {
                            navigator.clipboard?.writeText(code)?.catch(() => {});
                            setCopiedCode(code);
                            showToast(
                              lang === 'bn' ? `কুপন ${code} কপি হয়েছে` : `Coupon ${code} copied`
                            );
                          }}
                          onOpenRestaurant={(slug) => void openRestaurant(slug)}
                          onQuickAddProduct={handleQuickAddProduct}
                          onFilterDeals={() => setOnlyDiscount(true)}
                        />
                        {sc.showPromoTicket && (
                          <div className="rounded-2xl live-offer-dual-glow quad-glow-color-cycle">
                            <div className="relative z-[1] rounded-[15px] bg-gradient-to-br from-[#FFF5F9] via-white to-[#FFEAF2] text-[#2E3138] p-3.5 space-y-2.5">
                              <div className="bg-white/95 text-[#2E3138] rounded-xl p-3 border border-[#FBCFE8] flex items-center justify-between gap-2">
                                <div>
                                  <p
                                    style={{ color: sc.accentColor }}
                                    className="text-[10px] font-bold uppercase tracking-wider"
                                  >
                                    {lang === 'bn' ? 'প্রথম অর্ডার কোড' : 'First Order Code'}
                                  </p>
                                  <p className="text-sm font-extrabold font-mono-nums tracking-wide">
                                    {sc.promoCode}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  aria-label={`Copy ${sc.promoCode} promo code`}
                                  onClick={() => {
                                    navigator.clipboard?.writeText(sc.promoCode)?.catch(() => {});
                                    setCopiedCode(sc.promoCode);
                                    showToast(
                                      lang === 'bn'
                                        ? `${sc.promoCode} কপি হয়েছে`
                                        : `Copied ${sc.promoCode}`
                                    );
                                  }}
                                  className={`p-2 rounded-lg transition-all cursor-pointer ${
                                    copiedCode === sc.promoCode
                                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                      : 'bg-[#FFF0F6] text-[#E21B70] hover:bg-[#E21B70] hover:text-white'
                                  }`}
                                >
                                  {copiedCode === sc.promoCode ? (
                                    <Check className="w-4 h-4" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                              <p className="text-xs leading-relaxed text-[#4A2535] font-medium">
                                {lang === 'bn' ? sc.promoDescBn : sc.promoDescEn}
                              </p>
                              <div className="grid grid-cols-2 gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (activeModeRestaurants[0]) {
                                      openRestaurant(activeModeRestaurants[0].slug);
                                    }
                                  }}
                                  style={{ backgroundColor: sc.accentColor }}
                                  className="py-1.5 rounded-lg text-white hover:opacity-95 text-[11px] font-bold cursor-pointer"
                                >
                                  {lang === 'bn' ? sc.heroBtnBn : sc.heroBtnEn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setOnlyDiscount((v) => !v)}
                                  className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                    onlyDiscount
                                      ? 'bg-[#E21B70] border-[#E21B70] text-white'
                                      : 'bg-white border-[#E21B70]/30 text-[#E21B70]'
                                  }`}
                                >
                                  {lang === 'bn' ? 'অফার দেখুন' : 'View Deals'}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {mobileFiltersOpen && (
                  <div
                    data-testid="mobile-filters-drawer"
                    className="bg-white rounded-2xl border border-neutral-200 p-3.5 sm:p-4 space-y-3.5 text-xs shadow-sm"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-neutral-700">{t(lang, 'sortBy')}</p>
                        <select
                          aria-label={t(lang, 'sortBy')}
                          value={sortBy}
                          onChange={(e) =>
                            setSortBy(e.target.value as 'relevance' | 'rating' | 'fastest' | 'lowFee')
                          }
                          className="w-full px-2.5 py-2 border border-neutral-200 rounded-xl bg-white font-semibold focus:outline-none focus:border-[#E21B70]"
                        >
                          <option value="relevance">{t(lang, 'relevance')}</option>
                          <option value="rating">{t(lang, 'rating')}</option>
                          <option value="fastest">{t(lang, 'fastest')}</option>
                          <option value="lowFee">{t(lang, 'lowFee')}</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-neutral-700">
                          {t(lang, 'deliveryFilter')}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { id: 'all' as const, label: lang === 'bn' ? 'সব রাইডার' : 'All Fleets' },
                            { id: 'platform' as const, label: 'Foodron Rider' },
                            { id: 'third_party' as const, label: 'Pathao Courier' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setDeliveryFleetFilter(opt.id)}
                              className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                                deliveryFleetFilter === opt.id
                                  ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                                  : 'border-neutral-200 text-neutral-700 hover:border-[#E21B70]/40'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 border-t border-neutral-100">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-neutral-700">{t(lang, 'offers')}</p>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setOnlyOpenNow((v) => !v)}
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                              onlyOpenNow
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                                : 'border-neutral-200 text-neutral-700'
                            }`}
                          >
                            {lang === 'bn' ? 'এখন খোলা' : 'Open Now'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setOnlyFastDelivery((v) => !v)}
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                              onlyFastDelivery
                                ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                                : 'border-neutral-200 text-neutral-700'
                            }`}
                          >
                            {lang === 'bn' ? '≤ ৩০ মিনিট' : '≤ 30 min'}
                          </button>
                          {([4, 4.5] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setMinRatingFilter((prev) => (prev === r ? 0 : r))}
                              className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                                minRatingFilter === r
                                  ? 'border-amber-500 bg-amber-50 text-amber-800'
                                  : 'border-neutral-200 text-neutral-700'
                              }`}
                            >
                              {r.toFixed(1)}+ ★
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setOnlyDiscount((v) => !v)}
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                              onlyDiscount
                                ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                                : 'border-neutral-200 text-neutral-700'
                            }`}
                          >
                            {t(lang, 'hasDiscount')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setOnlyFreeFirst((v) => !v)}
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                              onlyFreeFirst
                                ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                                : 'border-neutral-200 text-neutral-700'
                            }`}
                          >
                            {lang === 'bn' ? 'ফ্রি / কম ডেলিভারি' : 'Low / Free Delivery'}
                          </button>
                          {customerLocationActive && (
                            <button
                              type="button"
                              onClick={() => setOnlyAvailableHere((v) => !v)}
                              className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                                onlyAvailableHere
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                                  : 'border-neutral-200 text-neutral-700'
                              }`}
                            >
                              {lang === 'bn'
                                ? `নিকটস্থ চালু (${customerLocationSummary.availableCount})`
                                : `Available Here (${customerLocationSummary.availableCount})`}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-neutral-700">
                          {t(lang, 'priceRange')}
                        </p>
                        <div className="grid grid-cols-3 gap-1.5 max-w-[220px]">
                          {(['৳', '৳৳', '৳৳৳'] as const).map((tier) => (
                            <button
                              key={tier}
                              type="button"
                              onClick={() => setPriceTierFilter((prev) => (prev === tier ? '' : tier))}
                              className={`py-1.5 rounded-lg border font-bold transition-colors cursor-pointer ${
                                priceTierFilter === tier
                                  ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                                  : 'border-neutral-200 text-neutral-700'
                              }`}
                            >
                              {tier}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-neutral-100">
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy('relevance');
                          setOnlyDiscount(false);
                          setOnlyFreeFirst(false);
                          setOnlyAvailableHere(false);
                          setPriceTierFilter('');
                          setDeliveryFleetFilter('all');
                        }}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-[#E21B70] hover:bg-[#FFF0F6] cursor-pointer"
                      >
                        {t(lang, 'clearFilters')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobileFiltersOpen(false)}
                        style={{ backgroundColor: sc.accentColor }}
                        className="px-4 py-1.5 rounded-xl text-white text-xs font-bold hover:opacity-95 cursor-pointer"
                      >
                        {lang === 'bn'
                          ? `ফলাফল দেখুন (${filteredRestaurants.length})`
                          : `Show Results (${filteredRestaurants.length})`}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Active Search Summary Banner — Immediately Visible Feedback Above the Fold */}
              {searchQuery.trim().length > 0 && (
                <section
                  data-testid="active-search-summary-banner"
                  className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs ${
                    filteredProducts.length + filteredRestaurants.length > 0
                      ? 'bg-[#FFF7FA] border-[#E21B70]/30'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                          filteredProducts.length + filteredRestaurants.length > 0
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-600 text-white'
                        }`}
                      >
                        <Search className="w-3 h-3" />
                        <span>
                          {lang === 'bn' ? 'সার্চ ফলাফল' : 'Search Results'}
                        </span>
                      </span>
                      <p className="text-sm font-extrabold text-[#2E3138]">
                        {isShopsMode
                          ? lang === 'bn'
                            ? `“${searchQuery.trim()}” — ${filteredProducts.length}টি পণ্য · ${filteredRestaurants.length}টি শপ পাওয়া গেছে`
                            : `Found ${filteredProducts.length} ${
                                filteredProducts.length === 1 ? 'product' : 'products'
                              } & ${filteredRestaurants.length} ${
                                filteredRestaurants.length === 1 ? 'shop' : 'shops'
                              } for “${searchQuery.trim()}”`
                          : lang === 'bn'
                          ? `“${searchQuery.trim()}” — ${filteredProducts.length}টি খাবার · ${filteredRestaurants.length}টি রেস্টুরেন্ট পাওয়া গেছে`
                          : `Found ${filteredProducts.length} ${
                              filteredProducts.length === 1 ? 'dish' : 'dishes'
                            } & ${filteredRestaurants.length} ${
                              filteredRestaurants.length === 1 ? 'restaurant' : 'restaurants'
                            } for “${searchQuery.trim()}”`}
                      </p>
                    </div>
                    {instantSearchResult.hiddenByFiltersCount > 0 &&
                      hasActiveSearchOcclusionFilters && (
                        <p className="text-xs text-amber-800 font-medium">
                          {lang === 'bn'
                            ? `টিপস: সক্রিয় লোকেশন/কুইজিন ফিল্টারের কারণে আরও ${instantSearchResult.hiddenByFiltersCount}টি ফলাফল লুকানো আছে।`
                            : `Tip: ${instantSearchResult.hiddenByFiltersCount} more matching items are outside your active location or category filters.`}
                        </p>
                      )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                    {filteredProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => scrollToStorefrontSection('homepage-products-heading')}
                        className="px-3 py-1.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold transition-colors"
                      >
                        {isShopsMode
                          ? lang === 'bn'
                            ? `পণ্য দেখুন (${filteredProducts.length})`
                            : `Products (${filteredProducts.length})`
                          : lang === 'bn'
                          ? `খাবার দেখুন (${filteredProducts.length})`
                          : `Dishes (${filteredProducts.length})`}
                      </button>
                    )}
                    {filteredRestaurants.length > 0 && (
                      <button
                        type="button"
                        onClick={() => scrollToStorefrontSection('all-restaurants-heading')}
                        className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 hover:border-[#E21B70] text-xs font-bold text-[#2E3138] transition-colors"
                      >
                        {isShopsMode
                          ? lang === 'bn'
                            ? `শপ (${filteredRestaurants.length})`
                            : `Shops (${filteredRestaurants.length})`
                          : lang === 'bn'
                          ? `রেস্টুরেন্ট (${filteredRestaurants.length})`
                          : `Restaurants (${filteredRestaurants.length})`}
                      </button>
                    )}
                    {instantSearchResult.hiddenByFiltersCount > 0 &&
                      hasActiveSearchOcclusionFilters && (
                        <button
                          type="button"
                          onClick={resetCatalogFiltersKeepingSearch}
                          className="px-3 py-1.5 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-xs font-bold transition-colors"
                        >
                          {lang === 'bn' ? 'ফিল্টার সরিয়ে সব দেখান' : 'Show All Matches'}
                        </button>
                      )}
                    <button
                      type="button"
                      data-testid="banner-edit-search-btn"
                      onClick={focusStorefrontSearchForRewrite}
                      className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 hover:border-[#E21B70] hover:text-[#E21B70] text-xs font-bold text-[#2E3138] inline-flex items-center gap-1 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'সার্চ এডিট' : 'Edit Search'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="banner-clear-search-btn"
                      onClick={() => {
                        setSearchQuery('');
                        focusStorefrontSearchForRewrite();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 hover:border-red-400 hover:text-red-600 text-xs font-semibold text-neutral-600 inline-flex items-center gap-1 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'সার্চ মুছুন' : 'Clear'}</span>
                    </button>
                  </div>
                </section>
              )}

              {/* First Section: Image 1 Explore Map Banner + Image 2 Split Map Modal (Restaurants mode) */}
              {!isShopsMode && (
                <>
                  <NearbyRestaurantsMapSection
                lang={lang}
                mapsApiKey={mapsApiKey}
                restaurants={activeModeRestaurants}
                coupons={coupons}
                favoriteIds={favoriteIds}
                onToggleFavorite={handleToggleFavorite}
                onCopyCoupon={(code) => {
                  setCopiedCode(code);
                  showToast(lang === 'bn' ? `কুপন ${code} কপি হয়েছে` : `Coupon ${code} copied`);
                }}
                selectedArea={selectedArea}
                customerLocationActive={customerLocationActive}
                onToggleCustomerLocation={() => setCustomerLocationActive((v) => !v)}
                fulfillmentTab={fulfillmentTab}
                onChangeArea={(nextArea) => {
                  setSelectedArea(nextArea);
                  setCustomerLocationActive(true);
                }}
                onUseGps={() => handleUseCurrentGps(false)}
                locatingGps={locatingGps}
                onOpenLocationModal={() => {
                  setLocationRouteOrigin({
                    name: selectedArea.name,
                    nameBn: selectedArea.nameBn,
                    lat: selectedArea.lat,
                    lng: selectedArea.lng,
                  });
                  setLocationModalTab('map');
                  setLocationModalOpen(true);
                }}
                onOpenRestaurant={openRestaurant}
                dhakaZoneCoverage={dhakaZoneCoverage}
                deliveryFinancialConfig={deliveryFinancialConfig}
                isMapModalOpen={splitMapOpen}
                onOpenMapModal={() => setSplitMapOpen(true)}
                onCloseMapModal={() => setSplitMapOpen(false)}
              />

              {/* Customer Location ON: Available Restaurants & Active Location Offers Strip */}
              <section
                data-testid="customer-location-offers-bar"
                className="rounded-2xl border border-neutral-200 bg-gradient-to-r from-[#ECFDF5] via-white to-[#FFF7FA] p-4 sm:p-5 space-y-3 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                          customerLocationActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            customerLocationActive ? 'bg-white animate-pulse' : 'bg-neutral-500'
                          }`}
                        />
                        {customerLocationActive
                          ? lang === 'bn'
                            ? `লোকেশন চালু: ${selectedArea.nameBn}`
                            : `Location ON: ${selectedArea.name}`
                          : lang === 'bn'
                          ? 'কাস্টমার লোকেশন বন্ধ আছে'
                          : 'Customer Location OFF'}
                      </span>
                      {customerLocationActive && (
                        <span className="px-2.5 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-800 text-[11px] font-bold tabular-nums">
                          {isShopsMode
                            ? lang === 'bn'
                              ? `${customerLocationSummary.availableCount}টি শপ পাওয়া যাচ্ছে`
                              : `${customerLocationSummary.availableCount} Shops Available Here`
                            : lang === 'bn'
                            ? `${customerLocationSummary.availableCount}টি রেস্টুরেন্ট পাওয়া যাচ্ছে`
                            : `${customerLocationSummary.availableCount} Restaurants Available Here`}
                        </span>
                      )}
                      {customerLocationActive && (
                        <span className="px-2.5 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold tabular-nums">
                          🏷️{' '}
                          {lang === 'bn'
                            ? `${customerLocationSummary.availableOfferCount}টি অফার চালু`
                            : `${customerLocationSummary.availableOfferCount} Active Offers Here`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-neutral-600">
                      {customerLocationActive
                        ? isShopsMode
                          ? lang === 'bn'
                            ? `${selectedArea.nameBn} এলাকায় কোন কোন গ্রোসারি, ফার্মেসি ও কাঁচাবাজার শপ ডেলিভারি দিচ্ছে তা নিচে দেওয়া হলো।`
                            : `Showing supermarkets, kacha bazar & pharmacies delivering to ${selectedArea.name} with live discounts.`
                          : lang === 'bn'
                          ? `${selectedArea.nameBn} এলাকায় কোন কোন রেস্টুরেন্ট ডেলিভারি দিচ্ছে এবং কোথায় অফার চলছে তা নিচে দেওয়া হলো।`
                          : `Showing which restaurants deliver to ${selectedArea.name} and their live discounts or promo codes.`
                        : lang === 'bn'
                        ? 'আপনার এলাকার চালু স্টোর ও লাইভ অফার দেখতে লোকেশন চালু করুন।'
                        : 'Turn on Customer Location to see which stores are available here and their active offers.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {customerLocationActive ? (
                      <>
                        <button
                          type="button"
                          data-testid="location-filter-available-btn"
                          aria-pressed={onlyAvailableHere}
                          onClick={() => setOnlyAvailableHere((v) => !v)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            onlyAvailableHere
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                          }`}
                        >
                          {lang === 'bn'
                            ? `শুধু চালু (${customerLocationSummary.availableCount})`
                            : `Available Only (${customerLocationSummary.availableCount})`}
                        </button>
                        <button
                          type="button"
                          data-testid="location-filter-offers-btn"
                          aria-pressed={onlyDiscount && onlyAvailableHere}
                          onClick={() => {
                            if (onlyDiscount && onlyAvailableHere) {
                              setOnlyDiscount(false);
                              setOnlyAvailableHere(false);
                            } else {
                              setOnlyAvailableHere(true);
                              setOnlyDiscount(true);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            onlyDiscount && onlyAvailableHere
                              ? 'bg-amber-400 border-amber-500 text-[#1F2937] shadow-xs'
                              : 'bg-white border-amber-300 text-amber-900 hover:bg-amber-50'
                          }`}
                        >
                          {lang === 'bn'
                            ? `লোকেশন অফার (${customerLocationSummary.availableOfferCount})`
                            : `Offers Here (${customerLocationSummary.availableOfferCount})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUseCurrentGps(false)}
                          disabled={locatingGps}
                          className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 hover:border-[#E21B70] text-xs font-bold text-[#2E3138] inline-flex items-center gap-1"
                        >
                          <LocateFixed className={`w-3.5 h-3.5 text-[#E21B70] ${locatingGps ? 'animate-spin' : ''}`} />
                          <span>{lang === 'bn' ? 'GPS আপডেট' : 'Use GPS'}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        data-testid="turn-on-location-btn"
                        onClick={() => setCustomerLocationActive(true)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'bn' ? 'কাস্টমার লোকেশন চালু করুন' : 'Turn On Customer Location'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {customerLocationActive && customerLocationSummary.availableRestaurants.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-neutral-600 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#E21B70]" />
                      <span>
                        {isShopsMode
                          ? lang === 'bn'
                            ? 'কোথায় কোন শপ পাওয়া যাচ্ছে:'
                            : 'Where available shops are located:'
                          : lang === 'bn'
                          ? 'কোথায় কোন রেস্টুরেন্ট পাওয়া যাচ্ছে:'
                          : 'Where available restaurants are located:'}
                      </span>
                    </p>
                    <div className="flex gap-3 overflow-x-auto py-2 px-1.5 -mx-1.5 no-scrollbar">
                      {customerLocationSummary.availableRestaurants.slice(0, 12).map((item) => (
                        <button
                          key={item.restaurant.id}
                          type="button"
                          data-testid={`location-offer-chip-${item.restaurant.id}`}
                          onClick={() => openRestaurant(item.restaurant.slug)}
                          className="shrink-0 rounded-xl live-offer-dual-glow-sm text-left card-hover-effect cursor-pointer"
                        >
                          <div className="relative z-[1] flex items-center gap-2.5 px-3 py-2 rounded-[11px] bg-white">
                            <img
                              src={item.restaurant.logoUrl || item.restaurant.coverUrl}
                              alt={item.restaurant.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-lg object-cover border border-neutral-100 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-[#2E3138] truncate max-w-[165px]">
                                {lang === 'bn' ? item.restaurant.nameBn : item.restaurant.name}
                              </p>
                              <div className="flex items-center gap-1.5 text-[10px] font-bold flex-wrap">
                                <span className="inline-flex items-center gap-0.5 text-neutral-700">
                                  📍 {item.restaurant.area}
                                </span>
                                <span className="text-emerald-700 tabular-nums">
                                  · {item.locationEval.distanceKm.toFixed(1)} {lang === 'bn' ? 'কিমি' : 'km'}
                                </span>
                                {item.offerBadge.hasOffer && item.offerBadge.badgeShortText && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#1F2937]">
                                    🏷️ {item.offerBadge.badgeShortText}
                                  </span>
                                )}
                                {item.offerBadge.topCoupon && (
                                  <span className="text-[#E21B70] font-mono-nums">
                                    {item.offerBadge.topCoupon.code}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Order Food Now — Direct Product Catalog */}
              <section
                aria-labelledby="homepage-products-heading"
                data-testid="homepage-products-section"
                className="space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2
                      id="homepage-products-heading"
                      className="text-xl font-extrabold text-[#2E3138] tracking-tight scroll-mt-32 lg:scroll-mt-28 flex items-center gap-2 flex-wrap"
                    >
                      <LottieIcon animationData={hotFoodClocheAnimation} className="w-9 h-9" />
                      <span>
                        {searchQuery.trim()
                          ? isShopsMode
                            ? lang === 'bn'
                              ? `“${searchQuery.trim()}” — মিলে যাওয়া পণ্য`
                              : `Matching Products for “${searchQuery.trim()}”`
                            : lang === 'bn'
                            ? `“${searchQuery.trim()}” — মিলে যাওয়া খাবার`
                            : `Matching Dishes for “${searchQuery.trim()}”`
                          : isShopsMode
                          ? lang === 'bn'
                            ? 'জনপ্রিয় শপ ও গ্রোসারি পণ্য'
                            : 'Popular Shop Products'
                          : lang === 'bn'
                          ? 'জনপ্রিয় খাবার — ১ ক্লিকে অর্ডার করুন'
                          : 'Order Popular Food Now'}
                      </span>{' '}
                      <span className="text-sm font-semibold text-neutral-400 tabular-nums">
                        ({filteredProducts.length})
                      </span>
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {isShopsMode
                        ? lang === 'bn'
                          ? 'ঢাকা সিটির ১৩টি এলাকায় সুপারমার্কেট, কাঁচাবাজার ও ফার্মেসি পণ্য ১ ক্লিকে অর্ডার করুন'
                          : 'Verified groceries, fresh produce & daily essentials across 13 Dhaka City areas'
                        : lang === 'bn'
                        ? 'ঢাকা সিটির ১৩টি এলাকায় সেরা রেস্টুরেন্টের তাজা খাবার দেখুন ও অর্ডার করুন'
                        : 'Verified dishes delivered across 13 Dhaka City areas — tap + Add when ordering is enabled'}
                    </p>
                  </div>
                  {filteredProducts.length > 8 && (
                    <button
                      type="button"
                      onClick={() => setShowAllProducts((v) => !v)}
                      className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-bold text-[#E21B70] transition-colors"
                    >
                      {showAllProducts
                        ? lang === 'bn'
                          ? 'কম দেখুন'
                          : 'Show Less'
                        : lang === 'bn'
                        ? `সব দেখুন (${filteredProducts.length})`
                        : `View All (${filteredProducts.length})`}
                    </button>
                  )}
                </div>

                {loadingStore ? (
                  <div className="flex overflow-x-auto gap-3 pb-2 -mx-3 px-3 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 sm:gap-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="w-[72vw] max-w-[265px] shrink-0 sm:w-auto sm:max-w-none rounded-2xl border border-neutral-200 p-3 space-y-2.5">
                        <div className="aspect-[16/10] rounded-xl bg-neutral-100" />
                        <div className="h-4 w-3/4 rounded bg-neutral-100" />
                        <div className="h-3 w-1/2 rounded bg-neutral-100" />
                      </div>
                    ))}
                  </div>
                ) : visibleHomepageProducts.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-neutral-200 p-8 text-center text-xs text-neutral-500">
                    {isShopsMode
                      ? lang === 'bn'
                        ? 'আপনার ফিল্টার অনুযায়ী কোনো শপ পণ্য পাওয়া যায়নি।'
                        : 'No shop products match your active filters.'
                      : lang === 'bn'
                      ? 'আপনার ফিল্টার অনুযায়ী কোনো খাবার পাওয়া যায়নি।'
                      : 'No dishes match your active filters.'}
                  </div>
                ) : (
                  <MobileCardSlider
                    testId="homepage-products-slider"
                    desktopGridClassName="sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 sm:gap-4"
                    ariaLabel={isShopsMode ? 'Popular shop products' : 'Popular dishes'}
                    showArrows={visibleHomepageProducts.length > 1}
                  >
                    {visibleHomepageProducts.map((product, productIdx) => {
                      const hasOffer = Boolean(
                        product.discountPrice && product.discountPrice < product.price
                      );
                      const finalPrice = product.discountPrice ?? product.price;
                      const matchedRest = restaurants.find((r) => r.id === product.restaurantId);
                      const liveStatus = computeRestaurantLiveStatus(
                        matchedRest || {
                          isOpen: product.isOpen,
                          orderingEnabled: true,
                        }
                      );
                      const stockMeta = getDishStockStatusMeta(
                        product.inStock,
                        product.isAvailable,
                        lang
                      );
                      const canQuickAdd = liveStatus.canOrder && stockMeta.isOrderable;
                      return (
                        <article
                          key={product.id}
                          className="w-[72vw] max-w-[265px] shrink-0 snap-start sm:w-auto sm:max-w-none group bg-white rounded-2xl border border-neutral-200 hover:border-[#E21B70]/45 card-hover-effect overflow-hidden flex flex-col"
                        >
                          <div className="p-2.5 pb-0">
                            <div
                              style={{ '--cuisine-idx': productIdx } as React.CSSProperties}
                              className="aspect-[16/10] rounded-[14px] cuisine-rainbow-glow cuisine-color-cycle"
                            >
                              <div className="relative w-full h-full rounded-[10.5px] overflow-hidden bg-neutral-100">
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  if (!img.dataset.fallbackApplied) {
                                    img.dataset.fallbackApplied = '1';
                                    img.src =
                                      product.restaurantCoverUrl ||
                                      (isShopsMode
                                        ? '/src/assets/images/shop_supermarket_banner_1797158846780.jpg'
                                        : '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg');
                                  }
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              {hasOffer ? (
                                <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-[#E21B70] text-white text-[10px] font-extrabold shadow-xs">
                                  {Math.round(((product.price - finalPrice) / product.price) * 100)}% OFF
                                </span>
                              ) : product.isPopular ? (
                                <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-[#2E3138]/85 text-white text-[10px] font-bold">
                                  {lang === 'bn' ? 'জনপ্রিয়' : 'Best Seller'}
                                </span>
                              ) : null}
                              {!liveStatus.isOpenNow ? (
                                <span className="absolute inset-0 z-10 bg-black/55 flex items-center justify-center text-white text-xs font-bold px-2 text-center">
                                  {lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}
                                </span>
                              ) : !stockMeta.isOrderable ? (
                                <span className="absolute inset-0 z-10 bg-black/55 flex items-center justify-center text-white text-xs font-bold">
                                  {stockMeta.label}
                                </span>
                              ) : !liveStatus.orderingEnabled ? (
                                <span className="absolute bottom-2 right-2 z-10 px-2 py-0.5 rounded-md bg-amber-100/95 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                  {lang === 'bn' ? 'অর্ডার বন্ধ' : 'Paused'}
                                </span>
                              ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400 truncate">
                                  {product.category}
                                </p>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                    !liveStatus.isOpenNow
                                      ? 'bg-neutral-100 text-neutral-700'
                                      : stockMeta.isOrderable
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-red-50 text-red-700'
                                  }`}
                                >
                                  {!liveStatus.isOpenNow
                                    ? lang === 'bn'
                                      ? liveStatus.labelBn
                                      : liveStatus.labelEn
                                    : stockMeta.label}
                                </span>
                              </div>
                              <h3 className="font-bold text-sm text-[#2E3138] leading-snug line-clamp-1">
                                {lang === 'bn' ? product.nameBn : product.name}
                              </h3>
                              <button
                                type="button"
                                onClick={() => openRestaurant(product.restaurantSlug)}
                                className="text-[11px] text-neutral-500 hover:text-[#E21B70] font-medium inline-flex items-center gap-1 truncate max-w-full"
                              >
                                <Store className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {lang === 'bn' ? product.restaurantNameBn : product.restaurantName}
                                </span>
                                <span>·</span>
                                <span className="tabular-nums shrink-0">{formatDurationEstimate(product.deliveryTimeMin, lang, 'compact')}</span>
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-100">
                              <div className="tabular-nums">
                                <span className="font-extrabold text-sm text-[#E21B70]">
                                  {formatBdt(finalPrice, lang)}
                                </span>
                                {hasOffer && (
                                  <span className="ml-1.5 text-[11px] text-neutral-400 line-through">
                                    {formatBdt(product.price, lang)}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={!canQuickAdd}
                                onClick={() => handleQuickAddProduct(product)}
                                style={{ backgroundColor: sc.accentColor }}
                                className="px-3 py-1.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-45 transition-opacity shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>
                                  {!liveStatus.isOpenNow
                                    ? lang === 'bn'
                                      ? liveStatus.labelBn
                                      : liveStatus.labelEn
                                    : !liveStatus.orderingEnabled
                                    ? lang === 'bn'
                                      ? 'অর্ডার বন্ধ'
                                      : 'Paused'
                                    : !stockMeta.isOrderable
                                    ? stockMeta.label
                                    : lang === 'bn'
                                    ? 'অর্ডার'
                                    : 'Add'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </MobileCardSlider>
                )}
              </section>

              {/* Hero Promotional Banner (Controlled via Admin -> Frontend Control) */}
              {sc.showHero && (
                <section
                  className={`rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch border ${
                    isShopsMode
                      ? 'bg-gradient-to-r from-[#F6EEF7] via-[#EFE0F2] to-[#E6CEE9] border-[#DFC5E1]/80'
                      : 'bg-gradient-to-r from-[#FFF0F6] via-[#FCE6EE] to-[#FAD8E6] border-[#F5C6D8]/70'
                  }`}
                >
                  <div className="lg:col-span-7 p-5 sm:p-7 lg:p-8 xl:p-10 flex flex-col justify-center space-y-3 sm:space-y-3.5">
                    <div>
                      <span
                        style={{ color: isShopsMode ? '#843189' : sc.accentColor }}
                        className="inline-block px-2.5 py-1 rounded-md bg-white/85 text-[11px] font-extrabold uppercase tracking-wider"
                      >
                        {isShopsMode
                          ? lang === 'bn'
                            ? 'ফুডরন শপস • ঢাকা'
                            : 'Foodron Shops • Dhaka'
                          : lang === 'bn'
                          ? sc.heroBadgeBn
                          : sc.heroBadgeEn}
                      </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl lg:text-[28px] xl:text-[32px] font-extrabold text-[#2E3138] leading-[1.16] tracking-tight text-balance">
                      {lang === 'bn' ? sc.heroTitleBn : sc.heroTitleEn}
                    </h1>
                    <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed max-w-xl">
                      {lang === 'bn' ? sc.heroSubBn : sc.heroSubEn}
                    </p>
                    <p className="text-[11px] sm:text-xs text-neutral-600 font-medium">
                      {lang === 'bn' ? sc.heroTrustBn : sc.heroTrustEn}
                    </p>
                    <div className="pt-1 flex flex-wrap gap-2 sm:gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeModeRestaurants[0]) openRestaurant(activeModeRestaurants[0].slug);
                        }}
                        style={{ backgroundColor: isShopsMode ? '#843189' : sc.accentColor }}
                        className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-lg hover:opacity-90 text-white text-xs font-bold transition-opacity shadow-xs whitespace-nowrap shrink-0 max-w-full cursor-pointer"
                      >
                        {lang === 'bn' ? sc.heroBtnBn : sc.heroBtnEn}
                      </button>
                      <button
                        type="button"
                        onClick={() => openPartnerPortal(true, isShopsMode ? 'shop' : 'restaurant')}
                        style={{ color: isShopsMode ? '#843189' : sc.accentColor }}
                        className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-lg border bg-white/90 hover:bg-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 max-w-full cursor-pointer ${
                          isShopsMode ? 'border-[#843189]/35' : 'border-[#E21B70]/35'
                        }`}
                      >
                        {isShopsMode
                          ? lang === 'bn'
                            ? 'শপ পার্টনার হোন'
                            : 'Become a Shop Partner'
                          : t(lang, 'partnerCta')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSplitMapOpen(true)}
                        className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-lg border border-neutral-200 bg-white/95 text-[#2E3138] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 max-w-full cursor-pointer ${
                          isShopsMode ? 'hover:border-[#843189]' : 'hover:border-[#E21B70]'
                        }`}
                      >
                        <MapPin className={`w-3.5 h-3.5 ${isShopsMode ? 'text-[#843189]' : 'text-[#E21B70]'}`} />
                        <span>
                          {isShopsMode
                            ? lang === 'bn'
                              ? 'ম্যাপে কাছাকাছি শপ'
                              : 'Explore Shops Map'
                            : lang === 'bn'
                            ? 'ম্যাপে কাছাকাছি রেস্টুরেন্ট'
                            : 'Explore Nearby Map'}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid="hero-video-guide-btn"
                        onClick={() => {
                          setVideoGuideInitialTab('site');
                          setVideoGuideModalOpen(true);
                        }}
                        className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-lg border border-neutral-200 bg-white/95 text-[#2E3138] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 max-w-full cursor-pointer ${
                          isShopsMode
                            ? 'hover:border-[#843189] hover:text-[#843189]'
                            : 'hover:border-[#E21B70] hover:text-[#E21B70]'
                        }`}
                      >
                        <PlayCircle className={`w-3.5 h-3.5 ${isShopsMode ? 'text-[#843189]' : 'text-[#E21B70]'}`} />
                        <span>{lang === 'bn' ? 'ভিডিও গাইড' : 'Video Guide'}</span>
                      </button>
                    </div>
                  </div>

                  <div
                    className={`lg:col-span-5 relative h-48 sm:h-60 lg:h-auto min-h-[220px] max-h-[380px] lg:max-h-none ${
                      isShopsMode ? 'bg-[#E6CEE9]' : 'bg-[#FAD8E6]'
                    }`}
                  >
                    <img
                      src={sc.heroImageUrl}
                      alt={isShopsMode ? 'Foodron BD Shops' : 'Bangladesh Feast'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div
                      className={`hidden lg:block absolute inset-y-0 left-0 w-20 pointer-events-none ${
                        isShopsMode
                          ? 'bg-gradient-to-r from-[#EFE0F2] via-[#EFE0F2]/55 to-transparent'
                          : 'bg-gradient-to-r from-[#FCE4EE] via-[#FCE4EE]/55 to-transparent'
                      }`}
                    />
                  </div>
                </section>
              )}

              {/* Explore by Cuisine / Shop Category — Clean Borderless Foodpanda Tiles */}
              {sc.showCuisineRibbon && (
                <section className="space-y-3.5">
                  <h2 className="text-xl font-extrabold text-[#2E3138] tracking-tight">
                    {t(lang, isShopsMode ? 'shopCategoryRibbon' : 'favCuisines')}
                  </h2>
                  <div className="flex gap-4 overflow-x-auto py-3.5 px-2.5 no-scrollbar">
                    {(isShopsMode ? SHOP_CATEGORIES : CUISINE_CATEGORIES).map((c, idx) => {
                      const active = selectedCuisine === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          data-testid={`category-tile-${c.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                          onClick={() => setSelectedCuisine(c.id)}
                          className="shrink-0 w-[94px] sm:w-[110px] p-1 rounded-2xl text-center group transition-transform duration-200 hover:-translate-y-0.5"
                        >
                          <div
                            style={getDualGlowStyle(idx)}
                            className="w-[84px] h-[84px] sm:w-[98px] sm:h-[98px] rounded-[14px] mx-auto mb-2 cuisine-rainbow-glow transition-transform duration-200 group-hover:scale-[1.03]"
                          >
                            <div className="w-full h-full rounded-[10.5px] overflow-hidden bg-neutral-100">
                              <img
                                src={c.img}
                                alt={c.labelEn}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                          </div>
                          <p
                            className={`text-xs font-bold truncate px-0.5 ${
                              active ? 'text-[#E21B70]' : 'text-[#2E3138]'
                            }`}
                          >
                            {lang === 'bn' ? c.labelBn : c.labelEn}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Daily Deals — Vibrant Split Promo Cards */}
              {sc.showDailyDeals && coupons.filter((c) => c.isActive).length > 0 && (
                <section className="space-y-3.5" data-testid="storefront-daily-deals">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-extrabold text-[#2E3138] tracking-tight">
                      {lang === 'bn' ? sc.dailyDealsTitleBn : sc.dailyDealsTitleEn}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setOnlyDiscount((v) => !v)}
                      className={`px-3 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                        onlyDiscount
                          ? 'bg-[#E21B70] border-[#E21B70] text-white'
                          : 'bg-white border-neutral-200 text-[#E21B70] hover:border-[#E21B70]'
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>
                        {onlyDiscount
                          ? lang === 'bn'
                            ? 'সব রেস্টুরেন্ট দেখুন'
                            : 'Show All Stores'
                          : lang === 'bn'
                          ? 'শুধু অফার রেস্টুরেন্ট ফিল্টার'
                          : 'Filter Offer Stores'}
                      </span>
                    </button>
                  </div>
                  <MobileCardSlider
                    testId="daily-deals-slider"
                    desktopGridClassName="sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 sm:gap-4"
                    ariaLabel="Daily vouchers and deals"
                    showArrows={coupons.filter((c) => c.isActive && !isCouponExpired(c.expiresAt)).length > 1}
                  >
                    {coupons
                      .filter((c) => c.isActive && !isCouponExpired(c.expiresAt))
                      .slice(0, 6)
                      .map((c, idx) => {
                        const dealThumbs = [
                          '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg',
                          '/src/assets/images/food_tandoori_kabab_1794831377175.jpg',
                          '/src/assets/images/food_gourmet_burger_1794831375029.jpg',
                        ];
                        const scopedRest = c.restaurantId
                          ? restaurants.find((r) => r.id === c.restaurantId)
                          : null;
                        const explicitEndsAt = c.expiresAt ? Date.parse(c.expiresAt) : Number.NaN;
                        const couponTimeLeft =
                          Number.isFinite(explicitEndsAt) && explicitEndsAt > Date.now()
                            ? formatOfferRemainingTime(explicitEndsAt, Date.now(), lang, 'coupon_expiry')
                            : null;
                        return (
                          <div
                            key={c.id}
                            data-quad-stagger={String((idx % 3) + 1)}
                            className="w-[82vw] max-w-[310px] shrink-0 snap-start sm:w-auto sm:max-w-none rounded-2xl live-offer-dual-glow quad-glow-color-cycle group card-hover-effect"
                          >
                            <div
                              style={{
                                background: `linear-gradient(135deg, ${sc.accentColor} 0%, #A91352 55%, #1E1B24 135%)`,
                              }}
                              className="relative z-[1] rounded-[15px] text-white p-4 h-full flex items-center justify-between gap-3 overflow-hidden"
                            >
                              <div className="min-w-0 flex-1 space-y-2 relative z-[1]">
                                {scopedRest && (
                                  <span className="inline-block px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold text-amber-200 truncate max-w-full">
                                    🏪 {lang === 'bn' ? scopedRest.nameBn : scopedRest.name}
                                  </span>
                                )}
                                <p className="font-extrabold text-base leading-snug line-clamp-2 drop-shadow-2xs">
                                  {localizeCouponTitle(c.code, c.title, lang)}
                                </p>
                                <p className="text-[11px] text-white/90 tabular-nums font-medium">
                                  {t(lang, 'minOrderLabel')} {formatBdt(c.minOrder, lang)}
                                  {couponTimeLeft && (
                                    <>
                                      {' · '}
                                      <span className="font-extrabold offer-time-inline-effect">
                                        {couponTimeLeft.fullText}
                                      </span>
                                    </>
                                  )}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(c.code)?.catch(() => {});
                                      setCopiedCode(c.code);
                                      showToast(
                                        lang === 'bn' ? `কুপন ${c.code} কপি হয়েছে` : `Coupon ${c.code} copied`
                                      );
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold font-mono-nums transition-all cursor-pointer shadow-xs hover:-translate-y-0.5 active:translate-y-0 ${
                                      copiedCode === c.code
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-white text-[#E21B70] hover:bg-[#FFF0F6]'
                                    }`}
                                  >
                                    <span>{c.code}</span>
                                    <span>·</span>
                                    <span>
                                      {copiedCode === c.code
                                        ? lang === 'bn'
                                          ? 'কপি হয়েছে'
                                          : 'Copied'
                                        : lang === 'bn'
                                        ? 'কপি'
                                        : 'Copy'}
                                    </span>
                                  </button>
                                  {scopedRest && (
                                    <button
                                      type="button"
                                      onClick={() => openRestaurant(scopedRest.slug)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition-colors cursor-pointer"
                                    >
                                      {lang === 'bn' ? 'স্টোর →' : 'Store →'}
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="relative shrink-0">
                                <img
                                  src={scopedRest?.coverUrl || dealThumbs[idx % dealThumbs.length]}
                                  alt={c.code}
                                  referrerPolicy="no-referrer"
                                  className="w-20 h-20 rounded-full object-cover ring-2 ring-white/55 shadow-[0_6px_18px_rgba(0,0,0,0.35)] bg-white/10 transition-transform duration-300 group-hover:scale-105"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </MobileCardSlider>
                </section>
              )}
                </>
              )}

              {/* Recently Viewed Restaurants Strip (persisted in localStorage) */}
              {!searchQuery.trim() && (() => {
                const recentRestaurants = recentlyViewedSlugs
                  .map((s) => restaurants.find((r) => r.slug === s))
                  .filter((r): r is Restaurant => Boolean(r));
                if (recentRestaurants.length === 0) return null;
                return (
                  <section
                    data-testid="recently-viewed-section"
                    className="space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base sm:text-lg font-extrabold text-[#2E3138] inline-flex items-center gap-2 tracking-tight">
                        <History className="w-4 h-4 text-[#E21B70]" />
                        {lang === 'bn' ? 'সম্প্রতি দেখেছেন' : 'Recently Viewed'}
                      </h2>
                      <button
                        type="button"
                        data-testid="clear-recently-viewed-btn"
                        onClick={() => {
                          setRecentlyViewedSlugs([]);
                          saveRecentlyViewedSlugs([]);
                        }}
                        className="text-xs font-semibold text-neutral-500 hover:text-[#E21B70] transition-colors cursor-pointer"
                      >
                        {lang === 'bn' ? 'মুছুন' : 'Clear'}
                      </button>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-1.5 no-scrollbar">
                      {recentRestaurants.map((rest) => {
                        const live = computeRestaurantLiveStatus(rest);
                        return (
                          <button
                            key={rest.slug}
                            type="button"
                            data-testid={`recently-viewed-card-${rest.slug}`}
                            onClick={() => openRestaurant(rest.slug)}
                            className="w-[215px] shrink-0 text-left rounded-xl bg-white border border-neutral-200 hover:border-[#E21B70]/45 p-2 flex items-center gap-2.5 card-hover-effect cursor-pointer"
                          >
                            <img
                              src={rest.coverUrl}
                              alt={rest.name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-lg object-cover shrink-0 bg-neutral-100"
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="text-xs font-extrabold text-[#2E3138] truncate">
                                {lang === 'bn' ? rest.nameBn || rest.name : rest.name}
                              </p>
                              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-neutral-500">
                                <span className="inline-flex items-center gap-0.5 text-amber-600 tabular-nums">
                                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                  {Number(rest.rating || 4.5).toFixed(1)}
                                </span>
                                <span>·</span>
                                <span
                                  className={
                                    live.code === 'open_now'
                                      ? 'text-emerald-700'
                                      : 'text-neutral-500'
                                  }
                                >
                                  {lang === 'bn' ? live.labelBn : live.labelEn}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })()}

              {/* All Restaurants / Shops Grid */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2
                    id="all-restaurants-heading"
                    className="text-xl sm:text-2xl font-extrabold text-[#2E3138] tracking-tight scroll-mt-32 lg:scroll-mt-28"
                  >
                    {searchQuery.trim() ? (
                      <>
                        {isShopsMode
                          ? lang === 'bn'
                            ? `“${searchQuery.trim()}” — মিলে যাওয়া শপ`
                            : `Matching Shops for “${searchQuery.trim()}”`
                          : lang === 'bn'
                          ? `“${searchQuery.trim()}” — মিলে যাওয়া রেস্টুরেন্ট`
                          : `Matching Restaurants for “${searchQuery.trim()}”`}{' '}
                        <span className="text-sm font-semibold text-neutral-400 tabular-nums">
                          ({filteredRestaurants.length})
                        </span>
                      </>
                    ) : isShopsMode ? (
                      <span data-testid="shops-found-heading">
                        {formatShopsCountHeading(filteredRestaurants.length, lang)}
                      </span>
                    ) : (
                      <>
                        {lang === 'bn' ? sc.restaurantsHeadingBn : sc.restaurantsHeadingEn}{' '}
                        <span className="text-sm font-semibold text-neutral-400 tabular-nums">
                          ({filteredRestaurants.length})
                        </span>
                      </>
                    )}
                  </h2>

                  {isShopsMode && (
                    <button
                      type="button"
                      data-testid="shops-add-your-shop-btn"
                      onClick={() => openPartnerPortal(true, 'shop')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E21B70]/35 bg-[#FFF0F6] hover:bg-[#E21B70] text-[#E21B70] hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'bn' ? 'আপনার শপ / দোকান যোগ করুন' : 'Add Your Shop'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Compact Category Filter Pill Strip (Shops & Restaurants) */}
                {isShopsMode ? (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {SHOP_CATEGORIES.map((c) => {
                      const active = selectedCuisine === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          data-testid={`shop-cat-pill-${c.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                          onClick={() => setSelectedCuisine(c.id)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#843189] border-[#843189] text-white shadow-2xs'
                              : 'bg-white border-neutral-200 text-[#2E3138] hover:border-[#843189] hover:text-[#843189] hover:bg-[#F6EEF7]'
                          }`}
                        >
                          {lang === 'bn' ? c.labelBn : c.labelEn}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  restaurantCuisinePills.length > 1 && (
                    <div
                      data-testid="restaurant-cuisine-filter-bar"
                      role="tablist"
                      aria-label={lang === 'bn' ? 'কুইজিন অনুযায়ী রেস্টুরেন্ট ফিল্টার করুন' : 'Filter restaurants by cuisine'}
                      className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
                    >
                      {restaurantCuisinePills.map((pill) => {
                        const active = selectedCuisine.toLowerCase() === pill.id.toLowerCase();
                        const slug = pill.id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                        return (
                          <button
                            key={pill.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            data-testid={`cuisine-filter-pill-${slug}`}
                            onClick={() => setSelectedCuisine(pill.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#E21B70] border-[#E21B70] text-white shadow-sm'
                                : 'bg-white border-neutral-200 text-[#2E3138] hover:border-[#E21B70]/60 hover:text-[#E21B70] hover:bg-[#FFF0F6]/50'
                            }`}
                          >
                            <span>{lang === 'bn' ? pill.labelBn : pill.labelEn}</span>
                            <span
                              className={`text-[10px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                                active
                                  ? 'bg-white/25 text-white'
                                  : 'bg-neutral-100 text-neutral-500'
                              }`}
                            >
                              {pill.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )
                )}

                {loadingStore ? (
                  <div
                    className={`flex overflow-x-auto gap-3.5 pb-2 -mx-3 px-3 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:grid ${
                      isShopsMode
                        ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-4'
                        : 'sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 sm:gap-5 xl:gap-6'
                    }`}
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <div key={n} className="w-[76vw] max-w-[295px] shrink-0 sm:w-auto sm:max-w-none space-y-2.5">
                        <div className="aspect-[16/10] rounded-xl bg-neutral-100" />
                        <div className="h-4 w-2/3 rounded bg-neutral-100" />
                        <div className="h-3 w-1/2 rounded bg-neutral-100" />
                      </div>
                    ))}
                  </div>
                ) : filteredRestaurants.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-neutral-200 p-10 sm:p-12 text-center">
                    <LottieIcon animationData={foodBagAnimation} className="w-24 h-24 mx-auto mb-2" />
                    <p className="font-bold text-[#2E3138]">
                      {t(lang, isShopsMode ? 'noShopsResults' : 'noResults')}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCuisine('All');
                        setSearchQuery('');
                        setOnlyDiscount(false);
                        setOnlyFreeFirst(false);
                        setOnlyAvailableHere(false);
                        setPriceTierFilter('');
                        setDeliveryFleetFilter('all');
                      }}
                      className="mt-3 px-4 py-2 rounded-lg bg-[#E21B70] text-white text-xs font-semibold"
                    >
                      {t(lang, 'clearFilters')}
                    </button>
                  </div>
                ) : (
                  (() => {
                    const openRestaurants: Restaurant[] = [];
                    const closedRestaurants: Restaurant[] = [];
                    const unavailableRestaurants: Restaurant[] = [];

                    for (const r of filteredRestaurants) {
                      const live = computeRestaurantLiveStatus(r);
                      if (live.code === 'open_now') {
                        openRestaurants.push(r);
                      } else if (live.code === 'closed') {
                        closedRestaurants.push(r);
                      } else {
                        unavailableRestaurants.push(r);
                      }
                    }

                    const renderShopCard = (
                      rest: Restaurant,
                      variant: 'open' | 'closed' | 'unavailable'
                    ) => {
                      const isFav = favoriteIds.includes(rest.id);
                      const offerMeta = formatMapRestaurantOfferBadge({
                        restaurantId: rest.id,
                        discountPct: rest.discountPct,
                        orderingEnabled: rest.orderingEnabled,
                        coupons,
                        lang,
                      });
                      const liveStatus = computeRestaurantLiveStatus(rest);
                      const shopBadge =
                        liveStatus.orderingEnabled
                          ? formatShopCardVoucherBadge({
                              discountPct: rest.discountPct,
                              topCoupon: offerMeta.topCoupon,
                              lang,
                            })
                          : null;

                      return (
                        <article
                          key={rest.id}
                          data-testid={`restaurant-card-${rest.slug}`}
                          onClick={() => openRestaurant(rest.slug)}
                          className={`w-[70vw] max-w-[260px] shrink-0 snap-start sm:w-auto sm:max-w-none group cursor-pointer flex flex-col rounded-2xl card-hover-effect ${
                            variant === 'open'
                              ? 'live-offer-dual-glow'
                              : 'p-2 bg-white border border-neutral-200 hover:border-[#E21B70]/45'
                          }`}
                        >
                          <div
                            className={
                              variant === 'open'
                                ? 'relative z-[1] flex flex-col flex-1 rounded-[15px] bg-white p-2'
                                : 'flex flex-col flex-1'
                            }
                          >
                            <div className="relative aspect-[16/10] rounded-xl bg-neutral-100 border border-neutral-200/70 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                              <img
                                src={rest.coverUrl}
                                alt={rest.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />

                              {/* Closed / Unavailable overlay matching Image 2 */}
                              {variant === 'closed' ? (
                                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 px-3 text-center">
                                  <span className="text-xs font-extrabold text-white drop-shadow">
                                    {lang === 'bn'
                                      ? liveStatus.closedUntilBn || liveStatus.labelBn
                                      : liveStatus.closedUntilEn || liveStatus.labelEn}
                                  </span>
                                  <span className="px-3.5 py-1 rounded-full bg-white text-[#2E3138] text-[11px] font-bold shadow-sm">
                                    {lang === 'bn' ? 'শপ দেখুন' : 'View Shop'}
                                  </span>
                                </div>
                              ) : variant === 'unavailable' ? (
                                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-1 px-3 text-center">
                                  <span className="text-xs font-extrabold text-white drop-shadow">
                                    {lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}
                                  </span>
                                </div>
                              ) : null}

                              <RestaurantLogoBadge
                                slug={rest.slug}
                                name={rest.name}
                                logoUrl={rest.logoUrl}
                                sizeClassName="w-9 h-9 sm:w-10 sm:h-10"
                                className="absolute top-2 left-2 z-10 shadow-[0_6px_16px_rgba(15,23,42,0.28),0_2px_4px_rgba(15,23,42,0.12)] ring-1 ring-black/5"
                              />

                              <button
                                type="button"
                                aria-label={`Favorite ${rest.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleFavorite(rest.id);
                                }}
                                className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-white/95 shadow-sm flex items-center justify-center text-neutral-700 hover:text-[#E21B70] transition-colors"
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${isFav ? 'text-[#E21B70] fill-[#E21B70]' : ''}`}
                                />
                              </button>
                            </div>

                            <div className="pt-2 px-0.5 space-y-0.5">
                              <h3 className="font-bold text-[13.5px] text-[#2E3138] group-hover:text-[#E21B70] transition-colors truncate">
                                {lang === 'bn' ? rest.nameBn : rest.name}
                              </h3>
                              <p className="text-[11px] text-neutral-500 tabular-nums">
                                {lang === 'bn'
                                  ? `প্রায় ${rest.deliveryTimeMin} মিনিট`
                                  : `From ${rest.deliveryTimeMin} min`}
                              </p>
                              <p className="text-[11px] text-neutral-600 font-medium inline-flex items-center gap-1 tabular-nums">
                                <Bike className="w-3 h-3 text-neutral-500 shrink-0" />
                                <span>
                                  {!liveStatus.orderingEnabled
                                    ? lang === 'bn'
                                      ? 'অর্ডার বন্ধ'
                                      : 'Paused'
                                    : rest.deliveryFee <= 0
                                    ? lang === 'bn'
                                      ? 'ফ্রি ডেলিভারি'
                                      : 'Free'
                                    : lang === 'bn'
                                    ? `${formatBdt(rest.deliveryFee, lang)} থেকে`
                                    : `From ${formatBdt(rest.deliveryFee, lang)}`}
                                </span>
                              </p>
                              {shopBadge && (
                                <div className="pt-0.5">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF0F6] text-[#E21B70] text-[10px] font-bold tabular-nums">
                                    <Tag className="w-2.5 h-2.5 shrink-0" />
                                    <span>{shopBadge}</span>
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    };

                    const renderRestaurantCard = (
                      rest: Restaurant,
                      variant: 'open' | 'closed' | 'unavailable'
                    ) => {
                      if (isShopsMode) {
                        return renderShopCard(rest, variant);
                      }
                      const isFav = favoriteIds.includes(rest.id);
                      const offerMeta = formatMapRestaurantOfferBadge({
                        restaurantId: rest.id,
                        discountPct: rest.discountPct,
                        orderingEnabled: rest.orderingEnabled,
                        coupons,
                        lang,
                      });
                      const locEval = customerLocationSummary.evaluationsById[rest.id];
                      const liveStatus = computeRestaurantLiveStatus(rest);

                      return (
                        <article
                          key={rest.id}
                          data-testid={`restaurant-card-${rest.slug}`}
                          onClick={() => openRestaurant(rest.slug)}
                          className={`w-[76vw] max-w-[295px] shrink-0 snap-start sm:w-auto sm:max-w-none group cursor-pointer flex flex-col rounded-2xl card-hover-effect ${
                            variant === 'open'
                              ? 'live-offer-dual-glow'
                              : 'p-2.5 bg-white border border-neutral-200 hover:border-[#E21B70]/45'
                          }`}
                        >
                          <div
                            className={
                              variant === 'open'
                                ? 'relative z-[1] flex flex-col flex-1 rounded-[15px] bg-white p-2.5'
                                : 'flex flex-col flex-1'
                            }
                          >
                            <div className="relative aspect-[16/10] rounded-xl bg-neutral-100 overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
                              <img
                                src={rest.coverUrl}
                                alt={rest.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />

                              {/* Image 4 Closed / Unavailable Cover Scrim Overlay */}
                              {variant === 'closed' ? (
                                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 px-3 text-center">
                                  <span className="text-xs sm:text-sm font-extrabold text-white drop-shadow">
                                    {lang === 'bn'
                                      ? liveStatus.closedUntilBn || liveStatus.labelBn
                                      : liveStatus.closedUntilEn || liveStatus.labelEn}
                                  </span>
                                  <span className="px-3.5 py-1 rounded-full bg-white text-[#2E3138] text-[11px] font-bold shadow-sm">
                                    {rest.storeType === 'shop'
                                      ? lang === 'bn'
                                        ? 'শপ দেখুন'
                                        : 'View Shop'
                                      : lang === 'bn'
                                      ? 'মেনু দেখুন'
                                      : 'View Menu'}
                                  </span>
                                </div>
                              ) : variant === 'unavailable' ? (
                                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-1.5 px-3 text-center">
                                  <span className="text-xs sm:text-sm font-extrabold text-white drop-shadow">
                                    {lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}
                                  </span>
                                  <span className="text-[10px] font-medium text-white/85">
                                    {lang === 'bn' ? 'মেনু দেখতে ট্যাপ করুন' : 'Tap to inspect details'}
                                  </span>
                                </div>
                              ) : !liveStatus.orderingEnabled ? (
                                <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-amber-600 text-white text-[11px] font-bold shadow-xs">
                                  {lang === 'bn' ? 'অর্ডার সাময়িকভাবে বন্ধ' : 'Ordering Paused'}
                                </span>
                              ) : rest.discountPct > 0 ? (
                                <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-[#E21B70] text-white text-[11px] font-bold shadow-xs">
                                  {rest.discountPct}{t(lang, 'discountOff')}
                                </span>
                              ) : offerMeta.hasOffer && offerMeta.badgeShortText ? (
                                <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-amber-400 text-[#1F2937] text-[11px] font-extrabold shadow-xs">
                                  🏷️ {offerMeta.badgeShortText}
                                </span>
                              ) : rest.isSponsored && liveStatus.orderingEnabled ? (
                                <span className="absolute bottom-2.5 right-2.5 z-10 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-semibold">
                                  {t(lang, 'sponsored')}
                                </span>
                              ) : rest.isNew ? (
                                <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-bold shadow-xs">
                                  {t(lang, 'newBadge')}
                                </span>
                              ) : null}

                              <RestaurantLogoBadge
                                slug={rest.slug}
                                name={rest.name}
                                logoUrl={rest.logoUrl}
                                sizeClassName="w-10 h-10 sm:w-12 sm:h-12"
                                className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 shadow-[0_6px_16px_rgba(15,23,42,0.28),0_2px_4px_rgba(15,23,42,0.12)] ring-1 ring-black/5"
                              />

                              <button
                                type="button"
                                aria-label={`Favorite ${rest.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleFavorite(rest.id);
                                }}
                                className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 shadow-sm flex items-center justify-center text-neutral-700 hover:text-[#E21B70] transition-colors"
                              >
                                <Heart
                                  className={`w-4 h-4 ${isFav ? 'text-[#E21B70] fill-[#E21B70]' : ''}`}
                                />
                              </button>
                            </div>

                            <div className="pt-2.5 px-0.5 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-bold text-[15px] text-[#2E3138] group-hover:text-[#E21B70] transition-colors truncate">
                                  {lang === 'bn' ? rest.nameBn : rest.name}
                                </h3>
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2E3138] shrink-0 tabular-nums">
                                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                                  {rest.rating}
                                  <span className="font-normal text-neutral-500">({rest.reviewCount})</span>
                                </span>
                              </div>

                              <p className="text-xs text-neutral-500 truncate tabular-nums">
                                {rest.openingHours} · {rest.priceTier} · {rest.cuisine} · {rest.area}
                              </p>

                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                {liveStatus.orderingEnabled ? (
                                  <p className="text-xs font-semibold text-[#E21B70] inline-flex items-center gap-1.5 tabular-nums">
                                    <Bike className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {fulfillmentTab === 'pickup'
                                        ? lang === 'bn'
                                          ? 'পিকআপ ফ্রি'
                                          : 'Free Pickup'
                                        : rest.deliveryFee <= 35
                                        ? t(lang, 'firstOrderFree')
                                        : formatBdt(rest.deliveryFee, lang)}
                                    </span>
                                    <span className="text-neutral-400 font-normal">
                                      ·{' '}
                                      {rest.deliveryMode === 'restaurant'
                                        ? lang === 'bn'
                                          ? 'নিজস্ব ডেলিভারি'
                                          : 'Self-Delivery'
                                        : rest.deliveryMode === 'third_party'
                                        ? 'Courier'
                                        : 'Foodron Email Order'}
                                    </span>
                                  </p>
                                ) : (
                                  <p className="text-[11px] font-semibold text-amber-800 inline-flex items-center gap-1">
                                    <Store className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                                    <span>
                                      {lang === 'bn'
                                        ? 'অনলাইন অর্ডার সাময়িকভাবে বন্ধ'
                                        : 'Ordering Paused'}
                                    </span>
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                                      liveStatus.code === 'open_now'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : liveStatus.code === 'ordering_paused' ||
                                          liveStatus.code === 'temporarily_unavailable'
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                                    }`}
                                  >
                                    {lang === 'bn' ? liveStatus.labelBn : liveStatus.labelEn}
                                    {customerLocationActive && locEval
                                      ? ` · ${locEval.distanceKm.toFixed(1)} ${lang === 'bn' ? 'কিমি' : 'km'}`
                                      : ''}
                                  </span>
                                  {liveStatus.orderingEnabled && offerMeta.topCoupon && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-extrabold font-mono-nums">
                                      <Tag className="w-2.5 h-2.5 text-[#E21B70]" />
                                      {offerMeta.topCoupon.code}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    };

                    const gridColsClass = isShopsMode
                      ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-4'
                      : 'sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 sm:gap-5 xl:gap-6';

                    return (
                      <div className="space-y-10">
                        {/* Open Now Slider (Mobile) / Grid (Tablet & Desktop) */}
                        {openRestaurants.length > 0 && (
                          <MobileCardSlider
                            testId="open-restaurants-grid"
                            desktopGridClassName={gridColsClass}
                            ariaLabel={isShopsMode ? 'Open shops' : 'Open restaurants'}
                            showArrows={openRestaurants.length > 1}
                          >
                            {openRestaurants.map((rest) => renderRestaurantCard(rest, 'open'))}
                          </MobileCardSlider>
                        )}

                        {/* "Closed for now" Grouped Section */}
                        {closedRestaurants.length > 0 && (
                          <div
                            data-testid="closed-for-now-section"
                            className="space-y-4 pt-2 border-t border-neutral-100"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-lg font-extrabold text-[#2E3138] tracking-tight">
                                {lang === 'bn' ? 'এখন বন্ধ রয়েছে' : 'Closed for now'}{' '}
                                <span className="text-sm font-semibold text-neutral-400 tabular-nums">
                                  ({closedRestaurants.length})
                                </span>
                              </h3>
                            </div>
                            <MobileCardSlider
                              desktopGridClassName={gridColsClass}
                              ariaLabel={isShopsMode ? 'Closed shops' : 'Closed restaurants'}
                              showArrows={closedRestaurants.length > 1}
                            >
                              {closedRestaurants.map((rest) => renderRestaurantCard(rest, 'closed'))}
                            </MobileCardSlider>
                          </div>
                        )}

                        {/* "Temporarily unavailable" Grouped Section */}
                        {unavailableRestaurants.length > 0 && (
                          <div
                            data-testid="temporarily-unavailable-section"
                            className="space-y-4 pt-2 border-t border-neutral-100"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-lg font-extrabold text-[#2E3138] tracking-tight">
                                {lang === 'bn'
                                  ? 'সাময়িকভাবে অনুপলব্ধ'
                                  : 'Temporarily unavailable'}{' '}
                                <span className="text-sm font-semibold text-neutral-400 tabular-nums">
                                  ({unavailableRestaurants.length})
                                </span>
                              </h3>
                            </div>
                            <MobileCardSlider
                              desktopGridClassName={gridColsClass}
                              ariaLabel={isShopsMode ? 'Temporarily unavailable shops' : 'Temporarily unavailable restaurants'}
                              showArrows={unavailableRestaurants.length > 1}
                            >
                              {unavailableRestaurants.map((rest) =>
                                renderRestaurantCard(rest, 'unavailable')
                              )}
                            </MobileCardSlider>
                          </div>
                        )}
                      </div>
                    );
                  })()
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Mobile & Tablet Fixed Bottom Cart Bar (<= 15% viewport height) */}
      {totalCartItems > 0 && !cartOpen && view.type !== 'tracking' && (
        <div
          data-testid="mobile-fixed-cart-bar"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200 px-3.5 py-2 flex items-center justify-between gap-3 shadow-[0_-4px_18px_rgba(0,0,0,0.08)]"
        >
          <div className="text-xs min-w-0">
            <p className="font-extrabold text-[#2E3138] truncate tabular-nums">
              {totalCartItems} {lang === 'bn' ? 'টি আইটেম' : 'items'} ·{' '}
              <span className="text-[#E21B70]">{formatBdt(totalCartSubtotal, lang)}</span>
              {cartRestaurant?.name ? ` · ${cartRestaurant.name}` : ''}
            </p>
            <p className="text-neutral-500 text-[11px] truncate">
              {lang === 'bn' ? 'কার্ট ও চেকআউট করতে ট্যাপ করুন' : 'Tap to view cart & checkout'}
            </p>
          </div>
          <button
            type="button"
            data-testid="mobile-fixed-cart-open-btn"
            onClick={() => setCartOpen(true)}
            style={{ backgroundColor: sc.accentColor }}
            className="px-4 py-2 rounded-xl hover:opacity-95 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {lang === 'bn' ? 'কার্ট দেখুন' : 'View Cart'} ({totalCartItems})
            </span>
          </button>
        </div>
      )}

      {/* Desktop Floating Bottom Cart Bar (visible when scrolled on storefront/other views so no need to scroll up) */}
      {totalCartItems > 0 && !cartOpen && view.type !== 'tracking' && view.type !== 'restaurant' && (
        <div
          data-testid="desktop-floating-cart-bar"
          className="hidden lg:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[#2E3138] text-white rounded-2xl pl-4 pr-2 py-2 items-center gap-4 shadow-[0_12px_32px_rgba(0,0,0,0.22)] border border-white/10"
        >
          <div className="flex items-center gap-2.5 text-xs min-w-0">
            <span
              style={{ backgroundColor: sc.accentColor }}
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            >
              <ShoppingBag className="w-4 h-4 text-white" />
            </span>
            <div className="min-w-0">
              <p className="font-extrabold tabular-nums truncate max-w-[260px]">
                {totalCartItems} {lang === 'bn' ? 'টি আইটেম' : 'items'} · {formatBdt(totalCartSubtotal, lang)}
              </p>
              {cartRestaurant?.name && (
                <p className="text-[11px] text-neutral-300 truncate max-w-[260px]">
                  {lang === 'bn' ? cartRestaurant.nameBn || cartRestaurant.name : cartRestaurant.name}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            data-testid="desktop-floating-cart-open-btn"
            onClick={() => setCartOpen(true)}
            style={{ backgroundColor: sc.accentColor }}
            className="px-4 py-2 rounded-xl hover:opacity-95 text-white text-xs font-extrabold whitespace-nowrap shrink-0 transition-opacity"
          >
            {lang === 'bn' ? 'কার্ট ও চেকআউট →' : 'View Cart & Checkout →'}
          </button>
        </div>
      )}

      {/* Modern Two-Tier Marketplace Footer */}
      <footer
        className={`mt-14 ${
          totalCartItems > 0 && !cartOpen && view.type !== 'tracking' ? 'pb-16 lg:pb-0' : ''
        }`}
      >
        {/* Upper Soft Rose-Blush Band: Clickable Dhaka Cuisines & Service Areas Directory */}
        <div className="bg-[#FFF5F9] border-t border-[#F8BBD0]/60">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-5 lg:px-6 py-8 sm:py-9">
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 text-xs text-[#4A2535]/80">
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleMegaMenuSelectCuisine('Biriyani')}
                  className="font-bold text-[#2E3138] text-[13px] hover:text-[#E21B70] transition-colors text-left"
                >
                  {lang === 'bn' ? 'ঢাকায় বিরিয়ানি ডেলিভারি' : 'Biriyani Delivery in Dhaka'}
                </button>
                <div className="flex flex-wrap gap-x-2 gap-y-1 leading-relaxed">
                  {["Sultan's Dine", 'Kacchi Bhai', 'Tehari Ghar', 'Haji Biriyani'].map(
                    (name, idx) => (
                      <React.Fragment key={name}>
                        {idx > 0 && (
                          <span className="text-[#E21B70]/35" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setView({ type: 'home' });
                            setSearchQuery(name);
                            requestAnimationFrame(() =>
                              scrollToStorefrontSection('all-restaurants-heading')
                            );
                          }}
                          className="hover:text-[#E21B70] hover:underline transition-colors text-left"
                        >
                          {name}
                        </button>
                      </React.Fragment>
                    )
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleMegaMenuSelectCuisine('Burger')}
                  className="font-bold text-[#2E3138] text-[13px] hover:text-[#E21B70] transition-colors text-left"
                >
                  {lang === 'bn' ? 'বার্গার ও ফাস্ট ফুড' : 'Burgers & Fast Food'}
                </button>
                <div className="flex flex-wrap gap-x-2 gap-y-1 leading-relaxed">
                  {['Chillox', 'Takeout', 'Madchef', 'Burger Xpress', 'Herfy'].map((name, idx) => (
                    <React.Fragment key={name}>
                      {idx > 0 && (
                        <span className="text-[#E21B70]/35" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setView({ type: 'home' });
                          setSearchQuery(name);
                          requestAnimationFrame(() =>
                            scrollToStorefrontSection('all-restaurants-heading')
                          );
                        }}
                        className="hover:text-[#E21B70] hover:underline transition-colors text-left"
                      >
                        {name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-bold text-[#2E3138] text-[13px]">
                  {lang === 'bn' ? 'জনপ্রিয় ক্যাটাগরি' : 'Popular Categories'}
                </p>
                <div className="flex flex-wrap gap-x-2 gap-y-1 leading-relaxed">
                  {[
                    { id: 'Pizza', labelEn: 'Pizza & Italian', labelBn: 'পিজ্জা' },
                    { id: 'Kabab', labelEn: 'Kabab', labelBn: 'কাবাব' },
                    { id: 'Bangladeshi', labelEn: 'Bangladeshi', labelBn: 'বাংলাদেশি' },
                    { id: 'Chinese & Momos', labelEn: 'Chinese & Momos', labelBn: 'চাইনিজ ও মোমো' },
                    { id: 'Bakery & Cakes', labelEn: 'Bakery', labelBn: 'বেকারি ও কেক' },
                  ].map((cat, idx) => (
                    <React.Fragment key={cat.id}>
                      {idx > 0 && (
                        <span className="text-[#E21B70]/35" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleMegaMenuSelectCuisine(cat.id)}
                        className="hover:text-[#E21B70] hover:underline transition-colors text-left"
                      >
                        {lang === 'bn' ? cat.labelBn : cat.labelEn}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-bold text-[#2E3138] text-[13px]">
                  {lang === 'bn' ? 'ডেলিভারি এলাকা' : 'Service Areas in Dhaka'}
                </p>
                <div className="flex flex-wrap gap-x-2 gap-y-1 leading-relaxed">
                  {FOODRON_PUBLIC_AREA_PRESETS.map((area, idx) => (
                    <React.Fragment key={area.name}>
                      {idx > 0 && (
                        <span className="text-[#E21B70]/35" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleMegaMenuSelectArea(area)}
                        className="hover:text-[#E21B70] hover:underline transition-colors text-left"
                      >
                        {lang === 'bn' ? area.nameBn : area.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Brand Color Footer */}
        <div
          style={{
            background: `linear-gradient(135deg, ${sc.accentColor || '#E21B70'} 0%, #C4135E 55%, #920B43 100%)`,
          }}
          className={`text-white/90 ${
            totalCartItems > 0 && !cartOpen && view.type !== 'tracking' ? 'lg:pb-20' : ''
          }`}
        >
          <div className="h-[2px] w-full bg-gradient-to-r from-white/15 via-white/60 to-white/15" />

          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-12 pb-8 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-9 lg:gap-8 items-start">
              {/* Column 1: Brand, Summary & Socials */}
              <div className="lg:col-span-4 space-y-4">
                <BrandLogo
                  brandPrefix={sc.brandPrefix}
                  brandSuffix={sc.brandSuffix}
                  accentColor={sc.accentColor}
                  logoUrl={sc.brandLogoUrl}
                  variant="footer"
                  tone="brand"
                />
                <p className="leading-relaxed text-white/85 max-w-sm">
                  {lang === 'bn' ? sc.footerDescBn : sc.footerDescEn}
                </p>
                <div className="flex items-center gap-1.5 text-white/90">
                  <MapPin className="w-3.5 h-3.5 text-white shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'ঢাকা সিটি (১৩টি ডেলিভারি এলাকা)'
                      : 'Dhaka City Only (13 Delivery Areas)'}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <a
                    href={buildXProfileUrl(sc.xUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="footer-x-link"
                    aria-label={lang === 'bn' ? 'X (Twitter) পেজ ও আপডেট' : 'X (Twitter) · @MrRH16400648'}
                    title={lang === 'bn' ? 'X (Twitter) · @MrRH16400648' : 'X (Twitter) · @MrRH16400648'}
                    className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white text-white hover:text-[#C4135E] border border-white/25 inline-flex items-center justify-center transition-colors"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  </a>
                  <a
                    href={buildMessengerUrl(sc.messengerUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={lang === 'bn' ? 'Facebook Messenger সাপোর্ট' : 'Facebook Messenger Support'}
                    title={lang === 'bn' ? 'Facebook Messenger সাপোর্ট' : 'Facebook Messenger Support'}
                    className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white text-white hover:text-[#C4135E] border border-white/25 inline-flex items-center justify-center transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <a
                    href={buildWhatsAppSupportUrl(
                      sc.whatsappNumber,
                      lang === 'bn'
                        ? 'আসসালামু আলাইকুম, Foodron BD WhatsApp সাপোর্টে সাহায্য প্রয়োজন।'
                        : 'Hello Foodron BD Support, I need assistance.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`WhatsApp: ${sc.whatsappNumber || '+8801712345678'}`}
                    title={`WhatsApp: ${sc.whatsappNumber || '+8801712345678'}`}
                    className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white text-white hover:text-[#C4135E] border border-white/25 inline-flex items-center justify-center transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Column 2: Quick Explore */}
              <div className="lg:col-span-2 space-y-3">
                <p className="font-bold text-white text-sm">
                  {lang === 'bn' ? 'দ্রুত লিংক' : 'Explore'}
                </p>
                <div className="space-y-2 text-white/85">
                  <button
                    type="button"
                    onClick={() => {
                      switchFulfillmentTab('delivery');
                      setView({ type: 'home' });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {t(lang, 'delivery')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      switchFulfillmentTab('pickup');
                      setView({ type: 'home' });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {t(lang, 'pickup')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      switchFulfillmentTab('shops');
                      setView({ type: 'home' });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {t(lang, 'shops')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setView({ type: 'home' });
                      setOnlyDiscount(true);
                      requestAnimationFrame(() =>
                        scrollToStorefrontSection('all-restaurants-heading')
                      );
                    }}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {lang === 'bn' ? 'চলমান অফার ও ছাড়' : 'Active Deals'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackLookupError(null);
                      setTrackLookupMode('orderId');
                      setEmailTrackModalOpen(true);
                    }}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setView({ type: 'customer' });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {lang === 'bn' ? 'আমার অর্ডার' : 'My Orders'}
                  </button>
                  <button
                    type="button"
                    data-testid="footer-video-guide-btn"
                    onClick={() => {
                      setVideoGuideInitialTab('site');
                      setVideoGuideModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-white hover:underline transition-colors text-left font-semibold"
                  >
                    <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'bn' ? 'ভিডিও গাইড (বাংলা / EN)' : 'Video Guide (EN / বাংলা)'}</span>
                  </button>
                  <PWAInstallButton lang={lang} variant="footer" />
                </div>
              </div>

              {/* Column 3: Partner & Career Portals */}
              <div className="lg:col-span-3 space-y-3">
                <p className="font-bold text-white text-sm">
                  {lang === 'bn' ? 'মার্কেটপ্লেস পোর্টাল' : 'Partner & Careers'}
                </p>
                <div className="space-y-2 text-white/85">
                  <button
                    type="button"
                    onClick={() => openPartnerPortal(true, isShopsMode ? 'shop' : 'restaurant')}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {t(lang, 'partnerCta')}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPartnerPortal(true, 'shop')}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {lang === 'bn' ? 'শপ / দোকান পার্টনার হোন' : 'Become a Shop Partner'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setView({ type: 'rider', onboarding: true });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {t(lang, 'riderCta')}
                  </button>
                  <button
                    type="button"
                    onClick={openAdminOrPromptSignIn}
                    className="block hover:text-white hover:underline transition-colors text-left"
                  >
                    {isPrivilegedAdmin
                      ? t(lang, 'adminCta')
                      : lang === 'bn'
                      ? 'অ্যাডমিন লগইন'
                      : 'Admin Sign In'}
                  </button>
                </div>
              </div>

              {/* Column 4: Live Support Card */}
              <div className="lg:col-span-3">
                <div className="rounded-2xl bg-white/12 border border-white/25 backdrop-blur-xs p-4 space-y-3">
                  <div className="space-y-1">
                    <p className="font-bold text-white text-sm">
                      {lang === 'bn' ? 'যোগাযোগ ও লাইভ সাপোর্ট' : 'Contact & Live Support'}
                    </p>
                    <p className="text-[11px] text-white/80">
                      {lang === 'bn'
                        ? 'দ্রুত অর্ডার সহায়তা ও পার্টনার সাপোর্ট।'
                        : 'Fast order help and partner assistance.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('foodora:open-live-chat'))}
                    className="w-full py-2 px-3.5 rounded-xl bg-white hover:bg-[#FFF0F6] text-[#C4135E] font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {lang === 'bn' ? 'Website Live Chat' : 'Website Live Chat'}
                    </span>
                  </button>
                  <div className="space-y-2 pt-0.5 text-[11px]">
                    <a
                      href={buildWhatsAppSupportUrl(
                        sc.whatsappNumber,
                        lang === 'bn'
                          ? 'আসসালামু আলাইকুম, Foodron BD WhatsApp সাপোর্টে সাহায্য প্রয়োজন।'
                          : 'Hello Foodron BD Support, I need assistance.'
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-white/90 hover:text-white hover:underline transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0 text-white" />
                      <span className="tabular-nums">
                        WhatsApp: {sc.whatsappNumber || '+8801712345678'}
                      </span>
                    </a>
                    <a
                      href={buildMessengerUrl(sc.messengerUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-white/90 hover:text-white hover:underline transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-white" />
                      <span>
                        {lang === 'bn' ? 'Facebook Messenger' : 'Facebook Messenger'}
                      </span>
                    </a>
                  </div>
                  <p className="text-[11px] text-white/75 pt-1 border-t border-white/20">
                    Foodron Rider · Pathao Courier
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Legal, Language & Back-to-Top Bar */}
            <div className="mt-10 pt-6 border-t border-white/20 flex flex-col sm:flex-row items-center justify-between gap-4 sm:pr-44 lg:pr-52 text-[11px] text-white/85">
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1 text-center sm:text-left">
                <span className="text-white font-semibold">{sc.footerCopyright}</span>
                <span aria-hidden="true" className="hidden sm:inline text-white/50">
                  ·
                </span>
                <span>bKash · Nagad · SSLCommerz · Cash on Delivery</span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div
                  role="group"
                  aria-label={lang === 'bn' ? 'ভাষা নির্বাচন' : 'Footer language switcher'}
                  className="inline-flex rounded-lg border border-white/30 p-0.5 bg-white/10"
                >
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                      lang === 'en' ? 'bg-white text-[#C4135E]' : 'text-white/90 hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('bn')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                      lang === 'bn' ? 'bg-white text-[#C4135E]' : 'text-white/90 hover:text-white'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/30 bg-white/15 hover:bg-white/25 text-white font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'উপরে যান' : 'Back to top'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Cart & Checkout Drawer */}
      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cartItems={cartItems}
        restaurant={cartRestaurant}
        allRestaurants={restaurants}
        lang={lang}
        mapsApiKey={mapsApiKey}
        selectedArea={selectedArea}
        customerName={user?.fullName || ''}
        customerEmail={user?.isSandbox ? '' : user?.email || ''}
        paymentGateways={publicGateways}
        deliveryFinancialConfig={deliveryFinancialConfig}
        dhakaZoneCoverage={dhakaZoneCoverage}
        serviceAreas={serviceAreas}
        onUpdateQty={handleUpdateQty}
        onUpdateItemInstructions={handleUpdateCartItemInstructions}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onOrderCreated={(orderId, trackingToken, meta) => {
          setCartOpen(false);
          setLastTrackedOrder({
            orderId,
            trackingToken,
            orderNumber: meta?.orderNumber,
            restaurantName: meta?.restaurantName,
            estimatedMinutes: meta?.estimatedMinutes,
            status: 'pending_confirmation',
            isSandbox: Boolean(user?.isSandbox),
          });
          void playOrderAlertChime('status_update', { dedupKey: `placed_${orderId}` });
          emitLocalRealtimeSignal('order:created', {
            orderId,
            orderNumber: meta?.orderNumber,
            restaurantName: meta?.restaurantName,
            customerUid: user?.uid || '',
          });
          sendRealtimeAnalyticsEvent(
            'order_placed',
            '/tracking',
            meta?.restaurantName || meta?.orderNumber || 'Order'
          );
          setView({ type: 'tracking', orderId, token: trackingToken });
          void loadUserSignals();
          void refreshPublicBanner();
        }}
      />

      {/* Single-Restaurant Cart Conflict Modal */}
      {pendingSwitchItem && (
        <div
          onClick={() => setPendingSwitchItem(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-base text-[#2E3138]">
              {lang === 'bn' ? 'ভিন্ন রেস্টুরেন্টের খাবার যোগ করবেন?' : 'Add item from another restaurant?'}
            </h3>
            <p className="text-xs text-neutral-600">
              {lang === 'bn'
                ? `আপনার কার্টে ইতিমধ্যে ${cartRestaurant?.name || 'পূর্বের রেস্টুরেন্ট'}-এর খাবার রয়েছে। আপনি কি এটি আগের অর্ডারের সাথে যোগ করতে চান নাকি নতুন কার্ট শুরু করবেন?`
                : `Your cart contains items from ${cartRestaurant?.name || 'another restaurant'}. Do you want to add this with your existing order or start a new cart?`}
            </p>
            <div className="space-y-2 pt-1">
              <p className="text-[11px] text-neutral-500 bg-neutral-50 p-2.5 rounded-lg border border-neutral-100 whitespace-pre-line">
                {lang === 'bn'
                  ? '• Keep Existing: পূর্বের খাবার বহাল রেখে নতুন খাবারটিও কার্টে যোগ হবে (আগের অর্ডারের সাথে যুক্ত হবে)।\n• Start New Cart: পূর্বের কার্ট খালি করে শুধুমাত্র নতুন রেস্টুরেন্টের খাবার যোগ হবে।'
                  : '• Keep Existing: Keeps existing items & adds this item too (combined orders).\n• Start New Cart: Clears existing cart & adds only this new item.'}
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingSwitchItem(null)}
                  className="px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-600 hover:bg-neutral-50"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleKeepExistingAndAdd}
                  className="px-3.5 py-2 rounded-xl border border-[#E21B70] bg-[#FFF0F6] text-xs font-semibold text-[#E21B70] hover:bg-[#FFE4EF]"
                >
                  {lang === 'bn' ? 'Keep Existing (আগেরটির সাথে যোগ করুন)' : 'Keep Existing & Add'}
                </button>
                <button
                  type="button"
                  onClick={confirmSwitchRestaurantCart}
                  className="px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold"
                >
                  {lang === 'bn' ? 'নতুন কার্ট (Start New)' : 'Start New Cart'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Location Picker Modal */}
      {locationModalOpen && (
        <div
          data-testid="location-modal-backdrop"
          onClick={() => setLocationModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
        >
          <div
            data-testid="location-modal-panel"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl border border-neutral-100"
          >
            {/* Clean Modal Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base text-[#2E3138] truncate">
                    {t(lang, 'selectAddress')}
                  </h3>
                  <p className="text-[11px] text-neutral-500 truncate">
                    {lang === 'bn'
                      ? 'ঢাকা সিটির ১৩টি এলাকায় এক্সপ্রেস ডেলিভারি চালু আছে'
                      : 'Express delivery available across 13 Dhaka City areas'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close address map"
                onClick={() => setLocationModalOpen(false)}
                className="p-2 rounded-xl text-neutral-500 hover:text-[#2E3138] hover:bg-neutral-100 shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Unified Autocomplete Search Bar */}
            <AddressSearchInput
              lang={lang}
              autoFocus
              showGpsButton
              locatingGps={locatingGps}
              onUseGps={() => handleUseCurrentGps(false)}
              currentCoords={{ lat: selectedArea.lat, lng: selectedArea.lng }}
              onSelectAddress={(picked) => {
                const canonical = matchDhakaOnlyDeliveryArea(picked.shortName || picked.displayName);
                setSelectedArea({
                  name: canonical?.name || picked.shortName,
                  nameBn: canonical?.nameBn || picked.shortNameBn || picked.shortName,
                  lat: picked.lat,
                  lng: picked.lng,
                  displayName: picked.displayName,
                });
                setLocationModalTab('map');
                showToast(
                  canonical
                    ? lang === 'bn'
                      ? `ডেলিভারি এলাকা নির্বাচন হয়েছে: ${canonical.nameBn}`
                      : `Delivery area set: ${canonical.name}`
                    : lang === 'bn'
                    ? 'দ্রষ্টব্য: বর্তমানে শুধুমাত্র ঢাকা সিটির ১৩টি এলাকায় ডেলিভারি দেওয়া হয়'
                    : 'Note: Delivery is currently available inside Dhaka City only (13 areas)'
                );
              }}
            />

            {/* Clean 2-Tab Switcher: Map & Pin vs Service Areas */}
            <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-2">
              <div className="inline-flex items-center rounded-xl bg-neutral-100 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setLocationModalTab('map')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    locationModalTab === 'map'
                      ? 'bg-white text-[#E21B70] shadow-xs'
                      : 'text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  {lang === 'bn' ? 'ম্যাপ ও পিন' : 'Map & Pin'}
                </button>
                <button
                  type="button"
                  onClick={() => setLocationModalTab('zones')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    locationModalTab === 'zones'
                      ? 'bg-white text-[#E21B70] shadow-xs'
                      : 'text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  {lang === 'bn'
                    ? `সার্ভিস এলাকা (${String(FOODRON_PUBLIC_AREA_PRESETS.length).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])}টি)`
                    : `Service Areas (${FOODRON_PUBLIC_AREA_PRESETS.length})`}
                </button>
              </div>
              <span className="text-[11px] font-semibold text-neutral-500">
                {lang === 'bn' ? 'শুধুমাত্র ঢাকা সিটি' : 'Dhaka City Only'}
              </span>
            </div>

            {locationModalTab === 'map' ? (
              <DhakaMapPicker
                mapsApiKey={mapsApiKey}
                lang={lang}
                center={{ lat: selectedArea.lat, lng: selectedArea.lng }}
                markerLabel={lang === 'bn' ? selectedArea.nameBn : selectedArea.name}
                originPoint={
                  locationRouteOrigin
                    ? {
                        lat: locationRouteOrigin.lat,
                        lng: locationRouteOrigin.lng,
                        label:
                          lang === 'bn'
                            ? locationRouteOrigin.nameBn || locationRouteOrigin.name
                            : locationRouteOrigin.name,
                      }
                    : null
                }
                onSwapInteractiveRoute={
                  locationRouteOrigin
                    ? () => {
                        const prevDest = { ...selectedArea };
                        const prevStart = { ...locationRouteOrigin };
                        setSelectedArea({
                          name: prevStart.name,
                          nameBn: prevStart.nameBn,
                          lat: prevStart.lat,
                          lng: prevStart.lng,
                        });
                        setLocationRouteOrigin({
                          name: prevDest.name,
                          nameBn: prevDest.nameBn,
                          lat: prevDest.lat,
                          lng: prevDest.lng,
                        });
                      }
                    : undefined
                }
                onClearInteractiveRoute={() =>
                  setLocationRouteOrigin({
                    name: selectedArea.name,
                    nameBn: selectedArea.nameBn,
                    lat: selectedArea.lat,
                    lng: selectedArea.lng,
                  })
                }
                pinType="user"
                userName={user?.fullName}
                interactive
                enableInteractivePointRoute
                fitMode="nearby"
                showTraffic
                showDirectionsSummary
                nearbyRestaurants={locationModalPins}
                selectedRestaurantId={locationModalSelectedRestId}
                onSelectRestaurantPin={(id) => {
                  setLocationModalSelectedRestId(id);
                }}
                heightClass="h-[290px]"
                onSelectLocation={(c) => {
                  const canonical = matchDhakaOnlyDeliveryArea(c.areaName || c.displayName);
                  const exactPreset = canonical
                    ? FOODRON_PUBLIC_AREA_PRESETS.find(
                        (a) => a.name.toLowerCase() === canonical.name.toLowerCase()
                      )
                    : FOODRON_PUBLIC_AREA_PRESETS.find(
                        (a) => Math.abs(a.lat - c.lat) < 0.012 && Math.abs(a.lng - c.lng) < 0.012
                      );
                  const nextName =
                    exactPreset?.name ||
                    (c.areaName && c.areaName.trim()) ||
                    `Pinned (${c.lat.toFixed(4)}, ${c.lng.toFixed(4)})`;
                  const nextNameBn =
                    exactPreset?.nameBn ||
                    (c.areaName && c.areaName.trim()) ||
                    `পিন করা স্থান (${c.lat.toFixed(4)}, ${c.lng.toFixed(4)})`;
                  setSelectedArea({
                    name: nextName,
                    nameBn: nextNameBn,
                    lat: c.lat,
                    lng: c.lng,
                    displayName: c.displayName,
                  });
                }}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 py-1 max-h-[300px] overflow-y-auto pr-1">
                {FOODRON_PUBLIC_AREA_PRESETS.map((a) => {
                  const isExactPreset =
                    selectedArea.name.toLowerCase().includes(a.name.toLowerCase().split(' ')[0]) ||
                    (Math.abs(a.lat - selectedArea.lat) < 0.006 &&
                      Math.abs(a.lng - selectedArea.lng) < 0.006);
                  const saMatch = serviceAreas.find(
                    (s) => s.name.toLowerCase() === a.name.toLowerCase()
                  );
                  const areaRestCount = restaurants.filter((r) => {
                    const norm = matchDhakaOnlyDeliveryArea(r.area);
                    return norm?.name.toLowerCase() === a.name.toLowerCase();
                  }).length;
                  const isAreaDisabled = saMatch ? !saMatch.isActive : false;
                  return (
                    <button
                      key={a.name}
                      type="button"
                      disabled={isAreaDisabled}
                      onClick={() => {
                        setSelectedArea({
                          ...a,
                          displayName: `${a.name}, Dhaka`,
                        });
                        setLocationModalTab('map');
                      }}
                      className={`px-3.5 py-3 rounded-xl border text-xs font-semibold text-left transition-colors disabled:opacity-50 ${
                        isExactPreset
                          ? 'border-[#E21B70] bg-[#FFF0F6] text-[#E21B70]'
                          : 'border-neutral-200 text-neutral-700 hover:border-[#E21B70]/40 hover:bg-[#FFF9FB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-sm text-[#2E3138] truncate">
                          {lang === 'bn' ? a.nameBn : a.name}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-extrabold shrink-0 tabular-nums">
                          {areaRestCount > 0
                            ? `${areaRestCount} ${lang === 'bn' ? 'টি' : 'spots'}`
                            : lang === 'bn'
                            ? 'ডেলিভারি চালু'
                            : 'Delivery OK'}
                        </span>
                      </div>
                      <span className="block text-[11px] text-neutral-500 mt-1">
                        {isAreaDisabled
                          ? lang === 'bn'
                            ? 'সাময়িকভাবে বন্ধ'
                            : 'Temporarily disabled'
                          : saMatch
                          ? lang === 'bn'
                            ? `ডেলিভারি ৳${saMatch.deliveryFee} · সর্বনিম্ন ৳${saMatch.minOrder}`
                            : `Delivery ৳${saMatch.deliveryFee} · Min ৳${saMatch.minOrder}`
                          : 'Dhaka Active Service Area'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Where Each Restaurant Is Located (Interactive Directory inside Location Modal) */}
            {locationDirectory.entries.length > 0 && (
              <div
                data-testid="location-modal-restaurants-list"
                className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#2E3138]">
                    <Store className="w-3.5 h-3.5 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? `কোথায় কোন রেস্টুরেন্ট (${locationDirectory.entries.length})`
                        : `Where Each Restaurant Is Located (${locationDirectory.entries.length})`}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-neutral-500">
                    {lang === 'bn'
                      ? 'এলাকা বা রেস্টুরেন্টে ট্যাপ করে ম্যাপে অবস্থান দেখুন'
                      : 'Tap any area or restaurant to view its pin on the map'}
                  </span>
                </div>

                {/* Area Quick-Jump Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {locationDirectory.areas.map((grp) => {
                    const isAreaNear =
                      selectedArea.name.toLowerCase() === grp.area.toLowerCase();
                    return (
                      <button
                        key={grp.area}
                        type="button"
                        data-testid={`location-area-chip-${grp.area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                        onClick={() => {
                          const canonical = normalizeFoodronServiceArea(grp.area);
                          const preset = canonical
                            ? FOODRON_PUBLIC_AREA_PRESETS.find(
                                (a) => a.name.toLowerCase() === canonical.name.toLowerCase()
                              )
                            : undefined;
                          setSelectedArea({
                            name: preset?.name || grp.area,
                            nameBn: preset?.nameBn || grp.area,
                            lat: preset?.lat ?? grp.lat,
                            lng: preset?.lng ?? grp.lng,
                            displayName: `${preset?.name || grp.area}, Dhaka`,
                          });
                          if (grp.entries[0]) {
                            setLocationModalSelectedRestId(grp.entries[0].restaurant.id);
                          }
                          setLocationModalTab('map');
                        }}
                        className={`shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                          isAreaNear
                            ? 'bg-[#E21B70] border-[#E21B70] text-white shadow-2xs'
                            : 'bg-white border-neutral-200 text-[#2E3138] hover:border-[#E21B70]'
                        }`}
                      >
                        📍 {grp.area} ({grp.count})
                      </button>
                    );
                  })}
                </div>

                {/* Restaurant Location Cards */}
                <div className="max-h-[168px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {locationDirectory.entries.map((entry) => {
                    const isPinSelected = locationModalSelectedRestId === entry.restaurant.id;
                    return (
                      <div
                        key={entry.restaurant.id}
                        data-testid={`location-modal-rest-${entry.restaurant.id}`}
                        className={`rounded-xl border p-2 flex items-center justify-between gap-2 transition-colors ${
                          isPinSelected
                            ? 'bg-[#FFF0F6] border-[#E21B70]'
                            : 'bg-white border-neutral-200 hover:border-[#E21B70]/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setLocationModalSelectedRestId(entry.restaurant.id);
                            setLocationModalTab('map');
                          }}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <img
                            src={entry.restaurant.logoUrl || entry.restaurant.coverUrl}
                            alt={entry.restaurant.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-lg object-cover border border-neutral-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#2E3138] truncate">
                              {lang === 'bn' ? entry.restaurant.nameBn : entry.restaurant.name}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold flex-wrap">
                              <span className="text-[#E21B70] font-bold truncate max-w-[95px]">
                                📍 {entry.restaurant.area}
                              </span>
                              <span className="text-neutral-500 tabular-nums">
                                · {entry.locationEval.distanceKm.toFixed(1)} {lang === 'bn' ? 'কিমি' : 'km'}
                              </span>
                              <span
                                className={
                                  entry.locationEval.availabilityStatus === 'available'
                                    ? 'text-emerald-700 font-bold'
                                    : entry.locationEval.availabilityStatus === 'outside_zone'
                                    ? 'text-amber-700 font-bold'
                                    : 'text-neutral-500'
                                }
                              >
                                {entry.locationEval.availabilityStatus === 'available'
                                  ? lang === 'bn'
                                    ? '· চালু'
                                    : '· Open'
                                  : entry.locationEval.availabilityStatus === 'outside_zone'
                                  ? lang === 'bn'
                                    ? '· দূরে'
                                    : '· Far'
                                  : lang === 'bn'
                                  ? '· বন্ধ'
                                  : '· Closed'}
                              </span>
                              {entry.offerBadge.hasOffer && entry.offerBadge.badgeShortText && (
                                <span className="px-1 py-0.5 rounded bg-amber-300 text-[#1F2937] font-extrabold leading-none">
                                  {entry.offerBadge.badgeShortText}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomerLocationActive(true);
                            setLocationModalOpen(false);
                            openRestaurant(entry.restaurant.slug);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-[10px] font-bold shrink-0 transition-colors"
                        >
                          {lang === 'bn' ? 'মেনু' : 'Menu'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Selected Location Summary + Confirm Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-neutral-100">
              <div
                data-testid="selected-map-location-summary"
                className="min-w-0 flex items-center gap-2.5 text-xs"
              >
                <span className="w-8 h-8 rounded-xl bg-[#FFF0F6] border border-[#E21B70]/20 text-[#E21B70] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-[#2E3138] truncate">
                    {lang === 'bn' ? selectedArea.nameBn : selectedArea.name}
                  </p>
                  <p className="text-[11px] text-neutral-500 truncate">
                    {selectedArea.displayName || `${selectedArea.lat.toFixed(4)}, ${selectedArea.lng.toFixed(4)}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCustomerLocationActive(true);
                  saveRecentAddress({
                    shortName: selectedArea.name,
                    shortNameBn: selectedArea.nameBn,
                    displayName: selectedArea.displayName || `${selectedArea.name}, Bangladesh`,
                    lat: selectedArea.lat,
                    lng: selectedArea.lng,
                  });
                  setLocationModalOpen(false);
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors shadow-xs"
              >
                {lang === 'bn' ? 'লোকেশন নিশ্চিত করুন' : 'Confirm Delivery Zone'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auth & Workspace Role Switcher Modal */}
      {authModalOpen && (
        <div
          onClick={() => {
            clearError();
            clearGoogleRedirectUrl();
            setPendingAdminRedirect(false);
            setShowAdminPinBox(false);
            setAdminPinInput('');
            setAuthModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <BrandLogo
                brandPrefix={sc.brandPrefix}
                brandSuffix={sc.brandSuffix}
                accentColor={sc.accentColor}
                logoUrl={sc.brandLogoUrl}
                variant="modal"
                subtitle={lang === 'bn' ? 'অ্যাকাউন্ট ও রোল পোর্টাল' : 'Account & Role Workspaces'}
              />
              <button
                type="button"
                aria-label="Close auth modal"
                onClick={() => {
                  clearError();
                  clearGoogleRedirectUrl();
                  setPendingAdminRedirect(false);
                  setShowAdminPinBox(false);
                  setAdminPinInput('');
                  setAuthModalOpen(false);
                }}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isPrivilegedAdmin && (showAdminPinBox || pendingAdminRedirect) && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!adminPinInput.trim()) return;
                  clearError();
                  setAuthSubmitting(true);
                  try {
                    await unlockAdminWithPin(
                      adminPinInput.trim(),
                      adminPinEmail.trim() || 'raqkibrony@gmail.com'
                    );
                    setAdminPinInput('');
                    setShowAdminPinBox(false);
                    setPendingAdminRedirect(false);
                    setAuthModalOpen(false);
                    setView({ type: 'admin' });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    showToast(
                      lang === 'bn'
                        ? 'সুপার অ্যাডমিন প্যানেল আনলক হয়েছে'
                        : 'Super Admin Panel unlocked'
                    );
                  } catch {
                    // error banner shown in AuthContext
                  } finally {
                    setAuthSubmitting(false);
                  }
                }}
                className="p-3.5 rounded-xl bg-[#FFF0F6] border border-[#E21B70]/30 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#2E3138]">
                    <KeyRound className="w-4 h-4 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? 'অ্যাডমিন প্যানেল PIN আনলক'
                        : 'Admin Panel PIN Unlock'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminPinBox(false);
                      setPendingAdminRedirect(false);
                    }}
                    className="text-[11px] font-semibold text-neutral-500 hover:text-[#2E3138]"
                  >
                    {lang === 'bn' ? 'বন্ধ করুন' : 'Hide'}
                  </button>
                </div>
                <p className="text-[11px] text-neutral-600 leading-relaxed">
                  {lang === 'bn'
                    ? 'অ্যাডমিন ইমেইল ও PIN দিয়ে সরাসরি সুপার অ্যাডমিন প্যানেল আনলক করুন।'
                    : 'Enter your Admin Email & PIN to unlock the Super Admin Panel directly.'}
                </p>
                <div className="space-y-2">
                  <input
                    type="email"
                    required
                    value={adminPinEmail}
                    onChange={(e) => setAdminPinEmail(e.target.value)}
                    placeholder="raqkibrony@gmail.com"
                    aria-label="Admin Email"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      required
                      minLength={4}
                      maxLength={16}
                      value={adminPinInput}
                      onChange={(e) => setAdminPinInput(e.target.value)}
                      placeholder={lang === 'bn' ? 'অ্যাডমিন PIN লিখুন' : 'Enter Admin PIN'}
                      aria-label="Admin PIN"
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] tracking-widest focus:outline-none focus:border-[#E21B70]"
                    />
                    <button
                      type="submit"
                      disabled={authSubmitting || adminPinInput.trim().length < 4}
                      className="px-4 py-2 rounded-lg bg-[#2E3138] hover:bg-black disabled:opacity-50 text-white text-xs font-bold shrink-0 transition-colors"
                    >
                      {authSubmitting
                        ? '...'
                        : lang === 'bn'
                        ? 'আনলক'
                        : 'Unlock'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {authError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{authError}</span>
              </div>
            )}

            {user && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-[#2E3138] truncate">{user.fullName}</p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          user.isSandbox
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {user.isSandbox ? 'Sandbox' : 'Account'}
                      </span>
                    </div>
                    <p className="text-neutral-500 truncate mt-0.5">
                      {user.email} · <span className="uppercase font-semibold">{user.role}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      setFavoriteIds([]);
                      setNotifications([]);
                      setLastTrackedOrder(null);
                      showToast(lang === 'bn' ? 'সাইন আউট সম্পন্ন হয়েছে' : 'Signed out');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-neutral-300 hover:border-red-400 hover:text-red-600 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
                  </button>
                </div>

                {/* User Profile Sound Preference Setting */}
                <div className="p-3 rounded-xl bg-white border border-neutral-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        orderSoundEnabled
                          ? 'bg-[#FFF0F6] text-[#E21B70]'
                          : 'bg-neutral-100 text-neutral-500'
                      }`}
                    >
                      {orderSoundEnabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#2E3138]">
                        {lang === 'bn' ? 'অর্ডার অ্যালার্ট সাউন্ড' : 'Order Alert Sound'}
                      </p>
                      <p className="text-[11px] text-neutral-500 leading-snug">
                        {orderSoundEnabled
                          ? lang === 'bn'
                            ? 'নতুন অর্ডার এলে নোটিফিকেশন সাউন্ড বাজবে'
                            : 'Chime plays when new orders arrive'
                          : lang === 'bn'
                          ? 'অর্ডার নোটিফিকেশন সাউন্ড মিউট করা আছে'
                          : 'Order notification sound is muted'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playOrderAlertChime('new_order', { force: true });
                        showToast(
                          lang === 'bn'
                            ? 'অর্ডার নোটিফিকেশন সাউন্ড প্রিভিউ বাজানো হয়েছে'
                            : 'Played new order chime preview'
                        );
                      }}
                      aria-label={
                        lang === 'bn' ? 'অর্ডার সাউন্ড টেস্ট করুন' : 'Test order alert sound'
                      }
                      className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] hover:text-[#E21B70] text-[11px] font-semibold text-neutral-700 transition-colors"
                    >
                      {lang === 'bn' ? 'টেস্ট' : 'Test'}
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={orderSoundEnabled}
                      data-testid="profile-order-sound-toggle"
                      aria-label={
                        lang === 'bn'
                          ? 'অর্ডার অ্যালার্ট সাউন্ড চালু বা বন্ধ করুন'
                          : 'Toggle order alert sound'
                      }
                      onClick={() => {
                        const next = !orderSoundEnabled;
                        setOrderSoundEnabled(next);
                        if (next) {
                          playOrderAlertChime('new_order', { force: true });
                        }
                        showToast(
                          next
                            ? lang === 'bn'
                              ? 'অর্ডার অ্যালার্ট সাউন্ড চালু করা হয়েছে'
                              : 'Order alert sound enabled'
                            : lang === 'bn'
                            ? 'অর্ডার অ্যালার্ট সাউন্ড বন্ধ করা হয়েছে'
                            : 'Order alert sound muted'
                        );
                      }}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#E21B70]/40 ${
                        orderSoundEnabled ? 'bg-[#E21B70]' : 'bg-neutral-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                          orderSoundEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isPrivilegedAdmin && (
              <button
                type="button"
                onClick={() => {
                  setPendingAdminRedirect(false);
                  setAuthModalOpen(false);
                  setView({ type: 'admin' });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Shield className="w-4 h-4 text-[#E21B70]" />
                <span>
                  {lang === 'bn'
                    ? 'সুপার অ্যাডমিন ও ফ্রন্টএন্ড কন্ট্রোল প্যানেল খুলুন'
                    : 'Open Super Admin & Frontend Control'}
                </span>
              </button>
            )}

            {/* Prominent Sign in with Google */}
            <button
              type="button"
              disabled={authSubmitting}
              onClick={async () => {
                setAuthSubmitting(true);
                try {
                  const ok = await signInWithGoogle();
                  if (ok) {
                    setAuthModalOpen(false);
                    showToast(lang === 'bn' ? 'Google লগইন সম্পন্ন' : 'Signed in with Google');
                  }
                } finally {
                  setAuthSubmitting(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-white border border-neutral-300 hover:border-[#E21B70] hover:bg-[#FFF9FB] disabled:opacity-60 text-xs font-bold text-[#2E3138] inline-flex items-center justify-center gap-2.5 shadow-xs transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>
                {lang === 'bn'
                  ? 'Google দিয়ে সাইন আপ / সাইন ইন করুন'
                  : 'Sign up / Sign in with Google'}
              </span>
            </button>
            <p className="text-[11px] text-center text-neutral-500">
              {lang === 'bn'
                ? 'সরাসরি অ্যাকাউন্ট তৈরি করতে নিচের "নতুন অ্যাকাউন্ট" ট্যাবটি ব্যবহার করুন'
                : 'To create an account instantly, click "Create Account" below'}
            </p>

            {googleRedirectUrl && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                <p className="leading-relaxed">
                  {lang === 'bn'
                    ? 'প্রিভিউ ফ্রেমের ভেতরে Google লগইন ব্লক হতে পারে। নিচের বাটনে ক্লিক করে নতুন ট্যাবে Supabase Google লগইন সম্পন্ন করুন:'
                    : 'Preview frames restrict Google login directly inside an iframe. Click below to complete Supabase Google Sign-In in a browser tab:'}
                </p>
                <a
                  href={googleRedirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-full py-2 px-3 rounded-lg bg-[#2E3138] hover:bg-black text-white font-bold transition-colors"
                >
                  {lang === 'bn'
                    ? 'নতুন ট্যাবে Google লগইন খুলুন'
                    : 'Open Google Sign-In in New Tab'}
                </a>
              </div>
            )}

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-neutral-200" />
              <span className="shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                {lang === 'bn' ? 'অথবা ইমেইল ও পাসওয়ার্ড দিয়ে' : 'or continue with email & password'}
              </span>
              <div className="flex-grow border-t border-neutral-200" />
            </div>

            {/* Email & Password Sign-In / Create Account / Forgot Password */}
            <div className="rounded-xl border border-neutral-200 p-4 space-y-3 bg-[#FAFAFB]">
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-neutral-200/70">
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setResetInfo(null);
                    setResetStep('request');
                    setAuthMode('login');
                  }}
                  className={`py-1.5 rounded-md text-xs font-bold transition-colors ${
                    authMode === 'login'
                      ? 'bg-white text-[#2E3138] shadow-xs'
                      : 'text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  {lang === 'bn' ? 'সাইন ইন' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setResetInfo(null);
                    setResetStep('request');
                    setAuthMode('register');
                  }}
                  className={`py-1.5 rounded-md text-xs font-bold transition-colors ${
                    authMode === 'register'
                      ? 'bg-white text-[#2E3138] shadow-xs'
                      : 'text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  {lang === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Create Account'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setResetInfo(null);
                    setResetStep('request');
                    setResetCode('');
                    setResetNewPassword('');
                    setResetConfirmPassword('');
                    setAuthMode('forgot');
                  }}
                  className={`py-1.5 rounded-md text-xs font-bold transition-colors ${
                    authMode === 'forgot'
                      ? 'bg-white text-[#2E3138] shadow-xs'
                      : 'text-neutral-600 hover:text-[#2E3138]'
                  }`}
                >
                  {lang === 'bn' ? 'পাসওয়ার্ড রিসেট' : 'Forgot Password'}
                </button>
              </div>

              {authMode === 'forgot' ? (
                resetStep === 'request' ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      clearError();
                      setResetInfo(null);
                      setAuthSubmitting(true);
                      try {
                        const res = await requestPasswordReset(authEmail);
                        setResetInfo({
                          message: res.message,
                          previewCode: res.previewCode,
                          isAdminAccount: res.isAdminAccount,
                        });
                        if (res.previewCode) {
                          setResetCode(res.previewCode);
                        }
                        setResetStep('confirm');
                      } catch {
                        // error shown via AuthContext
                      } finally {
                        setAuthSubmitting(false);
                      }
                    }}
                    className="space-y-2.5"
                  >
                    <p className="text-[11px] text-neutral-600 leading-relaxed">
                      {lang === 'bn'
                        ? 'আপনার রেজিস্টার্ড ইমেইল লিখুন। ভেরিফিকেশন কোড ব্যবহার করে নতুন পাসওয়ার্ড সেট করতে পারবেন।'
                        : 'Enter your registered email address to receive a password reset verification code.'}
                    </p>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-neutral-600">
                        {lang === 'bn' ? 'ইমেইল' : 'Email Address'}
                      </span>
                      <div className="mt-1 relative">
                        <Mail className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                        />
                      </div>
                    </label>
                    <button
                      type="submit"
                      disabled={authSubmitting}
                      className="w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-bold transition-colors"
                    >
                      {authSubmitting
                        ? lang === 'bn'
                          ? 'অপেক্ষা করুন...'
                          : 'Sending...'
                        : lang === 'bn'
                        ? 'রিসেট কোড পাঠান'
                        : 'Send Reset Code'}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      clearError();
                      if (resetNewPassword !== resetConfirmPassword) {
                        setResetInfo({
                          ...(resetInfo || { message: '' }),
                          message:
                            lang === 'bn'
                              ? 'দুটি পাসওয়ার্ড মিলছে না।'
                              : 'Passwords do not match. Please re-enter.',
                        });
                        return;
                      }
                      setAuthSubmitting(true);
                      try {
                        const signedUser = await confirmPasswordReset(
                          authEmail,
                          resetCode,
                          resetNewPassword
                        );
                        setResetCode('');
                        setResetNewPassword('');
                        setResetConfirmPassword('');
                        setResetInfo(null);
                        setResetStep('request');
                        setAuthMode('login');
                        setAuthModalOpen(false);
                        if (signedUser.role === 'super_admin' || signedUser.role === 'admin') {
                          setView({ type: 'admin' });
                        } else if (signedUser.role === 'restaurant_owner') {
                          setView({ type: 'vendor' });
                        } else if (signedUser.role === 'rider') {
                          setView({ type: 'rider' });
                        }
                        showToast(
                          lang === 'bn'
                            ? 'পাসওয়ার্ড পরিবর্তন ও লগইন সম্পন্ন হয়েছে'
                            : 'Password updated & signed in'
                        );
                      } catch {
                        // error shown via AuthContext
                      } finally {
                        setAuthSubmitting(false);
                      }
                    }}
                    className="space-y-2.5"
                  >
                    {resetInfo && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 space-y-1">
                        <p>{resetInfo.message}</p>
                        {resetInfo.previewCode && (
                          <p className="font-bold">
                            {lang === 'bn' ? 'রিসেট কোড:' : 'Reset Code:'}{' '}
                            <span className="font-mono tracking-widest text-sm text-[#E21B70]">
                              {resetInfo.previewCode}
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                    <label className="block">
                      <span className="text-[11px] font-semibold text-neutral-600">
                        {resetInfo?.isAdminAccount
                          ? lang === 'bn'
                            ? 'অ্যাডমিন PIN লিখুন'
                            : 'Admin PIN (Verification)'
                          : lang === 'bn'
                          ? '৬ সংখ্যার রিসেট কোড'
                          : '6-Digit Reset Code'}
                      </span>
                      <input
                        type={resetInfo?.isAdminAccount ? 'password' : 'text'}
                        inputMode="numeric"
                        required
                        minLength={4}
                        maxLength={16}
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder={resetInfo?.isAdminAccount ? 'Enter Admin PIN' : '6-digit code'}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] tracking-widest focus:outline-none focus:border-[#E21B70]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-neutral-600">
                        {lang === 'bn' ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'New Password (min 6 chars)'}
                      </span>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder="••••••"
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-neutral-600">
                        {lang === 'bn' ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
                      </span>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        placeholder="••••••"
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                      />
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          clearError();
                          setResetStep('request');
                        }}
                        className="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
                      >
                        {lang === 'bn' ? 'পিছনে' : 'Back'}
                      </button>
                      <button
                        type="submit"
                        disabled={authSubmitting}
                        className="flex-1 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-bold transition-colors"
                      >
                        {authSubmitting
                          ? lang === 'bn'
                            ? 'আপডেট হচ্ছে...'
                            : 'Updating...'
                          : lang === 'bn'
                          ? 'পাসওয়ার্ড আপডেট করুন'
                          : 'Reset Password & Sign In'}
                      </button>
                    </div>
                  </form>
                )
              ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  clearError();
                  setAuthSubmitting(true);
                  try {
                    const signedUser =
                      authMode === 'register'
                        ? await registerWithEmail(authFullName, authEmail, authPassword, authRole)
                        : await signInWithEmail(authEmail, authPassword);
                    setAuthPassword('');
                    setAuthModalOpen(false);
                    if (signedUser.role === 'super_admin' || signedUser.role === 'admin') {
                      setView({ type: 'admin' });
                    } else if (signedUser.role === 'restaurant_owner') {
                      setView({
                        type: 'vendor',
                        onboarding: authMode === 'register',
                        initialStoreType: pendingVendorStoreType,
                      });
                    } else if (signedUser.role === 'rider') {
                      setView({ type: 'rider' });
                    }
                    showToast(
                      lang === 'bn'
                        ? `স্বাগতম, ${signedUser.fullName}`
                        : `Signed in as ${signedUser.fullName}`
                    );
                  } catch {
                    // error banner is populated in AuthContext
                  } finally {
                    setAuthSubmitting(false);
                  }
                }}
                className="space-y-2.5"
              >
                {authMode === 'register' && (
                  <>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-neutral-600 block">
                        {lang === 'bn' ? 'অ্যাকাউন্টের ধরন নির্বাচন করুন' : 'Select Account Type'}
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {(
                          [
                            {
                              id: 'customer' as PartnerAccountChoice,
                              label: lang === 'bn' ? 'কাস্টমার' : 'Customer',
                              testId: 'auth-role-customer',
                            },
                            {
                              id: 'restaurant' as PartnerAccountChoice,
                              label: lang === 'bn' ? 'রেস্টুরেন্ট' : 'Restaurant',
                              testId: 'auth-role-restaurant',
                            },
                            {
                              id: 'shop' as PartnerAccountChoice,
                              label: lang === 'bn' ? 'শপ / দোকান' : 'Shop Partner',
                              testId: 'auth-role-shop',
                            },
                            {
                              id: 'rider' as PartnerAccountChoice,
                              label: lang === 'bn' ? 'রাইডার' : 'Rider',
                              testId: 'auth-role-rider',
                            },
                          ]
                        ).map((opt) => {
                          const isSelected =
                            opt.id === 'shop'
                              ? authRole === 'restaurant_owner' && pendingVendorStoreType === 'shop'
                              : opt.id === 'restaurant'
                              ? authRole === 'restaurant_owner' && pendingVendorStoreType === 'restaurant'
                              : authRole === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={opt.testId}
                              aria-pressed={isSelected}
                              onClick={() => {
                                const cfg = resolveAccountChoiceConfig(opt.id);
                                setAuthRole(cfg.role);
                                if (cfg.storeType) {
                                  setPendingVendorStoreType(cfg.storeType);
                                  setPendingVendorRedirect(true);
                                } else {
                                  setPendingVendorRedirect(false);
                                }
                              }}
                              className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-colors ${
                                isSelected
                                  ? 'bg-[#FFF0F6] border-[#E21B70] text-[#E21B70]'
                                  : 'bg-white border-neutral-200 text-neutral-600 hover:border-neutral-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      {authRole === 'restaurant_owner' && (
                        <p className="text-[11px] text-[#E21B70] bg-[#FFF0F6] border border-[#E21B70]/25 rounded-lg px-2.5 py-1.5 font-medium">
                          {pendingVendorStoreType === 'shop'
                            ? lang === 'bn'
                              ? 'অ্যাকাউন্ট তৈরি হলেই ৩টি সহজ ধাপে আপনার শপ / দোকান (সুপারশপ, কাঁচাবাজার, ফার্মেসি) সেটআপ করতে পারবেন।'
                              : 'Next step after Sign Up: complete your easy 3-step Shop / Grocery / Pharmacy onboarding.'
                            : lang === 'bn'
                            ? 'অ্যাকাউন্ট তৈরি হলেই আপনার রেস্টুরেন্ট তথ্য ও মেনু যুক্ত করতে পারবেন।'
                            : 'Next step after Sign Up: complete your 3-step Restaurant partner setup.'}
                        </p>
                      )}
                      {authRole === 'restaurant_owner' &&
                        pendingVendorStoreType !== 'shop' &&
                        VENDOR_ONBOARDING_GUIDE.guideVideo && (
                          <PartnerVideoGuideCard
                            video={VENDOR_ONBOARDING_GUIDE.guideVideo}
                            appLang={lang}
                            variant="compact"
                            testId="auth-vendor-video-guide"
                          />
                        )}
                      {authRole === 'rider' && RIDER_ONBOARDING_GUIDE.guideVideo && (
                        <PartnerVideoGuideCard
                          video={RIDER_ONBOARDING_GUIDE.guideVideo}
                          appLang={lang}
                          variant="compact"
                          testId="auth-rider-video-guide"
                        />
                      )}
                    </div>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-neutral-600">
                        {lang === 'bn' ? 'পুরো নাম' : 'Full Name'}
                      </span>
                      <div className="mt-1 relative">
                        <User className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={authFullName}
                          onChange={(e) => setAuthFullName(e.target.value)}
                          placeholder={lang === 'bn' ? 'আপনার নাম' : 'e.g. Rakib Hasan'}
                          className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                        />
                      </div>
                    </label>
                  </>
                )}

                <label className="block">
                  <span className="text-[11px] font-semibold text-neutral-600">
                    {lang === 'bn' ? 'ইমেইল' : 'Email Address'}
                  </span>
                  <div className="mt-1 relative">
                    <Mail className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                    />
                  </div>
                </label>

                <label className="block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-neutral-600">
                      {lang === 'bn' ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Password (min 6 characters)'}
                    </span>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          clearError();
                          setResetInfo(null);
                          setResetStep('request');
                          setAuthMode('forgot');
                        }}
                        className="text-[11px] font-bold text-[#E21B70] hover:underline"
                      >
                        {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot Password?'}
                      </button>
                    )}
                  </div>
                  <div className="mt-1 relative">
                    <Lock className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs text-[#2E3138] focus:outline-none focus:border-[#E21B70]"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {authMode === 'register' ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>
                    {authSubmitting
                      ? lang === 'bn'
                        ? 'অপেক্ষা করুন...'
                        : 'Please wait...'
                      : authMode === 'register'
                      ? lang === 'bn'
                        ? 'অ্যাকাউন্ট তৈরি করুন'
                        : 'Create Account'
                      : lang === 'bn'
                      ? 'সাইন ইন করুন'
                      : 'Sign In with Email'}
                  </span>
                </button>
              </form>
              )}
            </div>

            <div className="pt-2 border-t border-neutral-100 space-y-2">
              <p className="text-[11px] font-bold uppercase text-neutral-500">
                {lang === 'bn' ? 'টেস্ট / ডেমো অ্যাকাউন্ট (ঐচ্ছিক)' : 'Optional Demo Sandbox Accounts'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  data-testid="sandbox-customer-btn"
                  onClick={() => handleSwitchWorkspace('customer', { type: 'customer' })}
                  className="p-2.5 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-left font-semibold transition-colors"
                >
                  <User className="w-4 h-4 text-[#E21B70] mb-1" />
                  <span className="block text-[#2E3138]">
                    {lang === 'bn' ? 'ডেমো কাস্টমার' : 'Demo Customer'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="sandbox-vendor-btn"
                  onClick={() =>
                    handleSwitchWorkspace('restaurant_owner', {
                      type: 'vendor',
                      onboarding: false,
                      initialStoreType: 'restaurant',
                    })
                  }
                  className="p-2.5 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-left font-semibold transition-colors"
                >
                  <Store className="w-4 h-4 text-[#E21B70] mb-1" />
                  <span className="block text-[#2E3138]">
                    {lang === 'bn' ? 'ডেমো রেস্টুরেন্ট' : 'Demo Vendor'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="sandbox-shop-partner-btn"
                  onClick={() =>
                    handleSwitchWorkspace('shop_partner', {
                      type: 'vendor',
                      onboarding: false,
                      initialStoreType: 'shop',
                    })
                  }
                  className="p-2.5 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-left font-semibold transition-colors"
                >
                  <ShoppingBag className="w-4 h-4 text-[#E21B70] mb-1" />
                  <span className="block text-[#2E3138]">
                    {lang === 'bn' ? 'ডেমো শপ পার্টনার' : 'Demo Shop Partner'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="sandbox-rider-btn"
                  onClick={() => handleSwitchWorkspace('rider', { type: 'rider' })}
                  className="p-2.5 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-left font-semibold transition-colors"
                >
                  <Bike className="w-4 h-4 text-[#E21B70] mb-1" />
                  <span className="block text-[#2E3138]">
                    {lang === 'bn' ? 'ডেমো রাইডার' : 'Demo Rider'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="sandbox-admin-pin-btn"
                  onClick={() => {
                    if (isPrivilegedAdmin) {
                      setAuthModalOpen(false);
                      setView({ type: 'admin' });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                      clearError();
                      setPendingAdminRedirect(true);
                      setShowAdminPinBox(true);
                    }
                  }}
                  className="p-2.5 rounded-xl border border-[#E21B70]/40 bg-[#FFF9FB] hover:border-[#E21B70] text-left font-semibold text-[#2E3138] col-span-2 sm:col-span-2 transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-[#E21B70] mb-1" />
                  <span className="block">Admin PIN</span>
                </button>
              </div>
              <p className="text-[11px] text-neutral-400">
                {lang === 'bn'
                  ? 'অ্যাডমিন প্যানেল খুলতে Admin PIN বা অনুমোদিত অ্যাডমিন অ্যাকাউন্ট ব্যবহার করুন।'
                  : 'Admin & Super Admin control requires Admin PIN or verified Admin sign-in.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Supabase Email Recovery Set New Password Modal */}
      {passwordRecoveryPending && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSupaRecoverySaving(true);
              try {
                await completeSupabasePasswordRecovery(supaRecoveryPassword);
                setSupaRecoveryPassword('');
                showToast(
                  lang === 'bn' ? 'নতুন পাসওয়ার্ড সেট হয়েছে' : 'New password saved'
                );
              } finally {
                setSupaRecoverySaving(false);
              }
            }}
            className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#2E3138]">
                {lang === 'bn' ? 'নতুন পাসওয়ার্ড সেট করুন' : 'Set New Password'}
              </h3>
              <button
                type="button"
                onClick={dismissPasswordRecovery}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-xs">
              <span className="font-semibold text-neutral-700">New Password (min 6 characters)</span>
              <input
                type="password"
                required
                minLength={6}
                value={supaRecoveryPassword}
                onChange={(e) => setSupaRecoveryPassword(e.target.value)}
                placeholder="••••••"
                className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300"
              />
            </label>
            <button
              type="submit"
              disabled={supaRecoverySaving}
              className="w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
            >
              {supaRecoverySaving ? 'Saving...' : 'Save New Password'}
            </button>
          </form>
        </div>
      )}

      {/* Order ID & Email Order Tracking Lookup Modal */}
      {emailTrackModalOpen && (
        <div
          onClick={() => setEmailTrackModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setTrackLookupLoading(true);
              setTrackLookupError(null);
              try {
                let res: {
                  order: {
                    id: number;
                    orderNumber: string;
                    trackingToken?: string;
                    restaurantName?: string;
                    estimatedMinutes?: number;
                    status?: string;
                  };
                };
                if (trackLookupMode === 'orderId') {
                  const cleanOrderId = trackOrderNumInput.trim().replace(/^#/, '');
                  if (!cleanOrderId) {
                    throw new Error(
                      lang === 'bn'
                        ? 'অর্ডার আইডি লিখুন (যেমন: FD-1001)'
                        : 'Please enter a FOODRON Order ID (e.g. FD-1001)'
                    );
                  }
                  res = await apiFetch(
                    `/api/orders/track-by-id?orderId=${encodeURIComponent(cleanOrderId)}`
                  );
                } else {
                  const params = new URLSearchParams({
                    email: trackEmailInput.trim(),
                  });
                  if (trackOrderNumInput.trim()) {
                    params.set('orderNumber', trackOrderNumInput.trim());
                  }
                  res = await apiFetch(`/api/orders/track-by-email?${params.toString()}`);
                }
                setLastTrackedOrder({
                  orderId: res.order.id,
                  trackingToken: res.order.trackingToken,
                  orderNumber: res.order.orderNumber,
                  restaurantName: res.order.restaurantName,
                  estimatedMinutes: res.order.estimatedMinutes,
                  status: res.order.status,
                });
                setEmailTrackModalOpen(false);
                setView({
                  type: 'tracking',
                  orderId: res.order.id,
                  token: res.order.trackingToken,
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              } catch (err: unknown) {
                setTrackLookupError(
                  err instanceof Error
                    ? err.message
                    : lang === 'bn'
                    ? 'কোনো অর্ডার পাওয়া যায়নি'
                    : 'No matching order found'
                );
              } finally {
                setTrackLookupLoading(false);
              }
            }}
            className="bg-white rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0">
                  <Bike className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#2E3138]">
                    {lang === 'bn' ? 'অর্ডার স্ট্যাটাস ট্র্যাক করুন' : 'Track Your FOODRON Order'}
                  </h3>
                  <p className="text-[11px] text-neutral-500">
                    {lang === 'bn'
                      ? 'লগইন ছাড়াই অর্ডার আইডি (যেমন FD-1001) দিয়ে লাইভ স্ট্যাটাস দেখুন'
                      : 'Check live order status & updates by Order ID (e.g. FD-1001)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmailTrackModalOpen(false)}
                aria-label="Close Track Order modal"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100 text-xs font-bold">
              <button
                type="button"
                data-testid="track-mode-orderid-btn"
                onClick={() => {
                  setTrackLookupError(null);
                  setTrackLookupMode('orderId');
                }}
                className={`py-2 rounded-lg transition-colors ${
                  trackLookupMode === 'orderId'
                    ? 'bg-white text-[#E21B70] shadow-xs'
                    : 'text-neutral-600 hover:text-[#2E3138]'
                }`}
              >
                {lang === 'bn' ? 'অর্ডার আইডি' : 'By Order ID'}
              </button>
              <button
                type="button"
                data-testid="track-mode-email-btn"
                onClick={() => {
                  setTrackLookupError(null);
                  setTrackLookupMode('email');
                }}
                className={`py-2 rounded-lg transition-colors ${
                  trackLookupMode === 'email'
                    ? 'bg-white text-[#E21B70] shadow-xs'
                    : 'text-neutral-600 hover:text-[#2E3138]'
                }`}
              >
                {lang === 'bn' ? 'ইমেইল + আইডি' : 'By Email'}
              </button>
            </div>

            {lastTrackedOrder && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-900 truncate">
                    {lastTrackedOrder.orderNumber || `Order #${lastTrackedOrder.orderId}`}
                  </p>
                  <p className="text-[11px] text-emerald-700 truncate">
                    {lastTrackedOrder.restaurantName || 'Active Foodron Order'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEmailTrackModalOpen(false);
                    setView({
                      type: 'tracking',
                      orderId: lastTrackedOrder.orderId,
                      token: lastTrackedOrder.trackingToken,
                    });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                >
                  {lang === 'bn' ? 'লাইভ দেখুন' : 'Track Live'}
                </button>
              </div>
            )}

            {trackLookupError && (
              <div
                role="alert"
                className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700"
              >
                {trackLookupError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              {trackLookupMode === 'email' && (
                <label className="block">
                  <span className="font-semibold text-neutral-700">
                    {lang === 'bn' ? 'গ্রাহকের ইমেইল *' : 'Customer Email *'}
                  </span>
                  <input
                    type="email"
                    required
                    value={trackEmailInput}
                    onChange={(e) => setTrackEmailInput(e.target.value)}
                    placeholder="customer@example.com"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#E21B70]"
                  />
                </label>
              )}

              <label className="block">
                {(() => {
                  const signedInMatches =
                    trackLookupMode === 'email' &&
                    Boolean(user) &&
                    (user?.role === 'admin' ||
                      user?.role === 'super_admin' ||
                      (Boolean(user?.email) &&
                        user?.email?.trim().toLowerCase() === trackEmailInput.trim().toLowerCase()));
                  return (
                    <>
                      <span className="font-semibold text-neutral-700">
                        {trackLookupMode === 'orderId'
                          ? lang === 'bn'
                            ? 'অর্ডার আইডি * (যেমন: FD-1001)'
                            : 'Order ID * (e.g. FD-1001)'
                          : signedInMatches
                          ? lang === 'bn'
                            ? 'অর্ডার নম্বর (ঐচ্ছিক)'
                            : 'Order Number (Optional)'
                          : lang === 'bn'
                          ? 'অর্ডার নম্বর * (নিরাপত্তার জন্য প্রয়োজন)'
                          : 'Order Number * (Required for guest verification)'}
                      </span>
                      <input
                        type="text"
                        required={!signedInMatches}
                        data-testid="track-order-id-input"
                        value={trackOrderNumInput}
                        onChange={(e) => setTrackOrderNumInput(e.target.value)}
                        placeholder="FD-1001"
                        className="mt-1 w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#E21B70]"
                      />
                    </>
                  );
                })()}
              </label>
            </div>

            <button
              type="submit"
              disabled={trackLookupLoading}
              data-testid="track-order-submit-btn"
              className="w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold disabled:opacity-50"
            >
              {trackLookupLoading
                ? lang === 'bn'
                  ? 'খুঁজছি...'
                  : 'Looking up order...'
                : lang === 'bn'
                ? 'অর্ডার ট্র্যাক করুন'
                : 'Track Order Status'}
            </button>
          </form>
        </div>
      )}

      {/* Bilingual AI Help & Live Support (Customer storefront views only; partner/admin/rider portals use dedicated Contact Admin messaging) */}
      {view.type !== 'vendor' && view.type !== 'admin' && view.type !== 'rider' && (
        <AiHelpWidget
          uiLang={lang}
          area={selectedArea.name}
          viewType={view.type}
          hasMobileCartBar={totalCartItems > 0 && !cartOpen && view.type !== 'tracking'}
          activeOrderNumber={lastTrackedOrder?.orderNumber}
          accentColor={sc.accentColor}
          messengerUrl={sc.messengerUrl}
          xUrl={sc.xUrl}
          whatsappNumber={sc.whatsappNumber}
          supportEmail={sc.supportEmail}
        />
      )}

      {/* Floating Scroll-to-Top Button with progress ring across storefront & dashboards */}
      <ScrollToTopButton
        lang={lang}
        accentColor={sc.accentColor}
        hasLiveChatDock={view.type !== 'vendor' && view.type !== 'admin' && view.type !== 'rider'}
        hasMobileCartBar={totalCartItems > 0 && !cartOpen && view.type !== 'tracking'}
        isRestaurantView={view.type === 'restaurant'}
      />

      {/* App-wide dynamic step-by-step & validation hover guide tooltips above every form field */}
      <GlobalFieldGuideOverlay lang={lang} />

      {/* Audio Autoplay Unlock Prompt (only appears if browser blocked alert sound before click) */}
      {audioNeedsUnlock && orderSoundEnabled && (
        <button
          type="button"
          onClick={() => void unlockAudio()}
          className="fixed bottom-20 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold shadow-lg inline-flex items-center gap-2 animate-pulse"
        >
          <Volume2 className="w-4 h-4" />
          <span>
            {lang === 'bn'
              ? 'নতুন অর্ডার সাউন্ড চালু করতে ক্লিক করুন'
              : 'Tap to play Order Alert Sound'}
          </span>
        </button>
      )}

      <MobileMegaMenuDrawer
        open={mobileMegaMenuOpen}
        lang={lang}
        accentColor={sc.accentColor}
        cuisines={megaMenuCuisines}
        quickPicks={megaMenuQuickPicks}
        featuredAreas={megaMenuAreas}
        selectedCuisine={selectedCuisine}
        selectedAreaName={lang === 'bn' ? selectedArea.nameBn : selectedArea.name}
        fulfillmentTab={fulfillmentTab}
        onlyDiscount={onlyDiscount}
        onlyFreeFirst={onlyFreeFirst}
        sortBy={sortBy}
        priceTierFilter={priceTierFilter}
        totalRestaurantsCount={activeModeRestaurants.length}
        onSelectCuisine={handleMegaMenuSelectCuisine}
        onSelectQuickPick={handleMegaMenuSelectQuickPick}
        onSelectArea={handleMegaMenuSelectArea}
        onOpenAllAreasModal={() => {
          setLocationRouteOrigin({
            name: selectedArea.name,
            nameBn: selectedArea.nameBn,
            lat: selectedArea.lat,
            lng: selectedArea.lng,
          });
          setLocationModalTab('zones');
          setLocationModalOpen(true);
        }}
        onOpenPartnerPortal={() => openPartnerPortal(true)}
        onOpenRiderPortal={() => {
          setView({ type: 'rider', onboarding: true });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenTrackOrder={() => {
          if (lastTrackedOrder) {
            setView({
              type: 'tracking',
              orderId: lastTrackedOrder.orderId,
              token: lastTrackedOrder.trackingToken,
            });
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
          setTrackLookupError(null);
          if (!trackEmailInput && user && !user.isSandbox && user.email) {
            setTrackEmailInput(user.email);
          }
          setEmailTrackModalOpen(true);
        }}
        onOpenCustomerOrders={() => setView({ type: 'customer' })}
        onOpenLiveSupport={() => window.dispatchEvent(new CustomEvent('foodora:open-live-chat'))}
        onOpenVideoGuide={() => {
          setVideoGuideInitialTab('site');
          setVideoGuideModalOpen(true);
        }}
        onSwitchFulfillment={(tab) => {
          setView({ type: 'home' });
          switchFulfillmentTab(tab);
        }}
        onClose={() => setMobileMegaMenuOpen(false)}
      />

      <SiteGuideVideoModal
        open={videoGuideModalOpen}
        lang={lang}
        initialTab={videoGuideInitialTab}
        onClose={() => setVideoGuideModalOpen(false)}
      />

      <OfflineIndicator lang={lang} />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed ${
            totalCartItems > 0 && !cartOpen && view.type !== 'tracking' ? 'bottom-[74px]' : 'bottom-4'
          } lg:bottom-6 left-3 right-16 sm:right-auto sm:left-6 z-[60] pointer-events-none px-4 py-2.5 rounded-xl bg-[#2E3138] text-white text-xs font-semibold shadow-lg`}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MarketplaceApp />
    </AuthProvider>
  );
}
