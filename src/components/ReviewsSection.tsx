import { useState } from 'react';
import { MessageSquarePlus, Send, Star, UserCheck } from 'lucide-react';
import type { CustomerReview, Language } from '../types';
import { formatDigits } from '../utils/i18n';

interface ReviewsSectionProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  lang: Language;
  reviews: CustomerReview[];
  averageRating: number;
  totalReviewCount: number;
  onAddReview: (review: {
    rating: number;
    name: string;
    comment: string;
  }) => void;
}

const STAR_LABELS = {
  bn: ['', 'ভালো লাগেনি', 'মোটামুটি', 'ভালো ছিল', 'খুব সুন্দর!', 'অসাধারণ স্বাদ!'],
  en: ['', 'Needs Work', 'Okay', 'Good', 'Very Tasty!', 'Outstanding!'],
};

function formatReviewDate(review: CustomerReview, lang: Language): string {
  if (lang === 'bn' && review.dateLabelBn) return review.dateLabelBn;
  if (lang === 'en' && review.dateLabelEn) return review.dateLabelEn;

  try {
    const date = new Date(review.createdAt);
    if (Number.isNaN(date.getTime())) {
      return lang === 'bn' ? 'এইমাত্র' : 'Just now';
    }
    const diffMs = Date.now() - date.getTime();
    if (diffMs < 60 * 60 * 1000) {
      return lang === 'bn' ? 'এইমাত্র' : 'Just now';
    }
    return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
    }).format(date);
  } catch {
    return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  }
}

export function ReviewsSection({
  sectionRef,
  lang,
  reviews,
  averageRating,
  totalReviewCount,
  onAddReview,
}: ReviewsSectionProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedStars, setSelectedStars] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [comment, setComment] = useState('');

  const isBn = lang === 'bn';
  const formattedAvg = formatDigits(averageRating.toFixed(1), lang);
  const formattedCount = formatDigits(totalReviewCount, lang);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStars < 1 || selectedStars > 5) return;

    onAddReview({
      rating: selectedStars,
      name: reviewerName.trim(),
      comment: comment.trim(),
    });

    setReviewerName('');
    setComment('');
    setSelectedStars(5);
    setComposerOpen(false);
  };

  return (
    <section
      ref={sectionRef}
      id="customer-reviews"
      aria-labelledby="reviews-heading"
      className="max-w-5xl mx-auto px-4 sm:px-6 mt-9"
    >
      <div className="bg-white dark:bg-[#1C1226] rounded-[24px] border border-[#FDE68A] dark:border-purple-300/15 p-5 sm:p-6 shadow-[0_10px_28px_-16px_rgba(59,7,100,0.14)]">
        {/* Header & Live Aggregate Score */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#FDE68A]/75 dark:border-purple-300/12">
          <div className="flex items-center gap-3.5">
            <div className="w-15 h-15 rounded-2xl bg-gradient-to-br from-[#3B0764] to-[#6B21A8] border border-[#F59E0B]/50 text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
              <span className="font-display text-xl font-bold leading-none tabular-nums text-[#FBBF24]">
                {formattedAvg}
              </span>
              <span className="text-[10px] text-[#E9D5FF] mt-1 tabular-nums">
                / {isBn ? '৫.০' : '5.0'}
              </span>
            </div>

            <div>
              <h2
                id="reviews-heading"
                className="font-display text-lg sm:text-xl font-bold text-[#271033] dark:text-[#FEF9F0] leading-tight"
              >
                {isBn ? '⭐ কাস্টমার রেটিং ও রিভিউ' : '⭐ Customer Ratings & Reviews'}
              </h2>
              <div className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm text-[#6B5478] dark:text-[#C4B3D1]">
                <div className="flex items-center gap-0.5" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-3.5 h-3.5 ${
                        star <= Math.round(averageRating)
                          ? 'fill-[#F59E0B] text-[#F59E0B]'
                          : 'text-[#E7D8BE] dark:text-[#4B365E]'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-semibold text-[#271033] dark:text-[#F3E8FF] tabular-nums">
                  {isBn
                    ? `${formattedCount}+ গ্রাহক রিভিউ`
                    : `${formattedCount}+ Verified Reviews`}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setComposerOpen((prev) => !prev)}
            className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              composerOpen
                ? 'bg-[#FFF9EB] dark:bg-[#160D1F] text-[#271033] dark:text-[#F3E8FF] border border-[#FDE68A] dark:border-purple-300/20 hover:bg-[#FEF3C7] dark:hover:bg-[#261736]'
                : 'bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] text-white font-extrabold shadow-[0_6px_18px_-5px_rgba(234,88,12,0.5)]'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4 shrink-0" />
            <span>
              {composerOpen
                ? isBn
                  ? 'বন্ধ করুন'
                  : 'Close'
                : isBn
                ? '✍️ রেটিং দিন'
                : '✍️ Rate Us'}
            </span>
          </button>
        </div>

        {/* 1-Tap Interactive Rate Us Widget */}
        {composerOpen && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 rounded-2xl bg-[#FFF9EB] dark:bg-[#160D1F] border border-[#FDE68A] dark:border-purple-300/15 p-4 space-y-3.5"
          >
            <div className="text-center">
              <p className="text-sm font-bold text-[#271033] dark:text-[#FEF9F0]">
                {isBn
                  ? 'আমাদের খাবার ও সার্ভিস কেমন লাগলো?'
                  : 'How was our food & service?'}
              </p>

              {/* Tactile 1–5 Star Selector */}
              <div
                role="radiogroup"
                aria-label={isBn ? 'স্টার রেটিং বেছে নিন' : 'Choose star rating'}
                className="mt-2 flex items-center justify-center gap-1.5"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= selectedStars;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={selectedStars === star}
                      aria-label={`${star} ${isBn ? 'স্টার' : 'stars'}`}
                      onClick={() => setSelectedStars(star)}
                      className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-white/90 dark:hover:bg-white/10 active:scale-95 transition-transform cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          active
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-[#E7D8BE] dark:text-[#4B365E]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-bold text-[#6B21A8] dark:text-[#FBBF24] mt-0.5">
                {STAR_LABELS[lang][selectedStars]}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder={
                  isBn ? 'আপনার নাম (ঐচ্ছিক)' : 'Your Name (optional)'
                }
                maxLength={40}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#FDE68A] dark:border-purple-300/15 bg-white dark:bg-[#1C1226] text-sm text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:outline-none"
              />

              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  isBn
                    ? 'ছোট মন্তব্য লিখুন (ঐচ্ছিক)'
                    : 'Write a short review (optional)'
                }
                maxLength={160}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#FDE68A] dark:border-purple-300/15 bg-white dark:bg-[#1C1226] text-sm text-[#271033] dark:text-[#FEF9F0] placeholder:text-[#9682A3] dark:placeholder:text-[#867296] focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.99] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_6px_18px_-5px_rgba(234,88,12,0.5)] transition-all cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#FEF3C7] shrink-0" />
              <span>{isBn ? 'রিভিউ জমা দিন' : 'Submit Review'}</span>
            </button>
          </form>
        )}

        {/* Recent Customer Reviews List */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {reviews.slice(0, 6).map((rev) => {
            const displayName =
              lang === 'en' && rev.nameEn ? rev.nameEn : rev.name;
            const displayComment =
              lang === 'en' && rev.commentEn ? rev.commentEn : rev.comment;

            return (
              <article
                key={rev.id}
                className="rounded-2xl bg-[#FFF9EB]/75 dark:bg-[#160D1F] border border-[#FDE68A]/85 dark:border-purple-300/12 p-4 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <UserCheck className="w-3.5 h-3.5 text-[#6B21A8] dark:text-[#FBBF24] shrink-0" />
                      <span className="text-sm font-bold text-[#271033] dark:text-[#FEF9F0] truncate">
                        {displayName}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= rev.rating
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-[#E7D8BE] dark:text-[#4B365E]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {displayComment && (
                    <p className="mt-1.5 text-xs sm:text-sm text-[#574166] dark:text-[#D1C0DF] leading-relaxed">
                      “{displayComment}”
                    </p>
                  )}
                </div>

                <p className="text-[11px] text-[#8E769C] dark:text-[#9D89AD]">
                  {formatReviewDate(rev, lang)}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
