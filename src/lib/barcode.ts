// Standard ISO/IEC 15417 Code 128 bar/space width patterns (indices 0..106)
// Patterns 0..105 have 6 alternating bar/space widths summing to 11 modules.
// Pattern 106 (STOP) has 7 alternating bar/space/bar widths summing to 13 modules.
export const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
] as const;

export const CODE128_START_B = 104;
export const CODE128_STOP = 106;
export const CODE128_QUIET_ZONE_MODULES = 10;

export interface BarcodeBarRect {
  x: number;
  width: number;
}

export interface EncodedBarcodeResult {
  value: string;
  checksum: number;
  quietZoneModules: number;
  contentModules: number;
  totalModules: number;
  bars: BarcodeBarRect[];
}

export function sanitizeCode128BValue(raw: string, fallback = 'FOODRON-0000'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[\r\n\t]+/g, ' ')
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126;
    })
    .join('')
    .slice(0, 64)
    .trim();

  return cleaned || fallback;
}

export function encodeCode128B(
  raw: string,
  options?: { quietZoneModules?: number; fallback?: string }
): EncodedBarcodeResult {
  const quietZoneModules = Math.max(
    0,
    Math.floor(options?.quietZoneModules ?? CODE128_QUIET_ZONE_MODULES)
  );
  const value = sanitizeCode128BValue(raw, options?.fallback ?? 'FOODRON-0000');

  const codes: number[] = [CODE128_START_B];
  let weightedSum = CODE128_START_B;

  for (let i = 0; i < value.length; i += 1) {
    const symbolValue = value.charCodeAt(i) - 32;
    codes.push(symbolValue);
    weightedSum += symbolValue * (i + 1);
  }

  const checksum = weightedSum % 103;
  codes.push(checksum);
  codes.push(CODE128_STOP);

  const bars: BarcodeBarRect[] = [];
  let cursor = quietZoneModules;

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code];
    for (let j = 0; j < pattern.length; j += 1) {
      const w = Number(pattern[j]);
      if (j % 2 === 0) {
        bars.push({ x: cursor, width: w });
      }
      cursor += w;
    }
  }

  const contentModules = cursor - quietZoneModules;
  const totalModules = cursor + quietZoneModules;

  return {
    value,
    checksum,
    quietZoneModules,
    contentModules,
    totalModules,
    bars,
  };
}

function escapeXmlText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildCode128SvgString(
  raw: string,
  options?: {
    barHeight?: number;
    moduleWidth?: number;
    barColor?: string;
    backgroundColor?: string;
    showText?: boolean;
    quietZoneModules?: number;
  }
): string {
  const barHeight = Math.max(24, Math.floor(options?.barHeight ?? 68));
  const moduleWidth = Math.max(1, options?.moduleWidth ?? 2);
  const barColor = options?.barColor ?? '#111827';
  const backgroundColor = options?.backgroundColor ?? '#FFFFFF';
  const showText = options?.showText ?? true;

  const encoded = encodeCode128B(raw, {
    quietZoneModules: options?.quietZoneModules,
  });

  const widthPx = encoded.totalModules * moduleWidth;
  const paddingTop = 8;
  const textAreaHeight = showText ? 22 : 8;
  const heightPx = paddingTop + barHeight + textAreaHeight;

  const rects = encoded.bars
    .map(
      (b) =>
        `<rect x="${b.x * moduleWidth}" y="${paddingTop}" width="${b.width * moduleWidth}" height="${barHeight}" fill="${barColor}"/>`
    )
    .join('');

  const labelSvg = showText
    ? `<text x="${widthPx / 2}" y="${paddingTop + barHeight + 16}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="12" font-weight="700" letter-spacing="1.5" fill="${barColor}">${escapeXmlText(encoded.value)}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${widthPx} ${heightPx}" width="${widthPx}" height="${heightPx}" role="img" aria-label="Barcode ${escapeXmlText(encoded.value)}"><rect width="100%" height="100%" fill="${backgroundColor}"/>${rects}${labelSvg}</svg>`;
}

export function buildOrderBarcodeCode(orderNumber: string): string {
  return sanitizeCode128BValue(String(orderNumber || '').toUpperCase(), 'FD-ORDER');
}

export function buildInvoiceBarcodeCode(orderNumber: string): string {
  const normalized = sanitizeCode128BValue(String(orderNumber || '').toUpperCase(), 'FD-ORDER');
  return normalized.startsWith('INV-') ? normalized : `INV-${normalized}`;
}

export function buildConsignmentBarcodeCode(consignmentId: string): string {
  return sanitizeCode128BValue(String(consignmentId || '').toUpperCase(), 'FD-CONSIGNMENT');
}

export interface OrderBarcodeEntry {
  id: 'order' | 'invoice' | 'consignment';
  labelEn: string;
  labelBn: string;
  value: string;
  captionEn: string;
  captionBn: string;
}

export function buildOrderBarcodeEntries(order: {
  orderNumber: string;
  consignmentId?: string | null;
  deliveryProvider?: string | null;
}): OrderBarcodeEntry[] {
  const entries: OrderBarcodeEntry[] = [
    {
      id: 'invoice',
      labelEn: 'Invoice Barcode',
      labelBn: 'ইনভয়েস বারকোড',
      value: buildInvoiceBarcodeCode(order.orderNumber),
      captionEn: 'Scan on customer receipt or counter bill',
      captionBn: 'গ্রাহকের রসিদ বা কাউন্টার বিলে স্ক্যানের জন্য',
    },
    {
      id: 'order',
      labelEn: 'Order Parcel Code',
      labelBn: 'অর্ডার পার্সেল কোড',
      value: buildOrderBarcodeCode(order.orderNumber),
      captionEn: 'Kitchen & rider parcel handover barcode',
      captionBn: 'কিচেন ও রাইডার পার্সেল হ্যান্ডওভার বারকোড',
    },
  ];

  if (order.consignmentId && String(order.consignmentId).trim()) {
    entries.push({
      id: 'consignment',
      labelEn: 'Consignment ID',
      labelBn: 'কনসাইনমেন্ট',
      value: buildConsignmentBarcodeCode(order.consignmentId),
      captionEn: `${order.deliveryProvider || 'Courier'} parcel tracking barcode`,
      captionBn: `${order.deliveryProvider || 'কুরিয়ার'} পার্সেল ট্র্যাকিং বারকোড`,
    });
  }

  return entries;
}

export function matchesBarcodeLookup(
  order: {
    id?: number;
    orderNumber: string;
    consignmentId?: string | null;
    customerName?: string;
    customerPhone?: string;
    restaurantName?: string;
  },
  rawQuery: string
): boolean {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;

  const strippedInv = q.startsWith('inv-') ? q.slice(4) : q;
  const orderNum = String(order.orderNumber || '').toLowerCase();
  const invCode = `inv-${orderNum}`;
  const consignment = String(order.consignmentId || '').toLowerCase();
  const orderIdStr = typeof order.id === 'number' ? String(order.id) : '';
  const customerName = String(order.customerName || '').toLowerCase();
  const customerPhone = String(order.customerPhone || '').toLowerCase();
  const restaurantName = String(order.restaurantName || '').toLowerCase();

  return (
    orderNum.includes(q) ||
    orderNum.includes(strippedInv) ||
    invCode.includes(q) ||
    (consignment.length > 0 && consignment.includes(q)) ||
    (orderIdStr.length > 0 && (orderIdStr === q || `#${orderIdStr}` === q)) ||
    customerName.includes(q) ||
    customerPhone.includes(q) ||
    restaurantName.includes(q)
  );
}
