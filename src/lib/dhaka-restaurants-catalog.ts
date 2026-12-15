import { validateContactPhone } from './order-security.ts';

export interface CuratedMenuItemSeed {
  name: string;
  nameBn: string;
  category: string;
  price: number;
  basePrice?: number;
  description: string;
  imageUrl: string;
}

export interface CuratedDhakaRestaurant {
  slug: string;
  name: string;
  nameBn: string;
  cuisine: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  email: string;
  sourceWebsiteUrl?: string;
  pricingMode?: 'commission_deduct' | 'affiliate_markup';
  deliveryMode?: 'platform' | 'restaurant' | 'third_party';
  commissionRate?: string;
  description: string;
  coverUrl: string;
  deliveryTimeMin: number;
  deliveryFee: number;
  minOrder: number;
  priceTier: string;
  openingHours: string;
  isSponsored: boolean;
  starterItems: CuratedMenuItemSeed[];
}

export interface CustomRestaurantImportItem {
  name: string;
  nameBn: string;
  area: string;
  cuisine: string;
  address: string;
  phone: string;
  deliveryFee: number;
  minOrder: number;
  coverUrl: string;
}

const IMG_BIRIYANI = '/src/assets/images/food_kacchi_biriyani_1794831373742.jpg';
const IMG_BURGER = '/src/assets/images/food_gourmet_burger_1794831375029.jpg';
const IMG_PIZZA = '/src/assets/images/food_artisan_pizza_1794831375026.jpg';
const IMG_ASIAN = '/src/assets/images/food_asian_momos_1794831375934.jpg';
const IMG_DESSERT = '/src/assets/images/food_cafe_dessert_1794831375892.jpg';
const IMG_BANGLA = '/src/assets/images/food_bangla_platter_1794831377030.jpg';
const IMG_KABAB = '/src/assets/images/food_tandoori_kabab_1794831377175.jpg';

export function getDefaultCoverForCuisine(cuisine: string): string {
  const c = cuisine.toLowerCase();
  if (c.includes('biriyani') || c.includes('tehari')) return IMG_BIRIYANI;
  if (c.includes('burger') || c.includes('chicken')) return IMG_BURGER;
  if (c.includes('pizza')) return IMG_PIZZA;
  if (c.includes('chinese') || c.includes('momo') || c.includes('japanese') || c.includes('asian')) {
    return IMG_ASIAN;
  }
  if (c.includes('coffee') || c.includes('bakery') || c.includes('dessert') || c.includes('drink')) {
    return IMG_DESSERT;
  }
  if (c.includes('kabab') || c.includes('grill') || c.includes('bbq')) return IMG_KABAB;
  return IMG_BANGLA;
}

export const DHAKA_BEST_RESTAURANTS: CuratedDhakaRestaurant[] = [
  {
    slug: 'kacchi-bhai-banani',
    name: 'Kacchi Bhai — Banani',
    nameBn: 'কাচ্চি ভাই — বনানী',
    cuisine: 'Biriyani',
    area: 'Banani',
    address: 'House 58, Road 11, Block F, Banani, Dhaka 1213',
    lat: 23.7931,
    lng: 90.4052,
    phone: '+8801712345602',
    email: 'banani@kacchibhai.bd',
    sourceWebsiteUrl: 'https://kacchibhai.com',
    pricingMode: 'affiliate_markup',
    deliveryMode: 'restaurant',
    commissionRate: '15.00',
    description: 'Dhaka’s famous Basmati Mutton Kacchi, Khadok Platters, Shahi Morog Polao, and Borhani delivered directly by Kacchi Bhai fleet.',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 25,
    deliveryFee: 45,
    minOrder: 200,
    priceTier: '৳৳৳',
    openingHours: '12:00 PM - 11:30 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Basmati Mutton Kacchi (Half)',
        nameBn: 'বাসমতি খাসির কাচ্চি (হাফ)',
        category: 'Biriyani',
        basePrice: 300,
        price: 345,
        description: 'Aromatic basmati kacchi biriyani slow-cooked with tender mutton and aloo.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Kacchi Khadok Platter (with Borhani & Firni)',
        nameBn: 'কাচ্চি খাদক প্ল্যাটার (বোরহানি ও ফিরনিসহ)',
        category: 'Biriyani',
        basePrice: 440,
        price: 506,
        description: 'Complete signature feast box with borhani and creamy firni.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Shahi Morog Polao (Special)',
        nameBn: 'শাহী মোরগ পোলাও (স্পেশাল)',
        category: 'Biriyani',
        basePrice: 270,
        price: 311,
        description: 'Chinigura ghee polao paired with spiced Dhaka chicken roast.',
        imageUrl: IMG_BIRIYANI,
      },
    ],
  },
  {
    slug: 'kacchi-bhai-dhanmondi',
    name: 'Kacchi Bhai — Dhanmondi',
    nameBn: 'কাচ্চি ভাই — ধানমন্ডি',
    cuisine: 'Biriyani',
    area: 'Dhanmondi 27',
    address: 'House 749, Satmasjid Road, Dhanmondi, Dhaka 1209',
    lat: 23.7466,
    lng: 90.3728,
    phone: '+8801711880120',
    email: 'dhanmondi@kacchibhai.bd',
    sourceWebsiteUrl: 'https://kacchibhai.com',
    pricingMode: 'affiliate_markup',
    deliveryMode: 'restaurant',
    commissionRate: '15.00',
    description: 'Dhanmondi flagship branch serving hot Basmati Mutton Kacchi, Beef Jali Kabab, and chilled Borhani.',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 25,
    deliveryFee: 45,
    minOrder: 200,
    priceTier: '৳৳৳',
    openingHours: '12:00 PM - 11:30 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Basmati Mutton Kacchi (Full)',
        nameBn: 'বাসমতি খাসির কাচ্চি (ফুল)',
        category: 'Biriyani',
        basePrice: 540,
        price: 621,
        description: 'Full portion traditional mutton basmati kacchi biriyani.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Beef Jali Kabab & Badam Sharbat',
        nameBn: 'বিফ জালি কাবাব ও বাদাম শরবত',
        category: 'Kabab',
        basePrice: 180,
        price: 207,
        description: 'Spiced crisp jali kabab served with chilled pistachio almond drink.',
        imageUrl: IMG_KABAB,
      },
    ],
  },
  {
    slug: 'sultans-dine-gulshan',
    name: "Sultan's Dine — Gulshan",
    nameBn: 'সুলতানস ডাইন — গুলশান',
    cuisine: 'Biriyani',
    area: 'Gulshan 2',
    address: 'Plot 14, Road 103, Gulshan 2, Dhaka 1212',
    lat: 23.7962,
    lng: 90.4158,
    phone: '+8801712345601',
    email: 'gulshan@sultansdine.bd',
    sourceWebsiteUrl: 'https://sultansdinebd.com',
    pricingMode: 'affiliate_markup',
    deliveryMode: 'restaurant',
    commissionRate: '15.00',
    description: 'Authentic Old Dhaka style Mutton Kacchi Biriyani cooked in copper handis with saffron and aromatic spices.',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 25,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳৳',
    openingHours: '11:30 AM - 11:00 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Kacchi Biryani (1 Person)',
        nameBn: 'সুলতানস ডাইন খাসির কাচ্চি',
        category: 'Biriyani',
        basePrice: 299,
        price: 344,
        description: 'Slow-cooked mutton kacchi biriyani with basmati rice & spices.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Sultan Shahi Borhani (250ml)',
        nameBn: 'সুলতান শাহী বোরহানি',
        category: 'Coffee & Drinks',
        basePrice: 75,
        price: 86,
        description: 'Refreshing spiced mint yogurt drink.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
  {
    slug: 'star-kabab-dhanmondi',
    name: 'Star Kabab & Restaurant — Dhanmondi',
    nameBn: 'স্টার কাবাব অ্যান্ড রেস্টুরেন্ট — ধানমন্ডি',
    cuisine: 'Kabab',
    area: 'Dhanmondi 27',
    address: 'House 15, Road 2, Dhanmondi, Dhaka 1205',
    lat: 23.7412,
    lng: 90.3822,
    phone: '+8801711880121',
    email: 'dhanmondi@starkabab.bd',
    sourceWebsiteUrl: 'https://starkabab.com.bd',
    pricingMode: 'affiliate_markup',
    deliveryMode: 'restaurant',
    commissionRate: '15.00',
    description: 'Classic Dhaka dining landmark known for mutton leg roast, beef glassi, kacchi, and faluda.',
    coverUrl: IMG_KABAB,
    deliveryTimeMin: 28,
    deliveryFee: 49,
    minOrder: 200,
    priceTier: '৳৳',
    openingHours: '07:00 AM - 11:30 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Star Special Mutton Leg Roast & Naan',
        nameBn: 'স্টার স্পেশাল মাটন লেগ রোস্ট ও নান',
        category: 'Kabab',
        basePrice: 460,
        price: 529,
        description: 'Tender spiced mutton leg roast served with butter naan.',
        imageUrl: IMG_KABAB,
      },
      {
        name: 'Star Special Khashir Glassi',
        nameBn: 'স্টার স্পেশাল খাসির গ্লাসি',
        category: 'Bangladeshi',
        basePrice: 360,
        price: 414,
        description: 'Rich Mughlai mutton curry cooked in clarified butter.',
        imageUrl: IMG_BANGLA,
      },
    ],
  },
  {
    slug: 'haji-biriyani-chawkbazar',
    name: 'Haji Biriyani — Old Dhaka',
    nameBn: 'হাজী বিরিয়ানি — পুরান ঢাকা',
    cuisine: 'Biriyani',
    area: 'Chawkbazar',
    address: '70 Kazi Alauddin Road, Nazira Bazar, Old Dhaka',
    lat: 23.7196,
    lng: 90.4024,
    phone: '+8801711880101',
    email: 'hajibiryani@foodora.bd',
    description: 'Iconic Old Dhaka mustard-oil mutton kacchi and chevon biriyani heritage kitchen since 1939.',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 35,
    deliveryFee: 55,
    minOrder: 240,
    priceTier: '৳৳',
    openingHours: '12:00 PM - 11:30 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Original Haji Mutton Biriyani',
        nameBn: 'ঐতিহ্যবাহী হাজী খাসির বিরিয়ানি',
        category: 'Biriyani',
        price: 260,
        description: 'Classic Old Dhaka mustard-oil mutton biriyani packed hot.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Chilled Shahi Borhani (250ml)',
        nameBn: 'ঠান্ডা শাহী বোরহানি',
        category: 'Coffee & Drinks',
        price: 70,
        description: 'Mint and spiced yogurt digestive drink.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
  {
    slug: 'nanna-biriyani-lalbagh',
    name: 'Nanna Biriyani — Lalbagh',
    nameBn: 'নান্না বিরিয়ানি — লালবাগ',
    cuisine: 'Biriyani',
    area: 'Lalbagh',
    address: 'Becharam Deuri, Near Tara Masjid, Lalbagh, Dhaka',
    lat: 23.7191,
    lng: 90.3886,
    phone: '+8801711880102',
    email: 'nanna@foodora.bd',
    description: 'Famous for aromatic Old Dhaka Shahi Morog Polao, roast chicken, and kacchi platters.',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 35,
    deliveryFee: 55,
    minOrder: 220,
    priceTier: '৳৳',
    openingHours: '11:30 AM - 11:00 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Nanna Special Shahi Morog Polao',
        nameBn: 'নান্নার স্পেশাল শাহী মোরগ পোলাও',
        category: 'Biriyani',
        price: 240,
        description: 'Signature ghee-cooked chinigura polao with spiced chicken roast.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Beef Jali Kabab (2 pcs)',
        nameBn: 'গরুর জালি কাবাব (২ পিস)',
        category: 'Kabab',
        price: 130,
        description: 'Crisp egg-crusted minced beef kababs.',
        imageUrl: IMG_KABAB,
      },
    ],
  },
  {
    slug: 'fakruddin-biriyani-bailey-road',
    name: 'Fakruddin Biriyani — Bailey Road',
    nameBn: 'ফখরুদ্দিন বিরিয়ানি — বেইলি রোড',
    cuisine: 'Biriyani',
    area: 'Malibagh',
    address: 'Bailey Road Gourmet Strip, Ramna, Dhaka 1000',
    lat: 23.7418,
    lng: 90.4106,
    phone: '+8801711880103',
    email: 'fakruddin@foodora.bd',
    description: 'Legendary Dhaka kacchi biriyani, shahi borhani, and traditional festive feast dishes.',
    coverUrl: IMG_BIRIYANI,
    deliveryTimeMin: 30,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳',
    openingHours: '11:00 AM - 11:30 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Fakruddin Mutton Kacchi Full',
        nameBn: 'ফখরুদ্দিন খাসির কাচ্চি ফুল',
        category: 'Biriyani',
        price: 420,
        description: 'Basmati kacchi biriyani with tender mutton, potato, and plum.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Badam Sharbat & Shahi Firni',
        nameBn: 'বাদাম শরবত ও শাহী ফিরনি',
        category: 'Bakery & Cakes',
        price: 150,
        description: 'Classic pistachio almond milk drink paired with creamy firni.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
  {
    slug: 'beauty-lassi-old-dhaka',
    name: 'Beauty Lassi & Faluda — Old Dhaka',
    nameBn: 'বিউটি লাচ্ছি ও ফালুদা — পুরান ঢাকা',
    cuisine: 'Coffee & Drinks',
    area: 'Bangshal',
    address: '30A Johnson Road, Ray Saheb Bazar, Old Dhaka',
    lat: 23.7114,
    lng: 90.4107,
    phone: '+8801711880104',
    email: 'beautylassi@foodora.bd',
    description: 'Centuries-famous Old Dhaka sweet yogurt lassi, royal faluda, and lemon sharbat.',
    coverUrl: IMG_DESSERT,
    deliveryTimeMin: 30,
    deliveryFee: 45,
    minOrder: 150,
    priceTier: '৳',
    openingHours: '10:00 AM - 11:30 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Beauty Special Shahi Lassi',
        nameBn: 'বিউটি স্পেশাল শাহী লাচ্ছি',
        category: 'Coffee & Drinks',
        price: 110,
        description: 'Rich Old Dhaka sweet curd lassi served chilled.',
        imageUrl: IMG_DESSERT,
      },
      {
        name: 'Royal Milk Faluda Bowl',
        nameBn: 'রয়্যাল মিল্ক ফালুদা',
        category: 'Bakery & Cakes',
        price: 160,
        description: 'Layered vermicelli, basil seeds, jelly, and ice cream.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
  {
    slug: 'chillox-dhanmondi',
    name: 'Chillox — Dhanmondi',
    nameBn: 'চিলক্স — ধানমন্ডি',
    cuisine: 'Burger',
    area: 'Dhanmondi 27',
    address: 'House 42, Satmasjid Road, Dhanmondi, Dhaka 1209',
    lat: 23.7495,
    lng: 90.3712,
    phone: '+8801711880105',
    email: 'chillox@foodora.bd',
    description: 'Dhaka’s favorite juicy gourmet beef & naga chicken burgers with signature sauces.',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 25,
    deliveryFee: 45,
    minOrder: 200,
    priceTier: '৳৳',
    openingHours: '12:00 PM - 11:45 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Beef Cheese Overload Burger',
        nameBn: 'বিফ চিজ ওভারলোড বার্গার',
        category: 'Burger',
        price: 310,
        description: 'Flame-grilled beef patty with melted cheddar and house mayo.',
        imageUrl: IMG_BURGER,
      },
      {
        name: 'Naga Drums (4 pcs)',
        nameBn: 'নাগা ড্রামস (৪ পিস)',
        category: 'Burger',
        price: 250,
        description: 'Crispy fried chicken wings glazed in fiery naga sauce.',
        imageUrl: IMG_BURGER,
      },
    ],
  },
  {
    slug: 'madchef-banani',
    name: 'Madchef — Banani',
    nameBn: 'ম্যাডশেফ — বনানী',
    cuisine: 'Burger',
    area: 'Banani',
    address: 'Road 11, Block F, Banani, Dhaka 1213',
    lat: 23.7916,
    lng: 90.4055,
    phone: '+8801711880106',
    email: 'madchef@foodora.bd',
    description: 'Home of the Madame Lucy stuffed burger, smoky BBQ burgers, and loaded fries.',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 25,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳',
    openingHours: '12:00 PM - 11:30 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Madame Lucy Stuffed Burger',
        nameBn: 'ম্যাডাম লুসি স্টাফড বার্গার',
        category: 'Burger',
        price: 380,
        description: 'Cheese-stuffed beef patty with caramelized onions.',
        imageUrl: IMG_BURGER,
      },
      {
        name: 'Loaded Beef Nacho Fries',
        nameBn: 'লোডেড বিফ নাচো ফ্রাইস',
        category: 'Burger',
        price: 260,
        description: 'Crispy fries topped with beef chili, jalapeño, and cheese sauce.',
        imageUrl: IMG_BURGER,
      },
    ],
  },
  {
    slug: 'pizzaburg-dhanmondi',
    name: 'Pizzaburg — Dhanmondi',
    nameBn: 'পিজ্জাবার্গ — ধানমন্ডি',
    cuisine: 'Pizza',
    area: 'Satmasjid Road',
    address: '749 Satmasjid Road, Dhanmondi, Dhaka 1209',
    lat: 23.7438,
    lng: 90.3739,
    phone: '+8801711880107',
    email: 'pizzaburg@foodora.bd',
    description: 'Popular Dhaka wood-style loaded cheese pizzas, calzones, and garlic sides.',
    coverUrl: IMG_PIZZA,
    deliveryTimeMin: 30,
    deliveryFee: 49,
    minOrder: 250,
    priceTier: '৳৳',
    openingHours: '11:30 AM - 11:30 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Tender Beef Sausage Pizza (10")',
        nameBn: 'টেন্ডার বিফ সসেজ পিজ্জা (১০ ইঞ্চি)',
        category: 'Pizza',
        price: 540,
        description: 'Loaded mozzarella with smoky beef slices and oregano.',
        imageUrl: IMG_PIZZA,
      },
      {
        name: 'Cheesy Garlic Bread (6 pcs)',
        nameBn: 'চিজি গার্লিক ব্রেড',
        category: 'Pizza',
        price: 190,
        description: 'Baked garlic baguette slices topped with melted cheese.',
        imageUrl: IMG_PIZZA,
      },
    ],
  },
  {
    slug: 'bfc-uttara',
    name: 'BFC (Best Fried Chicken) — Uttara',
    nameBn: 'বিএফসি (বেস্ট ফ্রাইড চিকেন) — উত্তরা',
    cuisine: 'Burger',
    area: 'Uttara Sector 7',
    address: 'Sonargaon Janapath Road, Sector 7, Uttara, Dhaka 1230',
    lat: 23.8691,
    lng: 90.3982,
    phone: '+8801711880108',
    email: 'bfc@foodora.bd',
    description: 'Bangladesh’s beloved crispy golden fried chicken, zinger burgers, and family buckets.',
    coverUrl: IMG_BURGER,
    deliveryTimeMin: 25,
    deliveryFee: 45,
    minOrder: 180,
    priceTier: '৳',
    openingHours: '11:00 AM - 11:00 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Crispy Fried Chicken (4 pcs)',
        nameBn: 'ক্রিস্পি ফ্রাইড চিকেন (৪ পিস)',
        category: 'Burger',
        price: 490,
        description: 'Signature crunchy golden fried chicken with coleslaw and bun.',
        imageUrl: IMG_BURGER,
      },
      {
        name: 'BFC Spicy Chicken Burger',
        nameBn: 'বিএফসি স্পাইসি চিকেন বার্গার',
        category: 'Burger',
        price: 230,
        description: 'Crispy fillet with spicy mayo and iceberg lettuce.',
        imageUrl: IMG_BURGER,
      },
    ],
  },
  {
    slug: 'handi-dhanmondi',
    name: 'Handi Indian Bistro — Dhanmondi',
    nameBn: 'হান্ডি ইন্ডিয়ান বিস্ত্রো — ধানমন্ডি',
    cuisine: 'Bangladeshi',
    area: 'Dhanmondi 27',
    address: 'House 31, Road 27, Dhanmondi, Dhaka 1209',
    lat: 23.7518,
    lng: 90.3762,
    phone: '+8801711880109',
    email: 'handi@foodora.bd',
    description: 'Authentic Hyderabadi dum biriyani, butter chicken, and handi Mughlai curries.',
    coverUrl: IMG_BANGLA,
    deliveryTimeMin: 35,
    deliveryFee: 55,
    minOrder: 300,
    priceTier: '৳৳৳',
    openingHours: '12:00 PM - 11:00 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Hyderabadi Chicken Dum Biriyani',
        nameBn: 'হায়দ্রাবাদি চিকেন দম বিরিয়ানি',
        category: 'Biriyani',
        price: 460,
        description: 'Slow-cooked saffron basmati rice sealed in clay pot.',
        imageUrl: IMG_BIRIYANI,
      },
      {
        name: 'Murgh Makhani & Garlic Naan',
        nameBn: 'বাটার চিকেন ও গার্লিক নান',
        category: 'Bangladeshi',
        price: 490,
        description: 'Creamy tomato butter chicken served with tandoori naan.',
        imageUrl: IMG_BANGLA,
      },
    ],
  },
  {
    slug: 'sajna-banani',
    name: 'Sajna Restaurant — Banani',
    nameBn: 'সাজনা রেস্টুরেন্ট — বনানী',
    cuisine: 'Kabab',
    area: 'Banani',
    address: 'House 14, Road 11, Banani, Dhaka 1213',
    lat: 23.7929,
    lng: 90.4048,
    phone: '+8801711880110',
    email: 'sajna@foodora.bd',
    description: 'Fine Mughlai & North Indian tandoori grills, seekh kababs, and mutton roghan josh.',
    coverUrl: IMG_KABAB,
    deliveryTimeMin: 30,
    deliveryFee: 50,
    minOrder: 350,
    priceTier: '৳৳৳',
    openingHours: '12:00 PM - 11:30 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Sajna Mixed Tandoori Platter',
        nameBn: 'সাজনা মিক্সড তন্দুরি প্ল্যাটার',
        category: 'Kabab',
        price: 780,
        description: 'Chicken tikka, reshmi kabab, and mutton seekh with mint chutney.',
        imageUrl: IMG_KABAB,
      },
      {
        name: 'Kashmiri Mutton Roghan Josh',
        nameBn: 'কাশ্মীরি মাটন রোগান জোশ',
        category: 'Bangladeshi',
        price: 620,
        description: 'Slow-braised tender lamb curry with aromatic spices.',
        imageUrl: IMG_BANGLA,
      },
    ],
  },
  {
    slug: 'bbq-tonight-dhanmondi',
    name: 'Bar-B-Q Tonight — Dhanmondi',
    nameBn: 'বার-বি-কিউ টুনাইট — ধানমন্ডি',
    cuisine: 'Kabab',
    area: 'Dhanmondi 27',
    address: 'House 749, Satmasjid Road, Dhanmondi, Dhaka 1209',
    lat: 23.7452,
    lng: 90.3731,
    phone: '+8801711880111',
    email: 'bbqtonight@foodora.bd',
    description: 'Charcoal-grilled mutton ribs, chicken malai boti, peshwari chapli, and fresh naan.',
    coverUrl: IMG_KABAB,
    deliveryTimeMin: 30,
    deliveryFee: 50,
    minOrder: 320,
    priceTier: '৳৳৳',
    openingHours: '12:30 PM - 11:45 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Grilled Mutton Ribs & Naan',
        nameBn: 'গ্রিলড মাটন রিবস ও নান',
        category: 'Kabab',
        price: 740,
        description: 'Charcoal-roasted tender mutton chops with garlic naan.',
        imageUrl: IMG_KABAB,
      },
      {
        name: 'Chicken Malai Boti Skewers',
        nameBn: 'চিকেন মালাই বোটি',
        category: 'Kabab',
        price: 420,
        description: 'Cream-marinated boneless chicken grilled over charcoal.',
        imageUrl: IMG_KABAB,
      },
    ],
  },
  {
    slug: 'nirob-hotel-old-dhaka',
    name: 'Nirob Hotel — Old Dhaka',
    nameBn: 'নীরব হোটেল — নাজিমুদ্দিন রোড',
    cuisine: 'Bangladeshi',
    area: 'Chawkbazar',
    address: '113 Nazimuddin Road, Old Dhaka',
    lat: 23.7239,
    lng: 90.4009,
    phone: '+8801711880112',
    email: 'nirobhotel@foodora.bd',
    description: 'Beloved traditional Bengali dining hall famous for 12+ bhorta varieties, brain fry, and deshi curry.',
    coverUrl: IMG_BANGLA,
    deliveryTimeMin: 35,
    deliveryFee: 55,
    minOrder: 180,
    priceTier: '৳',
    openingHours: '11:00 AM - 11:00 PM',
    isSponsored: false,
    starterItems: [
      {
        name: '6-Bhorta & Steamed Rice Platter',
        nameBn: '৬ ভর্তা ও সাদা ভাত প্ল্যাটার',
        category: 'Bangladeshi',
        price: 220,
        description: 'Aloo, shutki, beguns, tomato, dal, and fish bhorta with warm rice.',
        imageUrl: IMG_BANGLA,
      },
      {
        name: 'Old Dhaka Beef Kalabhuna',
        nameBn: 'পুরান ঢাকার গরুর কালা ভুনা',
        category: 'Bangladeshi',
        price: 340,
        description: 'Slow-darkened spicy caramelized beef curry.',
        imageUrl: IMG_BANGLA,
      },
    ],
  },
  {
    slug: 'izumi-gulshan-2',
    name: 'Izumi — Gulshan 2',
    nameBn: 'ইজুমি — গুলশান ২',
    cuisine: 'Chinese & Momos',
    area: 'Gulshan 2',
    address: 'House 24C, Road 113, Gulshan 2, Dhaka 1212',
    lat: 23.7918,
    lng: 90.4184,
    phone: '+8801711880113',
    email: 'izumi@foodora.bd',
    description: 'Premier Japanese dining in Gulshan featuring ramen bowls, bento platters, and crispy tempura.',
    coverUrl: IMG_ASIAN,
    deliveryTimeMin: 35,
    deliveryFee: 60,
    minOrder: 500,
    priceTier: '৳৳৳',
    openingHours: '12:00 PM - 10:30 PM',
    isSponsored: true,
    starterItems: [
      {
        name: 'Chef Special Chicken Ramen',
        nameBn: 'শেফ স্পেশাল চিকেন রামেন',
        category: 'Chinese & Momos',
        price: 790,
        description: 'Rich slow-simmered broth with ajitama egg, nori, and roasted chicken.',
        imageUrl: IMG_ASIAN,
      },
      {
        name: 'Crispy Prawn Tempura Bento',
        nameBn: 'ক্রিস্পি প্রন টেম্পুরা বেন্টো',
        category: 'Chinese & Momos',
        price: 890,
        description: 'Lightly battered tiger prawns with steamed Japanese rice and pickles.',
        imageUrl: IMG_ASIAN,
      },
    ],
  },
  {
    slug: 'kabab-factory-uttara',
    name: 'Kabab Factory — Uttara',
    nameBn: 'কাবাব ফ্যাক্টরি — উত্তরা',
    cuisine: 'Kabab',
    area: 'Uttara Sector 7',
    address: 'Road 7, Sector 7, Uttara, Dhaka 1230',
    lat: 23.8673,
    lng: 90.3997,
    phone: '+8801711880114',
    email: 'kababfactory@foodora.bd',
    description: 'Famous Uttara rooftop grill serving chapli kabab, beef boti, and grilled paratha combos.',
    coverUrl: IMG_KABAB,
    deliveryTimeMin: 25,
    deliveryFee: 45,
    minOrder: 220,
    priceTier: '৳৳',
    openingHours: '12:30 PM - 11:45 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Beef Chapli Kabab & Paratha',
        nameBn: 'বিফ চাপলি কাবাব ও পরোটা',
        category: 'Kabab',
        price: 340,
        description: 'Spiced hand-pounded beef chapli with flaky lachha paratha.',
        imageUrl: IMG_KABAB,
      },
      {
        name: 'Smoked Chicken Reshmi Boti',
        nameBn: 'স্মোকড চিকেন রেশমি বোটি',
        category: 'Kabab',
        price: 360,
        description: 'Tender yogurt-marinated charcoal skewers.',
        imageUrl: IMG_KABAB,
      },
    ],
  },
  {
    slug: 'kasturi-garden-motijheel',
    name: 'Kasturi Garden — Motijheel',
    nameBn: 'কস্তুরী গার্ডেন — মতিঝিল',
    cuisine: 'Bangladeshi',
    area: 'Motijheel',
    address: 'Dilkusha Commercial Area, Motijheel, Dhaka 1000',
    lat: 23.7294,
    lng: 90.4191,
    phone: '+8801711880115',
    email: 'kasturi@foodora.bd',
    description: 'Motijheel favorite for authentic Shorshe Ilish, Rupchanda bhuna, and Bengali executive thalis.',
    coverUrl: IMG_BANGLA,
    deliveryTimeMin: 30,
    deliveryFee: 49,
    minOrder: 200,
    priceTier: '৳৳',
    openingHours: '11:00 AM - 10:30 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Padma Shorshe Ilish Meal',
        nameBn: 'পদ্মার সরষে ইলিশ মিল',
        category: 'Bangladeshi',
        price: 450,
        description: 'Mustard-cooked hilsa fillet with fragrant steamed rice and dal.',
        imageUrl: IMG_BANGLA,
      },
      {
        name: 'Deshi Duck Roast & Khichuri',
        nameBn: 'দেশি হাঁসের রোস্ট ও ভুনা খিচুড়ি',
        category: 'Bangladeshi',
        price: 390,
        description: 'Slow-cooked traditional duck curry over spiced moong dal khichuri.',
        imageUrl: IMG_BANGLA,
      },
    ],
  },
  {
    slug: 'crimson-cup-banani',
    name: 'Crimson Cup — Banani',
    nameBn: 'ক্রিমসন কাপ — বনানী',
    cuisine: 'Coffee & Drinks',
    area: 'Banani',
    address: 'House 42, Road 11, Banani, Dhaka 1213',
    lat: 23.7921,
    lng: 90.4051,
    phone: '+8801711880116',
    email: 'crimsoncup@foodora.bd',
    description: 'Handcrafted espresso, iced caramel mochas, brownies, and Banani cafe snacks.',
    coverUrl: IMG_DESSERT,
    deliveryTimeMin: 20,
    deliveryFee: 39,
    minOrder: 180,
    priceTier: '৳৳',
    openingHours: '09:00 AM - 11:30 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Iced White Chocolate Mocha',
        nameBn: 'আইসড হোয়াইট চকলেট মোকা',
        category: 'Coffee & Drinks',
        price: 290,
        description: 'Double espresso shaken with white chocolate and cold milk.',
        imageUrl: IMG_DESSERT,
      },
      {
        name: 'Warm Chocolate Fudge Brownie',
        nameBn: 'চকলেট ফাজ ব্রাউনি',
        category: 'Bakery & Cakes',
        price: 220,
        description: 'Rich baked brownie topped with dark cocoa drizzle.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
  {
    slug: 'tabaq-coffee-bashundhara',
    name: 'Tabaq Coffee — Bashundhara',
    nameBn: 'তাবাক কফি — বসুন্ধরা',
    cuisine: 'Coffee & Drinks',
    area: 'Bashundhara R/A',
    address: 'Block A, Bashundhara Main Road, Dhaka 1229',
    lat: 23.8135,
    lng: 90.4272,
    phone: '+8801711880117',
    email: 'tabaq@foodora.bd',
    description: 'Specialty Dhaka cafe serving Spanish lattes, croissants, and baked cheesecakes.',
    coverUrl: IMG_DESSERT,
    deliveryTimeMin: 22,
    deliveryFee: 45,
    minOrder: 200,
    priceTier: '৳৳',
    openingHours: '08:30 AM - 11:30 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Signature Iced Spanish Latte',
        nameBn: 'সিগনেচার স্প্যানিশ লাতে',
        category: 'Coffee & Drinks',
        price: 310,
        description: 'Sweet condensed milk espresso served over crystal ice.',
        imageUrl: IMG_DESSERT,
      },
      {
        name: 'San Sebastian Basque Cheesecake',
        nameBn: 'সান সেবাস্টিয়ান চিজকেক',
        category: 'Bakery & Cakes',
        price: 390,
        description: 'Creamy caramelized crust baked cheesecake slice.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
  {
    slug: 'peyala-cafe-gulshan',
    name: 'Peyala Cafe — Gulshan 1',
    nameBn: 'পেয়ালা ক্যাফে — গুলশান ১',
    cuisine: 'Bakery & Cakes',
    area: 'Gulshan 1',
    address: 'Gulshan Avenue, Gulshan 1, Dhaka 1212',
    lat: 23.7805,
    lng: 90.4167,
    phone: '+8801711880118',
    email: 'peyala@foodora.bd',
    description: 'Fresh gourmet sandwiches, peri-peri wraps, salads, and specialty teas in Gulshan.',
    coverUrl: IMG_DESSERT,
    deliveryTimeMin: 22,
    deliveryFee: 45,
    minOrder: 220,
    priceTier: '৳৳',
    openingHours: '09:00 AM - 11:00 PM',
    isSponsored: false,
    starterItems: [
      {
        name: 'Peri-Peri Grilled Chicken Sandwich',
        nameBn: 'পেরি-পেরি চিকেন স্যান্ডউইচ',
        category: 'Bakery & Cakes',
        price: 360,
        description: 'Toasted artisan focaccia with spiced grilled chicken and herb aioli.',
        imageUrl: IMG_BURGER,
      },
      {
        name: 'Belgian Waffle & Strawberry',
        nameBn: 'বেলজিয়ান ওয়াফল ও স্ট্রবেরি',
        category: 'Bakery & Cakes',
        price: 290,
        description: 'Crisp warm waffle served with whipped cream and berry compote.',
        imageUrl: IMG_DESSERT,
      },
    ],
  },
];

export function normalizeRestaurantLookupName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[—–\-|,/()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isCuratedRestaurantAlreadyAdded(
  curated: Pick<CuratedDhakaRestaurant, 'slug' | 'name'>,
  existing: Array<{ slug?: string | null; name?: string | null }>
): boolean {
  const targetSlug = curated.slug.toLowerCase().trim();
  const targetName = normalizeRestaurantLookupName(curated.name);
  const shortBrand = targetName.split(' ').slice(0, 2).join(' ');
  return existing.some((r) => {
    const slug = (r.slug || '').toLowerCase().trim();
    if (slug && (slug === targetSlug || slug.startsWith(`${targetSlug}-`))) {
      return true;
    }
    const norm = normalizeRestaurantLookupName(r.name || '');
    if (!norm) return false;
    return norm === targetName || (shortBrand.length >= 6 && norm === shortBrand);
  });
}

export function parseBulkRestaurantsInput(rawText: string): {
  validItems: CustomRestaurantImportItem[];
  errors: string[];
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      validItems: [],
      errors: ['Please paste one or more restaurants in pipe format or JSON array.'],
    };
  }

  const validItems: CustomRestaurantImportItem[] = [];
  const errors: string[] = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      list.forEach((entry: any, idx: number) => {
        const name = String(entry?.name || '').trim();
        const area = String(entry?.area || 'Gulshan 2').trim();
        const cuisine = String(entry?.cuisine || 'Bangladeshi').trim();
        const address = String(entry?.address || `${area}, Dhaka`).trim();
        const rawPhone = String(entry?.phone || '+8801711880200').trim();
        const phoneCheck = validateContactPhone(rawPhone);
        if (name.length < 2) {
          errors.push(`Item #${idx + 1}: Restaurant name must be at least 2 characters.`);
          return;
        }
        if (phoneCheck.valid === false) {
          errors.push(`Item #${idx + 1} (${name}): ${phoneCheck.reason}`);
          return;
        }
        validItems.push({
          name,
          nameBn: String(entry?.nameBn || name).trim(),
          area,
          cuisine,
          address: address.length >= 3 ? address : `${area}, Dhaka`,
          phone: phoneCheck.normalized,
          deliveryFee: Math.max(0, Math.min(500, Math.round(Number(entry?.deliveryFee) || 49))),
          minOrder: Math.max(0, Math.min(10000, Math.round(Number(entry?.minOrder) || 180))),
          coverUrl: String(entry?.coverUrl || '').trim() || getDefaultCoverForCuisine(cuisine),
        });
      });
      return { validItems, errors };
    } catch {
      return {
        validItems: [],
        errors: ['Invalid JSON syntax. Check brackets and quotes, or use "Name | Area | Cuisine | Address | Phone" lines.'],
      };
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  lines.forEach((line, idx) => {
    const parts = line.split('|').map((p) => p.trim());
    const name = parts[0] || '';
    const area = parts[1] || 'Gulshan 2';
    const cuisine = parts[2] || 'Bangladeshi';
    const address = parts[3] || `${area}, Dhaka`;
    const rawPhone = parts[4] || '+8801711880200';
    const deliveryFee = Math.max(0, Math.min(500, Math.round(Number(parts[5]) || 49)));
    const minOrder = Math.max(0, Math.min(10000, Math.round(Number(parts[6]) || 180)));

    if (name.length < 2) {
      errors.push(`Line ${idx + 1}: Restaurant name must be at least 2 characters.`);
      return;
    }
    const phoneCheck = validateContactPhone(rawPhone);
    if (phoneCheck.valid === false) {
      errors.push(`Line ${idx + 1} (${name}): ${phoneCheck.reason}`);
      return;
    }

    validItems.push({
      name,
      nameBn: name,
      area,
      cuisine,
      address: address.length >= 3 ? address : `${area}, Dhaka`,
      phone: phoneCheck.normalized,
      deliveryFee,
      minOrder,
      coverUrl: getDefaultCoverForCuisine(cuisine),
    });
  });

  return { validItems, errors };
}
