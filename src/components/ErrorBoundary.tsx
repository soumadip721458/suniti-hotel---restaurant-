import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('App ErrorBoundary caught error:', error, info);
    }
  }

  handleGoHome = () => {
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFDF7] dark:bg-[#120B18] text-[#271033] dark:text-[#FEF9F0] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#1C1226] rounded-[28px] border border-[#FDE68A] dark:border-[#FBBF24]/25 shadow-[0_20px_50px_-18px_rgba(59,7,100,0.3)] overflow-hidden text-center">
            <div className="bg-gradient-to-br from-[#3B0764] via-[#581C87] to-[#6B21A8] px-6 py-6 border-b border-[#F59E0B]/45">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2A054A]/80 border border-[#F59E0B]/60 text-[#FBBF24] flex items-center justify-center shadow-md">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <h1 className="font-display mt-3 text-xl font-bold text-[#FFFDF7] leading-snug">
                কিছু একটা সমস্যা হয়েছে
              </h1>
              <p className="text-xs font-medium text-[#E9D5FF] mt-1">
                Something unexpected happened
              </p>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-[#6B5478] dark:text-[#C4B3D1] leading-relaxed">
                দুঃখিত, সাময়িক সমস্যার কারণে পেজটি লোড হয়নি। নিচের বাটনে ক্লিক করে পেজটি রিলোড করুন।
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.98] text-white font-extrabold text-sm shadow-[0_8px_20px_-6px_rgba(234,88,12,0.55)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>রিলোড করুন / Reload App</span>
                </button>

                <button
                  type="button"
                  onClick={this.handleGoHome}
                  className="w-full min-h-[44px] rounded-xl bg-[#FFF9EB] dark:bg-[#160D1F] hover:bg-[#FEF3C7] dark:hover:bg-[#261736] active:scale-[0.98] border border-[#FDE68A] dark:border-purple-300/20 text-[#271033] dark:text-[#FEF9F0] font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#6B21A8] dark:text-[#FBBF24] shrink-0" />
                  <span>হোমপেজে ফিরুন / Go Home</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
