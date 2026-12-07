import React, { useMemo } from 'react';
import { encodeCode128B } from '../lib/barcode';

interface BarcodeGraphicProps {
  value: string;
  barHeight?: number;
  barColor?: string;
  backgroundColor?: string;
  showLabel?: boolean;
  className?: string;
  testId?: string;
}

export function BarcodeGraphic({
  value,
  barHeight = 56,
  barColor = '#111827',
  backgroundColor = '#FFFFFF',
  showLabel = true,
  className = '',
  testId,
}: BarcodeGraphicProps) {
  const encoded = useMemo(() => encodeCode128B(value), [value]);

  return (
    <div
      data-testid={testId}
      data-barcode-value={encoded.value}
      className={`inline-flex flex-col items-center justify-center max-w-full ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${encoded.totalModules} ${barHeight}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Code 128 barcode for ${encoded.value}`}
        className="w-full max-w-full block rounded-sm"
        style={{ height: `${barHeight}px`, backgroundColor }}
      >
        <rect width={encoded.totalModules} height={barHeight} fill={backgroundColor} />
        {encoded.bars.map((bar, idx) => (
          <rect
            key={`${bar.x}-${idx}`}
            x={bar.x}
            y={0}
            width={bar.width}
            height={barHeight}
            fill={barColor}
          />
        ))}
      </svg>
      {showLabel && (
        <span className="mt-1.5 text-[11px] font-mono-nums font-bold tracking-[0.18em] text-[#2E3138] select-all break-all text-center">
          {encoded.value}
        </span>
      )}
    </div>
  );
}
