import React, { useEffect, useState } from 'react';
import { LottieLight } from 'lottie-react';

interface LottieIconProps {
  animationData: object;
  className?: string;
  loop?: boolean;
  autoplay?: boolean;
  ariaLabel?: string;
  fallback?: React.ReactNode;
}

class LottieErrorBoundary extends React.Component<
  { fallback?: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}

export function LottieIcon({
  animationData,
  className = 'w-10 h-10',
  loop = true,
  autoplay = true,
  ariaLabel,
  fallback = null,
}: LottieIconProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return (
    <LottieErrorBoundary fallback={fallback}>
      <span
        className={`inline-flex items-center justify-center shrink-0 pointer-events-none select-none ${className}`}
        role={ariaLabel ? 'img' : undefined}
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : true}
      >
        <LottieLight
          src={animationData}
          loop={!reducedMotion && loop}
          autoplay={!reducedMotion && autoplay}
          className="w-full h-full"
          rendererSettings={{ preserveAspectRatio: 'xMidYMid meet' }}
        />
      </span>
    </LottieErrorBoundary>
  );
}
