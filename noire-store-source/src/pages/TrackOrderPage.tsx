import React, { useState } from 'react';
import { Check, PackageSearch, Search, Truck } from 'lucide-react';
import { motion } from 'motion/react';
import { SafeImage } from '../components/SafeImage.tsx';
import { apiFetch, ApiError } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { OrderRecord } from '../lib/types.ts';
import {
  formatJalaliDate,
  formatToman,
  toPersianDigits,
} from '../shared/jalali.ts';

export const ORDER_STATUS_FA: Record<string, string> = {
  pending_payment: 'در انتظار پرداخت',
  paid_processing: 'تاییدشده و در حال آماده‌سازی',
  shipped: 'تحویل‌شده به تیپاکس',
  delivered: 'تحویل‌شده به مشتری',
  cancelled: 'لغوشده توسط مدیریت',
};

export const PAYMENT_STATUS_FA: Record<string, string> = {
  pending: 'در انتظار پرداخت',
  successful: 'پرداخت موفق و تاییدشده',
  failed: 'تراکنش ناموفق',
  cancelled: 'لغو پرداخت',
  expired: 'منقضی‌شده',
};

const DISPATCH_STAGES = [
  { key: 'pending_payment', label: 'ثبت مرسوله' },
  { key: 'paid_processing', label: 'کنترل کیفیت و بسته‌بندی' },
  { key: 'shipped', label: 'تحویل به تیپاکس' },
  { key: 'delivered', label: 'تحویل نهایی' },
] as const;

export function TrackOrderPage() {
  useSeo({
    title: 'پیگیری وضعیت سفارش و کد رهگیری تیپاکس | نوآره',
    description: 'استعلام وضعیت آماده‌سازی، کد رهگیری تیپاکس و جزئیات سفارش در فروشگاه اکسسوری نوآره.',
    canonicalPath: '/track',
    robots: 'noindex, nofollow',
  });

  const [orderNumber, setOrderNumber] = useState('');
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<OrderRecord | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>('/api/store/orders/track', {
        method: 'POST',
        body: JSON.stringify({ orderNumber, mobile }),
      });
      setOrder(res.order);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'سفارش یافت نشد.');
    } finally {
      setLoading(false);
    }
  };

  const activeStageIndex = order
    ? DISPATCH_STAGES.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12 space-y-8">
      {/* Editorial Header & Search Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="space-y-6"
      >
        <div className="pb-6 border-b border-[#E5DFD5] space-y-2">
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#121110]">
              پیگیری مرسوله آتلیه
            </h1>
            <span className="font-editorial text-xs tracking-[0.22em] text-[#B5945B] uppercase">
              DISPATCH TRACKER
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#78716C]">
            با وارد کردن شماره سفارش و شماره موبایل ثبت‌شده هنگام خرید، وضعیت لحظه‌ای آماده‌سازی و کد رهگیری تیپاکس را مشاهده کنید.
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-2.5 mb-5">
            <PackageSearch className="w-5 h-5 text-[#B5945B]" />
            <h2 className="text-base font-semibold text-[#121110]">استعلام شماره مرسوله</h2>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#78716C] mb-1.5">شماره سفارش</label>
              <input
                type="text"
                dir="ltr"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="NR-1405-12345"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm text-left tabular-nums focus:outline-none focus:border-[#121110]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#78716C] mb-1.5">شماره موبایل ثبت‌شده</label>
              <input
                type="tel"
                dir="ltr"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="09123456789"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm text-left tabular-nums focus:outline-none focus:border-[#121110]"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-[42px] px-5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#292524] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Search className="w-4 h-4 text-[#B5945B]" />
                <span>{loading ? 'در حال جستجو...' : 'جستجوی سفارش'}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 p-3.5 bg-[#FFF5F5] border border-[#FECACA] rounded-xl text-xs text-[#991B1B]">
              {error}
            </div>
          )}
        </div>
      </motion.div>

      {order && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-hidden shadow-xs"
        >
          {/* Obsidian Summary Strip */}
          <div className="bg-[#121110] text-[#FAF8F5] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-editorial text-xs tracking-[0.22em] text-[#B5945B]">ORDER FOLIO</p>
              <p dir="ltr" className="text-lg sm:text-xl font-semibold tabular-nums mt-0.5 text-right">
                {order.orderNumber}
              </p>
            </div>
            <div className="text-right sm:text-left text-xs space-y-1">
              <p className="text-[#D8C39E] font-medium">
                {ORDER_STATUS_FA[order.status] || order.status}
              </p>
              <p className="text-[#FAF8F5]/70 tabular-nums">
                {formatJalaliDate(order.createdAt, true)} ·{' '}
                {PAYMENT_STATUS_FA[order.paymentStatus] || order.paymentStatus}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Step Progress Timeline */}
            {order.status !== 'cancelled' && activeStageIndex >= 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-6 border-b border-[#E5DFD5]">
                {DISPATCH_STAGES.map((stage, idx) => {
                  const completed = idx <= activeStageIndex;
                  const current = idx === activeStageIndex;
                  return (
                    <div
                      key={stage.key}
                      className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 ${
                        current
                          ? 'bg-[#FAF8F5] border-[#121110] font-semibold text-[#121110]'
                          : completed
                            ? 'bg-[#F2EFE9]/70 border-[#B5945B]/50 text-[#1C1917]'
                            : 'bg-[#FFFFFF] border-[#E5DFD5] text-[#78716C]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 tabular-nums text-[11px] ${
                          completed
                            ? 'bg-[#121110] text-[#B5945B]'
                            : 'bg-[#F2EFE9] border border-[#E5DFD5] text-[#78716C]'
                        }`}
                      >
                        {idx < activeStageIndex ? <Check className="w-3 h-3" /> : toPersianDigits(idx + 1)}
                      </span>
                      <span className="truncate">{stage.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TIPAX Tracking Info */}
            <div className="p-4 sm:p-5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#121110] text-[#B5945B] flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#121110]">
                    ارسال با {order.shippingCompany}
                  </p>
                  <p className="text-xs text-[#78716C] mt-0.5">
                    گیرنده: {order.recipientNameSnapshot} · {order.provinceSnapshot}،{' '}
                    {order.citySnapshot}
                  </p>
                </div>
              </div>

              <div className="text-right sm:text-left">
                {order.tipaxTrackingCode ? (
                  <div>
                    <p className="text-[11px] text-[#78716C]">کد رهگیری مرسوله تیپاکس</p>
                    <p dir="ltr" className="text-sm font-semibold text-[#121110] tabular-nums">
                      {order.tipaxTrackingCode}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#78716C]">
                    کد رهگیری تیپاکس پس از تحویل مرسوله ثبت می‌شود.
                  </p>
                )}
              </div>
            </div>

            {order.shippingAdminNote && (
              <div className="text-xs text-[#1C1917] bg-[#F2EFE9] border border-[#E5DFD5] p-3.5 rounded-xl">
                توضیحات ارسال: {order.shippingAdminNote}
              </div>
            )}

            {order.cancellationReason && (
              <div className="text-xs text-[#991B1B] bg-[#FFF5F5] border border-[#FECACA] p-3.5 rounded-xl">
                دلیل لغو سفارش: {order.cancellationReason}
                {order.refundStatus === 'refund_required' &&
                  ' · مبلغ پرداختی در صف استرداد قرار دارد (استرداد هنوز تکمیل نشده است).'}
              </div>
            )}

            {/* Preserved Order Snapshot Items */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#121110]">اقلام سفارش</h2>
              <div className="divide-y divide-[#E5DFD5] border border-[#E5DFD5] rounded-xl bg-[#FAF8F5]/40">
                {order.items.map((item) => (
                  <div key={item.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#F2EFE9] border border-[#E5DFD5] shrink-0">
                        <SafeImage src={item.imageUrlSnapshot} alt={item.productNameSnapshot} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#121110] truncate">
                          {item.productNameSnapshot}
                        </p>
                        <p className="text-xs text-[#78716C] mt-0.5 tabular-nums">
                          {item.variantTitleSnapshot} · تعداد {toPersianDigits(item.quantity)}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#121110] tabular-nums shrink-0">
                      {formatToman(item.lineTotalToman)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Pricing Snapshot */}
            <div className="pt-4 border-t border-[#E5DFD5] space-y-2 text-sm">
              <div className="flex justify-between text-[#78716C]">
                <span>مبلغ کل کالاها</span>
                <span className="tabular-nums">{formatToman(order.subtotalOriginalToman)}</span>
              </div>
              {order.productDiscountTotalToman > 0 && (
                <div className="flex justify-between text-[#991B1B]">
                  <span>تخفیف محصولات</span>
                  <span className="tabular-nums">{formatToman(order.productDiscountTotalToman)} -</span>
                </div>
              )}
              {order.couponDiscountToman > 0 && (
                <div className="flex justify-between text-[#991B1B]">
                  <span>کد تخفیف ({order.couponCodeSnapshot})</span>
                  <span className="tabular-nums">{formatToman(order.couponDiscountToman)} -</span>
                </div>
              )}
              <div className="flex justify-between text-[#78716C]">
                <span>هزینه ارسال ({order.shippingCompany})</span>
                <span className="tabular-nums">
                  {order.shippingIsFree
                    ? 'رایگان'
                    : `${formatToman(order.shippingCostToman)} (${
                        order.shippingPaymentType === 'prepaid' ? 'آنلاین' : 'پس‌کرایه در محل'
                      })`}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-[#121110] pt-2.5 border-t border-[#E5DFD5]">
                <span>جمع قابل پرداخت آنلاین</span>
                <span className="tabular-nums">{formatToman(order.totalOnlinePayableToman)}</span>
              </div>
              {order.totalPayOnDeliveryToman > 0 && (
                <div className="flex justify-between text-xs text-[#78716C]">
                  <span>هزینه ارسال قابل پرداخت به مامور تیپاکس در محل</span>
                  <span className="tabular-nums">{formatToman(order.totalPayOnDeliveryToman)}</span>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
