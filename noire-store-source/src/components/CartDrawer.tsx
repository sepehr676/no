import React from 'react';
import { Minus, Plus, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext.tsx';
import { formatToman, toPersianDigits } from '../shared/jalali.ts';
import { SafeImage } from './SafeImage.tsx';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartItemQuantity,
    removeCartItem,
    navigate,
    customer,
    setAuthModalOpen,
  } = useStore();

  const lines = cart?.lines || [];
  const totalQty = lines.reduce((s, l) => s + l.quantity, 0);

  const handleCheckoutClick = () => {
    setCartOpen(false);
    if (!customer) {
      setAuthModalOpen(true);
      return;
    }
    navigate('/checkout');
  };

  const minFree = cart?.shipping.freeShippingMinOrderToman || 0;
  const productsPayable = cart?.productsPayableToman || 0;
  const remainingForFree =
    minFree > 0 && !cart?.shipping.isFreeShipping ? Math.max(0, minFree - productsPayable) : 0;
  const freeProgressPct =
    cart?.shipping.isFreeShipping
      ? 100
      : minFree > 0
        ? Math.min(100, Math.round((productsPayable / minFree) * 100))
        : 0;

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-50">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 bg-[#121110]/45 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            aria-label="سبد خرید"
            className="fixed top-0 left-0 h-[100dvh] max-h-[100dvh] w-full max-w-md bg-[#FAF8F5] border-r border-[#E5DFD5] flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#E5DFD5] flex items-center justify-between bg-[#FFFFFF] shrink-0">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#B5945B]" />
                <h2 className="text-base font-semibold text-[#121110]">
                  سبد خرید ({toPersianDigits(totalQty)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="بستن سبد خرید"
                className="p-2 text-[#1C1917] hover:bg-[#F2EFE9] rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
              {lines.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-[#B5945B]/70 mb-3" strokeWidth={1.3} />
                  <p className="text-sm font-medium text-[#1C1917] mb-1">
                    سبد خرید شما در حال حاضر خالی است
                  </p>
                  <p className="text-xs text-[#78716C] mb-5">
                    اکسسوری‌های منتخب نوآره را در فروشگاه ببینید.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/shop');
                    }}
                    className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
                  >
                    مشاهده فروشگاه
                  </button>
                </div>
              ) : (
                <>
                  {/* Free Shipping Progress Meter */}
                  {(cart?.shipping.isFreeShipping || minFree > 0) && (
                    <div className="p-3.5 bg-[#F2EFE9] border border-[#E5DFD5] rounded-xl space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#1C1917]">
                        <span className="leading-5">
                          {cart?.shipping.isFreeShipping ? (
                            cart.shipping.freeShippingReason || 'ارسال تیپاکس برای این سبد رایگان شد.'
                          ) : (
                            <>
                              با افزودن{' '}
                              <span className="font-semibold tabular-nums">
                                {formatToman(remainingForFree)}
                              </span>{' '}
                              دیگر، ارسال تیپاکس رایگان می‌شود.
                            </>
                          )}
                        </span>
                        <span className="text-[11px] font-semibold text-[#B5945B] tabular-nums shrink-0">
                          {toPersianDigits(freeProgressPct)}٪
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#E5DFD5] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#B5945B] rounded-full transition-all duration-300"
                          style={{ width: `${freeProgressPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {lines.map((line) => {
                    const meta = cart?.itemIds[line.variantId];
                    const itemId = meta?.cartItemId;
                    return (
                      <div
                        key={line.variantId}
                        className="flex gap-3.5 p-3 bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl"
                      >
                        <a
                          href={meta ? `/product/${meta.productSlug}` : '/shop'}
                          onClick={(e) => {
                            e.preventDefault();
                            setCartOpen(false);
                            if (meta) navigate(`/product/${meta.productSlug}`);
                          }}
                          className="w-20 h-20 rounded-lg overflow-hidden bg-[#F2EFE9] shrink-0"
                        >
                          <SafeImage src={line.imageUrl} alt={line.productName} />
                        </a>

                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#1C1917] truncate">
                                {line.productName}
                              </p>
                              <p className="text-xs text-[#78716C] mt-0.5 truncate">
                                {line.variantTitle}
                              </p>
                            </div>
                            {itemId && (
                              <button
                                type="button"
                                onClick={() => removeCartItem(itemId)}
                                aria-label="حذف کالا"
                                className="p-1 text-[#78716C] hover:text-[#991B1B] transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center justify-between mt-3">
                            <div className="flex items-center border border-[#E5DFD5] rounded-lg bg-[#FAF8F5]">
                              <button
                                type="button"
                                disabled={!itemId}
                                onClick={() => itemId && updateCartItemQuantity(itemId, line.quantity - 1)}
                                aria-label="کاهش تعداد"
                                className="p-1.5 text-[#1C1917] hover:bg-[#F2EFE9] rounded-r-lg transition-colors"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-3 text-xs font-medium tabular-nums">
                                {toPersianDigits(line.quantity)}
                              </span>
                              <button
                                type="button"
                                disabled={!itemId || line.quantity >= line.availableStock}
                                onClick={() => itemId && updateCartItemQuantity(itemId, line.quantity + 1)}
                                aria-label="افزایش تعداد"
                                className="p-1.5 text-[#1C1917] hover:bg-[#F2EFE9] rounded-l-lg transition-colors disabled:opacity-40"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <span className="text-sm font-semibold text-[#121110] tabular-nums">
                              {formatToman(line.lineTotalToman)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            {lines.length > 0 && cart && (
              <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#FFFFFF] border-t border-[#E5DFD5] space-y-3 shrink-0">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#78716C]">
                    <span>جمع قیمت کالاها</span>
                    <span className="tabular-nums">{formatToman(cart.subtotalOriginalToman)}</span>
                  </div>
                  {cart.productDiscountTotalToman > 0 && (
                    <div className="flex items-center justify-between text-[#991B1B]">
                      <span className="flex items-center gap-1 text-xs">
                        <Sparkles className="w-3.5 h-3.5 text-[#B5945B]" />
                        <span>سود شما از تخفیف مجموعه</span>
                      </span>
                      <span className="tabular-nums font-medium">
                        {formatToman(cart.productDiscountTotalToman)} -
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold text-[#121110] pt-2 border-t border-[#E5DFD5]">
                    <span>مبلغ قابل پرداخت کالاها</span>
                    <span className="tabular-nums">{formatToman(cart.productsPayableToman)}</span>
                  </div>
                </div>

                {!customer && (
                  <p className="text-xs text-[#78716C]">
                    برای تکمیل ثبت سفارش و پرداخت، ثبت‌نام یا ورود با شماره موبایل الزامی است.
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleCheckoutClick}
                  className="w-full py-3 px-4 bg-[#121110] text-[#FAF8F5] rounded-lg text-sm font-medium hover:bg-[#292524] transition-colors"
                >
                  {customer ? 'ادامه و تسویه‌حساب' : 'ورود / ثبت‌نام و ادامه خرید'}
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
