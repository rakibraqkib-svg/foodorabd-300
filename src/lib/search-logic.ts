import { isProductVisibleToCustomers } from './marketplace-logic';
import type { Restaurant, StorefrontProduct } from '../types/marketplace';

export const RECENT_SEARCHES_STORAGE_KEY = 'foodron_recent_searches';
export const MAX_RECENT_SEARCHES = 6;

export interface PopularSearchChip {
  query: string;
  en: string;
  bn: string;
}

export const POPULAR_SEARCH_TERMS: PopularSearchChip[] = [
  { query: 'Kacchi', en: 'Kacchi', bn: 'কাচ্চি' },
  { query: 'Biriyani', en: 'Biriyani', bn: 'বিরিয়ানি' },
  { query: 'Burger', en: 'Burger', bn: 'বার্গার' },
  { query: 'Pizza', en: 'Pizza', bn: 'পিজ্জা' },
  { query: 'Kabab', en: 'Kabab', bn: 'কাবাব' },
  { query: 'Platter', en: 'Platter', bn: 'প্ল্যাটার' },
  { query: 'Steak', en: 'Steak', bn: 'স্টেক' },
  { query: 'Coffee', en: 'Coffee', bn: 'কফি' },
];

export const SHOP_POPULAR_SEARCH_TERMS: PopularSearchChip[] = [
  { query: 'Milk', en: 'milk', bn: 'দুধ' },
  { query: 'Vegetables', en: 'vegetables', bn: 'সবজি' },
  { query: 'Fruit', en: 'fruit', bn: 'ফল' },
  { query: 'Rice', en: 'rice', bn: 'চাল' },
  { query: 'Fish', en: 'fish', bn: 'মাছ' },
  { query: 'Beef', en: 'beef', bn: 'গরুর মাংস' },
  { query: 'Bread', en: 'bread', bn: 'রুটি' },
  { query: 'Coffee', en: 'coffee', bn: 'কফি' },
];

export type SearchDiscoveryTab = 'all' | 'delivery' | 'pickup' | 'shops';

export type SearchDiscoveryIconKey =
  | 'offers'
  | 'highly_rated'
  | 'super_restaurants'
  | 'supermarket'
  | 'household'
  | 'convenience'
  | 'beauty'
  | 'electronics'
  | 'health'
  | 'bakery'
  | 'kacha_bazar'
  | 'pharmacy'
  | 'fast_delivery'
  | 'biriyani'
  | 'burger'
  | 'pizza'
  | 'coffee'
  | 'snacks'
  | 'takeaway';

export interface SearchDiscoveryTile {
  id: string;
  icon: SearchDiscoveryIconKey;
  labelEn: string;
  labelBn: string;
  action:
    | 'offers'
    | 'rating'
    | 'shop_category'
    | 'cuisine'
    | 'search'
    | 'fast_delivery'
    | 'pickup_filter';
  targetTab?: SearchDiscoveryTab;
  categoryId?: string;
  minRating?: 4 | 4.5;
  query?: string;
}

export const SEARCH_DISCOVERY_TABS: Array<{
  id: SearchDiscoveryTab;
  labelEn: string;
  labelBn: string;
}> = [
  { id: 'all', labelEn: 'All', labelBn: 'সব' },
  { id: 'delivery', labelEn: 'Delivery', labelBn: 'ডেলিভারি' },
  { id: 'pickup', labelEn: 'Pick-up', labelBn: 'পিক-আপ' },
  { id: 'shops', labelEn: 'Shops', labelBn: 'শপস' },
];

export const DISCOVERY_TILES_BY_TAB: Record<SearchDiscoveryTab, SearchDiscoveryTile[]> = {
  all: [
    {
      id: 'all-offers',
      icon: 'offers',
      labelEn: 'Offers',
      labelBn: 'অফার',
      action: 'offers',
    },
    {
      id: 'all-highly-rated',
      icon: 'highly_rated',
      labelEn: 'Highly rated',
      labelBn: 'হাইলি রেটেড',
      action: 'rating',
      minRating: 4.5,
    },
    {
      id: 'all-super-restaurants',
      icon: 'super_restaurants',
      labelEn: 'Super restaurants',
      labelBn: 'সুপার রেস্টুরেন্ট',
      action: 'rating',
      minRating: 4,
    },
    {
      id: 'all-supermarket',
      icon: 'supermarket',
      labelEn: 'Supermarket',
      labelBn: 'সুপারমার্কেট',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Supermarket',
    },
    {
      id: 'all-kacha-bazar',
      icon: 'kacha_bazar',
      labelEn: 'Kacha Bazar',
      labelBn: 'কাঁচাবাজার',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Kacha Bazar',
    },
    {
      id: 'all-pharmacy',
      icon: 'pharmacy',
      labelEn: 'Pharmacy',
      labelBn: 'ফার্মেসি',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Pharmacy',
    },
  ],
  delivery: [
    {
      id: 'del-offers',
      icon: 'offers',
      labelEn: 'Offers',
      labelBn: 'অফার',
      action: 'offers',
      targetTab: 'delivery',
    },
    {
      id: 'del-highly-rated',
      icon: 'highly_rated',
      labelEn: 'Highly rated',
      labelBn: 'হাইলি রেটেড',
      action: 'rating',
      targetTab: 'delivery',
      minRating: 4.5,
    },
    {
      id: 'del-fast',
      icon: 'fast_delivery',
      labelEn: 'Fast delivery',
      labelBn: 'দ্রুত ডেলিভারি',
      action: 'fast_delivery',
      targetTab: 'delivery',
    },
    {
      id: 'del-biriyani',
      icon: 'biriyani',
      labelEn: 'Biriyani',
      labelBn: 'বিরিয়ানি',
      action: 'cuisine',
      targetTab: 'delivery',
      categoryId: 'Biriyani',
    },
    {
      id: 'del-burgers',
      icon: 'burger',
      labelEn: 'Burgers',
      labelBn: 'বার্গার',
      action: 'cuisine',
      targetTab: 'delivery',
      categoryId: 'Burger',
    },
    {
      id: 'del-pizza',
      icon: 'pizza',
      labelEn: 'Pizza',
      labelBn: 'পিজ্জা',
      action: 'cuisine',
      targetTab: 'delivery',
      categoryId: 'Pizza',
    },
  ],
  pickup: [
    {
      id: 'pick-offers',
      icon: 'offers',
      labelEn: 'Offers',
      labelBn: 'অফার',
      action: 'offers',
      targetTab: 'pickup',
    },
    {
      id: 'pick-rated',
      icon: 'highly_rated',
      labelEn: 'Top rated',
      labelBn: 'টপ রেটেড',
      action: 'rating',
      targetTab: 'pickup',
      minRating: 4.5,
    },
    {
      id: 'pick-takeaway',
      icon: 'takeaway',
      labelEn: 'Takeaway',
      labelBn: 'টেকঅ্যাওয়ে',
      action: 'pickup_filter',
      targetTab: 'pickup',
    },
    {
      id: 'pick-bakery',
      icon: 'bakery',
      labelEn: 'Desserts & Drinks',
      labelBn: 'ডেজার্ট ও ড্রিঙ্কস',
      action: 'search',
      targetTab: 'pickup',
      query: 'Dessert',
    },
    {
      id: 'pick-coffee',
      icon: 'coffee',
      labelEn: 'Coffee & Tea',
      labelBn: 'কফি ও চা',
      action: 'search',
      targetTab: 'pickup',
      query: 'Coffee',
    },
    {
      id: 'pick-snacks',
      icon: 'snacks',
      labelEn: 'Snacks',
      labelBn: 'স্ন্যাকস',
      action: 'search',
      targetTab: 'pickup',
      query: 'Burger',
    },
  ],
  shops: [
    {
      id: 'shop-offers',
      icon: 'offers',
      labelEn: 'Offers',
      labelBn: 'অফার',
      action: 'offers',
      targetTab: 'shops',
    },
    {
      id: 'shop-supermarket',
      icon: 'supermarket',
      labelEn: 'Supermarket',
      labelBn: 'সুপারমার্কেট',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Supermarket',
    },
    {
      id: 'shop-household',
      icon: 'household',
      labelEn: 'Household & Living',
      labelBn: 'গৃহস্থালি ও লিভিং',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Daily Essentials',
    },
    {
      id: 'shop-convenience',
      icon: 'convenience',
      labelEn: 'Convenience',
      labelBn: 'কনভিনিয়েন্স',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Kacha Bazar',
    },
    {
      id: 'shop-beauty',
      icon: 'beauty',
      labelEn: 'Beauty',
      labelBn: 'বিউটি',
      action: 'search',
      targetTab: 'shops',
      query: 'Care',
    },
    {
      id: 'shop-electronics',
      icon: 'electronics',
      labelEn: 'Electronics',
      labelBn: 'ইলেকট্রনিক্স',
      action: 'search',
      targetTab: 'shops',
      query: 'Digital',
    },
    {
      id: 'shop-health',
      icon: 'health',
      labelEn: 'Health And Wellness',
      labelBn: 'স্বাস্থ্য ও ওয়েলনেস',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Pharmacy',
    },
    {
      id: 'shop-bakery',
      icon: 'bakery',
      labelEn: 'Bakery & Desserts',
      labelBn: 'বেকারি ও ডেজার্ট',
      action: 'shop_category',
      targetTab: 'shops',
      categoryId: 'Dairy & Bakery',
    },
  ],
};

export function getPopularSearchTermsForTab(tab: SearchDiscoveryTab): PopularSearchChip[] {
  return tab === 'shops' ? SHOP_POPULAR_SEARCH_TERMS : POPULAR_SEARCH_TERMS;
}

export function tokenizeSearchQuery(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function matchesSearchTokens(
  query: string,
  fields: Array<string | null | undefined>
): boolean {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return true;
  const haystack = fields
    .map((f) => (typeof f === 'string' ? f.toLowerCase() : ''))
    .join(' ');
  return tokens.every((tok) => haystack.includes(tok));
}

export function scoreSearchRelevance(
  query: string,
  primaryName: string,
  secondaryName?: string,
  extraFields: Array<string | null | undefined> = []
): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;

  const p = primaryName.trim().toLowerCase();
  const s = (secondaryName || '').trim().toLowerCase();

  if (p === q || s === q) return 100;
  if (p.startsWith(q) || s.startsWith(q)) return 85;
  if (
    p.split(/\s+/).some((word) => word.startsWith(q)) ||
    s.split(/\s+/).some((word) => word.startsWith(q))
  ) {
    return 70;
  }
  if (p.includes(q) || s.includes(q)) return 55;

  const extra = extraFields
    .map((f) => (typeof f === 'string' ? f.toLowerCase() : ''))
    .join(' ');
  if (extra.includes(q)) return 35;

  return 20;
}

export interface SearchHighlightPart {
  text: string;
  matched: boolean;
}

export function splitSearchHighlightParts(
  text: string,
  query: string
): SearchHighlightPart[] {
  if (!text) return [];
  const tokens = Array.from(new Set(tokenizeSearchQuery(query))).sort(
    (a, b) => b.length - a.length
  );
  if (tokens.length === 0) return [{ text, matched: false }];

  const escaped = tokens.map((tok) =>
    tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const rawParts = text.split(regex);

  return rawParts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      matched: tokens.some((tok) => part.toLowerCase() === tok),
    }));
}

export interface InstantSearchResult {
  query: string;
  matchedProducts: StorefrontProduct[];
  matchedRestaurants: Restaurant[];
  allVisibleProductsCount: number;
  allApprovedRestaurantsCount: number;
  hiddenByFiltersCount: number;
}

export function buildInstantSearchResults(input: {
  query: string;
  filteredProducts: StorefrontProduct[];
  filteredRestaurants: Restaurant[];
  allProducts: StorefrontProduct[];
  allRestaurants: Restaurant[];
}): InstantSearchResult {
  const trimmed = input.query.trim();
  if (!trimmed) {
    return {
      query: '',
      matchedProducts: [],
      matchedRestaurants: [],
      allVisibleProductsCount: input.filteredProducts.length,
      allApprovedRestaurantsCount: input.filteredRestaurants.length,
      hiddenByFiltersCount: 0,
    };
  }

  const rankedProducts = [...input.filteredProducts].sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    const scoreDiff =
      scoreSearchRelevance(trimmed, b.name, b.nameBn, [b.category, b.restaurantName]) -
      scoreSearchRelevance(trimmed, a.name, a.nameBn, [a.category, a.restaurantName]);
    if (scoreDiff !== 0) return scoreDiff;
    if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
    return b.id - a.id;
  });

  const rankedRestaurants = [...input.filteredRestaurants].sort((a, b) => {
    const scoreDiff =
      scoreSearchRelevance(trimmed, b.name, b.nameBn, [b.cuisine, b.area]) -
      scoreSearchRelevance(trimmed, a.name, a.nameBn, [a.cuisine, a.area]);
    if (scoreDiff !== 0) return scoreDiff;
    return Number(b.rating) - Number(a.rating);
  });

  const unfilteredMatchingProducts = input.allProducts.filter(
    (p) =>
      isProductVisibleToCustomers(p) &&
      matchesSearchTokens(trimmed, [
        p.name,
        p.nameBn,
        p.category,
        p.description,
        p.restaurantName,
        p.restaurantCuisine,
        p.restaurantArea,
      ])
  );
  const matchingRestaurantIdsFromAll = new Set(
    unfilteredMatchingProducts.map((p) => p.restaurantId)
  );
  const unfilteredMatchingRestaurants = input.allRestaurants.filter(
    (r) =>
      matchesSearchTokens(trimmed, [r.name, r.nameBn, r.cuisine, r.area, r.address]) ||
      matchingRestaurantIdsFromAll.has(r.id)
  );

  const hiddenProducts = Math.max(
    0,
    unfilteredMatchingProducts.length - rankedProducts.length
  );
  const hiddenRestaurants = Math.max(
    0,
    unfilteredMatchingRestaurants.length - rankedRestaurants.length
  );

  return {
    query: trimmed,
    matchedProducts: rankedProducts,
    matchedRestaurants: rankedRestaurants,
    allVisibleProductsCount: rankedProducts.length,
    allApprovedRestaurantsCount: rankedRestaurants.length,
    hiddenByFiltersCount: hiddenProducts + hiddenRestaurants,
  };
}

export function loadRecentSearches(storage?: Storage): string[] {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return [];
    const raw = store.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function saveRecentSearch(term: string, storage?: Storage): string[] {
  const clean = term.trim();
  if (clean.length < 2) return loadRecentSearches(storage);
  const current = loadRecentSearches(storage);
  const next = [
    clean,
    ...current.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_RECENT_SEARCHES);
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    store?.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function removeRecentSearch(term: string, storage?: Storage): string[] {
  const target = term.trim().toLowerCase();
  const next = loadRecentSearches(storage).filter(
    (item) => item.toLowerCase() !== target
  );
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    store?.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}
