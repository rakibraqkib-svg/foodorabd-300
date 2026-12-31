import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import type { Lang } from '../types/marketplace';

interface ScrollToTopButtonProps {
  lang: Lang;
  accentColor?: string;
  hasLiveChatDock?: boolean;
  hasMobileCartBar?: boolean;
  isRestaurantView?: boolean;
}

export function ScrollToTopButton({
  lang,
  accentColor = '#E21B70',
  hasLiveChatDock = false,
  hasMobileCartBar = false,
  isRestaurantView = false,
}: ScrollToTopButtonProps) {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const updateScroll = () => {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const docHeight =
        Math.max(
          document.documentElement.scrollHeight,
          document.body.scrollHeight
        ) - window.innerHeight;
      setVisible(scrollY > 280);
      setProgress(docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const bottomClass = hasLiveChatDock
    ? hasMobileCartBar
      ? isRestaurantView
        ? 'bottom-[128px] lg:bottom-6'
        : 'bottom-[128px] lg:bottom-[76px]'
      : isRestaurantView
      ? 'bottom-[68px] lg:bottom-6'
      : 'bottom-[68px] lg:bottom-[76px]'
    : 'bottom-5';

  const label = lang === 'bn' ? 'উপরে যান' : 'Back to top';

  return (
    <button
      type="button"
      data-testid="scroll-to-top-btn"
      aria-label={label}
      title={label}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={`fixed right-3 sm:right-6 ${bottomClass} z-40 w-11 h-11 rounded-full bg-white/95 dark:bg-[#1E222B]/95 backdrop-blur-sm border border-neutral-200/90 dark:border-neutral-700 text-[#2E3138] dark:text-neutral-100 shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-95 transition-all duration-200 inline-flex items-center justify-center cursor-pointer ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <svg
        className="w-11 h-11 -rotate-90 pointer-events-none absolute inset-0"
        viewBox="0 0 44 44"
        aria-hidden="true"
      >
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.12"
          strokeWidth="2.5"
        />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke={accentColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 120ms linear' }}
        />
      </svg>
      <ArrowUp className="w-4 h-4 relative z-10" style={{ color: accentColor }} />
    </button>
  );
}
