import React, { useEffect, useState } from 'react';
import { Check, Loader2, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  getProductStockDisplayMeta,
  getProductStockUnitMeta,
  PRODUCT_STOCK_UNITS,
  resolveRestockPayloadForUnit,
  sanitizePositiveDecimal,
  stepProductStockQuantity,
  type ProductStockUnit,
} from '../lib/product-stock-logic';
import type { FoodItem, Lang } from '../types/marketplace';

interface ProductStockControlBarProps {
  item: FoodItem;
  lang: Lang;
  busy?: boolean;
  compact?: boolean;
  onUpdateStock: (
    item: FoodItem,
    patch: {
      inStock?: boolean;
      stockUnit?: ProductStockUnit;
      stockQuantity?: number | null;
      unitMeasure?: number | null;
    }
  ) => Promise<void> | void;
}

export const ProductStockControlBar: React.FC<ProductStockControlBarProps> = ({
  item,
  lang,
  busy = false,
  compact = false,
  onUpdateStock,
}) => {
  const bn = lang === 'bn';
  const stockMeta = getProductStockDisplayMeta({
    inStock: item.inStock,
    isAvailable: item.isAvailable,
    stockQuantity: item.stockQuantity,
    stockUnit: item.stockUnit,
    unitMeasure: item.unitMeasure,
    productName: item.name,
    lang,
  });

  const [qtyDraft, setQtyDraft] = useState<string>(
    item.stockQuantity !== null && item.stockQuantity !== undefined
      ? String(item.stockQuantity)
      : ''
  );

  useEffect(() => {
    setQtyDraft(
      item.stockQuantity !== null && item.stockQuantity !== undefined
        ? String(item.stockQuantity)
        : ''
    );
  }, [item.stockQuantity]);

  const currentCleanQty = sanitizePositiveDecimal(item.stockQuantity, true);
  const parsedDraft = qtyDraft.trim() === '' ? null : sanitizePositiveDecimal(qtyDraft, true);
  const isDirty = parsedDraft !== currentCleanQty && (qtyDraft.trim() === '' || parsedDraft !== null);
  const unitMeta = getProductStockUnitMeta(stockMeta.resolvedUnit);

  const commitDraftQty = async () => {
    if (busy) return;
    if (qtyDraft.trim() === '') {
      await onUpdateStock(item, { stockQuantity: null, inStock: true });
      return;
    }
    const nextQty = sanitizePositiveDecimal(qtyDraft, true);
    if (nextQty === null) return;
    await onUpdateStock(item, {
      stockQuantity: nextQty,
      stockUnit: stockMeta.resolvedUnit,
      inStock: nextQty > 0,
    });
  };

  const handleStep = async (direction: 1 | -1) => {
    if (busy) return;
    const base =
      currentCleanQty !== null
        ? currentCleanQty
        : item.inStock
        ? unitMeta.quickRestockQty
        : 0;
    const next = stepProductStockQuantity({
      currentQty: base,
      direction,
      stockUnit: stockMeta.resolvedUnit,
    });
    setQtyDraft(String(next.stockQuantity));
    await onUpdateStock(item, {
      stockQuantity: next.stockQuantity,
      stockUnit: stockMeta.resolvedUnit,
      inStock: next.inStock,
    });
  };

  const badgeCls =
    stockMeta.tone === 'out_of_stock'
      ? 'bg-red-50 text-red-700 border-red-200'
      : stockMeta.tone === 'low_stock'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div
      data-testid={`stock-control-${item.id}`}
      className={`flex flex-wrap items-center gap-1.5 ${compact ? 'text-[11px]' : 'text-xs'}`}
    >
      {/* Pack Size & Stock Status Badge */}
      <span
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-semibold tabular-nums whitespace-nowrap ${badgeCls}`}
      >
        <span>{stockMeta.label}</span>
      </span>

      {/* Quantity Stepper (- [qty] +) */}
      <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-white overflow-hidden">
        <button
          type="button"
          data-testid={`stock-dec-${item.id}`}
          disabled={busy || currentCleanQty === 0}
          onClick={() => void handleStep(-1)}
          aria-label={bn ? `${item.nameBn} স্টক কমান` : `Decrease ${item.name} stock`}
          title={`-${unitMeta.step} ${bn ? unitMeta.shortBn : unitMeta.shortEn}`}
          className="px-2 py-1.5 text-neutral-600 hover:bg-neutral-100 hover:text-[#E21B70] disabled:opacity-40 transition-colors"
        >
          <Minus className="w-3 h-3" />
        </button>

        <input
          type="number"
          step="any"
          min="0"
          data-testid={`stock-qty-${item.id}`}
          aria-label={bn ? `${item.nameBn} স্টক পরিমাণ` : `${item.name} stock quantity`}
          placeholder="∞"
          value={qtyDraft}
          onChange={(e) => setQtyDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void commitDraftQty();
            }
          }}
          className="w-14 text-center py-1 text-xs font-bold text-[#2E3138] tabular-nums border-x border-neutral-200 focus:outline-none focus:bg-[#FFF9FB]"
        />

        <button
          type="button"
          data-testid={`stock-inc-${item.id}`}
          disabled={busy}
          onClick={() => void handleStep(1)}
          aria-label={bn ? `${item.nameBn} স্টক বাড়ান` : `Increase ${item.name} stock`}
          title={`+${unitMeta.step} ${bn ? unitMeta.shortBn : unitMeta.shortEn}`}
          className="px-2 py-1.5 text-neutral-600 hover:bg-neutral-100 hover:text-emerald-700 disabled:opacity-40 transition-colors"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>

      {/* Unit Picker (kg, g, liter, ml, pic, pack, dozen, box) */}
      <select
        data-testid={`stock-unit-${item.id}`}
        disabled={busy}
        aria-label={bn ? `${item.nameBn} ইউনিট` : `${item.name} unit`}
        value={stockMeta.resolvedUnit}
        onChange={(e) =>
          void onUpdateStock(item, {
            stockUnit: e.target.value as ProductStockUnit,
          })
        }
        className="px-2 py-1 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#2E3138] focus:outline-none focus:border-[#E21B70] disabled:opacity-60"
      >
        {PRODUCT_STOCK_UNITS.map((u) => (
          <option key={u.value} value={u.value}>
            {bn ? u.shortBn : u.shortEn}
          </option>
        ))}
      </select>

      {/* Apply manual typed quantity */}
      {isDirty && (
        <button
          type="button"
          data-testid={`stock-save-${item.id}`}
          disabled={busy}
          onClick={() => void commitDraftQty()}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-[11px] font-semibold whitespace-nowrap disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
          <span>{bn ? 'সেভ' : 'Set'}</span>
        </button>
      )}

      {/* 1-Click Quick Restock chip when Out of Stock or Low */}
      {(stockMeta.tone === 'out_of_stock' || stockMeta.tone === 'low_stock') && (
        <button
          type="button"
          data-testid={`stock-quick-restock-${item.id}`}
          disabled={busy}
          onClick={() => {
            const payload = resolveRestockPayloadForUnit(
              stockMeta.resolvedUnit,
              stockMeta.tone === 'low_stock'
                ? (currentCleanQty ?? 0) + unitMeta.quickRestockQty
                : 0
            );
            setQtyDraft(String(payload.stockQuantity));
            void onUpdateStock(item, {
              ...payload,
              stockUnit: stockMeta.resolvedUnit,
            });
          }}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold whitespace-nowrap disabled:opacity-60"
        >
          <RotateCcw className="w-3 h-3" />
          <span>
            +{unitMeta.quickRestockQty} {bn ? unitMeta.shortBn : unitMeta.shortEn}
          </span>
        </button>
      )}
    </div>
  );
};
