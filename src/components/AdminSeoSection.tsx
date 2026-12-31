import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AdminRealtimeAnalyticsPanel } from './AdminRealtimeAnalyticsPanel';
import {
  normalizeGoogleAnalyticsId,
  normalizeGoogleTagManagerId,
  normalizeMetaPixelId,
  type SeoAuditReport,
} from '../lib/marketplace-logic';
import type { Lang, StorefrontConfig } from '../types/marketplace';

export interface SeoCheckApiResponse {
  ok: boolean;
  sitemapUrl: string;
  robotsUrl: string;
  indexedUrls: number;
  approvedRestaurants?: number;
  approvedShops?: number;
  totalMenuItems?: number;
  googleVerificationConfigured: boolean;
  robotsOk: boolean;
  audit?: SeoAuditReport;
}

const SUGGESTED_KEYWORDS = [
  'food delivery dhaka',
  'kacchi biriyani dhaka',
  'order food online gulshan',
  'banani restaurant delivery',
  'bashundhara food delivery',
  'bkash food order',
  'nagad food delivery',
  'cash on delivery food dhaka',
  'grocery delivery dhaka',
  'kacha bazar online dhaka',
  'foodron bd',
  'foodronbd',
];

const DEFAULT_PUBLIC_ORIGIN = 'https://foodronbd.vercel.app';

interface AdminSeoSectionProps {
  lang: Lang;
  storefrontForm: StorefrontConfig;
  setStorefrontForm: React.Dispatch<React.SetStateAction<StorefrontConfig>>;
  onSave: (e: React.FormEvent) => Promise<void> | void;
  saving: boolean;
  seoCheckResult: SeoCheckApiResponse | null;
  setSeoCheckResult: (res: SeoCheckApiResponse | null) => void;
  checkingSeo: boolean;
  setCheckingSeo: (v: boolean) => void;
  setErrorMsg: (msg: string | null) => void;
  restaurantsCount: number;
  shopsCount: number;
  productsCount: number;
}

function getCharStatus(len: number, min: number, max: number) {
  if (len === 0) return { label: 'Missing', cls: 'text-rose-700' };
  if (len < min) return { label: 'Short', cls: 'text-amber-700' };
  if (len > max) return { label: 'Too long', cls: 'text-amber-700' };
  return { label: 'Optimal', cls: 'text-emerald-700' };
}

export function AdminSeoSection({
  lang,
  storefrontForm,
  setStorefrontForm,
  onSave,
  saving,
  seoCheckResult,
  setSeoCheckResult,
  checkingSeo,
  setCheckingSeo,
  setErrorMsg,
  restaurantsCount,
  shopsCount,
  productsCount,
}: AdminSeoSectionProps) {
  const [keywordInput, setKeywordInput] = useState('');
  const [showRawKeywords, setShowRawKeywords] = useState(false);
  const [previewLang, setPreviewLang] = useState<'en' | 'bn'>(lang);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const siteOrigin = useMemo(() => {
    if (typeof window !== 'undefined' && !/localhost|127\.0\.0\.1/i.test(window.location.origin)) {
      return window.location.origin.replace(/\/+$/, '');
    }
    return DEFAULT_PUBLIC_ORIGIN;
  }, []);

  const keywords = useMemo(() => {
    return (storefrontForm.seoKeywords || '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
  }, [storefrontForm.seoKeywords]);

  const setKeywordsList = (next: string[]) => {
    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const item of next) {
      const clean = item.trim();
      const lower = clean.toLowerCase();
      if (!clean || seen.has(lower)) continue;
      seen.add(lower);
      deduped.push(clean);
    }
    setStorefrontForm((prev) => ({
      ...prev,
      seoKeywords: deduped.join(', '),
    }));
  };

  const addKeywordFromInput = () => {
    if (!keywordInput.trim()) return;
    const parts = keywordInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setKeywordsList([...keywords, ...parts]);
    setKeywordInput('');
  };

  const ga4Clean = normalizeGoogleAnalyticsId(storefrontForm.googleAnalyticsId);
  const gtmClean = normalizeGoogleTagManagerId(storefrontForm.googleTagManagerId);
  const pixelClean = normalizeMetaPixelId(storefrontForm.metaPixelId);
  const hasVerification = Boolean(storefrontForm.googleSiteVerification?.trim());

  const readinessChecks = useMemo(() => {
    const titleEnLen = (storefrontForm.seoTitleEn || '').trim().length;
    const titleBnLen = (storefrontForm.seoTitleBn || '').trim().length;
    const descEnLen = (storefrontForm.seoDescriptionEn || '').trim().length;
    const descBnLen = (storefrontForm.seoDescriptionBn || '').trim().length;
    const checks = [
      { key: 'title_en', label: 'SEO Title (EN)', ok: titleEnLen >= 30 && titleEnLen <= 75, weight: 15 },
      { key: 'title_bn', label: 'SEO Title (BN)', ok: titleBnLen >= 15, weight: 10 },
      { key: 'desc_en', label: 'Meta Description (EN)', ok: descEnLen >= 80 && descEnLen <= 175, weight: 15 },
      { key: 'desc_bn', label: 'Meta Description (BN)', ok: descBnLen >= 40, weight: 10 },
      { key: 'keywords', label: `Keywords (${keywords.length})`, ok: keywords.length >= 5, weight: 15 },
      { key: 'gsc', label: 'Search Console Verified', ok: hasVerification, weight: 15 },
      { key: 'ga4', label: 'Google Analytics (GA4)', ok: Boolean(ga4Clean), weight: 10 },
      { key: 'social', label: 'GTM / Meta Pixel', ok: Boolean(gtmClean || pixelClean), weight: 10 },
    ];
    const score = checks.reduce((sum, c) => sum + (c.ok ? c.weight : 0), 0);
    const grade = score >= 90 ? 'A+' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D';
    return { checks, score, grade };
  }, [
    storefrontForm.seoTitleEn,
    storefrontForm.seoTitleBn,
    storefrontForm.seoDescriptionEn,
    storefrontForm.seoDescriptionBn,
    keywords.length,
    hasVerification,
    ga4Clean,
    gtmClean,
    pixelClean,
  ]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text)?.catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleRunAudit = async () => {
    setCheckingSeo(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<SeoCheckApiResponse>('/api/admin/seo-check');
      setSeoCheckResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SEO check failed');
    } finally {
      setCheckingSeo(false);
    }
  };

  const metaTagsSnippet = useMemo(() => {
    const title = storefrontForm.seoTitleEn || 'Foodron BD';
    const desc = storefrontForm.seoDescriptionEn || '';
    const kw = storefrontForm.seoKeywords || '';
    const lines = [
      `<title>${title}</title>`,
      `<meta name="description" content="${desc}" />`,
      `<meta name="keywords" content="${kw}" />`,
      `<link rel="canonical" href="${siteOrigin}/" />`,
      `<meta property="og:url" content="${siteOrigin}/" />`,
      `<meta property="og:title" content="${title}" />`,
      `<meta property="og:description" content="${desc}" />`,
      `<meta property="og:image" content="${siteOrigin}/og-banner.jpg" />`,
    ];
    if (hasVerification) {
      lines.push(
        `<meta name="google-site-verification" content="${storefrontForm.googleSiteVerification.trim()}" />`
      );
    }
    return lines.join('\n');
  }, [storefrontForm, siteOrigin, hasVerification]);

  const titleEnStatus = getCharStatus((storefrontForm.seoTitleEn || '').length, 45, 65);
  const titleBnStatus = getCharStatus((storefrontForm.seoTitleBn || '').length, 25, 65);
  const descEnStatus = getCharStatus((storefrontForm.seoDescriptionEn || '').length, 110, 165);
  const descBnStatus = getCharStatus((storefrontForm.seoDescriptionBn || '').length, 60, 165);

  const previewTitle =
    previewLang === 'bn' ? storefrontForm.seoTitleBn || storefrontForm.seoTitleEn : storefrontForm.seoTitleEn;
  const previewDesc =
    previewLang === 'bn'
      ? storefrontForm.seoDescriptionBn || storefrontForm.seoDescriptionEn
      : storefrontForm.seoDescriptionEn;

  return (
    <div className="space-y-5">
      <AdminRealtimeAnalyticsPanel lang={lang} />
      <form onSubmit={onSave} data-testid="admin-seo-section" className="space-y-5">
      {/* Top Score & Live Domain Summary */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-[#2E3138] inline-flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#E21B70]" />
              {lang === 'bn'
                ? 'SEO, কীওয়ার্ড ও অ্যানালিটিক্স কন্ট্রোল'
                : 'SEO, Keywords & Analytics Hub'}
            </h2>
            <p className="text-xs text-neutral-500 max-w-2xl">
              {lang === 'bn'
                ? 'Google সার্চ র‍্যাংকিং, মেটা ট্যাগ, কীওয়ার্ড, Search Console ভেরিফিকেশন, Google Analytics (GA4), Tag Manager এবং Meta Pixel এখান থেকে একসাথে ম্যানেজ করুন।'
                : 'Manage meta tags, target keywords, Search Console verification, Google Analytics (GA4), Tag Manager, Meta Pixel, sitemap, and live search previews in one place.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRunAudit()}
              disabled={checkingSeo}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:border-[#E21B70] text-xs font-bold text-[#2E3138] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-[#E21B70]" />
              {checkingSeo
                ? lang === 'bn'
                  ? 'অডিট চলছে...'
                  : 'Auditing...'
                : lang === 'bn'
                ? 'লাইভ SEO অডিট'
                : 'Run Live SEO Audit'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving
                ? lang === 'bn'
                  ? 'সেভ হচ্ছে...'
                  : 'Saving...'
                : lang === 'bn'
                ? 'SEO ও অ্যানালিটিক্স সেভ করুন'
                : 'Save SEO & Analytics'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              {lang === 'bn' ? 'SEO স্কোর' : 'SEO Readiness'}
            </p>
            <p className="text-xl font-extrabold text-[#2E3138] mt-1 tabular-nums">
              {readinessChecks.score}/100{' '}
              <span className="text-xs font-bold text-[#E21B70]">({readinessChecks.grade})</span>
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              {lang === 'bn' ? 'টার্গেট কীওয়ার্ড' : 'Keywords'}
            </p>
            <p className="text-xl font-extrabold text-[#2E3138] mt-1 tabular-nums">
              {keywords.length}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              {lang === 'bn' ? 'সক্রিয় ট্র্যাকিং ট্যাগ' : 'Active Tags'}
            </p>
            <p className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {[ga4Clean, gtmClean, pixelClean, hasVerification].filter(Boolean).length}/4
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              {lang === 'bn' ? 'ইনডেক্সযোগ্য আইটেম' : 'Indexable Catalog'}
            </p>
            <p className="text-sm font-extrabold text-[#2E3138] mt-1.5 tabular-nums">
              {restaurantsCount}R · {shopsCount}S · {productsCount}P
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {readinessChecks.checks.map((chk) => (
            <span
              key={chk.key}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                chk.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {chk.ok ? <Check className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
              {chk.label}
            </span>
          ))}
        </div>
      </div>

      {/* SEO Meta Tags & Character Counters */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#2E3138] inline-flex items-center gap-2">
            <Search className="w-4 h-4 text-[#E21B70]" />
            {lang === 'bn' ? 'মেটা ট্যাগ (Meta Title ও Description)' : 'Meta Tags (Title & Description)'}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 font-mono-nums text-neutral-700">
              {siteOrigin}/
            </span>
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold inline-flex items-center gap-1 hover:bg-emerald-100"
            >
              /sitemap.xml <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-700 font-semibold inline-flex items-center gap-1 hover:bg-neutral-200"
            >
              /robots.txt <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">Google SEO Title (EN)</label>
              <span className={`text-[10px] font-bold tabular-nums ${titleEnStatus.cls}`}>
                {(storefrontForm.seoTitleEn || '').length}/60 · {titleEnStatus.label}
              </span>
            </div>
            <input
              value={storefrontForm.seoTitleEn}
              onChange={(e) => setStorefrontForm({ ...storefrontForm, seoTitleEn: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">Google SEO Title (BN)</label>
              <span className={`text-[10px] font-bold tabular-nums ${titleBnStatus.cls}`}>
                {(storefrontForm.seoTitleBn || '').length}/60 · {titleBnStatus.label}
              </span>
            </div>
            <input
              value={storefrontForm.seoTitleBn}
              onChange={(e) => setStorefrontForm({ ...storefrontForm, seoTitleBn: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">Meta Description (EN)</label>
              <span className={`text-[10px] font-bold tabular-nums ${descEnStatus.cls}`}>
                {(storefrontForm.seoDescriptionEn || '').length}/160 · {descEnStatus.label}
              </span>
            </div>
            <textarea
              rows={2}
              value={storefrontForm.seoDescriptionEn}
              onChange={(e) =>
                setStorefrontForm({ ...storefrontForm, seoDescriptionEn: e.target.value })
              }
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">Meta Description (BN)</label>
              <span className={`text-[10px] font-bold tabular-nums ${descBnStatus.cls}`}>
                {(storefrontForm.seoDescriptionBn || '').length}/160 · {descBnStatus.label}
              </span>
            </div>
            <textarea
              rows={2}
              value={storefrontForm.seoDescriptionBn}
              onChange={(e) =>
                setStorefrontForm({ ...storefrontForm, seoDescriptionBn: e.target.value })
              }
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white"
            />
          </div>
        </div>
      </div>

      {/* Interactive Keywords Manager */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#2E3138] inline-flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#E21B70]" />
            {lang === 'bn' ? 'SEO কীওয়ার্ড ম্যানেজার' : 'SEO Keywords Manager'}
          </h3>
          <button
            type="button"
            onClick={() => setShowRawKeywords((v) => !v)}
            className="text-[11px] font-semibold text-[#E21B70] hover:underline cursor-pointer"
          >
            {showRawKeywords
              ? lang === 'bn'
                ? 'চিপ ভিউ দেখুন'
                : 'Switch to chip view'
              : lang === 'bn'
              ? 'কমা-সেপারেটেড এডিট'
              : 'Bulk edit (comma-separated)'}
          </button>
        </div>

        {showRawKeywords ? (
          <textarea
            rows={3}
            value={storefrontForm.seoKeywords}
            onChange={(e) => setStorefrontForm({ ...storefrontForm, seoKeywords: e.target.value })}
            placeholder="food delivery dhaka, kacchi biriyani dhaka, bkash food order"
            className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white"
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {keywords.length === 0 ? (
                <p className="text-neutral-500 italic">
                  {lang === 'bn'
                    ? 'এখনো কোনো কীওয়ার্ড যোগ করা হয়নি।'
                    : 'No keywords added yet. Add keywords below or tap suggestions.'}
                </p>
              ) : (
                keywords.map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF0F6] border border-[#FBCFE8] text-[#E21B70] font-semibold"
                  >
                    <span>{kw}</span>
                    <button
                      type="button"
                      aria-label={`Remove keyword ${kw}`}
                      onClick={() => setKeywordsList(keywords.filter((k) => k !== kw))}
                      className="hover:text-[#2E3138] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
            <div className="flex gap-2">
              <input
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addKeywordFromInput();
                  }
                }}
                placeholder={
                  lang === 'bn'
                    ? 'নতুন কীওয়ার্ড লিখুন (Enter বা কমা দিয়ে যোগ করুন)'
                    : 'Type keyword(s) and press Enter or comma...'
                }
                className="flex-1 px-3 py-2 border border-neutral-200 rounded-lg bg-white"
              />
              <button
                type="button"
                onClick={addKeywordFromInput}
                className="px-3.5 py-2 rounded-lg bg-neutral-100 border border-neutral-200 hover:border-[#E21B70] font-bold text-[#2E3138] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'যোগ' : 'Add'}
              </button>
            </div>
          </>
        )}

        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] font-semibold text-neutral-500">
            {lang === 'bn'
              ? 'সাজেস্টেড ঢাকা ফুড কীওয়ার্ড (ক্লিক করলেই যোগ হবে):'
              : 'Suggested Dhaka Food Keywords (click to add):'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_KEYWORDS.filter(
              (s) => !keywords.some((k) => k.toLowerCase() === s.toLowerCase())
            ).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setKeywordsList([...keywords, s])}
                className="px-2 py-0.5 rounded-md border border-dashed border-neutral-300 bg-neutral-50 hover:border-[#E21B70] hover:text-[#E21B70] text-[11px] font-medium text-neutral-600 cursor-pointer"
              >
                + {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Analytics, Tracking & Verification */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#2E3138] inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#E21B70]" />
              {lang === 'bn'
                ? 'অ্যানালিটিক্স, ট্যাগ ম্যানেজার ও ভেরিফিকেশন'
                : 'Analytics, Tracking Tags & Search Console'}
            </h3>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              {lang === 'bn'
                ? 'শুধু ID অথবা পুরো <script>/<meta> ট্যাগ পেস্ট করলেই অটো-সেট হয়ে যাবে।'
                : 'Paste only the ID or the full <script>/<meta> snippet — we auto-extract the ID safely and inject it live.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <a
              href="https://analytics.google.com/"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1"
            >
              GA4 <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://tagmanager.google.com/"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1"
            >
              GTM <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://business.facebook.com/events_manager2"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1"
            >
              Meta Pixel <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://search.google.com/search-console/welcome"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-[#E21B70] text-white font-semibold inline-flex items-center gap-1 hover:bg-[#C4135E]"
            >
              Search Console <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">
                Google Search Console Verification
              </label>
              {hasVerification && (
                <span className="text-[10px] font-bold text-emerald-700">Active</span>
              )}
            </div>
            <input
              value={storefrontForm.googleSiteVerification}
              onChange={(e) => {
                const raw = e.target.value;
                const contentMatch = raw.match(/content\s*=\s*["']([^"']+)["']/i);
                setStorefrontForm({
                  ...storefrontForm,
                  googleSiteVerification: contentMatch?.[1]?.trim() || raw,
                });
              }}
              placeholder='Token or <meta name="google-site-verification" ...>'
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white font-mono-nums"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">Google Analytics (GA4 ID)</label>
              {ga4Clean && <span className="text-[10px] font-bold text-emerald-700">Active</span>}
            </div>
            <input
              value={storefrontForm.googleAnalyticsId}
              onChange={(e) => {
                const raw = e.target.value;
                const extracted = normalizeGoogleAnalyticsId(raw);
                setStorefrontForm({
                  ...storefrontForm,
                  googleAnalyticsId: raw.includes('<') && extracted ? extracted : raw,
                });
              }}
              onBlur={(e) => {
                const cleaned = normalizeGoogleAnalyticsId(e.target.value);
                if (cleaned || !e.target.value.trim()) {
                  setStorefrontForm({ ...storefrontForm, googleAnalyticsId: cleaned });
                }
              }}
              placeholder="G-XXXXXXXXXX or paste gtag script"
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white font-mono-nums"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">Google Tag Manager (GTM)</label>
              {gtmClean && <span className="text-[10px] font-bold text-emerald-700">Active</span>}
            </div>
            <input
              value={storefrontForm.googleTagManagerId}
              onChange={(e) => {
                const raw = e.target.value;
                const extracted = normalizeGoogleTagManagerId(raw);
                setStorefrontForm({
                  ...storefrontForm,
                  googleTagManagerId: raw.includes('<') && extracted ? extracted : raw,
                });
              }}
              onBlur={(e) => {
                const cleaned = normalizeGoogleTagManagerId(e.target.value);
                if (cleaned || !e.target.value.trim()) {
                  setStorefrontForm({ ...storefrontForm, googleTagManagerId: cleaned });
                }
              }}
              placeholder="GTM-XXXXXXX or paste GTM script"
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white font-mono-nums"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-neutral-700">Meta / Facebook Pixel ID</label>
              {pixelClean && <span className="text-[10px] font-bold text-emerald-700">Active</span>}
            </div>
            <input
              value={storefrontForm.metaPixelId}
              onChange={(e) => {
                const raw = e.target.value;
                const extracted = normalizeMetaPixelId(raw);
                setStorefrontForm({
                  ...storefrontForm,
                  metaPixelId: raw.includes('<') && extracted ? extracted : raw,
                });
              }}
              onBlur={(e) => {
                const cleaned = normalizeMetaPixelId(e.target.value);
                if (cleaned || !e.target.value.trim()) {
                  setStorefrontForm({ ...storefrontForm, metaPixelId: cleaned });
                }
              }}
              placeholder="123456789012345 or paste Pixel script"
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg bg-white font-mono-nums"
            />
          </div>
        </div>
      </div>

      {/* Live Google & Social Previews + Quick Copy Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              {lang === 'bn' ? 'Google সার্চ প্রিভিউ' : 'Google Search Preview'}
            </p>
            <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 bg-neutral-50 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setPreviewLang('en')}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  previewLang === 'en' ? 'bg-white text-[#E21B70] shadow-xs' : 'text-neutral-500'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setPreviewLang('bn')}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  previewLang === 'bn' ? 'bg-white text-[#E21B70] shadow-xs' : 'text-neutral-500'
                }`}
              >
                BN
              </button>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
            <p className="text-[11px] text-emerald-700 truncate">{siteOrigin}/</p>
            <p className="text-sm font-semibold text-[#1a0dab] truncate">{previewTitle}</p>
            <p className="text-xs text-neutral-600 line-clamp-2">{previewDesc}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => copyText('sitemap', `${siteOrigin}/sitemap.xml`)}
              className="px-2.5 py-1 rounded-lg bg-neutral-50 border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedKey === 'sitemap' ? 'Copied!' : 'Copy Sitemap URL'}
            </button>
            <button
              type="button"
              onClick={() => copyText('robots', `${siteOrigin}/robots.txt`)}
              className="px-2.5 py-1 rounded-lg bg-neutral-50 border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedKey === 'robots' ? 'Copied!' : 'Copy Robots URL'}
            </button>
            <button
              type="button"
              onClick={() => copyText('meta', metaTagsSnippet)}
              className="px-2.5 py-1 rounded-lg bg-neutral-50 border border-neutral-200 hover:border-[#E21B70] font-semibold text-[#2E3138] inline-flex items-center gap-1 cursor-pointer"
            >
              <Code2 className="w-3 h-3" />
              {copiedKey === 'meta' ? 'Copied HTML!' : 'Copy Meta Tags HTML'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            {lang === 'bn' ? 'Facebook / WhatsApp শেয়ার কার্ড প্রিভিউ' : 'Social Share Card Preview'}
          </p>
          <div className="rounded-xl border border-neutral-200 overflow-hidden bg-neutral-50">
            <img
              src="/og-banner.jpg"
              alt="OpenGraph Social Preview"
              className="w-full h-32 object-cover bg-neutral-200"
            />
            <div className="p-3 space-y-0.5">
              <p className="text-[10px] font-bold uppercase text-neutral-500">
                {siteOrigin.replace(/^https?:\/\//, '')}
              </p>
              <p className="text-xs font-extrabold text-[#2E3138] truncate">{previewTitle}</p>
              <p className="text-[11px] text-neutral-600 line-clamp-1">{previewDesc}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Live Audit Results */}
      {seoCheckResult && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Sitemap Live ({seoCheckResult.indexedUrls} URLs)
              </span>
              <span className="text-neutral-500">
                {seoCheckResult.approvedRestaurants ?? 0} Restaurants ·{' '}
                {seoCheckResult.approvedShops ?? 0} Shops · {seoCheckResult.totalMenuItems ?? 0} Items
              </span>
            </div>
            {seoCheckResult.audit && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  seoCheckResult.audit.score >= 85
                    ? 'bg-emerald-100 text-emerald-800'
                    : seoCheckResult.audit.score >= 65
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                Live Audit: {seoCheckResult.audit.score}/100 ({seoCheckResult.audit.grade})
              </span>
            )}
          </div>
          {seoCheckResult.audit && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {seoCheckResult.audit.checks.map((chk) => (
                <div
                  key={chk.key}
                  className={`px-3 py-2 rounded-xl border flex items-start justify-between gap-2 ${
                    chk.status === 'pass'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : chk.status === 'warn'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{chk.label}</p>
                    <p className="text-[10px] opacity-85 truncate">{chk.detail}</p>
                  </div>
                  <span className="font-extrabold uppercase text-[10px] shrink-0">
                    {chk.status === 'pass' ? 'OK' : chk.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4-Step Ranking Action Plan */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 text-xs text-neutral-600 space-y-2">
        <p className="font-extrabold text-[#2E3138]">
          {lang === 'bn' ? 'গুগলে দ্রুত র‍্যাংক করার ৪টি ধাপ:' : 'Google Ranking Action Plan (4 Steps):'}
        </p>
        <ol className="list-decimal list-inside space-y-1">
          <li>
            {lang === 'bn'
              ? `${siteOrigin} ডোমেইন Google Search Console-এ Add করে Verification Code উপরে পেস্ট ও Save করুন।`
              : `Add ${siteOrigin} to Google Search Console and verify ownership with the token above.`}
          </li>
          <li>
            {lang === 'bn'
              ? `Search Console-এর Sitemaps মেনুতে ${siteOrigin}/sitemap.xml সাবমিট করুন।`
              : `Submit ${siteOrigin}/sitemap.xml inside Google Search Console Sitemaps so all stores & dishes index quickly.`}
          </li>
          <li>
            {lang === 'bn'
              ? 'Google Business Profile তৈরি করে ঢাকার ঠিকানা, ফোন নম্বর ও এই সাইটের লিংক দিন।'
              : 'Create a Google Business Profile for Foodron BD (Dhaka) with matching phone & live website URL.'}
          </li>
          <li>
            {lang === 'bn'
              ? 'Facebook, WhatsApp ও ডেলিভারি বক্সে প্রতিটি রেস্টুরেন্ট/শপের সরাসরি লিংক শেয়ার করে ট্রাফিক বাড়ান।'
              : 'Share direct store links (?restaurant=...) across Facebook & WhatsApp to grow clicks and local authority.'}
          </li>
        </ol>
      </div>
    </form>
    </div>
  );
}
