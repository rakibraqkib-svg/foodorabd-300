import {
  computeRestaurantLiveStatus,
  FOODRON_MENU_VERIFIED_DATE,
  type FoodronMenuBlueprintItem,
  type RestaurantLiveStatusResult,
} from './foodron-directory-logic.ts';
import {
  validateBangladeshNid,
  validateBangladeshPhone,
  validateBangladeshTradeLicense,
} from './order-security.ts';
import {
  inferProductPackMeta,
  isProductLowStock,
  type ProductStockUnit,
} from './product-stock-logic.ts';
import type { Lang } from '../types/marketplace.ts';

export type StoreType = 'restaurant' | 'shop';

export function normalizeStoreType(raw?: string | null): StoreType {
  return String(raw || '').trim().toLowerCase() === 'shop' ? 'shop' : 'restaurant';
}

export interface ShopCategoryTile {
  id: string;
  labelBn: string;
  labelEn: string;
  img: string;
  matchKeywords: string[];
}

export const IMG_SHOP_BANNER = '/src/assets/images/shop_supermarket_banner_1797158846780.jpg';
export const IMG_SHOP_FRUITS = '/src/assets/images/shop_fresh_fruits_1797158845963.jpg';
export const IMG_SHOP_VEG = '/src/assets/images/shop_fresh_vegetables_1797158845776.jpg';
export const IMG_SHOP_ESSENTIALS = '/src/assets/images/shop_daily_essentials_1797158845801.jpg';
export const IMG_SHOP_MEAT_FISH = '/src/assets/images/shop_meat_fish_1797158845267.jpg';
export const IMG_SHOP_DAIRY_PHARMA = '/src/assets/images/shop_dairy_pharmacy_1797158846090.jpg';

export const LEGACY_SHOP_IMAGE_URLS: ReadonlySet<string> = new Set([
  IMG_SHOP_BANNER,
  IMG_SHOP_FRUITS,
  IMG_SHOP_VEG,
  IMG_SHOP_ESSENTIALS,
  IMG_SHOP_MEAT_FISH,
  IMG_SHOP_DAIRY_PHARMA,
]);

export const SHOP_CATEGORIES: ShopCategoryTile[] = [
  {
    id: 'All',
    labelBn: 'সব শপ',
    labelEn: 'All Shops',
    img: IMG_SHOP_BANNER,
    matchKeywords: [],
  },
  {
    id: 'Supermarket',
    labelBn: 'সুপারমার্কেট',
    labelEn: 'Supermarket',
    img: IMG_SHOP_BANNER,
    matchKeywords: ['supermarket', 'grocery', 'mart', 'daily essentials'],
  },
  {
    id: 'Kacha Bazar',
    labelBn: 'কাঁচাবাজার',
    labelEn: 'Kacha Bazar',
    img: IMG_SHOP_VEG,
    matchKeywords: ['kacha bazar', 'bazar', 'vegetables', 'produce', 'fruits'],
  },
  {
    id: 'Fruits',
    labelBn: 'তাজা ফল',
    labelEn: 'Fresh Fruits',
    img: IMG_SHOP_FRUITS,
    matchKeywords: ['fruit', 'fruits', 'mango', 'banana', 'dates', 'papaya'],
  },
  {
    id: 'Meat & Fish',
    labelBn: 'মাছ ও মাংস',
    labelEn: 'Meat & Fish',
    img: IMG_SHOP_MEAT_FISH,
    matchKeywords: ['meat', 'fish', 'beef', 'chicken', 'hilsa', 'rohu', 'prawn'],
  },
  {
    id: 'Dairy & Bakery',
    labelBn: 'ডেইরি ও বেকারি',
    labelEn: 'Dairy & Bakery',
    img: IMG_SHOP_DAIRY_PHARMA,
    matchKeywords: ['dairy', 'bakery', 'milk', 'egg', 'bread', 'yogurt', 'chilled'],
  },
  {
    id: 'Pharmacy',
    labelBn: 'ফার্মেসি',
    labelEn: 'Pharmacy',
    img: IMG_SHOP_DAIRY_PHARMA,
    matchKeywords: ['pharmacy', 'pharma', 'care', 'health', 'vitamin', 'medicine'],
  },
  {
    id: 'Daily Essentials',
    labelBn: 'নিত্যপণ্য',
    labelEn: 'Daily Essentials',
    img: IMG_SHOP_ESSENTIALS,
    matchKeywords: ['daily essentials', 'rice', 'oil', 'water', 'tea', 'grocery'],
  },
];

export const SHOP_CUISINE_PRESETS = [
  'Supermarket',
  'Kacha Bazar',
  'Fruits',
  'Vegetables',
  'Meat & Fish',
  'Dairy & Bakery',
  'Pharmacy',
  'Daily Essentials',
  'General Store',
] as const;

export const SHOP_PRODUCT_CATEGORIES = [
  'Daily Essentials',
  'New Arrival',
  'Fruits',
  'Vegetables',
  'Meat',
  'Fish',
  'Dairy, Chilled & Eggs',
  'Bakery & Breakfast',
  'Beverages',
  'Coffee & Tea',
  'Personal Care',
  'Pharmacy & Care',
] as const;

export interface FoodronShopProductBlueprint extends FoodronMenuBlueprintItem {
  basePrice?: number | null;
}

export interface FoodronShopSeed {
  ownerUid: string;
  storeType: 'shop';
  name: string;
  nameBn: string;
  slug: string;
  description: string;
  cuisine: string; // Primary shop type e.g. Supermarket | Kacha Bazar | Pharmacy | Meat & Fish | Dairy & Bakery
  area: 'Gulshan' | 'Banani' | 'Bashundhara R/A';
  address: string;
  lat: number;
  lng: number;
  phone: string;
  email: string;
  coverUrl: string;
  deliveryTimeMin: number;
  deliveryFee: number;
  minOrder: number;
  priceTier: string;
  rating: string;
  reviewCount: number;
  discountPct: number;
  openingHours: string;
  openingTime: string;
  closingTime: string;
  orderingEnabled: boolean;
  availabilityOverride: 'auto' | 'open_now' | 'closed' | 'temporarily_unavailable' | 'ordering_paused';
  menuVerifiedAt: string;
  menuItems: FoodronShopProductBlueprint[];
}

export const FOODRON_12_SHOPS: FoodronShopSeed[] = [
  // ── BASHUNDHARA R/A (4) ──────────────────────────────────────────────
  {
    ownerUid: 'owner-shop-meenabazar-bashundhara',
    storeType: 'shop',
    name: 'Meena Bazar – Bashundhara R/A',
    nameBn: 'মীনা বাজার – বসুন্ধরা আবাসিক',
    slug: 'meena-bazar-bashundhara',
    description:
      'Verified neighborhood supermarket in Bashundhara R/A for daily essentials, fresh fruits, dairy, rice, and household groceries.',
    cuisine: 'Supermarket',
    area: 'Bashundhara R/A',
    address: 'Plot 15, Block A, Bashundhara R/A Main Road, Dhaka-1229',
    lat: 23.8141,
    lng: 90.4239,
    phone: '+880 9612-001122',
    email: 'meenabazar.bashundhara@gmail.com',
    coverUrl: IMG_SHOP_BANNER,
    deliveryTimeMin: 25,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 2840,
    discountPct: 10,
    openingHours: '8:00 AM–11:00 PM',
    openingTime: '08:00',
    closingTime: '23:00',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Daily Essentials',
        name: 'Chashi Aromatic Chinigura Rice (1kg)',
        nameBn: 'চাষী অ্যারোমেটিক চিনিগুঁড়া চাল (১ কেজি)',
        description: 'Premium Bangladeshi aromatic chinigura polao rice 1kg pack.',
        imageUrl: '/src/assets/images/shop_prod_chinigura_rice.jpg',
        price: 255,
        basePrice: 255,
        discountPrice: 230,
        variationsJson: [{ name: '1 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Daily Essentials',
        name: 'Fresh Drinking Water Bundle (6 x 2L)',
        nameBn: 'ফ্রেশ ড্রিংকিং ওয়াটার (৬ x ২ লিটার)',
        description: 'Sealed mineral drinking water family bundle pack.',
        imageUrl: '/src/assets/images/shop_prod_water_bundle.jpg',
        price: 260,
        basePrice: 260,
        discountPrice: 234,
        variationsJson: [{ name: '6 Bottles (12L Total)', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fruits',
        name: 'Premium Sagor Banana (12 Pieces)',
        nameBn: 'প্রিমিয়াম সাগর কলা (১২ পিস)',
        description: 'Farm-fresh ripe sweet bananas carefully hand-picked.',
        imageUrl: '/src/assets/images/shop_prod_sagor_banana.jpg',
        price: 250,
        basePrice: 250,
        discountPrice: 225,
        variationsJson: [{ name: '1 Dozen (12 pcs)', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Vegetables',
        name: 'Deshi Red Onion (2kg)',
        nameBn: 'দেশি লাল পেঁয়াজ (২ কেজি)',
        description: 'Cleaned and sorted fresh deshi red onions for everyday cooking.',
        imageUrl: '/src/assets/images/shop_prod_deshi_red_onion.jpg',
        price: 240,
        basePrice: 240,
        discountPrice: 216,
        variationsJson: [{ name: '2 kg Net Bag', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Dairy, Chilled & Eggs',
        name: 'Aarong Pasteurized Liquid Milk (1L)',
        nameBn: 'আড়ং পাস্তুরিত দুধ (১ লিটার)',
        description: 'Chilled UHT/pasteurized full-cream liquid cow milk.',
        imageUrl: '/src/assets/images/shop_prod_aarong_milk_1l.jpg',
        price: 110,
        discountPrice: null,
        variationsJson: [{ name: '1 Litre Pouch', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Meat',
        name: 'Broiler Chicken Skinless Dressed (1.5kg)',
        nameBn: 'স্কিনলেস ব্রয়লার চিকেন (১.৫ কেজি)',
        description: 'Halal-certified hygienically cleaned skinless broiler chicken.',
        imageUrl: '/src/assets/images/shop_prod_broiler_chicken.jpg',
        price: 599,
        basePrice: 599,
        discountPrice: 539,
        variationsJson: [{ name: '1.5 kg Curry Cut', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-shwapno-bashundhara',
    storeType: 'shop',
    name: 'Shwapno – Bashundhara R/A',
    nameBn: 'স্বপ্ন – বসুন্ধরা আবাসিক',
    slug: 'shwapno-bashundhara',
    description:
      'Shwapno Superstore at Bashundhara Block C for everyday groceries, fresh vegetables, chilled dairy, and packaged snacks.',
    cuisine: 'Supermarket',
    area: 'Bashundhara R/A',
    address: 'House 28, Block C Main Road, Bashundhara R/A, Dhaka-1229',
    lat: 23.8157,
    lng: 90.4272,
    phone: '+880 1647-001020',
    email: 'shwapno.bashundhara@gmail.com',
    coverUrl: IMG_SHOP_ESSENTIALS,
    deliveryTimeMin: 25,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.7',
    reviewCount: 3190,
    discountPct: 10,
    openingHours: '8:00 AM–10:30 PM',
    openingTime: '08:00',
    closingTime: '22:30',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Daily Essentials',
        name: 'Rupchanda Fortified Soybean Oil (2L)',
        nameBn: 'রূপচাঁদা সয়াবিন তেল (২ লিটার)',
        description: 'Vitamin A & D fortified pure vegetable soybean cooking oil.',
        imageUrl: '/src/assets/images/shop_prod_soybean_oil.jpg',
        price: 356,
        basePrice: 356,
        discountPrice: 335,
        variationsJson: [{ name: '2 Litre Bottle', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Dairy, Chilled & Eggs',
        name: 'Organic Brown Farm Eggs (12 pcs)',
        nameBn: 'ফার্মের লাল ডিম (১২ পিস বক্স)',
        description: 'Cleaned and dated nutrition-rich farm fresh brown eggs.',
        imageUrl: '/src/assets/images/shop_prod_brown_eggs.jpg',
        price: 165,
        basePrice: 165,
        discountPrice: 149,
        variationsJson: [{ name: '12 Eggs Box', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Vegetables',
        name: 'Local Fresh Ginger (250g)',
        nameBn: 'দেশি আদা (২৫০ গ্রাম)',
        description: 'Aromatic washed fresh ginger root for Bangladeshi curries and tea.',
        imageUrl: '/src/assets/images/shop_prod_fresh_ginger.jpg',
        price: 75,
        basePrice: 75,
        discountPrice: 68,
        variationsJson: [{ name: '250 g', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Bakery & Breakfast',
        name: 'Whole Wheat Sandwich Bread (400g)',
        nameBn: 'হোল হুইট স্যান্ডউইচ ব্রেড (৪০০ গ্রাম)',
        description: 'Soft sliced brown breakfast loaf baked fresh daily.',
        imageUrl: '/src/assets/images/shop_prod_wheat_bread.jpg',
        price: 95,
        discountPrice: null,
        variationsJson: [{ name: '400 g Loaf', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fruits',
        name: 'Paka Papaya Large (1 Piece)',
        nameBn: 'পাকা মিষ্টি পেঁপে বড় (১ পিস)',
        description: 'Sweet tree-ripened red-flesh papaya.',
        imageUrl: '/src/assets/images/shop_prod_paka_papaya.jpg',
        price: 180,
        basePrice: 180,
        discountPrice: 162,
        variationsJson: [{ name: '1 Whole Fruit (~1.2kg)', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-kachabazar-bashundhara',
    storeType: 'shop',
    name: 'Bashundhara Kacha Bazar Fresh',
    nameBn: 'বসুন্ধরা কাঁচাবাজার ফ্রেশ',
    slug: 'bashundhara-kacha-bazar-fresh',
    description:
      'Daily morning-harvested greens, kacha bazar vegetables, river fish, and halal meat delivered inside Bashundhara R/A.',
    cuisine: 'Kacha Bazar',
    area: 'Bashundhara R/A',
    address: 'Road 2, Block B Bazar Lane, Bashundhara R/A, Dhaka-1229',
    lat: 23.8169,
    lng: 90.4258,
    phone: '+880 1711-889911',
    email: 'kachabazar.bashundhara@gmail.com',
    coverUrl: IMG_SHOP_VEG,
    deliveryTimeMin: 30,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳',
    rating: '4.6',
    reviewCount: 1640,
    discountPct: 10,
    openingHours: '7:00 AM–10:00 PM',
    openingTime: '07:00',
    closingTime: '22:00',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Vegetables',
        name: 'Fresh Red Spinach / Lal Shak (1 Bunch)',
        nameBn: 'তাজা লাল শাক (১ আঁটি)',
        description: 'Crisp pesticide-checked morning harvested red amaranth greens.',
        imageUrl: '/src/assets/images/shop_prod_red_spinach.jpg',
        price: 45,
        basePrice: 45,
        discountPrice: 40,
        variationsJson: [{ name: '1 Fresh Bunch', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Vegetables',
        name: 'Vine Ripened Tomatoes (1kg)',
        nameBn: 'দেশি টমেটো (১ কেজি)',
        description: 'Juicy red kitchen tomatoes sorted and packed cleanly.',
        imageUrl: '/src/assets/images/shop_prod_vine_tomatoes.jpg',
        price: 110,
        basePrice: 110,
        discountPrice: 99,
        variationsJson: [{ name: '1 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fish',
        name: 'Padma Fresh Rohu / Rui Steak Cut (1kg)',
        nameBn: 'তাজা রুই মাছ কাটা (১ কেজি)',
        description: 'Cleaned and gutted sweetwater Rohu fish cut into curry steaks.',
        imageUrl: '/src/assets/images/shop_prod_rohu_fish.jpg',
        price: 540,
        basePrice: 540,
        discountPrice: 486,
        variationsJson: [{ name: '1 kg Dressed Weight', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fish',
        name: 'Medium Golda Chingri / Prawns (500g)',
        nameBn: 'গলদা চিংড়ি মাঝারি (৫০০ গ্রাম)',
        description: 'Fresh river Golda jumbo prawns cleaned on ice.',
        imageUrl: '/src/assets/images/shop_prod_golda_prawns.jpg',
        price: 599,
        basePrice: 599,
        discountPrice: 539,
        variationsJson: [{ name: '500 g Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Fruits',
        name: 'Pineapple Big Size (1 Piece)',
        nameBn: 'বড় মিষ্টি আনারস (১ পিস)',
        description: 'Sweet Sylhet honey queen pineapple.',
        imageUrl: '/src/assets/images/shop_prod_pineapple.jpg',
        price: 150,
        basePrice: 150,
        discountPrice: 135,
        variationsJson: [{ name: 'Whole Pineapple', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-lazzpharma-bashundhara',
    storeType: 'shop',
    name: 'Lazz Pharma – Bashundhara',
    nameBn: 'লাজ ফার্মা – বসুন্ধরা',
    slug: 'lazz-pharma-bashundhara',
    description:
      'Trusted healthcare, OTC wellness essentials, oral rehydration salts, skincare & baby care near Evercare Link Road.',
    cuisine: 'Pharmacy',
    area: 'Bashundhara R/A',
    address: 'Plot 74, Block E, Evercare Link Road, Bashundhara R/A, Dhaka-1229',
    lat: 23.8108,
    lng: 90.4302,
    phone: '+880 1844-556677',
    email: 'lazzpharma.bashundhara@gmail.com',
    coverUrl: IMG_SHOP_DAIRY_PHARMA,
    deliveryTimeMin: 20,
    deliveryFee: 45,
    minOrder: 150,
    priceTier: '৳৳',
    rating: '4.9',
    reviewCount: 2210,
    discountPct: 5,
    openingHours: '8:00 AM–11:59 PM',
    openingTime: '08:00',
    closingTime: '23:59',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Pharmacy & Care',
        name: 'SMC Orsaline-N Hydration Box (10 Sachets)',
        nameBn: 'ওরস্যালাইন-এন বক্স (১০ প্যাক)',
        description: 'Official oral rehydration electrolyte powder sachets.',
        imageUrl: '/src/assets/images/shop_prod_orsaline_box.jpg',
        price: 60,
        discountPrice: null,
        variationsJson: [{ name: '10 Sachets Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Pharmacy & Care',
        name: 'Dettol Antiseptic Liquid (250ml)',
        nameBn: 'ডেটল অ্যান্টিসেপটিক লিকুইড (২৫০ মিলি)',
        description: 'Trusted household and skin antiseptic hygiene solution.',
        imageUrl: '/src/assets/images/shop_prod_dettol_liquid.jpg',
        price: 195,
        basePrice: 195,
        discountPrice: 185,
        variationsJson: [{ name: '250 ml Bottle', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Personal Care',
        name: 'Vaseline Original Petroleum Jelly (100ml)',
        nameBn: 'ভ্যাসলিন অরিজিনাল জেলি (১০০ মিলি)',
        description: 'Triple-purified skin moisture barrier balm.',
        imageUrl: '/src/assets/images/shop_prod_vaseline_jelly.jpg',
        price: 140,
        basePrice: 140,
        discountPrice: 126,
        variationsJson: [{ name: '100 ml Jar', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Pharmacy & Care',
        name: 'Vitamin C + Zinc Chewable (30 Tabs)',
        nameBn: 'ভিটামিন সি + জিংক ট্যাবলেট (৩০ পিস)',
        description: 'Daily immunity support orange-flavored supplement.',
        imageUrl: '/src/assets/images/shop_prod_vitamin_c_zinc.jpg',
        price: 220,
        discountPrice: null,
        variationsJson: [{ name: '30 Tablets Strip', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Beverages',
        name: 'SMC Electrolyte Drink (500ml)',
        nameBn: 'এসএমসি ইলেক্ট্রোলাইট ড্রিংক (৫০০ মিলি)',
        description: 'Chilled instant hydration beverage.',
        imageUrl: '/src/assets/images/shop_prod_electrolyte_drink.jpg',
        price: 40,
        discountPrice: null,
        variationsJson: [{ name: '500 ml Bottle', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
    ],
  },

  // ── GULSHAN (4) ───────────────────────────────────────────────────────
  {
    ownerUid: 'owner-shop-unimart-gulshan2',
    storeType: 'shop',
    name: 'Unimart – Gulshan 2',
    nameBn: 'ইউনিমার্ট – গুলশান ২',
    slug: 'unimart-gulshan-2',
    description:
      'Flagship Gulshan-2 hypermarket at Gulshan Centre Point offering gourmet groceries, imported produce, meat, bakery & essentials.',
    cuisine: 'Supermarket',
    area: 'Gulshan',
    address: 'Gulshan Centre Point, House 23–26, Road 90, Gulshan-2, Dhaka-1212',
    lat: 23.7955,
    lng: 90.4158,
    phone: '+880 9613-882200',
    email: 'unimart.gulshan2@gmail.com',
    coverUrl: IMG_SHOP_BANNER,
    deliveryTimeMin: 25,
    deliveryFee: 55,
    minOrder: 300,
    priceTier: '৳৳৳',
    rating: '4.9',
    reviewCount: 4920,
    discountPct: 10,
    openingHours: '8:30 AM–11:00 PM',
    openingTime: '08:30',
    closingTime: '23:00',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Daily Essentials',
        name: 'Borges Extra Virgin Olive Oil (500ml)',
        nameBn: 'বর্জেস এক্সট্রা ভার্জিন অলিভ অয়েল (৫০০ মিলি)',
        description: 'Cold-pressed Spanish extra virgin olive oil for salads & cooking.',
        imageUrl: '/src/assets/images/shop_prod_olive_oil.jpg',
        price: 1180,
        basePrice: 1180,
        discountPrice: 1060,
        variationsJson: [{ name: '500 ml Glass Bottle', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fruits',
        name: 'Medjool Premium Dates / Khejur (500g)',
        nameBn: 'মেডজুল প্রিমিয়াম খেজুর (৫০০ গ্রাম)',
        description: 'Soft caramel-sweet imported Medjool dates.',
        imageUrl: '/src/assets/images/shop_prod_medjool_dates.jpg',
        price: 780,
        basePrice: 780,
        discountPrice: 702,
        variationsJson: [{ name: '500 g Box', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Meat',
        name: 'Bengal Meat Prime Beef Topside (1kg)',
        nameBn: 'বেঙ্গল মিট প্রাইম বিফ টপসাইড (১ কেজি)',
        description: 'Chilled vacuum-sealed lean boneless beef.',
        imageUrl: '/src/assets/images/shop_prod_beef_topside.jpg',
        price: 1595,
        basePrice: 1595,
        discountPrice: 1436,
        variationsJson: [{ name: '1 kg Boneless', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Dairy, Chilled & Eggs',
        name: 'Greek Strained Plain Yogurt (400g)',
        nameBn: 'গ্রীক স্ট্রেইন্ড দই (৪০০ গ্রাম)',
        description: 'Thick protein-rich chilled unsweetened Greek yogurt.',
        imageUrl: '/src/assets/images/shop_prod_greek_yogurt.jpg',
        price: 340,
        discountPrice: null,
        variationsJson: [{ name: '400 g Tub', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Beverages',
        name: 'Ispahani Mirzapore Best Leaf Tea (400g)',
        nameBn: 'ইস্পাহানি মির্জাপুর চা পাতা (৪০০ গ্রাম)',
        description: 'Classic rich Bangladeshi black tea blend.',
        imageUrl: '/src/assets/images/shop_prod_black_tea.jpg',
        price: 265,
        basePrice: 265,
        discountPrice: 245,
        variationsJson: [{ name: '400 g Pouch', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-agora-gulshan1',
    storeType: 'shop',
    name: 'Agora – Gulshan Avenue',
    nameBn: 'আগোরা – গুলশান এভিনিউ',
    slug: 'agora-gulshan-avenue',
    description:
      'Gulshan-1 pioneer supermarket stocking fresh vegetables, pantry staples, dairy, beverages, and personal care.',
    cuisine: 'Supermarket',
    area: 'Gulshan',
    address: 'Plot 4, Gulshan Avenue, Gulshan-1 Circle, Dhaka-1212',
    lat: 23.7809,
    lng: 90.4163,
    phone: '+880 9612-003344',
    email: 'agora.gulshan1@gmail.com',
    coverUrl: IMG_SHOP_ESSENTIALS,
    deliveryTimeMin: 28,
    deliveryFee: 50,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.7',
    reviewCount: 2560,
    discountPct: 0,
    openingHours: '8:30 AM–10:30 PM',
    openingTime: '08:30',
    closingTime: '22:30',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Daily Essentials',
        name: 'Teer Atta Whole Wheat Flour (2kg)',
        nameBn: 'তীর আটা (২ কেজি)',
        description: 'Stone-milled soft whole wheat flour for rotis & parathas.',
        imageUrl: '/src/assets/images/shop_prod_wheat_flour.jpg',
        price: 145,
        discountPrice: null,
        variationsJson: [{ name: '2 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Vegetables',
        name: 'Sweet Orange Carrots (1kg)',
        nameBn: 'তাজা গাজর (১ কেজি)',
        description: 'Crunchy garden carrots ideal for salads and cooking.',
        imageUrl: '/src/assets/images/shop_prod_orange_carrots.jpg',
        price: 95,
        discountPrice: null,
        variationsJson: [{ name: '1 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Dairy, Chilled & Eggs',
        name: 'Diploma Full Cream Milk Powder (1kg)',
        nameBn: 'ডিপ্লোমা ফুল ক্রিম মিল্ক পাউডার (১ কেজি)',
        description: 'Instant New Zealand full cream milk powder pouch.',
        imageUrl: '/src/assets/images/shop_prod_milk_powder.jpg',
        price: 890,
        basePrice: 890,
        discountPrice: 825,
        variationsJson: [{ name: '1 kg Pouch', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Personal Care',
        name: 'Dettol Original Soap Value Pack (3 x 75g)',
        nameBn: 'ডেটল অরিজিনাল সাবান (৩ পিস প্যাক)',
        description: 'Everyday antibacterial bath soap 3-bar pack.',
        imageUrl: '/src/assets/images/shop_prod_dettol_soap.jpg',
        price: 185,
        discountPrice: null,
        variationsJson: [{ name: '3 Bars Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Beverages',
        name: 'Aquafina Drinking Water Case (24 x 500ml)',
        nameBn: 'অ্যাকুয়াফিনা পানি কেস (২৪ x ৫০০ মিলি)',
        description: 'Sealed mineral water 24-bottle event pack.',
        imageUrl: '/src/assets/images/shop_prod_water_case.jpg',
        price: 440,
        basePrice: 440,
        discountPrice: 405,
        variationsJson: [{ name: '24 Bottles Case', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-gulshan-kachabazar',
    storeType: 'shop',
    name: 'Gulshan DNCC Fresh Kacha Bazar',
    nameBn: 'গুলশান ডিএনসিসি ফ্রেশ কাঁচাবাজার',
    slug: 'gulshan-dncc-kacha-bazar',
    description:
      'Handpicked Gulshan-1 DNCC bazar fruits, fresh greens, Hilsa fish, and deshi spices delivered to your doorstep.',
    cuisine: 'Kacha Bazar',
    area: 'Gulshan',
    address: 'Shop 14, DNCC Raw Market Lane, Gulshan-1, Dhaka-1212',
    lat: 23.7824,
    lng: 90.4171,
    phone: '+880 1720-334455',
    email: 'dncc.kachabazar.gulshan@gmail.com',
    coverUrl: IMG_SHOP_MEAT_FISH,
    deliveryTimeMin: 30,
    deliveryFee: 50,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.7',
    reviewCount: 1980,
    discountPct: 10,
    openingHours: '7:00 AM–10:00 PM',
    openingTime: '07:00',
    closingTime: '22:00',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Fish',
        name: 'Chandpur Padma Hilsa / Ilish (1kg Whole Dressed)',
        nameBn: 'চাঁদপুরের পদ্মার ইলিশ (১ কেজি)',
        description: 'Fresh silver Chandpur Hilsa cleaned and sliced on request.',
        imageUrl: '/src/assets/images/shop_prod_hilsa_fish.jpg',
        price: 1650,
        basePrice: 1650,
        discountPrice: 1490,
        variationsJson: [
          { name: 'Whole Dressed (~1kg)', priceDelta: 0 },
          { name: 'Steak Cut (~1kg)', priceDelta: 50 },
        ],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Vegetables',
        name: 'Fresh Bottle Gourd / Lau (1 Piece)',
        nameBn: 'তাজা লাউ (১ পিস)',
        description: 'Tender green garden bottle gourd.',
        imageUrl: '/src/assets/images/shop_prod_bottle_gourd.jpg',
        price: 70,
        basePrice: 70,
        discountPrice: 63,
        variationsJson: [{ name: '1 Whole Lau', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fruits',
        name: 'Rajshahi Sweet Mango / Amropali (2kg)',
        nameBn: 'রাজশাহীর আম্রপালি আম (২ কেজি)',
        description: 'Naturally sweet ripe mangoes packed in ventilated crate.',
        imageUrl: '/src/assets/images/shop_prod_rajshahi_mango.jpg',
        price: 380,
        basePrice: 380,
        discountPrice: 342,
        variationsJson: [{ name: '2 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Vegetables',
        name: 'Fresh Green Chili & Coriander Combo (250g)',
        nameBn: 'কাঁচা মরিচ ও ধনেপাতা কম্বো (২৫০ গ্রাম)',
        description: 'Fresh spicy deshi green chilies paired with fragrant cilantro.',
        imageUrl: '/src/assets/images/shop_prod_green_chili_coriander.jpg',
        price: 65,
        discountPrice: null,
        variationsJson: [{ name: '250 g Combo', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-tamanna-gulshan2',
    storeType: 'shop',
    name: 'Tamanna Pharmacy – Gulshan 2',
    nameBn: 'তামান্না ফার্মেসি – গুলশান ২',
    slug: 'tamanna-pharmacy-gulshan-2',
    description:
      'Reputed Gulshan-2 pharmacy & skincare mart offering first-aid supplies, sanitizers, baby diapers, and daily wellness.',
    cuisine: 'Pharmacy',
    area: 'Gulshan',
    address: 'House 8, Road 45, Gulshan-2, Dhaka-1212',
    lat: 23.7936,
    lng: 90.4136,
    phone: '+880 1755-667788',
    email: 'tamannapharma.gulshan@gmail.com',
    coverUrl: IMG_SHOP_DAIRY_PHARMA,
    deliveryTimeMin: 20,
    deliveryFee: 45,
    minOrder: 150,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 1520,
    discountPct: 0,
    openingHours: '8:00 AM–11:59 PM',
    openingTime: '08:00',
    closingTime: '23:59',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Pharmacy & Care',
        name: 'Savlon Liquid Antiseptic (500ml)',
        nameBn: 'স্যাভলন অ্যান্টিসেপটিক লিকুইড (৫০০ মিলি)',
        description: 'Gentle antiseptic liquid for wound care & home hygiene.',
        imageUrl: '/src/assets/images/shop_prod_savlon_antiseptic.jpg',
        price: 265,
        discountPrice: null,
        variationsJson: [{ name: '500 ml Bottle', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Personal Care',
        name: 'Meril Milk & Beli Gentle Soap (3 x 100g)',
        nameBn: 'মেরিল মিল্ক অ্যান্ড বেলি সাবান (৩ পিস)',
        description: 'Moisturizing daily bathing soap bar trio.',
        imageUrl: '/src/assets/images/shop_prod_gentle_soap.jpg',
        price: 195,
        basePrice: 195,
        discountPrice: 175,
        variationsJson: [{ name: '3 Bars Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Pharmacy & Care',
        name: 'Digital Fever Thermometer',
        nameBn: 'ডিজিটাল থার্মোমিটার',
        description: 'Fast 10-second clinical thermometer with memory recall.',
        imageUrl: '/src/assets/images/shop_prod_digital_thermometer.jpg',
        price: 240,
        discountPrice: null,
        variationsJson: [{ name: 'Standard Unit', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Personal Care',
        name: 'Gentle Micellar Facial Cleanser (150ml)',
        nameBn: 'মাইসেলার ফেসিয়াল ক্লিনজার (১৫০ মিলি)',
        description: 'Dermatologist-tested daily hydrating face wash.',
        imageUrl: '/src/assets/images/shop_prod_facial_cleanser.jpg',
        price: 420,
        basePrice: 420,
        discountPrice: 378,
        variationsJson: [{ name: '150 ml Tube', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
    ],
  },

  // ── BANANI (4) ────────────────────────────────────────────────────────
  {
    ownerUid: 'owner-shop-unimart-banani',
    storeType: 'shop',
    name: 'Unimart Express – Banani',
    nameBn: 'ইউনিমার্ট এক্সপ্রেস – বনানী',
    slug: 'unimart-express-banani',
    description:
      'Express grocery store on Banani Road 11 carrying fresh fruits, chilled dairy, artisanal bread, snacks, and beverages.',
    cuisine: 'Supermarket',
    area: 'Banani',
    address: 'Plot 54, Road 11, Block F, Banani, Dhaka-1213',
    lat: 23.7927,
    lng: 90.4067,
    phone: '+880 9613-882255',
    email: 'unimart.banani@gmail.com',
    coverUrl: IMG_SHOP_BANNER,
    deliveryTimeMin: 20,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.9',
    reviewCount: 2910,
    discountPct: 10,
    openingHours: '8:30 AM–11:00 PM',
    openingTime: '08:30',
    closingTime: '23:00',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Daily Essentials',
        name: 'Pran Premium Ghee / Clarified Butter (400g)',
        nameBn: 'প্রাণ প্রিমিয়াম ঘি (৪০০ গ্রাম)',
        description: 'Pure aromatic cow ghee jar for polao, paratha & desserts.',
        imageUrl: '/src/assets/images/shop_prod_pran_ghee.jpg',
        price: 620,
        basePrice: 620,
        discountPrice: 558,
        variationsJson: [{ name: '400 g Jar', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fruits',
        name: 'Fresh Green Apple Imported (1kg)',
        nameBn: 'তাজা সবুজ আপেল (১ কেজি)',
        description: 'Crisp tart Granny Smith apples chilled fresh.',
        imageUrl: '/src/assets/images/shop_prod_green_apple.jpg',
        price: 390,
        basePrice: 390,
        discountPrice: 350,
        variationsJson: [{ name: '1 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Beverages',
        name: 'Nescafe Classic Instant Coffee Jar (100g)',
        nameBn: 'নেসক্যাফে ক্লাসিক কফি জার (১০০ গ্রাম)',
        description: 'Rich roasted instant coffee glass jar.',
        imageUrl: '/src/assets/images/shop_prod_nescafe_coffee.jpg',
        price: 495,
        discountPrice: null,
        variationsJson: [{ name: '100 g Jar', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Dairy, Chilled & Eggs',
        name: 'Aarong Salted Butter (200g)',
        nameBn: 'আড়ং বাটার (২০০ গ্রাম)',
        description: 'Creamy dairy butter block for toast & baking.',
        imageUrl: '/src/assets/images/shop_prod_salted_butter.jpg',
        price: 280,
        discountPrice: null,
        variationsJson: [{ name: '200 g Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-shwapno-banani',
    storeType: 'shop',
    name: 'Shwapno – Banani Road 11',
    nameBn: 'স্বপ্ন – বনানী রোড ১১',
    slug: 'shwapno-banani-road-11',
    description:
      'Neighborhood Shwapno grocery outlet in Banani offering rice, lentils, fresh produce, puffs, and household care.',
    cuisine: 'Supermarket',
    area: 'Banani',
    address: 'House 48, Road 11, Block F, Banani, Dhaka-1213',
    lat: 23.7920,
    lng: 90.4059,
    phone: '+880 1647-001055',
    email: 'shwapno.banani@gmail.com',
    coverUrl: IMG_SHOP_ESSENTIALS,
    deliveryTimeMin: 25,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳',
    rating: '4.7',
    reviewCount: 2430,
    discountPct: 10,
    openingHours: '8:00 AM–10:30 PM',
    openingTime: '08:00',
    closingTime: '22:30',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Daily Essentials',
        name: 'Ruchi Puffed Rice / Muri (400g)',
        nameBn: 'রুচি মুড়ি (৪০০ গ্রাম)',
        description: 'Crisp hygienic puffed rice snack pouch.',
        imageUrl: '/src/assets/images/shop_prod_puffed_rice.jpg',
        price: 70,
        basePrice: 70,
        discountPrice: 63,
        variationsJson: [{ name: '400 g Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Daily Essentials',
        name: 'Moshur Dal / Red Lentils (1kg)',
        nameBn: 'দেশি মসুর ডাল (১ কেজি)',
        description: 'Cleaned fine red lentils ready for quick cooking.',
        imageUrl: '/src/assets/images/shop_prod_moshur_dal.jpg',
        price: 165,
        basePrice: 165,
        discountPrice: 149,
        variationsJson: [{ name: '1 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Vegetables',
        name: 'Diamant Fresh Potatoes (2kg)',
        nameBn: 'তাজা গোল আলু (২ কেজি)',
        description: 'Sorted medium table potatoes free from soil.',
        imageUrl: '/src/assets/images/shop_prod_fresh_potatoes.jpg',
        price: 120,
        discountPrice: null,
        variationsJson: [{ name: '2 kg Bag', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Beverages',
        name: 'Coca-Cola PET Bottle (1000ml)',
        nameBn: 'কোকা-কোলা পেট বোতল (১ লিটার)',
        description: 'Chilled sparkling soft drink 1L bottle.',
        imageUrl: '/src/assets/images/shop_prod_coca_cola.jpg',
        price: 100,
        basePrice: 100,
        discountPrice: 90,
        variationsJson: [{ name: '1 Litre Bottle', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-banani-meat-fish',
    storeType: 'shop',
    name: 'Banani Fresh Meat & Fish House',
    nameBn: 'বনানী ফ্রেশ মিট অ্যান্ড ফিশ হাউস',
    slug: 'banani-fresh-meat-fish-house',
    description:
      'Hygienically dressed halal beef, mutton khashi, broiler chicken, and fresh river fish cuts in Banani Block C.',
    cuisine: 'Meat & Fish',
    area: 'Banani',
    address: 'House 68, Road 17, Block C, Banani, Dhaka-1213',
    lat: 23.7944,
    lng: 90.4046,
    phone: '+880 1733-445599',
    email: 'meatfish.banani@gmail.com',
    coverUrl: IMG_SHOP_MEAT_FISH,
    deliveryTimeMin: 30,
    deliveryFee: 55,
    minOrder: 300,
    priceTier: '৳৳৳',
    rating: '4.8',
    reviewCount: 1790,
    discountPct: 10,
    openingHours: '7:30 AM–10:00 PM',
    openingTime: '07:30',
    closingTime: '22:00',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Meat',
        name: 'Original Khashi Mutton Curry Cut (1kg)',
        nameBn: 'দেশি খাসির মাংস (১ কেজি)',
        description: 'Fresh bone-in mutton curry cut, halal-certified and chilled.',
        imageUrl: '/src/assets/images/shop_prod_khashi_mutton.jpg',
        price: 1250,
        basePrice: 1250,
        discountPrice: 1125,
        variationsJson: [{ name: '1 kg Curry Cut', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Meat',
        name: 'Fresh Local Beef Bone-In Cut (1kg)',
        nameBn: 'তাজা গরুর মাংস হাড়সহ (১ কেজি)',
        description: 'Everyday local beef cut trimmed and packed on ice.',
        imageUrl: '/src/assets/images/shop_prod_beef_bone_in.jpg',
        price: 820,
        basePrice: 820,
        discountPrice: 760,
        variationsJson: [{ name: '1 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fish',
        name: 'Fresh Tilapia Whole Cleaned (1kg)',
        nameBn: 'তাজা তেলাপিয়া মাছ আস্ত (১ কেজি)',
        description: 'Descaled and gutted whole fresh Tilapia ready to pan-fry.',
        imageUrl: '/src/assets/images/shop_prod_tilapia_fish.jpg',
        price: 340,
        basePrice: 340,
        discountPrice: 306,
        variationsJson: [{ name: '1 kg Dressed', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
      {
        category: 'Fish',
        name: 'Koi Fish Cleaned & Gutted (1kg)',
        nameBn: 'দেশি কৈ মাছ পরিষ্কার করা (১ কেজি)',
        description: 'Cleaned Bangladeshi Koi fish packed hygienically.',
        imageUrl: '/src/assets/images/shop_prod_koi_fish.jpg',
        price: 640,
        basePrice: 640,
        discountPrice: 576,
        variationsJson: [{ name: '1 kg Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
    ],
  },
  {
    ownerUid: 'owner-shop-bakers-dairy-banani',
    storeType: 'shop',
    name: 'Bakers & Dairy Mart – Banani',
    nameBn: 'বেকার্স অ্যান্ড ডেইরি মার্ট – বনানী',
    slug: 'bakers-dairy-mart-banani',
    description:
      'Daily artisan breads, croissants, farm eggs, fresh pasteurized milk, butter, and morning breakfast provisions on Kemal Ataturk Ave.',
    cuisine: 'Dairy & Bakery',
    area: 'Banani',
    address: 'Plot 39, Kemal Ataturk Avenue, Banani, Dhaka-1213',
    lat: 23.7932,
    lng: 90.4079,
    phone: '+880 1822-990011',
    email: 'bakersdairy.banani@gmail.com',
    coverUrl: IMG_SHOP_DAIRY_PHARMA,
    deliveryTimeMin: 22,
    deliveryFee: 45,
    minOrder: 200,
    priceTier: '৳৳',
    rating: '4.8',
    reviewCount: 1650,
    discountPct: 0,
    openingHours: '8:00 AM–11:00 PM',
    openingTime: '08:00',
    closingTime: '23:00',
    orderingEnabled: true,
    availabilityOverride: 'auto',
    menuVerifiedAt: `${FOODRON_MENU_VERIFIED_DATE}T00:00:00.000Z`,
    menuItems: [
      {
        category: 'Bakery & Breakfast',
        name: 'Artisanal Butter Croissants (4 pcs)',
        nameBn: 'বাটার ক্রসাঁ বক্স (৪ পিস)',
        description: 'Flaky golden croissants baked every morning with pure dairy butter.',
        imageUrl: '/src/assets/images/shop_prod_butter_croissants.jpg',
        price: 360,
        discountPrice: null,
        variationsJson: [{ name: '4 Pieces Box', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Dairy, Chilled & Eggs',
        name: 'Aarong Pasteurized Liquid Milk (500ml)',
        nameBn: 'আড়ং পাস্তুরিত দুধ (৫০০ মিলি)',
        description: 'Fresh chilled daily milk 500ml pouch.',
        imageUrl: '/src/assets/images/shop_prod_aarong_milk_500ml.jpg',
        price: 65,
        basePrice: 65,
        discountPrice: 59,
        variationsJson: [{ name: '500 ml Pouch', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Bakery & Breakfast',
        name: 'Multigrain Sourdough Loaf (500g)',
        nameBn: 'মাল্টিগ্রেইন সাওয়ারডো পাউরুটি (৫০০ গ্রাম)',
        description: 'Crusty naturally fermented multigrain bread loaf.',
        imageUrl: '/src/assets/images/shop_prod_sourdough_loaf.jpg',
        price: 290,
        discountPrice: null,
        variationsJson: [{ name: '500 g Loaf', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: true,
      },
      {
        category: 'Fruits',
        name: 'Mixed Fresh Fruit Basket (2kg)',
        nameBn: 'মিক্সড তাজা ফলের ঝুড়ি (২ কেজি)',
        description: 'Seasonal assortment of apples, bananas, oranges & grapes.',
        imageUrl: '/src/assets/images/shop_prod_fruit_basket.jpg',
        price: 690,
        basePrice: 690,
        discountPrice: 620,
        variationsJson: [{ name: '2 kg Family Pack', priceDelta: 0 }],
        addonsJson: [],
        isAvailable: true,
        isPopular: false,
      },
    ],
  },
];

export function filterCatalogByStoreType<
  T extends { storeType?: string | null; restaurantStoreType?: string | null },
>(items: ReadonlyArray<T>, mode: StoreType): T[] {
  return items.filter((item) => {
    const raw = item.storeType ?? item.restaurantStoreType ?? 'restaurant';
    return normalizeStoreType(raw) === mode;
  });
}

export function matchesShopCategoryFilter(
  categoryId: string,
  storeCuisine: string,
  productCategories: ReadonlyArray<string> = []
): boolean {
  if (!categoryId || categoryId === 'All') return true;
  const tile = SHOP_CATEGORIES.find((c) => c.id.toLowerCase() === categoryId.toLowerCase());
  const keywords = tile?.matchKeywords.length
    ? tile.matchKeywords
    : [categoryId.toLowerCase()];
  const haystack = [storeCuisine, ...productCategories].join(' ').toLowerCase();
  return keywords.some((kw) => haystack.includes(kw));
}

export function formatShopsCountHeading(count: number, lang: Lang): string {
  if (lang === 'bn') {
    return `${count}টি শপ পাওয়া গেছে`;
  }
  return `${count} ${count === 1 ? 'Shop' : 'Shops'} found`;
}

export function partitionStoresByLiveStatus<
  T extends {
    status?: string | null;
    isOpen?: boolean | null;
    orderingEnabled?: boolean | null;
    availabilityOverride?: string | null;
    openingTime?: string | null;
    closingTime?: string | null;
    openingHours?: string | null;
  },
>(
  stores: ReadonlyArray<T>,
  nowDate: Date = new Date()
): {
  open: Array<{ store: T; live: RestaurantLiveStatusResult }>;
  closed: Array<{ store: T; live: RestaurantLiveStatusResult }>;
  unavailable: Array<{ store: T; live: RestaurantLiveStatusResult }>;
} {
  const open: Array<{ store: T; live: RestaurantLiveStatusResult }> = [];
  const closed: Array<{ store: T; live: RestaurantLiveStatusResult }> = [];
  const unavailable: Array<{ store: T; live: RestaurantLiveStatusResult }> = [];

  for (const store of stores) {
    const live = computeRestaurantLiveStatus(store, nowDate);
    if (live.code === 'open_now') {
      open.push({ store, live });
    } else if (live.code === 'closed') {
      closed.push({ store, live });
    } else {
      unavailable.push({ store, live });
    }
  }
  return { open, closed, unavailable };
}

export function getStoreEntityCopy(storeType: StoreType, lang: Lang) {
  if (storeType === 'shop') {
    return {
      backLabel: lang === 'bn' ? 'সব শপে ফিরে যান' : 'Back to all shops',
      searchPlaceholder: lang === 'bn' ? 'শপের পণ্য খুঁজুন...' : 'Search products...',
      popularLabel: lang === 'bn' ? 'জনপ্রিয় পণ্য' : 'Popular products',
      infoBtnLabel: lang === 'bn' ? 'শপ ও ফি তথ্য' : 'Shop and fee information',
      infoModalTitle: lang === 'bn' ? 'শপ ও ফি সম্পর্কিত তথ্য' : 'Shop and fee information',
      mapSectionTitle: lang === 'bn' ? 'ম্যাপে শপের অবস্থান' : 'Shop Location on Map',
      noReviews: lang === 'bn' ? 'এই শপে এখনো কোনো রিভিউ নেই।' : 'No reviews yet for this shop.',
      emptySearch:
        lang === 'bn'
          ? 'এই ক্যাটাগরিতে কোনো পণ্য পাওয়া যায়নি'
          : 'No products match your search.',
      matchingSearch: lang === 'bn' ? 'খুঁজে পাওয়া পণ্য' : 'Matching products',
      closedMsgPrefix: lang === 'bn' ? 'এই শপটি এখন বন্ধ' : 'Shop',
      unavailableBannerTitle: lang === 'bn' ? 'এই শপটি এখন অর্ডার নিচ্ছে না' : 'Shop',
      verifiedLabel: lang === 'bn' ? 'ক্যাটালগ যাচাই:' : 'Catalog verified:',
    };
  }
  return {
    backLabel: lang === 'bn' ? 'সব রেস্টুরেন্টে ফিরে যান' : 'Back to all restaurants',
    searchPlaceholder: lang === 'bn' ? 'মেনুতে খাবার খুঁজুন...' : 'Search menu items...',
    popularLabel: lang === 'bn' ? 'জনপ্রিয় খাবার' : 'Popular items',
    infoBtnLabel: lang === 'bn' ? 'রেস্টুরেন্ট ও ফি তথ্য' : 'Shop and fee information',
    infoModalTitle: lang === 'bn' ? 'রেস্টুরেন্ট ও ফি সম্পর্কিত তথ্য' : 'Shop and fee information',
    mapSectionTitle: lang === 'bn' ? 'ম্যাপে অবস্থান' : 'Restaurant Location on Map',
    noReviews: lang === 'bn' ? 'এখনও কোনো রিভিউ নেই।' : 'No reviews yet for this restaurant.',
    emptySearch:
      lang === 'bn'
        ? 'এই ক্যাটাগরিতে কোনো খাবার পাওয়া যায়নি'
        : 'No dishes match your menu filter.',
    matchingSearch: lang === 'bn' ? 'খুঁজে পাওয়া খাবার' : 'Matching dishes',
    closedMsgPrefix: lang === 'bn' ? 'এই রেস্টুরেন্টটি এখন বন্ধ' : 'Restaurant',
    unavailableBannerTitle: lang === 'bn' ? 'এই রেস্টুরেন্টটি এখন অর্ডার নিচ্ছে না' : 'Restaurant',
    verifiedLabel: lang === 'bn' ? 'যাচাইকৃত:' : 'Menu verified:',
  };
}

export function formatShopCardVoucherBadge(params: {
  discountPct?: number | null;
  topCoupon?: {
    discountType?: string | null;
    discountValue?: number | null;
    minOrder?: number | null;
  } | null;
  lang: Lang;
}): string | null {
  const { discountPct, topCoupon, lang } = params;
  if (topCoupon && (topCoupon.discountType || topCoupon.discountValue)) {
    if (topCoupon.discountType === 'free_delivery') {
      return lang === 'bn' ? 'ফ্রি ডেলিভারি' : 'Free delivery';
    }
    if (topCoupon.discountType === 'percentage' && Number(topCoupon.discountValue) > 0) {
      return lang === 'bn'
        ? `${topCoupon.discountValue}% ছাড়`
        : `${topCoupon.discountValue}% off`;
    }
    if (Number(topCoupon.discountValue) > 0) {
      const minOrd = Number(topCoupon.minOrder) > 0 ? ` ৳${topCoupon.minOrder}` : '';
      return lang === 'bn'
        ? `৳${topCoupon.discountValue} ছাড়${minOrd}`
        : `৳${topCoupon.discountValue} off${minOrd}`;
    }
  }
  if (Number(discountPct) > 0) {
    return lang === 'bn' ? `${discountPct}% ছাড়` : `${discountPct}% off`;
  }
  return null;
}

export interface AdminShopFilterOptions {
  ownershipFilter?: 'all' | 'own' | 'partner';
  myStoreIds?: ReadonlySet<number>;
  categoryFilter?: string;
  statusFilter?: 'all' | 'pending' | 'approved' | 'suspended' | 'rejected';
  zoneFilter?: string;
  searchQuery?: string;
  productCategoriesByShopId?: ReadonlyMap<number, ReadonlyArray<string>>;
}

export function partitionStoresByType<T extends { storeType?: string | null }>(
  stores: ReadonlyArray<T>
): { restaurants: T[]; shops: T[] } {
  const restaurants: T[] = [];
  const shops: T[] = [];
  for (const store of stores) {
    if (normalizeStoreType(store.storeType) === 'shop') {
      shops.push(store);
    } else {
      restaurants.push(store);
    }
  }
  return { restaurants, shops };
}

export function filterAdminShops<
  T extends {
    id: number;
    name?: string | null;
    nameBn?: string | null;
    cuisine?: string | null;
    area?: string | null;
    address?: string | null;
    email?: string | null;
    phone?: string | null;
    status?: string | null;
    storeType?: string | null;
  },
>(shops: ReadonlyArray<T>, options: AdminShopFilterOptions = {}): T[] {
  const {
    ownershipFilter = 'all',
    myStoreIds,
    categoryFilter = 'All',
    statusFilter = 'all',
    zoneFilter = 'all',
    searchQuery = '',
    productCategoriesByShopId,
  } = options;
  const q = searchQuery.trim().toLowerCase();
  const zoneLower = zoneFilter.trim().toLowerCase();

  return shops.filter((shop) => {
    if (normalizeStoreType(shop.storeType) !== 'shop') return false;
    const isMine = myStoreIds ? myStoreIds.has(shop.id) : false;
    if (ownershipFilter === 'own' && !isMine) return false;
    if (ownershipFilter === 'partner' && isMine) return false;

    if (statusFilter !== 'all' && String(shop.status || '').toLowerCase() !== statusFilter) {
      return false;
    }

    if (zoneFilter !== 'all' && zoneLower) {
      const areaLower = String(shop.area || '').trim().toLowerCase();
      if (!areaLower.includes(zoneLower)) return false;
    }

    if (categoryFilter && categoryFilter !== 'All') {
      const catLower = categoryFilter.trim().toLowerCase();
      const prodCats = productCategoriesByShopId?.get(shop.id) || [];
      const matchesTile = matchesShopCategoryFilter(categoryFilter, String(shop.cuisine || ''), prodCats);
      const matchesDirect = String(shop.cuisine || '').toLowerCase().includes(catLower);
      if (!matchesTile && !matchesDirect) return false;
    }

    if (q) {
      const haystack = [
        shop.name,
        shop.nameBn,
        shop.cuisine,
        shop.area,
        shop.address,
        shop.email,
        shop.phone,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function filterAdminShopProducts<
  T extends {
    id: number;
    restaurantId: number;
    name?: string | null;
    nameBn?: string | null;
    category?: string | null;
    inStock?: boolean | null;
    isAvailable?: boolean | null;
    isVisibleOnStorefront?: boolean | null;
    stockUnit?: string | null;
    unitMeasure?: number | null;
    stockQuantity?: number | null;
  },
>(
  products: ReadonlyArray<T>,
  shopIds: ReadonlySet<number>,
  options: {
    shopIdFilter?: string;
    stockFilter?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'hidden';
    unitFilter?: 'all' | ProductStockUnit;
    searchQuery?: string;
  } = {}
): T[] {
  const {
    shopIdFilter = 'all',
    stockFilter = 'all',
    unitFilter = 'all',
    searchQuery = '',
  } = options;
  const q = searchQuery.trim().toLowerCase();

  return products.filter((item) => {
    if (!shopIds.has(item.restaurantId)) return false;
    if (shopIdFilter !== 'all' && item.restaurantId !== Number(shopIdFilter)) return false;

    const shown = item.isVisibleOnStorefront !== false && item.isAvailable !== false;
    const isOut = item.inStock === false || item.stockQuantity === 0;
    if (stockFilter === 'in_stock' && (isOut || !shown)) return false;
    if (
      stockFilter === 'low_stock' &&
      !isProductLowStock(item.inStock, item.stockQuantity, item.stockUnit)
    ) {
      return false;
    }
    if (stockFilter === 'out_of_stock' && !isOut) return false;
    if (stockFilter === 'hidden' && shown) return false;

    if (unitFilter !== 'all') {
      const resolvedUnit = inferProductPackMeta(
        item.name,
        item.stockUnit,
        item.unitMeasure
      ).stockUnit;
      if (resolvedUnit !== unitFilter) return false;
    }

    if (q) {
      const haystack = [item.name, item.nameBn, item.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export interface AdminShopsOverviewSummary {
  totalShops: number;
  approvedShops: number;
  pendingShops: number;
  suspendedShops: number;
  liveOpenShops: number;
  orderingEnabledShops: number;
  ownShops: number;
  partnerShops: number;
  totalShopProducts: number;
  outOfStockShopProducts: number;
  hiddenShopProducts: number;
  activeShopOrders: number;
  deliveredShopOrders: number;
  shopRevenueBdt: number;
}

const ACTIVE_SHOP_ORDER_STATUSES = new Set([
  'pending_confirmation',
  'confirmed',
  'accepted',
  'preparing',
  'ready',
  'rider_assigned',
  'picked_up',
  'on_the_way',
]);

export function summarizeAdminShopsOverview(params: {
  shops: ReadonlyArray<{
    id: number;
    status?: string | null;
    isOpen?: boolean | null;
    orderingEnabled?: boolean | null;
    availabilityOverride?: string | null;
    openingTime?: string | null;
    closingTime?: string | null;
    openingHours?: string | null;
  }>;
  myStoreIds?: ReadonlySet<number>;
  products: ReadonlyArray<{
    restaurantId: number;
    inStock?: boolean | null;
    isAvailable?: boolean | null;
    isVisibleOnStorefront?: boolean | null;
  }>;
  orders: ReadonlyArray<{
    restaurantId: number;
    status?: string | null;
    total?: number | null;
  }>;
  nowDate?: Date;
}): AdminShopsOverviewSummary {
  const { shops, myStoreIds, products, orders, nowDate = new Date() } = params;
  const shopIds = new Set(shops.map((s) => s.id));

  let approvedShops = 0;
  let pendingShops = 0;
  let suspendedShops = 0;
  let liveOpenShops = 0;
  let orderingEnabledShops = 0;
  let ownShops = 0;

  for (const shop of shops) {
    const status = String(shop.status || '').toLowerCase();
    if (status === 'approved') approvedShops += 1;
    else if (status === 'pending') pendingShops += 1;
    else if (status === 'suspended' || status === 'rejected') suspendedShops += 1;

    if (shop.orderingEnabled) orderingEnabledShops += 1;
    if (myStoreIds?.has(shop.id)) ownShops += 1;

    const live = computeRestaurantLiveStatus(shop, nowDate);
    if (live.code === 'open_now') liveOpenShops += 1;
  }

  let totalShopProducts = 0;
  let outOfStockShopProducts = 0;
  let hiddenShopProducts = 0;

  for (const p of products) {
    if (!shopIds.has(p.restaurantId)) continue;
    totalShopProducts += 1;
    if (p.inStock === false) outOfStockShopProducts += 1;
    if (p.isVisibleOnStorefront === false || p.isAvailable === false) hiddenShopProducts += 1;
  }

  let activeShopOrders = 0;
  let deliveredShopOrders = 0;
  let shopRevenueBdt = 0;

  for (const ord of orders) {
    if (!shopIds.has(ord.restaurantId)) continue;
    const st = String(ord.status || '').toLowerCase();
    if (ACTIVE_SHOP_ORDER_STATUSES.has(st)) {
      activeShopOrders += 1;
    }
    if (st === 'delivered') {
      deliveredShopOrders += 1;
      shopRevenueBdt += Math.max(0, Math.round(Number(ord.total) || 0));
    } else if (st !== 'cancelled' && st !== 'rejected') {
      shopRevenueBdt += Math.max(0, Math.round(Number(ord.total) || 0));
    }
  }

  return {
    totalShops: shops.length,
    approvedShops,
    pendingShops,
    suspendedShops,
    liveOpenShops,
    orderingEnabledShops,
    ownShops,
    partnerShops: Math.max(0, shops.length - ownShops),
    totalShopProducts,
    outOfStockShopProducts,
    hiddenShopProducts,
    activeShopOrders,
    deliveredShopOrders,
    shopRevenueBdt,
  };
}

export interface EnrichedStoreContactThread {
  restaurantId: number;
  restaurantName: string;
  restaurantNameBn: string;
  storeType: StoreType;
  area: string;
  phone: string;
  email: string;
  status: string;
  ownerUid: string;
  lastMessage: string;
  lastSenderRole: string;
  lastAt: string;
  unreadForAdmin: number;
  unreadForVendor: number;
}

export function buildAllStoreContactThreads(params: {
  stores: ReadonlyArray<{
    id: number;
    name: string;
    nameBn?: string | null;
    storeType?: string | null;
    area?: string | null;
    phone?: string | null;
    email?: string | null;
    status?: string | null;
    ownerUid?: string | null;
  }>;
  threads: ReadonlyArray<{
    restaurantId: number;
    restaurantName?: string | null;
    ownerUid?: string | null;
    lastMessage?: string | null;
    lastSenderRole?: string | null;
    lastAt?: string | null;
    unreadForAdmin?: number | null;
    unreadForVendor?: number | null;
  }>;
}): EnrichedStoreContactThread[] {
  const { stores, threads } = params;
  const threadById = new Map<number, (typeof threads)[number]>();
  for (const t of threads) {
    threadById.set(t.restaurantId, t);
  }

  const merged = new Map<number, EnrichedStoreContactThread>();

  for (const store of stores) {
    const existing = threadById.get(store.id);
    merged.set(store.id, {
      restaurantId: store.id,
      restaurantName: store.name || existing?.restaurantName || `Store #${store.id}`,
      restaurantNameBn: store.nameBn || store.name || `স্টোর #${store.id}`,
      storeType: normalizeStoreType(store.storeType),
      area: store.area || '',
      phone: store.phone || '',
      email: store.email || '',
      status: store.status || 'approved',
      ownerUid: store.ownerUid || existing?.ownerUid || '',
      lastMessage: existing?.lastMessage || '',
      lastSenderRole: existing?.lastSenderRole || '',
      lastAt: existing?.lastAt || '',
      unreadForAdmin: Number(existing?.unreadForAdmin) || 0,
      unreadForVendor: Number(existing?.unreadForVendor) || 0,
    });
  }

  for (const t of threads) {
    if (merged.has(t.restaurantId)) continue;
    merged.set(t.restaurantId, {
      restaurantId: t.restaurantId,
      restaurantName: t.restaurantName || `Store #${t.restaurantId}`,
      restaurantNameBn: t.restaurantName || `স্টোর #${t.restaurantId}`,
      storeType: 'restaurant',
      area: '',
      phone: '',
      email: '',
      status: 'approved',
      ownerUid: t.ownerUid || '',
      lastMessage: t.lastMessage || '',
      lastSenderRole: t.lastSenderRole || '',
      lastAt: t.lastAt || '',
      unreadForAdmin: Number(t.unreadForAdmin) || 0,
      unreadForVendor: Number(t.unreadForVendor) || 0,
    });
  }

  return Array.from(merged.values()).sort((a, b) => {
    if (a.unreadForAdmin !== b.unreadForAdmin) {
      return b.unreadForAdmin - a.unreadForAdmin;
    }
    if (a.lastAt && b.lastAt) return b.lastAt.localeCompare(a.lastAt);
    if (a.lastAt) return -1;
    if (b.lastAt) return 1;
    return a.restaurantId - b.restaurantId;
  });
}

export function filterStoreContactThreads(
  threads: ReadonlyArray<EnrichedStoreContactThread>,
  options: {
    storeTypeFilter?: 'all' | 'restaurant' | 'shop';
    onlyUnread?: boolean;
    searchQuery?: string;
  } = {}
): EnrichedStoreContactThread[] {
  const { storeTypeFilter = 'all', onlyUnread = false, searchQuery = '' } = options;
  const q = searchQuery.trim().toLowerCase();

  return threads.filter((t) => {
    if (storeTypeFilter !== 'all' && t.storeType !== storeTypeFilter) return false;
    if (onlyUnread && t.unreadForAdmin <= 0) return false;
    if (q) {
      const haystack = [
        t.restaurantName,
        t.restaurantNameBn,
        t.area,
        t.phone,
        t.email,
        t.lastMessage,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export type PartnerAccountChoice = 'customer' | 'restaurant' | 'shop' | 'rider';

export interface AccountChoiceConfig {
  choice: PartnerAccountChoice;
  role: 'customer' | 'restaurant_owner' | 'rider';
  storeType?: StoreType;
  shouldOpenVendorOnboarding: boolean;
}

export function resolveAccountChoiceConfig(choice: PartnerAccountChoice): AccountChoiceConfig {
  if (choice === 'shop') {
    return {
      choice: 'shop',
      role: 'restaurant_owner',
      storeType: 'shop',
      shouldOpenVendorOnboarding: true,
    };
  }
  if (choice === 'restaurant') {
    return {
      choice: 'restaurant',
      role: 'restaurant_owner',
      storeType: 'restaurant',
      shouldOpenVendorOnboarding: true,
    };
  }
  if (choice === 'rider') {
    return {
      choice: 'rider',
      role: 'rider',
      shouldOpenVendorOnboarding: false,
    };
  }
  return {
    choice: 'customer',
    role: 'customer',
    shouldOpenVendorOnboarding: false,
  };
}

export interface VendorOnboardingDraft {
  storeType: StoreType;
  ownerName: string;
  restName: string;
  restNameBn?: string;
  cuisine: string;
  area: string;
  address: string;
  phone: string;
  email: string;
  tradeLicense: string;
  nidNumber: string;
  payoutMethod: string;
  payoutAccount: string;
}

export type VendorStepValidationResult =
  | { valid: true }
  | { valid: false; step: 1 | 2 | 3; message: string };

export function validateVendorOnboardingStep(
  step: 1 | 2 | 3,
  draft: VendorOnboardingDraft,
  lang: Lang = 'en'
): VendorStepValidationResult {
  const isShop = normalizeStoreType(draft.storeType) === 'shop';
  const bn = lang === 'bn';

  if (step === 1) {
    if (draft.ownerName.trim().length < 2) {
      return {
        valid: false,
        step: 1,
        message: bn
          ? 'মালিকের পুরো নাম লিখুন (কমপক্ষে ২ অক্ষর)।'
          : 'Please enter owner full name (at least 2 characters).',
      };
    }
    if (draft.restName.trim().length < 2) {
      return {
        valid: false,
        step: 1,
        message: isShop
          ? bn
            ? 'আপনার শপ / দোকানের নাম লিখুন (কমপক্ষে ২ অক্ষর)।'
            : 'Please enter your Shop name (at least 2 characters).'
          : bn
          ? 'আপনার রেস্টুরেন্টের নাম লিখুন (কমপক্ষে ২ অক্ষর)।'
          : 'Please enter your Restaurant name (at least 2 characters).',
      };
    }
    if (draft.cuisine.trim().length < 2) {
      return {
        valid: false,
        step: 1,
        message: isShop
          ? bn
            ? 'শপের ধরন / ক্যাটাগরি নির্বাচন করুন।'
            : 'Please select or enter your Shop category.'
          : bn
          ? 'প্রাথমিক কুইজিন নির্বাচন করুন।'
          : 'Please select or enter a primary cuisine.',
      };
    }
    return { valid: true };
  }

  if (step === 2) {
    if (draft.area.trim().length < 2) {
      return {
        valid: false,
        step: 2,
        message: bn ? 'আপনার এলাকা / শহর নির্বাচন করুন।' : 'Please select your store area or city.',
      };
    }
    if (draft.address.trim().length < 5) {
      return {
        valid: false,
        step: 2,
        message: isShop
          ? bn
            ? 'বিস্তারিত শপ / দোকানের ঠিকানা লিখুন (কমপক্ষে ৫ অক্ষর) অথবা "এলাকার ঠিকানা বসান" চাপুন।'
            : 'Please enter your full shop address (min 5 chars) or click "Use Selected Area".'
          : bn
          ? 'বিস্তারিত রেস্টুরেন্ট ঠিকানা লিখুন (কমপক্ষে ৫ অক্ষর) অথবা "এলাকার ঠিকানা বসান" চাপুন।'
          : 'Please enter your full address (min 5 chars) or click "Use Selected Area".',
      };
    }
    return { valid: true };
  }

  const phoneCheck = validateBangladeshPhone(draft.phone);
  if (phoneCheck.valid === false) {
    return { valid: false, step: 3, message: phoneCheck.reason };
  }

  const trimmedEmail = draft.email.trim();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return {
      valid: false,
      step: 3,
      message: bn ? 'সঠিক ব্যবসায়িক ইমেইল লিখুন।' : 'Please enter a valid business email address.',
    };
  }

  const tradeCheck = validateBangladeshTradeLicense(draft.tradeLicense, { required: true });
  if (tradeCheck.valid === false) {
    return { valid: false, step: 3, message: tradeCheck.reason };
  }

  const nidCheck = validateBangladeshNid(draft.nidNumber, { required: true });
  if (nidCheck.valid === false) {
    return { valid: false, step: 3, message: nidCheck.reason };
  }

  if (draft.payoutMethod.trim().length < 2) {
    return {
      valid: false,
      step: 3,
      message: bn ? 'পেআউট মাধ্যম নির্বাচন করুন।' : 'Please select a payout method.',
    };
  }

  const normalizedPayout = draft.payoutMethod.trim().toLowerCase();
  if (['bkash', 'nagad', 'rocket', 'upay'].includes(normalizedPayout)) {
    const payoutPhoneCheck = validateBangladeshPhone(draft.payoutAccount);
    if (payoutPhoneCheck.valid === false) {
      return {
        valid: false,
        step: 3,
        message: bn
          ? `সঠিক ${draft.payoutMethod} নম্বর দিন: ${payoutPhoneCheck.reason}`
          : `Invalid ${draft.payoutMethod} account: ${payoutPhoneCheck.reason}`,
      };
    }
  } else if (draft.payoutAccount.trim().length < 5) {
    return {
      valid: false,
      step: 3,
      message: bn
        ? 'সঠিক পেআউট অ্যাকাউন্ট নম্বর লিখুন (কমপক্ষে ৫ অক্ষর)।'
        : 'Please enter a valid payout account number (min 5 characters).',
    };
  }

  return { valid: true };
}

export function validateFullVendorOnboarding(
  draft: VendorOnboardingDraft,
  lang: Lang = 'en'
): VendorStepValidationResult {
  const s1 = validateVendorOnboardingStep(1, draft, lang);
  if (!s1.valid) return s1;
  const s2 = validateVendorOnboardingStep(2, draft, lang);
  if (!s2.valid) return s2;
  return validateVendorOnboardingStep(3, draft, lang);
}

export interface ShopDashboardOrderSummary {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryArea: string;
  status: string;
  totalAmount: number;
  restaurantEarnings: number;
  itemCount: number;
  createdAt?: string;
}

export interface ShopDashboardCategoryBreakdown {
  category: string;
  totalCount: number;
  inStockCount: number;
  outOfStockCount: number;
  sharePct: number;
}

export interface ShopDashboardStockAlertItem {
  id: number;
  name: string;
  nameBn: string;
  category: string;
  price: number;
  discountPrice?: number | null;
  imageUrl?: string;
  inStock: boolean;
  isAvailable: boolean;
  stockUnit?: string | null;
  unitMeasure?: number | null;
  stockQuantity?: number | null;
}

export interface ShopPartnerReadinessCheck {
  id: 'approval' | 'open' | 'catalog' | 'payout_offers';
  done: boolean;
  labelEn: string;
  labelBn: string;
  detailEn: string;
  detailBn: string;
  targetTab: 'orders' | 'menu' | 'offers' | 'earnings' | 'settings' | 'messages';
}

export interface ShopPartnerDashboardSummary {
  storeName: string;
  storeNameBn: string;
  area: string;
  status: string;
  isOpen: boolean;
  discountPct: number;
  totalOrders: number;
  awaitingAcceptCount: number;
  packingCount: number;
  readyForPickupCount: number;
  pendingPackingCount: number;
  outForDeliveryCount: number;
  deliveredCount: number;
  cancelledCount: number;
  totalSkus: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  hiddenCount: number;
  stockHealthPct: number;
  outOfStockItems: ShopDashboardStockAlertItem[];
  lowStockItems: ShopDashboardStockAlertItem[];
  categoryBreakdown: ShopDashboardCategoryBreakdown[];
  pendingQueue: ShopDashboardOrderSummary[];
  totalGrossBdt: number;
  totalNetBdt: number;
  paidOutBdt: number;
  availableBalanceBdt: number;
  unreadMessages: number;
  readinessCompletedCount: number;
  readinessTotalCount: number;
  readinessChecks: ShopPartnerReadinessCheck[];
}

export function buildShopPartnerDashboardStats<
  TItem extends {
    id: number;
    name: string;
    nameBn: string;
    category: string;
    price: number;
    discountPrice?: number | null;
    imageUrl?: string;
    inStock: boolean;
    isAvailable: boolean;
    isVisibleOnStorefront?: boolean;
    stockUnit?: string | null;
    unitMeasure?: number | null;
    stockQuantity?: number | null;
  },
  TOrder extends {
    id: number;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    deliveryArea: string;
    status: string;
    totalAmount: number;
    restaurantEarnings?: number;
    items?: unknown[];
    createdAt?: string;
  },
  TLedger extends {
    grossAmount: number;
    netRestaurantAmount: number;
  },
  TPayout extends {
    amount: number;
    status: string;
  },
>(params: {
  store: {
    name?: string;
    nameBn?: string;
    area?: string;
    status?: string;
    isOpen?: boolean;
    discountPct?: number;
    payoutAccount?: string;
  } | null;
  menuItems: TItem[];
  orders: TOrder[];
  ledger: TLedger[];
  payouts: TPayout[];
  unreadMessages?: number;
}): ShopPartnerDashboardSummary {
  const { store, menuItems, orders, ledger, payouts, unreadMessages = 0 } = params;

  const awaitingAcceptCount = orders.filter((o) => o.status === 'confirmed').length;
  const packingCount = orders.filter((o) => o.status === 'accepted' || o.status === 'preparing').length;
  const readyForPickupCount = orders.filter((o) => o.status === 'ready').length;
  const pendingPackingCount = awaitingAcceptCount + packingCount + readyForPickupCount;
  const outForDeliveryCount = orders.filter((o) =>
    ['rider_assigned', 'picked_up', 'on_the_way'].includes(o.status)
  ).length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;

  const queuePriority = (status: string): number => {
    switch (status) {
      case 'confirmed':
        return 0;
      case 'accepted':
        return 1;
      case 'preparing':
        return 2;
      case 'ready':
        return 3;
      default:
        return 9;
    }
  };

  const pendingQueue: ShopDashboardOrderSummary[] = orders
    .filter((o) => ['confirmed', 'accepted', 'preparing', 'ready'].includes(o.status))
    .slice()
    .sort((a, b) => {
      const pDiff = queuePriority(a.status) - queuePriority(b.status);
      if (pDiff !== 0) return pDiff;
      return b.id - a.id;
    })
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      deliveryArea: o.deliveryArea,
      status: o.status,
      totalAmount: Number(o.totalAmount || 0),
      restaurantEarnings: Number(o.restaurantEarnings || 0),
      itemCount: Array.isArray(o.items) ? o.items.length : 0,
      createdAt: o.createdAt,
    }));

  const totalSkus = menuItems.length;
  const inStockCount = menuItems.filter((m) => m.inStock && m.stockQuantity !== 0).length;
  const outOfStockCount = menuItems.filter((m) => !m.inStock || m.stockQuantity === 0).length;
  const lowStockItems: ShopDashboardStockAlertItem[] = menuItems
    .filter((m) => isProductLowStock(m.inStock, m.stockQuantity, m.stockUnit))
    .map((m) => ({
      id: m.id,
      name: m.name,
      nameBn: m.nameBn,
      category: m.category,
      price: Number(m.price || 0),
      discountPrice: m.discountPrice,
      imageUrl: m.imageUrl,
      inStock: m.inStock,
      isAvailable: m.isAvailable,
      stockUnit: m.stockUnit,
      unitMeasure: m.unitMeasure,
      stockQuantity: m.stockQuantity,
    }));
  const hiddenCount = menuItems.filter(
    (m) => !m.isAvailable || m.isVisibleOnStorefront === false
  ).length;
  const stockHealthPct = totalSkus > 0 ? Math.round((inStockCount / totalSkus) * 100) : 0;

  const outOfStockItems: ShopDashboardStockAlertItem[] = menuItems
    .filter((m) => !m.inStock || m.stockQuantity === 0)
    .map((m) => ({
      id: m.id,
      name: m.name,
      nameBn: m.nameBn,
      category: m.category,
      price: Number(m.price || 0),
      discountPrice: m.discountPrice,
      imageUrl: m.imageUrl,
      inStock: m.inStock,
      isAvailable: m.isAvailable,
      stockUnit: m.stockUnit,
      unitMeasure: m.unitMeasure,
      stockQuantity: m.stockQuantity,
    }));

  const catMap = new Map<string, { total: number; inStock: number; outOfStock: number }>();
  for (const item of menuItems) {
    const key = (item.category || 'Daily Essentials').trim() || 'Daily Essentials';
    const current = catMap.get(key) || { total: 0, inStock: 0, outOfStock: 0 };
    current.total += 1;
    if (item.inStock) current.inStock += 1;
    else current.outOfStock += 1;
    catMap.set(key, current);
  }
  const categoryBreakdown: ShopDashboardCategoryBreakdown[] = Array.from(catMap.entries())
    .map(([category, stats]) => ({
      category,
      totalCount: stats.total,
      inStockCount: stats.inStock,
      outOfStockCount: stats.outOfStock,
      sharePct: totalSkus > 0 ? Math.round((stats.total / totalSkus) * 100) : 0,
    }))
    .sort((a, b) => b.totalCount - a.totalCount || a.category.localeCompare(b.category));

  const totalGrossBdt = Math.round(ledger.reduce((sum, entry) => sum + Number(entry.grossAmount || 0), 0));
  const totalNetBdt = Math.round(
    ledger.reduce((sum, entry) => sum + Number(entry.netRestaurantAmount || 0), 0)
  );
  const paidOutBdt = Math.round(
    payouts
      .filter((p) => p.status === 'paid' || p.status === 'approved' || p.status === 'pending')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0)
  );
  const availableBalanceBdt = Math.max(0, totalNetBdt - paidOutBdt);

  const isApproved = store?.status === 'approved';
  const isOpen = Boolean(store?.isOpen);
  const hasCatalog = inStockCount >= 3;
  const hasPayoutReady = Boolean(store?.payoutAccount && store.payoutAccount.trim().length >= 5);

  const readinessChecks: ShopPartnerReadinessCheck[] = [
    {
      id: 'approval',
      done: isApproved,
      labelEn: 'Shop Verification',
      labelBn: 'শপ অনুমোদন',
      detailEn: isApproved ? 'Approved & searchable on Shops tab' : 'Pending review — message Admin if urgent',
      detailBn: isApproved ? 'অনুমোদিত — শপস ট্যাবে দৃশ্যমান' : 'অ্যাডমিন অনুমোদনের অপেক্ষায়',
      targetTab: isApproved ? 'settings' : 'messages',
    },
    {
      id: 'open',
      done: isOpen,
      labelEn: 'Storefront Live Status',
      labelBn: 'দোকান খোলা / বন্ধ',
      detailEn: isOpen ? 'Shop Open — accepting customer baskets' : 'Shop Paused — toggle Open when ready',
      detailBn: isOpen ? 'শপ খোলা আছে — অর্ডার নেওয়া হচ্ছে' : 'শপ সাময়িক বন্ধ — অর্ডার নিতে Open করুন',
      targetTab: 'settings',
    },
    {
      id: 'catalog',
      done: hasCatalog,
      labelEn: 'Shop Product Catalog',
      labelBn: 'শপ প্রোডাক্ট ক্যাটালগ',
      detailEn: `${inStockCount} in-stock SKUs live (${outOfStockCount} out of stock)`,
      detailBn: `${inStockCount}টি পণ্য স্টকে আছে (${outOfStockCount}টি আউট অব স্টক)`,
      targetTab: 'menu',
    },
    {
      id: 'payout_offers',
      done: hasPayoutReady,
      labelEn: 'Payout & Promotions',
      labelBn: 'পেআউট ও অফার সেটআপ',
      detailEn: hasPayoutReady
        ? (store?.discountPct ?? 0) > 0
          ? `Payout active · ${store?.discountPct}% shop promo live`
          : 'Payout linked · Add discount or voucher to boost orders'
        : 'Confirm payout account and launch your first shop deal',
      detailBn: hasPayoutReady
        ? (store?.discountPct ?? 0) > 0
          ? `পেআউট যুক্ত · ${store?.discountPct}% শপ ডিসকাউন্ট চালু`
          : 'পেআউট যুক্ত · অর্ডার বাড়াতে অফার বা কুপন যোগ করুন'
        : 'পেআউট অ্যাকাউন্ট যাচাই করুন এবং অফার চালু করুন',
      targetTab: hasPayoutReady ? 'offers' : 'earnings',
    },
  ];

  const readinessCompletedCount = readinessChecks.filter((c) => c.done).length;

  return {
    storeName: store?.name || 'Shop Store',
    storeNameBn: store?.nameBn || store?.name || 'শপ স্টোর',
    area: store?.area || 'Dhaka',
    status: store?.status || 'pending',
    isOpen,
    discountPct: Number(store?.discountPct || 0),
    totalOrders: orders.length,
    awaitingAcceptCount,
    packingCount,
    readyForPickupCount,
    pendingPackingCount,
    outForDeliveryCount,
    deliveredCount,
    cancelledCount,
    totalSkus,
    inStockCount,
    lowStockCount: lowStockItems.length,
    outOfStockCount,
    hiddenCount,
    stockHealthPct,
    outOfStockItems,
    lowStockItems,
    categoryBreakdown,
    pendingQueue,
    totalGrossBdt,
    totalNetBdt,
    paidOutBdt,
    availableBalanceBdt,
    unreadMessages,
    readinessCompletedCount,
    readinessTotalCount: readinessChecks.length,
    readinessChecks,
  };
}

export type SandboxDemoPersonaKey = 'customer' | 'restaurant_owner' | 'shop_partner' | 'rider';

export interface SandboxDemoPersonaConfig {
  uid: string;
  email: string;
  fullName: string;
  role: 'customer' | 'restaurant_owner' | 'rider';
  storeType?: 'restaurant' | 'shop';
}

export function resolveSandboxDemoPersona(
  requestedRole: string
): SandboxDemoPersonaConfig | null {
  const normalized = String(requestedRole || '').trim();
  if (normalized === 'customer') {
    return {
      uid: 'demo-customer-uid',
      email: 'customer@foodora.bd',
      fullName: 'Rahim Uddin',
      role: 'customer',
    };
  }
  if (normalized === 'restaurant_owner') {
    return {
      uid: 'demo-vendor-uid',
      email: 'partner@sultansdine.bd',
      fullName: "Tariqul Islam (Sultan's Dine)",
      role: 'restaurant_owner',
      storeType: 'restaurant',
    };
  }
  if (normalized === 'shop_partner') {
    return {
      uid: 'owner-shop-meenabazar-bashundhara',
      email: 'shop.partner@foodora.bd',
      fullName: 'Meena Bazar (Demo Shop Partner)',
      role: 'restaurant_owner',
      storeType: 'shop',
    };
  }
  if (normalized === 'rider') {
    return {
      uid: 'demo-rider-uid',
      email: 'rider@foodora.bd',
      fullName: 'Kamrul Hasan',
      role: 'rider',
    };
  }
  return null;
}
