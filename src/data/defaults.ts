import type { CloudOrder, CustomerReview, DeveloperControlConfig, DietType, Dish, Language, SavedOrder, ShopConfig, SpinSlice } from '../types';

// Access PINs — easily editable here (never displayed in UI).
export const DEFAULT_DEVELOPER_PIN = '0808';
export const DEFAULT_ADMIN_PIN = '2027';

export const SHOP_ID = 'suniti_hotel_restaurant';

export const STORAGE_KEYS = {
  SHOP: `${SHOP_ID}_shop_v1`,
  MENU: `${SHOP_ID}_menu_v1`,
  MENU_CATEGORIES: `${SHOP_ID}_menu_categories_v1`,
  SPIN: `${SHOP_ID}_spin_v1`,
  SPIN_REWARDS: `${SHOP_ID}_spin_rewards_v1`,
  DEVELOPER_CONTROL: `${SHOP_ID}_dev_ctrl_v1`,
  CART: `${SHOP_ID}_cart_v1`,
  LANG: `${SHOP_ID}_lang_v1`,
  ORDERS: `${SHOP_ID}_orders_v1`,
  CLOUD_ORDERS_CACHE: `${SHOP_ID}_cloud_orders_log_v1`,
  REVIEWS: `${SHOP_ID}_reviews_v1`,
  THEME: `${SHOP_ID}_theme_v1`,
} as const;

export const DEFAULT_MENU_CATEGORIES: string[] = [
  'বিরিয়ানি',
  'চাউমিন ও রোল',
  'ভাত ও থালি',
  'তন্দুরি ও কাবাব',
];

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  biryani: 'বিরিয়ানি',
  fastfood: 'চাউমিন ও রোল',
};

export function normalizeDishCategory(rawCategory?: string): string {
  const trimmed = String(rawCategory ?? '').trim();
  if (!trimmed) return DEFAULT_MENU_CATEGORIES[0];
  return LEGACY_CATEGORY_MAP[trimmed.toLowerCase()] ?? trimmed.slice(0, 60);
}

const VEG_KEYWORDS = [
  'ভেজ',
  'পনির',
  'পানির',
  'আলু',
  'সবজি',
  'ডাল',
  'ভাত',
  'রুটি',
  'পরোটা',
  'মিষ্টি',
  'দই',
  'veg',
  'paneer',
  'dal',
  'aloo',
  'mushroom',
  'salad',
  'sweet',
];

const NON_VEG_KEYWORDS = [
  'চিকেন',
  'মাটন',
  'খাসি',
  'ডিম',
  'এগ',
  'চিংড়ি',
  'মাছ',
  'ফিশ',
  'কাবাব',
  'বিরিয়ানি',
  'মিক্সড',
  'chicken',
  'mutton',
  'egg',
  'prawn',
  'fish',
  'meat',
  'kebab',
  'biryani',
  'mixed',
];

export function inferDietType(
  dish: Pick<Dish, 'dietType' | 'name' | 'nameEn'>
): DietType {
  if (dish.dietType === 'veg' || dish.dietType === 'non-veg') {
    return dish.dietType;
  }
  const haystack = `${dish.name || ''} ${dish.nameEn || ''}`.toLowerCase();
  if (NON_VEG_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return 'non-veg';
  }
  if (VEG_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return 'veg';
  }
  return 'non-veg';
}

export function normalizeMenuCategoriesList(input?: unknown): string[] {
  if (!Array.isArray(input)) return [...DEFAULT_MENU_CATEGORIES];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    const mapped = normalizeDishCategory(raw);
    if (mapped && !seen.has(mapped)) {
      seen.add(mapped);
      cleaned.push(mapped);
    }
    if (cleaned.length >= 30) break;
  }
  return cleaned.length > 0 ? cleaned : [...DEFAULT_MENU_CATEGORIES];
}

export const BASE_HISTORICAL_REVIEW_COUNT = 124;
export const BASE_HISTORICAL_RATING_SUM = 607.6; // 124 * 4.9 => starts at 4.9 across 128 reviews with 4 seed cards

/**
 * Strictly fills ONLY fields that are `undefined` in `source` using `defaults`.
 * Never overwrites any existing saved value (including custom names, empty strings,
 * false booleans, or 0) with defaults.
 */
export function mergeUndefinedDefaults<T extends object>(
  defaults: T,
  source?: Partial<T> | null
): T {
  if (!source || typeof source !== 'object') {
    return { ...defaults };
  }
  const merged = { ...defaults } as Record<string, unknown>;
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }
  return merged as T;
}

export const LOCAL_SEO_CONFIG = {
  siteUrl: 'https://suniti-hotel-restaurant.vercel.app',
  streetAddress: 'Bazar More, Main Road',
  addressLocality: 'Bazar More',
  addressRegion: 'West Bengal',
  postalCode: '700001',
  addressCountry: 'IN',
  servesCuisine: 'Bengali, Biryani, Fast Food, Chinese',
  keywords:
    'best biryani near me, Suniti Hotel & Restaurant, Suniti Hotel and Restaurant, home delivery biryani, Suniti Hotel, Suniti Restaurant, সুনীতি হোটেল অ্যান্ড রেস্টুরেন্ট, সুনীতি হোটেল, Bazar More biryani, West Bengal biryani, Suniti Hotel online order',
} as const;

export const DEFAULT_SHOP_CONFIG: ShopConfig = {
  name: 'সুনীতি হোটেল অ্যান্ড রেস্টুরেন্ট',
  nameEn: 'Suniti Hotel & Restaurant',
  subtitle: 'সুনীতি হোটেল অ্যান্ড রেস্টুরেন্ট • Suniti Hotel & Restaurant',
  address: 'বাজার মোড়, মেইন রোড, পশ্চিমবঙ্গ',
  rating: '৪.৯',
  statusText: 'এখন গরম খাবার তৈরি হচ্ছে • ৩০ মিনিটে ডেলিভারি',
  whatsappNumber: '918649853354',
  kitchenWhatsapp: '',
  isHomeDeliveryEnabled: true,
  heroImage:
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1400&q=85',
  serviceChargeEnabled: true,
  serviceChargeType: 'percentage',
  serviceChargeValue: 5,
  serviceChargeLabel: 'প্যাকেজিং ও GST চার্জ',
  deliveryRadiusText: '৫ কিমি',
  shopLat: 22.5726,
  shopLng: 88.3639,
  maxDeliveryKm: 5,
  adminPin: DEFAULT_ADMIN_PIN,
};

export const DEFAULT_MENU: Dish[] = [
  {
    id: 'special-chicken-biryani',
    name: 'স্পেশাল চিকেন বিরিয়ানি',
    nameEn: 'Special Chicken Biryani',
    category: 'বিরিয়ানি',
    dietType: 'non-veg',
    price: 130,
    oldPrice: 160,
    description:
      'সুগন্ধি দেরাদুন বাসমতি চাল, রসালো বড় চিকেন পিস ও কলকাতা স্পেশাল আলু দিয়ে দমে রান্না।',
    descriptionEn:
      'Fragrant Dehradun basmati rice slow-cooked on dum with tender chicken leg and signature Kolkata spiced potato.',
    image:
      'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80',
    badge: '🔥 বেস্টসেলার',
    inStock: true,
  },
  {
    id: 'shahi-mutton-biryani',
    name: 'শাহী মাটন বিরিয়ানি',
    nameEn: 'Shahi Mutton Biryani',
    category: 'বিরিয়ানি',
    dietType: 'non-veg',
    price: 190,
    oldPrice: 230,
    description:
      'নরম রেওয়াজি খাসির মাংস, কেশর, ঘি ও শাহী মশলার অতুলনীয় সুবাসে তৈরি স্পেশাল বিরিয়ানি।',
    descriptionEn:
      'Melt-in-the-mouth slow-cooked mutton, saffron strands, pure ghee, and royal aromatic spices.',
    image:
      'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80',
    badge: '⭐ শেফ স্পেশাল',
    inStock: true,
  },
  {
    id: 'egg-chicken-biryani',
    name: 'এগ চিকেন বিরিয়ানি',
    nameEn: 'Egg Chicken Biryani',
    category: 'বিরিয়ানি',
    dietType: 'non-veg',
    price: 150,
    oldPrice: 180,
    description:
      'স্পেশাল চিকেন বিরিয়ানির সাথে ১টি গোটা সেদ্ধ ডিম, নরম আলু ও বেরেস্তার দারুণ কম্বো।',
    descriptionEn:
      'Our classic Chicken Biryani upgraded with a whole boiled egg, golden potato, and crispy birista.',
    image:
      'https://images.unsplash.com/photo-1642821373181-696a54913e93?auto=format&fit=crop&w=800&q=80',
    badge: '🔥 বেস্টসেলার',
    inStock: true,
  },
  {
    id: 'egg-chicken-chowmein',
    name: 'এগ চিকেন চাউমিন',
    nameEn: 'Egg Chicken Chowmein',
    category: 'চাউমিন ও রোল',
    dietType: 'non-veg',
    price: 70,
    oldPrice: 90,
    description:
      'হাই-ফ্লেমে ভাজা হাক্কা নুডলস, কুচানো চিকেন, ভাজা ডিম ও তাজা সবজির স্ট্রিট-স্টাইল স্বাদ।',
    descriptionEn:
      'High-flame wok-tossed Hakka noodles loaded with shredded chicken, scrambled egg, and crunchy veggies.',
    image:
      'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80',
    badge: '🔥 বেস্টসেলার',
    inStock: true,
  },
  {
    id: 'double-egg-chicken-roll',
    name: 'ডাবল এগ চিকেন রোল',
    nameEn: 'Double Egg Chicken Roll',
    category: 'চাউমিন ও রোল',
    dietType: 'non-veg',
    price: 65,
    oldPrice: 80,
    description:
      'মচমচে লাচ্ছা পরোটায় ডাবল ডিম, জুসি চিকেন টিক্কা, কাঁচা পেঁয়াজ, চাট মশলা ও লেবুর রস।',
    descriptionEn:
      'Flaky laccha paratha layered with double egg, juicy chicken tikka, sliced onions, chaat masala, and fresh lime.',
    image:
      'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80',
    badge: '⭐ শেফ স্পেশাল',
    inStock: true,
  },
  {
    id: 'mixed-chowmein',
    name: 'মিক্সড চাউমিন',
    nameEn: 'Special Mixed Chowmein',
    category: 'চাউমিন ও রোল',
    dietType: 'non-veg',
    price: 90,
    oldPrice: 115,
    description:
      'চিকেন, কুচো চিংড়ি, ডিম ও স্পেশাল চিলি সসে ভরপুর আমাদের দারুণ টেস্টি মিক্সড চাউমিন।',
    descriptionEn:
      'Signature wok-fried noodles generously packed with juicy chicken, baby prawns, egg, and house chili glaze.',
    image:
      'https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=800&q=80',
    badge: '',
    inStock: true,
  },
];

/**
 * 5 Wheel Slices — Grand Jackpot ("১ প্লেট ফ্রি বিরিয়ানি!") has 0 weight for regular spins
 * to protect restaurant profit while providing exciting jackpot visibility.
 */
export const SPIN_SLICES: SpinSlice[] = [
  {
    id: 'free_biryani',
    wheelLabel: '১ প্লেট ফ্রি\nবিরিয়ানি!',
    shortTitle: '🍛 ১ প্লেট ফ্রি বিরিয়ানি!',
    fullLabel: '🍛 ১ প্লেট ফ্রি বিরিয়ানি!',
    conditionText: 'মেগা জ্যাকপট পুরস্কার',
    color: '#ffb703',
    textColor: '#1d1e2c',
    weight: 0,
    isJackpot: true,
  },
  {
    id: 'discount_10_pct',
    wheelLabel: '১০% ছাড়\n(₹১৯৯+ অর্ডার)',
    shortTitle: '🎉 ১০% ছাড় (₹১৯৯+ অর্ডারে)',
    fullLabel: '🎉 ১০% ছাড় (₹১৯৯+ অর্ডারে)',
    conditionText: 'ন্যূনতম ₹১৯৯ অর্ডারে প্রযোজ্য',
    color: '#d90429',
    textColor: '#ffffff',
    weight: 30,
  },
  {
    id: 'free_cold_drink',
    wheelLabel: 'ফ্রি কোল্ড\nড্রিংক (₹২৪৯+)',
    shortTitle: '🥤 ফ্রি কোল্ড ড্রিংক (₹২৪৯+ অর্ডারে)',
    fullLabel: '🥤 ফ্রি কোল্ড ড্রিংক (₹২৪৯+ অর্ডারে)',
    conditionText: 'ন্যূনতম ₹২৪৯ অর্ডারে ১টি কোল্ড ড্রিংক ফ্রি',
    color: '#0f766e',
    textColor: '#ffffff',
    weight: 25,
  },
  {
    id: 'free_extra_egg',
    wheelLabel: 'ফ্রি এক্সট্রা\nডিম (বিরিয়ানি)',
    shortTitle: '🥚 ফ্রি এক্সট্রা ডিম (বিরিয়ানি অর্ডারে)',
    fullLabel: '🥚 ফ্রি এক্সট্রা ডিম (বিরিয়ানি অর্ডারে)',
    conditionText: 'যেকোনো বিরিয়ানি অর্ডারের সাথে ফ্রি',
    color: '#ea580c',
    textColor: '#ffffff',
    weight: 25,
  },
  {
    id: 'discount_30_flat',
    wheelLabel: '₹৩০ ছাড়\n(₹২৯৯+ অর্ডার)',
    shortTitle: '💸 ₹৩০ ছাড় (₹২৯৯+ অর্ডারে)',
    fullLabel: '💸 ₹৩০ ছাড় (₹২৯৯+ অর্ডারে)',
    conditionText: 'ন্যূনতম ₹২৯৯ অর্ডারে ₹৩০ ছাড়',
    color: '#1d1e2c',
    textColor: '#ffd166',
    weight: 20,
  },
];

export const LIVE_WINNERS_TICKER: string[] = [
  '🎉 এইমাত্র সুমন মণ্ডল জিতলেন ১০% ছাড়!',
  '🔥 আজকের মেগা উইনার: অমিত দাস জিতলেন ১ প্লেট ফ্রি বিরিয়ানি!',
  '🥤 রিয়া ঘোষ জিতলেন ফ্রি কোল্ড ড্রিংক!',
  '🥚 তন্ময় রায় জিতলেন ফ্রি এক্সট্রা ডিম!',
  '💸 প্রিয়াঙ্কা সেন জিতলেন ₹৩০ ছাড়!',
  '🍛 সৌরভ ব্যানার্জী এইমাত্র অর্ডার করলেন শাহী মাটন বিরিয়ানি!',
  '🎉 কৌশিক পাল জিতলেন ১০% ছাড়!',
];

export function loadShopConfig(): ShopConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SHOP);
    if (!raw) return DEFAULT_SHOP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ShopConfig>;
    return mergeUndefinedDefaults(DEFAULT_SHOP_CONFIG, parsed);
  } catch {
    return DEFAULT_SHOP_CONFIG;
  }
}

export function loadMenuDishes(): Dish[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MENU);
    if (!raw) return DEFAULT_MENU;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return (parsed as Dish[]).map((d) => ({
        ...d,
        category: normalizeDishCategory(d.category),
        dietType: inferDietType(d),
        inStock: d.inStock === undefined ? true : Boolean(d.inStock),
      }));
    }
    return DEFAULT_MENU;
  } catch {
    return DEFAULT_MENU;
  }
}

export function loadMenuCategories(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MENU_CATEGORIES);
    if (!raw) return [...DEFAULT_MENU_CATEGORIES];
    const parsed = JSON.parse(raw);
    return normalizeMenuCategoriesList(parsed);
  } catch {
    return [...DEFAULT_MENU_CATEGORIES];
  }
}

export const DEFAULT_REVIEWS: CustomerReview[] = [
  {
    id: 'seed-rev-1',
    name: 'অরিন্দম চক্রবর্তী',
    nameEn: 'Arindam Chakraborty',
    rating: 5,
    comment:
      'বিরিয়ানির স্বাদ অসাধারণ, একদম গরম গরম ডেলিভারি পেয়েছি! চিকেনের পিস আর আলু দুটোই দারুণ ছিল।',
    commentEn:
      'Amazing biryani taste and delivered piping hot! Both the chicken piece and Kolkata potato were top-notch.',
    createdAt: '2026-11-20T14:30:00.000Z',
    dateLabelBn: '২ দিন আগে',
    dateLabelEn: '2 days ago',
  },
  {
    id: 'seed-rev-2',
    name: 'মৌমিতা দাস',
    nameEn: 'Moumita Das',
    rating: 5,
    comment:
      'শাহী মাটন বিরিয়ানি আর ডাবল এগ চিকেন রোল অর্ডার করেছিলাম। প্যাকিং খুব সুন্দর আর ফ্রি ডেলিভারি দারুণ লেগেছে।',
    commentEn:
      'Ordered Shahi Mutton Biryani and Double Egg Chicken Roll. Very neat packaging and loved the free home delivery.',
    createdAt: '2026-11-18T19:15:00.000Z',
    dateLabelBn: '৪ দিন আগে',
    dateLabelEn: '4 days ago',
  },
  {
    id: 'seed-rev-3',
    name: 'শুভজিৎ মণ্ডল',
    nameEn: 'Subhajit Mondal',
    rating: 5,
    comment:
      'স্পিন হুইলে ১০% ছাড় জিতেছিলাম, সরাসরি বিলে ছাড় পেয়ে গেছি! ২৫ মিনিটের মধ্যে বাড়িতে খাবার পৌঁছে গেছে।',
    commentEn:
      'Won 10% OFF on the spin wheel and got instant discount on the bill! Delivered to my doorstep in 25 minutes.',
    createdAt: '2026-11-15T13:05:00.000Z',
    dateLabelBn: '১ সপ্তাহ আগে',
    dateLabelEn: '1 week ago',
  },
  {
    id: 'seed-rev-4',
    name: 'সৌমেন পাল',
    nameEn: 'Soumen Pal',
    rating: 4,
    comment:
      'মিক্সড চাউমিন আর এগ চিকেন বিরিয়ানি দুটোই খুব টেস্টি ছিল। পরিমাণও বেশ ভালো।',
    commentEn:
      'Both Mixed Chowmein and Egg Chicken Biryani were super tasty with generous portion sizes.',
    createdAt: '2026-11-12T20:40:00.000Z',
    dateLabelBn: '১ সপ্তাহ আগে',
    dateLabelEn: '1 week ago',
  },
];

export function loadLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.LANG);
    return saved === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export function loadSavedOrders(): SavedOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ORDERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, 3) as SavedOrder[];
    }
    return [];
  } catch {
    return [];
  }
}

export function loadCustomerReviews(): CustomerReview[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REVIEWS);
    if (!raw) return DEFAULT_REVIEWS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as CustomerReview[];
    }
    return DEFAULT_REVIEWS;
  } catch {
    return DEFAULT_REVIEWS;
  }
}

export const DEFAULT_DEVELOPER_CONTROL: DeveloperControlConfig = {
  serviceActive: true,
  subscriptionExpiry: '2027-12-31',
  developerBrandName: 'Soumdip Digital',
  developerWhatsapp: '918649853354',
  isHomeDeliveryEnabled: true,
  isSpinWheelEnabled: true,
};

export function loadSpinRewards(): SpinSlice[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SPIN_REWARDS);
    if (!raw) return SPIN_SLICES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as SpinSlice[];
    }
    return SPIN_SLICES;
  } catch {
    return SPIN_SLICES;
  }
}

export function loadDeveloperControl(): DeveloperControlConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEVELOPER_CONTROL);
    if (!raw) return DEFAULT_DEVELOPER_CONTROL;
    const parsed = JSON.parse(raw) as Partial<DeveloperControlConfig>;
    return mergeUndefinedDefaults(DEFAULT_DEVELOPER_CONTROL, parsed);
  } catch {
    return DEFAULT_DEVELOPER_CONTROL;
  }
}

export function isSubscriptionBlocked(
  ctrl: DeveloperControlConfig,
  todayKey: string
): { blocked: boolean; reason: 'paused' | 'expired' | null } {
  if (!ctrl.serviceActive) {
    return { blocked: true, reason: 'paused' };
  }
  const expiry = (ctrl.subscriptionExpiry || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(expiry) && todayKey > expiry) {
    return { blocked: true, reason: 'expired' };
  }
  return { blocked: false, reason: null };
}

export function loadCachedCloudOrders(): CloudOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CLOUD_ORDERS_CACHE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, 100) as CloudOrder[];
    }
    return [];
  } catch {
    return [];
  }
}

export function loadDarkMode(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.THEME) === 'dark';
  } catch {
    return false;
  }
}
