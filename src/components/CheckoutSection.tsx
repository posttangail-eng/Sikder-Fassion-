import {useState, type FormEvent} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Minus,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  ADVANCE_BKASH_DELIVERY_FEE,
  formatBDT,
  formatBengaliNumber,
  type Product,
} from '../data/catalog';
import type {
  CartItem,
  EmailDeliveryResult,
  OrderReceipt,
} from '../types/order';

interface CheckoutSectionProps {
  products: Product[];
  items: CartItem[];
  bkashNumber: string;
  onUpdateQuantity: (productId: string, size: string, delta: number) => void;
  onChangeSize: (productId: string, oldSize: string, newSize: string) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onAddQuickItem: (productId: string) => void;
  onOrderSuccess: () => void;
}

export function CheckoutSection({
  products,
  items,
  bkashNumber,
  onUpdateQuantity,
  onChangeSize,
  onRemoveItem,
  onAddQuickItem,
  onOrderSuccess,
}: CheckoutSectionProps) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<'dhaka' | 'outside'>('dhaka');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [bkashSenderNumber, setBkashSenderNumber] = useState('');
  const [bkashTrxId, setBkashTrxId] = useState('');
  const [copiedBkash, setCopiedBkash] = useState(false);
  const [quickAddId, setQuickAddId] = useState(products[0]?.id ?? '');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    order: OrderReceipt;
    emailDelivery: EmailDeliveryResult;
  } | null>(null);

  const detailedItems = items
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

  const subtotal = detailedItems.reduce((sum, row) => sum + row.lineTotal, 0);
  const deliveryFee = subtotal === 0 ? 0 : ADVANCE_BKASH_DELIVERY_FEE;
  const advancePaid = deliveryFee;
  const dueOnDelivery = subtotal;
  const total = subtotal + deliveryFee;

  async function handleCopyBkashNumber() {
    if (!bkashNumber) return;
    try {
      await navigator.clipboard.writeText(bkashNumber.replace(/[\s-]/g, ''));
      setCopiedBkash(true);
      window.setTimeout(() => setCopiedBkash(false), 1800);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (detailedItems.length === 0) {
      setFormError('অনুগ্রহ করে অন্তত একটি পণ্য নির্বাচন করুন।');
      return;
    }
    const cleanName = customerName.trim();
    const cleanPhone = phone.trim().replace(/[\s-]/g, '');
    const cleanAddress = address.trim();
    const cleanBkashSender = bkashSenderNumber.trim().replace(/[\s-]/g, '');
    const cleanTrxId = bkashTrxId.trim().toUpperCase();

    if (cleanName.length < 2) {
      setFormError('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।');
      return;
    }
    if (!/^(\+?88)?01[3-9]\d{8}$/.test(cleanPhone)) {
      setFormError('সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (cleanAddress.length < 6) {
      setFormError('অনুগ্রহ করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।');
      return;
    }
    if (!/^(\+?88)?01[3-9]\d{8}$/.test(cleanBkashSender)) {
      setFormError(
        'অনুগ্রহ করে যে বিকাশ নম্বর থেকে ১৩০ টাকা পাঠিয়েছেন, সেই সঠিক ১১ ডিজিটের নম্বরটি লিখুন।',
      );
      return;
    }
    if (!/^[A-Z0-9]{6,20}$/.test(cleanTrxId)) {
      setFormError(
        'অনুগ্রহ করে বিকাশের সঠিক Transaction ID (TrxID) লিখুন (কমপক্ষে ৬ অক্ষরের ইংরেজি অক্ষর ও সংখ্যা)।',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          customerName: cleanName,
          phone: cleanPhone,
          customerEmail: customerEmail.trim(),
          deliveryZone,
          address: cleanAddress,
          note: note.trim(),
          bkashSenderNumber: cleanBkashSender,
          bkashTrxId: cleanTrxId,
          items: detailedItems.map((row) => ({
            productId: row.productId,
            size: row.size,
            quantity: row.quantity,
          })),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        order?: OrderReceipt;
        emailDelivery?: EmailDeliveryResult;
      };

      if (!res.ok || !data.order || !data.emailDelivery) {
        setFormError(
          data.error || 'অর্ডার জমা দেওয়া যায়নি। অনুগ্রহ করে তথ্যগুলো যাচাই করে আবার চেষ্টা করুন।',
        );
        return;
      }

      setConfirmedReceipt({
        order: data.order,
        emailDelivery: data.emailDelivery,
      });
      setCustomerName('');
      setPhone('');
      setCustomerEmail('');
      setAddress('');
      setNote('');
      setBkashSenderNumber('');
      setBkashTrxId('');
      onOrderSuccess();
    } catch {
      setFormError('নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  }

  function buildMailtoHref(order: OrderReceipt): string {
    const subject = encodeURIComponent(
      `অর্ডার #${order.orderId} — ${order.customerName}`,
    );
    const bodyText = [
      `অর্ডার আইডি: #${order.orderId}`,
      `নাম: ${order.customerName}`,
      `মোবাইল: ${order.phone}`,
      `ঠিকানা: ${order.address}`,
      `বিকাশ নম্বর: ${order.bkashSenderNumber}`,
      `বিকাশ TrxID: ${order.bkashTrxId}`,
      `অগ্রিম ডেলিভারি চার্জ (বিকাশ): ৳ ${order.advancePaid}`,
      `পণ্য:`,
      ...order.items.map(
        (i) => `- ${i.name} (${i.size}) x ${i.quantity} = ৳ ${i.lineTotal}`,
      ),
      `সর্বমোট বিল: ৳ ${order.total}`,
      `ডেলিভারিতে পরিশোধযোগ্য (COD): ৳ ${order.dueOnDelivery}`,
    ].join('\n');
    return `mailto:${encodeURIComponent(order.emailRecipient)}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
  }

  return (
    <section id="order" className="bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#0284C7]">সরাসরি অর্ডার</p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            অর্ডার কনফার্ম করুন
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            নিচের ফর্মটি পূরণ করলেই আপনার অর্ডারের সম্পূর্ণ বিবরণ সরাসরি আমাদের ইমেইলে পৌঁছে যাবে এবং দ্রুত ডেলিভারির ব্যবস্থা করা হবে।
          </p>
        </div>

        {confirmedReceipt ? (
          <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50/40 p-6 sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2.5 text-emerald-900">
                  <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-xl font-bold sm:text-2xl">
                    আপনার অর্ডার সফলভাবে গৃহীত হয়েছে
                  </h3>
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  অর্ডার নম্বর:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    #{confirmedReceipt.order.orderId}
                  </span>{' '}
                  · {confirmedReceipt.emailDelivery.detail}
                </p>

                <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
                  <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">ক্রেতার নাম:</span>{' '}
                      <span className="font-medium text-slate-900">
                        {confirmedReceipt.order.customerName}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">মোবাইল:</span>{' '}
                      <span className="font-mono font-medium text-slate-900">
                        {confirmedReceipt.order.phone}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">ঠিকানা:</span>{' '}
                      <span className="font-medium text-slate-900">
                        {confirmedReceipt.order.address}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">বিকাশ প্রেরক নম্বর:</span>{' '}
                      <span className="font-mono font-medium text-slate-900">
                        {confirmedReceipt.order.bkashSenderNumber}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">বিকাশ TrxID:</span>{' '}
                      <span className="font-mono font-semibold text-[#C2185B]">
                        {confirmedReceipt.order.bkashTrxId}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 divide-y divide-slate-100 border-t border-slate-200 pt-3">
                    {confirmedReceipt.order.items.map((item, idx) => (
                      <div
                        key={`${item.productId}-${item.size}-${idx}`}
                        className="flex items-center justify-between py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium text-slate-900">{item.name}</span>
                          <span className="ml-2 text-xs text-slate-500">
                            ({item.size}) × {formatBengaliNumber(item.quantity)}
                          </span>
                        </div>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatBDT(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-sm tabular-nums">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>সর্বমোট বিল (ডেলিভারি চার্জ সহ)</span>
                      <span className="font-medium text-slate-900">
                        {formatBDT(confirmedReceipt.order.total)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#C2185B]">
                      <span>অগ্রিম পরিশোধিত (বিকাশ ডেলিভারি চার্জ)</span>
                      <span className="font-semibold">
                        -{formatBDT(confirmedReceipt.order.advancePaid)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
                      <span>পণ্য হাতে পেয়ে পরিশোধযোগ্য (COD)</span>
                      <span className="text-emerald-900">
                        {formatBDT(confirmedReceipt.order.dueOnDelivery)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <button
                  type="button"
                  onClick={() => setConfirmedReceipt(null)}
                  className="min-h-11 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-emerald-900 cursor-pointer"
                >
                  নতুন অর্ডার করুন
                </button>
                <a
                  href={buildMailtoHref(confirmedReceipt.order)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 whitespace-nowrap transition-colors hover:bg-slate-50"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>নিজের ইমেইল অ্যাপে কপি রাখুন</span>
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left Column: Itemized Order Builder */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <h3 className="text-base font-bold text-slate-900">
                    আপনার অর্ডারের পণ্যসমূহ
                  </h3>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {formatBengaliNumber(
                      detailedItems.reduce((s, r) => s + r.quantity, 0),
                    )}{' '}
                    টি আইটেম
                  </span>
                </div>

                {detailedItems.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-sm text-slate-600">
                      আপনার অর্ডার তালিকায় এখনো কোনো পণ্য নেই।
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-200">
                    {detailedItems.map((row) => (
                      <li
                        key={`${row.productId}-${row.size}`}
                        className="flex gap-3.5 py-4"
                      >
                        <img
                          src={row.product.image}
                          alt={row.product.name}
                          referrerPolicy="no-referrer"
                          className="h-16 w-20 shrink-0 rounded-md border border-slate-200 bg-white object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-900 leading-snug">
                              {row.product.name}
                            </p>
                            <button
                              type="button"
                              aria-label={`${row.product.name} সরান`}
                              onClick={() => onRemoveItem(row.productId, row.size)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`size-${row.productId}-${row.size}`}
                                className="sr-only"
                              >
                                সাইজ
                              </label>
                              <select
                                id={`size-${row.productId}-${row.size}`}
                                value={row.size}
                                onChange={(e) =>
                                  onChangeSize(row.productId, row.size, e.target.value)
                                }
                                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                              >
                                {row.product.sizes.map((s) => (
                                  <option key={s} value={s}>
                                    সাইজ: {s}
                                  </option>
                                ))}
                              </select>

                              <div className="inline-flex items-center rounded border border-slate-300 bg-white">
                                <button
                                  type="button"
                                  aria-label="পরিমাণ কমান"
                                  onClick={() =>
                                    onUpdateQuantity(row.productId, row.size, -1)
                                  }
                                  className="px-2 py-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  <Minus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <span className="px-2 text-xs font-semibold text-slate-900 tabular-nums">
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
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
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

                {/* Quick Add Another Product */}
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <label
                    htmlFor="quick-add-product"
                    className="block text-xs font-medium text-slate-600"
                  >
                    আরও পণ্য যুক্ত করতে চাইলে বেছে নিন
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <select
                      id="quick-add-product"
                      value={quickAddId || products[0]?.id || ''}
                      onChange={(e) => setQuickAddId(e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatBDT(p.price)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onAddQuickItem(quickAddId || products[0]?.id || '')}
                      className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-900 whitespace-nowrap shrink-0 hover:bg-slate-100 cursor-pointer"
                    >
                      + যুক্ত করুন
                    </button>
                  </div>
                </div>

                {/* Totals */}
                <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>পণ্যের মূল্য (সাবটোটাল)</span>
                    <span className="font-medium text-slate-900">{formatBDT(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>ডেলিভারি চার্জ (অগ্রিম বিকাশ)</span>
                    <span className="font-medium text-slate-900">
                      {formatBDT(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2.5 font-semibold text-slate-800">
                    <span>সর্বমোট বিল</span>
                    <span>{formatBDT(total)}</span>
                  </div>

                  <div className="mt-2 space-y-1.5 rounded-lg border border-pink-200 bg-pink-50/70 p-3 text-xs sm:text-sm">
                    <div className="flex justify-between font-bold text-[#C2185B]">
                      <span>এখন বিকাশে অগ্রিম দেবেন</span>
                      <span>{formatBDT(advancePaid)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>পণ্য হাতে পেয়ে দেবেন (COD)</span>
                      <span className="text-[#0284C7]">{formatBDT(dueOnDelivery)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Customer Delivery Form */}
            <div className="lg:col-span-7">
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8"
              >
                <h3 className="text-base font-bold text-slate-900">
                  ডেলিভারি ও যোগাযোগের তথ্য
                </h3>

                {formError && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="customer-name"
                      className="block text-sm font-medium text-slate-800"
                    >
                      আপনার পূর্ণ নাম <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="customer-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="যেমন: মাহফুজুর রহমান"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="customer-phone"
                      className="block text-sm font-medium text-slate-800"
                    >
                      মোবাইল নম্বর <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="customer-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-900 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="customer-email"
                      className="block text-sm font-medium text-slate-800"
                    >
                      আপনার ইমেইল (ঐচ্ছিক — অর্ডার কপির জন্য)
                    </label>
                    <input
                      id="customer-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-900 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <span className="block text-sm font-medium text-slate-800">
                      ডেলিভারি এলাকা নির্বাচন করুন <span className="text-red-600">*</span>
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryZone('dhaka')}
                        className={`flex min-h-11 items-center justify-between rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          deliveryZone === 'dhaka'
                            ? 'border-[#0284C7] bg-sky-50 text-[#0369A1]'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>ঢাকার ভেতরে</span>
                        <span className="font-semibold tabular-nums">
                          {formatBDT(ADVANCE_BKASH_DELIVERY_FEE)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryZone('outside')}
                        className={`flex min-h-11 items-center justify-between rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          deliveryZone === 'outside'
                            ? 'border-[#0284C7] bg-sky-50 text-[#0369A1]'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>ঢাকার বাইরে (সারা দেশ)</span>
                        <span className="font-semibold tabular-nums">
                          {formatBDT(ADVANCE_BKASH_DELIVERY_FEE)}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="customer-address"
                      className="block text-sm font-medium text-slate-800"
                    >
                      সম্পূর্ণ ডেলিভারি ঠিকানা <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      id="customer-address"
                      rows={3}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="বাসা/হোল্ডিং নম্বর, রোড, এলাকা, থানা ও জেলা লিখুন"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-900 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="customer-note"
                      className="block text-sm font-medium text-slate-800"
                    >
                      বিশেষ কোনো নির্দেশনা (ঐচ্ছিক)
                    </label>
                    <input
                      id="customer-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="যেমন: বিকেল ৫টার পর ডেলিভারি করলে ভালো হয়"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Mandatory Advance bKash 130 BDT Payment Verification Box */}
                <div className="mt-6 rounded-xl border border-pink-200 bg-pink-50/60 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Smartphone className="h-5 w-5 text-[#E2136E]" aria-hidden="true" />
                      <h4 className="text-sm sm:text-base font-bold text-slate-900">
                        বিকাশ অগ্রিম ডেলিভারি চার্জ ({formatBDT(ADVANCE_BKASH_DELIVERY_FEE)})
                      </h4>
                    </div>
                    <span className="rounded-md bg-[#E2136E] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                      অগ্রিম ৳ ১৩০
                    </span>
                  </div>

                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-700">
                    অর্ডার কনফার্ম করার জন্য অনুগ্রহ করে প্রথমে ডেলিভারি চার্জ বাবদ{' '}
                    <strong className="text-[#C2185B]">৳ ১৩০ টাকা</strong> বিকাশ (Send Money) করুন। বাকি পণ্যের মূল্য ({formatBDT(dueOnDelivery)}) পণ্য হাতে পেয়ে ডেলিভারি ম্যানকে পরিশোধ করবেন।
                  </p>

                  {bkashNumber ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-pink-200 bg-white px-3.5 py-2.5">
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          আমাদের বিকাশ পার্সোনাল নম্বর (Send Money করুন)
                        </p>
                        <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          {bkashNumber.replace(/^(01\d{3})(\d{6})$/, '$1-$2')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyBkashNumber}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-semibold text-[#C2185B] hover:bg-pink-100 cursor-pointer"
                      >
                        {copiedBkash ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>কপি হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>নম্বর কপি করুন</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      বিক্রেতার বিকাশ নম্বর এখনো সেট করা হয়নি। অনুগ্রহ করে বিক্রেতা প্যানেল থেকে বিকাশ নম্বর যুক্ত করুন অথবা টাকা পাঠানোর পর আপনার বিকাশ নম্বর ও TrxID নিচে দিন।
                    </p>
                  )}

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="bkash-sender"
                        className="block text-xs sm:text-sm font-medium text-slate-800"
                      >
                        আপনার বিকাশ নম্বর <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="bkash-sender"
                        type="tel"
                        required
                        value={bkashSenderNumber}
                        onChange={(e) => setBkashSenderNumber(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E2136E] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="bkash-trx-id"
                        className="block text-xs sm:text-sm font-medium text-slate-800"
                      >
                        বিকাশ Transaction ID (TrxID) <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="bkash-trx-id"
                        type="text"
                        required
                        value={bkashTrxId}
                        onChange={(e) => setBkashTrxId(e.target.value.toUpperCase())}
                        placeholder="যেমন: 9H7K4L2M1P"
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 placeholder:normal-case placeholder:text-slate-400 focus:border-[#E2136E] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || detailedItems.length === 0}
                  className="mt-6 flex min-h-12 w-full items-center justify-center rounded-md bg-[#F97316] px-6 py-3 text-base font-bold text-white transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] cursor-pointer"
                >
                  {submitting
                    ? 'অর্ডার ইমেইলে পাঠানো হচ্ছে...'
                    : `অর্ডার কনফার্ম করুন (বিকাশ অগ্রিম ${formatBDT(advancePaid)} + COD ${formatBDT(dueOnDelivery)})`}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
