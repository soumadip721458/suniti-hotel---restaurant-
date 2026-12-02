import { ArrowRight, CheckCircle2, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import type { Language, OrderPricing, OrderType, ShopConfig } from '../types';
import { formatCurrency, formatDigits, getShopCopy } from '../utils/i18n';

interface BottomCheckoutBarProps {
  shop: ShopConfig;
  lang: Language;
  isHomeDeliveryEnabled: boolean;
  orderType: OrderType;
  tableNumber?: string;
  pricing: OrderPricing;
  onCheckoutClick: () => void;
}

export function BottomCheckoutBar({
  shop,
  lang,
  isHomeDeliveryEnabled,
  orderType,
  tableNumber,
  pricing,
  onCheckoutClick,
}: BottomCheckoutBarProps) {
  const isBn = lang === 'bn';
  const { deliveryRadiusText } = getShopCopy(shop, lang);
  const homeDeliveryEnabled = isHomeDeliveryEnabled;
  const isDineIn = orderType === 'dine_in' || !homeDeliveryEnabled;
  const cleanTable = (tableNumber || '').trim();

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 shadow-[0_-10px_30px_rgba(39,16,51,0.38)]">
      {/* Dynamic Mode Trust Strip */}
      {isDineIn ? (
        <div className="w-full bg-gradient-to-r from-[#C2410C] via-[#EA580C] to-[#D97706] text-white border-t border-[#FDE68A]/45">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm font-semibold text-center leading-tight">
            <span className="inline-flex items-center gap-1.5">
              <UtensilsCrossed className="w-4 h-4 text-[#FEF3C7] shrink-0" />
              <span>
                {isBn
                  ? `🍽️ হোটেলে বসে টেবিল অর্ডার${
                      cleanTable ? ` • টেবিল নং ${formatDigits(cleanTable, 'bn')}` : ''
                    }`
                  : `🍽️ Dine-In Table Order${
                      cleanTable ? ` • Table ${cleanTable}` : ''
                    }`}
              </span>
            </span>
            <span aria-hidden="true" className="text-[#FDE68A]/75 hidden sm:inline">
              •
            </span>
            <span className="text-[#FFFBEB]/95 text-[11px] sm:text-xs font-medium">
              {!homeDeliveryEnabled
                ? isBn
                  ? 'বর্তমানে শুধুমাত্র হোটেলে বসে টেবিল অর্ডার চালু আছে'
                  : 'Currently, only Dine-In table ordering is open'
                : isBn
                ? 'সরাসরি রান্নাঘরে অর্ডার (Instant KOT)'
                : 'Direct to Kitchen (Instant KOT)'}
            </span>
          </div>
        </div>
      ) : (
        <div className="w-full bg-[#581C87] text-[#FFFDF7] border-t border-[#F59E0B]/40">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm font-semibold text-center leading-tight">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <span>
                {isBn
                  ? '🚚 হোম ডেলিভারি: সম্পূর্ণ ফ্রি (FREE)'
                  : '🚚 Home Delivery: FREE'}
              </span>
            </span>
            <span aria-hidden="true" className="text-[#E9D5FF]/70 hidden sm:inline">
              •
            </span>
            <span className="text-[#F3E8FF]/95 text-[11px] sm:text-xs font-medium">
              {isBn
                ? `📍 শুধুমাত্র ${deliveryRadiusText}-এর মধ্যে হোম ডেলিভারি উপলব্ধ`
                : `📍 Available within ${deliveryRadiusText} only`}
            </span>
          </div>
        </div>
      )}

      {/* Fixed Deep Royal Plum Checkout Bar */}
      <div className="bg-[#2A054A] dark:bg-[#190B24] border-t border-[#F59E0B]/35 text-[#FFFDF7] pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Payable Total & Breakdown */}
          <div className="min-w-0 flex items-center gap-2.5 sm:gap-3">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-white/10 border border-[#F59E0B]/40 items-center justify-center shrink-0">
              {isDineIn ? (
                <UtensilsCrossed className="w-5 h-5 text-[#FBBF24]" />
              ) : (
                <ShoppingBag className="w-5 h-5 text-[#FBBF24]" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-lg sm:text-2xl font-extrabold text-white tabular-nums leading-none">
                  {formatCurrency(pricing.finalTotal, lang)}
                </span>
                <span className="text-[11px] sm:text-xs text-[#E9D5FF] tabular-nums truncate max-w-[165px] sm:max-w-none">
                  {pricing.itemCount > 0
                    ? isBn
                      ? `${formatDigits(pricing.itemCount, 'bn')}টি আইটেম • ${
                          isDineIn ? 'টেবিল অর্ডার' : 'ফ্রি ডেলিভারি'
                        }${
                          pricing.serviceChargeEnabled &&
                          pricing.serviceChargeAmount > 0
                            ? ` (+${formatCurrency(pricing.serviceChargeAmount, 'bn')})`
                            : ''
                        }`
                      : `${pricing.itemCount} ${
                          pricing.itemCount === 1 ? 'item' : 'items'
                        } • ${isDineIn ? 'Dine-In' : 'Free Delivery'}${
                          pricing.serviceChargeEnabled &&
                          pricing.serviceChargeAmount > 0
                            ? ` (+${formatCurrency(pricing.serviceChargeAmount, 'en')})`
                            : ''
                        }`
                    : isBn
                    ? 'খাবার বেছে নিন'
                    : 'Select dishes'}
                </span>
              </div>

              {pricing.totalSavings > 0 ? (
                <p className="text-[11px] sm:text-xs font-semibold text-[#FBBF24] truncate mt-0.5 tabular-nums">
                  {isBn
                    ? `মোট সাশ্রয়: ${formatCurrency(pricing.totalSavings, 'bn')}${
                        pricing.spinRewardActive ? ' • স্পিন অফার যুক্ত!' : ''
                      }`
                    : `Total Savings: ${formatCurrency(pricing.totalSavings, 'en')}${
                        pricing.spinRewardActive ? ' • Spin Reward Applied!' : ''
                      }`}
                </p>
              ) : (
                <p className="text-[11px] sm:text-xs text-[#C4B3D1] truncate mt-0.5">
                  {isDineIn
                    ? isBn
                      ? 'হোটেলে বসে অর্ডার • সরাসরি রান্নাঘরে KOT'
                      : 'Dine-In Table Order • Instant Kitchen KOT'
                    : isBn
                    ? 'ক্যাশ অন ডেলিভারি • দ্রুত হোয়াটসঅ্যাপ অর্ডার'
                    : 'Cash on Delivery • Fast WhatsApp Order'}
                </p>
              )}
            </div>
          </div>

          {/* Right: Vibrant Saffron-Tangerine Primary Order CTA */}
          <button
            type="button"
            onClick={onCheckoutClick}
            className="min-h-[44px] sm:min-h-[46px] px-3.5 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.97] text-white font-extrabold text-xs sm:text-base shadow-[0_6px_20px_-4px_rgba(234,88,12,0.6)] flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#2A054A]"
          >
            <span>
              {isDineIn
                ? isBn
                  ? 'টেবিল অর্ডার করুন'
                  : 'Table Order'
                : isBn
                ? 'অর্ডার করুন'
                : 'Order Now'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
