import { useMemo } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { inferDietType, normalizeDishCategory } from '../data/defaults';
import type {
  DietFilter,
  DietType,
  Dish,
  Language,
  MenuCategory,
} from '../types';
import {
  formatCurrency,
  formatDigits,
  getCategoryDisplayName,
  getDishCopy,
} from '../utils/i18n';
import { FoodImage } from './FoodImage';

interface MenuSectionProps {
  dishes: Dish[];
  menuCategories: string[];
  lang: Language;
  dietFilter: DietFilter;
  onDietFilterChange: (diet: DietFilter) => void;
  activeCategory: MenuCategory;
  onCategoryChange: (cat: MenuCategory) => void;
  cart: Record<string, number>;
  onUpdateQty: (dishId: string, delta: number) => void;
}

/**
 * Authentic Indian FSSAI-style square Veg (green) / Non-Veg (red) dietary indicator.
 */
export function DietSymbol({
  dietType,
  size = 'md',
}: {
  dietType: DietType;
  size?: 'sm' | 'md';
}) {
  const isVeg = dietType === 'veg';
  const boxClass =
    size === 'sm' ? 'w-3.5 h-3.5 rounded-[3px]' : 'w-4 h-4 rounded-[3.5px]';
  const dotClass = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  return (
    <span
      aria-hidden="true"
      title={isVeg ? 'Veg' : 'Non-Veg'}
      className={`inline-flex items-center justify-center shrink-0 border-[1.5px] bg-white dark:bg-[#1C1226] ${boxClass} ${
        isVeg ? 'border-emerald-600' : 'border-[#c81e1e]'
      }`}
    >
      <span
        className={`rounded-full ${dotClass} ${
          isVeg ? 'bg-emerald-600' : 'bg-[#c81e1e]'
        }`}
      />
    </span>
  );
}

export function MenuSection({
  dishes,
  menuCategories,
  lang,
  dietFilter,
  onDietFilterChange,
  activeCategory,
  onCategoryChange,
  cart,
  onUpdateQty,
}: MenuSectionProps) {
  const isBn = lang === 'bn';

  // Normalize each dish's category & dietType once for consistent filtering
  const normalizedDishes = useMemo(
    () =>
      dishes.map((dish) => ({
        dish,
        category: normalizeDishCategory(dish.category),
        dietType: inferDietType(dish),
      })),
    [dishes]
  );

  // Total Veg & Non-Veg counts across the entire menu
  const { vegTotalCount, nonVegTotalCount } = useMemo(() => {
    let veg = 0;
    let nonVeg = 0;
    for (const item of normalizedDishes) {
      if (item.dietType === 'veg') veg += 1;
      else nonVeg += 1;
    }
    return { vegTotalCount: veg, nonVegTotalCount: nonVeg };
  }, [normalizedDishes]);

  // Dishes matching the active Veg / Non-Veg filter
  const dietMatchedDishes = useMemo(() => {
    if (dietFilter === 'all') return normalizedDishes;
    return normalizedDishes.filter((item) => item.dietType === dietFilter);
  }, [normalizedDishes, dietFilter]);

  // Build ordered unique active categories — automatically hiding categories with 0 dishes
  const activeCategoryTabs = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();

    for (const rawCat of menuCategories) {
      const cat = normalizeDishCategory(rawCat);
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        ordered.push(cat);
      }
    }
    for (const item of normalizedDishes) {
      if (!seen.has(item.category)) {
        seen.add(item.category);
        ordered.push(item.category);
      }
    }

    return ordered
      .map((cat) => {
        const totalInCategory = normalizedDishes.filter(
          (item) => item.category === cat
        ).length;
        const matchingDietCount = dietMatchedDishes.filter(
          (item) => item.category === cat
        ).length;
        return {
          id: cat,
          label: getCategoryDisplayName(cat, lang),
          totalInCategory,
          matchingDietCount,
        };
      })
      .filter((tab) => tab.totalInCategory > 0);
  }, [menuCategories, normalizedDishes, dietMatchedDishes, lang]);

  // Final filtered dish list combining Diet Type + Category
  const filteredDishes = useMemo(() => {
    if (activeCategory === 'all') {
      return dietMatchedDishes;
    }
    const targetCat = normalizeDishCategory(activeCategory);
    return dietMatchedDishes.filter((item) => item.category === targetCat);
  }, [dietMatchedDishes, activeCategory]);

  const hasActiveFilters = dietFilter !== 'all' || activeCategory !== 'all';

  return (
    <section aria-labelledby="menu-heading" className="pt-5">
      {/* Editorial Section Heading */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 mb-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#EA580C] dark:text-[#FBBF24] tracking-wide">
              {isBn ? 'রয়্যাল কিচেন সিলেকশন' : 'Royal Kitchen Selection'}
            </p>
            <h2
              id="menu-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#271033] dark:text-[#FEF9F0] leading-tight mt-0.5"
            >
              {isBn ? 'আমাদের স্পেশাল মেনু' : 'Our Special Menu'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#6B5478] dark:text-[#C4B3D1]">
            {isBn
              ? 'টাটকা ও গরম পরিবেশন · ভেজ ও নন-ভেজ আলাদা বাছাই করুন'
              : 'Served piping hot · Filter by Veg, Non-Veg or Category'}
          </p>
        </div>
      </div>

      {/* Sticky Category & Veg/Non-Veg Filter Bar */}
      <div className="sticky top-0 z-30 bg-[#FFFDF7]/94 dark:bg-[#120B18]/94 backdrop-blur-md border-y border-[#FDE68A] dark:border-purple-300/15 shadow-[0_6px_22px_-14px_rgba(59,7,100,0.22)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          {/* Quick Veg / Non-Veg Segmented Controls */}
          <div
            role="group"
            aria-label={isBn ? 'ভেজ ও নন-ভেজ ফিল্টার' : 'Veg and Non-Veg filter'}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
          >
            <button
              type="button"
              aria-pressed={dietFilter === 'all'}
              onClick={() => onDietFilterChange('all')}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition-all duration-200 cursor-pointer inline-flex items-center gap-1.5 border ${
                dietFilter === 'all'
                  ? 'bg-gradient-to-r from-[#3B0764] to-[#6B21A8] text-[#FFFDF7] border-[#F59E0B]/55 shadow-xs'
                  : 'bg-white dark:bg-[#1C1226] text-[#271033] dark:text-[#F3E8FF] border-[#FDE68A] dark:border-purple-300/20 hover:border-[#6B21A8]/50'
              }`}
            >
              <span>{isBn ? 'সব খাবার' : 'All'}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  dietFilter === 'all'
                    ? 'text-[#FBBF24]'
                    : 'text-[#6B5478] dark:text-[#C4B3D1]'
                }`}
              >
                ({formatDigits(dishes.length, lang)})
              </span>
            </button>

            <button
              type="button"
              aria-pressed={dietFilter === 'veg'}
              onClick={() =>
                onDietFilterChange(dietFilter === 'veg' ? 'all' : 'veg')
              }
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition-all duration-200 cursor-pointer inline-flex items-center gap-1.5 border ${
                dietFilter === 'veg'
                  ? 'bg-[#047857] text-white border-[#047857] shadow-xs'
                  : 'bg-white dark:bg-[#1C1226] text-[#065F46] dark:text-emerald-300 border-emerald-600/25 dark:border-emerald-500/35 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
              }`}
            >
              <DietSymbol dietType="veg" size="sm" />
              <span>{isBn ? 'ভেজ' : 'Veg'}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  dietFilter === 'veg'
                    ? 'text-emerald-100'
                    : 'text-emerald-700/75 dark:text-emerald-400/80'
                }`}
              >
                ({formatDigits(vegTotalCount, lang)})
              </span>
            </button>

            <button
              type="button"
              aria-pressed={dietFilter === 'non-veg'}
              onClick={() =>
                onDietFilterChange(dietFilter === 'non-veg' ? 'all' : 'non-veg')
              }
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition-all duration-200 cursor-pointer inline-flex items-center gap-1.5 border ${
                dietFilter === 'non-veg'
                  ? 'bg-[#b91c1c] text-white border-[#b91c1c] shadow-xs'
                  : 'bg-white dark:bg-[#1C1226] text-[#991b1b] dark:text-red-300 border-red-600/25 dark:border-red-500/35 hover:bg-red-50 dark:hover:bg-red-950/40'
              }`}
            >
              <DietSymbol dietType="non-veg" size="sm" />
              <span>{isBn ? 'নন-ভেজ' : 'Non-Veg'}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  dietFilter === 'non-veg'
                    ? 'text-red-100'
                    : 'text-[#b91c1c]/75 dark:text-red-400/80'
                }`}
              >
                ({formatDigits(nonVegTotalCount, lang)})
              </span>
            </button>
          </div>

          {/* Dynamic Category Filter Tabs (Deep Plum + Mango Saffron Active State) */}
          <div
            role="tablist"
            aria-label={isBn ? 'খাবারের ক্যাটাগরি' : 'Food categories'}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            <button
              role="tab"
              type="button"
              aria-selected={activeCategory === 'all'}
              onClick={() => onCategoryChange('all')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition-all duration-200 cursor-pointer flex items-center gap-1.5 border ${
                activeCategory === 'all'
                  ? 'bg-gradient-to-r from-[#3B0764] to-[#6B21A8] text-[#FFFDF7] border-[#F59E0B]/60 shadow-[0_4px_14px_-4px_rgba(107,33,168,0.45)]'
                  : 'bg-white dark:bg-[#1C1226] text-[#271033] dark:text-[#F3E8FF] border-[#FDE68A] dark:border-purple-300/15 hover:border-[#F59E0B]'
              }`}
            >
              <span>{isBn ? 'সব ক্যাটাগরি' : 'All Menu'}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  activeCategory === 'all'
                    ? 'text-[#FBBF24]'
                    : 'text-[#6B5478] dark:text-[#C4B3D1]'
                }`}
              >
                ({formatDigits(dietMatchedDishes.length, lang)})
              </span>
            </button>

            {activeCategoryTabs.map((tab) => {
              const isActive =
                activeCategory !== 'all' &&
                normalizeDishCategory(activeCategory) === tab.id;
              const displayCount =
                dietFilter === 'all'
                  ? tab.totalInCategory
                  : tab.matchingDietCount;

              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => onCategoryChange(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition-all duration-200 cursor-pointer flex items-center gap-1.5 border ${
                    isActive
                      ? 'bg-gradient-to-r from-[#3B0764] to-[#6B21A8] text-[#FFFDF7] border-[#F59E0B]/60 shadow-[0_4px_14px_-4px_rgba(107,33,168,0.45)]'
                      : 'bg-white dark:bg-[#1C1226] text-[#271033] dark:text-[#F3E8FF] border-[#FDE68A] dark:border-purple-300/15 hover:border-[#F59E0B]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive
                        ? 'text-[#FBBF24]'
                        : 'text-[#6B5478] dark:text-[#C4B3D1]'
                    }`}
                  >
                    ({formatDigits(displayCount, lang)})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Magazine-Style Menu Grid */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5">
        {filteredDishes.length === 0 ? (
          <div className="bg-white dark:bg-[#1C1226] rounded-2xl border border-[#FDE68A] dark:border-purple-300/15 p-8 text-center space-y-3">
            <p className="font-display text-lg font-bold text-[#271033] dark:text-[#FEF9F0]">
              {dietFilter === 'veg'
                ? isBn
                  ? 'এই বিভাগে এখনো কোনো ভেজ (Veg) খাবার পাওয়া যায়নি।'
                  : 'No Veg dishes found in this category right now.'
                : dietFilter === 'non-veg'
                ? isBn
                  ? 'এই বিভাগে এখনো কোনো নন-ভেজ (Non-Veg) খাবার পাওয়া যায়নি।'
                  : 'No Non-Veg dishes found in this category right now.'
                : isBn
                ? 'এই ক্যাটাগরিতে এখনো কোনো খাবার যোগ করা হয়নি।'
                : 'No dishes added in this category yet.'}
            </p>
            <p className="text-sm text-[#6B5478] dark:text-[#C4B3D1]">
              {isBn
                ? 'অন্য ক্যাটাগরি বেছে নিন অথবা সব খাবার দেখতে নিচে ক্লিক করুন।'
                : 'Try another category or reset filters to view the full menu.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onDietFilterChange('all');
                  onCategoryChange('all');
                }}
                className="mt-1 inline-flex items-center gap-1.5 min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] text-white text-sm font-bold shadow-[0_8px_20px_-6px_rgba(234,88,12,0.5)] transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-[#FEF3C7]" />
                <span>{isBn ? 'সব খাবার দেখুন' : 'Show All Dishes'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDishes.map(({ dish, category, dietType }) => {
              const isSoldOut = dish.inStock === false;
              const qty = isSoldOut ? 0 : cart[dish.id] ?? 0;
              const dishCopy = getDishCopy(dish, lang);
              const categoryLabel = getCategoryDisplayName(category, lang);
              const isVeg = dietType === 'veg';
              const discountPct =
                dish.oldPrice && dish.oldPrice > dish.price
                  ? Math.round(
                      ((dish.oldPrice - dish.price) / dish.oldPrice) * 100
                    )
                  : 0;

              return (
                <article
                  key={dish.id}
                  aria-disabled={isSoldOut || undefined}
                  className={`group bg-white dark:bg-[#1C1226] rounded-[22px] overflow-hidden border transition-all duration-200 flex flex-col ${
                    isSoldOut
                      ? 'opacity-80 border-red-200/80 dark:border-red-500/30'
                      : qty > 0
                      ? 'border-[#EA580C] dark:border-[#FBBF24] shadow-[0_14px_30px_-14px_rgba(234,88,12,0.32)]'
                      : 'border-[#FDE68A] dark:border-purple-300/15 hover:-translate-y-0.5 hover:border-[#F59E0B] hover:shadow-[0_14px_32px_-16px_rgba(59,7,100,0.22)] dark:hover:border-[#FBBF24]/45'
                  }`}
                >
                  {/* Large High-Contrast Editorial Dish Photo */}
                  <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#24043D]">
                    <FoodImage
                      src={dish.image}
                      alt={dishCopy.name}
                      fallbackLabel={dishCopy.name}
                      className={`w-full h-full object-cover transition-transform duration-300 ${
                        isSoldOut
                          ? 'grayscale-[85%] brightness-75'
                          : 'group-hover:scale-[1.04]'
                      }`}
                    />

                    {/* Subtle Top & Bottom Contrast Vignette */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#1F0433]/60 to-transparent pointer-events-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#1F0433]/55 to-transparent pointer-events-none"
                    />

                    {/* Deep Plum + Mango Saffron Bestseller Badge */}
                    {dishCopy.badge && !isSoldOut && (
                      <span className="absolute top-3 left-3 bg-[#3B0764]/92 backdrop-blur-md border border-[#F59E0B]/55 text-[#FBBF24] text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-sm">
                        {dishCopy.badge}
                      </span>
                    )}

                    {/* Vibrant Mango Saffron & Tangerine Discount Tag */}
                    {discountPct > 0 && !isSoldOut && (
                      <span className="absolute top-3 right-3 bg-gradient-to-r from-[#EA580C] to-[#F59E0B] text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-[0_4px_14px_-2px_rgba(234,88,12,0.6)] tabular-nums">
                        {formatDigits(discountPct, lang)}%{' '}
                        {isBn ? 'ছাড়' : 'OFF'}
                      </span>
                    )}

                    {/* Authentic FSSAI Veg / Non-Veg Overlay Indicator */}
                    <span
                      className={`absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#FFFDF7]/95 dark:bg-[#120B18]/92 backdrop-blur-xs shadow-sm border text-[11px] font-bold ${
                        isVeg
                          ? 'border-emerald-600/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-red-600/35 text-[#991b1b] dark:text-red-300'
                      }`}
                    >
                      <DietSymbol dietType={dietType} size="sm" />
                      <span>
                        {isVeg
                          ? isBn
                            ? 'ভেজ'
                            : 'Veg'
                          : isBn
                          ? 'নন-ভেজ'
                          : 'Non-Veg'}
                      </span>
                    </span>

                    {isSoldOut && (
                      <div className="absolute inset-0 bg-[#1A0826]/50 flex items-center justify-center p-3">
                        <span className="bg-[#991b1b] text-white text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl shadow-lg border border-white/20 text-center">
                          {isBn
                            ? 'আজকের মতো শেষ (Sold Out)'
                            : 'Sold Out for Today'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Editorial Card Body */}
                  <div className="p-4 sm:p-5 flex flex-col flex-1">
                    {/* Quiet Unboxed Category Kicker + FSSAI Symbol */}
                    <div className="flex items-center gap-1.5 text-xs text-[#6B5478] dark:text-[#C4B3D1] mb-1">
                      <DietSymbol dietType={dietType} size="sm" />
                      <span className="font-medium truncate">
                        {categoryLabel}
                      </span>
                    </div>

                    <h3
                      className={`font-display text-lg sm:text-[19px] font-bold leading-snug ${
                        isSoldOut
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-[#271033] dark:text-[#FEF9F0]'
                      }`}
                    >
                      {dishCopy.name}
                    </h3>

                    <p className="mt-1.5 text-sm text-[#6B5478] dark:text-[#C4B3D1] leading-relaxed line-clamp-2 flex-1">
                      {dishCopy.description}
                    </p>

                    {/* Price & Vibrant Saffron-Tangerine + Add / Quantity Stepper */}
                    <div className="mt-4 pt-3.5 border-t border-[#FEF3C7] dark:border-purple-300/12 flex items-center justify-between gap-3">
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span
                          className={`text-xl font-extrabold ${
                            isSoldOut
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-[#3B0764] dark:text-[#FBBF24]'
                          }`}
                        >
                          {formatCurrency(dish.price, lang)}
                        </span>
                        {dish.oldPrice && dish.oldPrice > dish.price && (
                          <span className="text-xs sm:text-sm text-[#9A86A6] dark:text-[#867297] line-through">
                            {formatCurrency(dish.oldPrice, lang)}
                          </span>
                        )}
                      </div>

                      {isSoldOut ? (
                        <button
                          type="button"
                          disabled
                          aria-disabled="true"
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-[#991b1b] dark:text-red-300 border border-red-200 dark:border-red-500/35 text-xs font-bold cursor-not-allowed select-none whitespace-nowrap"
                        >
                          {isBn ? 'শেষ হয়ে গেছে' : 'Sold Out'}
                        </button>
                      ) : qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => onUpdateQty(dish.id, 1)}
                          aria-label={
                            isBn
                              ? `${dishCopy.name} যোগ করুন`
                              : `Add ${dishCopy.name}`
                          }
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] hover:scale-[1.03] active:scale-[0.93] text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(234,88,12,0.55)] transition-all duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)] cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4 text-white shrink-0" />
                          <span>{isBn ? 'যোগ করুন' : 'Add'}</span>
                        </button>
                      ) : (
                        <div
                          aria-label={
                            isBn
                              ? `${dishCopy.name} পরিমাণ নিয়ন্ত্রণ`
                              : `${dishCopy.name} quantity control`
                          }
                          className="inline-flex items-center rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] text-white overflow-hidden shadow-[0_8px_20px_-6px_rgba(234,88,12,0.55)] transition-transform duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                        >
                          <button
                            type="button"
                            onClick={() => onUpdateQty(dish.id, -1)}
                            aria-label={
                              isBn
                                ? `${dishCopy.name} কমান`
                                : `Decrease ${dishCopy.name}`
                            }
                            className="w-9 h-10 flex items-center justify-center text-white hover:bg-black/15 active:scale-90 transition-all cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>

                          <span
                            key={qty}
                            className="min-w-[28px] text-center text-sm font-extrabold text-white tabular-nums select-none"
                          >
                            {formatDigits(qty, lang)}
                          </span>

                          <button
                            type="button"
                            onClick={() => onUpdateQty(dish.id, 1)}
                            aria-label={
                              isBn
                                ? `${dishCopy.name} বাড়ান`
                                : `Increase ${dishCopy.name}`
                            }
                            className="w-9 h-10 flex items-center justify-center text-white hover:bg-black/15 active:scale-90 transition-all cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
