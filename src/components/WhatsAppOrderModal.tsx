import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import type { Language, OrderType } from '../types';

interface WhatsAppOrderModalProps {
  isOpen: boolean;
  lang: Language;
  orderType?: OrderType;
  receiptText: string;
  whatsappUrl: string;
  onClose: () => void;
}

export function WhatsAppOrderModal({
  isOpen,
  lang,
  orderType = 'home_delivery',
  receiptText,
  whatsappUrl,
  onClose,
}: WhatsAppOrderModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const isBn = lang === 'bn';
  const isDineIn = orderType === 'dine_in';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#120B18]/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#1C1226] rounded-[26px] shadow-2xl overflow-hidden border border-[#F59E0B]/40 dark:border-purple-300/20 max-h-[90vh] flex flex-col">
        <div className="bg-gradient-to-r from-[#3B0764] via-[#581C87] to-[#6B21A8] text-[#FFFDF7] px-5 py-4 flex items-center justify-between gap-3 border-b border-[#F59E0B]/45">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#EA580C] to-[#F59E0B] text-white flex items-center justify-center shrink-0 shadow-xs">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 id="wa-modal-title" className="font-display text-lg font-bold leading-tight">
                {isDineIn
                  ? isBn
                    ? '🍽️ কিচেন অর্ডার টিকিট (KOT) তৈরি!'
                    : '🍽️ Kitchen Order Ticket (KOT) Ready!'
                  : isBn
                  ? 'আপনার অর্ডার রসিদ তৈরি!'
                  : 'Your Order Receipt is Ready!'}
              </h2>
              <p className="text-xs text-[#E9D5FF]">
                {isDineIn
                  ? isBn
                    ? 'নিচের বাটনে ক্লিক করে সরাসরি রান্নাঘরের WhatsApp-এ পাঠান'
                    : 'Tap below to send this KOT directly to Kitchen WhatsApp'
                  : isBn
                  ? 'নিচের বাটনে ক্লিক করে সরাসরি WhatsApp-এ পাঠান'
                  : 'Tap below to send your order directly on WhatsApp'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed bg-[#FFFDF7] dark:bg-[#160D1F] border-2 border-dashed border-[#FDE68A] dark:border-purple-300/20 rounded-2xl p-4 text-[#271033] dark:text-[#FEF9F0]">
            {receiptText}
          </pre>
        </div>

        <div className="p-4 border-t border-[#FDE68A]/80 dark:border-purple-300/12 bg-white dark:bg-[#1C1226] space-y-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.99] text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-[0_8px_22px_-6px_rgba(234,88,12,0.55)] transition-all"
          >
            <MessageCircle className="w-5 h-5 text-[#FEF3C7] shrink-0" />
            <span>
              {isDineIn
                ? isBn
                  ? 'কিচেন WhatsApp-এ KOT পাঠান'
                  : 'Send KOT to Kitchen WhatsApp'
                : isBn
                ? 'WhatsApp-এ অর্ডার পাঠান'
                : 'Send Order on WhatsApp'}
            </span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="w-full min-h-[44px] rounded-xl bg-[#FFF9EB] dark:bg-[#160D1F] hover:bg-[#FEF3C7] dark:hover:bg-[#261736] border border-[#FDE68A] dark:border-purple-300/20 text-[#271033] dark:text-[#FEF9F0] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
                <span>
                  {isBn ? 'রসিদ কপি করা হয়েছে!' : 'Receipt Copied!'}
                </span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#6B5478] dark:text-[#C4B3D1]" />
                <span>{isBn ? 'রসিদ কপি করুন' : 'Copy Receipt'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
