import type { Lang } from '../types/marketplace.ts';

export type ProductStockUnit = 'kg' | 'g' | 'liter' | 'ml' | 'pcs' | 'pack' | 'dozen' | 'box';

export interface ProductStockUnitMeta {
  value: ProductStockUnit;
  shortEn: string;
  shortBn: string;
  labelEn: string;
  labelBn: string;
  step: number;
  quickRestockQty: number;
  lowStockThreshold: number;
}

export const PRODUCT_STOCK_UNITS: ProductStockUnitMeta[] = [
  {
    value: 'kg',
    shortEn: 'kg',
    shortBn: 'কেজি',
    labelEn: 'Kilogram (kg)',
    labelBn: 'কেজি (kg)',
    step: 0.5,
    quickRestockQty: 10,
    lowStockThreshold: 5,
  },
  {
    value: 'g',
    shortEn: 'g',
    shortBn: 'গ্রাম',
    labelEn: 'Gram (g)',
    labelBn: 'গ্রাম (g)',
    step: 100,
    quickRestockQty: 500,
    lowStockThreshold: 500,
  },
  {
    value: 'liter',
    shortEn: 'L',
    shortBn: 'লিটার',
    labelEn: 'Liter (L)',
    labelBn: 'লিটার (L)',
    step: 0.5,
    quickRestockQty: 10,
    lowStockThreshold: 5,
  },
  {
    value: 'ml',
    shortEn: 'ml',
    shortBn: 'মিলি',
    labelEn: 'Milliliter (ml)',
    labelBn: 'মিলি (ml)',
    step: 100,
    quickRestockQty: 500,
    lowStockThreshold: 500,
  },
  {
    value: 'pcs',
    shortEn: 'pic',
    shortBn: 'পিস',
    labelEn: 'Piece (Pic / Pcs)',
    labelBn: 'পিস (Pic / Pcs)',
    step: 1,
    quickRestockQty: 12,
    lowStockThreshold: 5,
  },
  {
    value: 'pack',
    shortEn: 'pack',
    shortBn: 'প্যাকেট',
    labelEn: 'Pack / Packet',
    labelBn: 'প্যাকেট (Pack)',
    step: 1,
    quickRestockQty: 10,
    lowStockThreshold: 5,
  },
  {
    value: 'dozen',
    shortEn: 'dozen',
    shortBn: 'ডজন',
    labelEn: 'Dozen (12 pcs)',
    labelBn: 'ডজন (১২ পিস)',
    step: 1,
    quickRestockQty: 5,
    lowStockThreshold: 3,
  },
  {
    value: 'box',
    shortEn: 'box',
    shortBn: 'বক্স',
    labelEn: 'Box / Carton',
    labelBn: 'বক্স (Box)',
    step: 1,
    quickRestockQty: 6,
    lowStockThreshold: 3,
  },
];

const UNIT_META_MAP = new Map<ProductStockUnit, ProductStockUnitMeta>(
  PRODUCT_STOCK_UNITS.map((u) => [u.value, u])
);

export function normalizeProductStockUnit(raw?: string | null): ProductStockUnit {
  const clean = String(raw || '')
    .trim()
    .toLowerCase();
  if (clean === 'kg' || clean === 'kgs' || clean === 'kilogram' || clean === 'kilograms' || clean === 'কেজি') {
    return 'kg';
  }
  if (clean === 'g' || clean === 'gm' || clean === 'gms' || clean === 'gram' || clean === 'grams' || clean === 'গ্রাম') {
    return 'g';
  }
  if (
    clean === 'liter' ||
    clean === 'liters' ||
    clean === 'litre' ||
    clean === 'litres' ||
    clean === 'l' ||
    clean === 'ltr' ||
    clean === 'লিটার'
  ) {
    return 'liter';
  }
  if (clean === 'ml' || clean === 'milliliter' || clean === 'millilitre' || clean === 'মিলি') {
    return 'ml';
  }
  if (
    clean === 'pcs' ||
    clean === 'pc' ||
    clean === 'pic' ||
    clean === 'pics' ||
    clean === 'piece' ||
    clean === 'pieces' ||
    clean === 'পিস'
  ) {
    return 'pcs';
  }
  if (clean === 'pack' || clean === 'packs' || clean === 'pkt' || clean === 'packet' || clean === 'প্যাকেট') {
    return 'pack';
  }
  if (clean === 'dozen' || clean === 'doz' || clean === 'ডজন') {
    return 'dozen';
  }
  if (clean === 'box' || clean === 'boxes' || clean === 'carton' || clean === 'বক্স') {
    return 'box';
  }
  return 'pcs';
}

export function getProductStockUnitMeta(unit?: string | null): ProductStockUnitMeta {
  const normalized = normalizeProductStockUnit(unit);
  return UNIT_META_MAP.get(normalized) ?? PRODUCT_STOCK_UNITS[4];
}

export function sanitizePositiveDecimal(raw: unknown, allowZero = false): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  if (allowZero ? num < 0 : num <= 0) return null;
  return Math.round(num * 100) / 100;
}

export function inferProductPackMeta(
  productName?: string | null,
  explicitUnit?: string | null,
  explicitMeasure?: unknown
): { stockUnit: ProductStockUnit; unitMeasure: number | null } {
  const cleanMeasure = sanitizePositiveDecimal(explicitMeasure, false);
  if (explicitUnit && String(explicitUnit).trim()) {
    return {
      stockUnit: normalizeProductStockUnit(explicitUnit),
      unitMeasure: cleanMeasure,
    };
  }

  const text = String(productName || '');
  const kgMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|কেজি)\b/i);
  if (kgMatch) return { stockUnit: 'kg', unitMeasure: sanitizePositiveDecimal(kgMatch[1]) };

  const mlMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:ml|মিলি)\b/i);
  if (mlMatch) return { stockUnit: 'ml', unitMeasure: sanitizePositiveDecimal(mlMatch[1]) };

  const literMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:l|ltr|liter|liters|litre|litres|লিটার)\b/i);
  if (literMatch) return { stockUnit: 'liter', unitMeasure: sanitizePositiveDecimal(literMatch[1]) };

  const gramMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams|গ্রাম)\b/i);
  if (gramMatch) return { stockUnit: 'g', unitMeasure: sanitizePositiveDecimal(gramMatch[1]) };

  const pcsMatch = text.match(/(\d+)\s*(?:pcs|pc|pic|pics|pieces|piece|পিস)\b/i);
  if (pcsMatch) return { stockUnit: 'pcs', unitMeasure: sanitizePositiveDecimal(pcsMatch[1]) };

  const dozenMatch = text.match(/(\d+)\s*(?:dozen|doz|ডজন)\b/i);
  if (dozenMatch) return { stockUnit: 'dozen', unitMeasure: sanitizePositiveDecimal(dozenMatch[1]) };

  const packMatch = text.match(/(\d+)\s*(?:pack|packs|pkt|packet|প্যাকেট)\b/i);
  if (packMatch) return { stockUnit: 'pack', unitMeasure: sanitizePositiveDecimal(packMatch[1]) };

  return { stockUnit: 'pcs', unitMeasure: cleanMeasure };
}

export function formatNumericStockValue(value: number, lang: Lang): string {
  const rounded = Math.round(value * 100) / 100;
  const raw = Number.isInteger(rounded) ? String(rounded) : String(rounded);
  if (lang !== 'bn') return raw;
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return raw.replace(/\d/g, (d) => bnDigits[Number(d)] ?? d);
}

export function formatProductPackLabel(
  unitMeasure: number | null | undefined,
  stockUnit: string | null | undefined,
  lang: Lang
): string {
  const meta = getProductStockUnitMeta(stockUnit);
  const unitLabel = lang === 'bn' ? meta.shortBn : meta.shortEn;
  const cleanMeasure = sanitizePositiveDecimal(unitMeasure, false);
  if (cleanMeasure !== null) {
    return `${formatNumericStockValue(cleanMeasure, lang)} ${unitLabel}`;
  }
  return unitLabel;
}

export function isProductLowStock(
  inStock: boolean | null | undefined,
  stockQuantity: number | null | undefined,
  stockUnit: string | null | undefined
): boolean {
  if (inStock === false) return false;
  const qty = sanitizePositiveDecimal(stockQuantity, true);
  if (qty === null || qty <= 0) return false;
  const meta = getProductStockUnitMeta(stockUnit);
  return qty <= meta.lowStockThreshold;
}

export type StockDisplayTone = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface ProductStockDisplayMeta {
  tone: StockDisplayTone;
  isOrderable: boolean;
  label: string;
  shortLabel: string;
  packLabel: string;
  resolvedUnit: ProductStockUnit;
  resolvedMeasure: number | null;
  resolvedQuantity: number | null;
}

export function getProductStockDisplayMeta(params: {
  inStock?: boolean | null;
  isAvailable?: boolean | null;
  stockQuantity?: number | null;
  stockUnit?: string | null;
  unitMeasure?: number | null;
  productName?: string | null;
  lang: Lang;
}): ProductStockDisplayMeta {
  const { lang } = params;
  const inferred = inferProductPackMeta(params.productName, params.stockUnit, params.unitMeasure);
  const unitMeta = getProductStockUnitMeta(inferred.stockUnit);
  const unitShort = lang === 'bn' ? unitMeta.shortBn : unitMeta.shortEn;
  const qty = sanitizePositiveDecimal(params.stockQuantity, true);
  const packLabel = formatProductPackLabel(inferred.unitMeasure, inferred.stockUnit, lang);
  const isAvailable = params.isAvailable !== false;
  const isOut = params.inStock === false || !isAvailable || (qty !== null && qty <= 0);

  if (isOut) {
    return {
      tone: 'out_of_stock',
      isOrderable: false,
      label: lang === 'bn' ? 'স্টক শেষ' : 'Out of Stock',
      shortLabel: lang === 'bn' ? '০ ' + unitShort : '0 ' + unitShort,
      packLabel,
      resolvedUnit: inferred.stockUnit,
      resolvedMeasure: inferred.unitMeasure,
      resolvedQuantity: qty,
    };
  }

  if (qty !== null && isProductLowStock(true, qty, inferred.stockUnit)) {
    const qtyStr = formatNumericStockValue(qty, lang);
    return {
      tone: 'low_stock',
      isOrderable: true,
      label: lang === 'bn' ? `কম স্টক: ${qtyStr} ${unitShort}` : `Low: ${qtyStr} ${unitShort} left`,
      shortLabel: `${qtyStr} ${unitShort}`,
      packLabel,
      resolvedUnit: inferred.stockUnit,
      resolvedMeasure: inferred.unitMeasure,
      resolvedQuantity: qty,
    };
  }

  if (qty !== null) {
    const qtyStr = formatNumericStockValue(qty, lang);
    return {
      tone: 'in_stock',
      isOrderable: true,
      label: lang === 'bn' ? `স্টকে আছে: ${qtyStr} ${unitShort}` : `${qtyStr} ${unitShort} in stock`,
      shortLabel: `${qtyStr} ${unitShort}`,
      packLabel,
      resolvedUnit: inferred.stockUnit,
      resolvedMeasure: inferred.unitMeasure,
      resolvedQuantity: qty,
    };
  }

  return {
    tone: 'in_stock',
    isOrderable: true,
    label: lang === 'bn' ? `স্টকে আছে (${unitShort})` : `In Stock (${unitShort})`,
    shortLabel: unitShort,
    packLabel,
    resolvedUnit: inferred.stockUnit,
    resolvedMeasure: inferred.unitMeasure,
    resolvedQuantity: null,
  };
}

export function stepProductStockQuantity(params: {
  currentQty?: number | null;
  direction: 1 | -1;
  stockUnit?: string | null;
  customStep?: number;
}): { stockQuantity: number; inStock: boolean } {
  const unitMeta = getProductStockUnitMeta(params.stockUnit);
  const step =
    typeof params.customStep === 'number' && params.customStep > 0
      ? params.customStep
      : unitMeta.step;
  const base = sanitizePositiveDecimal(params.currentQty, true) ?? 0;
  const next = Math.max(0, Math.round((base + params.direction * step) * 100) / 100);
  return {
    stockQuantity: next,
    inStock: next > 0,
  };
}

export function resolveRestockPayloadForUnit(
  stockUnit?: string | null,
  currentQty?: number | null
): { inStock: true; stockQuantity: number } {
  const unitMeta = getProductStockUnitMeta(stockUnit);
  const cleanQty = sanitizePositiveDecimal(currentQty, true);
  if (cleanQty !== null && cleanQty > 0) {
    return { inStock: true, stockQuantity: cleanQty };
  }
  return { inStock: true, stockQuantity: unitMeta.quickRestockQty };
}
