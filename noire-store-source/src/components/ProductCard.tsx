import React, { useMemo, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import type { Product } from '../lib/types.ts';
import { formatToman, toPersianDigits } from '../shared/jalali.ts';
import { SafeImage } from './SafeImage.tsx';

export function ProductCard({ product }: { product: Product }) {
  const { navigate, addToCart, favoriteIds, toggleFavorite } = useStore();
  const isFav = favoriteIds.includes(product.id);

  const defaultVariant =
    product.variants.find((v) => v.availableStock > 0) || product.variants[0];
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    defaultVariant?.id ?? null
  );

  // Deduplicate visual color swatches while retaining variant target
  const colorSwatches = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ variantId: number; colorHex: string; colorNameFa: string; inStock: boolean; colorIndex: number }> = [];
    let colorIndex = 0;
    for (const v of product.variants) {
      const key = `${(v.colorHex || '#B5945B').toLowerCase()}|${v.colorNameFa}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push({
          variantId: v.id,
          colorHex: v.colorHex || '#B5945B',
          colorNameFa: v.colorNameFa,
          inStock: v.availableStock > 0,
          colorIndex,
        });
        colorIndex++;
      }
    }
    return list;
  }, [product.variants]);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || defaultVariant;

  const activeSwatchIndex = useMemo(() => {
    if (!activeVariant) return 0;
    const key = `${(activeVariant.colorHex || '#B5945B').toLowerCase()}|${activeVariant.colorNameFa}`;
    const idx = colorSwatches.findIndex(
      (s) => `${s.colorHex.toLowerCase()}|${s.colorNameFa}` === key
    );
    return idx >= 0 ? idx : 0;
  }, [activeVariant, colorSwatches]);

  const cardImageUrl =
    product.images.length > 1
      ? product.images[activeSwatchIndex % product.images.length]?.url || product.primaryImageUrl
      : product.primaryImageUrl;

  const displayOriginal = activeVariant
    ? activeVariant.unitOriginalPriceToman
    : product.basePriceToman;
  const displayFinal = activeVariant
    ? activeVariant.unitFinalPriceToman
    : product.effectivePriceToman;
  const hasDiscount = displayFinal < displayOriginal;
  const variantAvailable = activeVariant ? activeVariant.availableStock > 0 : product.inStock;

  return (
    <article className="group flex flex-col bg-[#FFFFFF] border border-[#E5DFD5] hover:border-[#B5945B]/55 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#F2EFE9] overflow-hidden">
        <a
          href={`/product/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/product/${product.slug}`);
          }}
          className="block w-full h-full"
        >
          <SafeImage
            src={cardImageUrl}
            alt={product.titleFa}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
        </a>

        <button
          type="button"
          onClick={() => toggleFavorite(product.id)}
          aria-label={isFav ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
          className="absolute top-3 left-3 w-9 h-9 rounded-full bg-[#FAF8F5]/90 backdrop-blur-xs border border-[#E5DFD5] flex items-center justify-center text-[#1C1917] hover:border-[#B5945B] active:scale-95 transition-all duration-150"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isFav ? 'fill-[#B5945B] text-[#B5945B]' : 'text-[#1C1917]/75'
            }`}
          />
        </button>

        {!product.inStock && (
          <div className="absolute inset-x-0 bottom-0 bg-[#121110]/80 text-[#FAF8F5] text-xs py-1.5 text-center">
            ناموجود در انبار
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          {/* Zero-Pill Metadata Discipline: quiet inline text with separator */}
          <div className="flex items-center gap-1.5 text-xs text-[#78716C] mb-1.5 truncate">
            <span>{product.categoryNameFa}</span>
            {hasDiscount && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#991B1B] font-medium">
                  {product.discountType === 'percent'
                    ? `${toPersianDigits(product.discountValue)}٪ تخفیف`
                    : 'تخفیف ویژه'}
                </span>
              </>
            )}
          </div>

          <a
            href={`/product/${product.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/product/${product.slug}`);
            }}
            className="block text-base font-semibold text-[#1C1917] hover:text-[#B5945B] transition-colors line-clamp-1"
          >
            {product.titleFa}
          </a>

          {product.subtitleFa && (
            <p className="text-xs text-[#78716C] mt-1 line-clamp-1">{product.subtitleFa}</p>
          )}

          {colorSwatches.length > 1 && (
            <div className="flex items-center gap-1.5 mt-2.5">
              {colorSwatches.map((swatch) => {
                const isSelected =
                  activeVariant &&
                  `${(activeVariant.colorHex || '#B5945B').toLowerCase()}|${activeVariant.colorNameFa}` ===
                    `${swatch.colorHex.toLowerCase()}|${swatch.colorNameFa}`;
                return (
                  <button
                    key={`${swatch.variantId}-${swatch.colorNameFa}`}
                    type="button"
                    onClick={() => setSelectedVariantId(swatch.variantId)}
                    title={swatch.colorNameFa}
                    aria-label={`انتخاب رنگ ${swatch.colorNameFa}`}
                    className={`w-4 h-4 rounded-full border transition-all duration-150 ${
                      isSelected
                        ? 'ring-2 ring-[#121110] ring-offset-1 border-[#121110] scale-110'
                        : 'border-black/20 hover:scale-110'
                    }`}
                    style={{ backgroundColor: swatch.colorHex }}
                  />
                );
              })}
              {activeVariant?.colorNameFa && (
                <span className="text-[11px] text-[#78716C] mr-1 truncate">
                  {activeVariant.colorNameFa}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#E5DFD5]/70 flex items-center justify-between gap-3">
          <div className="flex flex-col tabular-nums">
            {hasDiscount && (
              <span className="text-xs text-[#78716C] line-through">
                {formatToman(displayOriginal)}
              </span>
            )}
            <span className="text-sm font-semibold text-[#121110]">
              {formatToman(displayFinal)}
            </span>
          </div>

          <button
            type="button"
            disabled={!variantAvailable || !activeVariant}
            onClick={() => activeVariant && addToCart(product.id, activeVariant.id, 1)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-150 bg-[#121110] text-[#FAF8F5] hover:bg-[#292524] active:scale-[0.97] disabled:bg-[#E5DFD5] disabled:text-[#78716C] disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#B5945B]" />
            <span>{variantAvailable ? 'افزودن' : 'ناموجود'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
