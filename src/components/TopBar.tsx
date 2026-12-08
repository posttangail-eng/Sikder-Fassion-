import {ShoppingBag} from 'lucide-react';
import {formatBengaliNumber} from '../data/catalog';

interface TopBarProps {
  cartCount: number;
  onOpenCart: () => void;
}

export function TopBar({cartCount, onOpenCart}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Logo + Brand Wordmark */}
        <a
          href="#"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0284C7]"
        >
          <img
            src="/assets/aistudio/file_00000000dae0821190da617b11f5f342_dcd76bc0.png"
            alt="Sikder Fassion লোগো"
            className="h-10 w-auto object-contain shrink-0"
          />
          <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Sikder Fassion
          </span>
        </a>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="মূল নেভিগেশন"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#collection"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#0284C7] hover:underline hover:underline-offset-4 transition-colors"
          >
            কালেকশন
          </a>
          <a
            href="#craft"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#0284C7] hover:underline hover:underline-offset-4 transition-colors"
          >
            মান ও বুনন
          </a>
          <a
            href="#reviews"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#0284C7] hover:underline hover:underline-offset-4 transition-colors"
          >
            মতামত
          </a>
          <a
            href="#order"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#0284C7] hover:underline hover:underline-offset-4 transition-colors"
          >
            অর্ডার ফর্ম
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#F97316] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#EA580C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>ব্যাগ ({formatBengaliNumber(cartCount)})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
