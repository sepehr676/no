import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ProductCard } from '../components/ProductCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { Product } from '../lib/types.ts';
import { toPersianDigits } from '../shared/jalali.ts';

export function CatalogPage({ categorySlug }: { categorySlug?: string }) {
  const { bootstrap, navigate } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [discountedOnly, setDiscountedOnly] = useState(false);

  const allCategories = bootstrap?.categories || [];

  const { topCategories, childrenByParentId, activeCategory, activeParent } = useMemo(() => {
    const tops = allCategories.filter((c) => !c.parentId);
    const map = new Map<number, typeof allCategories>();
    for (const c of allCategories) {
      if (c.parentId) {
        const list = map.get(c.parentId) || [];
        list.push(c);
        map.set(c.parentId, list);
      }
    }
    const active = categorySlug ? allCategories.find((c) => c.slug === categorySlug) : undefined;
    const parent = active?.parentId
      ? allCategories.find((c) => c.id === active.parentId)
      : active;
    return {
      topCategories: tops,
      childrenByParentId: map,
      activeCategory: active,
      activeParent: parent,
    };
  }, [allCategories, categorySlug]);

  const activeSubcategories = activeParent ? childrenByParentId.get(activeParent.id) || [] : [];

  const seoTitle = activeCategory
    ? `خرید ${activeCategory.nameFa} لوکس | فروشگاه اکسسوری نوآره`
    : 'فروشگاه نوآره | خرید آنلاین زیورآلات، کیف، عینک و ساعت';
  const seoDesc = activeCategory?.descriptionFa
    ? `${activeCategory.descriptionFa} — مشاهده و خرید آنلاین ${activeCategory.nameFa} اصل در آتلیه نوآره با بسته‌بندی هدیه و ارسال تیپاکس.`
    : 'مشاهده و خرید جدیدترین کلکسیون زیورآلات، کیف چرم طبیعی، ساعت، عینک آفتابی و شال ابریشمی نوآره با ضمانت اصالت و ارسال تیپاکس.';

  useSeo({
    title: seoTitle,
    description: seoDesc,
    canonicalPath: categorySlug ? `/category/${categorySlug}` : '/shop',
    ogImage: activeCategory?.imageUrl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: activeCategory ? activeCategory.nameFa : 'فروشگاه اکسسوری نوآره',
      description: seoDesc,
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'خانه', item: '/' },
          { '@type': 'ListItem', position: 2, name: 'فروشگاه', item: '/shop' },
          ...(activeCategory
            ? [
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: activeCategory.nameFa,
                  item: `/category/${activeCategory.slug}`,
                },
              ]
            : []),
        ],
      },
    },
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (categorySlug) params.set('category', categorySlug);
    if (search.trim()) params.set('q', search.trim());
    if (sort) params.set('sort', sort);
    if (inStockOnly) params.set('inStock', 'true');
    if (discountedOnly) params.set('discounted', 'true');

    apiFetch<{ products: Product[] }>(`/api/store/products?${params.toString()}`)
      .then((res) => {
        if (active) setProducts(res.products);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categorySlug, search, sort, inStockOnly, discountedOnly]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
      {/* Header Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl p-6 sm:p-10"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#B5945B] font-medium mb-1">
              {activeCategory
                ? activeParent && activeParent.id !== activeCategory.id
                  ? `${activeParent.nameFa} · زیرشاخه تخصصی`
                  : 'دسته‌بندی تخصصی'
                : 'کاتالوگ کامل نوآره'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#121110]">
              {activeCategory ? activeCategory.nameFa : 'فروشگاه اکسسوری‌های نوآره'}
            </h1>
            {activeCategory?.descriptionFa && (
              <p className="text-sm text-[#1C1917]/75 mt-2 max-w-2xl">
                {activeCategory.descriptionFa}
              </p>
            )}
          </div>
          <p className="text-xs text-[#78716C] tabular-nums">
            {toPersianDigits(products.length)} محصول نمایش داده شده
          </p>
        </div>
      </motion.div>

      {/* Top Category Switcher + Subcategories Strip + Search & Filters */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className={`px-4 py-2 rounded-xl text-xs font-medium transition-all duration-200 ${
              !categorySlug
                ? 'bg-[#121110] text-[#FAF8F5] shadow-xs'
                : 'bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917] hover:bg-[#F2EFE9]'
            }`}
          >
            همه دسته‌ها
          </button>
          {topCategories.map((cat) => {
            const subcats = childrenByParentId.get(cat.id) || [];
            const isSelected = activeParent?.id === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/category/${cat.slug}`)}
                className={`px-4 py-2 rounded-xl text-xs font-medium transition-all duration-200 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#121110] text-[#FAF8F5] shadow-xs'
                    : 'bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917] hover:bg-[#F2EFE9]'
                }`}
              >
                <span>{cat.nameFa}</span>
                {subcats.length > 0 && (
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      isSelected ? 'rotate-180 text-[#B5945B]' : 'text-[#78716C]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Expanded Subcategory Row (e.g. زیورآلات -> دستبند، انگشتر، گردنبند، گوشواره) */}
        <AnimatePresence initial={false}>
          {activeParent && activeSubcategories.length > 0 && (
            <motion.div
              key={activeParent.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="p-3 bg-[#F2EFE9]/75 border border-[#B5945B]/35 rounded-xl flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#78716C] px-2">
                  زیرمجموعه {activeParent.nameFa}:
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/category/${activeParent.slug}`)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    categorySlug === activeParent.slug
                      ? 'bg-[#B5945B] text-[#121110]'
                      : 'bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917] hover:border-[#B5945B]'
                  }`}
                >
                  همه {activeParent.nameFa}
                </button>
                {activeSubcategories.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => navigate(`/category/${sub.slug}`)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      categorySlug === sub.slug
                        ? 'bg-[#B5945B] text-[#121110]'
                        : 'bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917] hover:border-[#B5945B]'
                    }`}
                  >
                    {sub.nameFa}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl p-4 flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#78716C] absolute right-3.5 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس نام کالا، متریال یا کد محصول..."
              className="w-full pr-10 pl-4 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm focus:outline-none focus:border-[#121110]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer select-none px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#121110]"
              />
              <span>فقط کالاهای موجود</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer select-none px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg">
              <input
                type="checkbox"
                checked={discountedOnly}
                onChange={(e) => setDiscountedOnly(e.target.checked)}
                className="accent-[#121110]"
              />
              <span>فقط تخفیف‌دار</span>
            </label>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#78716C]" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="مرتب‌سازی محصولات"
                className="px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-[#1C1917] focus:outline-none focus:border-[#121110]"
              >
                <option value="featured">پیشنهاد نوآره</option>
                <option value="newest">جدیدترین</option>
                <option value="price_asc">ارزان‌ترین</option>
                <option value="price_desc">گران‌ترین</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-96 bg-[#F2EFE9] border border-[#E5DFD5] rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-12 text-center">
          <p className="text-base font-medium text-[#1C1917] mb-2">
            محصولی با فیلترهای انتخابی یافت نشد
          </p>
          <p className="text-xs text-[#78716C] mb-5">
            عبارت جستجو یا فیلترها را تغییر دهید تا تمام اکسسوری‌ها نمایش داده شوند.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setInStockOnly(false);
              setDiscountedOnly(false);
              navigate('/shop');
            }}
            className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
          >
            پاک کردن فیلترها
          </button>
        </div>
      ) : (
        <motion.div
          key={categorySlug || 'all'}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </motion.div>
      )}
    </div>
  );
}
