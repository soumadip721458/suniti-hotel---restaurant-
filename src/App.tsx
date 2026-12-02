import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Gift, Sparkles } from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { BottomCheckoutBar } from './components/BottomCheckoutBar';
import { ConfettiBurst } from './components/ConfettiBurst';
import { DeliveryCheckoutSection } from './components/DeliveryCheckoutSection';
import { DeveloperControlModal } from './components/DeveloperControlModal';
import { HeroHeader } from './components/HeroHeader';
import { MenuSection } from './components/MenuSection';
import { NotFoundPage } from './components/NotFoundPage';
import { RepeatOrderCard } from './components/RepeatOrderCard';
import { ReviewsSection } from './components/ReviewsSection';
import {
  SecretPinModal,
  type PinUnlockTarget,
} from './components/SecretPinModal';
import { ServicePausedOverlay } from './components/ServicePausedOverlay';
import { SpinWheelModal } from './components/SpinWheelModal';
import { WhatsAppOrderModal } from './components/WhatsAppOrderModal';
import {
  BASE_HISTORICAL_RATING_SUM,
  BASE_HISTORICAL_REVIEW_COUNT,
  DEFAULT_ADMIN_PIN,
  DEFAULT_DEVELOPER_PIN,
  LOCAL_SEO_CONFIG,
  STORAGE_KEYS,
  isSubscriptionBlocked,
  loadCachedCloudOrders,
  loadCustomerReviews,
  loadDarkMode,
  loadDeveloperControl,
  loadLanguage,
  loadMenuCategories,
  loadMenuDishes,
  loadSavedOrders,
  loadShopConfig,
  loadSpinRewards,
  normalizeDishCategory,
} from './data/defaults';
import {
  SHOP_ID,
  generateOrderCode,
  generateOrderDocId,
  saveCloudOrderToFirestore,
  signInWithGoogleForAdmin,
  signOutAdmin,
  subscribeAdminAuth,
  subscribeToCloudOrders,
  subscribeToShopTenant,
  syncShopTenantToCloud,
  updateCloudOrderStatus,
  type CloudWriteResult,
} from './firebase';
import type {
  CloudOrder,
  CloudOrderItem,
  CloudSyncStatus,
  CustomerDetails,
  CustomerLocation,
  CustomerReview,
  DeveloperControlConfig,
  DietFilter,
  Dish,
  Language,
  MenuCategory,
  OrderPricing,
  OrderStatus,
  OrderType,
  SavedOrder,
  SavedOrderItem,
  SavedSpinRecord,
  ShopConfig,
  SpinPrizeId,
  SpinSlice,
} from './types';
import { getTodayKey, normalizePhoneDigits } from './utils/bengali';
import { buildGoogleMapsLink, calculateRoadDistanceKm } from './utils/geo';
import { getDishCopy, getShopCopy, getSpinSliceCopy } from './utils/i18n';
import {
  buildWhatsAppOrder,
  calculateOrderPricing,
  getSpinSliceById,
} from './utils/pricing';

function loadTodaySpinPrize(): SpinPrizeId | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SPIN);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSpinRecord>;
    if (parsed.date === getTodayKey() && parsed.prizeId) {
      return parsed.prizeId;
    }
    return null;
  } catch {
    return null;
  }
}

function readTableParamFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get('table') || '').trim();
    return raw.slice(0, 25);
  } catch {
    return '';
  }
}

function isUnknownAppPath(): boolean {
  try {
    const normalized = window.location.pathname.replace(/\/+$/, '') || '/';
    return normalized !== '/' && normalized !== '/index.html';
  } catch {
    return false;
  }
}

export default function App() {
  const [isNotFoundRoute, setIsNotFoundRoute] = useState<boolean>(() =>
    isUnknownAppPath()
  );
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => loadDarkMode());
  const [shop, setShop] = useState<ShopConfig>(() => loadShopConfig());
  const [dishes, setDishes] = useState<Dish[]>(() => loadMenuDishes());
  const [menuCategories, setMenuCategories] = useState<string[]>(() =>
    loadMenuCategories()
  );
  const [spinRewards, setSpinRewards] = useState<SpinSlice[]>(() =>
    loadSpinRewards()
  );
  const [developerControl, setDeveloperControl] =
    useState<DeveloperControlConfig>(() => loadDeveloperControl());

  // Multi-tenant Firebase Cloud Sync & Admin Auth state
  const [cloudStatus, setCloudStatus] =
    useState<CloudSyncStatus>('local-fallback');
  const [adminUser, setAdminUser] = useState<User | null>(null);

  // Permanent Tamper-Proof Cloud Order Log (Firestore + localStorage offline fallback)
  const [localCloudOrders, setLocalCloudOrders] = useState<CloudOrder[]>(() =>
    loadCachedCloudOrders()
  );
  const [firestoreOrders, setFirestoreOrders] = useState<CloudOrder[]>([]);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [activeCategory, setActiveCategory] = useState<MenuCategory>('all');
  const [cart, setCart] = useState<Record<string, number>>({});

  // Saved past orders (last 3) & customer live reviews
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>(() =>
    loadSavedOrders()
  );
  const [reviews, setReviews] = useState<CustomerReview[]>(() =>
    loadCustomerReviews()
  );

  // Daily Spin & Win state
  const [wonPrizeId, setWonPrizeId] = useState<SpinPrizeId | null>(() =>
    loadTodaySpinPrize()
  );
  const [spinModalOpen, setSpinModalOpen] = useState<boolean>(
    () =>
      loadDeveloperControl().isSpinWheelEnabled !== false &&
      !loadTodaySpinPrize()
  );
  const [showConfetti, setShowConfetti] = useState(false);

  const initialTableFromUrl = useMemo(() => readTableParamFromUrl(), []);

  // Dual Ordering Mode: Dine-In (Table Order) vs Home Delivery
  const [orderType, setOrderType] = useState<OrderType>(() => {
    if (initialTableFromUrl) return 'dine_in';
    const initialDev = loadDeveloperControl();
    if (initialDev.isHomeDeliveryEnabled === false) return 'dine_in';
    return 'home_delivery';
  });

  // Customer delivery / dine-in details — auto-filled from last saved order + ?table= query param
  const [customer, setCustomer] = useState<CustomerDetails>(() => {
    const past = loadSavedOrders();
    if (past.length > 0 && past[0].customer) {
      return {
        name: past[0].customer.name || '',
        phone: past[0].customer.phone || '',
        address: past[0].customer.address || '',
        location: past[0].customer.location ?? null,
        tableNumber: initialTableFromUrl || past[0].customer.tableNumber || '',
        kitchenNote: '',
      };
    }
    return {
      name: '',
      phone: '',
      address: '',
      location: null,
      tableNumber: initialTableFromUrl,
      kitchenNote: '',
    };
  });
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof CustomerDetails | 'cart', string>>
  >({});

  // WhatsApp Receipt, PIN Gate, Owner Admin & Developer Control Modal states
  const [whatsappOrder, setWhatsappOrder] = useState<{
    receiptText: string;
    whatsappUrl: string;
    orderType: OrderType;
  } | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [devPanelOpen, setDevPanelOpen] = useState(false);

  // Lightweight toast notification & section refs
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const deliverySectionRef = useRef<HTMLElement | null>(null);
  const reviewsSectionRef = useRef<HTMLElement | null>(null);
  const secretTapTimestampsRef = useRef<number[]>([]);

  const isBn = lang === 'bn';

  // Cloud-First Single Source of Truth (`shops/{SHOP_ID}`):
  // Always load from Firestore via `onSnapshot` and mirror into `localStorage`.
  // Never overwrite local Developer Control toggles while a cloud write is pending or unsynced.
  const cloudHydratedRef = useRef(false);
  const pendingDevWritesRef = useRef(0);
  const unsyncedLocalDevRef = useRef(false);
  useEffect(() => {
    const unsubscribe = subscribeToShopTenant(
      (remote, existsInCloud, meta) => {
        cloudHydratedRef.current = true;
        if (!existsInCloud) return;

        if (remote.shopConfig !== undefined) {
          setShop(remote.shopConfig);
          try {
            localStorage.setItem(
              STORAGE_KEYS.SHOP,
              JSON.stringify(remote.shopConfig)
            );
          } catch {
            // Ignore storage quota errors
          }
        }
        if (remote.menuItems !== undefined) {
          setDishes(remote.menuItems);
          try {
            localStorage.setItem(
              STORAGE_KEYS.MENU,
              JSON.stringify(remote.menuItems)
            );
          } catch {
            // Ignore storage quota errors
          }
        }
        if (remote.menuCategories !== undefined) {
          setMenuCategories(remote.menuCategories);
          try {
            localStorage.setItem(
              STORAGE_KEYS.MENU_CATEGORIES,
              JSON.stringify(remote.menuCategories)
            );
          } catch {
            // Ignore storage quota errors
          }
        }
        if (remote.spinRewards !== undefined) {
          setSpinRewards(remote.spinRewards);
          try {
            localStorage.setItem(
              STORAGE_KEYS.SPIN_REWARDS,
              JSON.stringify(remote.spinRewards)
            );
          } catch {
            // Ignore storage quota errors
          }
        }
        if (
          remote.developerControl !== undefined &&
          pendingDevWritesRef.current === 0 &&
          !unsyncedLocalDevRef.current &&
          !meta?.hasPendingWrites
        ) {
          setDeveloperControl(remote.developerControl);
          try {
            localStorage.setItem(
              STORAGE_KEYS.DEVELOPER_CONTROL,
              JSON.stringify(remote.developerControl)
            );
          } catch {
            // Ignore storage quota errors
          }
        }
      },
      setCloudStatus
    );

    return () => unsubscribe();
  }, []);

  // Track Google Auth user for authenticated Firestore admin/developer writes
  useEffect(() => {
    const unsubscribe = subscribeAdminAuth((user) => {
      setAdminUser(user);
    });
    return () => unsubscribe();
  }, []);

  // Real-time Live Orders listener (`shops/{SHOP_ID}/orders`) — active when Admin/Developer panel is open or signed in
  useEffect(() => {
    if (!adminOpen && !devPanelOpen && !adminUser) {
      setFirestoreOrders([]);
      setOrdersError(null);
      return;
    }

    setOrdersError(null);
    const unsubscribe = subscribeToCloudOrders(
      (remoteOrders) => {
        setFirestoreOrders(remoteOrders);
        setOrdersError(null);
      },
      (errMsg) => {
        setOrdersError(errMsg);
      }
    );

    return () => unsubscribe();
  }, [adminOpen, devPanelOpen, adminUser]);

  // Merge Firestore live orders with local fallback records (newest first, deduplicated by docId)
  const allAdminOrders = useMemo(() => {
    const map = new Map<string, CloudOrder>();
    for (const localOrd of localCloudOrders) {
      map.set(localOrd.docId, localOrd);
    }
    for (const cloudOrd of firestoreOrders) {
      map.set(cloudOrd.docId, cloudOrd);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.timestampMs - a.timestampMs
    );
  }, [firestoreOrders, localCloudOrders]);

  const subscriptionState = useMemo(
    () => isSubscriptionBlocked(developerControl, getTodayKey()),
    [developerControl]
  );

  const isHomeDeliveryEnabled = developerControl.isHomeDeliveryEnabled !== false;
  const isSpinWheelEnabled = developerControl.isSpinWheelEnabled !== false;
  const effectiveWonPrizeId: SpinPrizeId | null = isSpinWheelEnabled
    ? wonPrizeId
    : null;

  useEffect(() => {
    if (!isSpinWheelEnabled && spinModalOpen) {
      setSpinModalOpen(false);
    }
  }, [isSpinWheelEnabled, spinModalOpen]);

  // Reset active category to 'all' if it no longer has any dishes
  useEffect(() => {
    if (activeCategory === 'all') return;
    const normalizedActive = normalizeDishCategory(activeCategory);
    const hasMatch = dishes.some(
      (d) => normalizeDishCategory(d.category) === normalizedActive
    );
    if (!hasMatch) {
      setActiveCategory('all');
    }
  }, [activeCategory, dishes]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
  }, [isDarkMode]);

  const handleToggleDarkMode = useCallback(() => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEYS.THEME, next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors in private browsing
      }
      return next;
    });
  }, []);

  // Dynamic live average rating & count combining historical baseline + stored reviews
  const { averageRating, totalReviewCount } = useMemo(() => {
    const storedSum = reviews.reduce((sum, r) => sum + r.rating, 0);
    const totalCount = BASE_HISTORICAL_REVIEW_COUNT + reviews.length;
    const avg =
      totalCount > 0
        ? (BASE_HISTORICAL_RATING_SUM + storedSum) / totalCount
        : 4.9;
    return {
      averageRating: Math.min(5, Math.max(1, Number(avg.toFixed(1)))),
      totalReviewCount: totalCount,
    };
  }, [reviews]);

  // Keep Restaurant JSON-LD structured data synced with live shop GPS, delivery radius & reviews
  useEffect(() => {
    const ldEl = document.getElementById('suniti-restaurant-ldjson');
    if (!ldEl) return;

    const shopNameEn = shop.nameEn?.trim() || 'Suniti Hotel & Restaurant';
    const shopNameBn = shop.name?.trim() || 'সুনীতি হোটেল অ্যান্ড রেস্টুরেন্ট';
    const displayName =
      shopNameBn === shopNameEn ? shopNameBn : `${shopNameBn} (${shopNameEn})`;
    const phoneDigits = normalizePhoneDigits(shop.whatsappNumber);
    const telephone = phoneDigits
      ? `+${phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits}`
      : '+91-8649853354';
    const lat = Number.isFinite(shop.shopLat) ? shop.shopLat : 22.5726;
    const lng = Number.isFinite(shop.shopLng) ? shop.shopLng : 88.3639;
    const radiusMeters = Math.max(
      1000,
      Math.round((Number.isFinite(shop.maxDeliveryKm) ? shop.maxDeliveryKm : 5) * 1000)
    );
    const streetAddress = getShopCopy(shop, 'en').address || LOCAL_SEO_CONFIG.streetAddress;

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      name: displayName,
      alternateName: Array.from(
        new Set([
          shopNameEn,
          'Suniti Hotel & Restaurant',
          'Suniti Hotel and Restaurant',
          'Suniti Hotel',
          'Suniti Restaurant',
          shopNameBn,
          'সুনীতি হোটেল',
          shop.subtitle?.trim() ||
            'সুনীতি হোটেল অ্যান্ড রেস্টুরেন্ট • Suniti Hotel & Restaurant',
        ])
      ),
      url: LOCAL_SEO_CONFIG.siteUrl,
      description: `${displayName} at ${streetAddress} — Best biryani near me, authentic Kolkata-style Chicken Biryani, Shahi Mutton Biryani, Chowmein, and Rolls with fast home delivery biryani and WhatsApp online ordering.`,
      image: shop.heroImage,
      servesCuisine: LOCAL_SEO_CONFIG.servesCuisine,
      priceRange: '₹',
      telephone,
      openingHours: 'Mo-Su 11:00-23:00',
      acceptsReservations: false,
      hasMenu: `${LOCAL_SEO_CONFIG.siteUrl}/#menu-heading`,
      address: {
        '@type': 'PostalAddress',
        streetAddress,
        addressLocality: LOCAL_SEO_CONFIG.addressLocality,
        addressRegion: LOCAL_SEO_CONFIG.addressRegion,
        postalCode: LOCAL_SEO_CONFIG.postalCode,
        addressCountry: LOCAL_SEO_CONFIG.addressCountry,
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: lat,
        longitude: lng,
      },
      areaServed: {
        '@type': 'GeoCircle',
        geoMidpoint: {
          '@type': 'GeoCoordinates',
          latitude: lat,
          longitude: lng,
        },
        geoRadius: String(radiusMeters),
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: averageRating.toFixed(1),
        reviewCount: String(totalReviewCount),
        bestRating: '5',
        worstRating: '1',
      },
    };

    ldEl.textContent = JSON.stringify(schema);
  }, [shop, averageRating, totalReviewCount]);

  const handleToggleLanguage = useCallback(() => {
    setLang((prev) => {
      const next: Language = prev === 'bn' ? 'en' : 'bn';
      try {
        localStorage.setItem(STORAGE_KEYS.LANG, next);
      } catch {
        // Ignore storage errors in private browsing
      }
      return next;
    });
    setFormErrors({});
  }, []);

  const handleSecretFooterTap = useCallback(() => {
    const now = Date.now();
    const recentTaps = secretTapTimestampsRef.current.filter(
      (ts) => now - ts <= 3000
    );
    recentTaps.push(now);
    if (recentTaps.length >= 5) {
      secretTapTimestampsRef.current = [];
      setPinModalOpen(true);
    } else {
      secretTapTimestampsRef.current = recentTaps;
    }
  }, []);

  const handlePinUnlock = useCallback((target: PinUnlockTarget) => {
    setPinModalOpen(false);
    if (target === 'developer') {
      setDevPanelOpen(true);
    } else {
      setAdminOpen(true);
    }
  }, []);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const pricing = useMemo(
    () =>
      calculateOrderPricing(
        dishes,
        cart,
        effectiveWonPrizeId,
        shop,
        lang,
        spinRewards
      ),
    [dishes, cart, effectiveWonPrizeId, shop, lang, spinRewards]
  );

  const wonSlice = useMemo(
    () => getSpinSliceById(effectiveWonPrizeId, spinRewards),
    [effectiveWonPrizeId, spinRewards]
  );
  const wonSliceCopy = useMemo(
    () => (wonSlice ? getSpinSliceCopy(wonSlice, lang) : null),
    [wonSlice, lang]
  );
  const shopCopy = useMemo(() => getShopCopy(shop, lang), [shop, lang]);

  const persistOrderHistory = useCallback(
    (
      orderedCart: Record<string, number>,
      total: number,
      normalizedCustomer: CustomerDetails
    ) => {
      const items: SavedOrderItem[] = dishes
        .filter((d) => (orderedCart[d.id] ?? 0) > 0)
        .map((d) => ({
          dishId: d.id,
          name: d.name,
          nameEn: getDishCopy(d, 'en').name,
          qty: orderedCart[d.id] ?? 0,
          priceAtOrder: d.price,
        }));

      if (items.length === 0) return;

      const newOrder: SavedOrder = {
        id: `ord-${Date.now()}`,
        createdAt: new Date().toISOString(),
        items,
        total,
        customer: normalizedCustomer,
      };

      setSavedOrders((prev) => {
        const next = [newOrder, ...prev].slice(0, 3);
        try {
          localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
        return next;
      });
    },
    [dishes]
  );

  // Automatically remove any dish from active cart if owner marks it Sold Out in real time
  useEffect(() => {
    const soldOutInCart = dishes.filter(
      (d) => d.inStock === false && (cart[d.id] ?? 0) > 0
    );
    if (soldOutInCart.length === 0) return;

    const soldOutIds = new Set(soldOutInCart.map((d) => d.id));
    setCart((prev) => {
      const next: Record<string, number> = {};
      for (const [dishId, qty] of Object.entries(prev)) {
        if (!soldOutIds.has(dishId) && qty > 0) {
          next[dishId] = qty;
        }
      }
      return next;
    });

    const names = soldOutInCart
      .map((d) => getDishCopy(d, lang).name)
      .join(', ');
    notify(
      lang === 'bn'
        ? `🚫 "${names}" আজকের মতো শেষ হয়ে যাওয়ায় কার্ট থেকে সরানো হয়েছে।`
        : `🚫 Removed "${names}" from cart because it just sold out.`
    );
  }, [cart, dishes, lang, notify]);

  const handleUpdateQty = useCallback(
    (dishId: string, delta: number) => {
      if (delta > 0) {
        const targetDish = dishes.find((d) => d.id === dishId);
        if (targetDish && targetDish.inStock === false) {
          notify(
            lang === 'bn'
              ? `🚫 দুঃখিত! "${targetDish.name}" আজকের মতো শেষ হয়ে গেছে।`
              : `🚫 Sorry! "${getDishCopy(targetDish, 'en').name}" is sold out for today.`
          );
          return;
        }
      }

      setCart((prev) => {
        const nextQty = Math.max(0, (prev[dishId] ?? 0) + delta);
        const next = { ...prev };
        if (nextQty === 0) {
          delete next[dishId];
        } else {
          next[dishId] = nextQty;
        }
        return next;
      });
      setFormErrors((prev) => {
        if (!prev.cart) return prev;
        const { cart: _removed, ...rest } = prev;
        return rest;
      });
    },
    [dishes, lang, notify]
  );

  const handleSpinWin = useCallback(
    (prizeId: SpinPrizeId) => {
      setWonPrizeId(prizeId);
      setShowConfetti(true);
      const record: SavedSpinRecord = {
        date: getTodayKey(),
        prizeId,
      };
      try {
        localStorage.setItem(STORAGE_KEYS.SPIN, JSON.stringify(record));
      } catch {
        // Ignore storage errors in private browsing modes
      }
      const slice = getSpinSliceById(prizeId, spinRewards);
      if (slice) {
        const copy = getSpinSliceCopy(slice, lang);
        notify(
          lang === 'bn'
            ? `অভিনন্দন! আপনি জিতলেন: ${copy.shortTitle}`
            : `Congrats! You won: ${copy.shortTitle}`
        );
      }
    },
    [lang, notify, spinRewards]
  );

  // Auto-lock to Dine-In immediately whenever Developer turns Home Delivery OFF in Firestore
  useEffect(() => {
    if (!isHomeDeliveryEnabled && orderType !== 'dine_in') {
      setOrderType('dine_in');
      setFormErrors({});
    }
  }, [orderType, isHomeDeliveryEnabled]);

  // Show welcome toast once when scanned via Table QR (?table=X)
  const tableQrNotifiedRef = useRef(false);
  useEffect(() => {
    if (!initialTableFromUrl || tableQrNotifiedRef.current) return;
    tableQrNotifiedRef.current = true;
    notify(
      lang === 'bn'
        ? `🍽️ টেবিল নং ${initialTableFromUrl} সিলেক্ট হয়েছে — হোটেলে বসে অর্ডার করুন!`
        : `🍽️ Table ${initialTableFromUrl} selected — Place your Dine-In order!`
    );
  }, [initialTableFromUrl, lang, notify]);

  const handleOrderTypeChange = useCallback(
    (nextMode: OrderType) => {
      if (nextMode === 'home_delivery' && !isHomeDeliveryEnabled) {
        setOrderType('dine_in');
        return;
      }
      setOrderType(nextMode);
      setFormErrors({});
    },
    [isHomeDeliveryEnabled]
  );

  const handleCustomerChange = useCallback(
    (
      field: 'name' | 'phone' | 'address' | 'tableNumber' | 'kitchenNote',
      value: string
    ) => {
      setCustomer((prev) => ({ ...prev, [field]: value }));
      setFormErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    },
    []
  );

  const handleLocationChange = useCallback(
    (location: CustomerLocation | null) => {
      setCustomer((prev) => ({ ...prev, location }));
    },
    []
  );

  const reportCloudResult = useCallback(
    (result: CloudWriteResult, customSuccessMessage?: string) => {
      if (result.synced) {
        notify(
          customSuccessMessage ||
            '✅ ক্লাউডে সেভ হয়েছে — সব ফোনে আপডেট হয়েছে!'
        );
      } else if (result.reason === 'not_configured') {
        notify('স্থানীয়ভাবে সেভ হয়েছে (ক্লাউড সংযোগ সক্রিয় নেই)');
      } else if (result.reason === 'permission_denied') {
        notify(
          '⚠️ ক্লাউড সেভ অনুমতি পাওয়া যায়নি — লোকাল সেভ আছে, আবার চেষ্টা করুন'
        );
      } else {
        notify(
          '⚠️ ক্লাউড সিঙ্ক সাময়িকভাবে ব্যর্থ — লোকাল স্টোরেজে সেভ আছে'
        );
      }
    },
    [notify]
  );

  const handleSaveShop = useCallback(
    async (nextShop: ShopConfig): Promise<CloudWriteResult> => {
      setShop(nextShop);
      try {
        localStorage.setItem(STORAGE_KEYS.SHOP, JSON.stringify(nextShop));
      } catch {
        notify('ছবির সাইজ বড় হওয়ায় সেভ করতে সমস্যা হয়েছে — ছোট ছবি চেষ্টা করুন');
      }
      const res = await syncShopTenantToCloud(
        { shopConfig: nextShop },
        {
          shopConfig: nextShop,
          menuItems: dishes,
          menuCategories,
          spinRewards,
          developerControl,
        }
      );
      reportCloudResult(res);
      return res;
    },
    [
      developerControl,
      dishes,
      menuCategories,
      notify,
      reportCloudResult,
      spinRewards,
    ]
  );

  const handleSaveDishes = useCallback(
    async (nextDishes: Dish[]): Promise<CloudWriteResult> => {
      setDishes(nextDishes);
      try {
        localStorage.setItem(STORAGE_KEYS.MENU, JSON.stringify(nextDishes));
      } catch {
        notify('স্টোরেজ পূর্ণ! অনুগ্রহ করে ছবির সাইজ ছোট করুন বা URL ব্যবহার করুন');
      }
      const res = await syncShopTenantToCloud(
        { menuItems: nextDishes },
        {
          shopConfig: shop,
          menuItems: nextDishes,
          menuCategories,
          spinRewards,
          developerControl,
        }
      );
      reportCloudResult(res);
      return res;
    },
    [
      developerControl,
      menuCategories,
      notify,
      reportCloudResult,
      shop,
      spinRewards,
    ]
  );

  const handleSaveMenuCategories = useCallback(
    async (nextCategories: string[]): Promise<CloudWriteResult> => {
      setMenuCategories(nextCategories);
      try {
        localStorage.setItem(
          STORAGE_KEYS.MENU_CATEGORIES,
          JSON.stringify(nextCategories)
        );
      } catch {
        // Ignore storage errors
      }
      const res = await syncShopTenantToCloud(
        { menuCategories: nextCategories },
        {
          shopConfig: shop,
          menuItems: dishes,
          menuCategories: nextCategories,
          spinRewards,
          developerControl,
        }
      );
      reportCloudResult(res);
      return res;
    },
    [developerControl, dishes, reportCloudResult, shop, spinRewards]
  );

  const handleSaveSpinRewards = useCallback(
    async (nextRewards: SpinSlice[]): Promise<CloudWriteResult> => {
      setSpinRewards(nextRewards);
      try {
        localStorage.setItem(
          STORAGE_KEYS.SPIN_REWARDS,
          JSON.stringify(nextRewards)
        );
      } catch {
        // Ignore storage errors
      }
      const res = await syncShopTenantToCloud(
        { spinRewards: nextRewards },
        {
          shopConfig: shop,
          menuItems: dishes,
          menuCategories,
          spinRewards: nextRewards,
          developerControl,
        }
      );
      reportCloudResult(res);
      return res;
    },
    [developerControl, dishes, menuCategories, reportCloudResult, shop]
  );

  const handleSaveDeveloperControl = useCallback(
    async (nextControl: DeveloperControlConfig): Promise<CloudWriteResult> => {
      pendingDevWritesRef.current += 1;
      setDeveloperControl(nextControl);
      try {
        localStorage.setItem(
          STORAGE_KEYS.DEVELOPER_CONTROL,
          JSON.stringify(nextControl)
        );
      } catch {
        // Ignore storage errors
      }
      try {
        const res = await syncShopTenantToCloud(
          { developerControl: nextControl },
          {
            shopConfig: shop,
            menuItems: dishes,
            menuCategories,
            spinRewards,
            developerControl: nextControl,
          }
        );
        unsyncedLocalDevRef.current = !res.synced;
        reportCloudResult(
          res,
          '✅ ডেভেলপার সেটিংস ক্লাউডে সেভ হয়েছে — সব ফোনে আপডেট হয়েছে!'
        );
        return res;
      } finally {
        pendingDevWritesRef.current = Math.max(
          0,
          pendingDevWritesRef.current - 1
        );
      }
    },
    [dishes, menuCategories, reportCloudResult, shop, spinRewards]
  );

  const handlePushAllToCloud = useCallback(async (): Promise<CloudWriteResult> => {
    if (cloudStatus === 'connecting' && !cloudHydratedRef.current) {
      const blocked: CloudWriteResult = {
        synced: false,
        reason: 'failed',
        errorMessage:
          'ক্লাউড ডেটা এখনো লোড হচ্ছে — পুরোনো ডেটা সুরক্ষিত রাখতে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।',
      };
      reportCloudResult(blocked);
      return blocked;
    }

    pendingDevWritesRef.current += 1;
    try {
      const res = await syncShopTenantToCloud(
        {
          shopConfig: shop,
          menuItems: dishes,
          menuCategories,
          spinRewards,
          developerControl,
        },
        {
          shopConfig: shop,
          menuItems: dishes,
          menuCategories,
          spinRewards,
          developerControl,
        }
      );
      if (res.synced) {
        unsyncedLocalDevRef.current = false;
      }
      reportCloudResult(
        res,
        '✅ ডেভেলপার সেটিংস ক্লাউডে সেভ হয়েছে — সব ফোনে আপডেট হয়েছে!'
      );
      return res;
    } finally {
      pendingDevWritesRef.current = Math.max(
        0,
        pendingDevWritesRef.current - 1
      );
    }
  }, [
    cloudStatus,
    developerControl,
    dishes,
    menuCategories,
    reportCloudResult,
    shop,
    spinRewards,
  ]);

  const handleSignInGoogle = useCallback(async () => {
    try {
      const user = await signInWithGoogleForAdmin();
      if (user) {
        notify(`✅ Google লগইন সফল (${user.email})`);
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      notify(
        `Google লগইন ব্লক/ব্যর্থ (${detail}) — তবে মেনু ও দোকানের সেভ ক্লাউডে কাজ করবে`
      );
    }
  }, [notify]);

  const handleSignOutGoogle = useCallback(async () => {
    try {
      await signOutAdmin();
      notify('Google অ্যাকাউন্ট থেকে সাইন আউট হয়েছে');
    } catch {
      notify('সাইন আউট করতে সমস্যা হয়েছে');
    }
  }, [notify]);

  const handleAddReview = useCallback(
    ({
      rating,
      name,
      comment,
    }: {
      rating: number;
      name: string;
      comment: string;
    }) => {
      const displayName =
        name || (lang === 'bn' ? 'সন্তুষ্ট গ্রাহক' : 'Happy Customer');

      const newReview: CustomerReview = {
        id: `rev-${Date.now()}`,
        name: displayName,
        nameEn: displayName,
        rating,
        comment,
        commentEn: comment,
        createdAt: new Date().toISOString(),
      };

      setReviews((prev) => {
        const next = [newReview, ...prev].slice(0, 30);
        try {
          localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });

      notify(
        lang === 'bn'
          ? 'ধন্যবাদ! আপনার রেটিং ও রিভিউ সফলভাবে যুক্ত হয়েছে ⭐'
          : 'Thank you! Your rating & review has been published ⭐'
      );
    },
    [lang, notify]
  );

  const handleScrollToReviews = useCallback(() => {
    reviewsSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }, []);

  const launchWhatsAppModal = useCallback(
    (
      orderPayload: { receiptText: string; whatsappUrl: string },
      mode: OrderType = 'home_delivery'
    ) => {
      setWhatsappOrder({ ...orderPayload, orderType: mode });

      const link = document.createElement('a');
      link.href = orderPayload.whatsappUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
    []
  );

  const recordPermanentCloudOrder = useCallback(
    async (
      orderedCart: Record<string, number>,
      orderPricing: OrderPricing,
      normalizedCustomer: CustomerDetails,
      mode: OrderType = 'home_delivery'
    ): Promise<string> => {
      const docId = generateOrderDocId();
      const orderId = generateOrderCode();
      const items: CloudOrderItem[] = dishes
        .filter((d) => (orderedCart[d.id] ?? 0) > 0)
        .map((d) => {
          const qty = orderedCart[d.id] ?? 0;
          return {
            dishId: d.id,
            name: d.name,
            nameEn: getDishCopy(d, 'en').name,
            qty,
            unitPrice: d.price,
            lineTotal: d.price * qty,
          };
        });

      const isDineIn = mode === 'dine_in';
      const cleanTable = (normalizedCustomer.tableNumber || '').trim();
      const cleanKitchenNote = (normalizedCustomer.kitchenNote || '').trim();
      const loc = !isDineIn ? normalizedCustomer.location ?? null : null;
      const googleMapsUrl = loc ? buildGoogleMapsLink(loc.lat, loc.lng) : '';

      const orderRecord: CloudOrder = {
        docId,
        orderId,
        shopId: SHOP_ID,
        orderType: mode,
        tableNumber: isDineIn ? cleanTable : '',
        kitchenNote: isDineIn ? cleanKitchenNote : '',
        timestampMs: Date.now(),
        customerName:
          normalizedCustomer.name.trim() ||
          (isDineIn ? `অতিথি (Table ${cleanTable || '?'})` : 'Customer'),
        customerPhone: isDineIn ? '' : normalizedCustomer.phone,
        address: isDineIn
          ? `Dine-In • Table ${cleanTable || '?'}`
          : normalizedCustomer.address,
        distanceKm: loc ? loc.distanceKm : null,
        googleMapsUrl,
        items,
        finalTotal: orderPricing.finalTotal,
        spinReward: orderPricing.spinRewardActive
          ? orderPricing.spinRewardSummary
          : '',
        status: 'Pending',
        source: 'local',
      };

      // Immediately persist local fallback backup
      setLocalCloudOrders((prev) => {
        const next = [orderRecord, ...prev].slice(0, 100);
        try {
          localStorage.setItem(
            STORAGE_KEYS.CLOUD_ORDERS_CACHE,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage quota issues
        }
        return next;
      });

      // Save permanently to Firestore `shops/{SHOP_ID}/orders` BEFORE launching WhatsApp
      const result = await saveCloudOrderToFirestore(orderRecord);
      if (result.savedToCloud) {
        setLocalCloudOrders((prev) => {
          const next = prev.map((o) =>
            o.docId === docId ? { ...o, source: 'cloud' as const } : o
          );
          try {
            localStorage.setItem(
              STORAGE_KEYS.CLOUD_ORDERS_CACHE,
              JSON.stringify(next)
            );
          } catch {
            // Ignore storage errors
          }
          return next;
        });
      }

      return orderId;
    },
    [dishes]
  );

  const handleUpdateOrderStatus = useCallback(
    async (order: CloudOrder, nextStatus: OrderStatus) => {
      // Optimistically update local cache
      setLocalCloudOrders((prev) => {
        const exists = prev.some((o) => o.docId === order.docId);
        const next = exists
          ? prev.map((o) =>
              o.docId === order.docId ? { ...o, status: nextStatus } : o
            )
          : prev;
        try {
          localStorage.setItem(
            STORAGE_KEYS.CLOUD_ORDERS_CACHE,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage errors
        }
        return next;
      });

      if (order.source === 'cloud') {
        const res = await updateCloudOrderStatus(order.docId, nextStatus);
        if (res.updated) {
          notify(`✅ অর্ডার ${order.orderId} স্ট্যাটাস আপডেট হয়েছে: ${nextStatus}`);
        } else {
          notify(`⚠️ স্ট্যাটাস ক্লাউডে আপডেট হয়নি — ইন্টারনেট বা অনুমতি যাচাই করুন`);
        }
      } else {
        notify(`✅ অর্ডার ${order.orderId} স্ট্যাটাস আপডেট হয়েছে: ${nextStatus}`);
      }
    },
    [notify]
  );

  const handlePlaceOrder = useCallback(async () => {
    const soldOutInCart = dishes.filter(
      (d) => (cart[d.id] ?? 0) > 0 && d.inStock === false
    );
    if (soldOutInCart.length > 0) {
      const names = soldOutInCart.map((d) => getDishCopy(d, lang).name).join(', ');
      notify(
        isBn
          ? `🚫 "${names}" আজকের মতো শেষ হয়ে গেছে — অনুগ্রহ করে অন্য খাবার বেছে নিন।`
          : `🚫 "${names}" is currently Sold Out — please choose available dishes.`
      );
      return;
    }

    const effectiveMode: OrderType = !isHomeDeliveryEnabled
      ? 'dine_in'
      : orderType;
    const isDineIn = effectiveMode === 'dine_in';

    const errors: Partial<Record<keyof CustomerDetails | 'cart', string>> = {};

    if (pricing.itemCount === 0) {
      errors.cart = isBn
        ? 'অর্ডার করার আগে মেনু থেকে অন্তত ১টি খাবার নির্বাচন করুন।'
        : 'Please add at least 1 dish from the menu before placing an order.';
    }

    if (isDineIn) {
      if ((customer.tableNumber || '').trim().length === 0) {
        errors.tableNumber = isBn
          ? 'অনুগ্রহ করে আপনার টেবিল নম্বর সিলেক্ট করুন বা লিখুন।'
          : 'Please select or enter your table number.';
      }
    } else {
      if (customer.name.trim().length < 2) {
        errors.name = isBn
          ? 'অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।'
          : 'Please enter your full name.';
      }

      const phoneDigits = normalizePhoneDigits(customer.phone);
      if (phoneDigits.length !== 10) {
        errors.phone = isBn
          ? 'সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন।'
          : 'Please enter a valid 10-digit mobile number.';
      }

      if (customer.address.trim().length < 6) {
        errors.address = isBn
          ? 'গ্রামের নাম, পাড়া ও কাছের চিহ্ন স্পষ্ট করে লিখুন।'
          : 'Please enter your village/area and nearby landmark clearly.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      if (pricing.itemCount === 0) {
        notify(
          isBn
            ? 'প্রথমে মেনু থেকে পছন্দের খাবার যোগ করুন!'
            : 'Please add your favorite dishes from the menu first!'
        );
        window.scrollTo({ top: 260, behavior: 'smooth' });
      } else {
        notify(
          isDineIn
            ? isBn
              ? 'অনুগ্রহ করে আপনার টেবিল নম্বর নির্বাচন করুন'
              : 'Please select or enter your table number'
            : isBn
            ? 'অনুগ্রহ করে ডেলিভারি তথ্য সঠিকভাবে পূরণ করুন'
            : 'Please fill in your delivery details accurately'
        );
        deliverySectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }
      return;
    }

    const phoneDigits = normalizePhoneDigits(customer.phone);
    const refreshedLocation: CustomerLocation | null =
      !isDineIn && customer.location
        ? {
            lat: customer.location.lat,
            lng: customer.location.lng,
            distanceKm: calculateRoadDistanceKm(
              shop.shopLat,
              shop.shopLng,
              customer.location.lat,
              customer.location.lng
            ),
          }
        : null;

    const normalizedCustomer: CustomerDetails = {
      name: customer.name.trim(),
      phone: isDineIn ? customer.phone.trim() : phoneDigits,
      address: customer.address.trim(),
      location: refreshedLocation,
      tableNumber: (customer.tableNumber || '').trim(),
      kitchenNote: (customer.kitchenNote || '').trim(),
    };

    // 1. Permanently log order to Firestore (`shops/{SHOP_ID}/orders`) BEFORE opening WhatsApp
    const orderId = await recordPermanentCloudOrder(
      cart,
      pricing,
      normalizedCustomer,
      effectiveMode
    );

    // 2. Build WhatsApp receipt (KOT for Dine-In routed to Kitchen WhatsApp, or Home Delivery)
    const orderPayload = buildWhatsAppOrder(
      shop,
      dishes,
      cart,
      normalizedCustomer,
      effectiveWonPrizeId,
      pricing,
      lang,
      spinRewards,
      orderId,
      effectiveMode
    );

    persistOrderHistory(cart, pricing.finalTotal, normalizedCustomer);
    launchWhatsAppModal(orderPayload, effectiveMode);
  }, [
    cart,
    customer,
    dishes,
    effectiveWonPrizeId,
    isBn,
    isHomeDeliveryEnabled,
    lang,
    launchWhatsAppModal,
    notify,
    orderType,
    persistOrderHistory,
    pricing,
    recordPermanentCloudOrder,
    shop,
    spinRewards,
  ]);

  const buildCartFromSavedOrder = useCallback(
    (
      order: SavedOrder
    ): { nextCart: Record<string, number>; soldOutNames: string[] } => {
      const dishMap = new Map(dishes.map((d) => [d.id, d]));
      const nextCart: Record<string, number> = {};
      const soldOutNames: string[] = [];

      for (const item of order.items) {
        if (item.qty <= 0) continue;
        const liveDish = dishMap.get(item.dishId);
        if (!liveDish) continue;
        if (liveDish.inStock === false) {
          soldOutNames.push(getDishCopy(liveDish, lang).name);
          continue;
        }
        nextCart[item.dishId] = item.qty;
      }
      return { nextCart, soldOutNames };
    },
    [dishes, lang]
  );

  const handleLoadOrderToCart = useCallback(
    (order: SavedOrder) => {
      const { nextCart, soldOutNames } = buildCartFromSavedOrder(order);
      if (Object.keys(nextCart).length === 0) {
        notify(
          soldOutNames.length > 0
            ? isBn
              ? `🚫 আগের অর্ডারের খাবার (${soldOutNames.join(', ')}) আজকের মতো শেষ হয়ে গেছে!`
              : `🚫 Items from that order (${soldOutNames.join(', ')}) are currently Sold Out!`
            : isBn
            ? 'আগের অর্ডারের খাবারগুলো বর্তমানে মেনুতে পাওয়া যায়নি।'
            : 'Items from that previous order are no longer on the menu.'
        );
        return;
      }

      setCart(nextCart);
      setCustomer((prev) => ({
        name: prev.name.trim() ? prev.name : order.customer.name || '',
        phone: prev.phone.trim() ? prev.phone : order.customer.phone || '',
        address: prev.address.trim()
          ? prev.address
          : order.customer.address || '',
        location: prev.location ?? order.customer.location ?? null,
      }));
      setFormErrors({});

      notify(
        soldOutNames.length > 0
          ? isBn
            ? `কার্টে উপলব্ধ খাবার যোগ হয়েছে ("${soldOutNames.join(', ')}" আজ শেষ হওয়ায় বাদ দেওয়া হয়েছে)`
            : `Available items loaded to cart (skipped Sold Out: "${soldOutNames.join(', ')}")`
          : isBn
          ? 'আগের অর্ডারের খাবারগুলো কার্টে যোগ হয়েছে — চাইলে পরিবর্তন করুন!'
          : 'Previous order items loaded to cart — adjust anytime!'
      );
    },
    [buildCartFromSavedOrder, isBn, notify]
  );

  const handleQuickReorder = useCallback(
    async (order: SavedOrder) => {
      const { nextCart, soldOutNames } = buildCartFromSavedOrder(order);
      if (soldOutNames.length > 0) {
        notify(
          isBn
            ? `🚫 দুঃখিত! আগের অর্ডারের "${soldOutNames.join(', ')}" আজকের মতো শেষ (Sold Out)।`
            : `🚫 Sorry! "${soldOutNames.join(', ')}" from your previous order is currently Sold Out.`
        );
        return;
      }

      if (Object.keys(nextCart).length === 0) {
        notify(
          isBn
            ? 'আগের অর্ডারের খাবারগুলো বর্তমানে মেনুতে পাওয়া যায়নি।'
            : 'Items from that previous order are no longer on the menu.'
        );
        return;
      }

      const rawLocation = customer.location ?? order.customer.location ?? null;
      const refreshedLocation: CustomerLocation | null = rawLocation
        ? {
            lat: rawLocation.lat,
            lng: rawLocation.lng,
            distanceKm: calculateRoadDistanceKm(
              shop.shopLat,
              shop.shopLng,
              rawLocation.lat,
              rawLocation.lng
            ),
          }
        : null;

      const effectiveMode: OrderType = !isHomeDeliveryEnabled
        ? 'dine_in'
        : orderType;
      const isDineIn = effectiveMode === 'dine_in';

      const resolvedCustomer: CustomerDetails = {
        name: customer.name.trim() || order.customer.name || '',
        phone: normalizePhoneDigits(
          customer.phone.trim() || order.customer.phone || ''
        ),
        address: customer.address.trim() || order.customer.address || '',
        location: refreshedLocation,
        tableNumber:
          (customer.tableNumber || '').trim() ||
          order.customer.tableNumber ||
          '',
        kitchenNote: (customer.kitchenNote || '').trim(),
      };

      setCart(nextCart);
      setCustomer(resolvedCustomer);
      setFormErrors({});

      const missingDetails = isDineIn
        ? !resolvedCustomer.tableNumber
        : resolvedCustomer.name.length < 2 ||
          resolvedCustomer.phone.length !== 10 ||
          resolvedCustomer.address.length < 6;

      if (missingDetails) {
        notify(
          isDineIn
            ? isBn
              ? 'খাবার কার্টে যোগ হয়েছে — টেবিল নম্বর নির্বাচন করে অর্ডার করুন'
              : 'Items loaded — please select your table number to order'
            : isBn
            ? 'খাবার কার্টে যোগ হয়েছে — অর্ডার করতে ডেলিভারি তথ্য সম্পূর্ণ করুন'
            : 'Items loaded — please complete your delivery details to order'
        );
        deliverySectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
        return;
      }

      // Recalculate fresh total with current menu prices & current Packaging/GST config
      const freshPricing = calculateOrderPricing(
        dishes,
        nextCart,
        effectiveWonPrizeId,
        shop,
        lang,
        spinRewards
      );

      // Save permanently to Firestore (`shops/{SHOP_ID}/orders`) BEFORE opening WhatsApp
      const orderId = await recordPermanentCloudOrder(
        nextCart,
        freshPricing,
        resolvedCustomer,
        effectiveMode
      );

      const orderPayload = buildWhatsAppOrder(
        shop,
        dishes,
        nextCart,
        resolvedCustomer,
        effectiveWonPrizeId,
        freshPricing,
        lang,
        spinRewards,
        orderId,
        effectiveMode
      );

      persistOrderHistory(nextCart, freshPricing.finalTotal, resolvedCustomer);
      launchWhatsAppModal(orderPayload, effectiveMode);
    },
    [
      buildCartFromSavedOrder,
      customer,
      dishes,
      effectiveWonPrizeId,
      isBn,
      isHomeDeliveryEnabled,
      lang,
      launchWhatsAppModal,
      notify,
      orderType,
      persistOrderHistory,
      recordPermanentCloudOrder,
      shop,
      spinRewards,
    ]
  );

  const developerInquiryUrl = useMemo(() => {
    const devPhone =
      developerControl.developerWhatsapp.replace(/\D/g, '') || '918649853354';
    const devName =
      developerControl.developerBrandName.trim() || 'Soumdip Digital';
    const text = isBn
      ? `নমস্কার ${devName}! আমি "${shop.name}"-এর অনলাইন ফুড অর্ডার ও স্পিন হুইল অ্যাপটি দেখলাম। আমার দোকানের জন্য এমন একটি অ্যাপ বানাতে চাই। বিস্তারিত জানাবেন।`
      : `Hello ${devName}! I saw the digital menu & WhatsApp ordering app for "${shopCopy.name}". I want to build a similar app for my shop. Please share details.`;
    return `https://wa.me/${devPhone}?text=${encodeURIComponent(text)}`;
  }, [developerControl, isBn, shop.name, shopCopy.name]);

  useEffect(() => {
    const handlePopState = () => {
      setIsNotFoundRoute(isUnknownAppPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (isNotFoundRoute) {
    return (
      <NotFoundPage
        lang={lang}
        shopName={shopCopy.name}
        onGoHome={() => {
          try {
            window.history.replaceState(null, '', '/');
          } catch {
            // Ignore history API restrictions
          }
          setIsNotFoundRoute(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFDF7] dark:bg-[#120B18] text-[#271033] dark:text-[#FEF9F0] pb-40 transition-colors duration-200">
      {/* Celebratory Confetti Overlay */}
      <ConfettiBurst
        active={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] bg-[#3B0764] text-[#FFFDF7] px-4 py-2.5 rounded-xl shadow-xl border border-[#F59E0B]/55 text-sm font-semibold text-center"
        >
          {toastMessage}
        </div>
      )}

      {/* Hero Header + Live Winners Ticker */}
      <HeroHeader
        shop={shop}
        lang={lang}
        onToggleLanguage={handleToggleLanguage}
        isDarkMode={isDarkMode}
        onToggleDarkMode={handleToggleDarkMode}
        isSpinWheelEnabled={isSpinWheelEnabled}
        hasWonToday={Boolean(effectiveWonPrizeId)}
        onOpenSpin={() => setSpinModalOpen(true)}
        liveRating={averageRating}
        totalReviews={totalReviewCount}
        onRatingClick={handleScrollToReviews}
      />

      {/* Inline Mango-Saffron Won Reward Voucher above Menu */}
      {isSpinWheelEnabled && wonSliceCopy && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-3">
          <div className="rounded-2xl bg-[#FFF9EB] dark:bg-[#221230] border border-[#F59E0B]/45 dark:border-[#FBBF24]/35 px-4 py-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24] shrink-0" />
                <p className="text-xs sm:text-sm font-bold text-[#271033] dark:text-[#FEF9F0] truncate">
                  {pricing.spinRewardActive
                    ? isBn
                      ? '✅ সক্রিয় পুরস্কার: '
                      : '✅ Active Reward: '
                    : isBn
                    ? '🎁 জিতেছেন: '
                    : '🎁 You Won: '}
                  <span className="text-[#3B0764] dark:text-[#FBBF24]">
                    {wonSliceCopy.shortTitle}
                  </span>
                  {pricing.spinRewardHint && (
                    <span className="hidden sm:inline font-medium text-[#6B5478] dark:text-[#C4B3D1] ml-2">
                      — {pricing.spinRewardHint}
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSpinModalOpen(true)}
                className="text-xs font-bold text-[#EA580C] dark:text-[#FBBF24] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isBn ? 'বিস্তারিত' : 'Details'}
              </button>
            </div>
            {pricing.spinRewardHint && (
              <div className="sm:hidden pt-1 text-[11px] font-medium text-[#6B5478] dark:text-[#C4B3D1] truncate">
                {pricing.spinRewardHint}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main>
        {/* Previous Orders & 1-Tap Re-Order Card (visible when at least 1 saved order exists) */}
        <RepeatOrderCard
          orders={savedOrders}
          dishes={dishes}
          lang={lang}
          onQuickReorder={handleQuickReorder}
          onLoadToCart={handleLoadOrderToCart}
        />

        <MenuSection
          dishes={dishes}
          menuCategories={menuCategories}
          lang={lang}
          dietFilter={dietFilter}
          onDietFilterChange={setDietFilter}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          cart={cart}
          onUpdateQty={handleUpdateQty}
        />

        <DeliveryCheckoutSection
          sectionRef={deliverySectionRef}
          shop={shop}
          lang={lang}
          isHomeDeliveryEnabled={isHomeDeliveryEnabled}
          orderType={orderType}
          onOrderTypeChange={handleOrderTypeChange}
          dishes={dishes}
          cart={cart}
          pricing={pricing}
          customer={customer}
          errors={formErrors}
          onCustomerChange={handleCustomerChange}
          onLocationChange={handleLocationChange}
          onPlaceOrder={handlePlaceOrder}
        />

        {/* Live Customer Rating & Quick Review Section */}
        <ReviewsSection
          sectionRef={reviewsSectionRef}
          lang={lang}
          reviews={reviews}
          averageRating={averageRating}
          totalReviewCount={totalReviewCount}
          onAddReview={handleAddReview}
        />
      </main>

      {/* Clean Footer with Hidden 5-Tap Secret Trigger & Clickable Developer Credit Badge */}
      <footer className="max-w-5xl mx-auto px-4 sm:px-6 mt-12 pt-7 border-t border-[#FDE68A] dark:border-purple-300/15 text-center space-y-4">
        <div
          onClick={handleSecretFooterTap}
          className="inline-block select-none"
        >
          <p className="font-display text-base font-bold text-[#3B0764] dark:text-[#FBBF24]">
            {shopCopy.name}
          </p>
          <p className="text-xs text-[#6B5478] dark:text-[#C4B3D1] mt-1">
            📍 {shopCopy.address} •{' '}
            {isBn
              ? 'প্রতিদিন সকাল ১১টা – রাত ১১টা'
              : 'Open Daily 11:00 AM – 11:00 PM'}
          </p>
          <p className="text-[11px] text-[#8E769C] dark:text-[#9D89AD] mt-2">
            © {new Date().getFullYear()} {shopCopy.name} •{' '}
            {isBn ? 'সর্বস্বত্ব সংরক্ষিত' : 'All Rights Reserved'}
          </p>
        </div>

        {/* Sleek Developer Credit Footer Badge */}
        <div className="pt-1 flex justify-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 px-4 py-2 rounded-2xl bg-white dark:bg-[#1C1226] border border-[#FDE68A] dark:border-purple-300/15 shadow-xs text-[11px] sm:text-xs">
            <span
              onClick={handleSecretFooterTap}
              className="font-bold text-[#271033] dark:text-[#FEF9F0] select-none cursor-default"
            >
              ⚡ Powered by{' '}
              <span className="text-[#EA580C] dark:text-[#FBBF24]">
                {developerControl.developerBrandName}
              </span>
            </span>
            <span className="text-[#E7D8BE] dark:text-purple-700 select-none">
              •
            </span>
            <a
              href={developerInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#6B21A8] dark:text-[#FBBF24] hover:underline transition-colors"
            >
              {isBn
                ? 'আপনার দোকানের জন্য এমন অ্যাপ বানাতে ক্লিক করুন'
                : 'Want an app like this for your shop? Click here'}
            </a>
          </div>
        </div>
      </footer>

      {/* Floating Spin & Win Reopen Trigger Button (hidden when disabled by Developer) */}
      {isSpinWheelEnabled && !spinModalOpen && !subscriptionState.blocked && (
        <button
          type="button"
          onClick={() => setSpinModalOpen(true)}
          aria-label={isBn ? 'স্পিন অ্যান্ড উইন খুলুন' : 'Open Spin & Win'}
          className="fixed right-4 bottom-28 sm:bottom-24 z-30 min-h-[46px] px-4 py-2 rounded-full bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-95 text-white font-extrabold text-xs sm:text-sm shadow-[0_8px_22px_-4px_rgba(234,88,12,0.55)] border-2 border-[#FFFDF7] dark:border-[#120B18] flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <Gift className="w-4 h-4 text-[#FEF3C7] shrink-0" />
          <span>
            {effectiveWonPrizeId
              ? isBn
                ? 'পুরস্কার'
                : 'My Prize'
              : isBn
              ? 'স্পিন করুন!'
              : 'Spin & Win!'}
          </span>
        </button>
      )}

      {/* Fixed Bottom Checkout Bar + Dynamic Mode Strip */}
      {!subscriptionState.blocked && (
        <BottomCheckoutBar
          shop={shop}
          lang={lang}
          isHomeDeliveryEnabled={isHomeDeliveryEnabled}
          orderType={orderType}
          tableNumber={customer.tableNumber}
          pricing={pricing}
          onCheckoutClick={handlePlaceOrder}
        />
      )}

      {/* Spin & Win Modal (hidden when disabled by Developer) */}
      <SpinWheelModal
        isOpen={isSpinWheelEnabled && spinModalOpen && !subscriptionState.blocked}
        lang={lang}
        spinRewards={spinRewards}
        onClose={() => setSpinModalOpen(false)}
        wonPrizeId={effectiveWonPrizeId}
        onWin={handleSpinWin}
      />

      {/* WhatsApp Receipt / KOT Confirmation Modal */}
      <WhatsAppOrderModal
        isOpen={Boolean(whatsappOrder) && !subscriptionState.blocked}
        lang={lang}
        orderType={whatsappOrder?.orderType}
        receiptText={whatsappOrder?.receiptText ?? ''}
        whatsappUrl={whatsappOrder?.whatsappUrl ?? ''}
        onClose={() => setWhatsappOrder(null)}
      />

      {/* Full-Screen Service Paused / Subscription Expired Overlay */}
      {subscriptionState.blocked && subscriptionState.reason && (
        <ServicePausedOverlay
          shopName={shopCopy.name}
          developerControl={developerControl}
          reason={subscriptionState.reason}
          lang={lang}
          onSecretCreditTap={handleSecretFooterTap}
        />
      )}

      {/* Unified Hidden PIN Gate Modal (Shop Owner Admin & Developer Control) */}
      <SecretPinModal
        isOpen={pinModalOpen}
        adminPin={shop.adminPin || DEFAULT_ADMIN_PIN}
        developerPin={DEFAULT_DEVELOPER_PIN}
        onClose={() => setPinModalOpen(false)}
        onUnlock={handlePinUnlock}
      />

      {/* Shop Owner Admin Panel Modal */}
      <AdminPanelModal
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        shop={shop}
        dishes={dishes}
        menuCategories={menuCategories}
        spinRewards={spinRewards}
        isSpinWheelEnabled={isSpinWheelEnabled}
        orders={allAdminOrders}
        ordersError={ordersError}
        onSaveShop={handleSaveShop}
        onSaveDishes={handleSaveDishes}
        onSaveMenuCategories={handleSaveMenuCategories}
        onSaveSpinRewards={handleSaveSpinRewards}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        adminUser={adminUser}
        cloudStatus={cloudStatus}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onNotify={notify}
      />

      {/* Dedicated Developer Control Panel Modal */}
      <DeveloperControlModal
        isOpen={devPanelOpen}
        onClose={() => setDevPanelOpen(false)}
        developerControl={developerControl}
        onSaveDeveloperControl={handleSaveDeveloperControl}
        onPushAllToCloud={handlePushAllToCloud}
        adminUser={adminUser}
        cloudStatus={cloudStatus}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onNotify={notify}
      />
    </div>
  );
}
