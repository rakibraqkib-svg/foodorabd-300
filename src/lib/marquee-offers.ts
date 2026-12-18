import type { Coupon, Lang, NotificationItem, Restaurant } from '../types/marketplace';
import { formatDurationEstimate } from './marketplace-logic';
import { localizeCouponTitle } from './i18n';

export type MarqueeItemKind = 'order_update' | 'notice' | 'coupon' | 'discount';

export interface MarqueeTickerItem {
  id: string;
  kind: MarqueeItemKind;
  badge: string;
  text: string;
  meta?: string;
  restaurantSlug?: string;
  couponCode?: string;
  orderId?: number;
  trackingToken?: string;
}

export interface MarqueeOrderShortcut {
  orderId: number;
  orderNumber?: string;
  trackingToken?: string;
  restaurantName?: string;
  estimatedMinutes?: number;
}

export interface BuildMarqueeItemsInput {
  lang: Lang;
  coupons: Coupon[];
  restaurants: Restaurant[];
  notifications?: NotificationItem[];
  activeOrders?: Array<MarqueeOrderShortcut | null | undefined>;
  announcementEnabled?: boolean;
  announcementTextEn?: string;
  announcementTextBn?: string;
}

export function buildTimeMarqueeItems({
  lang,
  coupons,
  restaurants,
  notifications = [],
  activeOrders = [],
  announcementEnabled = false,
  announcementTextEn = '',
  announcementTextBn = '',
}: BuildMarqueeItemsInput): MarqueeTickerItem[] {
  const items: MarqueeTickerItem[] = [];
  const seenOrderIds = new Set<number>();
  const restById = new Map<number, Restaurant>();
  for (const r of restaurants) {
    restById.set(r.id, r);
  }

  // 1. Live active order updates
  for (const ord of activeOrders) {
    if (!ord || !Number.isFinite(ord.orderId) || seenOrderIds.has(ord.orderId)) continue;
    seenOrderIds.add(ord.orderId);
    const label = ord.orderNumber || `#${ord.orderId}`;
    const restLabel = ord.restaurantName || (lang === 'bn' ? 'ফুডরন পার্টনার' : 'Foodron Partner');
    const eta =
      ord.estimatedMinutes && ord.estimatedMinutes > 0
        ? lang === 'bn'
          ? `প্রায় ${formatDurationEstimate(Math.max(ord.estimatedMinutes, 8), 'bn')}`
          : `~${formatDurationEstimate(Math.max(ord.estimatedMinutes, 8), 'en', 'compact')} ETA`
        : undefined;
    items.push({
      id: `order-${ord.orderId}`,
      kind: 'order_update',
      badge: lang === 'bn' ? 'লাইভ অর্ডার' : 'Live Order',
      text: `${label} · ${restLabel}`,
      meta: eta || (lang === 'bn' ? 'ট্র্যাক করুন →' : 'Track →'),
      orderId: ord.orderId,
      trackingToken: ord.trackingToken,
    });
  }

  // 2. Storefront announcement / update notice
  const announcementText = (lang === 'bn' ? announcementTextBn : announcementTextEn).trim();
  if (announcementEnabled && announcementText) {
    items.push({
      id: 'announcement-notice',
      kind: 'notice',
      badge: lang === 'bn' ? 'আপডেট নোটিশ' : 'Update Notice',
      text: announcementText,
      meta: lang === 'bn' ? 'অফার দেখুন →' : 'View Deals →',
    });
  }

  // 3. Recent unread/latest order or system update notifications
  const sortedNotifs = [...notifications]
    .filter((n) => n && (n.title?.trim() || n.message?.trim()))
    .sort((a, b) => Number(Boolean(b.isRead === false)) - Number(Boolean(a.isRead === false)))
    .slice(0, 4);

  for (const n of sortedNotifs) {
    const body = n.title?.trim() || n.message?.trim();
    if (!body) continue;
    items.push({
      id: `notif-${n.id}`,
      kind: 'notice',
      badge: lang === 'bn' ? 'নোটিশ' : 'Notice',
      text: n.message?.trim() && n.message.trim() !== body ? `${body} — ${n.message.trim()}` : body,
      meta: n.relatedOrderId
        ? lang === 'bn'
          ? 'অর্ডার খুলুন →'
          : 'Open Order →'
        : undefined,
      orderId: n.relatedOrderId ?? undefined,
    });
  }

  // 4. All active coupons / promo offers
  const activeCoupons = coupons.filter((c) => c.isActive && c.code?.trim());
  for (const c of activeCoupons) {
    const scopedRest = c.restaurantId ? restById.get(c.restaurantId) : undefined;
    const title = localizeCouponTitle(c.code, c.title, lang);
    const restPrefix = scopedRest
      ? `${lang === 'bn' ? scopedRest.nameBn : scopedRest.name}: `
      : '';
    items.push({
      id: `coupon-${c.id}-${c.code}`,
      kind: 'coupon',
      badge: c.code.toUpperCase(),
      text: `${restPrefix}${title}`,
      meta: scopedRest
        ? lang === 'bn'
          ? 'অর্ডার করুন →'
          : 'Order Now →'
        : lang === 'bn'
        ? 'কপি ও অফার →'
        : 'Copy & Deals →',
      couponCode: c.code,
      restaurantSlug: scopedRest?.slug,
    });
  }

  // 5. All restaurants / shops with active discount percentages
  const discountedRestaurants = restaurants
    .filter((r) => Number(r.discountPct) > 0 && r.status !== 'rejected')
    .sort((a, b) => Number(b.discountPct) - Number(a.discountPct));

  for (const r of discountedRestaurants) {
    const displayName = lang === 'bn' ? r.nameBn || r.name : r.name;
    items.push({
      id: `discount-${r.id}-${r.slug}`,
      kind: 'discount',
      badge: lang === 'bn' ? `${r.discountPct}% ছাড়` : `${r.discountPct}% OFF`,
      text: `${displayName} · ${r.area}`,
      meta: lang === 'bn' ? 'অর্ডার করুন →' : 'Order →',
      restaurantSlug: r.slug,
    });
  }

  // Fallback notice so the marquee is never blank
  if (items.length === 0) {
    items.push({
      id: 'default-welcome',
      kind: 'notice',
      badge: lang === 'bn' ? 'আপডেট' : 'Update',
      text:
        lang === 'bn'
          ? 'গুলশান, বনানী ও বসুন্ধরায় দ্রুত ডেলিভারি ও নতুন অফার চালু আছে'
          : 'Fast delivery & fresh offers live across Gulshan, Banani & Bashundhara R/A',
      meta: lang === 'bn' ? 'মেনু দেখুন →' : 'Explore →',
    });
  }

  return items;
}
