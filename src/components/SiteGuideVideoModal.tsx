import React, { useEffect, useState } from 'react';
import { Bike, BookOpen, ExternalLink, PlayCircle, Store, X } from 'lucide-react';
import {
  getYouTubeEmbedUrl,
  RIDER_ONBOARDING_GUIDE,
  SITE_BANGLA_GUIDE_VIDEO,
  VENDOR_ONBOARDING_GUIDE,
  type GuideVideoMeta,
} from '../lib/partner-guides';
import type { Lang } from '../types/marketplace';

export type GuideVideoTabId = 'site' | 'partner' | 'rider';

interface SiteGuideVideoModalProps {
  open: boolean;
  lang: Lang;
  initialTab?: GuideVideoTabId;
  onClose: () => void;
}

export function SiteGuideVideoModal({
  open,
  lang,
  initialTab = 'site',
  onClose,
}: SiteGuideVideoModalProps) {
  const [activeTab, setActiveTab] = useState<GuideVideoTabId>(initialTab);

  useEffect(() => {
    if (open) setActiveTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isBn = lang === 'bn';
  const tabs: Array<{
    id: GuideVideoTabId;
    label: string;
    icon: React.ReactNode;
    video: GuideVideoMeta;
  }> = [
    {
      id: 'site',
      label: isBn ? 'সাইট গাইড (বাংলা)' : 'Site Guide (Bangla)',
      icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
      video: SITE_BANGLA_GUIDE_VIDEO,
    },
    ...(VENDOR_ONBOARDING_GUIDE.guideVideo
      ? [
          {
            id: 'partner' as const,
            label: isBn ? 'রেস্টুরেন্ট পার্টনার' : 'Restaurant Partner',
            icon: <Store className="w-3.5 h-3.5 shrink-0" />,
            video: VENDOR_ONBOARDING_GUIDE.guideVideo,
          },
        ]
      : []),
    ...(RIDER_ONBOARDING_GUIDE.guideVideo
      ? [
          {
            id: 'rider' as const,
            label: isBn ? 'সাইকেল রাইডার' : 'Cycle Rider',
            icon: <Bike className="w-3.5 h-3.5 shrink-0" />,
            video: RIDER_ONBOARDING_GUIDE.guideVideo,
          },
        ]
      : []),
  ];

  const current = tabs.find((t) => t.id === activeTab) ?? tabs[0];
  const embedUrl = getYouTubeEmbedUrl(current.video.youtubeId);

  return (
    <div
      data-testid="site-guide-video-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? 'Foodron BD ভিডিও গাইড' : 'Foodron BD Video Guides'}
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0">
              <PlayCircle className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#E21B70]">
                {isBn ? 'ভিডিও গাইড হাব · YouTube' : 'Video Guide Hub · YouTube'}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#2E3138] truncate">
                {isBn ? current.video.titleBn : current.video.titleEn}
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-testid="site-guide-video-close"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close video guide'}
            className="p-2 rounded-xl border border-neutral-200 text-neutral-600 hover:text-[#2E3138] hover:border-neutral-300 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Video Tabs */}
        <div className="px-4 sm:px-6 pt-3 pb-2 bg-neutral-50 border-b border-neutral-200/80 flex items-center gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const active = tab.id === current.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`site-guide-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-[#E21B70] text-white border-[#E21B70]'
                    : 'bg-white text-[#2E3138] border-neutral-200 hover:border-[#E21B70]/50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-3 overflow-y-auto">
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-neutral-950 border border-neutral-200">
            <iframe
              key={current.video.youtubeId}
              src={embedUrl}
              title={isBn ? current.video.titleBn : current.video.titleEn}
              className="absolute inset-0 w-full h-full border-0"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              {isBn ? current.video.subtitleBn : current.video.subtitleEn}
            </p>
            <a
              href={current.video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] hover:text-[#E21B70] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isBn ? 'YouTube-এ দেখুন' : 'Watch on YouTube'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
