import type { Lang } from '../types/marketplace';

export type PartnerGuideRole = 'rider' | 'vendor';
export type GuideLanguageMode = 'both' | 'bn' | 'en';

export interface GuideStepItem {
  id: string;
  stepNumber: string;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  bulletsEn: string[];
  bulletsBn: string[];
  actionTargetTab: string;
  actionLabelEn: string;
  actionLabelBn: string;
}

export interface GuideChecklistItem {
  id: string;
  labelEn: string;
  labelBn: string;
}

export interface GuideVideoMeta {
  youtubeId: string;
  url: string;
  youtubeIdEn?: string;
  urlEn?: string;
  localVideoUrlBn?: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
}

export interface PartnerGuideData {
  role: PartnerGuideRole;
  badgeEn: string;
  badgeBn: string;
  welcomeTitleEn: string;
  welcomeTitleBn: string;
  welcomeSubtitleEn: string;
  welcomeSubtitleBn: string;
  bannerDescEn: string;
  bannerDescBn: string;
  guideVideo?: GuideVideoMeta;
  checklistTitleEn: string;
  checklistTitleBn: string;
  checklist: GuideChecklistItem[];
  steps: GuideStepItem[];
  supportNoteEn: string;
  supportNoteBn: string;
}

export const RIDER_ONBOARDING_GUIDE: PartnerGuideData = {
  role: 'rider',
  badgeEn: 'Rider Operations Manual',
  badgeBn: 'নতুন রাইডার অপারেশন গাইড',
  welcomeTitleEn: 'Welcome to Foodron BD Rider Hub',
  welcomeTitleBn: 'Foodron BD রাইডার হাবে স্বাগতম',
  welcomeSubtitleEn:
    'Follow this step-by-step bilingual guide to get approved faster, share live GPS accurately, handle cash/online split orders, and track your earnings.',
  welcomeSubtitleBn:
    'অ্যাকাউন্ট অনুমোদন, লাইভ GPS শেয়ারিং, ক্যাশ/অনলাইন পেমেন্ট কালেকশন এবং নিয়মিত আয় ও সেটেলমেন্ট সঠিকভাবে পরিচালনা করতে নিচের ধাপগুলো অনুসরণ করুন।',
  bannerDescEn:
    'Your rider account is ready. Review the 5-step Bangla & English Rider User Guide inside your dashboard before starting your first shift.',
  bannerDescBn:
    'আপনার রাইডার অ্যাকাউন্ট তৈরি হয়েছে। প্রথম ডেলিভারি শুরু করার আগে আপনার ড্যাশবোর্ডের বাংলা ও ইংরেজি রাইডার গাইডটি দেখে নিন।',
  guideVideo: {
    youtubeId: 'oSaQaYsBsZ8',
    url: 'https://youtu.be/oSaQaYsBsZ8',
    youtubeIdEn: 'MAkePLzRaow',
    urlEn: 'https://youtu.be/MAkePLzRaow',
    titleEn: 'Cycle Rider Onboarding Video Guide',
    titleBn: 'সাইকেল রাইডার ভিডিও গাইড',
    subtitleEn:
      'Watch how to join Foodron BD with your bicycle, go online, use live GPS, and earn from every delivery.',
    subtitleBn:
      'সাইকেল নিয়ে কীভাবে ফুডরন বিডিতে রাইডার হিসেবে যুক্ত হবেন, আবেদন করবেন ও আয় শুরু করবেন তা ভিডিওতে দেখুন।',
  },
  checklistTitleEn: 'First-Shift Readiness Checklist',
  checklistTitleBn: 'প্রথম শিফট শুরুর পূর্বশর্ত',
  checklist: [
    {
      id: 'rider-check-approval',
      labelEn: 'Confirm your rider status is Approved and verify your assigned delivery zone.',
      labelBn: 'আপনার রাইডার স্ট্যাটাস Approved কিনা এবং নির্ধারিত ডেলিভারি জোন নিশ্চিত করুন।',
    },
    {
      id: 'rider-check-gps',
      labelEn: 'Allow browser/device Location permission before turning on Live GPS.',
      labelBn: 'লাইভ GPS চালু করার আগে মোবাইল বা ব্রাউজারের Location পারমিশন Allow করুন।',
    },
    {
      id: 'rider-check-profile',
      labelEn: 'Verify your mobile number, vehicle type, and NID/BRTA license in Rider Profile.',
      labelBn: 'রাইডার প্রোফাইলে আপনার ফোন নম্বর, গাড়ির ধরন ও NID/ড্রাইভিং লাইসেন্স যাচাই করুন।',
    },
    {
      id: 'rider-check-cash',
      labelEn: 'Keep small change (৳50/৳100 notes) ready for Cash-on-Delivery and split orders.',
      labelBn: 'ক্যাশ-অন-ডেলিভারি অর্ডারের জন্য সাথে পর্যাপ্ত খুচরা টাকা (৳৫০/৳১০০ নোট) রাখুন।',
    },
  ],
  steps: [
    {
      id: 'rider-step-1',
      stepNumber: '01',
      titleEn: 'Account Approval & Designated Zone',
      titleBn: 'অ্যাকাউন্ট অনুমোদন ও নির্ধারিত জোন',
      summaryEn:
        'New rider applications start in Pending review until verified by Admin, then lock to your assigned delivery zone.',
      summaryBn:
        'নতুন আবেদন প্রথমে Pending অবস্থায় থাকে; অ্যাডমিন যাচাই করে Approved করার পর আপনি আপনার নির্ধারিত জোনে ডেলিভারি শুরু করতে পারবেন।',
      bulletsEn: [
        'Check the top verification badge next to your name (Verified / Approved).',
        'Review your designated operating zone card so you stay inside high-demand pickup coverage.',
        'Update your avatar, vehicle type (Motorbike / Bicycle / Scooter), and phone anytime from Rider Profile.',
      ],
      bulletsBn: [
        'ড্যাশবোর্ডের উপরে আপনার নামের পাশে Verified / Approved ব্যাজ নিশ্চিত করুন।',
        'নির্ধারিত অপারেটিং জোন কার্ড দেখে আপনার কাজের এলাকা সম্পর্কে স্পষ্ট ধারণা রাখুন।',
        'প্রয়োজনে Rider Profile ট্যাব থেকে ছবি, ফোন নম্বর ও গাড়ির তথ্য আপডেট করুন।',
      ],
      actionTargetTab: 'profile',
      actionLabelEn: 'Open Rider Profile',
      actionLabelBn: 'রাইডার প্রোফাইল দেখুন',
    },
    {
      id: 'rider-step-2',
      stepNumber: '02',
      titleEn: 'Go Online & Turn On Live GPS',
      titleBn: 'অনলাইন হওয়া ও লাইভ GPS চালু করা',
      summaryEn:
        'Restaurants and dispatch queues only assign orders to riders who are Online with active location coordinates.',
      summaryBn:
        'নতুন অর্ডার অফার পেতে হলে অবশ্যই ড্যাশবোর্ড থেকে অনলাইন মোড এবং লাইভ GPS লোকেশন চালু রাখতে হবে।',
      bulletsEn: [
        'Click "Offline · Go Online" in the top Rider Hub header to become visible for dispatch.',
        'Tap "Start Live GPS" so restaurants and customers see your real-time movement and accurate ETA.',
        'Remember to switch back to Offline when ending your shift or taking a break.',
      ],
      bulletsBn: [
        'ড্যাশবোর্ডের উপরের "অফলাইন · অনলাইন করুন" বাটনে ক্লিক করে ডিউটি শুরু করুন।',
        '"লাইভ GPS চালু করুন" বাটনে চাপ দিন যাতে রেস্টুরেন্ট ও কাস্টমার আপনার লাইভ লোকেশন ও সময় দেখতে পায়।',
        'কাজ শেষে বা বিরতির সময় অফলাইন মোডে ফিরে আসুন।',
      ],
      actionTargetTab: 'map',
      actionLabelEn: 'Open Live GPS & Map',
      actionLabelBn: 'লাইভ GPS ও ম্যাপ খুলুন',
    },
    {
      id: 'rider-step-3',
      stepNumber: '03',
      titleEn: 'Accept Orders & Verify at Pickup',
      titleBn: 'অর্ডার গ্রহণ ও রেস্টুরেন্ট পিকআপ যাচাই',
      summaryEn:
        'Inspect pickup distance, payout, and order items in Active & Dispatch before accepting, then confirm pickup at the counter.',
      summaryBn:
        'Active & Dispatch ট্যাব থেকে ডেলিভারির দূরত্ব ও আয় দেখে অর্ডার গ্রহণ করুন এবং রেস্টুরেন্ট থেকে খাবার নেওয়ার সময় অর্ডার নম্বর/বারকোড মিলিয়ে নিন।',
      bulletsEn: [
        'Monitor the Open Dispatch Queue and accept orders promptly to protect your acceptance rating.',
        'Check the Order Number / Barcode at the restaurant kitchen counter before tapping "Picked Up".',
        'Verify drinks, sealed packaging, and special delivery notes before leaving the restaurant.',
      ],
      bulletsBn: [
        'উন্মুক্ত অর্ডার কিউ দেখে দ্রুত অর্ডার গ্রহণ করুন—এতে আপনার পারফরম্যান্স রেটিং ভালো থাকবে।',
        'রেস্টুরেন্ট কাউন্টার থেকে খাবার নেওয়ার সময় অর্ডার নম্বর বা বারকোড মিলিয়ে "Picked Up" চাপুন।',
        'ডেলিভারি ব্যাগে পানীয় ও সিল করা প্যাকেট ঠিক আছে কিনা এবং কাস্টমারের বিশেষ নোট পড়ে রওনা দিন।',
      ],
      actionTargetTab: 'dispatch',
      actionLabelEn: 'Go to Dispatch Queue',
      actionLabelBn: 'অর্ডার ডিসপ্যাচ দেখুন',
    },
    {
      id: 'rider-step-4',
      stepNumber: '04',
      titleEn: 'Navigate, Collect Cash Split & Complete Delivery',
      titleBn: 'রুট নেভিগেশন, ক্যাশ কালেকশন ও ডেলিভারি সম্পন্ন',
      summaryEn:
        'Follow the live map route to the customer pin and collect only the exact "Cash to Collect" amount shown on the order card.',
      summaryBn:
        'ম্যাপের নির্দেশনা অনুযায়ী কাস্টমারের পিন করা ঠিকানায় পৌঁছান এবং অর্ডার কার্ডে উল্লেখিত সঠিক "Cash to Collect" পরিমাণ টাকা বুঝে নিন।',
      bulletsEn: [
        'Some orders are Paid Online for food while only the delivery fee is Cash to Rider — always check the Cash due line.',
        'Call the customer using the one-tap phone link if you need gate or floor directions.',
        'Tap "Mark Delivered" only after handing over the parcel and collecting due cash.',
      ],
      bulletsBn: [
        'অনেক অর্ডারে খাবারের টাকা অনলাইনে পরিশোধ থাকে এবং শুধু ডেলিভারি চার্জ ক্যাশ নিতে হয়—কার্ডের Cash due লাইন ভালো করে দেখুন।',
        'বাসা বা ফ্লোর খুঁজে পেতে সমস্যা হলে অর্ডার কার্ড থেকে সরাসরি কাস্টমারকে কল করুন।',
        'খাবার হস্তান্তর ও প্রাপ্য টাকা বুঝে নেওয়ার পর "Delivered" বাটনে চাপ দিন।',
      ],
      actionTargetTab: 'dispatch',
      actionLabelEn: 'View Active Deliveries',
      actionLabelBn: 'চলমান ডেলিভারি দেখুন',
    },
    {
      id: 'rider-step-5',
      stepNumber: '05',
      titleEn: 'Earnings Wallet, Commission & Rider Jobs',
      titleBn: 'আয়, ওয়ালেট সেটেলমেন্ট ও রাইডার জব বোর্ড',
      summaryEn:
        'Track per-delivery rider earnings, cash collected, and platform commission settlements, or apply for fixed restaurant rider roles.',
      summaryBn:
        'প্রতিটি ডেলিভারির আয়, মোট ক্যাশ কালেকশন ও কমিশন সেটেলমেন্টের হিসাব দেখুন এবং চাইলে রেস্টুরেন্টের স্থায়ী রাইডার জবেও আবেদন করুন।',
      bulletsEn: [
        'Open History & Earnings to verify completed trips, rider payout totals, and any outstanding COD commission.',
        'Settle outstanding commission before reaching the platform limit so your dispatch access stays uninterrupted.',
        'Browse Rider Jobs to apply directly to partner restaurants hiring dedicated monthly or per-order riders.',
      ],
      bulletsBn: [
        'History & Earnings ট্যাবে সম্পন্ন হওয়া প্রতিটি ট্রিপ, মোট আয় ও বকেয়া কমিশনের হিসাব দেখুন।',
        'বকেয়া কমিশন নির্ধারিত সীমায় পৌঁছানোর আগেই পরিশোধ করুন যাতে অর্ডার পাওয়া বন্ধ না হয়।',
        'নিয়মিত মাসিক বা ফিক্সড রেস্টুরেন্ট ডেলিভারির জন্য Rider Jobs ট্যাব থেকে সরাসরি আবেদন করুন।',
      ],
      actionTargetTab: 'earnings',
      actionLabelEn: 'Check Earnings & Wallet',
      actionLabelBn: 'আয় ও ওয়ালেট দেখুন',
    },
  ],
  supportNoteEn:
    'Need urgent dispatch help? Use the Website Live Chat widget at the bottom-right corner or contact Foodron BD WhatsApp Support.',
  supportNoteBn:
    'ডেলিভারি চলাকালীন জরুরি সহায়তা প্রয়োজন হলে নিচের ডানদিকের Live Chat অথবা Foodron BD WhatsApp সাপোর্টে যোগাযোগ করুন।',
};

export const VENDOR_ONBOARDING_GUIDE: PartnerGuideData = {
  role: 'vendor',
  badgeEn: 'Restaurant Partner Manual',
  badgeBn: 'নতুন রেস্টুরেন্ট ওনার গাইড',
  welcomeTitleEn: 'Welcome to Foodron BD Restaurant Partner Hub',
  welcomeTitleBn: 'Foodron BD রেস্টুরেন্ট পার্টনার পোর্টালে স্বাগতম',
  welcomeSubtitleEn:
    'Everything you need after creating your store: publish menu items, accept orders with live alerts, manage delivery fleets, and withdraw earnings.',
  welcomeSubtitleBn:
    'রেস্টুরেন্ট অ্যাকাউন্ট খোলার পর মেনু আপলোড, লাইভ অর্ডার গ্রহণ, নিজস্ব/প্ল্যাটফর্ম রাইডার ডিসপ্যাচ এবং পেআউট গ্রহণের সম্পূর্ণ নির্দেশিকা নিচে দেওয়া হলো।',
  bannerDescEn:
    'Your restaurant workspace is ready. Read the 5-step Bangla & English Owner User Guide to upload your menu and start receiving orders.',
  bannerDescBn:
    'আপনার রেস্টুরেন্ট ড্যাশবোর্ড প্রস্তুত। মেনু যোগ করে দ্রুত অর্ডার পেতে বাংলা ও ইংরেজি ওনার ইউজার গাইডটি দেখে নিন।',
  guideVideo: {
    youtubeId: 'tlW_jFTOfUM',
    url: 'https://youtu.be/tlW_jFTOfUM',
    youtubeIdEn: '5yMB3DIEaxE',
    urlEn: 'https://youtu.be/5yMB3DIEaxE',
    titleEn: 'Restaurant Partner Video Guide',
    titleBn: 'রেস্টুরেন্ট পার্টনার ভিডিও গাইড',
    subtitleEn:
      'Watch how to register your restaurant, manage menus & live orders, collect payments, and grow your food business.',
    subtitleBn:
      'কীভাবে রেস্টুরেন্ট পার্টনার হয়ে মেনু সাজাবেন, অর্ডার গ্রহণ করবেন ও পেমেন্ট নেবেন তা ভিডিওতে দেখুন।',
  },
  checklistTitleEn: 'Store Launch Checklist',
  checklistTitleBn: 'স্টোর চালু করার জরুরি চেকলিস্ট',
  checklist: [
    {
      id: 'vendor-check-status',
      labelEn: 'Check your store status badge (Approved / Pending) and confirm Open status in Store Settings.',
      labelBn: 'আপনার স্টোর স্ট্যাটাস (Approved / Pending) এবং স্টোর Open কিনা যাচাই করুন।',
    },
    {
      id: 'vendor-check-menu',
      labelEn: 'Add at least 3–5 popular menu items with clear food photos, prices, and stock status.',
      labelBn: 'ক্লিয়ার খাবারের ছবি, সঠিক দাম ও স্টক স্ট্যাটাসসহ অন্তত ৩–৫টি জনপ্রিয় আইটেম যোগ করুন।',
    },
    {
      id: 'vendor-check-sound',
      labelEn: 'Enable browser notification sound so incoming orders chime immediately at your counter.',
      labelBn: 'নতুন অর্ডার আসার সাথে সাথে সাউন্ড অ্যালার্ট পেতে অডিও নোটিফিকেশন চালু রাখুন।',
    },
    {
      id: 'vendor-check-payout',
      labelEn: 'Verify your bKash / Nagad / Bank payout account number in Store Settings.',
      labelBn: 'Store Settings থেকে আপনার bKash / Nagad বা ব্যাংক পেআউট অ্যাকাউন্ট নম্বর যাচাই করুন।',
    },
  ],
  steps: [
    {
      id: 'vendor-step-1',
      stepNumber: '01',
      titleEn: 'Store Verification, Branding & Open/Closed Toggle',
      titleBn: 'স্টোর অনুমোদন, ব্র্যান্ডিং ও Open/Close নিয়ন্ত্রণ',
      summaryEn:
        'Keep your restaurant logo, cover banner, opening hours, and live Open/Closed status accurate so customers only order when your kitchen is ready.',
      summaryBn:
        'কাস্টমাররা যেন সঠিক সময়ে অর্ডার করতে পারেন, সেজন্য রেস্টুরেন্টের লোগো, কভার ছবি, খোলার সময় ও Open/Closed সুইচ সঠিকভাবে রাখুন।',
      bulletsEn: [
        'Use the top header toggle to mark your restaurant Open or Closed instantly during breaks or kitchen rush.',
        'Upload crisp square Logo and wide Cover images plus opening hours inside Store Settings.',
        'If you manage multiple outlets, switch branches or create a new branch using the store switcher.',
      ],
      bulletsBn: [
        'কিচেনে অতিরিক্ত চাপ থাকলে বা বিরতির সময় উপরের বাটন থেকে সাথে সাথে স্টোর Closed/Open করতে পারবেন।',
        'Store Settings থেকে আকর্ষণীয় লোগো, কভার ফটো, মিনিমাম অর্ডার ও খোলার সময় আপডেট করুন।',
        'একাধিক শাখা থাকলে উপরের ব্রাঞ্চ সিলেক্টর থেকে সব শাখা একসাথে বা আলাদাভাবে নিয়ন্ত্রণ করুন।',
      ],
      actionTargetTab: 'settings',
      actionLabelEn: 'Open Store Settings',
      actionLabelBn: 'স্টোর সেটিংস খুলুন',
    },
    {
      id: 'vendor-step-2',
      stepNumber: '02',
      titleEn: 'Add Menu Items, Variations, Add-ons & Stock',
      titleBn: 'মেনু আইটেম, ভ্যারিয়েশন ও স্টক ম্যানেজমেন্ট',
      summaryEn:
        'Build a high-converting menu in Products & Stock with English & Bangla dish names, portion variations, add-ons, and instant stock toggles.',
      summaryBn:
        'Products & Stock ট্যাব থেকে বাংলা ও ইংরেজি নাম, ছবি, পোরশন সাইজ (ভ্যারিয়েশন), অ্যাড-অন এবং স্টক স্ট্যাটাসসহ সম্পূর্ণ মেনু সাজান।',
      bulletsEn: [
        'Enter both English and Bangla dish names so bilingual search finds your items immediately.',
        'Add portion variations (e.g., Half / Full, 1:1 / 1:3) and extra add-ons (Extra Cheese, Drinks).',
        'Switch items to Out of Stock with one click instead of deleting them when ingredients run out.',
      ],
      bulletsBn: [
        'সার্চ রেজাল্টে দ্রুত আসতে প্রতিটি খাবারের বাংলা ও ইংরেজি উভয় নাম যোগ করুন।',
        'আলাদা সাইজ বা পোরশন (যেমন: Half/Full) ও এক্সট্রা অ্যাড-অন (পানীয়/সালাদ) যুক্ত করুন।',
        'কোনো খাবার শেষ হয়ে গেলে ডিলিট না করে এক ক্লিকে Out of Stock করে দিন।',
      ],
      actionTargetTab: 'menu',
      actionLabelEn: 'Manage Products & Stock',
      actionLabelBn: 'মেনু ও স্টক ম্যানেজ করুন',
    },
    {
      id: 'vendor-step-3',
      stepNumber: '03',
      titleEn: 'Accept Incoming Orders & Dispatch Workflow',
      titleBn: 'লাইভ অর্ডার গ্রহণ ও ডিসপ্যাচ প্রক্রিয়া',
      summaryEn:
        'Respond quickly in Orders & Dispatch: move orders cleanly from Confirmed → Accepted → Preparing → Ready, and hand off to your chosen rider.',
      summaryBn:
        'নতুন অর্ডার এলে Orders & Dispatch ট্যাব থেকে দ্রুত গ্রহণ করুন এবং ধাপে ধাপে Preparing → Ready → Rider Assigned আপডেট করুন।',
      bulletsEn: [
        'New orders trigger an audio chime and top alert banner — accept promptly so customers stay confident.',
        'Progress kitchen stages accurately: Accepted → Preparing → Ready for Pickup.',
        'Print or scan the built-in Order Barcode modal when handing parcels to riders for zero mix-ups.',
      ],
      bulletsBn: [
        'নতুন অর্ডার এলেই সাউন্ড অ্যালার্ট ও ব্যানার দেখা যাবে—দ্রুত Accept করলে অর্ডার বাতিল হওয়ার ঝুঁকি কমে।',
        'রান্নার অবস্থা অনুযায়ী Accepted → Preparing → Ready স্ট্যাটাস আপডেট রাখুন।',
        'রাইডারকে পার্সেল দেওয়ার সময় অর্ডার বারকোড মিলিয়ে নিন যাতে ভুল ডেলিভারি না হয়।',
      ],
      actionTargetTab: 'orders',
      actionLabelEn: 'Open Orders & Dispatch',
      actionLabelBn: 'অর্ডার ও ডিসপ্যাচ দেখুন',
    },
    {
      id: 'vendor-step-4',
      stepNumber: '04',
      titleEn: 'Delivery Fleet, Rider Hiring & Custom Zones',
      titleBn: 'ডেলিভারি ফ্লিট, রাইডার নিয়োগ ও কাস্টম জোন',
      summaryEn:
        'Choose between Foodron Express Riders, Pathao/Third-Party couriers, or hire and assign zones to your own dedicated restaurant riders.',
      summaryBn:
        'আপনার প্রয়োজন অনুযায়ী Foodron রাইডার, থার্ড-পার্টি কুরিয়ার অথবা নিজস্ব রাইডার নিয়োগ দিয়ে তাদের জন্য আলাদা ডেলিভারি জোন সেট করুন।',
      bulletsEn: [
        'Post rider openings and review NID/license-verified applicants in Delivery Men & Rider Jobs.',
        'Configure pinned operating areas for your own riders inside My Rider Zone.',
        'Watch live rider movement on the dispatch map from kitchen pickup to customer doorstep.',
      ],
      bulletsBn: [
        'Delivery Men & Rider Jobs ট্যাব থেকে রাইডার জব পোস্ট করুন এবং আবেদনকারীদের তথ্য যাচাই করে নিয়োগ দিন।',
        'নিজস্ব রাইডার থাকলে My Rider Zone থেকে তাদের ডেলিভারি এরিয়া ম্যাপে নির্ধারণ করুন।',
        'ডেলিভারি চলাকালীন লাইভ ম্যাপে রাইডারের অবস্থান ও গতিবিধি সরাসরি পর্যবেক্ষণ করুন।',
      ],
      actionTargetTab: 'riders',
      actionLabelEn: 'Open Riders & Jobs',
      actionLabelBn: 'রাইডার ও জব দেখুন',
    },
    {
      id: 'vendor-step-5',
      stepNumber: '05',
      titleEn: 'Promotions, Sales Analytics & Payouts',
      titleBn: 'অফার/কুপন, বিক্রয় বিশ্লেষণ ও পেআউট',
      summaryEn:
        'Grow repeat orders with store coupons and discounts, review peak sales metrics, and request payouts straight to bKash, Nagad, or Bank.',
      summaryBn:
        'কুপন ও ডিসকাউন্ট অফার চালু করে কাস্টমার বাড়ান, Analytics-এ প্রতিদিনের বিক্রি দেখুন এবং Earnings & Payouts থেকে আয় উত্তোলন করুন।',
      bulletsEn: [
        'Create store-specific promo codes or percentage discounts inside Offers & Coupons.',
        'Track daily/monthly order volume, top-selling dishes, and net revenue in Analytics.',
        'Review per-order commission breakdown and submit withdrawal requests in Earnings & Payouts.',
      ],
      bulletsBn: [
        'Offers & Coupons ট্যাব থেকে আপনার রেস্টুরেন্টের জন্য বিশেষ ডিসকাউন্ট বা কুপন কোড তৈরি করুন।',
        'Analytics ট্যাবে দৈনিক ও মাসিক বিক্রি এবং সবচেয়ে জনপ্রিয় খাবারের তালিকা দেখুন।',
        'Earnings & Payouts থেকে প্রতিটি অর্ডারের কমিশন বাদে নিট আয় দেখুন এবং পেআউট রিকোয়েস্ট পাঠান।',
      ],
      actionTargetTab: 'earnings',
      actionLabelEn: 'View Earnings & Payouts',
      actionLabelBn: 'আয় ও পেআউট দেখুন',
    },
  ],
  supportNoteEn:
    'Questions about verification, commission, or payouts? Message Admin directly from the Message Admin tab or use Live Support.',
  supportNoteBn:
    'ভেরিফিকেশন, কমিশন বা পেআউট নিয়ে কোনো প্রশ্ন থাকলে Message Admin ট্যাব থেকে সরাসরি অ্যাডমিনকে মেসেজ পাঠান বা Live Support ব্যবহার করুন।',
};

export const SHOP_ONBOARDING_GUIDE: PartnerGuideData = {
  role: 'vendor',
  badgeEn: 'Shop Partner Manual',
  badgeBn: 'নতুন শপ পার্টনার গাইড',
  welcomeTitleEn: 'Welcome to Foodron BD Shop Partner Hub',
  welcomeTitleBn: 'Foodron BD শপ পার্টনার ড্যাশবোর্ডে স্বাগতম',
  welcomeSubtitleEn:
    'Everything you need to run your grocery, kacha bazar, pharmacy, or daily essentials store: add SKUs & pack sizes, pack orders quickly, manage stock toggles, and withdraw earnings.',
  welcomeSubtitleBn:
    'আপনার গ্রোসারি, কাঁচাবাজার, ফার্মেসি বা সুপারশপ পরিচালনার সম্পূর্ণ গাইড: পণ্য ও প্যাক সাইজ আপলোড, দ্রুত অর্ডার প্যাকিং, এক-ক্লিক স্টক আপডেট এবং পেআউট গ্রহণ।',
  bannerDescEn:
    'Your Shop Partner workspace is ready. Review this quick 5-step Bangla & English Shop Guide to publish products, toggle stock, and dispatch orders.',
  bannerDescBn:
    'আপনার শপ পার্টনার ড্যাশবোর্ড প্রস্তুত। পণ্য যোগ করে দ্রুত ডেলিভারি শুরু করতে বাংলা ও ইংরেজি শপ গাইডটি দেখে নিন।',
  checklistTitleEn: 'Shop Launch Checklist',
  checklistTitleBn: 'শপ চালু করার জরুরি চেকলিস্ট',
  checklist: [
    {
      id: 'shop-check-status',
      labelEn: 'Verify your Shop Approval badge and toggle Shop Open when ready for customer baskets.',
      labelBn: 'আপনার শপ Approved কিনা দেখুন এবং অর্ডার নিতে Shop Open স্ট্যাটাস চালু করুন।',
    },
    {
      id: 'shop-check-catalog',
      labelEn: 'Add at least 3–5 shop products with clear photos, weight/pack variations, and accurate stock.',
      labelBn: 'স্পষ্ট ছবি, ওজন/প্যাক সাইজ ও সঠিক স্টকসহ অন্তত ৩–৫টি শপ পণ্য যোগ করুন।',
    },
    {
      id: 'shop-check-sound',
      labelEn: 'Keep Sound On so new customer basket orders chime immediately at your counter.',
      labelBn: 'নতুন শপ অর্ডার আসার সাথে সাথে কাউন্টারে সাউন্ড অ্যালার্ট পেতে Sound On রাখুন।',
    },
    {
      id: 'shop-check-payout',
      labelEn: 'Confirm your bKash / Nagad / Bank payout account and optionally launch a store promo.',
      labelBn: 'bKash / Nagad বা ব্যাংক পেআউট অ্যাকাউন্ট যাচাই করুন এবং চাইলে একটি শপ ডিসকাউন্ট চালু করুন।',
    },
  ],
  steps: [
    {
      id: 'shop-step-1',
      stepNumber: '01',
      titleEn: 'Shop Verification, Storefront Look & Open/Paused Control',
      titleBn: 'শপ ভেরিফিকেশন, লোগো ও Open/Paused নিয়ন্ত্রণ',
      summaryEn:
        'Keep your shop logo, cover photo, delivery fee, opening hours, and Shop Open toggle accurate so nearby customers always see live availability.',
      summaryBn:
        'কাস্টমারদের সঠিক তথ্য দেখাতে শপের লোগো, কভার ফটো, ডেলিভারি চার্জ ও Shop Open/Paused স্ট্যাটাস আপডেট রাখুন।',
      bulletsEn: [
        'Use the top header toggle to mark your Shop Open or Paused instantly during stocktaking or holidays.',
        'Set your delivery fee, minimum basket amount, and opening hours in Store Settings.',
        'Need urgent store verification or catalog help? Click Contact Admin anytime from the top bar.',
      ],
      bulletsBn: [
        'স্টক গোছানো বা ছুটির সময় উপরের বাটন থেকে এক ক্লিকে শপ Paused/Open করতে পারবেন।',
        'Store Settings থেকে ডেলিভারি চার্জ, ন্যূনতম অর্ডার ও খোলার সময় সেট করুন।',
        'দ্রুত অনুমোদন বা সাপোর্টের জন্য উপরের Contact Admin বাটনে ক্লিক করে সরাসরি মেসেজ পাঠান।',
      ],
      actionTargetTab: 'settings',
      actionLabelEn: 'Open Store Settings',
      actionLabelBn: 'শপ সেটিংস খুলুন',
    },
    {
      id: 'shop-step-2',
      stepNumber: '02',
      titleEn: 'Add Shop Products, Pack Sizes & 1-Click Stock Toggles',
      titleBn: 'শপ পণ্য, প্যাক সাইজ ও এক-ক্লিক স্টক নিয়ন্ত্রণ',
      summaryEn:
        'Organize groceries, fresh produce, pharmacy, and essentials in Products & Stock with bilingual names, weight options, and instant Out-of-Stock toggles.',
      summaryBn:
        'Products & Stock ট্যাব থেকে বাংলা ও ইংরেজি নাম, ওজন/প্যাক ভ্যারিয়েশন (যেমন: 500g / 1kg) এবং স্টক স্ট্যাটাসসহ পণ্য তালিকা তৈরি করুন।',
      bulletsEn: [
        'Choose relevant categories like Daily Essentials, Vegetables, Fruits, Dairy & Eggs, or Pharmacy & Care.',
        'Add pack variations (e.g., 500g / 1kg / 5L) instead of creating duplicate product listings.',
        'Mark temporary shortages Out of Stock with one click — and restock them right from the Shop Dashboard.',
      ],
      bulletsBn: [
        'Daily Essentials, Vegetables, Fruits, Dairy বা Pharmacy ক্যাটাগরিতে পণ্য সাজান।',
        'একই পণ্যের ভিন্ন ওজন বা সাইজের জন্য (৫০০ গ্রাম / ১ কেজি) ভ্যারিয়েশন অপশন ব্যবহার করুন।',
        'কোনো পণ্য সাময়িক শেষ হলে ডিলিট না করে এক ক্লিকে Out of Stock করুন এবং পরে Dashboard থেকেই Restock করুন।',
      ],
      actionTargetTab: 'menu',
      actionLabelEn: 'Manage Products & Stock',
      actionLabelBn: 'পণ্য ও স্টক ম্যানেজ করুন',
    },
    {
      id: 'shop-step-3',
      stepNumber: '03',
      titleEn: 'Accept Baskets, Pack Items & Hand Off to Riders',
      titleBn: 'শপ অর্ডার গ্রহণ, প্যাকিং ও রাইডার হ্যান্ডওভার',
      summaryEn:
        'Accept incoming orders right from your Shop Dashboard or Orders & Dispatch, update status through Packing → Ready, and assign a rider cleanly.',
      summaryBn:
        'Shop Dashboard বা Orders & Dispatch থেকে নতুন অর্ডার Accept করুন, প্যাকিং শেষে Ready করুন এবং রাইডারের কাছে হস্তান্তর করুন।',
      bulletsEn: [
        'Prioritize New Orders in your Shop Dashboard queue to keep delivery times fast.',
        'Verify fragile bottles, cold items, and packed quantities before tapping Mark Ready.',
        'Assign a nearby Foodron Express rider or your own shop rider directly from Dispatch.',
      ],
      bulletsBn: [
        'দ্রুত ডেলিভারির জন্য Shop Dashboard-এর নতুন অর্ডারগুলো আগে Accept করুন।',
        'পণ্য প্যাকিংয়ের সময় পরিমাণ ও ভঙ্গুর প্যাকেট যাচাই করে Mark Ready চাপুন।',
        'Dispatch থেকে নিকটস্থ Foodron রাইডার বা আপনার নিজস্ব শপ রাইডার অ্যাসাইন করুন।',
      ],
      actionTargetTab: 'orders',
      actionLabelEn: 'Open Orders & Dispatch',
      actionLabelBn: 'অর্ডার ও ডিসপ্যাচ দেখুন',
    },
    {
      id: 'shop-step-4',
      stepNumber: '04',
      titleEn: 'Delivery Fleet, Own Shop Riders & Zone Coverage',
      titleBn: 'শপ ডেলিভারি ম্যান ও কাস্টম জোন ম্যানেজমেন্ট',
      summaryEn:
        'Rely on Foodron Express riders or onboard your own dedicated shop delivery riders with pinned delivery zones.',
      summaryBn:
        'Foodron এক্সপ্রেস রাইডারের পাশাপাশি চাইলে আপনার দোকানের নিজস্ব ডেলিভারি ম্যান যুক্ত করে নির্দিষ্ট এলাকায় ডেলিভারি দিতে পারেন।',
      bulletsEn: [
        'Add trusted shop delivery riders or post rider jobs inside Delivery Men & Rider Jobs.',
        'Pin your shop delivery radius inside My Rider Zone for predictable delivery times.',
      ],
      bulletsBn: [
        'Delivery Men & Rider Jobs ট্যাব থেকে নিজস্ব রাইডার যুক্ত করুন বা নিয়োগ বিজ্ঞপ্তি দিন।',
        'My Rider Zone থেকে আপনার শপের নিজস্ব ডেলিভারি রেডিয়াস নির্ধারণ করুন।',
      ],
      actionTargetTab: 'riders',
      actionLabelEn: 'Open Riders & Zones',
      actionLabelBn: 'রাইডার ও জোন দেখুন',
    },
    {
      id: 'shop-step-5',
      stepNumber: '05',
      titleEn: 'Shop Promos, Revenue Analytics & Fast Payouts',
      titleBn: 'শপ ডিসকাউন্ট, বিক্রয় বিশ্লেষণ ও পেআউট',
      summaryEn:
        'Attract repeat household orders with shop-wide discounts or promo codes, monitor sales trends, and request bKash/Nagad/Bank payouts.',
      summaryBn:
        'শপ ডিসকাউন্ট ও কুপন দিয়ে নিয়মিত কাস্টমার বাড়ান, Analytics-এ বিক্রি দেখুন এবং Earnings & Payouts থেকে টাকা উত্তোলন করুন।',
      bulletsEn: [
        'Set a storewide % discount or basket voucher in Offers & Coupons.',
        'Check Net Earnings, commission deductions, and request payouts anytime.',
      ],
      bulletsBn: [
        'Offers & Coupons ট্যাব থেকে শতকরা ছাড় বা মিনিমাম অর্ডার কুপন চালু করুন।',
        'Earnings & Payouts থেকে প্রতিটি অর্ডারের নিট আয় দেখুন এবং পেআউট রিকোয়েস্ট পাঠান।',
      ],
      actionTargetTab: 'earnings',
      actionLabelEn: 'View Earnings & Payouts',
      actionLabelBn: 'আয় ও পেআউট দেখুন',
    },
  ],
  supportNoteEn:
    'Need fast onboarding help or catalog approval? Use Contact Admin inside your Shop Dashboard for direct Admin chat.',
  supportNoteBn:
    'দ্রুত অনুমোদন বা ক্যাটালগ সহায়তার জন্য শপ ড্যাশবোর্ডের অ্যাডমিন যোগাযোগ ট্যাব থেকে সরাসরি অ্যাডমিনকে মেসেজ করুন।',
};

export const SITE_BANGLA_GUIDE_VIDEO: GuideVideoMeta = {
  youtubeId: 'ULrMP19UBbM',
  url: 'https://youtu.be/ULrMP19UBbM',
  titleEn: 'How Foodron BD Works — Bangla Guide',
  titleBn: 'Foodron BD যেভাবে কাজ করে — বাংলা গাইড',
  subtitleEn:
    'Step-by-step Bangla walkthrough showing location selection, menus, cart, checkout, live rider tracking, and support.',
  subtitleBn:
    'লোকেশন সেট করা, খাবার খোঁজা, অর্ডার, কার্ট, লাইভ ট্র্যাকিং ও সাপোর্ট — প্রতিটি ধাপ অ্যারো চিহ্নসহ সহজ বাংলা ভিডিওতে দেখুন।',
};

export const SITE_ENGLISH_GUIDE_VIDEO: GuideVideoMeta = {
  youtubeId: 'u5jzrmhQ598',
  url: 'https://youtu.be/u5jzrmhQ598',
  titleEn: 'How Foodron BD Works — English Guide',
  titleBn: 'Foodron BD যেভাবে কাজ করে — ইংরেজি গাইড',
  subtitleEn:
    'Step-by-step English walkthrough showing location selection, menus, cart, checkout, live rider tracking, and support.',
  subtitleBn:
    'লোকেশন সেট করা, খাবার খোঁজা, অর্ডার, কার্ট, লাইভ ট্র্যাকিং ও সাপোর্ট — প্রতিটি ধাপ অ্যারো চিহ্নসহ সহজ ইংরেজি ভিডিওতে দেখুন।',
};

export const ORDER_NOW_MARKETING_VIDEO: GuideVideoMeta = {
  youtubeId: 'wfT5IbHxjsI',
  url: 'https://youtu.be/wfT5IbHxjsI',
  youtubeIdEn: 'dQtjXhYHya8',
  urlEn: 'https://youtu.be/dQtjXhYHya8',
  titleEn: 'Order Now — Foodron BD Promo',
  titleBn: 'এখনই অর্ডার করুন — Foodron BD প্রোমো (বাংলা)',
  subtitleEn:
    'Order your favorite meals fast on Foodron BD, apply promo code FOODORA50, and track your delivery live to your doorstep.',
  subtitleBn:
    'Foodron BD-তে পছন্দের খাবার দ্রুত অর্ডার করুন, FOODORA50 প্রোমো কোড ব্যবহার করুন এবং লাইভ ট্র্যাকিংসহ ডেলিভারি পান।',
};

export function getSiteGuideVideoByLang(lang: Lang): GuideVideoMeta {
  return lang === 'bn' ? SITE_BANGLA_GUIDE_VIDEO : SITE_ENGLISH_GUIDE_VIDEO;
}

export function resolveGuideVideo(
  video: GuideVideoMeta,
  lang: Lang
): { youtubeId: string; url: string } {
  if (lang === 'en' && video.youtubeIdEn && video.urlEn) {
    return { youtubeId: video.youtubeIdEn, url: video.urlEn };
  }
  return { youtubeId: video.youtubeId, url: video.url };
}

export function getPartnerGuide(
  role: PartnerGuideRole,
  storeType: 'restaurant' | 'shop' = 'restaurant'
): PartnerGuideData {
  if (role === 'rider') return RIDER_ONBOARDING_GUIDE;
  return storeType === 'shop' ? SHOP_ONBOARDING_GUIDE : VENDOR_ONBOARDING_GUIDE;
}

export function getGuideStorageKey(role: PartnerGuideRole, userUid?: string | null): string {
  const safeUid = (userUid || 'guest').trim() || 'guest';
  return `foodron_bd_guide_dismissed_v1_${role}_${safeUid}`;
}

export function getDefaultGuideLanguageMode(_appLang: Lang): GuideLanguageMode {
  return 'both';
}

export function getYouTubeEmbedUrl(youtubeId: string): string {
  const safeId = youtubeId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return `https://www.youtube-nocookie.com/embed/${safeId}?rel=0&modestbranding=1`;
}

export function shouldAutoShowOnboardingGuide(opts: {
  role: PartnerGuideRole;
  hasActiveAccount: boolean;
  justRegistered?: boolean;
  dismissedInStorage?: boolean;
}): boolean {
  if (!opts.hasActiveAccount) return false;
  if (opts.justRegistered) return true;
  return !opts.dismissedInStorage;
}
