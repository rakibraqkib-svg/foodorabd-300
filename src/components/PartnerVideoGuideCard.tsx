import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, PlayCircle } from 'lucide-react';
import {
  getYouTubeEmbedUrl,
  resolveGuideVideo,
  type GuideLanguageMode,
  type GuideVideoMeta,
} from '../lib/partner-guides';
import type { Lang } from '../types/marketplace';

interface PartnerVideoGuideCardProps {
  video: GuideVideoMeta;
  appLang: Lang;
  guideLang?: GuideLanguageMode;
  variant?: 'full' | 'collapsible' | 'compact';
  testId?: string;
}

export function PartnerVideoGuideCard({
  video,
  appLang,
  guideLang,
  variant = 'full',
  testId = 'partner-video-guide-card',
}: PartnerVideoGuideCardProps) {
  const [expanded, setExpanded] = useState(variant === 'full');
  const effectiveMode: GuideLanguageMode = guideLang ?? (appLang === 'bn' ? 'bn' : 'en');
  const isBn = effectiveMode === 'bn' || (effectiveMode === 'both' && appLang === 'bn');
  const hasBilingualVideo = Boolean(video.youtubeIdEn && video.urlEn);
  const [videoLangOverride, setVideoLangOverride] = useState<Lang | null>(null);
  const activeVideoLang: Lang = videoLangOverride ?? (isBn ? 'bn' : 'en');
  const resolvedVideo = resolveGuideVideo(video, activeVideoLang);
  const embedUrl = getYouTubeEmbedUrl(resolvedVideo.youtubeId);

  const heading =
    effectiveMode === 'both'
      ? `${video.titleBn} · ${video.titleEn}`
      : effectiveMode === 'bn'
      ? video.titleBn
      : video.titleEn;

  const isCompact = variant === 'compact';

  return (
    <section
      data-testid={testId}
      className={`${
        isCompact ? 'rounded-xl border-[#E21B70]/25 bg-[#FFF7FA]' : 'rounded-2xl border-neutral-200 bg-white'
      } border overflow-hidden`}
    >
      <div
        className={
          isCompact
            ? 'p-2.5 flex items-center justify-between gap-2'
            : 'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3'
        }
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`${
              isCompact ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl'
            } bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center shrink-0`}
          >
            <PlayCircle className={isCompact ? 'w-4 h-4' : 'w-5 h-5'} />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#E21B70]">
              {isBn ? 'ভিডিও গাইড · YouTube' : 'Video Guide · YouTube'}
            </p>
            <h3
              className={`${
                isCompact ? 'text-xs truncate' : 'text-sm sm:text-base leading-snug'
              } font-bold text-[#2E3138]`}
            >
              {heading}
            </h3>
            {!isCompact && (effectiveMode === 'bn' || effectiveMode === 'both') && (
              <p className="text-xs text-neutral-600 leading-relaxed">{video.subtitleBn}</p>
            )}
            {!isCompact && (effectiveMode === 'en' || effectiveMode === 'both') && (
              <p className="text-xs text-neutral-500 leading-relaxed">{video.subtitleEn}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
          {hasBilingualVideo && !isCompact && (
            <div className="inline-flex items-center rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 mr-0.5">
              {(['en', 'bn'] as const).map((code) => {
                const selected = activeVideoLang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    data-testid={`${testId}-lang-${code}`}
                    onClick={() => setVideoLangOverride(code)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[#E21B70] text-white'
                        : 'text-neutral-600 hover:text-[#2E3138]'
                    }`}
                  >
                    {code === 'en' ? 'EN' : 'বাংলা'}
                  </button>
                );
              })}
            </div>
          )}
          <a
            href={resolvedVideo.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={isBn ? 'YouTube-এ দেখুন' : 'Watch on YouTube'}
            title={isBn ? 'YouTube-এ দেখুন' : 'Watch on YouTube'}
            className={`${
              isCompact ? 'p-1.5 rounded-lg' : 'px-3 py-2 rounded-xl'
            } border border-neutral-200 bg-white hover:border-[#E21B70] text-xs font-semibold text-[#2E3138] hover:text-[#E21B70] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0`}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {!isCompact && <span>{isBn ? 'YouTube-এ দেখুন' : 'Watch on YouTube'}</span>}
          </a>

          {(variant === 'collapsible' || isCompact) && (
            <button
              type="button"
              data-testid={`${testId}-toggle`}
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className={`${
                isCompact ? 'px-2.5 py-1.5 rounded-lg text-[11px]' : 'px-3.5 py-2 rounded-xl text-xs'
              } bg-[#E21B70] hover:bg-[#C4135E] text-white font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0`}
            >
              {!isCompact && <PlayCircle className="w-3.5 h-3.5" />}
              <span>
                {expanded
                  ? isBn
                    ? isCompact
                      ? 'লুকান'
                      : 'ভিডিও লুকান'
                    : isCompact
                    ? 'Hide'
                    : 'Hide Video'
                  : isBn
                  ? isCompact
                    ? 'দেখুন'
                    : 'ভিডিও দেখুন'
                  : isCompact
                  ? 'Watch'
                  : 'Watch Video'}
              </span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className={isCompact ? 'px-2.5 pb-2.5' : 'px-4 pb-4 sm:px-5 sm:pb-5'}>
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-neutral-950 border border-neutral-200">
            <iframe
              key={resolvedVideo.youtubeId}
              src={embedUrl}
              title={activeVideoLang === 'bn' ? video.titleBn : video.titleEn}
              className="absolute inset-0 w-full h-full border-0"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </section>
  );
}
