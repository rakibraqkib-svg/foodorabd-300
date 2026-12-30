export type BangladeshDivisionName =
  | 'Dhaka'
  | 'Chattogram'
  | 'Rajshahi'
  | 'Khulna'
  | 'Barishal'
  | 'Sylhet'
  | 'Rangpur'
  | 'Mymensingh';

export type BangladeshDeliveryTier = 'inside_dhaka' | 'sub_dhaka' | 'outside_dhaka';

export interface BangladeshDivisionDef {
  name: BangladeshDivisionName;
  nameBn: string;
}

export interface BangladeshDeliveryAreaDef {
  code: string;
  name: string;
  nameBn: string;
  division: BangladeshDivisionName;
  divisionBn: string;
  tier: BangladeshDeliveryTier;
  lat: number;
  lng: number;
  isDistrict?: boolean;
  isRemote?: boolean;
  aliases?: string[];
}

export const BANGLADESH_DIVISIONS: readonly BangladeshDivisionDef[] = [
  { name: 'Dhaka', nameBn: 'ঢাকা বিভাগ' },
  { name: 'Chattogram', nameBn: 'চট্টগ্রাম বিভাগ' },
  { name: 'Rajshahi', nameBn: 'রাজশাহী বিভাগ' },
  { name: 'Khulna', nameBn: 'খুলনা বিভাগ' },
  { name: 'Barishal', nameBn: 'বরিশাল বিভাগ' },
  { name: 'Sylhet', nameBn: 'সিলেট বিভাগ' },
  { name: 'Rangpur', nameBn: 'রংপুর বিভাগ' },
  { name: 'Mymensingh', nameBn: 'ময়মনসিংহ বিভাগ' },
] as const;

const DIVISION_BN_MAP: Record<BangladeshDivisionName, string> = {
  Dhaka: 'ঢাকা বিভাগ',
  Chattogram: 'চট্টগ্রাম বিভাগ',
  Rajshahi: 'রাজশাহী বিভাগ',
  Khulna: 'খুলনা বিভাগ',
  Barishal: 'বরিশাল বিভাগ',
  Sylhet: 'সিলেট বিভাগ',
  Rangpur: 'রংপুর বিভাগ',
  Mymensingh: 'ময়মনসিংহ বিভাগ',
};

function district(
  code: string,
  name: string,
  nameBn: string,
  division: BangladeshDivisionName,
  tier: BangladeshDeliveryTier,
  lat: number,
  lng: number,
  opts?: { isRemote?: boolean; aliases?: string[] }
): BangladeshDeliveryAreaDef {
  return {
    code,
    name,
    nameBn,
    division,
    divisionBn: DIVISION_BN_MAP[division],
    tier,
    lat,
    lng,
    isDistrict: true,
    isRemote: opts?.isRemote,
    aliases: opts?.aliases,
  };
}

/** Complete 64 districts of Bangladesh grouped across all 8 divisions */
export const BANGLADESH_64_DISTRICTS: readonly BangladeshDeliveryAreaDef[] = [
  // Dhaka Division (13)
  district('dhaka', 'Dhaka', 'ঢাকা', 'Dhaka', 'inside_dhaka', 23.8103, 90.4125),
  district('faridpur', 'Faridpur', 'ফরিদপুর', 'Dhaka', 'outside_dhaka', 23.607, 89.8429),
  district('gazipur', 'Gazipur', 'গাজীপুর', 'Dhaka', 'sub_dhaka', 23.9999, 90.4203, { aliases: ['joydebpur', 'tongi'] }),
  district('gopalganj', 'Gopalganj', 'গোপালগঞ্জ', 'Dhaka', 'outside_dhaka', 23.0051, 89.8266),
  district('kishoreganj', 'Kishoreganj', 'কিশোরগঞ্জ', 'Dhaka', 'outside_dhaka', 24.4449, 90.7766),
  district('madaripur', 'Madaripur', 'মাদারীপুর', 'Dhaka', 'outside_dhaka', 23.1641, 90.1897),
  district('manikganj', 'Manikganj', 'মানিকগঞ্জ', 'Dhaka', 'sub_dhaka', 23.8644, 90.0047),
  district('munshiganj', 'Munshiganj', 'মুন্সীগঞ্জ', 'Dhaka', 'sub_dhaka', 23.5422, 90.5305),
  district('narayanganj', 'Narayanganj', 'নারায়ণগঞ্জ', 'Dhaka', 'sub_dhaka', 23.6238, 90.5, { aliases: ['chashara'] }),
  district('narsingdi', 'Narsingdi', 'নরসিংদী', 'Dhaka', 'sub_dhaka', 23.9322, 90.7151),
  district('rajbari', 'Rajbari', 'রাজবাড়ী', 'Dhaka', 'outside_dhaka', 23.7574, 89.6445),
  district('shariatpur', 'Shariatpur', 'শরীয়তপুর', 'Dhaka', 'outside_dhaka', 23.2423, 90.4348),
  district('tangail', 'Tangail', 'টাঙ্গাইল', 'Dhaka', 'outside_dhaka', 24.2513, 89.9167),

  // Chattogram Division (11)
  district('bandarban', 'Bandarban', 'বান্দরবান', 'Chattogram', 'outside_dhaka', 22.1953, 92.2184, { isRemote: true }),
  district('brahmanbaria', 'Brahmanbaria', 'ব্রাহ্মণবাড়িয়া', 'Chattogram', 'outside_dhaka', 23.9571, 91.1119),
  district('chandpur', 'Chandpur', 'চাঁদপুর', 'Chattogram', 'outside_dhaka', 23.2333, 90.6713),
  district('chattogram', 'Chattogram', 'চট্টগ্রাম', 'Chattogram', 'outside_dhaka', 22.3569, 91.7832, { aliases: ['chittagong', 'agrabad', 'gec'] }),
  district('cumilla', 'Cumilla', 'কুমিল্লা', 'Chattogram', 'outside_dhaka', 23.4607, 91.1809, { aliases: ['comilla', 'kandirpar'] }),
  district('coxs_bazar', "Cox's Bazar", 'কক্সবাজার', 'Chattogram', 'outside_dhaka', 21.4272, 92.0058, { isRemote: true, aliases: ['coxs bazar', 'coxsbazar'] }),
  district('feni', 'Feni', 'ফেনী', 'Chattogram', 'outside_dhaka', 23.0159, 91.3976),
  district('khagrachhari', 'Khagrachhari', 'খাগড়াছড়ি', 'Chattogram', 'outside_dhaka', 23.1193, 91.9847, { isRemote: true, aliases: ['khagrachari'] }),
  district('lakshmipur', 'Lakshmipur', 'লক্ষ্মীপুর', 'Chattogram', 'outside_dhaka', 22.9425, 90.8412),
  district('noakhali', 'Noakhali', 'নোয়াখালী', 'Chattogram', 'outside_dhaka', 22.8696, 91.0994),
  district('rangamati', 'Rangamati', 'রাঙ্গামাটি', 'Chattogram', 'outside_dhaka', 22.7324, 92.2985, { isRemote: true }),

  // Rajshahi Division (8)
  district('bogura', 'Bogura', 'বগুড়া', 'Rajshahi', 'outside_dhaka', 24.8481, 89.373, { aliases: ['bogra', 'satmatha'] }),
  district('chapainawabganj', 'Chapainawabganj', 'চাঁপাইনবাবগঞ্জ', 'Rajshahi', 'outside_dhaka', 24.5965, 88.2775, { aliases: ['nawabganj'] }),
  district('joypurhat', 'Joypurhat', 'জয়পুরহাট', 'Rajshahi', 'outside_dhaka', 25.0968, 89.0227),
  district('naogaon', 'Naogaon', 'নওগাঁ', 'Rajshahi', 'outside_dhaka', 24.7936, 88.9318),
  district('natore', 'Natore', 'নাটোর', 'Rajshahi', 'outside_dhaka', 24.4206, 89.0006),
  district('pabna', 'Pabna', 'পাবনা', 'Rajshahi', 'outside_dhaka', 24.0064, 89.2372),
  district('rajshahi', 'Rajshahi', 'রাজশাহী', 'Rajshahi', 'outside_dhaka', 24.3745, 88.6042, { aliases: ['shaheb bazar'] }),
  district('sirajganj', 'Sirajganj', 'সিরাজগঞ্জ', 'Rajshahi', 'outside_dhaka', 24.4534, 89.7007),

  // Khulna Division (10)
  district('bagerhat', 'Bagerhat', 'বাগেরহাট', 'Khulna', 'outside_dhaka', 22.6516, 89.7859),
  district('chuadanga', 'Chuadanga', 'চুয়াডাঙ্গা', 'Khulna', 'outside_dhaka', 23.6402, 88.8418),
  district('jashore', 'Jashore', 'যশোর', 'Khulna', 'outside_dhaka', 23.1664, 89.2081, { aliases: ['jessore'] }),
  district('jhenaidah', 'Jhenaidah', 'ঝিনাইদহ', 'Khulna', 'outside_dhaka', 23.5448, 89.1539),
  district('khulna', 'Khulna', 'খুলনা', 'Khulna', 'outside_dhaka', 22.8456, 89.5403, { aliases: ['shib bari'] }),
  district('kushtia', 'Kushtia', 'কুষ্টিয়া', 'Khulna', 'outside_dhaka', 23.9013, 89.1205),
  district('magura', 'Magura', 'মাগুরা', 'Khulna', 'outside_dhaka', 23.4873, 89.4199),
  district('meherpur', 'Meherpur', 'মেহেরপুর', 'Khulna', 'outside_dhaka', 23.7622, 88.6318),
  district('narail', 'Narail', 'নড়াইল', 'Khulna', 'outside_dhaka', 23.1725, 89.5127),
  district('satkhira', 'Satkhira', 'সাতক্ষীরা', 'Khulna', 'outside_dhaka', 22.7185, 89.0705),

  // Barishal Division (6)
  district('barguna', 'Barguna', 'বরগুনা', 'Barishal', 'outside_dhaka', 22.1592, 90.1256),
  district('barishal', 'Barishal', 'বরিশাল', 'Barishal', 'outside_dhaka', 22.701, 90.3535, { aliases: ['barisal'] }),
  district('bhola', 'Bhola', 'ভোলা', 'Barishal', 'outside_dhaka', 22.6859, 90.6482, { isRemote: true }),
  district('jhalokati', 'Jhalokati', 'ঝালকাঠি', 'Barishal', 'outside_dhaka', 22.6406, 90.1987, { aliases: ['jhalakathi'] }),
  district('patuakhali', 'Patuakhali', 'পটুয়াখালী', 'Barishal', 'outside_dhaka', 22.3596, 90.3299, { isRemote: true }),
  district('pirojpur', 'Pirojpur', 'পিরোজপুর', 'Barishal', 'outside_dhaka', 22.5841, 89.972),

  // Sylhet Division (4)
  district('habiganj', 'Habiganj', 'হবিগঞ্জ', 'Sylhet', 'outside_dhaka', 24.3749, 91.4155),
  district('moulvibazar', 'Moulvibazar', 'মৌলভীবাজার', 'Sylhet', 'outside_dhaka', 24.4829, 91.7774, { aliases: ['srimangal', 'sreemangal'] }),
  district('sunamganj', 'Sunamganj', 'সুনামগঞ্জ', 'Sylhet', 'outside_dhaka', 25.0658, 91.395),
  district('sylhet', 'Sylhet', 'সিলেট', 'Sylhet', 'outside_dhaka', 24.8949, 91.8687, { aliases: ['zindabazar'] }),

  // Rangpur Division (8)
  district('dinajpur', 'Dinajpur', 'দিনাজপুর', 'Rangpur', 'outside_dhaka', 25.6217, 88.6355),
  district('gaibandha', 'Gaibandha', 'গাইবান্ধা', 'Rangpur', 'outside_dhaka', 25.3288, 89.5281),
  district('kurigram', 'Kurigram', 'কুড়িগ্রাম', 'Rangpur', 'outside_dhaka', 25.8054, 89.6362),
  district('lalmonirhat', 'Lalmonirhat', 'লালমনিরহাট', 'Rangpur', 'outside_dhaka', 25.9923, 89.2847),
  district('nilphamari', 'Nilphamari', 'নীলফামারী', 'Rangpur', 'outside_dhaka', 25.9318, 88.8561, { aliases: ['saidpur'] }),
  district('panchagarh', 'Panchagarh', 'পঞ্চগড়', 'Rangpur', 'outside_dhaka', 26.3411, 88.5542),
  district('rangpur', 'Rangpur', 'রংপুর', 'Rangpur', 'outside_dhaka', 25.7439, 89.2752),
  district('thakurgaon', 'Thakurgaon', 'ঠাকুরগাঁও', 'Rangpur', 'outside_dhaka', 26.0337, 88.4617),

  // Mymensingh Division (4)
  district('jamalpur', 'Jamalpur', 'জামালপুর', 'Mymensingh', 'outside_dhaka', 24.9375, 89.9378),
  district('mymensingh', 'Mymensingh', 'ময়মনসিংহ', 'Mymensingh', 'outside_dhaka', 24.7471, 90.4203),
  district('netrokona', 'Netrokona', 'নেত্রকোনা', 'Mymensingh', 'outside_dhaka', 24.871, 90.7279),
  district('sherpur', 'Sherpur', 'শেরপুর', 'Mymensingh', 'outside_dhaka', 25.0205, 90.0153),
] as const;

/** Major Dhaka Metro & Express neighborhoods prioritized at top of checkout dropdown */
export const DHAKA_EXPRESS_AREAS: readonly BangladeshDeliveryAreaDef[] = [
  { code: 'gulshan', name: 'Gulshan', nameBn: 'গুলশান', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7925, lng: 90.4078 },
  { code: 'banani', name: 'Banani', nameBn: 'বনানী', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7937, lng: 90.4066 },
  { code: 'bashundhara', name: 'Bashundhara R/A', nameBn: 'বসুন্ধরা আবাসিক এলাকা', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.8151, lng: 90.4255, aliases: ['bashundhara'] },
  { code: 'dhanmondi', name: 'Dhanmondi', nameBn: 'ধানমন্ডি', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7461, lng: 90.3742 },
  { code: 'uttara', name: 'Uttara', nameBn: 'উত্তরা', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.8759, lng: 90.3795 },
  { code: 'mirpur', name: 'Mirpur', nameBn: 'মিরপুর', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.8223, lng: 90.3654 },
  { code: 'mohammadpur', name: 'Mohammadpur', nameBn: 'মোহাম্মদপুর', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7662, lng: 90.3589 },
  { code: 'motijheel', name: 'Motijheel', nameBn: 'মতিঝিল', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.733, lng: 90.4172 },
  { code: 'badda', name: 'Badda', nameBn: 'বাড্ডা', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7806, lng: 90.4267 },
  { code: 'rampura', name: 'Rampura', nameBn: 'রামপুরা', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7612, lng: 90.421 },
  { code: 'khilgaon', name: 'Khilgaon', nameBn: 'খিলগাঁও', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7506, lng: 90.4254 },
  { code: 'tejgaon', name: 'Tejgaon / Farmgate', nameBn: 'তেজগাঁও / ফার্মগেট', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7612, lng: 90.3964, aliases: ['tejgaon', 'farmgate', 'karwan bazar'] },
  { code: 'old_dhaka', name: 'Old Dhaka (Wari / Lalbagh)', nameBn: 'পুরান ঢাকা (ওয়ারী / লালবাগ)', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'inside_dhaka', lat: 23.7178, lng: 90.4176, aliases: ['old dhaka', 'wari', 'lalbagh', 'sutrapur'] },
  { code: 'savar', name: 'Savar', nameBn: 'সাভার', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'sub_dhaka', lat: 23.8583, lng: 90.2667, aliases: ['ashulia'] },
  { code: 'keraniganj', name: 'Keraniganj', nameBn: 'কেরানীগঞ্জ', division: 'Dhaka', divisionBn: 'ঢাকা বিভাগ', tier: 'sub_dhaka', lat: 23.6889, lng: 90.3516 },
] as const;

export const ALL_BD_DELIVERY_AREAS: readonly BangladeshDeliveryAreaDef[] = [
  ...DHAKA_EXPRESS_AREAS,
  ...BANGLADESH_64_DISTRICTS,
];

export interface AllBangladeshDeliveryRate {
  area: BangladeshDeliveryAreaDef;
  tier: BangladeshDeliveryTier;
  tierLabelEn: string;
  tierLabelBn: string;
  fee: number;
  etaMinutes: number;
  etaLabelEn: string;
  etaLabelBn: string;
  isNationwideCourier: boolean;
  recommendedServiceCode: 'foodora_express' | 'pathao_food' | 'steadfast';
}

export function matchBangladeshDeliveryArea(
  raw?: string | null
): BangladeshDeliveryAreaDef | null {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (!cleaned) return null;

  // Prefer specific Dhaka metro neighborhoods before broad "Dhaka" district match
  for (const area of DHAKA_EXPRESS_AREAS) {
    if (
      cleaned.includes(area.name.toLowerCase()) ||
      cleaned.includes(area.nameBn) ||
      area.aliases?.some((a) => cleaned.includes(a))
    ) {
      return area;
    }
  }

  for (const dist of BANGLADESH_64_DISTRICTS) {
    if (
      cleaned.includes(dist.name.toLowerCase()) ||
      cleaned.includes(dist.nameBn) ||
      dist.aliases?.some((a) => cleaned.includes(a))
    ) {
      return dist;
    }
  }

  return null;
}

export function validateAllBangladeshDeliveryArea(
  rawArea?: string | null,
  activeFoodronAreas?: Array<{ code: string; name: string; isActive: boolean }>
):
  | { valid: true; area: BangladeshDeliveryAreaDef }
  | { valid: false; reason: string } {
  const matched = matchBangladeshDeliveryArea(rawArea);
  if (!matched) {
    return {
      valid: false,
      reason:
        'Please select a valid delivery area or district in Bangladesh (64 districts supported).',
    };
  }
  if (
    activeFoodronAreas &&
    activeFoodronAreas.length > 0 &&
    (matched.code === 'gulshan' || matched.code === 'banani' || matched.code === 'bashundhara')
  ) {
    const dbRow = activeFoodronAreas.find((a) => a.code === matched.code);
    if (dbRow && !dbRow.isActive) {
      return {
        valid: false,
        reason: `Service in ${matched.name} is currently paused by FOODRON Admin.`,
      };
    }
  }
  return { valid: true, area: matched };
}

export function calculateAllBangladeshDeliveryRate(params: {
  area?: string | null;
  fallbackFee?: number;
  etaMinutes?: number;
}): AllBangladeshDeliveryRate {
  const matched = matchBangladeshDeliveryArea(params.area) || DHAKA_EXPRESS_AREAS[0];
  const fallback = Math.max(0, Math.round(Number(params.fallbackFee) || 60));

  if (matched.tier === 'inside_dhaka') {
    const etaMin = Math.max(15, Math.round(Number(params.etaMinutes) || 35));
    const toBnDigits = (n: number) =>
      String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
    return {
      area: matched,
      tier: 'inside_dhaka',
      tierLabelEn: 'Inside Dhaka',
      tierLabelBn: 'ঢাকা সিটি',
      fee: Math.max(40, fallback),
      etaMinutes: etaMin,
      etaLabelEn: `${etaMin}–${etaMin + 15} min`,
      etaLabelBn: `${toBnDigits(etaMin)}–${toBnDigits(etaMin + 15)} মিনিট`,
      isNationwideCourier: false,
      recommendedServiceCode: 'foodora_express',
    };
  }

  if (matched.tier === 'sub_dhaka') {
    return {
      area: matched,
      tier: 'sub_dhaka',
      tierLabelEn: 'Sub-Dhaka',
      tierLabelBn: 'সাব-ঢাকা',
      fee: 100,
      etaMinutes: 720,
      etaLabelEn: '12–24 hrs',
      etaLabelBn: '১২–২৪ ঘণ্টা',
      isNationwideCourier: true,
      recommendedServiceCode: 'pathao_food',
    };
  }

  const outsideFee = matched.isRemote ? 150 : 130;
  return {
    area: matched,
    tier: 'outside_dhaka',
    tierLabelEn: matched.isRemote ? 'Outside Dhaka (Remote)' : 'Outside Dhaka',
    tierLabelBn: matched.isRemote ? 'ঢাকার বাইরে (দুর্গম)' : 'ঢাকার বাইরে',
    fee: outsideFee,
    etaMinutes: matched.isRemote ? 4320 : 2880,
    etaLabelEn: matched.isRemote ? '3–4 days' : '2–3 days',
    etaLabelBn: matched.isRemote ? '৩–৪ দিন' : '২–৩ দিন',
    isNationwideCourier: true,
    recommendedServiceCode: 'steadfast',
  };
}

/** Strictly Inside Dhaka city delivery neighborhoods (express rider coverage) */
export const DHAKA_ONLY_DELIVERY_AREAS: readonly BangladeshDeliveryAreaDef[] =
  DHAKA_EXPRESS_AREAS.filter((a) => a.tier === 'inside_dhaka');

export function matchDhakaOnlyDeliveryArea(
  raw?: string | null
): BangladeshDeliveryAreaDef | null {
  const matched = matchBangladeshDeliveryArea(raw);
  if (!matched || matched.tier !== 'inside_dhaka') return null;
  if (matched.code === 'dhaka') {
    return DHAKA_ONLY_DELIVERY_AREAS[0];
  }
  return matched;
}

export function validateDhakaOnlyDeliveryArea(
  rawArea?: string | null,
  activeFoodronAreas?: Array<{ code: string; name: string; isActive: boolean }>
):
  | { valid: true; area: BangladeshDeliveryAreaDef }
  | { valid: false; reason: string } {
  const matched = matchBangladeshDeliveryArea(rawArea);
  if (!matched) {
    return {
      valid: false,
      reason: 'Please select a valid delivery area inside Dhaka city.',
    };
  }
  if (matched.tier !== 'inside_dhaka') {
    return {
      valid: false,
      reason:
        'Delivery is currently available inside Dhaka city only. Please choose a Dhaka metro area.',
    };
  }
  const resolved = matched.code === 'dhaka' ? DHAKA_ONLY_DELIVERY_AREAS[0] : matched;
  if (
    activeFoodronAreas &&
    activeFoodronAreas.length > 0 &&
    (resolved.code === 'gulshan' ||
      resolved.code === 'banani' ||
      resolved.code === 'bashundhara')
  ) {
    const dbRow = activeFoodronAreas.find((a) => a.code === resolved.code);
    if (dbRow && !dbRow.isActive) {
      return {
        valid: false,
        reason: `Service in ${resolved.name} is currently paused by FOODRON Admin.`,
      };
    }
  }
  return { valid: true, area: resolved };
}

