import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MobileCardSliderProps {
  children: React.ReactNode;
  desktopGridClassName: string;
  breakpoint?: 'sm' | 'md';
  testId?: string;
  ariaLabel?: string;
  showArrows?: boolean;
}

export function MobileCardSlider({
  children,
  desktopGridClassName,
  breakpoint = 'sm',
  testId,
  ariaLabel = 'Scrollable cards',
  showArrows = true,
}: MobileCardSliderProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const hideArrowsClass = breakpoint === 'md' ? 'md:hidden' : 'sm:hidden';
  const gridResetClass =
    breakpoint === 'md'
      ? 'md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid'
      : 'sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid';

  return (
    <div className="relative">
      {showArrows && (
        <div
          className={`${hideArrowsClass} flex items-center justify-end gap-1.5 mb-2`}
        >
          <button
            type="button"
            aria-label="Scroll cards left"
            onClick={() => scrollByCard(-1)}
            className="w-7 h-7 rounded-full border border-neutral-200 bg-white hover:border-[#E21B70] text-[#2E3138] flex items-center justify-center shadow-2xs active:scale-95 transition-transform"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll cards right"
            onClick={() => scrollByCard(1)}
            className="w-7 h-7 rounded-full border border-neutral-200 bg-white hover:border-[#E21B70] text-[#2E3138] flex items-center justify-center shadow-2xs active:scale-95 transition-transform"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <div
        ref={scrollerRef}
        data-testid={testId}
        aria-label={ariaLabel}
        className={`flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-4 py-3 -mx-3 px-3 no-scrollbar ${gridResetClass} ${desktopGridClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
