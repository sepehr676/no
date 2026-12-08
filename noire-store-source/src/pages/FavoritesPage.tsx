import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/ProductCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { Product } from '../lib/types.ts';

export function FavoritesPage() {
  useSeo({
    title: 'علاقه‌مندی‌های من | فروشگاه اکسسوری نوآره',
    description: 'مدیریت محصولات ذخیره‌شده و علاقه‌مندی‌ها در فروشگاه نوآره.',
    canonicalPath: '/favorites',
    robots: 'noindex, nofollow',
  });

  const { customer, setAuthModalOpen, favoriteIds, navigate } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ products: Product[] }>('/api/store/products')
      .then((res) => setProducts(res.products))
      .finally(() => setLoading(false));
  }, []);

  if (!customer) {
    return (
      <div className="max-w-lg mx-auto px-4 pt-16 text-center">
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-8 space-y-4">
          <Heart className="w-9 h-9 text-[#B5945B] mx-auto" />
          <h1 className="text-xl font-semibold text-[#121110]">علاقه‌مندی‌های شما</h1>
          <p className="text-sm text-[#78716C]">
            برای مشاهده و مدیریت لیست علاقه‌مندی‌ها وارد حساب کاربری خود شوید.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-6 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-sm font-medium"
          >
            ورود / ثبت‌نام
          </button>
        </div>
      </div>
    );
  }

  const favProducts = products.filter((p) => favoriteIds.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
      <h1 className="text-2xl font-semibold text-[#121110]">لیست علاقه‌مندی‌ها</h1>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 bg-[#F2EFE9] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : favProducts.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-12 text-center space-y-4">
          <p className="text-sm text-[#78716C]">هنوز محصولی به علاقه‌مندی‌ها اضافه نکرده‌اید.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
          >
            مشاهده محصولات
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {favProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
