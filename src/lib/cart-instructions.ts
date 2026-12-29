export interface QuickNoteChip {
  id: string;
  labelEn: string;
  labelBn: string;
}

export const CART_QUICK_NOTE_CHIPS: QuickNoteChip[] = [
  { id: 'less-spicy', labelEn: 'Less spicy', labelBn: 'কম ঝাল' },
  { id: 'no-onion', labelEn: 'No onion', labelBn: 'পেঁয়াজ ছাড়া' },
  { id: 'extra-cutlery', labelEn: 'Extra cutlery', labelBn: 'অতিরিক্ত চামচ' },
  { id: 'tissue', labelEn: 'Tissue please', labelBn: 'টিস্যু দিন' },
];

export function splitInstructionParts(value: string): string[] {
  return value
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
}

export function hasQuickNoteChip(current: string, chipLabel: string): boolean {
  const target = chipLabel.trim().toLowerCase();
  if (!target) return false;
  return splitInstructionParts(current).some((p) => p.toLowerCase() === target);
}

export function toggleQuickNoteChip(
  current: string,
  chipLabel: string,
  maxLength = 250
): string {
  const label = chipLabel.trim();
  if (!label) return current.slice(0, maxLength);
  const target = label.toLowerCase();
  const parts = splitInstructionParts(current);
  const idx = parts.findIndex((p) => p.toLowerCase() === target);
  if (idx >= 0) {
    parts.splice(idx, 1);
    return parts.join(', ').slice(0, maxLength);
  }
  const next = parts.length > 0 ? `${parts.join(', ')}, ${label}` : label;
  return next.length <= maxLength ? next : current.slice(0, maxLength);
}
