import React, { useState } from 'react';
import { apiFetch, ApiError } from '../../lib/api.ts';
import type { OrderRecord } from '../../lib/types.ts';
import { formatJalaliDate, formatToman, toPersianDigits } from '../../shared/jalali.ts';
import { ORDER_STATUS_FA, PAYMENT_STATUS_FA } from '../TrackOrderPage.tsx';

interface Props {
  orders: OrderRecord[];
  canUpdateOrders: boolean;
  canCancelOrders: boolean;
  onRefresh: () => Promise<void>;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function AdminOrdersSection({
  orders,
  canUpdateOrders,
  canCancelOrders,
  onRefresh,
  notify,
}: Props) {
  const [trackingDrafts, setTrackingDrafts] = useState<Record<number, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<number, string>>({});
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const handleSaveOrder = async (order: OrderRecord) => {
    if (!order.id) return;
    try {
      await apiFetch(`/api/admin/orders/${order.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: statusDrafts[order.id] ?? order.status,
          tipaxTrackingCode:
            trackingDrafts[order.id] !== undefined
              ? trackingDrafts[order.id]
              : order.tipaxTrackingCode,
          shippingAdminNote:
            noteDrafts[order.id] !== undefined ? noteDrafts[order.id] : order.shippingAdminNote,
        }),
      });
      notify('اطلاعات سفارش و تیپاکس ذخیره شد.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'به‌روزرسانی سفارش انجام نشد.', 'error');
    }
  };

  const handleCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget?.id) return;
    try {
      await apiFetch(`/api/admin/orders/${cancelTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'cancelled',
          cancellationReason: cancelReason,
        }),
      });
      notify('سفارش لغو و موجودی مربوطه آزاد شد.', 'success');
      setCancelTarget(null);
      setCancelReason('');
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'لغو سفارش انجام نشد.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {cancelTarget && (
        <form
          onSubmit={handleCancelOrder}
          className="bg-[#FFF5F5] border border-[#FECACA] rounded-2xl p-5 space-y-3"
        >
          <p className="text-sm font-semibold text-[#991B1B]">
            لغو سفارش <span dir="ltr">{cancelTarget.orderNumber}</span>
          </p>
          <input
            type="text"
            required
            minLength={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="دلیل لغو سفارش را وارد کنید (اجباری)..."
            className="w-full px-3 py-2 bg-[#FFFFFF] border border-[#FECACA] rounded-lg text-sm"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="px-4 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg text-xs"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-[#991B1B] text-[#FFFFFF] rounded-lg text-xs font-medium"
            >
              تایید لغو و آزادسازی موجودی
            </button>
          </div>
        </form>
      )}

      {orders.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-10 text-center text-sm text-[#78716C]">
          هنوز سفارشی در سیستم ثبت نشده است.
        </div>
      ) : (
        orders.map((o) => {
          const oid = o.id!;
          return (
            <div
              key={oid}
              className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-5 space-y-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DFD5]">
                <div>
                  <span dir="ltr" className="text-sm font-semibold text-[#121110] tabular-nums">
                    {o.orderNumber}
                  </span>
                  <span className="text-[#78716C] mr-3">
                    {formatJalaliDate(o.createdAt, true)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span>وضعیت: {ORDER_STATUS_FA[o.status] || o.status}</span>
                  <span>·</span>
                  <span>پرداخت: {PAYMENT_STATUS_FA[o.paymentStatus] || o.paymentStatus}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 text-[#1C1917]">
                  <p>
                    <strong>مشتری:</strong> {o.customerNameSnapshot} ·{' '}
                    <span dir="ltr" className="tabular-nums">
                      {o.customerMobileSnapshot}
                    </span>
                  </p>
                  <p>
                    <strong>گیرنده:</strong> {o.recipientNameSnapshot} ·{' '}
                    {o.provinceSnapshot}، {o.citySnapshot} — {o.addressLineSnapshot}
                  </p>
                  <p className="tabular-nums">
                    <strong>کد پستی:</strong> <span dir="ltr">{o.postalCodeSnapshot}</span>
                  </p>
                </div>

                <div className="space-y-1 tabular-nums">
                  <p>
                    <strong>مبلغ آنلاین:</strong> {formatToman(o.totalOnlinePayableToman)}
                  </p>
                  <p>
                    <strong>ارسال ({o.shippingCompany}):</strong>{' '}
                    {o.shippingIsFree
                      ? 'رایگان'
                      : `${formatToman(o.shippingCostToman)} (${
                          o.shippingPaymentType === 'prepaid' ? 'پیش‌پرداخت' : 'در محل'
                        })`}
                  </p>
                  {o.couponCodeSnapshot && (
                    <p>
                      <strong>کد تخفیف:</strong> {o.couponCodeSnapshot} (
                      {formatToman(o.couponDiscountToman)})
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-[#FAF8F5] rounded-xl p-3 space-y-1">
                {o.items.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>
                      {item.productNameSnapshot} ({item.variantTitleSnapshot}) ×{' '}
                      {toPersianDigits(item.quantity)}
                    </span>
                    <span className="tabular-nums">{formatToman(item.lineTotalToman)}</span>
                  </div>
                ))}
              </div>

              {o.status !== 'cancelled' && (canUpdateOrders || canCancelOrders) && (
                <div className="pt-2 border-t border-[#E5DFD5] flex flex-wrap items-end gap-3">
                  {canUpdateOrders && (
                    <>
                      <div>
                        <label className="block text-[11px] text-[#78716C] mb-1">وضعیت سفارش</label>
                        <select
                          value={statusDrafts[oid] ?? o.status}
                          onChange={(e) =>
                            setStatusDrafts({ ...statusDrafts, [oid]: e.target.value })
                          }
                          className="px-2.5 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs"
                        >
                          <option value="pending_payment">در انتظار پرداخت</option>
                          <option value="paid_processing">تاییدشده / در حال آماده‌سازی</option>
                          <option value="shipped">ارسال‌شده با تیپاکس</option>
                          <option value="delivered">تحویل‌شده</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#78716C] mb-1">
                          کد رهگیری واقعی تیپاکس
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={trackingDrafts[oid] ?? o.tipaxTrackingCode ?? ''}
                          onChange={(e) =>
                            setTrackingDrafts({ ...trackingDrafts, [oid]: e.target.value })
                          }
                          placeholder="TPX-..."
                          className="px-2.5 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-left tabular-nums"
                        />
                      </div>

                      <div className="flex-1 min-w-[180px]">
                        <label className="block text-[11px] text-[#78716C] mb-1">
                          یادداشت ارسال برای مشتری
                        </label>
                        <input
                          type="text"
                          value={noteDrafts[oid] ?? o.shippingAdminNote ?? ''}
                          onChange={(e) =>
                            setNoteDrafts({ ...noteDrafts, [oid]: e.target.value })
                          }
                          placeholder="تحویل به شعبه تیپاکس..."
                          className="w-full px-2.5 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSaveOrder(o)}
                        className="px-4 py-1.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
                      >
                        ذخیره
                      </button>
                    </>
                  )}

                  {canCancelOrders && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelTarget(o);
                        setCancelReason('');
                      }}
                      className="px-3.5 py-1.5 border border-[#FECACA] text-[#991B1B] rounded-lg text-xs hover:bg-[#FFF5F5]"
                    >
                      لغو سفارش
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
