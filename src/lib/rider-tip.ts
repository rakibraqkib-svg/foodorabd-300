export const RIDER_TIP_PRESETS = [0, 20, 50, 100] as const;
export const MAX_RIDER_TIP_BDT = 5000;

export function normalizeRiderTip(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(MAX_RIDER_TIP_BDT, Math.round(num));
}

export function parseCustomRiderTipInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  if (!cleaned) return 0;
  return normalizeRiderTip(parseInt(cleaned, 10));
}
