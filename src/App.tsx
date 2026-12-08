/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import {useEffect, useState} from 'react';
import {ChevronUp} from 'lucide-react';
import {CartDrawer} from './components/CartDrawer';
import {CheckoutSection} from './components/CheckoutSection';
import {CraftAndProof} from './components/CraftAndProof';
import {HeroSection} from './components/HeroSection';
import {ProductCatalog} from './components/ProductCatalog';
import {SellerPanelModal} from './components/SellerPanelModal';
import {TopBar} from './components/TopBar';
import {PRODUCTS, type Product} from './data/catalog';
import type {CartItem} from './types/order';

export default function App() {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [cartItems, setCartItems] = useState<CartItem[]>([
    {
      productId: PRODUCTS[0].id,
      size: PRODUCTS[0].sizes[1] ?? PRODUCTS[0].sizes[0],
      quantity: 1,
    },
  ]);
  const [cartOpen, setCartOpen] = useState(false);
  const [sellerModalOpen, setSellerModalOpen] = useState(false);
  const [supportEmail, setSupportEmail] = useState('bdraselsikder@gmail.com');
  const [bkashNumber, setBkashNumber] = useState('01714831813');
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    function onScroll() {
      setShowScrollTop(window.scrollY > 280);
    }
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    fetch('/api/products')
      .then((res) => res.json())
      .then((data: {products?: Product[]}) => {
        if (Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
        }
      })
      .catch(() => undefined);

    fetch('/api/store-info')
      .then((res) => res.json())
      .then((data: {supportEmail?: string; bkashNumber?: string}) => {
        if (data.supportEmail) {
          setSupportEmail(data.supportEmail);
        }
        if (data.bkashNumber) {
          setBkashNumber(data.bkashNumber);
        }
      })
      .catch(() => undefined);
  }, []);

  function addItemToCart(product: Product, size: string) {
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.size === size,
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx
            ? {...item, quantity: Math.min(20, item.quantity + 1)}
            : item,
        );
      }
      return [...prev, {productId: product.id, size, quantity: 1}];
    });
  }

  function handleOrderNow(product: Product, size: string) {
    addItemToCart(product, size);
    const el = document.getElementById('order');
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  }

  function handleUpdateQuantity(productId: string, size: string, delta: number) {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.size !== size) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return {...item, quantity: Math.min(20, nextQty)};
        })
        .filter((x): x is CartItem => x !== null),
    );
  }

  function handleChangeSize(productId: string, oldSize: string, newSize: string) {
    if (oldSize === newSize) return;
    setCartItems((prev) => {
      const current = prev.find(
        (i) => i.productId === productId && i.size === oldSize,
      );
      if (!current) return prev;
      const existingTarget = prev.find(
        (i) => i.productId === productId && i.size === newSize,
      );
      if (existingTarget) {
        return prev
          .filter((i) => !(i.productId === productId && i.size === oldSize))
          .map((i) =>
            i.productId === productId && i.size === newSize
              ? {...i, quantity: Math.min(20, i.quantity + current.quantity)}
              : i,
          );
      }
      return prev.map((i) =>
        i.productId === productId && i.size === oldSize
          ? {...i, size: newSize}
          : i,
      );
    });
  }

  function handleRemoveItem(productId: string, size: string) {
    setCartItems((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size),
      ),
    );
  }

  function handleQuickAdd(productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    addItemToCart(product, product.sizes[0]);
  }

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar cartCount={totalCartCount} onOpenCart={() => setCartOpen(true)} />

      <main>
        <HeroSection />
        <ProductCatalog
          products={products}
          onAddToCart={addItemToCart}
          onOrderNow={handleOrderNow}
        />
        <CraftAndProof />
        <CheckoutSection
          products={products}
          items={cartItems}
          bkashNumber={bkashNumber}
          onUpdateQuantity={handleUpdateQuantity}
          onChangeSize={handleChangeSize}
          onRemoveItem={handleRemoveItem}
          onAddQuickItem={handleQuickAdd}
          onOrderSuccess={() => setCartItems([])}
        />
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/file_00000000dae0821190da617b11f5f342_dcd76bc0.png"
              alt="Sikder Fassion লোগো"
              className="h-11 w-auto rounded bg-white p-0.5 object-contain shrink-0"
            />
            <div>
              <p className="font-display text-lg font-bold text-slate-900">
                Sikder Fassion
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                শীতকালীন প্রিমিয়াম পোশাক · ইমেইল যোগাযোগ: {supportEmail}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <a href="#collection" className="hover:text-slate-900">
              কালেকশন
            </a>
            <a href="#craft" className="hover:text-slate-900">
              মান ও বুনন
            </a>
            <a href="#order" className="hover:text-slate-900">
              অর্ডার করুন
            </a>
            <button
              type="button"
              onClick={() => setSellerModalOpen(true)}
              className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-emerald-900 cursor-pointer"
            >
              বিক্রেতা প্যানেল
            </button>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        products={products}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          const el = document.getElementById('order');
          if (el) el.scrollIntoView({behavior: 'smooth'});
        }}
      />

      <SellerPanelModal
        open={sellerModalOpen}
        onClose={() => setSellerModalOpen(false)}
        onProductsUpdated={(updated) => setProducts(updated)}
        onBkashNumberUpdated={(num) => setBkashNumber(num)}
      />

      {showScrollTop && (
        <button
          type="button"
          aria-label="উপরে যান"
          onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
          className="fixed right-5 bottom-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md transition-transform hover:-translate-y-0.5 hover:text-[#0284C7] cursor-pointer"
        >
          <ChevronUp className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
