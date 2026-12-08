import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SafeImage } from '../components/SafeImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, ApiError } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { OrderRecord } from '../lib/types.ts';
import { formatJalaliDate, formatToman, toPersianDigits } from '../shared/jalali.ts';
import { ORDER_STATUS_FA, PAYMENT_STATUS_FA } from './TrackOrderPage.tsx';

function formatCountdownFa(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return toPersianDigits(`${pad(hours)}:${pad(minutes)}:${pad(seconds)}`);
  }
  return toPersianDigits(`${pad(minutes)}:${pad(seconds)}`);
}

export function PaymentPage({ orderNumber }: { orderNumber: string }) {
  useSeo({
    title: 'جزئیات سفارش و آماده پرداخت | نوآره',
    description: 'مرور فاکتور نهایی و تایید پرداخت سفارش در فروشگاه نوآره.',
    canonicalPath: `/payment/${orderNumber}`,
    robots: 'noindex, nofollow',
  });

  const { customer, navigate, notify, setAuthModalOpen } = useStore();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [gatewayMessage, setGatewayMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>(`/api/customer/orders/${orderNumber}`);
      setOrder(res.order);
    } catch {
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    if (customer) {
      loadOrder();
    } else {
      setLoading(false);
    }
  }, [customer, loadOrder]);

  const latestPayment = order?.payments?.[0];
  const expiresAtMs = useMemo(() => {
    const raw = latestPayment?.expiresAt || order?.latestPayment?.expiresAt;
    if (!raw) return null;
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }, [latestPayment?.expiresAt, order?.latestPayment?.expiresAt]);

  useEffect(() => {
    if (order?.paymentStatus !== 'pending' || !expiresAtMs) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [order?.paymentStatus, expiresAtMs]);

  const remainingMs = expiresAtMs ? Math.max(0, expiresAtMs - nowMs) : null;

  const handleAction = async (
    action: 'initiate_gateway' | 'retry' | 'mark_failed' | 'mark_cancelled' | 'mark_expired'
  ) => {
    setBusy(true);
    setGatewayMessage('');
    try {
      const res = await apiFetch<{ gatewayConnected?: boolean; message?: string; paymentStatus?: string }>(
        `/api/customer/orders/${orderNumber}/payment-action`,
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            idempotencyKey: `retry_${orderNumber}_${Date.now()}`,
          }),
        }
      );
      if (action === 'initiate_gateway' && res.message) {
        setGatewayMessage(res.message);
      } else {
        notify('وضعیت پرداخت به‌روزرسانی شد.', 'neutral');
        await loadOrder();
      }
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'عملیات انجام نشد.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!customer) {
    return (
      <div className="max-w-xl mx-auto px-4 pt-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-8 sm:p-10 space-y-5 shadow-xs"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#121110] text-[#B5945B] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-[#121110]">ورود برای مشاهده فاکتور و پرداخت</h1>
          <p className="text-sm text-[#78716C] leading-7">
            برای دسترسی به جزئیات این مرسوله و اتصال به درگاه بانکی، وارد حساب کاربری خود شوید.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-7 py-3 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#292524] transition-colors"
          >
            ورود به حساب کاربری
          </button>
        </motion.div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-6">
        <div className="h-16 bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 h-96 bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl animate-pulse" />
          <div className="lg:col-span-5 h-96 bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 pt-16 text-center">
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-8 sm:p-10 space-y-4">
          <h1 className="text-xl font-semibold text-[#121110]">پرونده سفارش یافت نشد</h1>
          <p className="text-sm text-[#78716C]">
            ممکن است این سفارش مربوط به حساب کاربری دیگری باشد یا شماره پیگیری صحیح نباشد.
          </p>
          <button
            type="button"
            onClick={() => navigate('/account')}
            className="px-6 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium"
          >
            مشاهده سفارش‌های من
          </button>
        </div>
      </div>
    );
  }

  const canRetry =
    order.status === 'pending_payment' &&
    (order.paymentStatus === 'failed' ||
      order.paymentStatus === 'cancelled' ||
      order.paymentStatus === 'expired');

  const isPaid = order.paymentStatus === 'successful';
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-10">
      {/* Editorial Atelier Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-8 pb-6 border-b border-[#E5DFD5] flex flex-col md:flex-row md:items-end justify-between gap-5"
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => navigate('/account')}
            className="inline-flex items-center gap-1.5 text-xs text-[#78716C] hover:text-[#121110] transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>مشاهده تمامی سفارش‌ها</span>
          </button>
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#121110]">
              پرونده مرسوله و تسویه نهایی
            </h1>
            <span className="font-editorial text-xs tracking-[0.22em] text-[#B5945B] uppercase">
              ATELIER FOLIO
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#78716C]">
            اقلام منتخب شما با شماره مرسوله اختصاصی ثبت گردیده و تا پایان مهلت پرداخت در امانت آتلیه محفوظ می‌مانند.
          </p>
        </div>

        {/* Minimalist Boutique Step Line */}
        <div className="flex items-center gap-3 text-xs shrink-0 self-start md:self-auto">
          <span className="flex items-center gap-1.5 text-[#78716C]">
            <span className="w-5 h-5 rounded-full bg-[#F2EFE9] border border-[#E5DFD5] text-[#121110] flex items-center justify-center">
              <Check className="w-3 h-3 text-[#B5945B]" />
            </span>
            <span>انتخاب کالا</span>
          </span>
          <span className="w-6 h-px bg-[#B5945B]" />
          <span className="flex items-center gap-1.5 text-[#78716C]">
            <span className="w-5 h-5 rounded-full bg-[#F2EFE9] border border-[#E5DFD5] text-[#121110] flex items-center justify-center">
              <Check className="w-3 h-3 text-[#B5945B]" />
            </span>
            <span>نشانی و ارسال</span>
          </span>
          <span className="w-6 h-px bg-[#B5945B]" />
          <span className="flex items-center gap-1.5 font-semibold text-[#121110]">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center tabular-nums text-[11px] ${
                isPaid
                  ? 'bg-[#F2EFE9] border border-[#B5945B] text-[#121110]'
                  : 'bg-[#121110] text-[#FAF8F5]'
              }`}
            >
              {isPaid ? <Check className="w-3 h-3 text-[#B5945B]" /> : '۳'}
            </span>
            <span>پرداخت بانکی</span>
          </span>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column: Craft Order Folio */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="lg:col-span-7 space-y-6"
        >
          {/* Folio Identity & Live Reservation Window */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E5DFD5]">
              <div className="space-y-1">
                <p className="text-[11px] text-[#78716C]">شماره پرونده سفارش</p>
                <p
                  dir="ltr"
                  className="text-xl sm:text-2xl font-semibold text-[#121110] tabular-nums tracking-wide text-right"
                >
                  {order.orderNumber}
                </p>
                <p className="text-xs text-[#78716C] tabular-nums">
                  ثبت‌شده در {formatJalaliDate(order.createdAt, true)} · {toPersianDigits(totalQty)} قطعه
                </p>
              </div>

              <div className="text-right sm:text-left space-y-1">
                <p className="text-[11px] text-[#78716C]">وضعیت فعلی</p>
                <p className="text-sm font-semibold text-[#121110]">
                  {PAYMENT_STATUS_FA[order.paymentStatus] || order.paymentStatus}
                </p>
                <p className="text-xs text-[#B5945B]">
                  {ORDER_STATUS_FA[order.status] || order.status}
                </p>
              </div>
            </div>

            {/* Live Inventory Reservation Timer */}
            {order.paymentStatus === 'pending' && remainingMs !== null && (
              <div className="p-4 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#121110] text-[#B5945B] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold text-[#121110]">
                      {remainingMs > 0
                        ? 'مهلت باقی‌مانده برای رزرو امانت‌دارانه موجودی'
                        : 'بازه زمانی رزرو اولیه به پایان رسیده است'}
                    </p>
                    <p className="text-[#78716C] mt-0.5 tabular-nums">
                      اعتبار تا {formatJalaliDate(latestPayment?.expiresAt || order.latestPayment?.expiresAt, true)}
                    </p>
                  </div>
                </div>
                <div dir="ltr" className="text-lg sm:text-xl font-semibold text-[#121110] tabular-nums">
                  {formatCountdownFa(remainingMs)}
                </div>
              </div>
            )}

            {/* Selected Pieces Snapshot */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#78716C]">
                <Package className="w-3.5 h-3.5 text-[#B5945B]" />
                <span>اقلام ثبت‌شده در این مرسوله</span>
              </div>
              <div className="divide-y divide-[#E5DFD5] border border-[#E5DFD5] rounded-xl bg-[#FAF8F5]/50">
                {order.items.map((item) => (
                  <div key={item.id} className="p-3.5 sm:p-4 flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#F2EFE9] border border-[#E5DFD5] shrink-0">
                      <SafeImage src={item.imageUrlSnapshot} alt={item.productNameSnapshot} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-[#121110] truncate">
                        {item.productNameSnapshot}
                      </p>
                      <p className="text-[11px] text-[#78716C] truncate mt-0.5 tabular-nums">
                        {item.variantTitleSnapshot} · تعداد {toPersianDigits(item.quantity)}
                        {item.skuSnapshot ? ` · ${item.skuSnapshot}` : ''}
                      </p>
                    </div>
                    <div className="text-left shrink-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#121110] tabular-nums">
                        {formatToman(item.lineTotalToman)}
                      </p>
                      {item.unitOriginalPriceToman > item.unitFinalPriceToman && (
                        <p className="text-[11px] text-[#78716C] line-through tabular-nums">
                          {formatToman(item.unitOriginalPriceToman * item.quantity)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Delivery Destination & Carrier Summary */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#78716C]">
                <MapPin className="w-3.5 h-3.5 text-[#B5945B]" />
                <span>نشانی تحویل‌گیرنده</span>
              </div>
              <p className="text-sm font-semibold text-[#121110]">{order.recipientNameSnapshot}</p>
              <p className="text-xs text-[#78716C] leading-6">
                {order.provinceSnapshot}، {order.citySnapshot}
                {order.addressLineSnapshot ? ` — ${order.addressLineSnapshot}` : ''}
              </p>
              {(order.postalCodeSnapshot || order.recipientMobileSnapshot) && (
                <p className="text-[11px] text-[#78716C] tabular-nums">
                  {order.postalCodeSnapshot ? `کد پستی ${toPersianDigits(order.postalCodeSnapshot)}` : ''}
                  {order.postalCodeSnapshot && order.recipientMobileSnapshot ? ' · ' : ''}
                  {order.recipientMobileSnapshot ? toPersianDigits(order.recipientMobileSnapshot) : ''}
                </p>
              )}
            </div>

            <div className="space-y-2 sm:border-r sm:border-[#E5DFD5] sm:pr-6">
              <div className="flex items-center gap-2 text-xs font-medium text-[#78716C]">
                <Truck className="w-3.5 h-3.5 text-[#B5945B]" />
                <span>شیوه ارسال ({order.shippingCompany})</span>
              </div>
              <p className="text-sm font-semibold text-[#121110] tabular-nums">
                {order.shippingIsFree
                  ? 'ارسال رایگان مهمان آتلیه نوآره'
                  : order.shippingPaymentType === 'on_delivery'
                    ? 'پس‌کرایه تیپاکس در محل تحویل'
                    : 'پیش‌پرداخت آنلاین کرایه تیپاکس'}
              </p>
              <p className="text-xs text-[#78716C] leading-6 tabular-nums">
                {order.shippingIsFree
                  ? order.shippingCampaignTitleSnapshot || 'کد رهگیری مرسوله پس از تحویل به تیپاکس ثبت می‌شود.'
                  : order.shippingPaymentType === 'on_delivery'
                    ? `مبلغ ${formatToman(order.totalPayOnDeliveryToman)} هنگام تحویل بسته به نماینده تیپاکس پرداخت می‌شود.`
                    : `هزینه ارسال (${formatToman(order.shippingCostToman)}) در فاکتور آنلاین لحاظ شده است.`}
              </p>
            </div>
          </section>

          {/* Discreet Gateway Diagnostics & Payment Attempts Ledger */}
          <details className="group bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-hidden">
            <summary className="px-6 py-4 flex items-center justify-between cursor-pointer select-none text-xs font-medium text-[#78716C] hover:text-[#121110] transition-colors list-none">
              <span>سوابق تلاش‌های پرداخت و بررسی فنی وضعیت درگاه</span>
              <ChevronDown className="w-4 h-4 text-[#B5945B] transition-transform duration-200 group-open:rotate-180" />
            </summary>

            <div className="px-6 pb-6 pt-2 border-t border-[#E5DFD5] space-y-5">
              {order.paymentStatus === 'pending' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#78716C] leading-6">
                    برای راستی‌آزمایی آزادسازی خودکار موجودی رزروشده هنگام ناتمام ماندن تراکنش در درگاه بانکی، وضعیت‌های زیر قابل بررسی است:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('mark_failed')}
                      className="px-3.5 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-xs text-[#1C1917] hover:border-[#B5945B] transition-colors disabled:opacity-50"
                    >
                      شبیه‌سازی تراکنش ناموفق
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('mark_cancelled')}
                      className="px-3.5 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-xs text-[#1C1917] hover:border-[#B5945B] transition-colors disabled:opacity-50"
                    >
                      شبیه‌سازی انصراف از پرداخت
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('mark_expired')}
                      className="px-3.5 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-xs text-[#1C1917] hover:border-[#B5945B] transition-colors disabled:opacity-50"
                    >
                      شبیه‌سازی انقضای مهلت رزرو
                    </button>
                  </div>
                </div>
              )}

              {order.payments && order.payments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#121110]">
                    تلاش‌های ثبت‌شده ({toPersianDigits(order.payments.length)})
                  </p>
                  <div className="space-y-2">
                    {order.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs p-3 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl"
                      >
                        <span className="text-[#1C1917]">
                          <strong>{PAYMENT_STATUS_FA[p.status] || p.status}</strong>
                          {p.failureReason ? ` · ${p.failureReason}` : ''}
                        </span>
                        <span className="text-[#78716C] tabular-nums">
                          {formatJalaliDate(p.createdAt, true)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </details>
        </motion.div>

        {/* Left Column: Obsidian Settlement Desk */}
        <motion.aside
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-hidden lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto shadow-xs"
        >
          {/* Obsidian Header */}
          <div className="bg-[#121110] text-[#FAF8F5] px-6 py-4 flex items-center justify-between">
            <div>
              <p className="font-editorial text-xs tracking-[0.22em] text-[#B5945B]">
                NOIRÉ SETTLEMENT
              </p>
              <h2 className="text-base font-medium mt-0.5">خلاصه تسویه و پرداخت بانکی</h2>
            </div>
            <span className="text-xs text-[#D8C39E]">درگاه شاپرک</span>
          </div>

          <div className="p-6 space-y-5">
            {/* Totals Breakdown */}
            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="flex justify-between text-[#78716C]">
                <span>بهای اولیه کالاها</span>
                <span className="tabular-nums">{formatToman(order.subtotalOriginalToman)}</span>
              </div>
              {order.productDiscountTotalToman > 0 && (
                <div className="flex justify-between text-[#991B1B]">
                  <span>تخفیف مجموعه</span>
                  <span className="tabular-nums">
                    {formatToman(order.productDiscountTotalToman)} -
                  </span>
                </div>
              )}
              {order.couponDiscountToman > 0 && (
                <div className="flex justify-between text-[#991B1B]">
                  <span>
                    کد تخفیف{order.couponCodeSnapshot ? ` (${order.couponCodeSnapshot})` : ''}
                  </span>
                  <span className="tabular-nums">{formatToman(order.couponDiscountToman)} -</span>
                </div>
              )}
              <div className="flex justify-between text-[#78716C]">
                <span>ارسال {order.shippingCompany}</span>
                <span className="tabular-nums">
                  {order.shippingIsFree
                    ? 'رایگان'
                    : order.shippingPaymentType === 'on_delivery'
                      ? 'پرداخت در محل'
                      : formatToman(order.shippingCostToman)}
                </span>
              </div>

              <div className="pt-3.5 border-t border-[#E5DFD5] flex items-baseline justify-between">
                <span className="text-sm font-semibold text-[#121110]">مبلغ قابل پرداخت آنلاین</span>
                <span className="text-xl font-semibold text-[#121110] tabular-nums">
                  {formatToman(order.totalOnlinePayableToman)}
                </span>
              </div>

              {order.totalPayOnDeliveryToman > 0 && (
                <div className="flex justify-between text-xs text-[#78716C]">
                  <span>پس‌کرایه هنگام تحویل مرسوله</span>
                  <span className="tabular-nums">{formatToman(order.totalPayOnDeliveryToman)}</span>
                </div>
              )}
            </div>

            {/* Honest Boutique Gateway Readiness Notice */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5] space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#121110]">وضعیت اتصال به درگاه بانکی</span>
                <span className="text-[#B5945B] font-medium">در انتظار اتصال پذیرنده</span>
              </div>
              <p className="text-[11px] text-[#78716C] leading-6">
                در حال حاضر درگاه پرداخت بانکی متصل نشده است؛ هیچ سفارشی بدون تایید واقعی بانک به‌عنوان «پرداخت موفق» ثبت نمی‌شود و اصالت تراکنش به‌صورت مستقیم کنترل می‌گردد.
              </p>
            </div>

            {gatewayMessage && (
              <div className="p-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl text-xs text-[#92400E] flex items-start gap-2.5 leading-6">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{gatewayMessage}</span>
              </div>
            )}

            {/* Primary Actions */}
            <div className="space-y-2.5 pt-1">
              {order.paymentStatus === 'pending' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('initiate_gateway')}
                  className="w-full py-3.5 px-5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#1E1C1A] border border-[#121110] hover:border-[#B5945B]/70 active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4 text-[#B5945B]" />
                  <span>اتصال به درگاه پرداخت بانکی</span>
                </button>
              )}

              {canRetry && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('retry')}
                  className="w-full py-3.5 px-5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#1E1C1A] border border-[#121110] hover:border-[#B5945B]/70 active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4 text-[#B5945B]" />
                  <span>تلاش مجدد برای پرداخت (بدون ثبت سفارش تکراری)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('/account')}
                className="w-full py-3 px-5 bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917] rounded-xl text-xs sm:text-sm font-medium hover:bg-[#F2EFE9] transition-colors"
              >
                بازگشت به حساب کاربری و سوابق سفارش
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 text-[11px] text-[#78716C] pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B5945B]" />
              <span>تضمین اصالت کالا و حفاظت از موجودی رزروشده تا پایان مهلت</span>
            </div>
          </div>
        </motion.aside>
      </div>
    </div>
  );
}
