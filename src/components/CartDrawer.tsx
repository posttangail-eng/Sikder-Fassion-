import {Minus, Plus, Trash2, X} from 'lucide-react';
import {
  formatBDT,
  formatBengaliNumber,
  type Product,
} from '../data/catalog';
import type {CartItem} from '../types/order';

interface CartDrawerProps {
  open: boolean;
  products: Product[];
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  products,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) {
    return null;
  }

  const detailed = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      return {
        ...item,
        product,
        lineTotal: product.price * item.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = detailed.reduce((sum, row) => sum + row.lineTotal, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="অর্ডার ব্যাগ"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            আপনার অর্ডার ব্যাগ
          </h2>
          <button
            type="button"
            aria-label="ব্যাগ বন্ধ করুন"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {detailed.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm text-slate-600">
                আপনার ব্যাগে এখনো কোনো পোশাক যোগ করা হয়নি।
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                কালেকশন দেখুন
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {detailed.map((row) => (
                <li
                  key={`${row.productId}-${row.size}`}
                  className="flex gap-3.5 py-4"
                >
                  <img
                    src={row.product.image}
                    alt={row.product.name}
                    referrerPolicy="no-referrer"
                    className="h-16 w-20 shrink-0 rounded-md border border-slate-200 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {row.product.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          সাইজ: {row.size} · {row.product.colorName}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`${row.product.name} বাদ দিন`}
                        onClick={() => onRemoveItem(row.productId, row.size)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded border border-slate-300">
                        <button
                          type="button"
                          aria-label="পরিমাণ কমান"
                          onClick={() =>
                            onUpdateQuantity(row.productId, row.size, -1)
                          }
                          className="px-2 py-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums">
                          {formatBengaliNumber(row.quantity)}
                        </span>
                        <button
                          type="button"
                          aria-label="পরিমাণ বাড়ান"
                          onClick={() =>
                            onUpdateQuantity(row.productId, row.size, 1)
                          }
                          className="px-2 py-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatBDT(row.lineTotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {detailed.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5">
            <div className="flex items-center justify-between text-base font-bold text-slate-900 tabular-nums">
              <span>সাবটোটাল</span>
              <span>{formatBDT(subtotal)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              অর্ডার কনফার্ম করতে ডেলিভারি চার্জ ৳ ১৩০ অগ্রিম বিকাশ করতে হবে (পণ্যের মূল্য COD)।
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-4 min-h-11 w-full rounded-md bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#EA580C] cursor-pointer"
            >
              অর্ডার ফর্মে যান
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
