export type RestaurantPricingMode = 'commission_deduct' | 'affiliate_markup';
export type AffiliateOrderActionKind = 'accept' | 'reject' | 'on_the_way' | 'delivered';

export interface AffiliatePriceCalculation {
  basePrice: number;
  customerPrice: number;
  affiliateCommission: number;
  pricingMode: RestaurantPricingMode;
}

export interface ParsedWebsiteMenuItem {
  name: string;
  nameBn: string;
  category: string;
  basePrice: number;
  description: string;
  imageUrl: string;
  inStock: boolean;
  sourceItemUrl: string;
}

export function normalizePricingMode(raw?: string | null): RestaurantPricingMode {
  return String(raw || '').trim().toLowerCase() === 'affiliate_markup'
    ? 'affiliate_markup'
    : 'commission_deduct';
}

export function computeAffiliateMarkedUpPrice(params: {
  basePrice: number;
  pricingMode?: RestaurantPricingMode | string | null;
  commissionType?: 'percentage' | 'fixed' | string | null;
  commissionRate?: number | string | null;
  fixedCommission?: number | null;
}): AffiliatePriceCalculation {
  const mode = normalizePricingMode(params.pricingMode);
  const safeBase = Math.max(1, Math.round(Number(params.basePrice) || 0));

  if (mode !== 'affiliate_markup') {
    return {
      basePrice: safeBase,
      customerPrice: safeBase,
      affiliateCommission: 0,
      pricingMode: 'commission_deduct',
    };
  }

  const cType = String(params.commissionType || 'percentage').trim().toLowerCase();
  if (cType === 'fixed') {
    const fixed = Math.max(0, Math.round(Number(params.fixedCommission) || 0));
    return {
      basePrice: safeBase,
      customerPrice: safeBase + fixed,
      affiliateCommission: fixed,
      pricingMode: 'affiliate_markup',
    };
  }

  const pct = Math.max(0, Math.min(200, Number(params.commissionRate) || 0));
  const markup = Math.round((safeBase * pct) / 100);
  return {
    basePrice: safeBase,
    customerPrice: safeBase + markup,
    affiliateCommission: markup,
    pricingMode: 'affiliate_markup',
  };
}

export function deriveBasePriceFromSitePrice(params: {
  sitePrice: number;
  commissionType?: 'percentage' | 'fixed' | string | null;
  commissionRate?: number | string | null;
  fixedCommission?: number | null;
}): number {
  const safeSite = Math.max(1, Math.round(Number(params.sitePrice) || 0));
  const cType = String(params.commissionType || 'percentage').trim().toLowerCase();
  if (cType === 'fixed') {
    const fixed = Math.max(0, Math.round(Number(params.fixedCommission) || 0));
    return Math.max(1, safeSite - fixed);
  }
  const pct = Math.max(0, Math.min(200, Number(params.commissionRate) || 0));
  if (pct <= 0) return safeSite;
  return Math.max(1, Math.round(safeSite / (1 + pct / 100)));
}

function isPrivateOrBlockedIpv4(host: string): boolean {
  const parts = host.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isSafeExternalMenuUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 1000) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) return false;
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === 'metadata.google.internal'
    ) {
      return false;
    }
    if (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return false;
    }
    if (isPrivateOrBlockedIpv4(host)) return false;
    return true;
  } catch {
    return false;
  }
}

function stripHtmlTags(raw: string): string {
  return String(raw || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveMaybeRelativeUrl(candidate: string, baseUrl: string): string {
  const clean = String(candidate || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/src/assets/')) return clean;
  try {
    const u = new URL(clean, baseUrl);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function parseBdtPriceValue(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.round(raw);
    return rounded >= 15 && rounded <= 35000 ? rounded : null;
  }
  const str = String(raw || '')
    .replace(/[০-৯]/g, (ch) => String('০১২৩৪৫৬৭৮৯'.indexOf(ch)))
    .replace(/,/g, '');
  const match =
    str.match(/(?:৳|BDT|Tk\.?|Taka)\s*([0-9]{2,5}(?:\.[0-9]{1,2})?)/i) ||
    str.match(/([0-9]{2,5}(?:\.[0-9]{1,2})?)\s*(?:৳|BDT|Tk\.?|Taka)/i) ||
    str.match(/^\s*([0-9]{2,5}(?:\.[0-9]{1,2})?)\s*$/);
  if (!match) return null;
  const num = Math.round(Number(match[1]));
  return num >= 15 && num <= 35000 ? num : null;
}

function pushUniqueParsedItem(
  list: ParsedWebsiteMenuItem[],
  seenNames: Set<string>,
  item: Omit<Partial<ParsedWebsiteMenuItem>, 'basePrice'> & { name?: string; basePrice?: number | null },
  defaults: { category: string; imageUrl: string; sourceUrl: string }
) {
  const cleanName = stripHtmlTags(item.name || '').slice(0, 120);
  const price = typeof item.basePrice === 'number' ? Math.round(item.basePrice) : null;
  if (!cleanName || cleanName.length < 2 || !price || price < 15 || price > 35000) {
    return;
  }
  const key = cleanName.toLowerCase().replace(/\s+/g, ' ');
  if (seenNames.has(key)) return;
  seenNames.add(key);

  const cleanBn = stripHtmlTags(item.nameBn || '') || cleanName;
  const cleanCat = stripHtmlTags(item.category || '') || defaults.category;
  const cleanDesc = stripHtmlTags(item.description || '').slice(0, 260);
  const img =
    resolveMaybeRelativeUrl(item.imageUrl || '', defaults.sourceUrl) || defaults.imageUrl;
  const itemUrl =
    resolveMaybeRelativeUrl(item.sourceItemUrl || '', defaults.sourceUrl) || defaults.sourceUrl;

  list.push({
    name: cleanName,
    nameBn: cleanBn,
    category: cleanCat,
    basePrice: price,
    description: cleanDesc,
    imageUrl: img,
    inStock: item.inStock !== false,
    sourceItemUrl: itemUrl,
  });
}

function collectJsonMenuObjects(
  node: unknown,
  currentCategory: string,
  out: Array<{
    name?: string;
    nameBn?: string;
    category?: string;
    basePrice?: number | null;
    description?: string;
    imageUrl?: string;
    inStock?: boolean;
    sourceItemUrl?: string;
  }>
) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) {
      collectJsonMenuObjects(child, currentCategory, out);
    }
    return;
  }
  const rec = node as Record<string, unknown>;
  const nodeType = String(rec['@type'] || '').toLowerCase();
  const nextCategory =
    nodeType.includes('menusection') && typeof rec.name === 'string'
      ? rec.name
      : typeof rec.category === 'string' && rec.category.trim()
      ? rec.category.trim()
      : currentCategory;

  const rawPrice =
    rec.basePrice ??
    rec.price ??
    rec.amount ??
    (rec.offers && typeof rec.offers === 'object'
      ? (rec.offers as Record<string, unknown>).price ??
        (rec.offers as Record<string, unknown>).lowPrice
      : undefined);

  const parsedPrice = parseBdtPriceValue(rawPrice);
  const rawName = typeof rec.name === 'string' ? rec.name : typeof rec.title === 'string' ? rec.title : '';

  if (rawName && parsedPrice !== null && !nodeType.includes('restaurant')) {
    const imgRaw = Array.isArray(rec.image)
      ? String(rec.image[0] || '')
      : typeof rec.image === 'string'
      ? rec.image
      : typeof rec.imageUrl === 'string'
      ? rec.imageUrl
      : '';
    const availabilityRaw =
      rec.offers && typeof rec.offers === 'object'
        ? String((rec.offers as Record<string, unknown>).availability || '')
        : '';
    const isOut =
      rec.inStock === false ||
      rec.isAvailable === false ||
      availabilityRaw.toLowerCase().includes('outofstock');
    out.push({
      name: rawName,
      nameBn: typeof rec.nameBn === 'string' ? rec.nameBn : rawName,
      category: nextCategory,
      basePrice: parsedPrice,
      description: typeof rec.description === 'string' ? rec.description : '',
      imageUrl: imgRaw,
      inStock: !isOut,
      sourceItemUrl: typeof rec.url === 'string' ? rec.url : '',
    });
  }

  for (const key of ['items', 'menu', 'menuItems', 'products', 'dishes', 'hasMenu', 'hasMenuSection', 'hasMenuItem', '@graph']) {
    if (rec[key]) {
      collectJsonMenuObjects(rec[key], nextCategory, out);
    }
  }
}

export function parseRestaurantWebsiteMenu(
  rawContent: string,
  options: {
    sourceUrl: string;
    defaultCategory?: string;
    fallbackImageUrl?: string;
  }
): ParsedWebsiteMenuItem[] {
  const trimmed = String(rawContent || '').trim();
  if (!trimmed) return [];

  const defaults = {
    category: options.defaultCategory || 'Specials',
    imageUrl:
      options.fallbackImageUrl || '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg',
    sourceUrl: options.sourceUrl,
  };

  const results: ParsedWebsiteMenuItem[] = [];
  const seenNames = new Set<string>();

  // 1. Direct JSON Feed or Array
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const collected: Parameters<typeof collectJsonMenuObjects>[2] = [];
      collectJsonMenuObjects(parsed, defaults.category, collected);
      for (const entry of collected) {
        pushUniqueParsedItem(results, seenNames, entry, defaults);
      }
      if (results.length > 0) return results.slice(0, 60);
    } catch {
      // Fall through to HTML parsing
    }
  }

  // 2. JSON-LD <script type="application/ld+json"> inside HTML
  const jsonLdRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null = null;
  while ((ldMatch = jsonLdRegex.exec(trimmed)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1].trim());
      const collected: Parameters<typeof collectJsonMenuObjects>[2] = [];
      collectJsonMenuObjects(parsed, defaults.category, collected);
      for (const entry of collected) {
        pushUniqueParsedItem(results, seenNames, entry, defaults);
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  if (results.length > 0) return results.slice(0, 60);

  // 3. Structured HTML menu cards / list items / table rows containing BDT prices
  const blockRegex =
    /<(article|li|tr|div)\b[^>]*(?:menu|item|dish|product|food|card|row)?[^>]*>([\s\S]{10,1800}?)<\/\1>/gi;
  let blockMatch: RegExpExecArray | null = null;
  while ((blockMatch = blockRegex.exec(trimmed)) !== null) {
    const chunk = blockMatch[2];
    const priceMatch = chunk.match(/(?:৳|BDT|Tk\.?|Taka)\s*([0-9০-৯,]{2,6})|([0-9০-৯,]{2,6})\s*(?:৳|BDT|Tk\.?|Taka)/i);
    if (!priceMatch) continue;
    const price = parseBdtPriceValue(priceMatch[0]);
    if (!price) continue;

    const titleMatch =
      chunk.match(/<(?:h[1-5]|strong|dt|th)[^>]*>([\s\S]*?)<\/(?:h[1-5]|strong|dt|th)>/i) ||
      chunk.match(/class=["'][^"']*(?:title|name|dish|item-name)[^"']*["'][^>]*>([\s\S]*?)<\/[a-z0-9]+>/i);

    let titleText = titleMatch ? stripHtmlTags(titleMatch[1]) : '';
    if (!titleText) {
      const strippedChunk = stripHtmlTags(chunk);
      const beforePrice = strippedChunk.split(priceMatch[0])[0]?.trim() || '';
      if (beforePrice.length >= 3 && beforePrice.length <= 90) {
        titleText = beforePrice;
      }
    }
    if (!titleText || titleText.length < 3 || titleText.length > 100) continue;

    const descMatch = chunk.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const imgMatch = chunk.match(/<img[^>]*src=["']([^"']+)["']/i);
    const linkMatch = chunk.match(/<a[^>]*href=["']([^"']+)["']/i);
    const descText = descMatch ? stripHtmlTags(descMatch[1]) : '';

    pushUniqueParsedItem(
      results,
      seenNames,
      {
        name: titleText,
        nameBn: titleText,
        category: defaults.category,
        basePrice: price,
        description: descText && descText !== titleText ? descText : '',
        imageUrl: imgMatch ? imgMatch[1] : '',
        sourceItemUrl: linkMatch ? linkMatch[1] : '',
        inStock: !/out of stock|sold out|unavailable/i.test(chunk),
      },
      defaults
    );
  }

  return results.slice(0, 60);
}

export interface AffiliateSyncFeedItemPreset {
  category: string;
  name: string;
  nameBn: string;
  basePrice: number;
  description: string;
  imageUrl: string;
}

const IMG_BIRIYANI = '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg';
const IMG_DESSERT = '/src/assets/images/food_cafe_dessert_1794831375892.jpg';
const IMG_KABAB = '/src/assets/images/food_tandoori_kabab_1794831377175.jpg';
const IMG_BURGER = '/src/assets/images/food_gourmet_burger_1794831375029.jpg';

export const PARTNER_WEBSITE_FEED_CATALOG: Array<{
  keywords: string[];
  websiteUrl: string;
  items: AffiliateSyncFeedItemPreset[];
}> = [
  {
    keywords: ['kacchi bhai', 'kacchibhai'],
    websiteUrl: 'https://kacchibhai.com',
    items: [
      {
        category: 'Biriyani',
        name: 'Basmati Mutton Kacchi (Half)',
        nameBn: 'বাসমতি খাসির কাচ্চি (হাফ)',
        basePrice: 300,
        description: 'Signature Kacchi Bhai aromatic basmati rice with tender mutton & potato.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        category: 'Biriyani',
        name: 'Basmati Mutton Kacchi (Full)',
        nameBn: 'বাসমতি খাসির কাচ্চি (ফুল)',
        basePrice: 540,
        description: 'Full plate basmati kacchi biriyani slow-cooked in spiced ghee.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        category: 'Biriyani',
        name: 'Kacchi Khadok Platter with Borhani & Firni',
        nameBn: 'কাচ্চি খাদক প্ল্যাটার (বোরহানি ও ফিরনিসহ)',
        basePrice: 440,
        description: 'Complete feast box featuring basmati kacchi, shahi borhani, and firni.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        category: 'Biriyani',
        name: 'Shahi Morog Polao (Special)',
        nameBn: 'শাহী মোরগ পোলাও (স্পেশাল)',
        basePrice: 270,
        description: 'Fragrant chinigura polao topped with traditional Dhaka chicken roast.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        category: 'Kabab',
        name: 'Beef Jali Kabab & Badam Sharbat Combo',
        nameBn: 'বিফ জালি কাবাব ও বাদাম শরবত',
        basePrice: 180,
        description: 'Crisp egg-crusted minced beef kabab paired with chilled badam sharbat.',
        imageUrl: IMG_KABAB,
      },
    ],
  },
  {
    keywords: ["sultan's dine", 'sultans dine', 'sultansdine'],
    websiteUrl: 'https://sultansdinebd.com',
    items: [
      {
        category: 'Biriyani',
        name: 'Kacchi Biryani (1 Person)',
        nameBn: 'সুলতানস ডাইন খাসির কাচ্চি',
        basePrice: 299,
        description: 'Iconic Old Dhaka style mutton kacchi cooked in copper handis.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        category: 'Biriyani',
        name: 'Kacchi Platter (Borhani + Roast + Firni)',
        nameBn: 'কাচ্চি প্ল্যাটার (রোস্ট, বোরহানি ও ফিরনি)',
        basePrice: 460,
        description: 'Sultan signature feast platter with chicken roast, borhani & firni.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        category: 'Coffee & Drinks',
        name: 'Sultan Shahi Borhani (250ml)',
        nameBn: 'সুলতান শাহী বোরহানি',
        basePrice: 75,
        description: 'Cool mint-yogurt spiced beverage brewed for rich biriyani meals.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
  {
    keywords: ['chillox'],
    websiteUrl: 'https://chilloxburgers.com',
    items: [
      {
        category: 'Burger',
        name: 'Beef Cheese Overload Burger',
        nameBn: 'বিফ চিজ ওভারলোড বার্গার',
        basePrice: 280,
        description: 'Flame-grilled beef patty with double cheddar & signature sauce.',
        imageUrl: IMG_BURGER,
      },
      {
        category: 'Burger',
        name: 'Smoky BBQ Beef Burger',
        nameBn: 'স্মোকি বিবিকিউ বিফ বার্গার',
        basePrice: 265,
        description: 'Chargrilled beef patty with hickory BBQ glaze and caramelized onions.',
        imageUrl: IMG_BURGER,
      },
    ],
  },
];

export function matchPartnerWebsiteFeedFallback(
  restaurantNameOrUrl: string
): { websiteUrl: string; items: ParsedWebsiteMenuItem[] } | null {
  const hay = String(restaurantNameOrUrl || '').toLowerCase();
  for (const preset of PARTNER_WEBSITE_FEED_CATALOG) {
    if (preset.keywords.some((kw) => hay.includes(kw))) {
      return {
        websiteUrl: preset.websiteUrl,
        items: preset.items.map((item) => ({
          ...item,
          inStock: true,
          sourceItemUrl: preset.websiteUrl,
        })),
      };
    }
  }
  return null;
}

export interface AffiliateMerchantEmailParams {
  origin: string;
  orderId: number;
  orderNumber: string;
  trackingUrl: string;
  acceptOrderUrl?: string;
  rejectOrderUrl?: string;
  dispatchDeliveryUrl?: string;
  deliverOrderUrl?: string;
  eventKind: 'new_order' | 'status_update';
  recipientRole?: 'restaurant' | 'admin';
  restaurantName: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  deliveryArea: string;
  deliveryAddress?: string | null;
  specialInstructions?: string | null;
  totalAmount: number;
  subtotal?: number;
  deliveryFee?: number;
  affiliateBaseSubtotal?: number;
  platformCommission?: number;
  restaurantEarnings?: number;
  pricingMode?: string | null;
  deliveryMode?: string | null;
  paymentMethod: string;
  paymentStatus?: string | null;
  paymentSplitMode?: string | null;
  status: string;
  statusNote?: string;
  riderName?: string | null;
  items?: Array<{
    name: string;
    quantity: number;
    unitPrice?: number;
    basePrice?: number | null;
    variation?: string;
    lineTotal: number;
  }>;
}

export function escapeHtmlText(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXmlSafe(str: string): string {
  return escapeHtmlText(str);
}

export function buildAffiliateMerchantOrderTemplate(input: AffiliateMerchantEmailParams): {
  subject: string;
  html: string;
  text: string;
} {
  const niceStatus = input.status.replace(/_/g, ' ').toUpperCase();
  const isNew = input.eventKind === 'new_order';
  const isSelfDelivery = String(input.deliveryMode || '').toLowerCase() === 'restaurant';
  const isPostDeliveryBkash =
    String(input.paymentSplitMode || '').toLowerCase() === 'pay_after_delivery_bkash';
  const isAffiliateMarkup =
    normalizePricingMode(input.pricingMode) === 'affiliate_markup' ||
    (Number(input.affiliateBaseSubtotal) || 0) > 0;

  const basePayout =
    (Number(input.affiliateBaseSubtotal) || 0) > 0
      ? Number(input.affiliateBaseSubtotal)
      : Number(input.restaurantEarnings) || input.totalAmount;

  const cleanOrderIdTag = input.orderNumber.startsWith('#')
    ? input.orderNumber
    : `#${input.orderNumber}`;

  const recipientRole: 'restaurant' | 'admin' =
    input.recipientRole === 'admin' ? 'admin' : 'restaurant';
  const isAdminRecipient = recipientRole === 'admin';

  const subject = isAdminRecipient
    ? isNew
      ? `[Admin Alert] New FOODRON Customer Order – ${cleanOrderIdTag} (${input.restaurantName})`
      : `[Admin Alert] FOODRON Order Update ${cleanOrderIdTag} (${niceStatus}) – ${input.restaurantName}`
    : isNew
    ? `New FOODRON Customer Order – ${cleanOrderIdTag}`
    : `FOODRON Order Update ${cleanOrderIdTag} (${niceStatus}) – ${input.restaurantName}`;

  const canRespond = ['pending_confirmation', 'confirmed'].includes(input.status);
  const actionButtonsHtml = [
    input.acceptOrderUrl && canRespond
      ? `<a href="${escapeXmlSafe(input.acceptOrderUrl)}" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;font-weight:bold;padding:11px 16px;border-radius:10px;font-size:13px;margin-right:8px;margin-bottom:8px;">✓ Accept Order · অর্ডার গ্রহণ করুন</a>`
      : '',
    input.rejectOrderUrl && canRespond
      ? `<a href="${escapeXmlSafe(input.rejectOrderUrl)}" style="display:inline-block;background:#DC2626;color:#ffffff;text-decoration:none;font-weight:bold;padding:11px 16px;border-radius:10px;font-size:13px;margin-right:8px;margin-bottom:8px;">✕ Reject Order · অর্ডার প্রত্যাখ্যান করুন</a>`
      : '',
    input.dispatchDeliveryUrl && ['accepted', 'preparing', 'ready'].includes(input.status)
      ? `<a href="${escapeXmlSafe(input.dispatchDeliveryUrl)}" style="display:inline-block;background:#2563EB;color:#ffffff;text-decoration:none;font-weight:bold;padding:11px 16px;border-radius:10px;font-size:13px;margin-right:8px;margin-bottom:8px;">🛵 Out for Delivery · রাইডার বের হয়েছে</a>`
      : '',
    input.deliverOrderUrl && ['accepted', 'preparing', 'ready', 'on_the_way'].includes(input.status)
      ? `<a href="${escapeXmlSafe(input.deliverOrderUrl)}" style="display:inline-block;background:#E21B70;color:#ffffff;text-decoration:none;font-weight:bold;padding:11px 16px;border-radius:10px;font-size:13px;margin-right:8px;margin-bottom:8px;">✅ Mark Delivered · ডেলিভারি সম্পন্ন</a>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  const itemsList = Array.isArray(input.items) ? input.items : [];
  const itemsRowsHtml = itemsList
    .slice(0, 25)
    .map((it) => {
      const unitPrice = Number(it.unitPrice || Math.round(it.lineTotal / Math.max(1, it.quantity)));
      const baseLine =
        typeof it.basePrice === 'number' && it.basePrice > 0
          ? it.basePrice * it.quantity
          : it.lineTotal;
      return `<tr style="border-top:1px solid #F3F4F6;">
        <td style="padding:8px 6px;"><strong>${it.quantity}x</strong> ${escapeXmlSafe(it.name)}${
        it.variation ? ` <span style="color:#6B7280;">(${escapeXmlSafe(it.variation)})</span>` : ''
      }</td>
        <td style="padding:8px 6px;text-align:right;color:#4B5563;">৳${unitPrice}</td>
        <td style="padding:8px 6px;text-align:right;color:#047857;font-weight:bold;">৳${baseLine}</td>
        <td style="padding:8px 6px;text-align:right;font-weight:bold;color:#111827;">৳${it.lineTotal}</td>
      </tr>`;
    })
    .join('');

  const settlementSummaryHtml = `
    <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:12px 14px;margin:12px 0;font-size:12px;color:#065F46;">
      <p style="margin:0 0 6px;font-weight:bold;font-size:13px;">FOODRON Order Settlement &amp; Fulfillment Info</p>
      <p style="margin:3px 0;"><strong>Delivery Mode:</strong> ${
        isSelfDelivery
          ? 'Restaurant Own Delivery Rider (ডেলিভারি আপনার নিজস্ব রাইডার দিয়ে সম্পন্ন করুন)'
          : 'FOODRON / Platform Delivery Fleet'
      }</p>
      <p style="margin:3px 0;"><strong>Restaurant Payable Value:</strong> ৳${basePayout}</p>
      ${
        isAffiliateMarkup && typeof input.platformCommission === 'number'
          ? `<p style="margin:3px 0;"><strong>Customer Subtotal (incl. FOODRON Commission ৳${input.platformCommission}):</strong> ৳${
              input.subtotal ?? input.totalAmount
            }</p>`
          : ''
      }
      <p style="margin:3px 0;"><strong>Payment Method:</strong> ${
        isPostDeliveryBkash
          ? 'bKash on site after delivery completes (ডেলিভারি সম্পন্ন হলে গ্রাহক সাইট থেকে বিকাশে পেমেন্ট করবে).'
          : `${escapeXmlSafe(String(input.paymentMethod || 'cod').toUpperCase())} (${escapeXmlSafe(
              String(input.paymentStatus || 'pending').toUpperCase()
            )})`
      }</p>
    </div>
  `;

  const customerEmailText = input.customerEmail?.trim() ? input.customerEmail.trim() : 'Not provided';
  const instructionsText = input.specialInstructions?.trim() ? input.specialInstructions.trim() : 'None';

  const roleBadgeHtml = isAdminRecipient
    ? `<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#111827;color:#ffffff;font-size:10px;font-weight:bold;letter-spacing:0.05em;text-transform:uppercase;margin-bottom:8px;">TO: PLATFORM ADMIN · অ্যাডমিন নোটিফিকেশন</span>`
    : `<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#FFF0F6;border:1px solid #FBCFE8;color:#E21B70;font-size:10px;font-weight:bold;letter-spacing:0.05em;text-transform:uppercase;margin-bottom:8px;">TO: RESTAURANT OWNER · রেস্টুরেন্ট মালিক</span>`;

  const greetingHtml = isAdminRecipient
    ? `<p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:#111827;">Dear Admin (Foodron BD Operations),</p>
       <p style="margin:0 0 12px;font-size:12px;color:#4B5563;">প্রিয় অ্যাডমিন, প্ল্যাটফর্মের নতুন অর্ডার/স্টোর আপডেট মনিটরিং তথ্য নিচে দেওয়া হলো:</p>`
    : `<p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:#111827;">Dear ${escapeXmlSafe(
        input.restaurantName
      )} Partner (Restaurant Owner),</p>
       <p style="margin:0 0 12px;font-size:12px;color:#4B5563;">প্রিয় ${escapeXmlSafe(
         input.restaurantName
       )} পার্টনার, আপনার রেস্টুরেন্টের অর্ডার বিস্তারিত নিচে দেওয়া হলো:</p>`;

  const html = `<!doctype html>
<html>
  <body style="font-family:Arial,sans-serif;background:#F8F9FA;padding:24px;color:#2E3138;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;border:1px solid #E5E7EB;">
      ${roleBadgeHtml}
      <p style="margin:0 0 4px;font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;color:#E21B70;">${
        isAdminRecipient
          ? 'FOODRON Platform Admin Monitoring · Dhaka'
          : 'FOODRON Restaurant Partner Dispatch · Dhaka'
      }</p>
      <h2 style="margin:0 0 4px;font-size:20px;color:#111827;">${
        isNew ? `New FOODRON Customer Order – ${escapeXmlSafe(cleanOrderIdTag)}` : `Order Update ${escapeXmlSafe(cleanOrderIdTag)}`
      }</h2>
      <p style="margin:0 0 12px;font-size:13px;color:#E21B70;font-weight:bold;">${escapeXmlSafe(
        input.restaurantName
      )} · Status: ${escapeXmlSafe(niceStatus)}</p>
      ${greetingHtml}

      <div style="background:#FFF7FA;border:1px solid #FBCFE8;border-radius:12px;padding:14px;font-size:13px;margin-bottom:14px;">
        <p style="margin:3px 0;"><strong>Order ID:</strong> ${escapeXmlSafe(cleanOrderIdTag)}</p>
        <p style="margin:3px 0;"><strong>Customer Name:</strong> ${escapeXmlSafe(input.customerName)}</p>
        <p style="margin:3px 0;"><strong>Customer Phone:</strong> ${escapeXmlSafe(input.customerPhone || 'N/A')}</p>
        <p style="margin:3px 0;"><strong>Customer Email:</strong> ${escapeXmlSafe(customerEmailText)}</p>
        <p style="margin:3px 0;"><strong>Delivery Area:</strong> ${escapeXmlSafe(input.deliveryArea)}</p>
        <p style="margin:3px 0;"><strong>Delivery Address:</strong> ${escapeXmlSafe(input.deliveryAddress || 'Dhaka')}</p>
        <p style="margin:3px 0;"><strong>Special Instructions:</strong> ${escapeXmlSafe(instructionsText)}</p>
        <p style="margin:3px 0;"><strong>Total Amount:</strong> ৳${input.totalAmount}${
    typeof input.deliveryFee === 'number' ? ` (incl. ৳${input.deliveryFee} delivery)` : ''
  }</p>
      </div>

      ${settlementSummaryHtml}

      ${
        itemsRowsHtml
          ? `<table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
              <thead>
                <tr style="background:#F9FAFB;color:#6B7280;text-align:left;">
                  <th style="padding:8px 6px;">Item &amp; Qty</th>
                  <th style="padding:8px 6px;text-align:right;">Unit Price</th>
                  <th style="padding:8px 6px;text-align:right;">Base</th>
                  <th style="padding:8px 6px;text-align:right;">Total</th>
                </tr>
              </thead>
              <tbody>${itemsRowsHtml}</tbody>
            </table>`
          : ''
      }

      ${actionButtonsHtml ? `<div style="margin:16px 0 8px;">${actionButtonsHtml}</div>` : ''}

      <a href="${escapeXmlSafe(input.trackingUrl)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;font-weight:bold;padding:10px 16px;border-radius:10px;font-size:12px;">Open Live Tracking View</a>
      <p style="margin:10px 0 0;font-size:11px;color:#6B7280;word-break:break-all;">Tracking Link: ${escapeXmlSafe(
        input.trackingUrl
      )}</p>
    </div>
  </body>
</html>`;

  const itemsText = itemsList
    .map(
      (it) =>
        `- ${it.quantity}x ${it.name}${it.variation ? ` (${it.variation})` : ''} @ BDT ${
          it.unitPrice || Math.round(it.lineTotal / Math.max(1, it.quantity))
        } = BDT ${it.lineTotal}`
    )
    .join('\n');

  const text = `${input.restaurantName} - Order ${cleanOrderIdTag} (${niceStatus})
Order ID: ${cleanOrderIdTag}
Customer Name: ${input.customerName}
Customer Phone: ${input.customerPhone || 'N/A'}
Customer Email: ${customerEmailText}
Delivery Area: ${input.deliveryArea}
Delivery Address: ${input.deliveryAddress || 'Dhaka'}
Special Instructions: ${instructionsText}
Items:
${itemsText}
Total Amount: BDT ${input.totalAmount}
${input.acceptOrderUrl && canRespond ? `Accept Order: ${input.acceptOrderUrl}\n` : ''}${
    input.rejectOrderUrl && canRespond ? `Reject Order: ${input.rejectOrderUrl}\n` : ''
  }${input.dispatchDeliveryUrl ? `Out for Delivery: ${input.dispatchDeliveryUrl}\n` : ''}${
    input.deliverOrderUrl ? `Mark Delivered: ${input.deliverOrderUrl}\n` : ''
  }Track Order: ${input.trackingUrl}`;

  return { subject, html, text };
}
