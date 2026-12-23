import type { Coupon, Lang, Restaurant, StorefrontProduct } from '../types/marketplace';
import { localizeCouponTitle } from './i18n';
import { formatBdt } from './marketplace-logic';
import {
  type OfferCountdownSource,
  isCouponExpired,
  resolveOfferEndsAtMs,
} from './offer-countdown';

export type SidebarOfferKind = 'coupon' | 'product' | 'store';

export interface SidebarOfferPriceDetails {
  primaryLabel: string;
  originalPrice?: number;
  offerPrice?: number;
  savingsAmount?: number;
  savingsPct?: number;
  minOrder?: number;
  maxDiscount?: number;
  deliveryFee?: number;
  exampleOriginal?: number;
  examplePayable?: number;
}

export interface SidebarOfferSlide {
  id: string;
  kind: SidebarOfferKind;
  title: string;
  subtitle: string;
  badgeText: string;
  imageUrl?: string;
  fallbackImageUrl?: string;
  couponCode?: string;
  restaurantSlug?: string;
  restaurantName?: string;
  product?: StorefrontProduct;
  priceDetails: SidebarOfferPriceDetails;
  endsAtMs: number;
  isExplicitExpiry: boolean;
  timeSource: OfferCountdownSource;
}

export interface BuildSidebarOffersInput {
  coupons: Coupon[];
  products: StorefrontProduct[];
  restaurants: Restaurant[];
  lang: Lang;
  maxProductOffers?: number;
  maxStoreOffers?: number;
  nowMs?: number;
}

function computeCouponExample(coupon: Coupon): {
  exampleOriginal?: number;
  examplePayable?: number;
  savingsAmount?: number;
} {
  const baseOrder = Math.max(coupon.minOrder || 300, 300);
  if (coupon.type === 'percentage') {
    const rawSave = Math.round((baseOrder * coupon.value) / 100);
    const cappedSave = coupon.maxDiscount > 0 ? Math.min(rawSave, coupon.maxDiscount) : rawSave;
    if (cappedSave <= 0) return {};
    return {
      exampleOriginal: baseOrder,
      examplePayable: Math.max(0, baseOrder - cappedSave),
      savingsAmount: cappedSave,
    };
  }
  if (coupon.type === 'fixed') {
    const save = Math.min(baseOrder, Math.max(0, Math.round(coupon.value)));
    if (save <= 0) return {};
    return {
      exampleOriginal: baseOrder,
      examplePayable: Math.max(0, baseOrder - save),
      savingsAmount: save,
    };
  }
  return {};
}

export function buildSidebarOffers({
  coupons,
  products,
  restaurants,
  lang,
  maxProductOffers = 10,
  maxStoreOffers = 8,
  nowMs = Date.now(),
}: BuildSidebarOffersInput): SidebarOfferSlide[] {
  const isBn = lang === 'bn';
  const restaurantById = new Map<number, Restaurant>();
  for (const r of restaurants) restaurantById.set(r.id, r);

  const slides: SidebarOfferSlide[] = [];
  const couponRestaurantIds = new Set<number>();

  // 1. Active & Non-Expired Coupons (sitewide + store-specific)
  const activeCoupons = coupons.filter(
    (c) => c.isActive && !isCouponExpired(c.expiresAt, nowMs)
  );
  for (const c of activeCoupons) {
    const scopedRest = c.restaurantId ? restaurantById.get(c.restaurantId) : undefined;
    if (scopedRest) couponRestaurantIds.add(scopedRest.id);

    const example = computeCouponExample(c);
    const resolvedEnd = resolveOfferEndsAtMs({
      expiresAt: c.expiresAt ?? null,
      restaurant: scopedRest ?? null,
      nowMs,
    });
    const primaryLabel =
      c.type === 'free_delivery'
        ? isBn
          ? 'ফ্রি ডেলিভারি'
          : 'Free Delivery'
        : c.type === 'percentage'
        ? isBn
          ? `${c.value}% ছাড়`
          : `${c.value}% OFF`
        : isBn
        ? `${formatBdt(c.value, lang)} ছাড়`
        : `${formatBdt(c.value, lang)} OFF`;

    const badgeText =
      c.type === 'free_delivery'
        ? isBn
          ? '৳০ ফি'
          : '৳0 FEE'
        : c.type === 'percentage'
        ? `-${c.value}%`
        : `-${formatBdt(c.value, lang)}`;

    slides.push({
      id: `coupon-${c.id}`,
      kind: 'coupon',
      title: localizeCouponTitle(c.code, c.title, lang),
      subtitle: scopedRest
        ? isBn
          ? scopedRest.nameBn || scopedRest.name
          : scopedRest.name
        : isBn
        ? 'সব অনুমোদিত স্টোরে প্রযোজ্য'
        : 'Valid across eligible stores',
      badgeText,
      couponCode: c.code,
      restaurantSlug: scopedRest?.slug,
      restaurantName: scopedRest
        ? isBn
          ? scopedRest.nameBn || scopedRest.name
          : scopedRest.name
        : undefined,
      priceDetails: {
        primaryLabel,
        minOrder: c.minOrder > 0 ? c.minOrder : undefined,
        maxDiscount: c.type === 'percentage' && c.maxDiscount > 0 ? c.maxDiscount : undefined,
        deliveryFee: c.type === 'free_delivery' ? 0 : undefined,
        exampleOriginal: example.exampleOriginal,
        examplePayable: example.examplePayable,
        savingsAmount: example.savingsAmount,
      },
      endsAtMs: resolvedEnd.endsAtMs,
      isExplicitExpiry: resolvedEnd.isExplicitExpiry,
      timeSource: resolvedEnd.source,
    });
  }

  // 2. Discounted Products (sorted by largest savings percentage, then savings BDT)
  const discountedProducts = products
    .filter(
      (p) =>
        p.inStock &&
        p.isAvailable &&
        typeof p.discountPrice === 'number' &&
        p.discountPrice > 0 &&
        p.discountPrice < p.price
    )
    .map((p) => {
      const offerPrice = p.discountPrice as number;
      const savingsAmount = Math.max(0, p.price - offerPrice);
      const savingsPct = Math.round((savingsAmount / p.price) * 100);
      return { product: p, offerPrice, savingsAmount, savingsPct };
    })
    .sort((a, b) => b.savingsPct - a.savingsPct || b.savingsAmount - a.savingsAmount)
    .slice(0, maxProductOffers);

  for (const { product, offerPrice, savingsAmount, savingsPct } of discountedProducts) {
    const productRest = restaurantById.get(product.restaurantId) ?? null;
    const resolvedEnd = resolveOfferEndsAtMs({
      expiresAt: null,
      restaurant: productRest,
      nowMs,
    });
    slides.push({
      id: `product-${product.id}`,
      kind: 'product',
      title: isBn ? product.nameBn || product.name : product.name,
      subtitle: isBn
        ? product.restaurantNameBn || product.restaurantName
        : product.restaurantName,
      badgeText: `-${savingsPct}%`,
      imageUrl: product.imageUrl,
      fallbackImageUrl: product.restaurantCoverUrl,
      restaurantSlug: product.restaurantSlug,
      restaurantName: isBn
        ? product.restaurantNameBn || product.restaurantName
        : product.restaurantName,
      product,
      priceDetails: {
        primaryLabel: formatBdt(offerPrice, lang),
        originalPrice: product.price,
        offerPrice,
        savingsAmount,
        savingsPct,
        minOrder: product.minOrder > 0 ? product.minOrder : undefined,
      },
      endsAtMs: resolvedEnd.endsAtMs,
      isExplicitExpiry: resolvedEnd.isExplicitExpiry,
      timeSource: resolvedEnd.source,
    });
  }

  // 3. Store-level percentage discounts (avoid duplicating restaurants already featured by coupon)
  const discountedStores = restaurants
    .filter((r) => r.status === 'approved' && r.discountPct > 0 && !couponRestaurantIds.has(r.id))
    .sort((a, b) => b.discountPct - a.discountPct)
    .slice(0, maxStoreOffers);

  for (const r of discountedStores) {
    const baseMin = Math.max(r.minOrder || 300, 300);
    const estSave = Math.round((baseMin * r.discountPct) / 100);
    const resolvedEnd = resolveOfferEndsAtMs({
      expiresAt: null,
      restaurant: r,
      nowMs,
    });
    slides.push({
      id: `store-${r.id}`,
      kind: 'store',
      title: isBn ? r.nameBn || r.name : r.name,
      subtitle: `${r.area} · ${r.cuisine}`,
      badgeText: `-${r.discountPct}%`,
      imageUrl: r.coverUrl || r.logoUrl || undefined,
      restaurantSlug: r.slug,
      restaurantName: isBn ? r.nameBn || r.name : r.name,
      priceDetails: {
        primaryLabel: isBn ? `${r.discountPct}% পর্যন্ত ছাড়` : `Up to ${r.discountPct}% OFF`,
        savingsPct: r.discountPct,
        minOrder: r.minOrder > 0 ? r.minOrder : undefined,
        deliveryFee: r.deliveryFee >= 0 ? r.deliveryFee : undefined,
        exampleOriginal: baseMin,
        examplePayable: Math.max(0, baseMin - estSave),
        savingsAmount: estSave,
      },
      endsAtMs: resolvedEnd.endsAtMs,
      isExplicitExpiry: resolvedEnd.isExplicitExpiry,
      timeSource: resolvedEnd.source,
    });
  }

  return slides;
}
