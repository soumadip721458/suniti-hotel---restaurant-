import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardList,
  Cloud,
  CloudOff,
  Crosshair,
  ExternalLink,
  Gift,
  ImagePlus,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Store,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  DEFAULT_MENU,
  DEFAULT_MENU_CATEGORIES,
  DEFAULT_SHOP_CONFIG,
  SPIN_SLICES,
  inferDietType,
  normalizeDishCategory,
} from '../data/defaults';
import {
  SHOP_ID,
  isFirebaseConfigured,
  type CloudWriteResult,
} from '../firebase';
import type {
  CloudOrder,
  CloudSyncStatus,
  DietType,
  Dish,
  DishBadge,
  DishCategory,
  ExtraChargeType,
  OrderStatus,
  ShopConfig,
  SpinSlice,
} from '../types';
import {
  compressImageFile,
  formatRupees,
  toBengaliDigits,
} from '../utils/bengali';
import { buildGoogleMapsLink, requestCurrentPosition } from '../utils/geo';
import { formatServiceChargeLabel } from '../utils/pricing';
import { FoodImage } from './FoodImage';
import { LiveOrdersTab } from './LiveOrdersTab';
import { DietSymbol } from './MenuSection';
import { TableQrCard } from './TableQrCard';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: ShopConfig;
  dishes: Dish[];
  menuCategories: string[];
  spinRewards: SpinSlice[];
  isSpinWheelEnabled: boolean;
  orders: CloudOrder[];
  ordersError: string | null;
  onSaveShop: (nextShop: ShopConfig) => Promise<CloudWriteResult>;
  onSaveDishes: (nextDishes: Dish[]) => Promise<CloudWriteResult>;
  onSaveMenuCategories: (
    nextCategories: string[]
  ) => Promise<CloudWriteResult>;
  onSaveSpinRewards: (nextRewards: SpinSlice[]) => Promise<CloudWriteResult>;
  onUpdateOrderStatus: (
    order: CloudOrder,
    nextStatus: OrderStatus
  ) => Promise<void>;
  adminUser: User | null;
  cloudStatus: CloudSyncStatus;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onNotify: (message: string) => void;
}

type AdminTab = 'orders' | 'shop' | 'menu' | 'spin' | 'qr';

interface DishFormState {
  id: string | null;
  name: string;
  category: DishCategory;
  dietType: DietType;
  price: string;
  oldPrice: string;
  description: string;
  image: string;
  badge: DishBadge;
  inStock: boolean;
}

function createEmptyDishForm(categories: string[]): DishFormState {
  return {
    id: null,
    name: '',
    category: categories[0] || DEFAULT_MENU_CATEGORIES[0],
    dietType: 'non-veg',
    price: '',
    oldPrice: '',
    description: '',
    image: '',
    badge: '',
    inStock: true,
  };
}

export function AdminPanelModal({
  isOpen,
  onClose,
  shop,
  dishes,
  menuCategories,
  spinRewards,
  isSpinWheelEnabled,
  orders,
  ordersError,
  onSaveShop,
  onSaveDishes,
  onSaveMenuCategories,
  onSaveSpinRewards,
  onUpdateOrderStatus,
  adminUser,
  cloudStatus,
  onSignInGoogle,
  onSignOutGoogle,
  onNotify,
}: AdminPanelModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudFeedback, setCloudFeedback] = useState<{
    type: 'saving' | 'success' | 'error';
    message: string;
    detail?: string;
  } | null>(null);

  // Section A: Shop Branding & GPS Form
  const [shopDraft, setShopDraft] = useState<ShopConfig>(shop);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [capturingGps, setCapturingGps] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Section B: Menu Categories & Dish Management Form
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [dishForm, setDishForm] = useState<DishFormState>(() =>
    createEmptyDishForm(menuCategories)
  );
  const [uploadingDishImg, setUploadingDishImg] = useState(false);
  const [dishFormError, setDishFormError] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Section C: Spin Rewards Draft
  const [rewardsDraft, setRewardsDraft] = useState<SpinSlice[]>(spinRewards);

  useEffect(() => {
    if (isOpen) {
      setShopDraft(shop);
      setRewardsDraft(spinRewards);
      setCategoryError('');
    }
  }, [isOpen, shop, spinRewards]);

  useEffect(() => {
    if (
      !dishForm.id &&
      menuCategories.length > 0 &&
      !menuCategories.includes(dishForm.category)
    ) {
      setDishForm((prev) => ({ ...prev, category: menuCategories[0] }));
    }
  }, [dishForm.category, dishForm.id, menuCategories]);

  useEffect(() => {
    if (!isOpen) {
      setCloudFeedback(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isSpinWheelEnabled && activeTab === 'spin') {
      setActiveTab('orders');
    }
  }, [isSpinWheelEnabled, activeTab]);

  if (!isOpen) return null;

  const isSavingCloud = cloudFeedback?.type === 'saving';

  const runCloudSave = async (
    action: () => Promise<CloudWriteResult>
  ): Promise<CloudWriteResult> => {
    setCloudFeedback({
      type: 'saving',
      message: '☁️ Firestore ক্লাউডে সেভ হচ্ছে...',
    });
    try {
      const res = await action();
      if (res.synced) {
        setCloudFeedback({
          type: 'success',
          message: '✅ ক্লাউডে সেভ হয়েছে — সব ফোনে আপডেট হয়েছে!',
        });
      } else {
        const friendlyDetail =
          res.reason === 'permission_denied'
            ? 'অনুমতি যাচাই করা যায়নি — অনুগ্রহ করে Google অ্যাকাউন্ট দিয়ে লগইন করে আবার চেষ্টা করুন।'
            : res.reason === 'not_configured'
            ? 'ক্লাউড সংযোগ সক্রিয় নেই — পরিবর্তনটি এই ডিভাইসে সংরক্ষিত আছে।'
            : 'নেটওয়ার্ক বা সার্ভার সংযোগে সাময়িক সমস্যা হয়েছে — একটু পরে আবার চেষ্টা করুন।';
        setCloudFeedback({
          type: 'error',
          message: '⚠️ ক্লাউড সেভ সম্পন্ন হয়নি (লোকাল স্টোরেজে সেভ আছে)',
          detail: friendlyDetail,
        });
      }
      return res;
    } catch {
      setCloudFeedback({
        type: 'error',
        message: '⚠️ ক্লাউড সেভ সম্পন্ন হয়নি',
        detail: 'নেটওয়ার্ক সংযোগ পরীক্ষা করে অনুগ্রহ করে আবার চেষ্টা করুন।',
      });
      return { synced: false, reason: 'failed' };
    }
  };

  const handleClose = () => {
    setConfirmReset(false);
    setPendingDeleteId(null);
    setCloudFeedback(null);
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await onSignInGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    try {
      await onSignOutGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleHeroFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const dataUrl = await compressImageFile(file, 720, 0.7);
      setShopDraft((prev) => ({ ...prev, heroImage: dataUrl }));
      onNotify('দোকানের নতুন ছবি আপলোড হয়েছে — সেভ করুন');
    } catch {
      onNotify('ছবি আপলোড করতে সমস্যা হয়েছে, আবার চেষ্টা করুন');
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const buildCleanedShop = (draft: ShopConfig): ShopConfig => {
    const numericCharge = Number(draft.serviceChargeValue);
    const rawLat = Number(draft.shopLat);
    const rawLng = Number(draft.shopLng);
    const rawMaxKm = Number(draft.maxDeliveryKm);

    const shopLat =
      Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90
        ? Number(rawLat.toFixed(6))
        : DEFAULT_SHOP_CONFIG.shopLat;
    const shopLng =
      Number.isFinite(rawLng) && rawLng >= -180 && rawLng <= 180
        ? Number(rawLng.toFixed(6))
        : DEFAULT_SHOP_CONFIG.shopLng;
    const maxDeliveryKm =
      Number.isFinite(rawMaxKm) && rawMaxKm > 0 && rawMaxKm <= 100
        ? Number(rawMaxKm.toFixed(1))
        : DEFAULT_SHOP_CONFIG.maxDeliveryKm;

    const rawKitchenPhone = (draft.kitchenWhatsapp || '').replace(/\D/g, '');
    const kitchenWhatsapp = rawKitchenPhone.length >= 7 ? rawKitchenPhone : '';

    return {
      name: draft.name.trim() || DEFAULT_SHOP_CONFIG.name,
      nameEn:
        draft.nameEn !== undefined
          ? draft.nameEn.trim()
          : DEFAULT_SHOP_CONFIG.nameEn || 'Suniti Hotel & Restaurant',
      subtitle:
        draft.subtitle !== undefined
          ? draft.subtitle.trim()
          : DEFAULT_SHOP_CONFIG.subtitle || '',
      address: draft.address.trim() || DEFAULT_SHOP_CONFIG.address,
      rating: draft.rating.trim() || DEFAULT_SHOP_CONFIG.rating,
      statusText: draft.statusText.trim() || DEFAULT_SHOP_CONFIG.statusText,
      whatsappNumber:
        draft.whatsappNumber.replace(/\D/g, '') ||
        DEFAULT_SHOP_CONFIG.whatsappNumber,
      kitchenWhatsapp,
      isHomeDeliveryEnabled:
        draft.isHomeDeliveryEnabled === undefined
          ? true
          : Boolean(draft.isHomeDeliveryEnabled),
      heroImage: draft.heroImage.trim() || DEFAULT_SHOP_CONFIG.heroImage,
      serviceChargeEnabled: Boolean(draft.serviceChargeEnabled),
      serviceChargeType: draft.serviceChargeType,
      serviceChargeValue:
        Number.isFinite(numericCharge) && numericCharge >= 0
          ? numericCharge
          : DEFAULT_SHOP_CONFIG.serviceChargeValue,
      serviceChargeLabel:
        draft.serviceChargeLabel.trim() ||
        DEFAULT_SHOP_CONFIG.serviceChargeLabel,
      deliveryRadiusText:
        draft.deliveryRadiusText.trim() ||
        `${toBengaliDigits(maxDeliveryKm)} কিমি`,
      shopLat,
      shopLng,
      maxDeliveryKm,
    };
  };

  const handleCaptureShopGps = async () => {
    setCapturingGps(true);
    try {
      const fix = await requestCurrentPosition('bn');
      const updatedDraft: ShopConfig = {
        ...shopDraft,
        shopLat: fix.lat,
        shopLng: fix.lng,
      };
      setShopDraft(updatedDraft);
      const cleaned = buildCleanedShop(updatedDraft);
      const res = await runCloudSave(() => onSaveShop(cleaned));
      if (res.synced) {
        onNotify(
          `✅ ক্লাউডে সেভ হয়েছে — GPS (${fix.lat.toFixed(4)}, ${fix.lng.toFixed(4)})`
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'GPS লোকেশন নেওয়া যায়নি — ম্যানুয়ালি Latitude/Longitude লিখুন'
      );
    } finally {
      setCapturingGps(false);
    }
  };

  const handleSaveShopClick = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedShop = buildCleanedShop(shopDraft);
    await runCloudSave(() => onSaveShop(cleanedShop));
  };

  const handleResetDefaults = async () => {
    setShopDraft(DEFAULT_SHOP_CONFIG);
    setRewardsDraft(SPIN_SLICES);
    setDishForm(createEmptyDishForm(DEFAULT_MENU_CATEGORIES));
    setConfirmReset(false);
    await runCloudSave(async () => {
      const shopRes = await onSaveShop(DEFAULT_SHOP_CONFIG);
      if (!shopRes.synced) return shopRes;
      const catRes = await onSaveMenuCategories(DEFAULT_MENU_CATEGORIES);
      if (!catRes.synced) return catRes;
      const menuRes = await onSaveDishes(DEFAULT_MENU);
      if (!menuRes.synced) return menuRes;
      return onSaveSpinRewards(SPIN_SLICES);
    });
  };

  const handleSaveSpinRewardsClick = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rewardsDraft.map((s) => ({
      ...s,
      shortTitle: s.shortTitle.trim() || s.wheelLabel.replace(/\n/g, ' '),
      fullLabel: s.shortTitle.trim() || s.fullLabel,
      conditionText: s.conditionText.trim(),
      weight: Math.max(0, Math.min(100, Math.round(Number(s.weight) || 0))),
    }));
    await runCloudSave(() => onSaveSpinRewards(cleaned));
  };

  const handleDishImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDishImg(true);
    try {
      const dataUrl = await compressImageFile(file, 640, 0.7);
      setDishForm((prev) => ({ ...prev, image: dataUrl }));
      onNotify('খাবারের ছবি যুক্ত হয়েছে');
    } catch {
      onNotify('ছবি প্রসেস করতে সমস্যা হয়েছে');
    } finally {
      setUploadingDishImg(false);
      e.target.value = '';
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCategoryInput.trim().slice(0, 60);
    if (!cleaned) {
      setCategoryError('নতুন ক্যাটাগরির নাম লিখুন।');
      return;
    }
    const normalized = normalizeDishCategory(cleaned);
    const exists = menuCategories.some(
      (cat) => cat.trim().toLowerCase() === normalized.toLowerCase()
    );
    if (exists) {
      setCategoryError(`"${normalized}" ক্যাটাগরি ইতিমধ্যেই রয়েছে।`);
      return;
    }
    if (menuCategories.length >= 30) {
      setCategoryError('সর্বোচ্চ ৩০টি ক্যাটাগরি যোগ করা যাবে।');
      return;
    }

    const nextCategories = [...menuCategories, normalized];
    setNewCategoryInput('');
    setCategoryError('');
    const res = await runCloudSave(() => onSaveMenuCategories(nextCategories));
    if (res.synced) {
      onNotify(`✅ "${normalized}" ক্যাটাগরি যুক্ত হয়েছে!`);
    }
  };

  const handleDeleteCategory = async (categoryToDelete: string) => {
    if (menuCategories.length <= 1) {
      setCategoryError('অন্তত ১টি ক্যাটাগরি থাকতে হবে।');
      return;
    }
    const dishesUsingCat = dishes.filter(
      (d) => normalizeDishCategory(d.category) === categoryToDelete
    );
    if (dishesUsingCat.length > 0) {
      setCategoryError(
        `"${categoryToDelete}" ক্যাটাগরিতে ${toBengaliDigits(
          dishesUsingCat.length
        )}টি খাবার রয়েছে — মুছতে হলে আগে সেই খাবারগুলোর ক্যাটাগরি পরিবর্তন করুন।`
      );
      return;
    }

    const nextCategories = menuCategories.filter(
      (cat) => cat !== categoryToDelete
    );
    setCategoryError('');
    if (dishForm.category === categoryToDelete && nextCategories[0]) {
      setDishForm((prev) => ({ ...prev, category: nextCategories[0] }));
    }
    const res = await runCloudSave(() => onSaveMenuCategories(nextCategories));
    if (res.synced) {
      onNotify(`🗑️ "${categoryToDelete}" ক্যাটাগরি মুছে ফেলা হয়েছে।`);
    }
  };

  const handleEditDish = (dish: Dish) => {
    setDishForm({
      id: dish.id,
      name: dish.name,
      category: normalizeDishCategory(dish.category),
      dietType: inferDietType(dish),
      price: String(dish.price),
      oldPrice: dish.oldPrice ? String(dish.oldPrice) : '',
      description: dish.description,
      image: dish.image,
      badge: dish.badge ?? '',
      inStock: dish.inStock !== false,
    });
    setDishFormError('');
  };

  const handleToggleDishStock = async (dish: Dish) => {
    const currentlyInStock = dish.inStock !== false;
    const nextInStock = !currentlyInStock;
    const nextDishes = dishes.map((d) =>
      d.id === dish.id ? { ...d, inStock: nextInStock } : d
    );
    if (dishForm.id === dish.id) {
      setDishForm((prev) => ({ ...prev, inStock: nextInStock }));
    }
    const res = await runCloudSave(() => onSaveDishes(nextDishes));
    if (res.synced) {
      onNotify(
        nextInStock
          ? `✅ "${dish.name}" উপলব্ধ (In Stock) — ক্লাউডে সেভ হয়েছে!`
          : `🚫 "${dish.name}" শেষ (Sold Out) — ক্লাউডে সেভ হয়েছে!`
      );
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = dishForm.name.trim();
    const price = Number(dishForm.price);
    const oldPrice = dishForm.oldPrice.trim() ? Number(dishForm.oldPrice) : undefined;

    if (!name) {
      setDishFormError('খাবারের নাম লিখুন।');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setDishFormError('সঠিক মূল্য (₹) লিখুন।');
      return;
    }

    const existingDish = dishForm.id
      ? dishes.find((d) => d.id === dishForm.id)
      : undefined;

    const cleanCategory = normalizeDishCategory(
      dishForm.category || menuCategories[0] || DEFAULT_MENU_CATEGORIES[0]
    );

    const nextDish: Dish = {
      id: dishForm.id || `dish-${Date.now()}`,
      name,
      ...(existingDish?.nameEn ? { nameEn: existingDish.nameEn } : {}),
      category: cleanCategory,
      dietType: dishForm.dietType,
      price: Math.round(price),
      oldPrice:
        oldPrice && Number.isFinite(oldPrice) && oldPrice > price
          ? Math.round(oldPrice)
          : undefined,
      description:
        dishForm.description.trim() || 'আমাদের তাজা ও সুস্বাদু স্পেশাল পদ।',
      ...(existingDish?.descriptionEn
        ? { descriptionEn: existingDish.descriptionEn }
        : {}),
      image:
        dishForm.image.trim() ||
        'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80',
      badge: dishForm.badge,
      inStock: dishForm.inStock,
    };

    const nextList = dishForm.id
      ? dishes.map((d) => (d.id === dishForm.id ? nextDish : d))
      : [nextDish, ...dishes];

    setDishForm(createEmptyDishForm(menuCategories));
    setDishFormError('');

    await runCloudSave(() => onSaveDishes(nextList));
  };

  const handleDeleteDish = async (dishId: string) => {
    setPendingDeleteId(null);
    if (dishForm.id === dishId) {
      setDishForm(createEmptyDishForm(menuCategories));
    }
    await runCloudSave(() =>
      onSaveDishes(dishes.filter((d) => d.id !== dishId))
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1d1e2c]/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#1a1b26] rounded-3xl shadow-2xl overflow-hidden border border-black/10 dark:border-white/10 max-h-[92vh] flex flex-col text-[#1d1e2c] dark:text-slate-100">
        {/* Header */}
        <div className="bg-[#1d1e2c] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#ff9f1c] text-[#1d1e2c] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="admin-modal-title" className="text-lg font-bold leading-tight truncate">
                মালিক / অ্যাডমিন ড্যাশবোর্ড
              </h2>
              <p className="text-xs text-white/75 truncate">
                {isFirebaseConfigured
                  ? `☁️ লাইভ ক্লাউড সিঙ্ক চালু (shops/${SHOP_ID}) • সব ডিভাইসে রিয়েল-টাইম আপডেট`
                  : 'স্থানীয় সেভ চালু (LocalStorage Fallback)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="বন্ধ করুন"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Firebase Cloud Sync Strip */}
        <div className="bg-[#141520] text-white px-4 py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {isFirebaseConfigured && cloudStatus !== 'error' ? (
              <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="truncate text-white/90">
              {isFirebaseConfigured
                ? adminUser
                  ? `Firestore Cloud Sync চালু • ${adminUser.email}`
                  : `☁️ Direct Cloud Sync চালু (shops/${SHOP_ID}) • অর্ডার লগের জন্য ঐচ্ছিক Google লগইন`
                : 'LocalStorage Fallback Mode'}
            </span>
          </div>
          {isFirebaseConfigured &&
            (adminUser ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignOut}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignIn}
                className="px-3 py-1 rounded-lg bg-[#ff9f1c] hover:bg-[#f2910d] text-[#1d1e2c] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authBusy ? 'লগইন...' : 'Google লগইন (ঐচ্ছিক)'}</span>
              </button>
            ))}
        </div>

        {/* Admin Section Tabs */}
        <div className="bg-[#f4f5f7] dark:bg-[#141520] px-4 py-2.5 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {(() => {
            const pendingCount = orders.filter(
              (o) => o.status === 'Pending'
            ).length;
            return (
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-[#d90429] text-white shadow-sm'
                    : 'bg-white dark:bg-[#1a1b26] text-[#1d1e2c] dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#232436]'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>📋 অর্ডার লিস্ট</span>
                {pendingCount > 0 && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
                      activeTab === 'orders'
                        ? 'bg-[#ffd166] text-[#1d1e2c]'
                        : 'bg-[#d90429] text-white'
                    }`}
                  >
                    {toBengaliDigits(pendingCount)}
                  </span>
                )}
              </button>
            );
          })()}

          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'shop'
                ? 'bg-[#1d1e2c] dark:bg-[#ff9f1c] text-white dark:text-[#1d1e2c] shadow-sm'
                : 'bg-white dark:bg-[#1a1b26] text-[#1d1e2c] dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#232436]'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>🏪 দোকানের তথ্য</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'menu'
                ? 'bg-[#1d1e2c] dark:bg-[#ff9f1c] text-white dark:text-[#1d1e2c] shadow-sm'
                : 'bg-white dark:bg-[#1a1b26] text-[#1d1e2c] dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#232436]'
            }`}
          >
            <UtensilsCrossed className="w-4 h-4" />
            <span>🍽️ মেনু ম্যানেজ</span>
          </button>

          {isSpinWheelEnabled && (
            <button
              type="button"
              onClick={() => setActiveTab('spin')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'spin'
                  ? 'bg-[#1d1e2c] dark:bg-[#ff9f1c] text-white dark:text-[#1d1e2c] shadow-sm'
                  : 'bg-white dark:bg-[#1a1b26] text-[#1d1e2c] dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#232436]'
              }`}
            >
              <Gift className="w-4 h-4" />
              <span>🎁 স্পিন অফার</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('qr')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'qr'
                ? 'bg-[#1d1e2c] dark:bg-[#ff9f1c] text-white dark:text-[#1d1e2c] shadow-sm'
                : 'bg-white dark:bg-[#1a1b26] text-[#1d1e2c] dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#232436]'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>📲 Table QR</span>
          </button>
        </div>

        {/* Explicit Firestore Cloud Save Status Banner */}
        {cloudFeedback && (
          <div
            role={cloudFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`px-4 py-2.5 border-b text-xs sm:text-sm font-bold flex items-start justify-between gap-2 shrink-0 ${
              cloudFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : cloudFeedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-[#b30322]'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {cloudFeedback.type === 'saving' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5 text-amber-700" />
              ) : cloudFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#d90429]" />
              )}
              <div className="min-w-0">
                <p className="leading-snug">{cloudFeedback.message}</p>
                {cloudFeedback.detail && (
                  <p className="mt-1 font-mono text-[11px] font-medium text-red-800/90 break-all">
                    Error: {cloudFeedback.detail}
                  </p>
                )}
              </div>
            </div>
            {cloudFeedback.type !== 'saving' && (
              <button
                type="button"
                onClick={() => setCloudFeedback(null)}
                aria-label="বিজ্ঞপ্তি বন্ধ করুন"
                className="p-1 rounded-lg hover:bg-black/5 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Scrollable Body — light-surface inner workspace ensures crisp print preview & form legibility */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6 bg-white text-[#1d1e2c]">
          {activeTab === 'orders' ? (
            <LiveOrdersTab
              orders={orders}
              adminUser={adminUser}
              ordersError={ordersError}
              onUpdateStatus={onUpdateOrderStatus}
            />
          ) : activeTab === 'qr' ? (
            <TableQrCard shop={shop} onNotify={onNotify} />
          ) : isSpinWheelEnabled && activeTab === 'spin' ? (
            <form onSubmit={handleSaveSpinRewardsClick} className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#1d1e2c]">
                  🎁 স্পিন অ্যান্ড উইন পুরস্কার ও ওয়েট (Probability)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  কোন পুরস্কার জেতার সম্ভাবনা কত শতাংশ হবে তা সেট করুন (০ দিলে শুধু ডিসপ্লে হবে, কাস্টমার জিতবে না)।
                </p>
              </div>

              <div className="space-y-3">
                {rewardsDraft.map((slice, idx) => (
                  <div
                    key={slice.id}
                    className="rounded-2xl bg-[#f4f5f7] border border-slate-200 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-[#1d1e2c]">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 inline-block"
                          style={{ backgroundColor: slice.color }}
                        />
                        স্লাইস #{idx + 1} ({slice.id})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label className="text-xs font-semibold text-slate-600">
                          ওয়েট:
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={slice.weight}
                          onChange={(e) =>
                            setRewardsDraft((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      weight:
                                        e.target.value === ''
                                          ? 0
                                          : Number(e.target.value),
                                    }
                                  : item
                              )
                            )
                          }
                          className="w-16 min-h-[34px] px-2 rounded-lg border border-slate-300 bg-white text-center text-xs font-bold tabular-nums focus:border-[#d90429] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={slice.shortTitle}
                        onChange={(e) =>
                          setRewardsDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    shortTitle: e.target.value,
                                    fullLabel: e.target.value,
                                  }
                                : item
                            )
                          )
                        }
                        placeholder="পুরস্কারের শিরোনাম"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:border-[#d90429] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={slice.conditionText}
                        onChange={(e) =>
                          setRewardsDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, conditionText: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="শর্ত (যেমন: ন্যূনতম ₹১৯৯ অর্ডারে)"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:border-[#d90429] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSavingCloud}
                className="w-full min-h-[46px] rounded-xl bg-[#d90429] hover:bg-[#b30322] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                {isSavingCloud ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {isSavingCloud
                    ? 'ক্লাউডে সেভ হচ্ছে...'
                    : 'স্পিন পুরস্কার সেভ করুন'}
                </span>
              </button>
            </form>
          ) : activeTab === 'shop' ? (
            <form onSubmit={handleSaveShopClick} className="space-y-4">
                  {/* Hero Image Live Preview + Upload/URL */}
                  <div>
                    <label className="block text-sm font-bold text-[#1d1e2c] mb-2">
                      দোকানের হিরো ব্যানার / স্টোরফ্রন্ট ছবি
                    </label>
                    <div className="relative h-40 sm:h-48 w-full rounded-2xl overflow-hidden border border-slate-200 bg-[#1d1e2c]">
                      <FoodImage
                        src={shopDraft.heroImage}
                        alt="দোকানের ব্যানার প্রিভিউ"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="min-h-[44px] px-4 py-2 rounded-xl bg-[#fff3db] hover:bg-[#ffe8bd] border border-[#ff9f1c]/50 text-[#1d1e2c] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors">
                        <ImagePlus className="w-4 h-4 text-[#d90429]" />
                        <span>
                          {uploadingHero
                            ? 'আপলোড হচ্ছে...'
                            : 'মোবাইল গ্যালারি / ক্যামেরা থেকে আপলোড'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleHeroFileUpload}
                          className="hidden"
                        />
                      </label>

                      <input
                        type="url"
                        value={
                          shopDraft.heroImage.startsWith('data:')
                            ? ''
                            : shopDraft.heroImage
                        }
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            heroImage: e.target.value,
                          }))
                        }
                        placeholder="অথবা ছবির URL পেস্ট করুন (https://...)"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Restaurant Name (BN & EN) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-sm font-semibold text-[#1d1e2c] mb-1">
                        দোকানের নাম (বাংলা)
                      </label>
                      <input
                        type="text"
                        value={shopDraft.name}
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-[#1d1e2c] mb-1">
                        দোকানের নাম (English)
                      </label>
                      <input
                        type="text"
                        value={shopDraft.nameEn ?? ''}
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            nameEn: e.target.value,
                          }))
                        }
                        placeholder="Suniti Hotel & Restaurant"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Subtitle / Tagline & Address */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-sm font-semibold text-[#1d1e2c] mb-1">
                        সাবটাইটেল / ট্যাগলাইন
                      </label>
                      <input
                        type="text"
                        value={shopDraft.subtitle ?? ''}
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            subtitle: e.target.value,
                          }))
                        }
                        placeholder="সুনীতি হোটেল অ্যান্ড রেস্টুরেন্ট • Suniti Hotel & Restaurant"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-[#1d1e2c] mb-1">
                        দোকানের ঠিকানা
                      </label>
                      <input
                        type="text"
                        value={shopDraft.address}
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            address: e.target.value,
                          }))
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* WhatsApp Numbers (Main + Dedicated Kitchen KOT) & Rating */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-sm font-semibold text-[#1d1e2c] mb-1">
                        মূল WhatsApp অর্ডার নম্বর (কান্ট্রি কোড সহ)
                      </label>
                      <input
                        type="tel"
                        value={shopDraft.whatsappNumber}
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            whatsappNumber: e.target.value,
                          }))
                        }
                        placeholder="919876543210"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none tabular-nums"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        হোম ডেলিভারি অর্ডার এই নম্বরে যাবে।
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-[#1d1e2c] mb-1">
                        👨‍🍳 রান্নাঘরের WhatsApp নম্বর (Kitchen KOT - ঐচ্ছিক)
                      </label>
                      <input
                        type="tel"
                        value={shopDraft.kitchenWhatsapp ?? ''}
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            kitchenWhatsapp: e.target.value,
                          }))
                        }
                        placeholder="খালি রাখলে মূল WhatsApp নম্বরে যাবে"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none tabular-nums"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        হোটেলে বসে টেবিল অর্ডার (KOT) সরাসরি রান্নাঘরের এই নম্বরে যাবে।
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#1d1e2c] mb-1">
                      রেটিং (যেমন: ৪.৯)
                    </label>
                    <input
                      type="text"
                      value={shopDraft.rating}
                      onChange={(e) =>
                        setShopDraft((prev) => ({
                          ...prev,
                          rating: e.target.value,
                        }))
                      }
                      className="w-full sm:max-w-xs min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#f9fafb] focus:bg-white focus:border-[#d90429] focus:outline-none"
                    />
                  </div>

                  {/* Packaging & GST / Service Charge & Delivery Radius Controls */}
                  <div className="rounded-2xl bg-[#f4f5f7] border border-slate-200 p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-[#1d1e2c]">
                          📦 প্যাকেজিং ও GST / সার্ভিস চার্জ সেটিংস
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          হোম ডেলিভারি সবসময় ফ্রি থাকবে — এখান থেকে প্যাকিং/GST চার্জ কন্ট্রোল করুন
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={shopDraft.serviceChargeEnabled}
                        onClick={() =>
                          setShopDraft((prev) => ({
                            ...prev,
                            serviceChargeEnabled: !prev.serviceChargeEnabled,
                          }))
                        }
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          shopDraft.serviceChargeEnabled
                            ? 'bg-emerald-600'
                            : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                            shopDraft.serviceChargeEnabled
                              ? 'translate-x-6'
                              : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {shopDraft.serviceChargeEnabled && (
                      <div className="space-y-3.5 pt-2 border-t border-slate-200/80">
                        {/* Percentage vs Flat Amount selector */}
                        <div>
                          <label className="block text-xs font-semibold text-[#1d1e2c] mb-1.5">
                            চার্জের ধরন বেছে নিন
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                { id: 'percentage', label: 'শতাংশ (% GST)' },
                                { id: 'flat', label: 'নির্দিষ্ট টাকা (₹ ফ্ল্যাট)' },
                              ] as { id: ExtraChargeType; label: string }[]
                            ).map((option) => {
                              const active =
                                shopDraft.serviceChargeType === option.id;
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  onClick={() =>
                                    setShopDraft((prev) => ({
                                      ...prev,
                                      serviceChargeType: option.id,
                                      serviceChargeValue:
                                        option.id === 'percentage'
                                          ? prev.serviceChargeType === 'flat' &&
                                            prev.serviceChargeValue > 15
                                            ? 5
                                            : prev.serviceChargeValue
                                          : prev.serviceChargeType ===
                                              'percentage' &&
                                            prev.serviceChargeValue <= 10
                                          ? 20
                                          : prev.serviceChargeValue,
                                    }))
                                  }
                                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[#1d1e2c] text-white shadow-xs'
                                      : 'bg-white text-[#1d1e2c] border border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Charge Value & Custom Label */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                              {shopDraft.serviceChargeType === 'percentage'
                                ? 'শতাংশের হার (%)'
                                : 'নির্দিষ্ট চার্জ (₹ টাকা)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={
                                shopDraft.serviceChargeType === 'percentage'
                                  ? 50
                                  : 500
                              }
                              step="1"
                              value={shopDraft.serviceChargeValue}
                              onChange={(e) =>
                                setShopDraft((prev) => ({
                                  ...prev,
                                  serviceChargeValue:
                                    e.target.value === ''
                                      ? 0
                                      : Number(e.target.value),
                                }))
                              }
                              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold tabular-nums focus:border-[#d90429] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                              বিলে প্রদর্শিত নাম (Label)
                            </label>
                            <input
                              type="text"
                              value={shopDraft.serviceChargeLabel}
                              onChange={(e) =>
                                setShopDraft((prev) => ({
                                  ...prev,
                                  serviceChargeLabel: e.target.value,
                                }))
                              }
                              placeholder="যেমন: প্যাকেজিং ও GST চার্জ"
                              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs text-slate-600 flex items-center justify-between gap-2">
                          <span>বিল প্রিভিউ:</span>
                          <strong className="text-[#1d1e2c]">
                            {formatServiceChargeLabel(shopDraft)}
                            {shopDraft.serviceChargeType === 'flat'
                              ? ` (${formatRupees(shopDraft.serviceChargeValue)})`
                              : ''}
                          </strong>
                        </div>
                      </div>
                    )}

                    {/* Serviceable Delivery Radius */}
                    <div className="pt-2 border-t border-slate-200/80">
                      <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                        ফ্রি হোম ডেলিভারি দূরত্ব (Serviceable Radius)
                      </label>
                      <input
                        type="text"
                        value={shopDraft.deliveryRadiusText}
                        onChange={(e) =>
                          setShopDraft((prev) => ({
                            ...prev,
                            deliveryRadiusText: e.target.value,
                          }))
                        }
                        placeholder="যেমন: ৫ কিমি"
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-emerald-700 font-medium">
                        প্রিভিউ: 📍 শুধুমাত্র{' '}
                        {shopDraft.deliveryRadiusText.trim() || '৫ কিমি'}-এর
                        মধ্যে হোম ডেলিভারি উপলব্ধ
                      </p>
                    </div>
                  </div>

                  {/* 1-Tap Shop GPS Location Setup */}
                  <div className="rounded-2xl bg-[#f4f5f7] border border-slate-200 p-4 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#1d1e2c] flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-[#d90429]" />
                          <span>📍 দোকানের লোকেশন সেট করুন (Set Shop GPS)</span>
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          দোকানের সঠিক GPS সেট থাকলে গ্রাহকের দূরত্ব ও ফ্রি ডেলিভারি সীমা স্বয়ংক্রিয়ভাবে হিসাব হবে।
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={capturingGps}
                      onClick={handleCaptureShopGps}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1d1e2c] hover:bg-[#2a2c40] disabled:opacity-65 text-white font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {capturingGps ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#ff9f1c]" />
                      ) : (
                        <Crosshair className="w-4 h-4 text-[#ff9f1c]" />
                      )}
                      <span>
                        {capturingGps
                          ? 'GPS লোকেশন ক্যাপচার হচ্ছে...'
                          : '🎯 দোকানে বসে বর্তমান লোকেশন সেভ করুন'}
                      </span>
                    </button>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          Shop Latitude (`shopLat`)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={shopDraft.shopLat}
                          onChange={(e) =>
                            setShopDraft((prev) => ({
                              ...prev,
                              shopLat:
                                e.target.value === ''
                                  ? 0
                                  : Number(e.target.value),
                            }))
                          }
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono tabular-nums focus:border-[#d90429] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          Shop Longitude (`shopLng`)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={shopDraft.shopLng}
                          onChange={(e) =>
                            setShopDraft((prev) => ({
                              ...prev,
                              shopLng:
                                e.target.value === ''
                                  ? 0
                                  : Number(e.target.value),
                            }))
                          }
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono tabular-nums focus:border-[#d90429] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          সর্বোচ্চ ডেলিভারি সীমা (km)
                        </label>
                        <input
                          type="number"
                          min={0.5}
                          max={100}
                          step="0.5"
                          value={shopDraft.maxDeliveryKm}
                          onChange={(e) => {
                            const nextKm =
                              e.target.value === ''
                                ? 5
                                : Number(e.target.value);
                            setShopDraft((prev) => ({
                              ...prev,
                              maxDeliveryKm: nextKm,
                              deliveryRadiusText:
                                Number.isFinite(nextKm) && nextKm > 0
                                  ? `${toBengaliDigits(nextKm)} কিমি`
                                  : prev.deliveryRadiusText,
                            }));
                          }}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums focus:border-[#d90429] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500">
                        বর্তমান পিন:{' '}
                        <strong className="font-mono text-[#1d1e2c]">
                          {Number(shopDraft.shopLat || 0).toFixed(4)},{' '}
                          {Number(shopDraft.shopLng || 0).toFixed(4)}
                        </strong>
                      </span>
                      <a
                        href={buildGoogleMapsLink(
                          Number(shopDraft.shopLat) || DEFAULT_SHOP_CONFIG.shopLat,
                          Number(shopDraft.shopLng) || DEFAULT_SHOP_CONFIG.shopLng
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                      >
                        <span>ম্যাপে দেখুন</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="submit"
                      disabled={isSavingCloud}
                      className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#d90429] hover:bg-[#b30322] disabled:opacity-60 text-white font-bold text-sm flex items-center gap-2 shadow-md transition-colors cursor-pointer"
                    >
                      {isSavingCloud ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      <span>
                        {isSavingCloud
                          ? 'ক্লাউডে সেভ হচ্ছে...'
                          : 'দোকানের তথ্য সেভ করুন'}
                      </span>
                    </button>

                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-[#d90429] hover:bg-red-50 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>ডিফল্ট রিসেট করুন</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                        <span className="text-xs font-semibold text-red-700">
                          নিশ্চিত রিসেট করবেন?
                        </span>
                        <button
                          type="button"
                          onClick={handleResetDefaults}
                          className="px-2.5 py-1 rounded-lg bg-[#d90429] text-white text-xs font-bold cursor-pointer"
                        >
                          হ্যাঁ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="px-2.5 py-1 rounded-lg bg-white text-slate-700 text-xs font-semibold border border-slate-200 cursor-pointer"
                        >
                          না
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              ) : (
                <div className="space-y-6">
                  {/* Dynamic Custom Menu Categories Manager */}
                  <div className="rounded-2xl bg-[#fff8eb] border border-[#ff9f1c]/45 p-4 space-y-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[#1d1e2c]">
                        📂 মেনু ক্যাটাগরি ম্যানেজ করুন (Add / Delete Categories)
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        নতুন ক্যাটাগরি যোগ করুন (যেমন: থালি, ফ্রাইড রাইস, স্ন্যাক্স, মিষ্টি) অথবা অব্যবহৃত ক্যাটাগরি মুছুন। যেসব ক্যাটাগরিতে ০টি খাবার আছে সেগুলো কাস্টমার মেনুতে অটোমেটিক লুকানো থাকবে।
                      </p>
                    </div>

                    <form
                      onSubmit={handleAddCategory}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={newCategoryInput}
                        onChange={(e) => {
                          setNewCategoryInput(e.target.value);
                          if (categoryError) setCategoryError('');
                        }}
                        maxLength={60}
                        placeholder="যেমন: থালি, ফ্রাইড রাইস, স্ন্যাক্স, মিষ্টি"
                        className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:border-[#d90429] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSavingCloud}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1d1e2c] hover:bg-[#2c2e42] disabled:opacity-60 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>ক্যাটাগরি যোগ করুন</span>
                      </button>
                    </form>

                    {categoryError && (
                      <p className="text-xs font-semibold text-[#d90429]">
                        ⚠️ {categoryError}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {menuCategories.map((cat) => {
                        const dishCount = dishes.filter(
                          (d) => normalizeDishCategory(d.category) === cat
                        ).length;
                        const canDelete =
                          menuCategories.length > 1 && dishCount === 0;

                        return (
                          <div
                            key={cat}
                            className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#1d1e2c] shadow-2xs"
                          >
                            <span>{cat}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                                dishCount > 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {toBengaliDigits(dishCount)}টি
                            </span>
                            <button
                              type="button"
                              disabled={isSavingCloud}
                              onClick={() => handleDeleteCategory(cat)}
                              aria-label={`${cat} ক্যাটাগরি মুছুন`}
                              title={
                                canDelete
                                  ? 'ক্যাটাগরি মুছুন'
                                  : dishCount > 0
                                  ? 'এই ক্যাটাগরিতে খাবার রয়েছে'
                                  : 'অন্তত ১টি ক্যাটাগরি থাকতে হবে'
                              }
                              className={`w-6 h-6 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                                canDelete
                                  ? 'text-[#d90429] hover:bg-red-50'
                                  : 'text-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Add / Edit Dish Form */}
                  <form
                    onSubmit={handleSaveDish}
                    className="rounded-2xl bg-[#f4f5f7] border border-slate-200 p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-[#1d1e2c]">
                        {dishForm.id
                          ? '✏️ খাবারের তথ্য এডিট করুন'
                          : '➕ নতুন খাবার যোগ করুন'}
                      </h3>
                      {dishForm.id && (
                        <button
                          type="button"
                          onClick={() =>
                            setDishForm(createEmptyDishForm(menuCategories))
                          }
                          className="text-xs font-semibold text-[#d90429] hover:underline cursor-pointer"
                        >
                          বাতিল করুন
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          খাবারের নাম *
                        </label>
                        <input
                          type="text"
                          value={dishForm.name}
                          onChange={(e) =>
                            setDishForm((prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }
                          placeholder="যেমন: চিকেন চাপ বিরিয়ানি বা পনির বাটার মশলা"
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          ক্যাটাগরি (Category)
                        </label>
                        <select
                          value={dishForm.category}
                          onChange={(e) =>
                            setDishForm((prev) => ({
                              ...prev,
                              category: e.target.value as DishCategory,
                            }))
                          }
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none"
                        >
                          {Array.from(
                            new Set([
                              ...menuCategories,
                              ...(dishForm.category ? [dishForm.category] : []),
                            ])
                          ).map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Veg / Non-Veg Diet Type Selector */}
                    <div>
                      <label className="block text-xs font-semibold text-[#1d1e2c] mb-1.5">
                        ধরন (Diet Type) *
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDishForm((prev) => ({
                              ...prev,
                              dietType: 'veg',
                            }))
                          }
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            dishForm.dietType === 'veg'
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                              : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          <DietSymbol dietType="veg" size="sm" />
                          <span>ভেজ (Veg)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setDishForm((prev) => ({
                              ...prev,
                              dietType: 'non-veg',
                            }))
                          }
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            dishForm.dietType === 'non-veg'
                              ? 'bg-[#c81e1e] text-white border-[#c81e1e] shadow-sm'
                              : 'bg-white text-[#9b1c1c] border-red-200 hover:bg-red-50'
                          }`}
                        >
                          <DietSymbol dietType="non-veg" size="sm" />
                          <span>নন-ভেজ (Non-Veg)</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          বর্তমান দাম (₹) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={dishForm.price}
                          onChange={(e) =>
                            setDishForm((prev) => ({
                              ...prev,
                              price: e.target.value,
                            }))
                          }
                          placeholder="140"
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          আগের দাম (₹)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={dishForm.oldPrice}
                          onChange={(e) =>
                            setDishForm((prev) => ({
                              ...prev,
                              oldPrice: e.target.value,
                            }))
                          }
                          placeholder="170"
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                          ব্যাজ
                        </label>
                        <select
                          value={dishForm.badge}
                          onChange={(e) =>
                            setDishForm((prev) => ({
                              ...prev,
                              badge: e.target.value as DishBadge,
                            }))
                          }
                          className="w-full min-h-[42px] px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:border-[#d90429] focus:outline-none"
                        >
                          <option value="">কোনোটিই নয়</option>
                          <option value="🔥 বেস্টসেলার">🔥 বেস্টসেলার</option>
                          <option value="⭐ শেফ স্পেশাল">⭐ শেফ স্পেশাল</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1d1e2c] mb-1">
                        বিবরণ
                      </label>
                      <input
                        type="text"
                        value={dishForm.description}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            description: e.target.value,
                          }))
                        }
                        placeholder="খাবারের স্বাদ ও উপকরণের সংক্ষিপ্ত বিবরণ"
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none"
                      />
                    </div>

                    {/* Dish Photo Upload or URL */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <label className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#fff3db] border border-slate-200 text-[#1d1e2c] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors">
                        <ImagePlus className="w-4 h-4 text-[#d90429]" />
                        <span>
                          {uploadingDishImg
                            ? 'ছবি লোড হচ্ছে...'
                            : 'খাবারের ছবি আপলোড করুন'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleDishImageUpload}
                          className="hidden"
                        />
                      </label>

                      <input
                        type="url"
                        value={
                          dishForm.image.startsWith('data:') ? '' : dishForm.image
                        }
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            image: e.target.value,
                          }))
                        }
                        placeholder="অথবা ছবির URL দিন (https://...)"
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#d90429] focus:outline-none"
                      />
                    </div>

                    {dishForm.image && (
                      <div className="flex items-center gap-3 bg-white p-2 rounded-xl border border-slate-200">
                        <FoodImage
                          src={dishForm.image}
                          alt="খাবারের প্রিভিউ"
                          className="w-16 h-12 rounded-lg object-cover shrink-0"
                        />
                        <span className="text-xs font-medium text-emerald-700">
                          ছবি প্রিভিউ প্রস্তুত আছে
                        </span>
                      </div>
                    )}

                    {dishFormError && (
                      <p className="text-xs font-semibold text-[#d90429]">
                        {dishFormError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSavingCloud}
                      className="w-full min-h-[44px] rounded-xl bg-[#d90429] hover:bg-[#b30322] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      {isSavingCloud ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>ক্লাউডে সেভ হচ্ছে...</span>
                        </>
                      ) : dishForm.id ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>পরিবর্তন সেভ করুন</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>মেনুতে যোগ করুন</span>
                        </>
                      )}
                    </button>
                  </form>

                  {/* Existing Dishes List */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h3 className="text-sm font-bold text-[#1d1e2c]">
                        বর্তমান মেনু তালিকা ({toBengaliDigits(dishes.length)}টি পদ)
                      </h3>
                      {dishes.some((d) => d.inStock === false) && (
                        <span className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-[#d90429] text-xs font-bold tabular-nums">
                          🚫 {toBengaliDigits(dishes.filter((d) => d.inStock === false).length)}টি শেষ (Sold Out)
                        </span>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      {dishes.map((dish) => {
                        const isInStock = dish.inStock !== false;
                        return (
                          <div
                            key={dish.id}
                            className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-2xl border transition-colors ${
                              isInStock
                                ? 'bg-white border-slate-200'
                                : 'bg-red-50/45 border-red-200/90'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <FoodImage
                                src={dish.image}
                                alt={dish.name}
                                className={`w-16 h-14 rounded-xl object-cover shrink-0 transition-all ${
                                  isInStock ? '' : 'grayscale opacity-70'
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <DietSymbol
                                    dietType={inferDietType(dish)}
                                    size="sm"
                                  />
                                  <p
                                    className={`text-sm font-bold truncate ${
                                      isInStock
                                        ? 'text-[#1d1e2c]'
                                        : 'text-slate-600 line-through'
                                    }`}
                                  >
                                    {dish.name}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5 tabular-nums">
                                  <span className="font-bold text-[#d90429]">
                                    {formatRupees(dish.price)}
                                  </span>
                                  {dish.oldPrice && (
                                    <span className="line-through">
                                      {formatRupees(dish.oldPrice)}
                                    </span>
                                  )}
                                  <span>•</span>
                                  <span>
                                    {normalizeDishCategory(dish.category)}
                                  </span>
                                  <span>•</span>
                                  <span
                                    className={
                                      inferDietType(dish) === 'veg'
                                        ? 'font-semibold text-emerald-700'
                                        : 'font-semibold text-[#b30322]'
                                    }
                                  >
                                    {inferDietType(dish) === 'veg'
                                      ? 'ভেজ'
                                      : 'নন-ভেজ'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                              {/* 1-Tap In Stock / Sold Out Toggle Switch */}
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isInStock}
                                aria-label={`${dish.name} স্টক স্ট্যাটাস পরিবর্তন করুন`}
                                onClick={() => handleToggleDishStock(dish)}
                                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                                  isInStock
                                    ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                                    : 'bg-red-50 hover:bg-red-100 border-red-300 text-[#d90429]'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                    isInStock ? 'bg-emerald-600' : 'bg-[#d90429]'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                      isInStock
                                        ? 'translate-x-4.5'
                                        : 'translate-x-1'
                                    }`}
                                  />
                                </span>
                                <span className="whitespace-nowrap">
                                  {isInStock
                                    ? '✅ উপলব্ধ / In Stock'
                                    : '🚫 শেষ হয়ে গেছে / Sold Out'}
                                </span>
                              </button>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleEditDish(dish)}
                                  aria-label={`${dish.name} এডিট করুন`}
                                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-[#ff9f1c]/25 text-[#1d1e2c] flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>

                                {pendingDeleteId === dish.id ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteDish(dish.id)}
                                    className="px-2.5 h-9 rounded-xl bg-[#d90429] text-white text-xs font-bold cursor-pointer"
                                  >
                                    মুছুন
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteId(dish.id)}
                                    aria-label={`${dish.name} মুছে ফেলুন`}
                                    className="w-9 h-9 rounded-xl bg-red-50 hover:bg-red-100 text-[#d90429] flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
      </div>
    </div>
  );
}
