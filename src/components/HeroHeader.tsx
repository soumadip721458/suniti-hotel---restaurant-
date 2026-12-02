import { Clock, Gift, Leaf, MapPin, Moon, Star, Sun, Zap } from 'lucide-react';
import type { Language, ShopConfig } from '../types';
import { formatDigits, getLiveWinnersTicker, getShopCopy } from '../utils/i18n';
import { FoodImage } from './FoodImage';

interface HeroHeaderProps {
  shop: ShopConfig;
  lang: Language;
  onToggleLanguage: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  isSpinWheelEnabled: boolean;
  hasWonToday: boolean;
  onOpenSpin: () => void;
  liveRating: number;
  totalReviews: number;
  onRatingClick: () => void;
}

export function HeroHeader({
  shop,
  lang,
  onToggleLanguage,
  isDarkMode,
  onToggleDarkMode,
  isSpinWheelEnabled,
  hasWonToday,
  onOpenSpin,
  liveRating,
  totalReviews,
  onRatingClick,
}: HeroHeaderProps) {
  const isBn = lang === 'bn';
  const shopCopy = getShopCopy(shop, lang);
  const tickerItems = getLiveWinnersTicker(lang);
  const ratingText = formatDigits(liveRating.toFixed(1), lang);
  const reviewCountText = formatDigits(totalReviews, lang);

  return (
    <header className="w-full pt-3 sm:pt-5 pb-2">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-3.5">
        {/* Midnight Plum & Mango Saffron Split-Card Hero */}
        <div className="relative rounded-[26px] overflow-hidden border border-[#F59E0B]/50 dark:border-[#FBBF24]/40 bg-[#3B0764] dark:bg-[#1E0B2E] shadow-[0_20px_50px_-18px_rgba(59,7,100,0.48)] dark:shadow-[0_20px_52px_-16px_rgba(0,0,0,0.75)]">
          {/* Top Utility Strip inside Card */}
          <div className="relative z-20 flex items-center justify-between gap-2 px-3 sm:px-6 pt-3.5 sm:pt-4 pb-3 border-b border-[#F59E0B]/20 bg-[#2A054A]/70 backdrop-blur-md">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleLanguage}
                aria-label={
                  isBn ? 'Switch language to English' : 'ভাষা বাংলায় পরিবর্তন করুন'
                }
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 backdrop-blur-md border border-[#F59E0B]/40 text-xs sm:text-sm font-semibold text-[#FFFDF7] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span
                  className={
                    isBn
                      ? 'text-[#FBBF24] underline underline-offset-4 decoration-2'
                      : 'text-white/75'
                  }
                >
                  বাংলা
                </span>
                <span aria-hidden="true" className="text-white/30">
                  /
                </span>
                <span
                  className={
                    !isBn
                      ? 'text-[#FBBF24] underline underline-offset-4 decoration-2'
                      : 'text-white/75'
                  }
                >
                  EN
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={
                  isDarkMode
                    ? isBn
                      ? 'লাইট মোড চালু করুন'
                      : 'Switch to Light Mode'
                    : isBn
                    ? 'ডার্ক মোড চালু করুন'
                    : 'Switch to Dark Mode'
                }
                title={
                  isDarkMode
                    ? isBn
                      ? 'লাইট মোড'
                      : 'Light Mode'
                    : isBn
                    ? 'ডার্ক মোড'
                    : 'Dark Mode'
                }
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-[#F59E0B]/35 text-[#FFFDF7] flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
              >
                {isDarkMode ? (
                  <Sun className="w-4 h-4 text-[#FBBF24]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#FEF3C7]" />
                )}
              </button>
            </div>

            {isSpinWheelEnabled ? (
              <button
                type="button"
                onClick={onOpenSpin}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-[0_6px_18px_-4px_rgba(245,158,11,0.55)] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Gift className="w-4 h-4 shrink-0" />
                <span>
                  {hasWonToday
                    ? isBn
                      ? 'আপনার পুরস্কার'
                      : 'Your Prize'
                    : isBn
                    ? 'স্পিন ও জিতুন'
                    : 'Spin & Win'}
                </span>
              </button>
            ) : (
              <span className="text-xs font-medium text-[#FBBF24] whitespace-nowrap shrink-0">
                {isBn ? 'পরিবার ও অতিথি আপ্যায়ন' : 'Fine Family Dining'}
              </span>
            )}
          </div>

          {/* Split-Card Body: Left Deep Royal Plum Typography | Right Culinary Showcase Photo */}
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Editorial Brand Column */}
            <div className="lg:col-span-7 relative z-10 px-5 sm:px-7 py-6 sm:py-8 flex flex-col justify-between bg-gradient-to-br from-[#3B0764] via-[#581C87] to-[#6B21A8] dark:from-[#1E0B2E] dark:via-[#2E1049] dark:to-[#4C1D95]/75">
              <div>
                {/* Glowing Mango Saffron Open Status Badge */}
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#2A054A]/65 backdrop-blur-md border border-[#F59E0B]/50 px-3 py-1.5 text-xs font-semibold text-[#FDE68A] mb-4 shadow-[0_0_20px_-6px_rgba(245,158,11,0.45)]">
                  <Clock className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                  <span>{shopCopy.statusText}</span>
                </div>

                {/* Upscale Hotel Brand Heading */}
                <h1 className="font-display text-[28px] sm:text-4xl lg:text-[40px] font-bold text-[#FFFDF7] leading-[1.18] tracking-tight [text-wrap:balance]">
                  {shopCopy.name}
                </h1>

                {shopCopy.subtitle && (
                  <p className="mt-2 text-sm sm:text-base font-medium text-[#FDE68A]/95 leading-relaxed">
                    {shopCopy.subtitle}
                  </p>
                )}
              </div>

              {/* Clean Location & Rating Metadata Line */}
              <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[#F3E8FF]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#FBBF24] shrink-0" />
                  <span>{shopCopy.address}</span>
                </span>
                <span aria-hidden="true" className="text-white/30 hidden sm:inline">
                  ·
                </span>
                <button
                  type="button"
                  onClick={onRatingClick}
                  aria-label={
                    isBn
                      ? 'কাস্টমার রেটিং ও রিভিউ দেখুন'
                      : 'View customer ratings and reviews'
                  }
                  className="inline-flex items-center gap-1.5 text-[#FBBF24] hover:text-white font-semibold tabular-nums underline-offset-4 hover:underline transition-colors cursor-pointer"
                >
                  <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                  <span>{ratingText}</span>
                  <span className="text-[#E9D5FF] font-normal">
                    ({reviewCountText}+ {isBn ? 'রিভিউ' : 'Reviews'})
                  </span>
                </button>
              </div>
            </div>

            {/* Right Signature Culinary Photo Column */}
            <div className="lg:col-span-5 relative min-h-[210px] sm:min-h-[250px] lg:min-h-full overflow-hidden bg-[#2A054A] order-first lg:order-last">
              <FoodImage
                src={shop.heroImage}
                alt={shopCopy.name}
                fallbackLabel={shopCopy.name}
                className="w-full h-full lg:absolute lg:inset-0 object-cover object-center"
              />
              {/* Soft Plum Scrim for Rich Culinary Contrast */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#2A054A]/80 via-[#2A054A]/20 to-transparent lg:bg-gradient-to-r lg:from-[#3B0764]/45 lg:via-transparent lg:to-transparent pointer-events-none"
              />

              {/* Floating Glassmorphism Signature Tag on Photo */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#2A054A]/80 backdrop-blur-md border border-[#F59E0B]/50 px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#FFFDF7] shadow-md">
                  <span className="text-[#FBBF24]">
                    {isBn ? 'সকাল ১১টা – রাত ১১টা' : '11:00 AM – 11:00 PM'}
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span className="text-[#FDE68A]">
                    {isBn ? 'প্রতিদিন খোলা' : 'Open Daily'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Slim Mango-Saffron-on-Plum Winners Marquee (only when Spin & Win is enabled) */}
          {isSpinWheelEnabled && (
            <div
              aria-label={isBn ? 'সাম্প্রতিক বিজয়ীদের তালিকা' : 'Recent winners ticker'}
              className="w-full bg-[#24043D] dark:bg-[#150821] border-t border-[#F59E0B]/30 overflow-hidden py-2"
            >
              <div className="animate-ticker flex items-center gap-8 text-xs font-medium text-[#FEF9F0]">
                {[...tickerItems, ...tickerItems].map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <span className="text-[#FBBF24]">{item}</span>
                    <span aria-hidden="true" className="text-[#F59E0B]/50 pl-4">
                      ✦
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Floating 3-Column Quick Highlight Strip */}
        <div className="grid grid-cols-3 rounded-2xl bg-white dark:bg-[#1C1226] border border-[#FDE68A] dark:border-[#FBBF24]/25 shadow-[0_10px_28px_-14px_rgba(234,88,12,0.16)] dark:shadow-[0_12px_30px_-14px_rgba(0,0,0,0.55)] divide-x divide-[#FEF3C7] dark:divide-purple-300/15 overflow-hidden">
          <div className="px-2.5 sm:px-4 py-3 sm:py-3.5 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2.5 text-center sm:text-left">
            <span className="w-8 h-8 rounded-xl bg-[#FFF7ED] dark:bg-[#EA580C]/20 border border-[#FDE68A] dark:border-[#F59E0B]/30 text-[#EA580C] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-sm font-bold text-[#271033] dark:text-[#FEF9F0] leading-tight">
                {isBn ? '⚡ দ্রুত টেবিল সার্ভিস' : '⚡ Fast Table Service'}
              </p>
              <p className="hidden sm:block text-[11px] text-[#6B5478] dark:text-[#C4B3D1] mt-0.5">
                {isBn ? 'সরাসরি কিচেনে অর্ডার' : 'Direct Kitchen KOT'}
              </p>
            </div>
          </div>

          <div className="px-2.5 sm:px-4 py-3 sm:py-3.5 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2.5 text-center sm:text-left">
            <span className="w-8 h-8 rounded-xl bg-[#F3E8FF] dark:bg-[#6B21A8]/30 border border-[#E9D5FF] dark:border-purple-400/30 text-[#6B21A8] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <Leaf className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-sm font-bold text-[#271033] dark:text-[#FEF9F0] leading-tight">
                {isBn ? '🌿 ১০০% ফ্রেশ মশলা' : '🌿 100% Fresh Spices'}
              </p>
              <p className="hidden sm:block text-[11px] text-[#6B5478] dark:text-[#C4B3D1] mt-0.5">
                {isBn ? 'প্রতিদিন তাজা রান্না' : 'Cooked Fresh Daily'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRatingClick}
            className="px-2 sm:px-4 py-3 sm:py-3.5 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2.5 text-center sm:text-left hover:bg-[#FFFBEB] dark:hover:bg-[#271836] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F59E0B]"
          >
            <span className="w-8 h-8 rounded-xl bg-[#FEF3C7] dark:bg-[#F59E0B]/20 border border-[#FDE68A] dark:border-[#FBBF24]/30 text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 fill-current" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-sm font-bold text-[#271033] dark:text-[#FEF9F0] leading-tight tabular-nums">
                {isBn ? `⭐ ${ratingText} রেটিং` : `⭐ ${ratingText} Rating`}
              </p>
              <p className="hidden sm:block text-[11px] text-[#6B5478] dark:text-[#C4B3D1] mt-0.5 tabular-nums">
                {reviewCountText}+ {isBn ? 'খুশি গ্রাহক' : 'Happy Guests'}
              </p>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
