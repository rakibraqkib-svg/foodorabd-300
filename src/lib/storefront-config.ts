import type { StorefrontConfig } from '../types/marketplace';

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
};

export function mergeStorefrontConfig(
  raw?: Partial<StorefrontConfig> | null
): StorefrontConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_STOREFRONT_CONFIG };
  }
  const merged = { ...DEFAULT_STOREFRONT_CONFIG };
  for (const key of Object.keys(DEFAULT_STOREFRONT_CONFIG) as Array<keyof StorefrontConfig>) {
    const val = raw[key];
    if (val === undefined || val === null) continue;
    if (typeof DEFAULT_STOREFRONT_CONFIG[key] === 'boolean') {
      (merged as Record<string, unknown>)[key] = Boolean(val);
    } else if (typeof val === 'string') {
      if (key === 'googleSiteVerification') {
        (merged as Record<string, unknown>)[key] =
          val.trim() || DEFAULT_STOREFRONT_CONFIG.googleSiteVerification;
      } else if (
        key === 'featuredActiveOrderId' ||
        key === 'googleAnalyticsId' ||
        key === 'googleTagManagerId' ||
        key === 'metaPixelId'
      ) {
        (merged as Record<string, unknown>)[key] = val.trim();
      } else {
        const trimmed = val.trim();
        if (!trimmed) {
          (merged as Record<string, unknown>)[key] = DEFAULT_STOREFRONT_CONFIG[key];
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
          (merged as Record<string, unknown>)[key] = val;
        }
      }
    }
  }
  return merged;
}
