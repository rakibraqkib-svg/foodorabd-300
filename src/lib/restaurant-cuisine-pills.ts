export interface CuisineFilterPill {
  id: string;
  labelEn: string;
  labelBn: string;
  count: number;
}

const CUISINE_LABELS_BN: Record<string, string> = {
  all: 'সব',
  biriyani: 'বিরিয়ানি',
  burger: 'বার্গার',
  pizza: 'পিৎজা',
  'steak & grill': 'স্টেক ও গ্রিল',
  seafood: 'সিফুড',
  bangladeshi: 'বাংলাদেশি',
  kabab: 'কাবাব',
  'chinese & momos': 'চাইনিজ ও মোমো',
  'bakery & cakes': 'বেকারি ও কেক',
  'coffee & drinks': 'কফি ও পানীয়',
  dessert: 'ডেজার্ট',
  cafe: 'ক্যাফে',
  thai: 'থাই',
  indian: 'ইন্ডিয়ান',
};

export function getCuisineLabelBn(cuisine: string): string {
  const key = (cuisine || '').trim().toLowerCase();
  return CUISINE_LABELS_BN[key] || cuisine;
}

export function buildRestaurantCuisinePills(
  restaurants: ReadonlyArray<{ cuisine?: string | null }>,
  selectedCuisine: string = 'All'
): CuisineFilterPill[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const r of restaurants) {
    const raw = (r.cuisine || '').trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { label: raw, count: 1 });
    }
  }

  const sorted = Array.from(counts.entries())
    .map(([, val]) => ({
      id: val.label,
      labelEn: val.label,
      labelBn: getCuisineLabelBn(val.label),
      count: val.count,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.labelEn.localeCompare(b.labelEn);
    });

  const active = (selectedCuisine || 'All').trim();
  const hasActive =
    active === 'All' || sorted.some((p) => p.id.toLowerCase() === active.toLowerCase());

  if (!hasActive && active) {
    sorted.push({
      id: active,
      labelEn: active,
      labelBn: getCuisineLabelBn(active),
      count: 0,
    });
  }

  return [
    {
      id: 'All',
      labelEn: 'All',
      labelBn: CUISINE_LABELS_BN.all,
      count: restaurants.length,
    },
    ...sorted,
  ];
}
