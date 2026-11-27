import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Hash,
  Loader2,
  MapPin,
  Phone,
  ReceiptText,
  StickyNote,
  Truck,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  CustomerDetails,
  CustomerLocation,
  Dish,
  Language,
  OrderPricing,
  OrderType,
  ShopConfig,
} from '../types';
import {
  calculateRoadDistanceKm,
  requestCurrentPosition,
} from '../utils/geo';
import {
  formatCurrency,
  formatDigits,
  getDishCopy,
  getShopCopy,
} from '../utils/i18n';
import { LocationMapPreview } from './LocationMapPreview';

const QUICK_TABLES = Array.from({ length: 15 }, (_, idx) => String(idx + 1));

const KITCHEN_NOTE_CHIPS_BN = [
  'কম ঝাল',
  'গরম দেবেন',
  'কম তেল',
  'পেঁয়াজ ছাড়া',
];

const KITCHEN_NOTE_CHIPS_EN = [
  'Less Spicy',
  'Serve Piping Hot',
  'Less Oil',
  'No Onion',
];

interface DeliveryCheckoutSectionProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  shop: ShopConfig;
  lang: Language;
  isHomeDeliveryEnabled: boolean;
  orderType: OrderType;
  onOrderTypeChange: (nextMode: OrderType) => void;
  dishes: Dish[];
  cart: Record<string, number>;
  pricing: OrderPricing;
  customer: CustomerDetails;
  errors: Partial<Record<keyof CustomerDetails | 'cart', string>>;
  onCustomerChange: (
    field: 'name' | 'phone' | 'address' | 'tableNumber' | 'kitchenNote',
    value: string
  ) => void;
  onLocationChange: (location: CustomerLocation | null) => void;
  onPlaceOrder: () => void;
}

export function DeliveryCheckoutSection({
  sectionRef,
  shop,
  lang,
  isHomeDeliveryEnabled,
  orderType,
  onOrderTypeChange,
  dishes,
  cart,
  pricing,
  customer,
  errors,
  onCustomerChange,
  onLocationChange,
  onPlaceOrder,
}: DeliveryCheckoutSectionProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const isBn = lang === 'bn';
  const homeDeliveryEnabled = isHomeDeliveryEnabled;
  const isDineIn = orderType === 'dine_in' || !homeDeliveryEnabled;
  const orderedItems = dishes.filter((d) => (cart[d.id] ?? 0) > 0);
  const shopCopy = getShopCopy(shop, lang);
  const { deliveryRadiusText } = shopCopy;
  const maxKm =
    Number.isFinite(shop.maxDeliveryKm) && shop.maxDeliveryKm > 0
      ? shop.maxDeliveryKm
      : 5;
  const shopLat = Number.isFinite(shop.shopLat) ? shop.shopLat : 22.5726;
  const shopLng = Number.isFinite(shop.shopLng) ? shop.shopLng : 88.3639;
  const hasSpinReward =
    pricing.spinRewardSummary !== 'কোনো অফার প্রযোজ্য নেই' &&
    pricing.spinRewardSummary !== 'No offer applied';

  const applyCoordinates = (lat: number, lng: number) => {
    const distanceKm = calculateRoadDistanceKm(shopLat, shopLng, lat, lng);
    onLocationChange({ lat, lng, distanceKm });
    setGeoError(null);
  };

  const handleDetectLocation = async () => {
    setLocating(true);
    setGeoError(null);
    try {
      const fix = await requestCurrentPosition(lang);
      applyCoordinates(fix.lat, fix.lng);
    } catch (err) {
      setGeoError(
        err instanceof Error
          ? err.message
          : isBn
          ? 'লোকেশন শনাক্ত করা যায়নি।'
          : 'Could not detect your location.'
      );
    } finally {
      setLocating(false);
    }
  };

  const handleDropManualPin = () => {
    // Starts pin near the restaurant so customer can tap/drag to their exact doorstep even if GPS is unavailable
    applyCoordinates(
      Number((shopLat + 0.0045).toFixed(6)),
      Number((shopLng + 0.0045).toFixed(6))
    );
  };

  const handleAppendKitchenChip = (chip: string) => {
    const current = (customer.kitchenNote || '').trim();
    if (!current) {
      onCustomerChange('kitchenNote', chip);
      return;
    }
    if (current.includes(chip)) return;
    onCustomerChange('kitchenNote', `${current}, ${chip}`);
  };

  const location = customer.location ?? null;
  const liveDistanceKm = location
    ? calculateRoadDistanceKm(shopLat, shopLng, location.lat, location.lng)
    : null;
  const isWithinRadius =
    liveDistanceKm !== null ? liveDistanceKm <= maxKm : null;

  const cleanTable = (customer.tableNumber || '').trim();
  const noteChips = isBn ? KITCHEN_NOTE_CHIPS_BN : KITCHEN_NOTE_CHIPS_EN;

  return (
    <section
      ref={sectionRef}
      id="delivery-form"
      aria-labelledby="delivery-heading"
      className="max-w-5xl mx-auto px-4 sm:px-6 mt-9"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Customer Order / Delivery Information Card */}
        <div className="lg:col-span-7 bg-white dark:bg-[#1C1226] rounded-[24px] border border-[#FDE68A] dark:border-purple-300/15 p-5 sm:p-6 shadow-[0_10px_28px_-16px_rgba(59,7,100,0.14)]">
          {/* Header */}
          <div className="flex items-center gap-3 pb-4 border-b border-[#FDE68A]/75 dark:border-purple-300/12">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                isDineIn
                  ? 'bg-[#FFF7ED] dark:bg-[#F59E0B]/15 text-[#EA580C] dark:text-[#FBBF24] border-[#F59E0B]/35'
                  : 'bg-[#F5F0FA] dark:bg-purple-500/15 text-[#581C87] dark:text-[#E9D5FF] border-[#6B21A8]/25'
              }`}
            >
              {isDineIn ? (
                <UtensilsCrossed className="w-5 h-5" />
              ) : (
                <Truck className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2
                id="delivery-heading"
                className="font-display text-lg sm:text-xl font-bold text-[#271033] dark:text-[#FEF9F0]"
              >
                {isDineIn
                  ? isBn
                    ? '🍽️ হোটেলে বসে টেবিল অর্ডার'
                    : '🍽️ Dine-In Table Order'
                  : isBn
                  ? '🚚 হোম ডেলিভারি তথ্য'
                  : '🚚 Home Delivery Details'}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B21A8] dark:text-[#FBBF24] font-semibold">
                {isDineIn
                  ? isBn
                    ? 'সরাসরি রান্নাঘরে অর্ডার যাবে (Instant Kitchen KOT)'
                    : 'Sent directly to Kitchen WhatsApp (Instant KOT)'
                  : isBn
                  ? '🚚 হোম ডেলিভারি: সম্পূর্ণ ফ্রি (FREE)'
                  : '🚚 Home Delivery: Completely FREE'}
              </p>
            </div>
          </div>

          {/* Prominent Two-Tab Order Mode Selector */}
          <div
            role="tablist"
            aria-label={isBn ? 'অর্ডারের ধরন নির্বাচন করুন' : 'Select order mode'}
            className="mt-4 grid grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-[#FFF9EB] dark:bg-[#160D1F] border border-[#FDE68A] dark:border-purple-300/15"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isDineIn}
              onClick={() => onOrderTypeChange('dine_in')}
              className={`min-h-[54px] px-3 py-2 rounded-xl text-left sm:text-center flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                isDineIn
                  ? 'bg-gradient-to-r from-[#3B0764] to-[#6B21A8] text-[#FFFDF7] border border-[#F59E0B]/55 shadow-md shadow-[#3B0764]/25'
                  : 'bg-white dark:bg-[#1C1226] text-[#271033] dark:text-[#F3E8FF] hover:bg-[#FFFDF7] dark:hover:bg-[#261736] border border-[#FDE68A]/70 dark:border-purple-300/10'
              }`}
            >
              <span className="text-xs sm:text-sm font-extrabold leading-tight">
                {isBn ? '🍽️ হোটেলে বসে অর্ডার' : '🍽️ Dine-In / Table'}
              </span>
              <span
                className={`text-[10px] sm:text-[11px] font-semibold leading-tight ${
                  isDineIn
                    ? 'text-[#FBBF24]'
                    : 'text-[#6B5478] dark:text-[#C4B3D1]'
                }`}
              >
                {isBn ? 'Dine-In • টেবিল অর্ডার' : 'Table Order (KOT)'}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!isDineIn}
              disabled={!homeDeliveryEnabled}
              onClick={() => {
                if (homeDeliveryEnabled) {
                  onOrderTypeChange('home_delivery');
                }
              }}
              className={`min-h-[54px] px-3 py-2 rounded-xl text-left sm:text-center flex flex-col items-center justify-center gap-0.5 transition-all ${
                !homeDeliveryEnabled
                  ? 'bg-[#F5EFE6] dark:bg-white/5 text-[#9B8AA6] dark:text-[#7A688A] border border-dashed border-[#E5D5B5] dark:border-purple-300/15 cursor-not-allowed'
                  : !isDineIn
                  ? 'bg-gradient-to-r from-[#3B0764] to-[#6B21A8] text-[#FFFDF7] border border-[#F59E0B]/55 shadow-md shadow-[#3B0764]/25 cursor-pointer'
                  : 'bg-white dark:bg-[#1C1226] text-[#271033] dark:text-[#F3E8FF] hover:bg-[#FFFDF7] dark:hover:bg-[#261736] border border-[#FDE68A]/70 dark:border-purple-300/10 cursor-pointer'
              }`}
            >
              <span className="text-xs sm:text-sm font-extrabold leading-tight">
                {isBn ? '🚚 হোম ডেলিভারি' : '🚚 Home Delivery'}
              </span>
              <span
                className={`text-[10px] sm:text-[11px] font-semibold leading-tight ${
                  !homeDeliveryEnabled
                    ? 'text-[#EA580C] dark:text-[#F59E0B]'
                    : !isDineIn
                    ? 'text-[#FBBF24]'
                    : 'text-[#6B21A8] dark:text-[#FBBF24]'
                }`}
              >
                {!homeDeliveryEnabled
                  ? isBn
                    ? 'সাময়িকভাবে বন্ধ'
                    : 'Temporarily OFF'
                  : isBn
                  ? 'Home Delivery • ফ্রি'
                  : 'Free Delivery'}
              </span>
            </button>
          </div>

          {/* Developer Home Delivery OFF Notice Badge */}
          {!homeDeliveryEnabled && (
            <div className="mt-3.5 rounded-xl bg-[#FFF7ED] dark:bg-[#F59E0B]/12 border border-[#F59E0B]/40 dark:border-[#F59E0B]/30 px-3.5 py-2.5 flex items-start gap-2 text-xs sm:text-sm font-bold text-[#9A3412] dark:text-[#FDE68A]">
              <AlertTriangle className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24] shrink-0 mt-0.5" />
              <span>
                {isBn
                  ? 'বর্তমানে শুধুমাত্র হোটেলে বসে টেবিল অর্ডার চালু আছে'
                  : 'Currently, only Dine-In table ordering is open'}
              </span>
            </div>
          )}

          {/* Home Delivery Radius Banner (only in Home Delivery mode) */}
          {!isDineIn && homeDeliveryEnabled && (
            <div className="mt-3.5 rounded-xl bg-[#F5F0FA] dark:bg-purple-950/50 border border-[#6B21A8]/25 dark:border-purple-400/25 px-3.5 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-medium text-[#3B0764] dark:text-[#E9D5FF]">
              <span>
                {isBn
                  ? `📍 শুধুমাত্র ${deliveryRadiusText}-এর মধ্যে হোম ডেলিভারি উপলব্ধ`
                  : `📍 Home delivery available within ${deliveryRadiusText} only`}
              </span>
            </div>
          )}

          {errors.cart && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errors.cart}</span>
            </div>
          )}

          {isDineIn ? (
            /* Simplified Dine-In Table Order Form */
            <div className="mt-4 space-y-4">
              {/* Table Number (Required) */}
              <div>
                <label
                  htmlFor="table-number"
                  className="block text-sm font-semibold text-[#271033] dark:text-[#F3E8FF] mb-2"
                >
                  {isBn
                    ? '🪑 টেবিল নম্বর (Table Number)'
                    : '🪑 Table Number'}{' '}
                  <span className="text-[#EA580C] dark:text-[#FBBF24]">*</span>
                </label>

                {/* Quick Tap Table 1 - 15 Grid */}
                <div className="grid grid-cols-5 gap-2 mb-2.5">
                  {QUICK_TABLES.map((num) => {
                    const selected = cleanTable === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => onCustomerChange('tableNumber', num)}
                        className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer tabular-nums ${
                          selected
                            ? 'bg-gradient-to-r from-[#3B0764] to-[#6B21A8] dark:from-[#EA580C] dark:to-[#F59E0B] text-white border-[#F59E0B]/60 shadow-sm scale-[1.02]'
                            : 'bg-[#FFFDF7] dark:bg-[#160D1F] text-[#271033] dark:text-[#E9D5FF] border-[#FDE68A] dark:border-purple-300/15 hover:border-[#6B21A8]/50 dark:hover:border-[#FBBF24]/50'
                        }`}
                      >
                        {isBn ? `টেবিল ${formatDigits(num, 'bn')}` : `T-${num}`}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Table / Cabin Input */}
                <div className="relative">
                  <Hash className="w-4 h-4 text-[#7E668C] dark:text-[#A992BA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="table-number"
                    type="text"
                    maxLength={25}
                    value={customer.tableNumber ?? ''}
                    onChange={(e) =>
                      onCustomerChange('tableNumber', e.target.value)
                    }
                    placeholder={
                      isBn
                        ? 'অথবা টেবিল / কেবিন নম্বর লিখুন (যেমন: 4, VIP-2)'
                        : 'Or type custom table / cabin no. (e.g., 4, VIP-2)'
                    }
                    className={`w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border text-sm sm:text-base text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] bg-[#FFFDF7] dark:bg-[#160D1F] focus:bg-white dark:focus:bg-[#231531] focus:outline-none focus:ring-2 transition-all ${
                      errors.tableNumber
                        ? 'border-red-500 focus:ring-red-500/20'
                        : 'border-[#FDE68A] dark:border-purple-300/15 focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:ring-[#6B21A8]/15 dark:focus:ring-[#FBBF24]/20'
                    }`}
                  />
                </div>
                {errors.tableNumber && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                    {errors.tableNumber}
                  </p>
                )}
              </div>

              {/* Customer Name (Optional in Dine-In) */}
              <div>
                <label
                  htmlFor="dinein-customer-name"
                  className="block text-sm font-semibold text-[#271033] dark:text-[#F3E8FF] mb-1.5"
                >
                  {isBn
                    ? 'কাস্টমারের নাম (ঐচ্ছিক)'
                    : 'Customer Name (Optional)'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#7E668C] dark:text-[#A992BA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="dinein-customer-name"
                    type="text"
                    value={customer.name}
                    onChange={(e) => onCustomerChange('name', e.target.value)}
                    placeholder={
                      isBn
                        ? 'যেমন: সুমন মণ্ডল (না দিলেও চলবে)'
                        : 'e.g., Suman Mondal (Optional)'
                    }
                    autoComplete="name"
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-[#FDE68A] dark:border-purple-300/15 text-sm sm:text-base text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] bg-[#FFFDF7] dark:bg-[#160D1F] focus:bg-white dark:focus:bg-[#231531] focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#6B21A8]/15 dark:focus:ring-[#FBBF24]/20 transition-all"
                  />
                </div>
              </div>

              {/* Kitchen Note (Optional in Dine-In) */}
              <div>
                <label
                  htmlFor="kitchen-note"
                  className="block text-sm font-semibold text-[#271033] dark:text-[#F3E8FF] mb-1.5"
                >
                  {isBn
                    ? '📝 রান্নাঘরের জন্য বিশেষ নির্দেশনা (ঐচ্ছিক)'
                    : '📝 Special Kitchen Note (Optional)'}
                </label>
                <div className="relative">
                  <StickyNote className="w-4 h-4 text-[#7E668C] dark:text-[#A992BA] absolute left-3.5 top-3.5 pointer-events-none" />
                  <textarea
                    id="kitchen-note"
                    rows={2}
                    maxLength={200}
                    value={customer.kitchenNote ?? ''}
                    onChange={(e) =>
                      onCustomerChange('kitchenNote', e.target.value)
                    }
                    placeholder={
                      isBn
                        ? 'যেমন: কম ঝাল, গরম দেবেন, পেঁয়াজ ছাড়া...'
                        : 'e.g., Less spicy, serve hot, extra salad...'
                    }
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#FDE68A] dark:border-purple-300/15 text-sm sm:text-base text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] bg-[#FFFDF7] dark:bg-[#160D1F] focus:bg-white dark:focus:bg-[#231531] focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#6B21A8]/15 dark:focus:ring-[#FBBF24]/20 transition-all resize-none"
                  />
                </div>

                {/* Quick Kitchen Note Suggestion Buttons */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {noteChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleAppendKitchenChip(chip)}
                      className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#F59E0B]/15 hover:bg-[#FFEDD5] dark:hover:bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-[11px] sm:text-xs font-semibold text-[#9A3412] dark:text-[#FDE68A] transition-colors cursor-pointer"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Home Delivery Full Form (Name, Phone, GPS Map, Address) */
            <div className="mt-4 space-y-4">
              {/* Name */}
              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-sm font-semibold text-[#271033] dark:text-[#F3E8FF] mb-1.5"
                >
                  {isBn ? 'আপনার নাম' : 'Your Full Name'}{' '}
                  <span className="text-[#EA580C] dark:text-[#FBBF24]">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#7E668C] dark:text-[#A992BA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="customer-name"
                    type="text"
                    value={customer.name}
                    onChange={(e) => onCustomerChange('name', e.target.value)}
                    placeholder={isBn ? 'যেমন: সুমন মণ্ডল' : 'e.g., Suman Mondal'}
                    autoComplete="name"
                    className={`w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border text-sm sm:text-base text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] bg-[#FFFDF7] dark:bg-[#160D1F] focus:bg-white dark:focus:bg-[#231531] focus:outline-none focus:ring-2 transition-all ${
                      errors.name
                        ? 'border-red-500 focus:ring-red-500/20'
                        : 'border-[#FDE68A] dark:border-purple-300/15 focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:ring-[#6B21A8]/15 dark:focus:ring-[#FBBF24]/20'
                    }`}
                  />
                </div>
                {errors.name && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                    {errors.name}
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label
                  htmlFor="customer-phone"
                  className="block text-sm font-semibold text-[#271033] dark:text-[#F3E8FF] mb-1.5"
                >
                  {isBn
                    ? 'আপনার মোবাইল নম্বর (১০ সংখ্যার)'
                    : 'Mobile Number (10 digits)'}{' '}
                  <span className="text-[#EA580C] dark:text-[#FBBF24]">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#7E668C] dark:text-[#A992BA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="customer-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    value={customer.phone}
                    onChange={(e) => onCustomerChange('phone', e.target.value)}
                    placeholder={isBn ? 'যেমন: 9876543210' : 'e.g., 9876543210'}
                    autoComplete="tel"
                    className={`w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border text-sm sm:text-base text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] bg-[#FFFDF7] dark:bg-[#160D1F] focus:bg-white dark:focus:bg-[#231531] focus:outline-none focus:ring-2 transition-all tabular-nums ${
                      errors.phone
                        ? 'border-red-500 focus:ring-red-500/20'
                        : 'border-[#FDE68A] dark:border-purple-300/15 focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:ring-[#6B21A8]/15 dark:focus:ring-[#FBBF24]/20'
                    }`}
                  />
                </div>
                {errors.phone && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                    {errors.phone}
                  </p>
                )}
              </div>

              {/* Live GPS Location Tracker & Interactive Map */}
              <div className="rounded-2xl bg-[#FFF9EB] dark:bg-[#160D1F] border border-[#FDE68A] dark:border-purple-300/15 p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[#271033] dark:text-[#FEF9F0]">
                    {isBn
                      ? '📍 ডেলিভারি লোকেশন ট্র্যাক করুন'
                      : '📍 Track Delivery Location'}
                  </p>
                  {location && (
                    <button
                      type="button"
                      onClick={() => onLocationChange(null)}
                      className="text-[11px] font-semibold text-[#6B5478] dark:text-[#C4B3D1] hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{isBn ? 'পিন সরান' : 'Clear Pin'}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleDetectLocation}
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#3B0764] to-[#6B21A8] dark:from-[#EA580C] dark:to-[#F59E0B] hover:opacity-95 disabled:opacity-65 text-white font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 transition-opacity cursor-pointer"
                  >
                    {locating ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Crosshair className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {locating
                        ? isBn
                          ? 'লোকেশন খোঁজা হচ্ছে...'
                          : 'Detecting GPS location...'
                        : isBn
                        ? '📍 আমার বর্তমান লোকেশন ম্যাপে দেখুন (Detect My Location)'
                        : '📍 Detect My Location on Map'}
                    </span>
                  </button>

                  {!location && (
                    <button
                      type="button"
                      onClick={handleDropManualPin}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#1C1226] hover:bg-[#FFFDF7] dark:hover:bg-[#261736] border border-[#FDE68A] dark:border-purple-300/20 text-[#271033] dark:text-[#F3E8FF] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <MapPin className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24]" />
                      <span>{isBn ? 'ম্যাপে পিন বসান' : 'Pin on Map'}</span>
                    </button>
                  )}
                </div>

                {geoError && (
                  <div className="rounded-xl bg-[#FFF7ED] dark:bg-amber-950/40 border border-[#F59E0B]/35 dark:border-amber-700/50 px-3 py-2 text-xs font-medium text-[#9A3412] dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#EA580C] dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>{geoError}</span>
                  </div>
                )}

                {location && liveDistanceKm !== null && (
                  <div className="space-y-2.5">
                    {/* Distance Status Badge */}
                    {isWithinRadius ? (
                      <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#16A34A]/30 dark:border-emerald-700/60 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#14532D] dark:text-emerald-200 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          {isBn
                            ? `✅ আপনার লোকেশন দোকান থেকে ${formatDigits(liveDistanceKm.toFixed(1), 'bn')} কিমি দূরে — ফ্রি হোম ডেলিভারি উপলব্ধ!`
                            : `✅ Your location is ${liveDistanceKm.toFixed(1)} km from the shop — FREE Home Delivery available!`}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[#FFF7ED] dark:bg-red-950/50 border border-[#EA580C]/40 dark:border-red-700/60 px-3 py-2.5 text-xs sm:text-sm font-bold text-red-800 dark:text-amber-200 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                        <span>
                          {isBn
                            ? `⚠️ আপনার লোকেশন দোকান থেকে ${formatDigits(liveDistanceKm.toFixed(1), 'bn')} কিমি দূরে (ডেলিভারি সীমা: ${formatDigits(maxKm, 'bn')} কিমি)। অর্ডার করার আগে দোকানে কল করে কনফার্ম করুন।`
                            : `⚠️ Your location is ${liveDistanceKm.toFixed(1)} km away (Delivery limit: ${maxKm} km). Please call the shop to confirm before ordering.`}
                        </span>
                      </div>
                    )}

                    {/* Interactive Free OpenStreetMap + Leaflet Preview */}
                    <LocationMapPreview
                      shopLat={shopLat}
                      shopLng={shopLng}
                      shopName={shopCopy.name}
                      maxDeliveryKm={maxKm}
                      customerLat={location.lat}
                      customerLng={location.lng}
                      lang={lang}
                      onPinChange={applyCoordinates}
                    />
                  </div>
                )}
              </div>

              {/* Address */}
              <div>
                <label
                  htmlFor="customer-address"
                  className="block text-sm font-semibold text-[#271033] dark:text-[#F3E8FF] mb-1.5"
                >
                  {isBn
                    ? 'গ্রামের নাম / পাড়া / বাড়ির কাছের চিহ্ন'
                    : 'Delivery Address / Village & Landmark'}{' '}
                  <span className="text-[#EA580C] dark:text-[#FBBF24]">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#7E668C] dark:text-[#A992BA] absolute left-3.5 top-3.5 pointer-events-none" />
                  <textarea
                    id="customer-address"
                    rows={3}
                    value={customer.address}
                    onChange={(e) => onCustomerChange('address', e.target.value)}
                    placeholder={
                      isBn
                        ? 'যেমন: উত্তরপাড়া, শিব মন্দিরের পাশে, সবুজ গেট বাড়ি'
                        : 'e.g., Uttarpara, near Shiv Temple, Green Gate House'
                    }
                    autoComplete="street-address"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm sm:text-base text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] bg-[#FFFDF7] dark:bg-[#160D1F] focus:bg-white dark:focus:bg-[#231531] focus:outline-none focus:ring-2 transition-all resize-none ${
                      errors.address
                        ? 'border-red-500 focus:ring-red-500/20'
                        : 'border-[#FDE68A] dark:border-purple-300/15 focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:ring-[#6B21A8]/15 dark:focus:ring-[#FBBF24]/20'
                    }`}
                  />
                </div>
                {errors.address && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                    {errors.address}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Digital KOT Ticket / Order Slip Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#1C1226] rounded-[24px] border border-[#FDE68A] dark:border-[#FBBF24]/25 shadow-[0_14px_34px_-18px_rgba(59,7,100,0.28)] overflow-hidden">
          {/* Deep Royal Plum & Mango Saffron KOT Header */}
          <div className="bg-gradient-to-r from-[#3B0764] via-[#581C87] to-[#6B21A8] px-5 py-4 text-[#FFFDF7] border-b border-[#F59E0B]/45">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/12 border border-[#F59E0B]/50 flex items-center justify-center shrink-0">
                  <ReceiptText className="w-4.5 h-4.5 text-[#FBBF24]" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FBBF24]">
                    {isDineIn ? 'LIVE KOT TICKET' : 'ORDER SLIP'}
                  </p>
                  <h3 className="font-display text-lg font-bold text-white leading-tight">
                    {isBn ? 'বিলের বিবরণ' : 'Bill Breakdown'}
                  </h3>
                </div>
              </div>

              <span className="px-2.5 py-1 rounded-lg bg-white/12 border border-[#F59E0B]/40 text-[11px] font-bold text-[#FDE68A] whitespace-nowrap shrink-0">
                {isDineIn
                  ? isBn
                    ? `🍽️ টেবিল${cleanTable ? ` ${formatDigits(cleanTable, 'bn')}` : ''}`
                    : `🍽️ Dine-In${cleanTable ? ` • T-${cleanTable}` : ''}`
                  : isBn
                  ? 'ক্যাশ অন ডেলিভারি'
                  : 'COD'}
              </span>
            </div>
          </div>

          {/* Perforated Ticket Edge Visual */}
          <div className="relative h-3 bg-[#FFF9EB] dark:bg-[#160D1F] border-b-2 border-dashed border-[#FDE68A] dark:border-purple-300/20">
            <span
              aria-hidden="true"
              className="absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#FFFDF7] dark:bg-[#120B18] border-r border-[#FDE68A] dark:border-purple-300/20"
            />
            <span
              aria-hidden="true"
              className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#FFFDF7] dark:bg-[#120B18] border-l border-[#FDE68A] dark:border-purple-300/20"
            />
          </div>

          <div className="p-5 sm:p-6">
            {orderedItems.length === 0 ? (
              <div className="py-7 text-center">
                <p className="text-sm font-semibold text-[#271033] dark:text-[#F3E8FF]">
                  {isBn ? 'আপনার অর্ডার স্লিপ এখন খালি রয়েছে।' : 'Your order slip is empty.'}
                </p>
                <p className="text-xs text-[#7E668C] dark:text-[#A992BA] mt-1">
                  {isBn
                    ? 'উপরের মেনু থেকে পছন্দের খাবারের পাশে ‘+ যোগ করুন’ বাটনে ট্যাপ করুন।'
                    : 'Tap ‘+ Add’ on any dish above to add it to your ticket.'}
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-dotted divide-[#FDE68A] dark:divide-purple-300/15">
                  {orderedItems.map((item) => {
                    const qty = cart[item.id] ?? 0;
                    const itemName = getDishCopy(item, lang).name;
                    return (
                      <li
                        key={item.id}
                        className="py-2.5 flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="text-[#271033] dark:text-[#FEF9F0] font-medium">
                          {itemName}{' '}
                          <span className="text-[#7E668C] dark:text-[#C4B3D1] tabular-nums font-semibold">
                            × {formatDigits(qty, lang)}
                          </span>
                        </span>
                        <span className="font-bold text-[#271033] dark:text-white tabular-nums shrink-0">
                          {formatCurrency(item.price * qty, lang)}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="pt-3.5 mt-3 border-t-2 border-dashed border-[#FDE68A] dark:border-purple-300/20 space-y-2 text-sm">
                  <div className="flex justify-between text-[#6B5478] dark:text-[#C4B3D1]">
                    <span>{isBn ? 'খাবারের মোট মূল্য' : 'Item Subtotal'}</span>
                    <span className="font-semibold text-[#271033] dark:text-[#FEF9F0] tabular-nums">
                      {formatCurrency(pricing.subtotal, lang)}
                    </span>
                  </div>

                  {pricing.serviceChargeEnabled &&
                    pricing.serviceChargeAmount > 0 && (
                      <div className="flex justify-between gap-2 text-[#6B5478] dark:text-[#C4B3D1]">
                        <span>{pricing.serviceChargeDisplayLabel}</span>
                        <span className="font-semibold text-[#271033] dark:text-[#FEF9F0] tabular-nums shrink-0">
                          {formatCurrency(pricing.serviceChargeAmount, lang)}
                        </span>
                      </div>
                    )}

                  {isDineIn ? (
                    <div className="flex justify-between items-center gap-2 text-[#6B5478] dark:text-[#C4B3D1]">
                      <span>{isBn ? '🍽️ অর্ডারের ধরন' : '🍽️ Order Mode'}</span>
                      <span className="font-bold text-[#EA580C] dark:text-[#FBBF24] whitespace-nowrap shrink-0">
                        {isBn
                          ? cleanTable
                            ? `টেবিল নং ${formatDigits(cleanTable, 'bn')}`
                            : 'হোটেলে বসে অর্ডার'
                          : cleanTable
                          ? `Dine-In • Table ${cleanTable}`
                          : 'Dine-In Table Order'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-between items-start gap-2 text-[#6B5478] dark:text-[#C4B3D1]">
                      <div>
                        <span>{isBn ? '🚚 হোম ডেলিভারি' : '🚚 Home Delivery'}</span>
                        <p className="text-[11px] text-[#8E769C] dark:text-[#9D89AD] leading-tight mt-0.5">
                          {isBn
                            ? `📍 শুধুমাত্র ${deliveryRadiusText}-এর মধ্যে উপলব্ধ`
                            : `📍 Available within ${deliveryRadiusText} only`}
                        </p>
                      </div>
                      <span className="font-bold text-[#16A34A] dark:text-emerald-400 whitespace-nowrap shrink-0">
                        {isBn ? 'সম্পূর্ণ ফ্রি (FREE)' : 'FREE (₹0)'}
                      </span>
                    </div>
                  )}

                  {hasSpinReward && (
                    <div className="flex items-start justify-between gap-2 text-xs sm:text-sm pt-1">
                      <span className="text-[#6B5478] dark:text-[#C4B3D1]">
                        {isBn ? 'স্পিন পুরস্কার' : 'Spin Reward'}
                      </span>
                      <span
                        className={`font-semibold text-right ${
                          pricing.spinRewardActive
                            ? 'text-[#6B21A8] dark:text-[#FBBF24]'
                            : 'text-[#EA580C] dark:text-[#FDE68A]'
                        }`}
                      >
                        {pricing.spinRewardSummary}
                      </span>
                    </div>
                  )}

                  <div className="pt-3.5 mt-2.5 border-t-2 border-dashed border-[#FDE68A] dark:border-purple-300/20 flex items-center justify-between">
                    <span className="font-display text-base font-bold text-[#271033] dark:text-[#FEF9F0]">
                      {isDineIn
                        ? isBn
                          ? 'সর্বমোট বিল'
                          : 'Total Bill'
                        : isBn
                        ? 'সর্বমোট দেয় (COD)'
                        : 'Final Total (COD)'}
                    </span>
                    <span className="text-2xl font-extrabold text-[#3B0764] dark:text-[#FBBF24] tabular-nums">
                      {formatCurrency(pricing.finalTotal, lang)}
                    </span>
                  </div>

                  {pricing.totalSavings > 0 && (
                    <div className="mt-2 rounded-xl bg-[#FFF7ED] dark:bg-[#F59E0B]/15 border border-[#F59E0B]/40 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-[#9A3412] dark:text-[#FDE68A]">
                      <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24] shrink-0" />
                      <span>
                        {isBn
                          ? `এই অর্ডারে আপনি মোট ${formatCurrency(pricing.totalSavings, 'bn')} সাশ্রয় করছেন!`
                          : `You're saving a total of ${formatCurrency(pricing.totalSavings, 'en')} on this order!`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Vibrant Saffron-Tangerine Primary Order Button */}
                <button
                  type="button"
                  onClick={onPlaceOrder}
                  className="mt-5 w-full min-h-[50px] px-4 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.99] text-white font-extrabold text-base shadow-[0_10px_24px_-6px_rgba(234,88,12,0.55)] transition-all cursor-pointer"
                >
                  {isDineIn
                    ? isBn
                      ? '🍽️ কিচেনে টেবিল অর্ডার পাঠান (KOT) ➔'
                      : '🍽️ Send Table Order to Kitchen (KOT) ➔'
                    : isBn
                    ? 'WhatsApp-এ অর্ডার কনফার্ম করুন ➔'
                    : 'Confirm Order on WhatsApp ➔'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
