import type { CSSProperties } from 'react';

export const DUAL_GLOW_COLOR_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['#ff2d78', '#fbbf24'],
  ['#10b981', '#22d3ee'],
  ['#8b5cf6', '#f43f5e'],
  ['#f59e0b', '#ec4899'],
  ['#14b8a6', '#38bdf8'],
  ['#fb7185', '#a855f7'],
  ['#34d399', '#6366f1'],
  ['#fb923c', '#e21b70'],
  ['#06b6d4', '#a78bfa'],
];

export function getDualGlowStyle(index: number): CSSProperties {
  const safeIndex = Math.abs(Math.floor(index));
  const [c1, c2] = DUAL_GLOW_COLOR_PAIRS[safeIndex % DUAL_GLOW_COLOR_PAIRS.length];
  return {
    '--cuisine-idx': safeIndex,
    '--c1': c1,
    '--c2': c2,
  } as CSSProperties;
}
