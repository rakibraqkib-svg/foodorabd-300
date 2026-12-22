export interface ResolvedRestaurantLogo {
  src: string | null;
  zoom?: boolean;
  initials: string;
  bgColor: string;
  textColor: string;
}

interface BrandLogoRule {
  match: (key: string) => boolean;
  src?: string;
  zoom?: boolean;
  initials: string;
  bgColor: string;
  textColor: string;
}

const BRAND_LOGO_RULES: BrandLogoRule[] = [
  {
    match: (k) => k.includes('sultan') || k.includes('sultans-dine'),
    src: '/src/assets/images/sultans_dine_logo_1797943649090.jpg',
    initials: 'SD',
    bgColor: '#6B111C',
    textColor: '#F5C451',
  },
  {
    match: (k) => k.includes('kacchi-bhai') || k.includes('kacchi bhai'),
    src: '/src/assets/images/kacchi_bhai_logo_1797943649466.jpg',
    zoom: true,
    initials: 'KB',
    bgColor: '#9E1B22',
    textColor: '#FFF8E7',
  },
  {
    match: (k) => k.includes('takeout'),
    src: '/src/assets/images/takeout_logo_1797943651822.jpg',
    initials: 'TO',
    bgColor: '#141414',
    textColor: '#FACC15',
  },
  {
    match: (k) => k.includes('pizzaburg'),
    src: '/src/assets/images/pizzaburg_logo_1797943652028.jpg',
    initials: 'PB',
    bgColor: '#EA580C',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('khana'),
    src: '/src/assets/images/khanas_logo_1797943651854.jpg',
    initials: 'K',
    bgColor: '#0F5132',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('woodhouse'),
    src: '/src/assets/images/woodhouse_grill_logo_1797943649015.jpg',
    initials: 'WG',
    bgColor: '#1F1B18',
    textColor: '#F97316',
  },
  {
    match: (k) => k.includes('manhattan') || k.includes('fish-market'),
    src: '/src/assets/images/manhattan_fish_logo_1797943652836.jpg',
    initials: 'MF',
    bgColor: '#0A2540',
    textColor: '#06B6D4',
  },
  // Dhaka Shops & Grocery Brands
  {
    match: (k) => k.includes('meena-bazar') || k.includes('meena bazar'),
    initials: 'MB',
    bgColor: '#EA580C',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('shwapno'),
    initials: 'SW',
    bgColor: '#E11D48',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('lazz-pharma') || k.includes('lazz pharma'),
    initials: 'LP',
    bgColor: '#059669',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('unimart'),
    initials: 'UM',
    bgColor: '#1D4ED8',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('agora'),
    initials: 'AG',
    bgColor: '#16A34A',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('tamanna'),
    initials: 'TP',
    bgColor: '#0284C7',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('kacha-bazar') || k.includes('kacha bazar'),
    initials: 'KB',
    bgColor: '#15803D',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('meat') && k.includes('fish'),
    initials: 'MF',
    bgColor: '#0F766E',
    textColor: '#FFFFFF',
  },
  {
    match: (k) => k.includes('bakers') || k.includes('dairy'),
    initials: 'BD',
    bgColor: '#B45309',
    textColor: '#FFFFFF',
  },
];

const FALLBACK_PALETTES: Array<{ bg: string; fg: string }> = [
  { bg: '#E21B70', fg: '#FFFFFF' },
  { bg: '#0F5132', fg: '#FFFFFF' },
  { bg: '#1D4ED8', fg: '#FFFFFF' },
  { bg: '#7C2D12', fg: '#FFFFFF' },
  { bg: '#4C1D95', fg: '#FFFFFF' },
  { bg: '#0F766E', fg: '#FFFFFF' },
];

export function extractBrandInitials(name: string): string {
  const cleaned = (name || '')
    .split(/[–—-]/)[0]
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  if (!cleaned) return 'FR';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function resolveRestaurantLogo(params: {
  slug?: string | null;
  name?: string | null;
  logoUrl?: string | null;
}): ResolvedRestaurantLogo {
  const trimmedUrl = (params.logoUrl || '').trim();
  const key = `${params.slug || ''} ${params.name || ''}`.toLowerCase();
  const matched = BRAND_LOGO_RULES.find((rule) => rule.match(key));

  if (trimmedUrl) {
    return {
      src: trimmedUrl,
      initials: matched?.initials || extractBrandInitials(params.name || params.slug || ''),
      bgColor: matched?.bgColor || '#E21B70',
      textColor: matched?.textColor || '#FFFFFF',
    };
  }

  if (matched) {
    return {
      src: matched.src || null,
      zoom: matched.zoom,
      initials: matched.initials,
      bgColor: matched.bgColor,
      textColor: matched.textColor,
    };
  }

  const seed = [...key].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const palette = FALLBACK_PALETTES[seed % FALLBACK_PALETTES.length];
  return {
    src: null,
    initials: extractBrandInitials(params.name || params.slug || ''),
    bgColor: palette.bg,
    textColor: palette.fg,
  };
}
