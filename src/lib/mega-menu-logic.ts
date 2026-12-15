import type {
  BangladeshAreaPreset,
} from './i18n';
import type {
  Coupon,
  Lang,
  Restaurant,
  StorefrontProduct,
} from '../types/marketplace';
import { doesRestaurantHaveActiveOffer } from './marketplace-logic';

export interface CuisineMenuSummary {
  id: string;
  labelEn: string;
  labelBn: string;
  img: string;
  restaurantCount: number;
  productCount: number;
}

export type MegaMenuQuickPickId =
  | 'all_deals'
  | 'free_delivery'
  | 'top_rated'
  | 'fastest_delivery'
  | 'pickup_mode'
  | 'budget_friendly';

export interface MegaMenuQuickPick {
  id: MegaMenuQuickPickId;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  badgeTextEn?: string;
  badgeTextBn?: string;
  count?: number;
}

export interface MegaMenuQuickFilterPatch {
  selectedCuisine?: string;
  sortBy?: 'relevance' | 'rating' | 'fastest' | 'lowFee';
  onlyDiscount?: boolean;
  onlyFreeFirst?: boolean;
  priceTierFilter?: '' | '৳' | '৳৳' | '৳৳৳';
  fulfillmentTab?: 'delivery' | 'pickup';
  scrollTargetId: 'homepage-products-heading' | 'all-restaurants-heading' | 'storefront-daily-deals';
}

export function computeCuisineMenuSummaries(
  cuisines: ReadonlyArray<{ id: string; labelEn: string; labelBn: string; img: string }>,
  restaurants: ReadonlyArray<Restaurant>,
  products: ReadonlyArray<StorefrontProduct>
): CuisineMenuSummary[] {
  return cuisines
    .filter((c) => c.id !== 'All')
    .map((c) => {
      const needle = c.id.toLowerCase();
      const restaurantCount = restaurants.filter((r) =>
        r.cuisine.toLowerCase().includes(needle)
      ).length;
      const productCount = products.filter(
        (p) =>
          p.category.toLowerCase().includes(needle) ||
          p.restaurantCuisine.toLowerCase().includes(needle) ||
          p.name.toLowerCase().includes(needle)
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
}

export function buildMegaMenuQuickPicks(
  restaurants: ReadonlyArray<Restaurant>,
  coupons: ReadonlyArray<Coupon>
): MegaMenuQuickPick[] {
  const dealCount = restaurants.filter((r) => doesRestaurantHaveActiveOffer(r, coupons)).length;
  const freeDelCount = restaurants.filter((r) => r.deliveryFee <= 50).length;
  const topRatedCount = restaurants.filter((r) => Number(r.rating) >= 4.6).length;
  const fastCount = restaurants.filter((r) => r.deliveryTimeMin <= 30).length;
  const budgetCount = restaurants.filter((r) => r.priceTier === '৳').length;

  return [
    {
      id: 'all_deals',
      titleEn: 'Hot Deals & Discounts',
      titleBn: 'হট ডিল ও ডিসকাউন্ট',
      subtitleEn: 'Active restaurant promos & coupons',
      subtitleBn: 'চলমান ছাড় ও ভাউচার অফার',
      count: dealCount,
    },
    {
      id: 'free_delivery',
      titleEn: 'Free / Low Delivery Fee',
      titleBn: 'ফ্রি / কম ডেলিভারি ফি',
      subtitleEn: 'Delivery ৳50 or less',
      subtitleBn: 'ডেলিভারি চার্জ ৳৫০ বা কম',
      count: freeDelCount,
    },
    {
      id: 'top_rated',
      titleEn: 'Top Rated Kitchens',
      titleBn: 'সেরা রেটিংয়ের রেস্টুরেন্ট',
      subtitleEn: 'Verified 4.6+ customer score',
      subtitleBn: '৪.৬+ রেটিং ও রিভিউ',
      count: topRatedCount,
    },
    {
      id: 'fastest_delivery',
      titleEn: 'Express 30-Min Delivery',
      titleBn: 'দ্রুত ৩০ মিনিটে ডেলিভারি',
      subtitleEn: 'Closest riders & fast prep',
      subtitleBn: 'কাছাকাছি রাইডার ও দ্রুত ডেলিভারি',
      count: fastCount,
    },
    {
      id: 'budget_friendly',
      titleEn: 'Everyday Budget Meals',
      titleBn: 'সাশ্রয়ী দামের খাবার',
      subtitleEn: 'Value tier (৳) dishes & combos',
      subtitleBn: 'বাজেট কম্বো ও ডেইলি মিল',
      count: budgetCount,
    },
    {
      id: 'pickup_mode',
      titleEn: 'Self-Pickup (Zero Fee)',
      titleBn: 'পিকআপ (ডেলিভারি চার্জ ফ্রি)',
      subtitleEn: 'Order ahead & pick up directly',
      subtitleBn: 'রেস্টুরেন্ট থেকে সরাসরি সংগ্রহ করুন',
    },
  ];
}

export function resolveMegaMenuQuickFilter(id: MegaMenuQuickPickId): MegaMenuQuickFilterPatch {
  switch (id) {
    case 'all_deals':
      return {
        selectedCuisine: 'All',
        onlyDiscount: true,
        onlyFreeFirst: false,
        priceTierFilter: '',
        sortBy: 'relevance',
        scrollTargetId: 'all-restaurants-heading',
      };
    case 'free_delivery':
      return {
        selectedCuisine: 'All',
        onlyDiscount: false,
        onlyFreeFirst: true,
        priceTierFilter: '',
        sortBy: 'lowFee',
        scrollTargetId: 'all-restaurants-heading',
      };
    case 'top_rated':
      return {
        selectedCuisine: 'All',
        onlyDiscount: false,
        onlyFreeFirst: false,
        priceTierFilter: '',
        sortBy: 'rating',
        scrollTargetId: 'all-restaurants-heading',
      };
    case 'fastest_delivery':
      return {
        selectedCuisine: 'All',
        onlyDiscount: false,
        onlyFreeFirst: false,
        priceTierFilter: '',
        sortBy: 'fastest',
        scrollTargetId: 'all-restaurants-heading',
      };
    case 'budget_friendly':
      return {
        selectedCuisine: 'All',
        onlyDiscount: false,
        onlyFreeFirst: false,
        priceTierFilter: '৳',
        sortBy: 'relevance',
        scrollTargetId: 'all-restaurants-heading',
      };
    case 'pickup_mode':
      return {
        fulfillmentTab: 'pickup',
        onlyDiscount: false,
        onlyFreeFirst: false,
        scrollTargetId: 'all-restaurants-heading',
      };
  }
}

const FEATURED_AREA_NAMES = [
  'Gulshan 2',
  'Banani',
  'Dhanmondi 27',
  'Uttara Sector 7',
  'Mirpur 10',
  'Bashundhara R/A',
  'Chattogram (GEC / Agrabad)',
  'Sylhet (Zindabazar)',
] as const;

export function selectFeaturedMegaMenuAreas(
  allAreas: ReadonlyArray<BangladeshAreaPreset>
): BangladeshAreaPreset[] {
  const picked: BangladeshAreaPreset[] = [];
  for (const name of FEATURED_AREA_NAMES) {
    const match = allAreas.find((a) => a.name === name);
    if (match) picked.push(match);
  }
  return picked.length > 0 ? picked : allAreas.slice(0, 8);
}

export function formatMegaMenuCountLabel(
  restaurantCount: number,
  productCount: number,
  lang: Lang
): string {
  if (lang === 'bn') {
    return `${restaurantCount} রেস্টুরেন্ট · ${productCount} খাবার`;
  }
  const storeWord = restaurantCount === 1 ? 'store' : 'stores';
  const dishWord = productCount === 1 ? 'dish' : 'dishes';
  return `${restaurantCount} ${storeWord} · ${productCount} ${dishWord}`;
}
