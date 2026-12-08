import {useState} from 'react';
import {Check, Plus, Shirt} from 'lucide-react';
import {
  formatBDT,
  formatBengaliNumber,
  type Product,
  type ProductCategory,
} from '../data/catalog';

interface ProductCatalogProps {
  products: Product[];
  onAddToCart: (product: Product, size: string) => void;
  onOrderNow: (product: Product, size: string) => void;
}

const CATEGORIES: {id: ProductCategory; label: string}[] = [
  {id: 'all', label: 'সবগুলো'},
  {id: 'jacket', label: 'জ্যাকেট'},
  {id: 'knitwear', label: 'সোয়েটার ও হুডি'},
  {id: 'shawl', label: 'শাল ও মাফলার'},
];

function ProductCard({
  product,
  onAddToCart,
  onOrderNow,
}: {
  product: Product;
  onAddToCart: (product: Product, size: string) => void;
  onOrderNow: (product: Product, size: string) => void;
}) {
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] ?? 'L');
  const [justAdded, setJustAdded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const discountPercent =
    product.originalPrice > product.price
      ? Math.round(
          ((product.originalPrice - product.price) / product.originalPrice) * 100,
        )
      : 0;

  function handleAdd() {
    onAddToCart(product, selectedSize);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  }

  return (
    <article className="group flex flex-col justify-between border border-[#29ABE2] bg-white p-2.5 sm:p-3.5 transition-shadow duration-200 hover:shadow-md">
      {/* Product Photo with Top-Left Green Discount Tag */}
      <div>
        <div className="relative aspect-square w-full overflow-hidden bg-slate-50">
          {discountPercent > 0 && (
            <span className="absolute top-2 left-2 z-10 rounded-full bg-[#16A34A] px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-white tabular-nums shadow-xs">
              -{formatBengaliNumber(discountPercent)}%
            </span>
          )}

          {!imgError ? (
            <img
              src={product.image}
              alt={`${product.name} — ${product.colorName}`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 p-4 text-center">
              <Shirt className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <span className="mt-2 text-xs font-medium text-slate-600">
                {product.name}
              </span>
            </div>
          )}
        </div>

        {/* Centered Title */}
        <h3 className="mt-3 text-center text-sm sm:text-[15px] font-semibold leading-snug text-slate-800 line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h3>

        {/* Centered Price Row: Struck-through Old Price + Sky Blue Selling Price */}
        <div className="mt-2 flex flex-wrap items-baseline justify-center gap-2 tabular-nums">
          {product.originalPrice > product.price && (
            <span className="text-xs sm:text-sm text-slate-400 line-through">
              {formatBDT(product.originalPrice)}
            </span>
          )}
          <span className="text-sm sm:text-base font-bold text-[#0EA5E9]">
            {formatBDT(product.price)}
          </span>
        </div>
      </div>

      {/* Compact Size Selector + Full-Width Orange "অর্ডার করুন" Button */}
      <div className="mt-3 space-y-2">
        <div className="flex flex-wrap items-center justify-center gap-1">
          {product.sizes.map((size) => {
            const active = selectedSize === size;
            return (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                className={`rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0284C7] bg-sky-50 text-[#0284C7]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onOrderNow(product, selectedSize)}
          className="flex min-h-10 w-full items-center justify-center rounded-md bg-[#F97316] px-3 py-2 text-sm font-bold text-white whitespace-nowrap transition-colors hover:bg-[#EA580C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] cursor-pointer"
        >
          অর্ডার করুন
        </button>

        <button
          type="button"
          onClick={handleAdd}
          className="flex w-full items-center justify-center gap-1 py-1 text-xs font-medium text-slate-500 hover:text-[#0284C7] transition-colors cursor-pointer"
        >
          {justAdded ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
              <span className="text-[#16A34A]">ব্যাগে যুক্ত হয়েছে</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ব্যাগে যোগ করুন</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}

export function ProductCatalog({
  products,
  onAddToCart,
  onOrderNow,
}: ProductCatalogProps) {
  const [activeCategory, setActiveCategory] = useState<ProductCategory>('all');

  const filteredProducts =
    activeCategory === 'all'
      ? products
      : products.filter((item) => item.category === activeCategory);

  return (
    <section id="collection" className="bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#0284C7]">
              শীতকালীন স্পেশাল ছাড়
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              জনপ্রিয় শীতের কালেকশন
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="পণ্য ক্যাটাগরি ফিল্টার"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {CATEGORIES.map((category) => {
              const active = activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setActiveCategory(category.id)}
                  className={`min-h-9 rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#0284C7] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2-Column Mobile Grid / 4-Column Desktop Grid matching Reference */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onAddToCart={onAddToCart}
              onOrderNow={onOrderNow}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
