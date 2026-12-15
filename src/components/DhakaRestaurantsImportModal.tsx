import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, MapPin, Plus, Search, Sparkles, Store, UtensilsCrossed, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  DHAKA_BEST_RESTAURANTS,
  isCuratedRestaurantAlreadyAdded,
  parseBulkRestaurantsInput,
  type CuratedDhakaRestaurant,
} from '../lib/dhaka-restaurants-catalog';
import type { Lang } from '../types/marketplace';

interface DhakaRestaurantsImportModalProps {
  lang: Lang;
  existingRestaurants: Array<{ id: number; name: string; slug: string }>;
  onClose: () => void;
  onImported: (result: { addedCount: number; skippedCount: number }) => Promise<void> | void;
  onFillSingleRestaurant: (preset: CuratedDhakaRestaurant) => void;
}

const SAMPLE_BULK_LINES = [
  'Al-Razzaque — Old Dhaka | Bangshal | Biriyani | 29/1 North South Road, Bangshal, Dhaka | 01711880201 | 50 | 220',
  'Sultana Tehari Ghar — Farmgate | Farmgate | Biriyani | Indira Road, Farmgate, Dhaka | 01811880202 | 45 | 180',
  'Cafe Rio — Dhanmondi | Dhanmondi 27 | Burger | Satmasjid Road, Dhanmondi, Dhaka | 01911880203 | 49 | 200',
].join('\n');

export const DhakaRestaurantsImportModal: React.FC<DhakaRestaurantsImportModalProps> = ({
  lang,
  existingRestaurants,
  onClose,
  onImported,
  onFillSingleRestaurant,
}) => {
  const [tab, setTab] = useState<'curated' | 'bulk'>('curated');
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [bulkText, setBulkText] = useState('');
  const [useAffiliateMarkup, setUseAffiliateMarkup] = useState(true);
  const [useRestaurantSelfDelivery, setUseRestaurantSelfDelivery] = useState(true);
  const [commissionRate, setCommissionRate] = useState('15.00');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    DHAKA_BEST_RESTAURANTS.forEach((r) => set.add(r.area));
    return ['all', ...Array.from(set)];
  }, []);

  const enrichedCatalog = useMemo(() => {
    return DHAKA_BEST_RESTAURANTS.map((r) => ({
      ...r,
      alreadyAdded: isCuratedRestaurantAlreadyAdded(r, existingRestaurants),
    }));
  }, [existingRestaurants]);

  const availableSlugs = useMemo(
    () => enrichedCatalog.filter((r) => !r.alreadyAdded).map((r) => r.slug),
    [enrichedCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCatalog.filter((r) => {
      if (areaFilter !== 'all' && r.area !== areaFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.nameBn.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q)
      );
    });
  }, [enrichedCatalog, search, areaFilter]);

  const bulkPreview = useMemo(() => {
    if (!bulkText.trim()) {
      return { validItems: [], errors: [] };
    }
    return parseBulkRestaurantsInput(bulkText);
  }, [bulkText]);

  const toggleSlug = (slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleImportSelected = async (slugsToImport: string[]) => {
    if (slugsToImport.length === 0) {
      setErrorMsg(
        lang === 'bn'
          ? 'অন্তত ১টি রেস্টুরেন্ট সিলেক্ট করুন।'
          : 'Please select at least one restaurant to add.'
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ addedCount: number; skippedCount: number }>(
        '/api/admin/restaurants/import-dhaka',
        {
          method: 'POST',
          body: JSON.stringify({
            presetSlugs: slugsToImport,
            useAffiliateMarkup,
            useRestaurantSelfDelivery,
            commissionRate: commissionRate.trim() || '15.00',
          }),
        }
      );
      await onImported({ addedCount: res.addedCount, skippedCount: res.skippedCount });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to import restaurants');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportBulk = async () => {
    if (bulkPreview.validItems.length === 0) {
      setErrorMsg(
        bulkPreview.errors[0] ||
          (lang === 'bn'
            ? 'সঠিক ফরম্যাটে অন্তত ১টি রেস্টুরেন্ট লিখুন।'
            : 'Please enter at least one valid restaurant line or JSON object.')
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ addedCount: number; skippedCount: number }>(
        '/api/admin/restaurants/import-dhaka',
        {
          method: 'POST',
          body: JSON.stringify({
            customRestaurants: bulkPreview.validItems,
            useAffiliateMarkup,
            useRestaurantSelfDelivery,
            commissionRate: commissionRate.trim() || '15.00',
          }),
        }
      );
      await onImported({ addedCount: res.addedCount, skippedCount: res.skippedCount });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to import custom restaurants');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'ঢাকার সেরা রেস্টুরেন্ট যুক্ত করুন' : "Add Dhaka's Best Restaurants"}
    >
      <div className="bg-white rounded-2xl border border-neutral-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-start justify-between gap-4 bg-[#FFF9FB]">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E21B70]" />
              <h3 className="font-bold text-base text-[#2E3138]">
                {lang === 'bn'
                  ? 'ঢাকার সেরা রেস্টুরেন্ট যুক্ত করুন (১ ক্লিকে লাইভ মেনুসহ)'
                  : "Add Dhaka's Best Restaurants (One-Click Live Launch)"}
              </h3>
            </div>
            <p className="text-xs text-neutral-600 mt-1">
              {lang === 'bn'
                ? 'পুরান ঢাকা, গুলশান, বনানী, ধানমন্ডি, উত্তরা ও মতিঝিলের জনপ্রিয় রেস্টুরেন্ট ও তাদের সিগনেচার মেনু একসাথে সাইটে যোগ করুন।'
                : 'Add iconic Dhaka restaurants with verified GPS coordinates, zones, and starter signature dishes straight to your storefront.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dhaka restaurants importer"
            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('curated');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === 'curated'
                  ? 'bg-[#E21B70] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `ঢাকার জনপ্রিয় তালিকা (${availableSlugs.length} বাকি)`
                  : `Curated Dhaka Top (${availableSlugs.length} available)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('bulk');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === 'bulk'
                  ? 'bg-[#E21B70] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'বাল্ক পেস্ট (CSV / JSON)' : 'Bulk Import (Lines / JSON)'}</span>
            </button>
          </div>

          {tab === 'curated' && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSelectedSlugs(availableSlugs)}
                disabled={availableSlugs.length === 0}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 font-semibold text-neutral-700 hover:border-[#E21B70] disabled:opacity-40"
              >
                {lang === 'bn' ? 'সবগুলো সিলেক্ট করুন' : `Select All (${availableSlugs.length})`}
              </button>
              {selectedSlugs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedSlugs([])}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 font-semibold text-neutral-500 hover:text-neutral-800"
                >
                  {lang === 'bn' ? 'ক্লিয়ার' : 'Clear'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {/* Partner Affiliate Commission & Self-Delivery Options */}
          <div className="p-3.5 rounded-xl bg-[#FFF9FB] border border-[#E21B70]/20 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#2E3138]">
                <input
                  type="checkbox"
                  checked={useAffiliateMarkup}
                  onChange={(e) => setUseAffiliateMarkup(e.target.checked)}
                  className="accent-[#E21B70]"
                />
                <span>
                  {lang === 'bn'
                    ? 'অ্যাফিলিয়েট প্রাইসিং (মূল দাম + কমিশন %)'
                    : 'Affiliate Markup (Base + Comm%)'}
                </span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#2E3138]">
                <input
                  type="checkbox"
                  checked={useRestaurantSelfDelivery}
                  onChange={(e) => setUseRestaurantSelfDelivery(e.target.checked)}
                  className="accent-[#E21B70]"
                />
                <span>
                  {lang === 'bn'
                    ? 'নিজস্ব ডেলিভারি + ডেলিভারির পর বিকাশ'
                    : 'Self-Delivery + bKash After Delivery'}
                </span>
              </label>
            </div>
            <label className="inline-flex items-center gap-1.5 font-semibold text-neutral-700">
              <span>{lang === 'bn' ? 'কমিশন %' : 'Comm %'}</span>
              <input
                type="text"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                aria-label="Default affiliate commission rate"
                className="w-16 px-2 py-1 text-center rounded-lg border border-neutral-200 bg-white tabular-nums font-bold"
              />
            </label>
          </div>

          {tab === 'curated' ? (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'রেস্টুরেন্ট, এলাকা বা খাবার খুঁজুন (যেমন: Haji, Dhanmondi)...'
                        : 'Search restaurant, area, or cuisine (e.g. Haji, Banani, Burger)...'
                    }
                    className="w-full pl-8 pr-3 py-2 text-xs border border-neutral-200 rounded-xl"
                  />
                </div>
                <select
                  aria-label="Filter curated Dhaka restaurants by area"
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white"
                >
                  {areaOptions.map((a) => (
                    <option key={a} value={a}>
                      {a === 'all' ? (lang === 'bn' ? 'সব এলাকা (Dhaka)' : 'All Dhaka Areas') : a}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredCatalog.map((item) => {
                  const checked = selectedSlugs.includes(item.slug);
                  return (
                    <div
                      key={item.slug}
                      className={`rounded-xl border p-3.5 flex gap-3 transition-colors ${
                        item.alreadyAdded
                          ? 'bg-neutral-50 border-neutral-200 opacity-75'
                          : checked
                          ? 'bg-[#FFF9FB] border-[#E21B70]'
                          : 'bg-white border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <img
                        src={item.coverUrl}
                        alt={item.name}
                        className="w-16 h-16 rounded-xl object-cover bg-neutral-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex items-start gap-2 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              disabled={item.alreadyAdded}
                              checked={item.alreadyAdded ? true : checked}
                              onChange={() => toggleSlug(item.slug)}
                              className="mt-0.5 accent-[#E21B70]"
                            />
                            <span className="font-bold text-xs text-[#2E3138] leading-snug">
                              {item.name}
                            </span>
                          </label>
                          {item.alreadyAdded && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 shrink-0">
                              <CheckCircle2 className="w-3 h-3" />
                              Added
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-500 truncate">
                          {item.nameBn}
                          {item.email ? ` · ${item.email}` : ''}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-600 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#E21B70]" />
                            {item.area}
                          </span>
                          <span>· {item.cuisine}</span>
                          <span>· ৳{item.deliveryFee} fee</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <UtensilsCrossed className="w-3 h-3" />
                            +{item.starterItems.length} dishes
                          </span>
                        </div>
                        {item.sourceWebsiteUrl && (
                          <p className="text-[10px] text-neutral-500 truncate">
                            {item.sourceWebsiteUrl}
                          </p>
                        )}
                        {!item.alreadyAdded && (
                          <div className="pt-1 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onFillSingleRestaurant(item);
                              }}
                              className="text-[11px] font-semibold text-[#E21B70] hover:underline"
                            >
                              {lang === 'bn' ? 'ফর্মে কাস্টমাইজ করুন' : 'Customize in Form'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-neutral-600">
                  {lang === 'bn'
                    ? 'প্রতি লাইনে লিখুন: Name | Area | Cuisine | Address | Phone (অথবা JSON অ্যারে পেস্ট করুন)'
                    : 'One per line: Name | Area | Cuisine | Address | Phone (or paste a JSON array)'}
                </p>
                <button
                  type="button"
                  onClick={() => setBulkText(SAMPLE_BULK_LINES)}
                  className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-[#E21B70] hover:bg-[#FFF9FB]"
                >
                  {lang === 'bn' ? 'উদাহরণ লোড করুন' : 'Load Sample Lines'}
                </button>
              </div>
              <textarea
                rows={7}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={SAMPLE_BULK_LINES}
                className="w-full p-3 text-xs font-mono border border-neutral-200 rounded-xl focus:outline-none focus:border-[#E21B70]"
              />
              {bulkPreview.errors.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                  {bulkPreview.errors.slice(0, 5).map((err, i) => (
                    <p key={i}>{err}</p>
                  ))}
                </div>
              )}
              {bulkPreview.validItems.length > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {lang === 'bn'
                    ? `${bulkPreview.validItems.length}টি রেস্টুরেন্ট ইম্পোর্টের জন্য প্রস্তুত।`
                    : `${bulkPreview.validItems.length} valid restaurant(s) ready to import.`}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-neutral-200 bg-neutral-50 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-neutral-500">
            {lang === 'bn'
              ? 'মিডিয়া সীমা: প্রতি ছবি সর্বোচ্চ ৪.৫ MB (অটো কম্প্রেসড)। বড় মিডিয়া লাইব্রেরির জন্য এক্সটার্নাল URL বা Cloud Storage ব্যবহার করুন।'
              : 'Media upload: up to 4.5 MB raw per photo (auto-compressed). Use external URLs / Cloud Storage for multi-GB media.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-700"
            >
              {lang === 'bn' ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            {tab === 'curated' ? (
              <>
                <button
                  type="button"
                  disabled={submitting || selectedSlugs.length === 0}
                  onClick={() => handleImportSelected(selectedSlugs)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E3138] hover:bg-black text-white text-xs font-semibold disabled:opacity-45"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {submitting
                      ? 'Adding...'
                      : lang === 'bn'
                      ? `সিলেক্টেড যুক্ত করুন (${selectedSlugs.length})`
                      : `Add Selected (${selectedSlugs.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={submitting || availableSlugs.length === 0}
                  onClick={() => handleImportSelected(availableSlugs)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-45"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {submitting
                      ? 'Adding...'
                      : lang === 'bn'
                      ? `সবগুলো যুক্ত করুন (${availableSlugs.length})`
                      : `Add All Missing (${availableSlugs.length})`}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={submitting || bulkPreview.validItems.length === 0}
                onClick={handleImportBulk}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold disabled:opacity-45"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? 'Importing...'
                    : lang === 'bn'
                    ? `ইম্পোর্ট করুন (${bulkPreview.validItems.length})`
                    : `Import Valid (${bulkPreview.validItems.length})`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
