import React, { useEffect, useState } from 'react';
import { Bike, BookOpen, Download, ExternalLink, PlayCircle, ShoppingBag, Store, X } from 'lucide-react';
import {
  getYouTubeEmbedUrl,
  ORDER_NOW_MARKETING_VIDEO,
  resolveGuideVideo,
  RIDER_ONBOARDING_GUIDE,
  SITE_BANGLA_GUIDE_VIDEO,
  SITE_ENGLISH_GUIDE_VIDEO,
  VENDOR_ONBOARDING_GUIDE,
  type GuideVideoMeta,
} from '../lib/partner-guides';
import type { Lang } from '../types/marketplace';

export type GuideVideoTabId = 'site' | 'site-en' | 'site-bn' | 'order' | 'partner' | 'rider';
type VisibleTabId = 'site' | 'order' | 'partner' | 'rider';

interface SiteGuideVideoModalProps {
  open: boolean;
  lang: Lang;
  initialTab?: GuideVideoTabId;
  onClose: () => void;
}

const BILINGUAL_SITE_GUIDE_VIDEO: GuideVideoMeta = {
  ...SITE_BANGLA_GUIDE_VIDEO,
  youtubeIdEn: SITE_ENGLISH_GUIDE_VIDEO.youtubeId,
  urlEn: SITE_ENGLISH_GUIDE_VIDEO.url,
  titleEn: SITE_ENGLISH_GUIDE_VIDEO.titleEn,
  titleBn: SITE_BANGLA_GUIDE_VIDEO.titleBn,
  subtitleEn: SITE_ENGLISH_GUIDE_VIDEO.subtitleEn,
  subtitleBn: SITE_BANGLA_GUIDE_VIDEO.subtitleBn,
};

function resolveVisibleTab(tab: GuideVideoTabId): VisibleTabId {
  if (tab === 'site-en' || tab === 'site-bn') return 'site';
  return tab;
}

function resolveInitialVideoLang(tab: GuideVideoTabId): Lang | null {
  if (tab === 'site-en') return 'en';
  if (tab === 'site-bn') return 'bn';
  return null;
}

export function SiteGuideVideoModal({
  open,
  lang,
  initialTab = 'site',
  onClose,
}: SiteGuideVideoModalProps) {
  const [activeTab, setActiveTab] = useState<VisibleTabId>(() => resolveVisibleTab(initialTab));
  const [videoLangOverride, setVideoLangOverride] = useState<Lang | null>(() =>
    resolveInitialVideoLang(initialTab)
  );

  useEffect(() => {
    if (open) {
      setActiveTab(resolveVisibleTab(initialTab));
      setVideoLangOverride(resolveInitialVideoLang(initialTab));
    }
  }, [open, initialTab, lang]);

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
    id: VisibleTabId;
    label: string;
    icon: React.ReactNode;
    video: GuideVideoMeta;
  }> = [
    {
      id: 'site',
      label: isBn ? 'সাইট গাইড' : 'Site Guide',
      icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
      video: BILINGUAL_SITE_GUIDE_VIDEO,
    },
    {
      id: 'order',
      label: isBn ? 'অর্ডার করুন' : 'Order Now',
      icon: <ShoppingBag className="w-3.5 h-3.5 shrink-0" />,
      video: ORDER_NOW_MARKETING_VIDEO,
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
  const hasBilingualVideo = Boolean(
    (current.video.youtubeIdEn && current.video.urlEn) || current.video.localVideoUrlBn
  );
  const activeVideoLang: Lang = videoLangOverride ?? lang;
  const useLocalBnVideo = activeVideoLang === 'bn' && Boolean(current.video.localVideoUrlBn);
  const resolvedVideo = resolveGuideVideo(current.video, activeVideoLang);
  const embedUrl = getYouTubeEmbedUrl(resolvedVideo.youtubeId);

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
        className="w-full max-w-3xl bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0">
              <PlayCircle className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#E21B70]">
                {useLocalBnVideo
                  ? isBn
                    ? 'ভিডিও গাইড হাব · বাংলা HD'
                    : 'Video Guide Hub · Bangla HD'
                  : isBn
                    ? 'ভিডিও গাইড হাব · YouTube'
                    : 'Video Guide Hub · YouTube'}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#2E3138] truncate">
                {activeVideoLang === 'bn' ? current.video.titleBn : current.video.titleEn}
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
                onClick={() => {
                  setActiveTab(tab.id);
                  setVideoLangOverride(null);
                }}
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
            {useLocalBnVideo && current.video.localVideoUrlBn ? (
              <video
                key={current.video.localVideoUrlBn}
                data-testid="site-guide-local-video-bn"
                src={current.video.localVideoUrlBn}
                controls
                playsInline
                preload="metadata"
                className="absolute inset-0 w-full h-full object-contain bg-black"
              />
            ) : (
              <iframe
                key={resolvedVideo.youtubeId}
                src={embedUrl}
                title={activeVideoLang === 'bn' ? current.video.titleBn : current.video.titleEn}
                className="absolute inset-0 w-full h-full border-0"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              {activeVideoLang === 'bn' ? current.video.subtitleBn : current.video.subtitleEn}
            </p>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              {hasBilingualVideo && (
                <div className="inline-flex items-center rounded-xl border border-neutral-200 bg-neutral-50 p-0.5">
                  {(['en', 'bn'] as const).map((code) => {
                    const selected = activeVideoLang === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        data-testid={`site-guide-video-lang-${code}`}
                        onClick={() => setVideoLangOverride(code)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#E21B70] text-white'
                            : 'text-neutral-600 hover:text-[#2E3138]'
                        }`}
                      >
                        {code === 'en' ? 'English' : 'বাংলা'}
                      </button>
                    );
                  })}
                </div>
              )}
              {useLocalBnVideo && current.video.localVideoUrlBn ? (
                <a
                  href={current.video.localVideoUrlBn}
                  download="foodronbd-order-now-marketing-bn.mp4"
                  data-testid="site-guide-download-video-bn"
                  className="px-3.5 py-2 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] hover:text-[#E21B70] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isBn ? 'MP4 ডাউনলোড' : 'Download MP4'}</span>
                </a>
              ) : (
                <a
                  href={resolvedVideo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl border border-neutral-200 hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] hover:text-[#E21B70] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isBn ? 'YouTube-এ দেখুন' : 'Watch on YouTube'}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
