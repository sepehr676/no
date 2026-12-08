import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { Product } from '../lib/types.ts';
import { formatToman, toPersianDigits } from '../shared/jalali.ts';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { navigate, addToCart, favoriteIds, toggleFavorite } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ product: Product; related: Product[] }>(`/api/store/products/${slug}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related);
        const firstInStock =
          res.product.variants.find((v) => v.availableStock > 0) ||
          res.product.variants[0];
        setSelectedVariantId(firstInStock?.id ?? null);
        setSelectedImageUrl(res.product.primaryImageUrl);
        setQuantity(1);
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  const colorKeys = useMemo(() => {
    if (!product) return [] as string[];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const v of product.variants) {
      const key = `${(v.colorHex || '#B5945B').toLowerCase()}|${v.colorNameFa}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(key);
      }
    }
    return list;
  }, [product]);

  const seoVariant = product
    ? product.variants.find((v) => v.id === selectedVariantId) || product.variants[0]
    : null;
  const anyInStock = product ? product.variants.some((v) => v.availableStock > 0) : false;

  useSeo({
    title: product
      ? `${product.titleFa} | خرید از فروشگاه نوآره`
      : 'مشاهده محصول | فروشگاه اکسسوری نوآره',
    description: product
      ? `${product.subtitleFa || product.descriptionFa || product.titleFa} — جنس: ${product.materialFa || 'درجه یک'}، قیمت: ${formatToman(seoVariant?.unitFinalPriceToman ?? product.effectivePriceToman)} با ارسال تیپاکس از نوآره.`
      : 'مشخصات، رنگ‌بندی و خرید آنلاین اکسسوری‌های منتخب آتلیه نوآره.',
    canonicalPath: `/product/${slug}`,
    ogType: 'product',
    ogImage: product?.primaryImageUrl,
    jsonLd: product
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.titleFa,
          description: product.descriptionFa || product.subtitleFa || product.titleFa,
          sku: seoVariant?.sku || product.sku,
          image: product.images.length > 0 ? product.images.map((i) => i.url) : [product.primaryImageUrl],
          material: product.materialFa || undefined,
          category: product.categoryNameFa,
          brand: { '@type': 'Brand', name: 'نوآره | NOIRÉ' },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'IRR',
            price: String((seoVariant?.unitFinalPriceToman ?? product.effectivePriceToman) * 10),
            availability: anyInStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
        }
      : null,
  });

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <div className="h-[480px] bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 pt-16 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[#121110]">محصول مورد نظر یافت نشد</h1>
        <p className="text-sm text-[#78716C]">
          ممکن است این کالا از دسترس خارج شده یا آدرس آن تغییر کرده باشد.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-sm font-medium"
        >
          بازگشت به فروشگاه
        </button>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const isFav = favoriteIds.includes(product.id);
  const avail = activeVariant?.availableStock ?? 0;
  const hasDiscount =
    activeVariant && activeVariant.unitFinalPriceToman < activeVariant.unitOriginalPriceToman;

  const galleryImages =
    product.images.length > 0
      ? product.images
      : [{ id: 0, productId: product.id, url: product.primaryImageUrl, altFa: product.titleFa, sortOrder: 0, isPrimary: true }];

  const currentImageUrl = selectedImageUrl || product.primaryImageUrl;
  const currentImgIndex = Math.max(
    0,
    galleryImages.findIndex((i) => i.url === currentImageUrl)
  );

  const handleVariantSelect = (variantId: number) => {
    setSelectedVariantId(variantId);
    setQuantity(1);
    const chosen = product.variants.find((v) => v.id === variantId);
    if (chosen && galleryImages.length > 1) {
      const key = `${(chosen.colorHex || '#B5945B').toLowerCase()}|${chosen.colorNameFa}`;
      const cIdx = colorKeys.indexOf(key);
      if (cIdx >= 0) {
        const targetImg = galleryImages[cIdx % galleryImages.length];
        if (targetImg) setSelectedImageUrl(targetImg.url);
      }
    }
  };

  const showSizeGuideLink =
    product.categorySlug === 'rings' ||
    product.categorySlug === 'bracelets' ||
    product.parentCategorySlug === 'jewelry';

  const lightboxPortal =
    lightboxOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-50 bg-[#121110]/92 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-8"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="بستن بزرگ‌نمایی"
              className="absolute top-5 left-5 p-2.5 rounded-full bg-[#FAF8F5]/10 text-[#FAF8F5] hover:bg-[#FAF8F5]/20 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              className="relative max-w-4xl w-full aspect-[4/3] bg-[#1C1917] rounded-2xl overflow-hidden border border-[#B5945B]/30 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <SafeImage
                src={currentImageUrl}
                alt={product.titleFa}
                className="w-full h-full object-contain"
              />

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const prev =
                        galleryImages[
                          (currentImgIndex - 1 + galleryImages.length) % galleryImages.length
                        ];
                      if (prev) setSelectedImageUrl(prev.url);
                    }}
                    aria-label="تصویر قبلی"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-[#121110]/75 text-[#FAF8F5] hover:bg-[#121110] transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = galleryImages[(currentImgIndex + 1) % galleryImages.length];
                      if (next) setSelectedImageUrl(next.url);
                    }}
                    aria-label="تصویر بعدی"
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-[#121110]/75 text-[#FAF8F5] hover:bg-[#121110] transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <p className="mt-4 text-xs text-[#D8C39E] tabular-nums">
              {product.titleFa} · تصویر {toPersianDigits(currentImgIndex + 1)} از{' '}
              {toPersianDigits(galleryImages.length)}
            </p>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-16">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه" className="flex items-center flex-wrap gap-2 text-xs text-[#78716C]">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#121110]">
          خانه
        </button>
        {product.parentCategorySlug && product.parentCategoryNameFa && (
          <>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => navigate(`/category/${product.parentCategorySlug}`)}
              className="hover:text-[#121110]"
            >
              {product.parentCategoryNameFa}
            </button>
          </>
        )}
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => navigate(`/category/${product.categorySlug}`)}
          className="hover:text-[#121110]"
        >
          {product.categoryNameFa}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#1C1917] font-medium truncate">{product.titleFa}</span>
      </nav>

      {/* Contiguous Gallery + Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Gallery with cursor-pan Zoom & Lightbox */}
        <div className="lg:col-span-7 space-y-4">
          <div
            className="relative aspect-[4/3] bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl overflow-hidden group cursor-zoom-in"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomOrigin({ x, y });
            }}
            onMouseLeave={() => setZoomOrigin(null)}
            onClick={() => setLightboxOpen(true)}
          >
            <div
              className="w-full h-full transition-transform duration-200 ease-out"
              style={
                zoomOrigin
                  ? {
                      transform: 'scale(1.45)',
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                    }
                  : undefined
              }
            >
              <SafeImage
                src={currentImageUrl}
                alt={product.titleFa}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxOpen(true);
              }}
              aria-label="بزرگ‌نمایی تصویر"
              className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-[#121110]/75 text-[#FAF8F5] text-[11px] font-medium flex items-center gap-1.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[#B5945B]" />
              <span>بزرگ‌نمایی جزئیات</span>
            </button>
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {galleryImages.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageUrl(img.url)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border shrink-0 transition-all ${
                    currentImageUrl === img.url
                      ? 'border-[#121110] ring-1 ring-[#B5945B]'
                      : 'border-[#E5DFD5] opacity-75 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img.url} alt={img.altFa || product.titleFa} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Module */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 sm:p-8 space-y-6 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#78716C] mb-2">
              <span>
                {product.categoryNameFa} · کد <span dir="ltr">{activeVariant?.sku || product.sku}</span>
              </span>
              <button
                type="button"
                onClick={() => toggleFavorite(product.id)}
                className="flex items-center gap-1.5 text-xs text-[#1C1917] hover:text-[#B5945B] transition-colors"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isFav ? 'fill-[#B5945B] text-[#B5945B]' : 'text-[#78716C]'
                  }`}
                />
                <span>{isFav ? 'ذخیره شده' : 'افزودن به علاقه‌مندی‌ها'}</span>
              </button>
            </div>

            <h1 className="text-2xl font-semibold text-[#121110] leading-snug">
              {product.titleFa}
            </h1>
            {product.subtitleFa && (
              <p className="text-sm text-[#78716C] mt-1.5">{product.subtitleFa}</p>
            )}
          </div>

          {/* Price */}
          {activeVariant && (
            <div className="py-4 border-y border-[#E5DFD5] flex items-baseline justify-between gap-4">
              <div className="tabular-nums">
                {hasDiscount && (
                  <p className="text-xs text-[#78716C] line-through mb-0.5">
                    {formatToman(activeVariant.unitOriginalPriceToman)}
                  </p>
                )}
                <p className="text-2xl font-semibold text-[#121110]">
                  {formatToman(activeVariant.unitFinalPriceToman)}
                </p>
              </div>
              <span
                className={`text-xs font-medium tabular-nums ${
                  avail > 0 ? 'text-[#1C1917]' : 'text-[#991B1B]'
                }`}
              >
                {avail > 0
                  ? `موجود در انبار (${toPersianDigits(avail)} عدد)`
                  : 'ناموجود در انبار'}
              </span>
            </div>
          )}

          {/* Variants Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#1C1917]">
                انتخاب رنگ و سایز: <span className="text-[#78716C]">{activeVariant?.titleFa}</span>
              </p>
              {showSizeGuideLink && (
                <button
                  type="button"
                  onClick={() => navigate('/guide/size')}
                  className="text-[11px] font-medium text-[#B5945B] hover:text-[#121110] transition-colors flex items-center gap-1 shrink-0"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>راهنمای سایز</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => {
                const selected = v.id === activeVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleVariantSelect(v.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs transition-colors ${
                      selected
                        ? 'border-[#121110] bg-[#121110] text-[#FAF8F5]'
                        : 'border-[#E5DFD5] bg-[#FAF8F5] text-[#1C1917] hover:border-[#B5945B]'
                    } ${v.availableStock === 0 ? 'opacity-55' : ''}`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: v.colorHex || '#B5945B' }}
                    />
                    <span>{v.titleFa}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity + Add to Cart */}
          <div className="flex items-center gap-3">
            <div className="flex items-center border border-[#E5DFD5] rounded-lg bg-[#FAF8F5] h-11">
              <button
                type="button"
                disabled={quantity <= 1 || avail === 0}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="کاهش تعداد"
                className="px-3 h-full text-[#1C1917] hover:bg-[#F2EFE9] rounded-r-lg disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-medium tabular-nums">
                {toPersianDigits(quantity)}
              </span>
              <button
                type="button"
                disabled={quantity >= avail || avail === 0}
                onClick={() => setQuantity((q) => Math.min(avail, q + 1))}
                aria-label="افزایش تعداد"
                className="px-3 h-full text-[#1C1917] hover:bg-[#F2EFE9] rounded-l-lg disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!activeVariant || avail === 0}
              onClick={() =>
                activeVariant && addToCart(product.id, activeVariant.id, quantity)
              }
              className="flex-1 h-11 px-6 bg-[#121110] text-[#FAF8F5] rounded-lg text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#292524] transition-colors disabled:bg-[#E5DFD5] disabled:text-[#78716C] disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-4 h-4 text-[#B5945B]" />
              <span>{avail > 0 ? 'افزودن به سبد خرید' : 'ناموجود در انبار'}</span>
            </button>
          </div>

          {/* Material, Care & Shipping */}
          <div className="pt-4 border-t border-[#E5DFD5] space-y-3 text-sm text-[#1C1917]/80 leading-7">
            {product.materialFa && (
              <p className="text-xs text-[#78716C]">
                جنس و متریال: <span className="text-[#1C1917] font-medium">{product.materialFa}</span>
              </p>
            )}
            <p>{product.descriptionFa}</p>
            <div className="pt-2 space-y-2 text-xs text-[#78716C]">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#B5945B] shrink-0" />
                <span>ارسال سراسری با تیپاکس · بسته‌بندی اختصاصی هدیه</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#B5945B] shrink-0" />
                  <span>ضمانت اصالت متریال و ۷ روز ضمانت بازگشت</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/guide/care')}
                  className="text-[#B5945B] hover:text-[#121110] font-medium shrink-0"
                >
                  نحوه نگهداری
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products (Strictly No Customer Reviews) */}
      {related.length > 0 && (
        <section className="pt-6 border-t border-[#E5DFD5]">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-[#121110]">محصولات مشابه</h2>
            <button
              type="button"
              onClick={() => navigate(`/category/${product.categorySlug}`)}
              className="text-xs font-medium text-[#1C1917] hover:text-[#B5945B] flex items-center gap-1"
            >
              <span>مشاهده دسته</span>
              <ArrowRight className="w-3.5 h-3.5 rotate-180" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {lightboxPortal}
    </div>
  );
}
