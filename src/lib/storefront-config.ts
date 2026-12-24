import type { CustomPromoBanner, StorefrontConfig } from '../types/marketplace';

export const DEFAULT_CUSTOM_BANNERS: CustomPromoBanner[] = [
  {
    id: 'default-promo-1',
    badgeEn: 'Weekend Special',
    badgeBn: 'উইকেন্ড স্পেশাল',
    titleEn: 'Flat 30% Off on Family Platters & Biriyani',
    titleBn: 'ফ্যামিলি প্ল্যাটার ও বিরিয়ানিতে ৩০% পর্যন্ত ছাড়',
    subtitleEn: 'Order from top-rated Dhaka kitchens with hot, fast delivery straight to your doorstep.',
    subtitleBn: 'ঢাকার সেরা রেস্টুরেন্ট থেকে গরম ও দ্রুত ডেলিভারিতে আপনার পছন্দের খাবার অর্ডার করুন।',
    buttonTextEn: 'Explore Deals',
    buttonTextBn: 'অফার দেখুন',
    buttonUrl: '#storefront-daily-deals-section',
    imageUrl: '/src/assets/images/hero_dhaka_feast_1794831374659.jpg',
    accentColor: '#E21B70',
    isActive: true,
  },
  {
    id: 'default-promo-2',
    badgeEn: 'Hot & Fresh',
    badgeBn: 'গরম ও ফ্রেশ',
    titleEn: 'Authentic Kacchi & Kabab Delivered in 30 Mins',
    titleBn: 'আসল কাচ্চি ও কাবাব ৩০ মিনিটেই আপনার দরজায়',
    subtitleEn: 'Enjoy Dhaka’s favorite biriyani houses with live rider tracking and cashless checkout.',
    subtitleBn: 'লাইভ রাইডার ট্র্যাকিং ও সহজ পেমেন্টে উপভোগ করুন ঢাকার সেরা বিরিয়ানি ও কাবাব।',
    buttonTextEn: 'Order Now',
    buttonTextBn: 'এখনই অর্ডার করুন',
    buttonUrl: '#all-restaurants-heading',
    imageUrl: '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg',
    accentColor: '#0F766E',
    isActive: true,
  },
];

export function sanitizeBannerUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeBannerAccentColor(raw: unknown): string {
  if (typeof raw !== 'string') return '#E21B70';
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : '#E21B70';
}

export function normalizeCustomBanners(raw: unknown): CustomPromoBanner[] {
  if (raw === undefined || raw === null) {
    return DEFAULT_CUSTOM_BANNERS.map((b) => ({ ...b }));
  }
  if (!Array.isArray(raw)) {
    return DEFAULT_CUSTOM_BANNERS.map((b) => ({ ...b }));
  }
  const seen = new Set<string>();
  const out: CustomPromoBanner[] = [];
  for (let i = 0; i < raw.length && out.length < 12; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : `banner-${i + 1}`;
    const id = seen.has(rawId) ? `${rawId}-${i + 1}` : rawId;
    seen.add(id);
    const titleEn = typeof obj.titleEn === 'string' ? obj.titleEn.trim().slice(0, 140) : '';
    const titleBn = typeof obj.titleBn === 'string' ? obj.titleBn.trim().slice(0, 140) : '';
    if (!titleEn && !titleBn) continue;
    out.push({
      id,
      titleEn: titleEn || titleBn,
      titleBn: titleBn || titleEn,
      subtitleEn: typeof obj.subtitleEn === 'string' ? obj.subtitleEn.trim().slice(0, 260) : '',
      subtitleBn: typeof obj.subtitleBn === 'string' ? obj.subtitleBn.trim().slice(0, 260) : '',
      badgeEn: typeof obj.badgeEn === 'string' ? obj.badgeEn.trim().slice(0, 48) : '',
      badgeBn: typeof obj.badgeBn === 'string' ? obj.badgeBn.trim().slice(0, 48) : '',
      buttonTextEn: typeof obj.buttonTextEn === 'string' ? obj.buttonTextEn.trim().slice(0, 48) : '',
      buttonTextBn: typeof obj.buttonTextBn === 'string' ? obj.buttonTextBn.trim().slice(0, 48) : '',
      buttonUrl: sanitizeBannerUrl(obj.buttonUrl),
      imageUrl: sanitizeBannerUrl(obj.imageUrl),
      accentColor: sanitizeBannerAccentColor(obj.accentColor),
      isActive: obj.isActive === undefined ? true : Boolean(obj.isActive),
    });
  }
  return out;
}

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  brandPrefix: 'foodron',
  brandSuffix: 'bd',
  brandLogoUrl: '/src/assets/images/foodron_own_fd_crest_1796800110217.jpg',
  accentColor: '#E21B70',
  showTopPartnerBar: true,
  showPickupTab: true,
  showActiveDeliveryBar: true,
  featuredActiveOrderId: '',
  announcementBarEnabled: false,
  announcementTextEn: 'Flash Offer: Free Dhaka delivery on orders above ৳499 with code DHAKA50!',
  announcementTextBn: 'ফ্ল্যাশ অফার: ৪৯৯৳+ অর্ডারে ফ্রি ঢাকা ডেলিভারি (কোড: DHAKA50)!',
  showHero: true,
  heroBadgeEn: 'Dhaka Launch Offer',
  heroBadgeBn: 'ঢাকা লঞ্চ অফার',
  heroTitleEn: 'Enjoy Free Delivery & 50% Off on your first order',
  heroTitleBn: 'প্রথম অর্ডারে ফ্রি ডেলিভারি ও ৫০% ছাড় উপভোগ করুন',
  heroSubEn:
    'Discover Dhaka’s finest Kacchi Biriyani, gourmet burgers, artisan pizza & home kitchens delivered hot to your door.',
  heroSubBn:
    'ঢাকার সেরা কাচ্চি বিরিয়ানি, বার্গার, পিৎজা ও ঘরোয়া খাবার এখন মুহূর্তেই আপনার দরজায়।',
  heroTrustEn: '30 min avg delivery · bKash & Nagad · Live rider tracking',
  heroTrustBn: 'গড়ে ৩০ মিনিটে ডেলিভারি · বিকাশ ও নগদ · লাইভ রাইডার ট্র্যাকিং',
  heroBtnEn: 'Order Now',
  heroBtnBn: 'এখনই অর্ডার করুন',
  heroImageUrl: '/src/assets/images/hero_e21b70_feast_1794846866285.jpg',
  showPromoTicket: true,
  promoCode: 'FOODORA50',
  promoDescEn: 'Unlock 50% off & free Dhaka delivery on your first order.',
  promoDescBn: 'প্রথম অর্ডারে ৫০% ছাড় ও ফ্রি ডেলিভারি আনলক করুন।',
  showCuisineRibbon: true,
  showDailyDeals: true,
  dailyDealsTitleEn: 'Daily Vouchers & Deals',
  dailyDealsTitleBn: 'দৈনিক ভাউচার ও ডিল',
  restaurantsHeadingEn: 'All Restaurants',
  restaurantsHeadingBn: 'সকল রেস্টুরেন্ট',
  footerDescEn: 'Bangladesh’s full-stack multi-vendor food delivery marketplace.',
  footerDescBn: 'বাংলাদেশের আধুনিক মাল্টি-ভেন্ডর ফুড ডেলিভারি মার্কেটপ্লেস।',
  footerZonesLine1: 'Gulshan 1 & 2 · Banani · Dhanmondi',
  footerZonesLine2: 'Uttara · Mirpur · Bashundhara R/A · Motijheel',
  footerCopyright: '© 2026 Foodron BD',
  maintenanceMode: false,
  maintenanceMessage:
    'Scheduled kitchen & courier maintenance is in progress. Ordering will resume shortly.',
  seoTitleEn: 'Foodron BD — Food & Grocery Delivery in Dhaka & Bangladesh',
  seoTitleBn: 'ফুডরন বিডি — ঢাকায় অনলাইন খাবার ও গ্রোসারি ডেলিভারি',
  seoDescriptionEn:
    'Order kacchi biriyani, burgers, pizza & fresh groceries across Dhaka & Bangladesh on Foodron BD. Fast delivery with bKash, Nagad & live tracking.',
  seoDescriptionBn:
    'ঢাকা ও বাংলাদেশের সেরা রেস্টুরেন্ট ও শপ থেকে খাবার, কাঁচাবাজার ও গ্রোসারি অর্ডার করুন। দ্রুত ডেলিভারি, বিকাশ, নগদ ও লাইভ রাইডার ট্র্যাকিং।',
  seoKeywords:
    'food delivery dhaka, online food order bangladesh, grocery delivery dhaka, kacha bazar online dhaka, kacchi biriyani dhaka, bKash food delivery, restaurant marketplace bangladesh, foodronbd, foodron bd',
  googleSiteVerification: 'EE0dm3j6bGeP23OoYLmpli2U62IyimH9ebYM4euKACU',
  googleAnalyticsId: '',
  googleTagManagerId: '',
  metaPixelId: '',
  messengerUrl: 'https://www.facebook.com/messages/t/mdrakib.roni.1',
  xUrl: 'https://x.com/MrRH16400648',
  whatsappNumber: '+8801712345678',
  supportEmail: 'support@foodronbd.com',
  customBanners: DEFAULT_CUSTOM_BANNERS,
};

export function mergeStorefrontConfig(
  raw?: Partial<StorefrontConfig> | null
): StorefrontConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_STOREFRONT_CONFIG,
      customBanners: DEFAULT_CUSTOM_BANNERS.map((b) => ({ ...b })),
    };
  }
  const merged: StorefrontConfig = {
    ...DEFAULT_STOREFRONT_CONFIG,
    customBanners: normalizeCustomBanners(raw.customBanners),
  };
  for (const key of Object.keys(DEFAULT_STOREFRONT_CONFIG) as Array<keyof StorefrontConfig>) {
    if (key === 'customBanners') continue;
    const val = raw[key];
    if (val === undefined || val === null) continue;
    if (typeof DEFAULT_STOREFRONT_CONFIG[key] === 'boolean') {
      (merged as unknown as Record<string, unknown>)[key] = Boolean(val);
    } else if (typeof val === 'string') {
      if (key === 'googleSiteVerification') {
        (merged as unknown as Record<string, unknown>)[key] =
          val.trim() || DEFAULT_STOREFRONT_CONFIG.googleSiteVerification;
      } else if (
        key === 'featuredActiveOrderId' ||
        key === 'googleAnalyticsId' ||
        key === 'googleTagManagerId' ||
        key === 'metaPixelId'
      ) {
        (merged as unknown as Record<string, unknown>)[key] = val.trim();
      } else {
        const trimmed = val.trim();
        if (!trimmed) {
          (merged as unknown as Record<string, unknown>)[key] = DEFAULT_STOREFRONT_CONFIG[key];
        } else if (key === 'brandPrefix' && trimmed.toLowerCase() === 'foodora') {
          merged.brandPrefix = DEFAULT_STOREFRONT_CONFIG.brandPrefix;
        } else if (
          key === 'brandLogoUrl' &&
          (trimmed === '/foodora-icon.svg' ||
            trimmed === '/foodron-logo.svg' ||
            trimmed === '/src/assets/images/foodron_logo_bowl_pin_1796797243973.jpg' ||
            trimmed === '/src/assets/images/foodron_pro_panda_chef_1796799667612.jpg')
        ) {
          merged.brandLogoUrl = DEFAULT_STOREFRONT_CONFIG.brandLogoUrl;
        } else if (key === 'footerCopyright' && trimmed === '© 2026 Foodora BD') {
          merged.footerCopyright = DEFAULT_STOREFRONT_CONFIG.footerCopyright;
        } else if (
          key === 'seoTitleEn' &&
          trimmed === 'Foodora BD | Order Food Online in Dhaka — Biriyani, Burgers & Fast Delivery'
        ) {
          merged.seoTitleEn = DEFAULT_STOREFRONT_CONFIG.seoTitleEn;
        } else if (
          key === 'seoTitleBn' &&
          trimmed === 'ফুডোরা বিডি | ঢাকায় অনলাইনে খাবার অর্ডার করুন — দ্রুত ডেলিভারি'
        ) {
          merged.seoTitleBn = DEFAULT_STOREFRONT_CONFIG.seoTitleBn;
        } else if (key === 'supportEmail' && trimmed.toLowerCase() === 'support@foodorabd.com') {
          merged.supportEmail = DEFAULT_STOREFRONT_CONFIG.supportEmail;
        } else {
          (merged as unknown as Record<string, unknown>)[key] = val;
        }
      }
    }
  }
  return merged;
}
