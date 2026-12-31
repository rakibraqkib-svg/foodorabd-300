import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Clock,
  Eye,
  Monitor,
  Pause,
  Play,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { RealtimeAnalyticsSnapshot } from '../lib/realtime-analytics';
import type { Lang } from '../types/marketplace';

interface AdminRealtimeAnalyticsPanelProps {
  lang: Lang;
}

function formatRelativeTime(iso: string, nowMs: number, lang: Lang): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 5) return lang === 'bn' ? 'এইমাত্র' : 'just now';
  if (diffSec < 60) return lang === 'bn' ? `${diffSec} সেকেন্ড আগে` : `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  return lang === 'bn' ? `${min} মিনিট আগে` : `${min}m ago`;
}

function getEventBadge(eventType: string, lang: Lang) {
  switch (eventType) {
    case 'order_placed':
      return {
        label: lang === 'bn' ? 'অর্ডার' : 'Order',
        cls: 'bg-emerald-50 border-emerald-200 text-emerald-700',
      };
    case 'add_to_cart':
      return {
        label: lang === 'bn' ? 'কার্ট' : 'Cart',
        cls: 'bg-amber-50 border-amber-200 text-amber-800',
      };
    case 'restaurant_view':
      return {
        label: lang === 'bn' ? 'স্টোর ভিউ' : 'Store',
        cls: 'bg-[#FFF0F6] border-[#FBCFE8] text-[#E21B70]',
      };
    case 'search':
      return {
        label: lang === 'bn' ? 'সার্চ' : 'Search',
        cls: 'bg-sky-50 border-sky-200 text-sky-700',
      };
    default:
      return {
        label: lang === 'bn' ? 'পেজ ভিউ' : 'View',
        cls: 'bg-neutral-100 border-neutral-200 text-neutral-700',
      };
  }
}

export function AdminRealtimeAnalyticsPanel({ lang }: AdminRealtimeAnalyticsPanelProps) {
  const [snapshot, setSnapshot] = useState<RealtimeAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);

  const loadSnapshot = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const data = await apiFetch<RealtimeAnalyticsSnapshot & { ok?: boolean }>(
        '/api/admin/analytics/realtime'
      );
      setSnapshot(data);
      setLastFetchedAt(Date.now());
      setNowMs(Date.now());
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'রিয়েল-টাইম ডেটা লোড করা যায়নি'
          : 'Failed to load real-time analytics'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadSnapshot(false);
  }, [loadSnapshot]);

  useEffect(() => {
    if (!autoRefresh) return;
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadSnapshot(false);
      }
    }, 5_000);
    return () => window.clearInterval(pollId);
  }, [autoRefresh, loadSnapshot]);

  useEffect(() => {
    const tickId = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(tickId);
  }, []);

  const maxBucketValue = Math.max(
    1,
    ...(snapshot?.minuteSeries.map((b) => Math.max(b.views, b.events)) ?? [1])
  );
  const secondsSinceUpdate = lastFetchedAt
    ? Math.max(0, Math.floor((nowMs - lastFetchedAt) / 1000))
    : null;

  return (
    <section
      data-testid="admin-realtime-analytics"
      className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-[#2E3138] inline-flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#E21B70]" />
              {lang === 'bn' ? 'রিয়েল-টাইম অ্যানালিটিক্স' : 'Real-Time Analytics'}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                autoRefresh
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-neutral-100 border-neutral-200 text-neutral-600'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-400'
                }`}
              />
              {autoRefresh ? 'LIVE' : lang === 'bn' ? 'বিরতি' : 'PAUSED'}
            </span>
          </div>
          <p className="text-xs text-neutral-500">
            {lang === 'bn'
              ? 'লাইভ ভিজিটর, পেজ ভিউ, ডিভাইস, সাম্প্রতিক অ্যাক্টিভিটি এবং আজকের আসল অর্ডার/আয় প্রতি ৫ সেকেন্ডে আপডেট হচ্ছে।'
              : 'Live visitors, page views, device split, recent activity feed, and today’s real orders & revenue updating every 5 seconds.'}
            {secondsSinceUpdate !== null && (
              <span className="ml-2 inline-flex items-center gap-1 font-medium text-neutral-600">
                <Clock className="w-3 h-3" />
                {lang === 'bn'
                  ? `আপডেট: ${secondsSinceUpdate} সে. আগে`
                  : `Updated ${secondsSinceUpdate}s ago`}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 hover:border-[#E21B70] text-xs font-bold text-[#2E3138] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {autoRefresh ? (
              <>
                <Pause className="w-3.5 h-3.5 text-[#E21B70]" />
                {lang === 'bn' ? 'পজ করুন' : 'Pause'}
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-700" />
                {lang === 'bn' ? 'লাইভ চালু করুন' : 'Resume Live'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => void loadSnapshot(true)}
            disabled={refreshing}
            className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70] text-xs font-bold text-[#2E3138] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E21B70] ${refreshing ? 'animate-spin' : ''}`} />
            {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
            <span>{lang === 'bn' ? 'এখন লাইভ ভিজিটর' : 'Active Visitors'}</span>
            <Users className="w-4 h-4" />
          </div>
          <p
            data-testid="rt-active-visitors"
            className="text-2xl font-extrabold text-[#2E3138] tabular-nums"
          >
            {loading && !snapshot ? '—' : snapshot?.activeVisitors ?? 0}
          </p>
          <p className="text-[11px] text-emerald-700 font-medium">
            {lang === 'bn' ? 'গত ২ মিনিটে সক্রিয়' : 'Active in last 2 min'}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
            <span>{lang === 'bn' ? 'ভিউ (গত ১৫ মিনিট)' : 'Views (15m)'}</span>
            <Eye className="w-4 h-4 text-[#E21B70]" />
          </div>
          <p
            data-testid="rt-views-15m"
            className="text-2xl font-extrabold text-[#2E3138] tabular-nums"
          >
            {loading && !snapshot ? '—' : snapshot?.viewsLast15Min ?? 0}
          </p>
          <p className="text-[11px] text-neutral-500 font-medium tabular-nums">
            {snapshot
              ? lang === 'bn'
                ? `মোট ইভেন্ট: ${snapshot.eventsLast15Min}`
                : `${snapshot.eventsLast15Min} total events`
              : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
            <span>{lang === 'bn' ? 'আজকের অর্ডার' : "Today's Orders"}</span>
            <ShoppingBag className="w-4 h-4 text-[#E21B70]" />
          </div>
          <p className="text-2xl font-extrabold text-[#2E3138] tabular-nums">
            {loading && !snapshot ? '—' : snapshot?.dbMetrics.todayOrders ?? 0}
          </p>
          <p className="text-[11px] text-neutral-500 font-medium tabular-nums">
            {snapshot
              ? lang === 'bn'
                ? `চলমান ডেলিভারি: ${snapshot.dbMetrics.activeDeliveries}`
                : `${snapshot.dbMetrics.activeDeliveries} active deliveries`
              : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-[#FBCFE8] bg-[#FFF0F6] p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#E21B70] uppercase tracking-wider">
            <span>{lang === 'bn' ? 'আজকের আয়' : "Today's Revenue"}</span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-[#2E3138] tabular-nums">
            {loading && !snapshot
              ? '—'
              : `৳${(snapshot?.dbMetrics.todayRevenue ?? 0).toLocaleString()}`}
          </p>
          <p className="text-[11px] text-[#E21B70] font-medium tabular-nums">
            {snapshot
              ? `${snapshot.dbMetrics.totalRestaurants}R · ${snapshot.dbMetrics.totalShops}S · ${snapshot.dbMetrics.totalUsers} Users`
              : '—'}
          </p>
        </div>
      </div>

      {/* Traffic Sparkline Chart + Device & Event Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Per-minute bar chart */}
        <div className="lg:col-span-2 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold text-[#2E3138]">
              {lang === 'bn'
                ? 'ট্রাফিক প্রবাহ (গত ১৫ মিনিট, প্রতি মিনিট)'
                : 'Live Traffic (Last 15 Minutes)'}
            </p>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-neutral-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#E21B70]" />
                {lang === 'bn' ? 'ভিউ' : 'Views'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-neutral-300" />
                {lang === 'bn' ? 'ইভেন্ট' : 'Events'}
              </span>
            </div>
          </div>

          <div className="h-36 flex items-end gap-1.5 pt-2">
            {(snapshot?.minuteSeries ?? []).map((bucket) => {
              const viewsPct = Math.round((bucket.views / maxBucketValue) * 100);
              const eventsPct = Math.round((bucket.events / maxBucketValue) * 100);
              return (
                <div
                  key={bucket.minuteKey}
                  title={`${bucket.label} — ${bucket.views} views / ${bucket.events} events`}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1 group min-w-0"
                >
                  <div className="w-full h-full flex items-end justify-center gap-0.5">
                    <div
                      style={{ height: `${bucket.views > 0 ? Math.max(8, viewsPct) : 3}%` }}
                      className={`w-1/2 rounded-t transition-all duration-300 ${
                        bucket.views > 0
                          ? 'bg-[#E21B70] group-hover:bg-[#C4135E]'
                          : 'bg-neutral-200'
                      }`}
                    />
                    <div
                      style={{ height: `${bucket.events > 0 ? Math.max(8, eventsPct) : 3}%` }}
                      className={`w-1/2 rounded-t transition-all duration-300 ${
                        bucket.events > 0 ? 'bg-neutral-400' : 'bg-neutral-200'
                      }`}
                    />
                  </div>
                  <span className="text-[9px] text-neutral-500 tabular-nums truncate w-full text-center">
                    {bucket.label.slice(3)}
                  </span>
                </div>
              );
            })}
            {!snapshot && (
              <div className="w-full h-full flex items-center justify-center text-xs text-neutral-500">
                {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading live chart...'}
              </div>
            )}
          </div>

          {/* 15m Event Breakdown Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-neutral-200 text-xs">
            <div className="rounded-lg bg-white border border-neutral-200 px-2.5 py-2 flex items-center justify-between">
              <span className="text-neutral-500 font-medium">
                {lang === 'bn' ? 'পেজ ভিউ' : 'Page Views'}
              </span>
              <span className="font-extrabold text-[#2E3138] tabular-nums">
                {snapshot?.eventCounts.page_view ?? 0}
              </span>
            </div>
            <div className="rounded-lg bg-white border border-neutral-200 px-2.5 py-2 flex items-center justify-between">
              <span className="text-neutral-500 font-medium inline-flex items-center gap-1">
                <Store className="w-3 h-3 text-[#E21B70]" />
                {lang === 'bn' ? 'স্টোর' : 'Stores'}
              </span>
              <span className="font-extrabold text-[#2E3138] tabular-nums">
                {snapshot?.eventCounts.restaurant_view ?? 0}
              </span>
            </div>
            <div className="rounded-lg bg-white border border-neutral-200 px-2.5 py-2 flex items-center justify-between">
              <span className="text-neutral-500 font-medium">
                {lang === 'bn' ? 'কার্ট' : 'Add Cart'}
              </span>
              <span className="font-extrabold text-amber-700 tabular-nums">
                {snapshot?.eventCounts.add_to_cart ?? 0}
              </span>
            </div>
            <div className="rounded-lg bg-white border border-neutral-200 px-2.5 py-2 flex items-center justify-between">
              <span className="text-neutral-500 font-medium">
                {lang === 'bn' ? 'অর্ডার' : 'Orders'}
              </span>
              <span className="font-extrabold text-emerald-700 tabular-nums">
                {snapshot?.eventCounts.order_placed ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* Device Breakdown */}
        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-4">
          <p className="text-xs font-extrabold text-[#2E3138]">
            {lang === 'bn' ? 'ডিভাইস বিভাজন (লাইভ)' : 'Device Split (Live)'}
          </p>

          <div className="space-y-3">
            <div className="h-3 rounded-full overflow-hidden bg-neutral-200 flex">
              <div
                style={{ width: `${snapshot?.deviceBreakdown.mobilePercent ?? 0}%` }}
                className="bg-[#E21B70] transition-all duration-300"
              />
              <div
                style={{ width: `${snapshot?.deviceBreakdown.desktopPercent ?? 0}%` }}
                className="bg-[#2E3138] transition-all duration-300"
              />
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-white border border-neutral-200 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E3138]">
                  <Smartphone className="w-3.5 h-3.5 text-[#E21B70]" />
                  {lang === 'bn' ? 'মোবাইল' : 'Mobile'}
                </span>
                <span className="font-extrabold tabular-nums text-[#2E3138]">
                  {snapshot?.deviceBreakdown.mobile ?? 0}{' '}
                  <span className="text-neutral-500 font-semibold">
                    ({snapshot?.deviceBreakdown.mobilePercent ?? 0}%)
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-white border border-neutral-200 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E3138]">
                  <Monitor className="w-3.5 h-3.5 text-[#2E3138]" />
                  {lang === 'bn' ? 'ডেস্কটপ' : 'Desktop'}
                </span>
                <span className="font-extrabold tabular-nums text-[#2E3138]">
                  {snapshot?.deviceBreakdown.desktop ?? 0}{' '}
                  <span className="text-neutral-500 font-semibold">
                    ({snapshot?.deviceBreakdown.desktopPercent ?? 0}%)
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-200 text-[11px] text-neutral-500 space-y-1">
            <div className="flex items-center justify-between">
              <span>{lang === 'bn' ? 'সার্ভার চালুর পর ভিউ:' : 'Views since boot:'}</span>
              <span className="font-bold text-[#2E3138] tabular-nums">
                {snapshot?.totalViewsSinceBoot ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{lang === 'bn' ? 'মোট ইভেন্ট:' : 'Events since boot:'}</span>
              <span className="font-bold text-[#2E3138] tabular-nums">
                {snapshot?.totalEventsSinceBoot ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Pages & Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Active Pages */}
        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
          <p className="text-xs font-extrabold text-[#2E3138]">
            {lang === 'bn' ? 'শীর্ষ সক্রিয় পেজসমূহ' : 'Top Active Pages'}
          </p>
          {snapshot && snapshot.topPages.length > 0 ? (
            <div className="space-y-2 text-xs">
              {snapshot.topPages.map((pg) => (
                <div
                  key={pg.path}
                  className="rounded-lg bg-white border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#2E3138] truncate">{pg.label}</p>
                    <p className="text-[11px] text-neutral-500 font-mono-nums truncate">
                      {pg.path}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px]">
                      {pg.activeNow} {lang === 'bn' ? 'লাইভ' : 'live'}
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      {pg.views15m} {lang === 'bn' ? 'ভিউ' : 'views'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-neutral-500 italic py-4 text-center">
              {lang === 'bn'
                ? 'এখনো কোনো সক্রিয় পেজ ভিজিট নেই — স্টোরফ্রন্ট ওপেন করলেই এখানে দেখাবে।'
                : 'No active page visits yet — live traffic will appear here as users browse.'}
            </p>
          )}
        </div>

        {/* Live Activity Feed */}
        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
          <p className="text-xs font-extrabold text-[#2E3138]">
            {lang === 'bn' ? 'লাইভ অ্যাক্টিভিটি ফিড' : 'Live Activity Feed'}
          </p>
          {snapshot && snapshot.recentEvents.length > 0 ? (
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 text-xs">
              {snapshot.recentEvents.map((ev) => {
                const badge = getEventBadge(ev.eventType, lang);
                return (
                  <div
                    key={ev.id}
                    className="rounded-lg bg-white border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#2E3138] truncate">
                          {ev.label || ev.path}
                        </p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          {ev.path} · {ev.referrer}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-[10px] text-neutral-500">
                      {ev.device === 'mobile' ? (
                        <Smartphone className="w-3 h-3 text-[#E21B70]" />
                      ) : (
                        <Monitor className="w-3 h-3" />
                      )}
                      <span className="tabular-nums whitespace-nowrap">
                        {formatRelativeTime(ev.timestamp, nowMs, lang)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-neutral-500 italic py-4 text-center">
              {lang === 'bn'
                ? 'কোনো সাম্প্রতিক লাইভ ইভেন্ট এখনো রেকর্ড হয়নি।'
                : 'No live events recorded yet in the last 15 minutes.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
