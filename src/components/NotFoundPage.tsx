import { ArrowLeft, Compass, UtensilsCrossed } from 'lucide-react';
import type { Language } from '../types';

interface NotFoundPageProps {
  lang: Language;
  shopName: string;
  onGoHome: () => void;
}

export function NotFoundPage({ lang, shopName, onGoHome }: NotFoundPageProps) {
  const isBn = lang === 'bn';

  return (
    <div className="min-h-screen bg-[#FFFDF7] dark:bg-[#120B18] text-[#271033] dark:text-[#FEF9F0] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[28px] bg-white dark:bg-[#1C1226] border border-[#FDE68A] dark:border-[#FBBF24]/25 shadow-[0_20px_50px_-18px_rgba(59,7,100,0.3)] overflow-hidden text-center">
        <div className="bg-gradient-to-br from-[#3B0764] via-[#581C87] to-[#6B21A8] px-6 py-7 border-b border-[#F59E0B]/45">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2A054A]/80 border border-[#F59E0B]/60 flex items-center justify-center shadow-lg">
            <Compass className="w-8 h-8 text-[#FBBF24]" />
          </div>
          <p className="mt-3 text-xs font-extrabold tracking-[0.22em] uppercase text-[#FDE68A]">
            404 • {isBn ? 'পৃষ্ঠা পাওয়া যায়নি' : 'Page Not Found'}
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-bold text-[#FFFDF7] leading-snug">
            {shopName}
          </h1>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <p className="text-base font-bold text-[#271033] dark:text-[#FEF9F0]">
              {isBn
                ? 'দুঃখিত, আপনি যে পৃষ্ঠাটি খুঁজছেন তা পাওয়া যায়নি।'
                : "Sorry, we couldn't find the page you're looking for."}
            </p>
            <p className="text-sm text-[#6B5478] dark:text-[#C4B3D1] leading-relaxed">
              {isBn
                ? 'লিঙ্কটি পুরোনো বা ভুল হতে পারে। আমাদের স্পেশাল মেনু দেখতে ও অর্ডার করতে নিচের বাটনে ক্লিক করুন।'
                : 'The link may be outdated or mistyped. Head back to our menu to explore dishes and place your order.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onGoHome}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.98] text-white font-extrabold text-sm sm:text-base shadow-[0_8px_22px_-6px_rgba(234,88,12,0.55)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>
              {isBn ? 'হোমপেজ ও মেনুতে ফিরুন' : 'Back to Home & Menu'}
            </span>
            <UtensilsCrossed className="w-4 h-4 shrink-0 text-[#FEF3C7]" />
          </button>
        </div>
      </div>
    </div>
  );
}
