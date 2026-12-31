export const RECENTLY_VIEWED_STORAGE_KEY = 'foodron_recently_viewed_slugs_v1';

export function pushRecentlyViewedSlug(
  existing: readonly string[],
  slug: string,
  maxItems = 6
): string[] {
  const cleanSlug = String(slug || '').trim();
  if (!cleanSlug) return [...existing].slice(0, Math.max(0, maxItems));
  const limit = Math.max(1, Math.floor(maxItems));
  const deduped = [cleanSlug, ...existing.filter((s) => typeof s === 'string' && s.trim() && s !== cleanSlug)];
  return deduped.slice(0, limit);
}

export function loadRecentlyViewedSlugs(storage?: Pick<Storage, 'getItem'> | null): string[] {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return [];
    const raw = store.getItem(RECENTLY_VIEWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, 6);
  } catch {
    return [];
  }
}

export function saveRecentlyViewedSlugs(
  slugs: readonly string[],
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return;
    store.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(slugs.slice(0, 6)));
  } catch {
    // ignore storage quota / privacy errors
  }
}

export interface BillSplitResult {
  totalAmount: number;
  peopleCount: number;
  perPersonBase: number;
  remainder: number;
  perPersonRoundedUp: number;
}

export function calculateBillSplit(totalAmount: number, peopleCount: number): BillSplitResult {
  const safeTotal = Number.isFinite(totalAmount) ? Math.max(0, Math.round(totalAmount)) : 0;
  const safePeople = Number.isFinite(peopleCount) ? Math.min(20, Math.max(2, Math.floor(peopleCount))) : 2;
  const perPersonBase = Math.floor(safeTotal / safePeople);
  const remainder = safeTotal - perPersonBase * safePeople;
  const perPersonRoundedUp = remainder > 0 ? perPersonBase + 1 : perPersonBase;
  return {
    totalAmount: safeTotal,
    peopleCount: safePeople,
    perPersonBase,
    remainder,
    perPersonRoundedUp,
  };
}

function toBanglaDigits(value: number | string): string {
  const map = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(value).replace(/\d/g, (d) => map[Number(d)] ?? d);
}

export function formatBillSplitShareText(params: {
  restaurantName: string;
  itemCount: number;
  split: BillSplitResult;
  lang: 'en' | 'bn';
}): string {
  const { restaurantName, itemCount, split, lang } = params;
  if (lang === 'bn') {
    const total = toBanglaDigits(split.totalAmount.toLocaleString('en-US'));
    const people = toBanglaDigits(split.peopleCount);
    const share = toBanglaDigits(split.perPersonRoundedUp.toLocaleString('en-US'));
    const items = toBanglaDigits(itemCount);
    return `Foodron BD বিল ভাগাভাগি\nরেস্টুরেন্ট: ${restaurantName}\nআইটেম: ${items}টি\nমোট বিল: ৳${total}\nসদস্য: ${people} জন\nপ্রতি জনের অংশ: ৳${share}`;
  }
  return `Foodron BD Bill Split\nRestaurant: ${restaurantName}\nItems: ${itemCount}\nTotal: ৳${split.totalAmount.toLocaleString('en-US')}\nPeople: ${split.peopleCount}\nPer person: ৳${split.perPersonRoundedUp.toLocaleString('en-US')}`;
}
