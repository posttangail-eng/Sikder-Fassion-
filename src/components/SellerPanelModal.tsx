import {useEffect, useState, type ChangeEvent, type FormEvent} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Check,
  Download,
  ImagePlus,
  LogOut,
  MailCheck,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatBDT,
  type Product,
  type ProductCategory,
} from '../data/catalog';
import {auth, googleProvider, OWNER_EMAIL} from '../lib/firebase';
import type {OrderReceipt} from '../types/order';

interface SellerPanelModalProps {
  open: boolean;
  onClose: () => void;
  onProductsUpdated: (products: Product[]) => void;
  onBkashNumberUpdated?: (bkashNumber: string) => void;
}

const SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

export function SellerPanelModal({
  open,
  onClose,
  onProductsUpdated,
  onBkashNumberUpdated,
}: SellerPanelModalProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'orders' | 'products'>('orders');

  const [orders, setOrders] = useState<OrderReceipt[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [receiverEmail, setReceiverEmail] = useState('');
  const [envLockedEmail, setEnvLockedEmail] = useState(false);
  const [bkashNumber, setBkashNumber] = useState('');
  const [envLockedBkash, setEnvLockedBkash] = useState(false);
  const [transportMode, setTransportMode] = useState('formsubmit');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);

  // Add Product Form State
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] =
    useState<Exclude<ProductCategory, 'all'>>('jacket');
  const [newPrice, setNewPrice] = useState('');
  const [newOriginalPrice, setNewOriginalPrice] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newFabric, setNewFabric] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newSizes, setNewSizes] = useState<string[]>(['M', 'L', 'XL']);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageDataUrl, setNewImageDataUrl] = useState<string | null>(null);
  const [newImagePreviewName, setNewImagePreviewName] = useState('');
  const [productSaving, setProductSaving] = useState(false);
  const [productFeedback, setProductFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Inline Price Edit State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editOriginalPrice, setEditOriginalPrice] = useState('');
  const [updatingPrice, setUpdatingPrice] = useState(false);

  const isAuthorizedOwner = Boolean(
    user &&
      user.emailVerified &&
      user.email?.trim().toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!open || !authReady || !isAuthorizedOwner || !user) return;
    let active = true;
    user
      .getIdToken()
      .then((idToken) => {
        if (!active) return;
        return loadSellerData(idToken);
      })
      .catch(() => {
        if (active) {
          setAuthError('সেশন যাচাই করা যায়নি। পুনরায় সাইন-ইন করুন।');
        }
      });
    return () => {
      active = false;
    };
  }, [open, authReady, isAuthorizedOwner, user]);

  async function getFreshIdToken(): Promise<string | null> {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }

  async function loadSellerData(idToken: string) {
    const [ordersRes, productsRes] = await Promise.all([
      fetch('/api/seller/orders', {
        headers: {Authorization: `Bearer ${idToken}`},
      }),
      fetch('/api/seller/products', {
        headers: {Authorization: `Bearer ${idToken}`},
      }),
    ]);

    if (!ordersRes.ok) {
      const errData = (await ordersRes.json().catch(() => ({}))) as {error?: string};
      setAuthError(errData.error || 'অননুমোদিত প্রবেশ।');
      return;
    }

    const ordersData = (await ordersRes.json()) as {
      orders: OrderReceipt[];
      receiverEmail: string;
      envLockedEmail: boolean;
      bkashNumber?: string;
      envLockedBkash?: boolean;
      transportMode: string;
    };
    setOrders(ordersData.orders);
    setReceiverEmail(ordersData.receiverEmail);
    setEnvLockedEmail(ordersData.envLockedEmail);
    setBkashNumber(ordersData.bkashNumber || '');
    setEnvLockedBkash(Boolean(ordersData.envLockedBkash));
    setTransportMode(ordersData.transportMode);

    if (productsRes.ok) {
      const prodData = (await productsRes.json()) as {products: Product[]};
      setProducts(prodData.products);
    }
  }

  async function handleGoogleSignIn() {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'সাইন-ইন বাতিল করা হয়েছে।'
          : 'Google সাইন-ইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setAuthError(null);
    setOrders([]);
    await signOut(auth);
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    const idToken = await getFreshIdToken();
    if (!idToken) return;
    setStatusMessage(null);
    const payload: {receiverEmail?: string; bkashNumber?: string} = {};
    if (!envLockedEmail) {
      payload.receiverEmail = receiverEmail;
    }
    if (!envLockedBkash) {
      payload.bkashNumber = bkashNumber;
    }

    const res = await fetch('/api/seller/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      receiverEmail?: string;
      bkashNumber?: string;
      error?: string;
    };
    if (!res.ok) {
      setStatusMessage(data.error || 'সেটিংস আপডেট ব্যর্থ হয়েছে।');
      return;
    }
    if (typeof data.bkashNumber === 'string') {
      setBkashNumber(data.bkashNumber);
      onBkashNumberUpdated?.(data.bkashNumber);
    }
    if (data.receiverEmail) {
      setReceiverEmail(data.receiverEmail);
    }
    setStatusMessage(
      `সেটিংস সংরক্ষিত হয়েছে — ইমেইল: ${data.receiverEmail || receiverEmail}${data.bkashNumber ? ` · বিকাশ: ${data.bkashNumber}` : ''}`,
    );
  }

  async function handleTestEmail() {
    const idToken = await getFreshIdToken();
    if (!idToken) return;
    setTestingEmail(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/seller/test-email', {
        method: 'POST',
        headers: {Authorization: `Bearer ${idToken}`},
      });
      const data = (await res.json()) as {
        result?: {detail: string};
      };
      setStatusMessage(
        data.result?.detail || 'পরীক্ষামূলক ইমেইল পাঠানো হয়েছে।',
      );
    } catch {
      setStatusMessage('টেস্ট ইমেইল পাঠানো যায়নি।');
    } finally {
      setTestingEmail(false);
    }
  }

  function handleDownloadCsv() {
    if (orders.length === 0) return;
    const header = [
      'OrderID',
      'Date',
      'Customer',
      'Phone',
      'Zone',
      'Address',
      'Items',
      'BkashSender',
      'BkashTrxID',
      'AdvancePaidBDT',
      'DueOnDeliveryBDT',
      'TotalBDT',
      'EmailStatus',
    ];
    const rows = orders.map((o) => [
      o.orderId,
      o.createdAt,
      o.customerName,
      o.phone,
      o.deliveryZone,
      o.address,
      o.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join('; '),
      o.bkashSenderNumber || '',
      o.bkashTrxId || '',
      String(o.advancePaid ?? 0),
      String(o.dueOnDelivery ?? o.total),
      String(o.total),
      o.emailStatus,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sikder-fassion-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleImageFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setProductFeedback({
        type: 'error',
        text: 'ছবির সাইজ ২ মেগাবাইটের কম হতে হবে।',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewImageDataUrl(reader.result);
        setNewImagePreviewName(file.name);
        setNewImageUrl('');
        setProductFeedback(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function toggleSize(size: string) {
    setNewSizes((prev) =>
      prev.includes(size)
        ? prev.length > 1
          ? prev.filter((s) => s !== size)
          : prev
        : [...prev, size],
    );
  }

  async function handleAddProduct(e: FormEvent) {
    e.preventDefault();
    const idToken = await getFreshIdToken();
    if (!idToken) return;
    setProductFeedback(null);
    setProductSaving(true);
    try {
      const res = await fetch('/api/seller/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          price: Number(newPrice),
          originalPrice: newOriginalPrice ? Number(newOriginalPrice) : undefined,
          colorName: newColor,
          fabricNote: newFabric,
          description: newDescription,
          sizes: newSizes,
          imageDataUrl: newImageDataUrl || undefined,
          imageUrl: newImageUrl || undefined,
        }),
      });
      const data = (await res.json()) as {
        products?: Product[];
        error?: string;
      };
      if (!res.ok || !data.products) {
        setProductFeedback({
          type: 'error',
          text: data.error || 'পণ্য যোগ করা যায়নি।',
        });
        return;
      }
      setProducts(data.products);
      onProductsUpdated(data.products);
      setNewName('');
      setNewPrice('');
      setNewOriginalPrice('');
      setNewColor('');
      setNewFabric('');
      setNewDescription('');
      setNewImageUrl('');
      setNewImageDataUrl(null);
      setNewImagePreviewName('');
      setProductFeedback({
        type: 'success',
        text: 'নতুন পণ্যটি সফলভাবে কালেকশনে যুক্ত হয়েছে!',
      });
    } catch {
      setProductFeedback({
        type: 'error',
        text: 'নেটওয়ার্ক সমস্যার কারণে পণ্য যোগ করা যায়নি।',
      });
    } finally {
      setProductSaving(false);
    }
  }

  async function handleDeleteProduct(productId: string) {
    const idToken = await getFreshIdToken();
    if (!idToken) return;
    setProductFeedback(null);
    const res = await fetch(`/api/seller/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${idToken}`},
    });
    const data = (await res.json()) as {
      products?: Product[];
      error?: string;
    };
    if (!res.ok || !data.products) {
      setProductFeedback({
        type: 'error',
        text: data.error || 'পণ্য সরানো যায়নি।',
      });
      return;
    }
    setProducts(data.products);
    onProductsUpdated(data.products);
  }

  function startEditingPrice(prod: Product) {
    setEditingProductId(prod.id);
    setEditPrice(String(prod.price));
    setEditOriginalPrice(String(prod.originalPrice));
    setProductFeedback(null);
  }

  async function handleSaveEditedPrice(productId: string) {
    const idToken = await getFreshIdToken();
    if (!idToken) return;
    setProductFeedback(null);
    setUpdatingPrice(true);
    try {
      const res = await fetch(
        `/api/seller/products/${encodeURIComponent(productId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            price: Number(editPrice),
            originalPrice: editOriginalPrice ? Number(editOriginalPrice) : undefined,
          }),
        },
      );
      const data = (await res.json()) as {
        products?: Product[];
        error?: string;
      };
      if (!res.ok || !data.products) {
        setProductFeedback({
          type: 'error',
          text: data.error || 'মূল্য আপডেট করা যায়নি।',
        });
        return;
      }
      setProducts(data.products);
      onProductsUpdated(data.products);
      setEditingProductId(null);
      setProductFeedback({
        type: 'success',
        text: 'পণ্যের মূল্য সফলভাবে হালনাগাদ হয়েছে!',
      });
    } catch {
      setProductFeedback({
        type: 'error',
        text: 'নেটওয়ার্ক সমস্যার কারণে মূল্য আপডেট করা যায়নি।',
      });
    } finally {
      setUpdatingPrice(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="বিক্রেতা প্যানেল"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#0284C7]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              বিক্রেতা প্যানেল
            </h2>
          </div>

          {isAuthorizedOwner && (
            <div
              role="tablist"
              className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'orders'}
                onClick={() => setActiveTab('orders')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-white text-[#0284C7] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                অর্ডার ও ইমেইল ({orders.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'products'}
                onClick={() => setActiveTab('products')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  activeTab === 'products'
                    ? 'bg-white text-[#0284C7] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                পণ্য ও মূল্য ({products.length})
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>লগআউট</span>
              </button>
            )}
            <button
              type="button"
              aria-label="প্যানেল বন্ধ করুন"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!authReady ? (
            <p className="py-10 text-center text-sm text-slate-500">
              সুরক্ষা যাচাই করা হচ্ছে...
            </p>
          ) : !user ? (
            <div className="mx-auto max-w-md py-8 text-center">
              <ShieldCheck
                className="mx-auto h-10 w-10 text-[#0284C7]"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-base font-bold text-slate-900">
                কেবল স্টোর মালিকের জন্য সংরক্ষিত
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                অর্ডার তালিকা, পণ্যের মূল্য পরিবর্তন এবং নতুন পণ্য যুক্ত করতে অনুগ্রহ করে আপনার অনুমোদিত Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।
              </p>

              {authError && (
                <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span>
                  {signingIn ? 'Google সাইন-ইন চলছে...' : 'Google দিয়ে সাইন-ইন করুন'}
                </span>
              </button>
            </div>
          ) : !isAuthorizedOwner ? (
            <div className="mx-auto max-w-md py-8 text-center">
              <h3 className="text-base font-bold text-red-700">
                প্রবেশাধিকার নেই
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                বর্তমানে আপনি{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {user.email}
                </span>{' '}
                দিয়ে সাইন-ইন করা আছেন। এই বিক্রেতা প্যানেল কেবল স্টোর মালিকের জন্য সংরক্ষিত; অন্য কোনো অ্যাকাউন্ট থেকে প্রবেশ করা যাবে না।
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>সাইন-আউট করুন</span>
              </button>
            </div>
          ) : activeTab === 'orders' ? (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="receiver-email"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        যে ইমেইলে অর্ডার যাবে (মাধ্যম:{' '}
                        {transportMode === 'smtp'
                          ? 'SMTP'
                          : transportMode === 'resend'
                            ? 'Resend API'
                            : 'FormSubmit রিলে'}
                        )
                      </label>
                      <input
                        id="receiver-email"
                        type="email"
                        required
                        disabled={envLockedEmail}
                        value={receiverEmail}
                        onChange={(e) => setReceiverEmail(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="merchant-bkash"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        বিকাশ নম্বর (অগ্রিম ৳ ১৩০ ডেলিভারি চার্জ গ্রহণের জন্য)
                      </label>
                      <input
                        id="merchant-bkash"
                        type="tel"
                        disabled={envLockedBkash}
                        value={bkashNumber}
                        onChange={(e) => setBkashNumber(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {(!envLockedEmail || !envLockedBkash) && (
                      <button
                        type="submit"
                        className="min-h-10 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7] cursor-pointer"
                      >
                        ইমেইল ও বিকাশ নম্বর সংরক্ষণ
                      </button>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={testingEmail}
                        onClick={handleTestEmail}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{testingEmail ? 'পাঠানো হচ্ছে...' : 'টেস্ট ইমেইল পাঠান'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={orders.length === 0}
                        onClick={handleDownloadCsv}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>CSV ডাউনলোড</span>
                      </button>
                    </div>
                  </div>
                </form>

                {statusMessage && (
                  <p className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-900">
                    <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{statusMessage}</span>
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  সাম্প্রতিক অর্ডার তালিকা ({orders.length})
                </h3>

                {orders.length === 0 ? (
                  <p className="mt-4 rounded-lg border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
                    এখনো কোনো অর্ডার আসেনি।
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">আইডি</th>
                          <th className="px-4 py-3 font-semibold">ক্রেতা ও মোবাইল</th>
                          <th className="px-4 py-3 font-semibold">বিকাশ ও TrxID</th>
                          <th className="px-4 py-3 font-semibold">পণ্যসমূহ</th>
                          <th className="px-4 py-3 font-semibold">ঠিকানা</th>
                          <th className="px-4 py-3 text-right font-semibold">বাকি COD / মোট</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {orders.map((order) => (
                          <tr key={order.orderId}>
                            <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                              #{order.orderId}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-900">
                                {order.customerName}
                              </p>
                              <p className="font-mono text-xs text-slate-500">
                                {order.phone}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {order.bkashSenderNumber ? (
                                <>
                                  <p className="font-mono text-xs font-medium text-slate-800">
                                    {order.bkashSenderNumber}
                                  </p>
                                  <p className="font-mono text-[11px] font-semibold text-[#C2185B]">
                                    Trx: {order.bkashTrxId || '-'}
                                  </p>
                                </>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {order.items
                                .map((i) => `${i.name} (${i.size}) × ${i.quantity}`)
                                .join(', ')}
                            </td>
                            <td className="max-w-xs px-4 py-3 text-slate-600">
                              {order.address}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                              <p className="font-semibold text-[#0284C7]">
                                {formatBDT(order.dueOnDelivery ?? order.total)}
                              </p>
                              {order.advancePaid > 0 && (
                                <p className="text-[11px] text-[#C2185B]">
                                  অগ্রিম {formatBDT(order.advancePaid)}
                                </p>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              <form
                onSubmit={handleAddProduct}
                className="rounded-xl border border-slate-200 bg-slate-50 p-5"
              >
                <h3 className="text-base font-bold text-slate-900">
                  নতুন শীতের পণ্য যোগ করুন
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  এখানে পণ্য যোগ করলে তা সাথে সাথে মূল কালেকশন ও অর্ডার ফর্মে যুক্ত হয়ে যাবে।
                </p>

                {productFeedback && (
                  <p
                    className={`mt-3 rounded-lg border px-3 py-2 text-xs font-medium ${
                      productFeedback.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-red-200 bg-red-50 text-red-700'
                    }`}
                  >
                    {productFeedback.text}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prod-name"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      পণ্যের নাম *
                    </label>
                    <input
                      id="prod-name"
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="যেমন: কাশ্মীরি উল সোয়েটার"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prod-category"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      ক্যাটাগরি *
                    </label>
                    <select
                      id="prod-category"
                      value={newCategory}
                      onChange={(e) =>
                        setNewCategory(
                          e.target.value as Exclude<ProductCategory, 'all'>,
                        )
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="jacket">জ্যাকেট</option>
                      <option value="knitwear">সোয়েটার ও হুডি</option>
                      <option value="shawl">শাল ও মাফলার</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="prod-price"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      বিক্রয়মূল্য (টাকা) *
                    </label>
                    <input
                      id="prod-price"
                      type="number"
                      min={50}
                      required
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="1850"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prod-original-price"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      পূর্বের মূল্য (ঐচ্ছিক)
                    </label>
                    <input
                      id="prod-original-price"
                      type="number"
                      min={50}
                      value={newOriginalPrice}
                      onChange={(e) => setNewOriginalPrice(e.target.value)}
                      placeholder="2400"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prod-color"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      রঙ
                    </label>
                    <input
                      id="prod-color"
                      type="text"
                      value={newColor}
                      onChange={(e) => setNewColor(e.target.value)}
                      placeholder="যেমন: অলিভ গ্রিন"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prod-fabric"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      ফ্যাব্রিক / বিবরণ সংক্ষেপে
                    </label>
                    <input
                      id="prod-fabric"
                      type="text"
                      value={newFabric}
                      onChange={(e) => setNewFabric(e.target.value)}
                      placeholder="যেমন: ১০০% মেরিনো উল"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <span className="block text-xs font-semibold text-slate-700">
                      সাইজ নির্বাচন করুন
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {SIZE_OPTIONS.map((size) => {
                        const active = newSizes.includes(size);
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => toggleSize(size)}
                            className={`rounded-md border px-3 py-1 text-xs font-semibold cursor-pointer ${
                              active
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prod-desc"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      বিস্তারিত বিবরণ
                    </label>
                    <textarea
                      id="prod-desc"
                      rows={2}
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="পোশাকের গুণগত মান ও ব্যবহারের উপযোগিতা লিখুন"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <span className="block text-xs font-semibold text-slate-700">
                      পণ্যের ছবি (ডিভাইস থেকে আপলোড অথবা https:// লিংক)
                    </span>
                    <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 shrink-0">
                        <ImagePlus className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {newImagePreviewName
                            ? newImagePreviewName
                            : 'ছবি আপলোড করুন'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleImageFileChange}
                          className="sr-only"
                        />
                      </label>

                      <span className="text-xs text-slate-400">অথবা</span>

                      <input
                        type="url"
                        value={newImageUrl}
                        onChange={(e) => {
                          setNewImageUrl(e.target.value);
                          setNewImageDataUrl(null);
                          setNewImagePreviewName('');
                        }}
                        placeholder="https://example.com/jacket.jpg"
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={productSaving}
                  className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-md bg-[#F97316] px-5 py-2 text-sm font-bold text-white hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {productSaving ? 'যোগ করা হচ্ছে...' : 'নতুন পণ্য যোগ করুন'}
                  </span>
                </button>
              </form>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  বর্তমান স্টোরের পণ্যসমূহ ({products.length})
                </h3>
                <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                  {products.map((prod) => {
                    const isEditing = editingProductId === prod.id;
                    return (
                      <li key={prod.id} className="px-4 py-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={prod.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="h-12 w-14 shrink-0 rounded border border-slate-200 object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {prod.name}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                {prod.categoryLabel} · বিক্রয়মূল্য:{' '}
                                <span className="font-semibold text-[#0284C7]">
                                  {formatBDT(prod.price)}
                                </span>
                                {prod.originalPrice > prod.price && (
                                  <span className="ml-1.5 text-slate-400 line-through">
                                    {formatBDT(prod.originalPrice)}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {!isEditing && (
                              <button
                                type="button"
                                onClick={() => startEditingPrice(prod)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0284C7] hover:text-[#0284C7] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>মূল্য এডিট</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod.id)}
                              disabled={products.length <= 1}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>মুছুন</span>
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-sky-200 bg-sky-50/50 p-3">
                            <div>
                              <label
                                htmlFor={`edit-price-${prod.id}`}
                                className="block text-[11px] font-semibold text-slate-700"
                              >
                                নতুন বিক্রয়মূল্য (৳)
                              </label>
                              <input
                                id={`edit-price-${prod.id}`}
                                type="number"
                                min={50}
                                value={editPrice}
                                onChange={(e) => setEditPrice(e.target.value)}
                                className="mt-1 w-32 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold tabular-nums"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`edit-orig-${prod.id}`}
                                className="block text-[11px] font-semibold text-slate-700"
                              >
                                পূর্বের মূল্য (৳)
                              </label>
                              <input
                                id={`edit-orig-${prod.id}`}
                                type="number"
                                min={50}
                                value={editOriginalPrice}
                                onChange={(e) => setEditOriginalPrice(e.target.value)}
                                className="mt-1 w-32 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                              />
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={updatingPrice}
                                onClick={() => handleSaveEditedPrice(prod.id)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-md bg-[#F97316] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{updatingPrice ? 'সেভ হচ্ছে...' : 'সেভ করুন'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingProductId(null)}
                                className="min-h-8 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                বাতিল
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
