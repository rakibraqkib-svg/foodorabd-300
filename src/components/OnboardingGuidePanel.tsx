import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Languages,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getDefaultGuideLanguageMode,
  getPartnerGuide,
  type GuideLanguageMode,
  type PartnerGuideRole,
} from '../lib/partner-guides';
import type { Lang } from '../types/marketplace';
import { PartnerVideoGuideCard } from './PartnerVideoGuideCard';

interface OnboardingGuidePanelProps {
  role: PartnerGuideRole;
  appLang: Lang;
  variant: 'banner' | 'full';
  storeType?: 'restaurant' | 'shop';
  justCreatedAccount?: boolean;
  onOpenFullGuide?: () => void;
  onDismissBanner?: () => void;
  onNavigateTab?: (targetTab: string) => void;
}

export function OnboardingGuidePanel({
  role,
  appLang,
  variant,
  storeType = 'restaurant',
  justCreatedAccount = false,
  onOpenFullGuide,
  onDismissBanner,
  onNavigateTab,
}: OnboardingGuidePanelProps) {
  const guide = useMemo(() => getPartnerGuide(role, storeType), [role, storeType]);
  const [guideLang, setGuideLang] = useState<GuideLanguageMode>(() =>
    getDefaultGuideLanguageMode(appLang)
  );
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (variant === 'banner') {
    return (
      <section
        data-testid={`${role}-onboarding-guide-banner`}
        aria-label={appLang === 'bn' ? guide.welcomeTitleBn : guide.welcomeTitleEn}
        className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-[#E21B70]">
                {justCreatedAccount
                  ? appLang === 'bn'
                    ? 'অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে'
                    : 'Account Created Successfully'
                  : appLang === 'bn'
                  ? guide.badgeBn
                  : guide.badgeEn}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {role === 'rider'
                  ? 'Rider Portal'
                  : storeType === 'shop'
                  ? 'Shop Partner Portal'
                  : 'Restaurant Owner Portal'}
              </span>
              <span aria-hidden="true">·</span>
              <span>EN + বাংলা</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#2E3138] leading-snug">
              {appLang === 'bn' ? guide.welcomeTitleBn : guide.welcomeTitleEn}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-3xl">
              {guide.bannerDescEn}
            </p>
            <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed max-w-3xl">
              {guide.bannerDescBn}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenFullGuide && (
            <button
              type="button"
              data-testid={`${role}-open-full-guide-btn`}
              onClick={onOpenFullGuide}
              className="px-4 py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {appLang === 'bn'
                  ? 'সম্পূর্ণ গাইড দেখুন (EN / বাংলা)'
                  : 'Open User Guide (EN / বাংলা)'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {onDismissBanner && (
            <button
              type="button"
              data-testid={`${role}-dismiss-guide-banner-btn`}
              onClick={onDismissBanner}
              aria-label={appLang === 'bn' ? 'গাইড ব্যানার বন্ধ করুন' : 'Dismiss user guide banner'}
              className="px-3 py-2.5 rounded-xl border border-neutral-200 hover:border-neutral-300 bg-white text-neutral-600 hover:text-[#2E3138] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>{appLang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  const completedCount = guide.checklist.filter((item) => Boolean(checkedIds[item.id])).length;

  return (
    <div data-testid={`${role}-full-user-guide`} className="space-y-5">
      {/* Header + Bilingual Mode Switcher */}
      <section className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-[#E21B70]">
                {guide.badgeEn} · {guide.badgeBn}
              </span>
              {justCreatedAccount && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {appLang === 'bn' ? 'অ্যাকাউন্ট প্রস্তুত' : 'New Account Ready'}
                    </span>
                  </span>
                </>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-[#2E3138] tracking-tight">
              {guideLang === 'bn'
                ? guide.welcomeTitleBn
                : guideLang === 'en'
                ? guide.welcomeTitleEn
                : `${guide.welcomeTitleEn} — ${guide.welcomeTitleBn}`}
            </h2>

            {(guideLang === 'en' || guideLang === 'both') && (
              <p className="text-sm text-neutral-600 leading-relaxed">
                {guide.welcomeSubtitleEn}
              </p>
            )}
            {(guideLang === 'bn' || guideLang === 'both') && (
              <p className="text-sm text-neutral-700 leading-relaxed">
                {guide.welcomeSubtitleBn}
              </p>
            )}
          </div>

          <div
            role="group"
            aria-label="Guide language selector"
            className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl border border-neutral-200/80 shrink-0 self-start"
          >
            <span className="px-2 text-neutral-500 inline-flex items-center">
              <Languages className="w-3.5 h-3.5" />
            </span>
            <button
              type="button"
              data-testid={`${role}-guide-lang-both`}
              onClick={() => setGuideLang('both')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                guideLang === 'both'
                  ? 'bg-white text-[#2E3138] shadow-xs'
                  : 'text-neutral-600 hover:text-[#2E3138]'
              }`}
            >
              EN + বাংলা
            </button>
            <button
              type="button"
              data-testid={`${role}-guide-lang-bn`}
              onClick={() => setGuideLang('bn')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                guideLang === 'bn'
                  ? 'bg-white text-[#2E3138] shadow-xs'
                  : 'text-neutral-600 hover:text-[#2E3138]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              data-testid={`${role}-guide-lang-en`}
              onClick={() => setGuideLang('en')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                guideLang === 'en'
                  ? 'bg-white text-[#2E3138] shadow-xs'
                  : 'text-neutral-600 hover:text-[#2E3138]'
              }`}
            >
              English
            </button>
          </div>
        </div>

        {/* Interactive First-Time Setup Checklist */}
        <div className="pt-4 border-t border-neutral-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#2E3138]">
              {guideLang === 'bn'
                ? guide.checklistTitleBn
                : guideLang === 'en'
                ? guide.checklistTitleEn
                : `${guide.checklistTitleEn} · ${guide.checklistTitleBn}`}
            </h3>
            <span className="text-xs font-semibold text-neutral-500 tabular-nums">
              {completedCount}/{guide.checklist.length}{' '}
              {guideLang === 'bn' || (guideLang === 'both' && appLang === 'bn')
                ? 'সম্পন্ন'
                : 'completed'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {guide.checklist.map((item) => {
              const checked = Boolean(checkedIds[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleCheck(item.id)}
                  aria-pressed={checked}
                  className={`text-left p-3 rounded-xl border transition-colors flex items-start gap-2.5 ${
                    checked
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-neutral-50/60 border-neutral-200 hover:border-[#E21B70]/40 text-[#2E3138]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      checked ? 'text-emerald-600' : 'text-neutral-400'
                    }`}
                  />
                  <span className="space-y-0.5 text-xs leading-relaxed">
                    {(guideLang === 'en' || guideLang === 'both') && (
                      <span className={`block font-semibold ${checked ? 'line-through opacity-80' : ''}`}>
                        {item.labelEn}
                      </span>
                    )}
                    {(guideLang === 'bn' || guideLang === 'both') && (
                      <span className={`block text-neutral-600 ${checked ? 'line-through opacity-80' : ''}`}>
                        {item.labelBn}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Embedded YouTube Video Guide */}
      {guide.guideVideo && (
        <PartnerVideoGuideCard
          video={guide.guideVideo}
          appLang={appLang}
          guideLang={guideLang}
          variant="full"
          testId={`${role}-guide-video`}
        />
      )}

      {/* 5 Step-by-Step Operations Manual Sections */}
      <section className="bg-white rounded-2xl border border-neutral-200 divide-y divide-neutral-100">
        {guide.steps.map((step) => (
          <article key={step.id} className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#E21B70] tabular-nums">
                  {step.stepNumber}.{' '}
                  {guideLang === 'bn'
                    ? step.titleBn
                    : guideLang === 'en'
                    ? step.titleEn
                    : `${step.titleEn} · ${step.titleBn}`}
                </p>
                {(guideLang === 'en' || guideLang === 'both') && (
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    {step.summaryEn}
                  </p>
                )}
                {(guideLang === 'bn' || guideLang === 'both') && (
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    {step.summaryBn}
                  </p>
                )}
              </div>

              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab(step.actionTargetTab)}
                  className="px-3.5 py-2 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] hover:text-[#E21B70] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <span>
                    {guideLang === 'bn' ? step.actionLabelBn : step.actionLabelEn}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              className={`grid gap-4 ${
                guideLang === 'both' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {(guideLang === 'en' || guideLang === 'both') && (
                <div className="space-y-2">
                  {guideLang === 'both' && (
                    <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      English Guide
                    </p>
                  )}
                  <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-700 leading-relaxed list-disc pl-5">
                    {step.bulletsEn.map((bullet, idx) => (
                      <li key={`${step.id}-en-${idx}`}>{bullet}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(guideLang === 'bn' || guideLang === 'both') && (
                <div className="space-y-2">
                  {guideLang === 'both' && (
                    <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      বাংলা গাইড
                    </p>
                  )}
                  <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-700 leading-relaxed list-disc pl-5">
                    {step.bulletsBn.map((bullet, idx) => (
                      <li key={`${step.id}-bn-${idx}`}>{bullet}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </article>
        ))}

        {/* Support Footer Row */}
        <div className="p-5 sm:p-6 bg-neutral-50/70 rounded-b-2xl space-y-1">
          {(guideLang === 'en' || guideLang === 'both') && (
            <p className="text-xs sm:text-sm font-medium text-neutral-700">
              {guide.supportNoteEn}
            </p>
          )}
          {(guideLang === 'bn' || guideLang === 'both') && (
            <p className="text-xs sm:text-sm text-neutral-600">{guide.supportNoteBn}</p>
          )}
        </div>
      </section>
    </div>
  );
}
