import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  MessageSquare,
  PackageCheck,
  PackageX,
  Plus,
  ShoppingBag,
  Tag,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ShopPartnerDashboardSummary } from '../lib/foodron-shops-logic';
import { formatBdt } from '../lib/marketplace-logic';
import { getProductStockDisplayMeta, getProductStockUnitMeta } from '../lib/product-stock-logic';
import type { FoodItem, Lang } from '../types/marketplace';

interface TrendDatum {
  key?: string;
  label: string;
  grossRevenue: number;
  netRevenue: number;
  orders: number;
}

interface ShopPartnerOverviewProps {
  lang: Lang;
  summary: ShopPartnerDashboardSummary;
  menuItems: FoodItem[];
  trendRange: 'daily' | 'monthly';
  trendSeries: TrendDatum[];
  busyActions: Record<string, boolean>;
  isAllStoresView?: boolean;
  onChangeTrendRange: (range: 'daily' | 'monthly') => void;
  onToggleStoreOpen: () => void;
  onNavigateTab: (
    tab: 'orders' | 'menu' | 'offers' | 'riders' | 'messages' | 'analytics' | 'earnings' | 'settings'
  ) => void;
  onQuickAddProduct: () => void;
  onOrderAction: (
    orderId: number,
    nextStatus: 'accepted' | 'preparing' | 'ready'
  ) => Promise<void> | void;
  onRestockItem: (item: FoodItem) => Promise<void> | void;
}

function getOrderStageLabel(status: string, lang: Lang): { label: string; cls: string } {
  switch (status) {
    case 'confirmed':
      return {
        label: lang === 'bn' ? 'নতুন অর্ডার' : 'New Order',
        cls: 'bg-[#FFF0F6] text-[#E21B70]',
      };
    case 'accepted':
      return {
        label: lang === 'bn' ? 'গৃহীত' : 'Accepted',
        cls: 'bg-blue-50 text-blue-700',
      };
    case 'preparing':
      return {
        label: lang === 'bn' ? 'প্যাকিং চলছে' : 'Packing',
        cls: 'bg-amber-50 text-amber-800',
      };
    case 'ready':
      return {
        label: lang === 'bn' ? 'রাইডার অপেক্ষায়' : 'Ready for Pickup',
        cls: 'bg-emerald-50 text-emerald-700',
      };
    default:
      return {
        label: status.replace(/_/g, ' '),
        cls: 'bg-neutral-100 text-neutral-700',
      };
  }
}

export function ShopPartnerOverview({
  lang,
  summary,
  menuItems,
  trendRange,
  trendSeries,
  busyActions,
  isAllStoresView = false,
  onChangeTrendRange,
  onToggleStoreOpen,
  onNavigateTab,
  onQuickAddProduct,
  onOrderAction,
  onRestockItem,
}: ShopPartnerOverviewProps) {
  const bn = lang === 'bn';
  const menuById = new Map(menuItems.map((m) => [m.id, m]));
  const hasTrendRevenue = trendSeries.some((d) => d.netRevenue > 0 || d.grossRevenue > 0 || d.orders > 0);

  return (
    <div data-testid="shop-partner-overview" className="space-y-5">
      {/* Command & Control Header Card */}
      <section className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
            <span className="font-bold text-[#E21B70] uppercase tracking-wider text-[11px]">
              {bn ? 'শপ পার্টনার কন্ট্রোল সেন্টার' : 'Shop Operations Overview'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{summary.area}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-semibold ${
                summary.status === 'approved' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {summary.status === 'approved'
                ? bn
                  ? 'অনুমোদিত শপ'
                  : 'Verified Shop'
                : bn
                ? 'অনুমোদন অপেক্ষমাণ'
                : 'Pending Approval'}
            </span>
            {summary.discountPct > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#E21B70] tabular-nums">
                  {bn ? `${summary.discountPct}% শপ ডিসকাউন্ট চালু` : `${summary.discountPct}% Off Promo Live`}
                </span>
              </>
            )}
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-[#2E3138] tracking-tight truncate">
            {bn ? summary.storeNameBn : summary.storeName}
          </h2>
          <p className="text-xs text-neutral-600 max-w-2xl">
            {bn
              ? 'লাইভ শপ অর্ডার গ্রহণ, প্যাকিং, ইনভেন্টরি স্টক আপডেট এবং অ্যাডমিন সাপোর্ট এক জায়গা থেকে দ্রুত পরিচালনা করুন।'
              : 'Monitor incoming customer baskets, pack orders rapidly, manage product stock, and coordinate with Admin from one hub.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isAllStoresView && (
            <button
              type="button"
              data-testid="shop-overview-toggle-open-btn"
              disabled={Boolean(busyActions['toggle-open'])}
              onClick={onToggleStoreOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                summary.isOpen
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              }`}
            >
              {busyActions['toggle-open'] && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {summary.isOpen
                  ? bn
                    ? 'শপ খোলা · বন্ধ করুন'
                    : 'Shop Open · Pause'
                  : bn
                  ? 'শপ বন্ধ · চালু করুন'
                  : 'Shop Paused · Go Live'}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="shop-overview-add-product-btn"
            onClick={onQuickAddProduct}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bn ? 'নতুন পণ্য যোগ' : 'Add Shop Product'}</span>
          </button>

          <button
            type="button"
            data-testid="shop-overview-contact-admin-btn"
            onClick={() => onNavigateTab('messages')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 hover:border-[#E21B70] bg-white text-[#2E3138] hover:text-[#E21B70] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{bn ? 'অ্যাডমিন যোগাযোগ' : 'Contact Admin'}</span>
            {summary.unreadMessages > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#E21B70] text-white text-[10px] font-bold tabular-nums">
                {summary.unreadMessages}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* 4-Column Retail KPI Strip (Tabular Numerals, Hairline Surface) */}
      <section aria-label={bn ? 'শপ পরিসংখ্যান' : 'Shop KPI metrics'} className="grid grid-cols-2 xl:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{bn ? 'মোট শপ অর্ডার' : 'Total Shop Orders'}</span>
            <ShoppingBag className="w-4 h-4 text-neutral-400" />
          </div>
          <p data-testid="shop-kpi-total-orders" className="text-2xl font-bold text-[#2E3138]">
            {summary.totalOrders}
          </p>
          <p className="text-[11px] text-neutral-500">
            {bn
              ? `${summary.deliveredCount} সম্পন্ন · ${summary.outForDeliveryCount} ডেলিভারির পথে`
              : `${summary.deliveredCount} delivered · ${summary.outForDeliveryCount} out on delivery`}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{bn ? 'প্যাকিং ও প্রস্তুত বাকি' : 'Pending Packing'}</span>
            <Clock className="w-4 h-4 text-[#E21B70]" />
          </div>
          <p data-testid="shop-kpi-pending-packing" className="text-2xl font-bold text-[#E21B70]">
            {summary.pendingPackingCount}
          </p>
          <p className="text-[11px] text-neutral-500">
            {bn
              ? `${summary.awaitingAcceptCount} নতুন · ${summary.readyForPickupCount} পিকআপ প্রস্তুত`
              : `${summary.awaitingAcceptCount} awaiting accept · ${summary.readyForPickupCount} ready pickup`}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{bn ? 'পণ্য ও স্টক হেলথ' : 'Catalog Stock Health'}</span>
            <PackageCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p data-testid="shop-kpi-stock-health" className="text-2xl font-bold text-[#2E3138]">
            {summary.stockHealthPct}%
          </p>
          <p className="text-[11px] text-neutral-500">
            {bn
              ? `${summary.inStockCount}/${summary.totalSkus} পণ্য স্টকে · ${summary.outOfStockCount} শেষ`
              : `${summary.inStockCount}/${summary.totalSkus} SKUs in stock · ${summary.outOfStockCount} out`}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{bn ? 'নিট শপ আয়' : 'Net Shop Earnings'}</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p data-testid="shop-kpi-net-earnings" className="text-2xl font-bold text-emerald-700">
            {formatBdt(summary.totalNetBdt, lang)}
          </p>
          <p className="text-[11px] text-neutral-500">
            {bn
              ? `উত্তোলনযোগ্য: ${formatBdt(summary.availableBalanceBdt, lang)}`
              : `Available balance: ${formatBdt(summary.availableBalanceBdt, lang)}`}
          </p>
        </div>
      </section>

      {/* Main 2-Column Operational Workspace: Packing Queue + Inventory Restock Radar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live Order & Packing Queue */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-100 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#E21B70]" />
                <span>{bn ? 'সক্রিয় অর্ডার ও প্যাকিং কিউ' : 'Live Basket & Packing Queue'}</span>
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                {bn
                  ? 'নতুন অর্ডার দ্রুত গ্রহণ ও প্যাকিং সম্পন্ন করুন'
                  : 'Accept incoming shop orders and move them from Packing to Ready for Rider'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-semibold text-[#E21B70] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{bn ? 'সব অর্ডার' : 'All Orders'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {summary.pendingQueue.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-500 mx-auto flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <p className="text-sm font-semibold text-[#2E3138]">
                  {bn ? 'এই মুহূর্তে কোনো অর্ডার প্যাকিং বাকি নেই' : 'No pending baskets awaiting packing'}
                </p>
                <p className="text-xs text-neutral-500">
                  {bn
                    ? 'কাস্টমার শপ অর্ডার করলে সাথে সাথে এখানে দেখা যাবে এবং অডিও অ্যালার্ট বাজবে।'
                    : 'New customer shop orders will appear here with instant action controls and audio chime.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab('offers')}
                  className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-[#2E3138]"
                >
                  {bn ? 'শপ অফার বা কুপন চালু করুন' : 'Launch a Shop Promo'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('orders')}
                  className="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-xs font-semibold text-neutral-700"
                >
                  {bn ? 'আগের অর্ডার ইতিহাস দেখুন' : 'View Order History'}
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {summary.pendingQueue.slice(0, 6).map((ord) => {
                const badge = getOrderStageLabel(ord.status, lang);
                const acceptBusy = Boolean(busyActions[`order-${ord.id}-accepted`]);
                const prepBusy = Boolean(busyActions[`order-${ord.id}-preparing`]);
                const readyBusy = Boolean(busyActions[`order-${ord.id}-ready`]);
                return (
                  <div
                    key={ord.id}
                    data-testid={`shop-queue-row-${ord.orderNumber}`}
                    className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/70 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#2E3138] tabular-nums">
                          #{ord.orderNumber}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-neutral-400">·</span>
                        <span className="text-neutral-600 tabular-nums">
                          {ord.itemCount} {bn ? 'আইটেম' : ord.itemCount === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-700 truncate">
                        {ord.customerName} · {ord.deliveryArea}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right tabular-nums">
                        <p className="text-xs font-bold text-[#2E3138]">
                          {formatBdt(ord.totalAmount, lang)}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          {bn ? 'নিট' : 'Net'} {formatBdt(ord.restaurantEarnings, lang)}
                        </p>
                      </div>

                      {ord.status === 'confirmed' && (
                        <button
                          type="button"
                          disabled={acceptBusy}
                          onClick={() => onOrderAction(ord.id, 'accepted')}
                          className="px-3 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-60"
                        >
                          {acceptBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>{bn ? 'গ্রহণ করুন' : 'Accept'}</span>
                        </button>
                      )}
                      {ord.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={prepBusy}
                          onClick={() => onOrderAction(ord.id, 'preparing')}
                          className="px-3 py-1.5 rounded-lg bg-[#2E3138] hover:bg-black text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-60"
                        >
                          {prepBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>{bn ? 'প্যাকিং শুরু' : 'Start Packing'}</span>
                        </button>
                      )}
                      {ord.status === 'preparing' && (
                        <button
                          type="button"
                          disabled={readyBusy}
                          onClick={() => onOrderAction(ord.id, 'ready')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-60"
                        >
                          {readyBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>{bn ? 'প্যাকিং সম্পন্ন' : 'Mark Ready'}</span>
                        </button>
                      )}
                      {ord.status === 'ready' && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab('orders')}
                          className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold whitespace-nowrap"
                        >
                          {bn ? 'রাইডার পাঠান' : 'Dispatch Rider'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Inventory & Restock Radar */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
                <PackageX className="w-4 h-4 text-[#E21B70]" />
                <span>{bn ? 'ইনভেন্টরি ও রিস্টক রাডার' : 'Inventory & Restock Radar'}</span>
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                {bn
                  ? `${summary.totalSkus} মোট পণ্য · ${summary.outOfStockCount}টি আউট অব স্টক${summary.lowStockCount > 0 ? ` · ${summary.lowStockCount}টি কম স্টক` : ''}`
                  : `${summary.totalSkus} total SKUs · ${summary.outOfStockCount} out of stock${summary.lowStockCount > 0 ? ` · ${summary.lowStockCount} low` : ''}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('menu')}
              className="text-xs font-semibold text-[#E21B70] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{bn ? 'স্টক এডিট' : 'Manage Stock'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* Out-of-stock / Low-stock quick-restock list */}
            {summary.outOfStockItems.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  {bn ? 'স্টক শেষ — এক ক্লিকে চালু করুন' : 'Out of Stock · 1-Click Restock'}
                </p>
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
                  {summary.outOfStockItems.slice(0, 4).map((item) => {
                    const sourceItem = menuById.get(item.id);
                    const restockBusy = Boolean(busyActions[`stock-in-${item.id}`]);
                    const stockMeta = getProductStockDisplayMeta({
                      inStock: item.inStock,
                      isAvailable: item.isAvailable,
                      stockQuantity: item.stockQuantity,
                      stockUnit: item.stockUnit,
                      unitMeasure: item.unitMeasure,
                      productName: item.name,
                      lang,
                    });
                    const uMeta = getProductStockUnitMeta(stockMeta.resolvedUnit);
                    return (
                      <div
                        key={item.id}
                        className="px-3 py-2.5 flex items-center justify-between gap-2.5 bg-white"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#2E3138] truncate">
                            {bn ? item.nameBn : item.name}
                          </p>
                          <p className="text-[11px] text-neutral-500 tabular-nums">
                            {item.category} · {stockMeta.packLabel} · {formatBdt(item.discountPrice ?? item.price, lang)}
                          </p>
                        </div>
                        {sourceItem && (
                          <button
                            type="button"
                            disabled={restockBusy}
                            onClick={() => onRestockItem(sourceItem)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 disabled:opacity-60"
                          >
                            {restockBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>
                              {bn
                                ? `+${uMeta.quickRestockQty} ${uMeta.shortBn}`
                                : `Restock +${uMeta.quickRestockQty} ${uMeta.shortEn}`}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : summary.lowStockItems.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  {bn ? 'কম স্টক সতর্কতা' : 'Low Stock Alerts'}
                </p>
                <div className="divide-y divide-neutral-100 border border-amber-200 rounded-xl overflow-hidden">
                  {summary.lowStockItems.slice(0, 4).map((item) => {
                    const stockMeta = getProductStockDisplayMeta({
                      inStock: item.inStock,
                      isAvailable: item.isAvailable,
                      stockQuantity: item.stockQuantity,
                      stockUnit: item.stockUnit,
                      unitMeasure: item.unitMeasure,
                      productName: item.name,
                      lang,
                    });
                    return (
                      <div
                        key={item.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 bg-amber-50/40"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#2E3138] truncate">
                            {bn ? item.nameBn : item.name}
                          </p>
                          <p className="text-[11px] text-amber-800 font-medium tabular-nums">
                            {stockMeta.label} · {stockMeta.packLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('menu')}
                          className="px-2 py-1 rounded-lg border border-amber-200 bg-white text-[11px] font-semibold text-amber-800 hover:border-[#E21B70] shrink-0"
                        >
                          {bn ? 'আপডেট' : 'Adjust'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : summary.totalSkus > 0 ? (
              <div className="px-3 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {bn
                    ? 'আপনার সব শপ পণ্য স্টকে রয়েছে এবং কাস্টমার অর্ডার করতে পারবেন।'
                    : 'All shop products are currently marked In Stock.'}
                </span>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-neutral-300 text-center space-y-2">
                <p className="text-xs font-semibold text-[#2E3138]">
                  {bn ? 'এখনও কোনো শপ পণ্য যোগ করা হয়নি' : 'No shop products added yet'}
                </p>
                <button
                  type="button"
                  onClick={onQuickAddProduct}
                  className="px-3 py-1.5 rounded-lg bg-[#E21B70] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{bn ? 'প্রথম পণ্য যোগ করুন' : 'Add First Shop Product'}</span>
                </button>
              </div>
            )}

            {/* Category SKU Mix */}
            {summary.categoryBreakdown.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  {bn ? 'ক্যাটাগরি অনুযায়ী পণ্য তালিকা' : 'Inventory by Category'}
                </p>
                <div className="space-y-2">
                  {summary.categoryBreakdown.slice(0, 5).map((cat) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#2E3138] truncate pr-2">
                          {cat.category}
                        </span>
                        <span className="text-[11px] text-neutral-500 tabular-nums shrink-0">
                          {cat.inStockCount}/{cat.totalCount} {bn ? 'স্টকে' : 'in stock'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#E21B70]"
                          style={{ width: `${Math.max(8, cat.sharePct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Row: Sales Trend + Readiness Checklist & Direct Actions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sales Revenue Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#2E3138] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#E21B70]" />
                <span>{bn ? 'শপ বিক্রয় ও আয়ের ধারা' : 'Shop Sales & Revenue Trend'}</span>
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                {bn
                  ? `মোট গ্রস বিক্রি: ${formatBdt(summary.totalGrossBdt, lang)} · নিট আয়: ${formatBdt(summary.totalNetBdt, lang)}`
                  : `Gross sales: ${formatBdt(summary.totalGrossBdt, lang)} · Net revenue: ${formatBdt(summary.totalNetBdt, lang)}`}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100 border border-neutral-200/70 text-xs">
              <button
                type="button"
                onClick={() => onChangeTrendRange('daily')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  trendRange === 'daily' ? 'bg-white text-[#2E3138]' : 'text-neutral-600'
                }`}
              >
                {bn ? 'দৈনিক' : 'Daily'}
              </button>
              <button
                type="button"
                onClick={() => onChangeTrendRange('monthly')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  trendRange === 'monthly' ? 'bg-white text-[#2E3138]' : 'text-neutral-600'
                }`}
              >
                {bn ? 'মাসিক' : 'Monthly'}
              </button>
            </div>
          </div>

          {hasTrendRevenue ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="shopRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E21B70" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#E21B70" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} width={52} />
                  <Tooltip
                    formatter={(value) => [
                      `৳${Math.round(Number(value || 0)).toLocaleString()}`,
                      bn ? 'নিট আয়' : 'Net Revenue',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#E5E7EB',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="netRevenue"
                    stroke="#E21B70"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#shopRevenueGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 rounded-xl border border-dashed border-neutral-200 flex flex-col items-center justify-center text-center px-4 gap-2">
              <p className="text-xs font-semibold text-[#2E3138]">
                {bn ? 'বিক্রয় চার্ট দেখতে প্রথম শপ অর্ডার সম্পন্ন করুন' : 'Complete your first shop order to unlock trend analytics'}
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('analytics')}
                className="text-xs font-semibold text-[#E21B70] hover:underline"
              >
                {bn ? 'সম্পূর্ণ অ্যানালিটিক্স দেখুন →' : 'Open Full Analytics →'}
              </button>
            </div>
          )}
        </div>

        {/* Store Readiness Checklist + Quick Shortcuts */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#2E3138]">
                {bn ? 'শপ প্রস্তুতি ও দ্রুত অ্যাকশন' : 'Shop Readiness & Quick Links'}
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                {summary.readinessCompletedCount}/{summary.readinessTotalCount}{' '}
                {bn ? 'ধাপ সম্পন্ন' : 'ready'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('offers')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFF0F6] text-[#E21B70] text-[11px] font-semibold hover:bg-[#FFE4EF]"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>{bn ? 'কুপন / অফার' : 'Offers'}</span>
            </button>
          </div>

          <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
            {summary.readinessChecks.map((check) => (
              <button
                key={check.id}
                type="button"
                onClick={() => onNavigateTab(check.targetTab)}
                className="w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-neutral-50 transition-colors"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      check.done ? 'text-emerald-600' : 'text-neutral-300'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#2E3138] truncate">
                      {bn ? check.labelBn : check.labelEn}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {bn ? check.detailBn : check.detailEn}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
