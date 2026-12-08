import React, { useEffect, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { apiFetch, ApiError } from '../../lib/api.ts';
import type { HomepageContent, StoreSettings } from '../../lib/types.ts';
import {
  formatJalaliDate,
  formatToman,
  toEnglishDigits,
  toPersianDigits,
  utcIsoToJalaliInputString,
} from '../../shared/jalali.ts';

export interface ShippingCampaignRecord {
  id: number;
  titleFa: string;
  minOrderToman: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export interface ShippingSettingsRecord {
  fixedFeeToman: number;
  freeShippingMinOrderToman: number;
  allowPrepaid: boolean;
  allowPayOnDelivery: boolean;
}

export interface CouponRecord {
  id: number;
  code: string;
  titleFa: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  maxDiscountToman: number | null;
  minOrderToman: number;
  allowWithProductDiscount: boolean;
  usageLimitTotal: number | null;
  usedCount: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export function AdminShippingCouponsSection({
  shippingSettings,
  campaigns,
  coupons,
  canWriteShipping,
  canWriteCoupons,
  onRefresh,
  notify,
}: {
  shippingSettings: ShippingSettingsRecord | null;
  campaigns: ShippingCampaignRecord[];
  coupons: CouponRecord[];
  canWriteShipping: boolean;
  canWriteCoupons: boolean;
  onRefresh: () => Promise<void>;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}) {
  const [shipForm, setShipForm] = useState<{
    fixedFeeToman: string;
    freeShippingMinOrderToman: string;
    allowPrepaid: boolean;
    allowPayOnDelivery: boolean;
  }>({
    fixedFeeToman: String(shippingSettings?.fixedFeeToman ?? 85000),
    freeShippingMinOrderToman: String(shippingSettings?.freeShippingMinOrderToman ?? 3500000),
    allowPrepaid: shippingSettings?.allowPrepaid ?? true,
    allowPayOnDelivery: shippingSettings?.allowPayOnDelivery ?? true,
  });
  const [savingShipping, setSavingShipping] = useState(false);
  const [shipFeedback, setShipFeedback] = useState<{
    text: string;
    tone: 'success' | 'error';
  } | null>(null);
  const [confirmDeleteCouponId, setConfirmDeleteCouponId] = useState<number | null>(null);

  useEffect(() => {
    if (shippingSettings) {
      setShipForm({
        fixedFeeToman: String(shippingSettings.fixedFeeToman),
        freeShippingMinOrderToman: String(shippingSettings.freeShippingMinOrderToman),
        allowPrepaid: shippingSettings.allowPrepaid,
        allowPayOnDelivery: shippingSettings.allowPayOnDelivery,
      });
    }
  }, [shippingSettings]);

  const todayJalali = utcIsoToJalaliInputString(new Date().toISOString()) || '1405-09-16';
  const nextMonthJalali =
    utcIsoToJalaliInputString(new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString()) ||
    '1405-10-16';

  const [campForm, setCampForm] = useState({
    titleFa: '',
    minOrderToman: 0,
    jalaliStart: todayJalali,
    jalaliEnd: nextMonthJalali,
  });

  const [couponForm, setCouponForm] = useState({
    code: '',
    titleFa: '',
    discountType: 'percent' as 'percent' | 'fixed',
    discountValue: 10,
    maxDiscountToman: 500000,
    minOrderToman: 1000000,
    allowWithProductDiscount: false,
    usageLimitTotal: 100,
    jalaliStart: todayJalali,
    jalaliEnd: nextMonthJalali,
  });

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setShipFeedback(null);
    const fee = Math.round(Number(toEnglishDigits(shipForm.fixedFeeToman).replace(/,/g, '').trim() || '0'));
    const freeMin = Math.round(
      Number(toEnglishDigits(shipForm.freeShippingMinOrderToman).replace(/,/g, '').trim() || '0')
    );

    if (!Number.isFinite(fee) || fee < 0 || !Number.isFinite(freeMin) || freeMin < 0) {
      const msg = 'مقادیر تعرفه و حداقل مبلغ ارسال رایگان باید اعداد صحیح نامنفی باشند.';
      setShipFeedback({ text: msg, tone: 'error' });
      notify(msg, 'error');
      return;
    }

    if (!shipForm.allowPrepaid && !shipForm.allowPayOnDelivery) {
      const msg = 'حداقل یکی از روش‌های پرداخت کرایه ارسال (آنلاین یا در محل) باید انتخاب شود.';
      setShipFeedback({ text: msg, tone: 'error' });
      notify(msg, 'error');
      return;
    }

    setSavingShipping(true);
    try {
      const res = await apiFetch<{ ok: boolean; settings?: ShippingSettingsRecord }>(
        '/api/admin/shipping/settings',
        {
          method: 'PATCH',
          body: JSON.stringify({
            fixedFeeToman: fee,
            freeShippingMinOrderToman: freeMin,
            allowPrepaid: shipForm.allowPrepaid,
            allowPayOnDelivery: shipForm.allowPayOnDelivery,
          }),
        }
      );
      if (res.settings) {
        setShipForm({
          fixedFeeToman: String(res.settings.fixedFeeToman),
          freeShippingMinOrderToman: String(res.settings.freeShippingMinOrderToman),
          allowPrepaid: res.settings.allowPrepaid,
          allowPayOnDelivery: res.settings.allowPayOnDelivery,
        });
      }
      setShipFeedback({ text: 'تنظیمات ارسال تیپاکس با موفقیت ثبت و ذخیره شد.', tone: 'success' });
      notify('تنظیمات ارسال تیپاکس ذخیره شد.', 'success');
      await onRefresh();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'ذخیره تنظیمات انجام نشد.';
      setShipFeedback({ text: msg, tone: 'error' });
      notify(msg, 'error');
    } finally {
      setSavingShipping(false);
    }
  };

  const handleAddCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/shipping/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          ...campForm,
          minOrderToman: Number(campForm.minOrderToman),
        }),
      });
      notify('کمپین ارسال رایگان ثبت شد.', 'success');
      setCampForm({ ...campForm, titleFa: '' });
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ثبت کمپین انجام نشد.', 'error');
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          ...couponForm,
          discountValue: Number(couponForm.discountValue),
          maxDiscountToman: Number(couponForm.maxDiscountToman) || null,
          minOrderToman: Number(couponForm.minOrderToman),
          usageLimitTotal: Number(couponForm.usageLimitTotal) || null,
        }),
      });
      notify('کد تخفیف جدید ایجاد شد.', 'success');
      setCouponForm({ ...couponForm, code: '', titleFa: '' });
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ایجاد کد تخفیف انجام نشد.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      {canWriteShipping && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveShipping}
            className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#121110]">تنظیمات ارسال تیپاکس (TIPAX)</h3>
              {shippingSettings && (
                <span className="text-[11px] text-[#78716C] tabular-nums">
                  تعرفه فعلی: {formatToman(shippingSettings.fixedFeeToman)}
                </span>
              )}
            </div>
            <div>
              <label className="block text-xs mb-1">تعرفه ثابت ارسال تیپاکس (تومان)</label>
              <input
                type="text"
                dir="ltr"
                inputMode="numeric"
                value={shipForm.fixedFeeToman}
                onChange={(e) => setShipForm({ ...shipForm, fixedFeeToman: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">حداقل سبد برای ارسال رایگان همیشگی (تومان · ۰ = غیرفعال)</label>
              <input
                type="text"
                dir="ltr"
                inputMode="numeric"
                value={shipForm.freeShippingMinOrderToman}
                onChange={(e) =>
                  setShipForm({ ...shipForm, freeShippingMinOrderToman: e.target.value })
                }
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shipForm.allowPrepaid}
                  onChange={(e) => setShipForm({ ...shipForm, allowPrepaid: e.target.checked })}
                />
                <span>پرداخت آنلاین کرایه ارسال</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shipForm.allowPayOnDelivery}
                  onChange={(e) =>
                    setShipForm({ ...shipForm, allowPayOnDelivery: e.target.checked })
                  }
                />
                <span>پرداخت کرایه ارسال در محل</span>
              </label>
            </div>

            {shipFeedback && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  shipFeedback.tone === 'success'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                    : 'bg-[#FFF5F5] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {shipFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={savingShipping}
              className="px-5 py-2 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium disabled:opacity-60"
            >
              {savingShipping ? 'در حال ثبت...' : 'ذخیره تنظیمات ارسال'}
            </button>
          </form>

          <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#121110]">
              زمان‌بندی ارسال رایگان (تاریخ شمسی · منطقه زمانی تهران)
            </h3>
            <form onSubmit={handleAddCampaign} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs mb-1">عنوان کمپین</label>
                <input
                  type="text"
                  required
                  value={campForm.titleFa}
                  onChange={(e) => setCampForm({ ...campForm, titleFa: e.target.value })}
                  placeholder="ارسال رایگان ویژه شب یلدا"
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">تاریخ شروع (شمسی YYYY-MM-DD)</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={campForm.jalaliStart}
                  onChange={(e) => setCampForm({ ...campForm, jalaliStart: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">تاریخ پایان (شمسی YYYY-MM-DD)</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={campForm.jalaliEnd}
                  onChange={(e) => setCampForm({ ...campForm, jalaliEnd: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
                />
              </div>
              <div className="sm:col-span-2 flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs mb-1">حداقل مبلغ سفارش (تومان، ۰ = بدون شرط)</label>
                  <input
                    type="number"
                    min={0}
                    value={campForm.minOrderToman}
                    onChange={(e) => setCampForm({ ...campForm, minOrderToman: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="h-[38px] px-4 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
                >
                  افزودن کمپین
                </button>
              </div>
            </form>

            <div className="space-y-2 pt-2 border-t border-[#E5DFD5] text-xs">
              {campaigns.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 bg-[#FAF8F5] rounded-lg">
                  <div>
                    <p className="font-medium text-[#121110]">{c.titleFa}</p>
                    <p className="text-[#78716C] mt-0.5">
                      از {formatJalaliDate(c.startsAt)} تا {formatJalaliDate(c.endsAt)} · حداقل:{' '}
                      {formatToman(c.minOrderToman)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/shipping/campaigns/${c.id}`, { method: 'DELETE' });
                      await onRefresh();
                    }}
                    className="text-[#991B1B] hover:underline"
                  >
                    حذف
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {canWriteCoupons && (
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-5">
          <h3 className="text-sm font-semibold text-[#121110]">مدیریت کدهای تخفیف</h3>
          <form onSubmit={handleAddCoupon} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs mb-1">کد تخفیف (انگلیسی)</label>
              <input
                type="text"
                dir="ltr"
                required
                value={couponForm.code}
                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                placeholder="WINTER15"
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">عنوان فارسی</label>
              <input
                type="text"
                required
                value={couponForm.titleFa}
                onChange={(e) => setCouponForm({ ...couponForm, titleFa: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">نوع تخفیف</label>
              <select
                value={couponForm.discountType}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, discountType: e.target.value as 'percent' | 'fixed' })
                }
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
              >
                <option value="percent">درصدی (٪)</option>
                <option value="fixed">مبلغ ثابت (تومان)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1">مقدار تخفیف</label>
              <input
                type="number"
                required
                min={1}
                value={couponForm.discountValue}
                onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">حداقل سبد (تومان)</label>
              <input
                type="number"
                min={0}
                value={couponForm.minOrderToman}
                onChange={(e) => setCouponForm({ ...couponForm, minOrderToman: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">شروع (شمسی)</label>
              <input
                type="text"
                dir="ltr"
                value={couponForm.jalaliStart}
                onChange={(e) => setCouponForm({ ...couponForm, jalaliStart: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">پایان (شمسی)</label>
              <input
                type="text"
                dir="ltr"
                value={couponForm.jalaliEnd}
                onChange={(e) => setCouponForm({ ...couponForm, jalaliEnd: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-5">
              <label className="flex items-center gap-1.5 text-[11px]">
                <input
                  type="checkbox"
                  checked={couponForm.allowWithProductDiscount}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, allowWithProductDiscount: e.target.checked })
                  }
                />
                <span>ترکیب با تخفیف کالا</span>
              </label>
              <button
                type="submit"
                className="px-4 py-2 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
              >
                ثبت کد
              </button>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#F2EFE9] border-b border-[#E5DFD5] text-[#78716C]">
                <tr>
                  <th className="py-2.5 px-3">کد</th>
                  <th className="py-2.5 px-3">عنوان</th>
                  <th className="py-2.5 px-3">مقدار</th>
                  <th className="py-2.5 px-3">بازه اعتبار</th>
                  <th className="py-2.5 px-3">ترکیب</th>
                  <th className="py-2.5 px-3">مصرف</th>
                  <th className="py-2.5 px-3">وضعیت و عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD5]">
                {coupons.map((cp) => {
                  const isExpired = Date.parse(cp.endsAt) < Date.now();
                  return (
                    <tr key={cp.id}>
                      <td dir="ltr" className="py-2.5 px-3 text-right font-semibold">
                        {cp.code}
                      </td>
                      <td className="py-2.5 px-3">{cp.titleFa}</td>
                      <td className="py-2.5 px-3 tabular-nums">
                        {cp.discountType === 'percent'
                          ? `${toPersianDigits(cp.discountValue)}٪`
                          : formatToman(cp.discountValue)}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-[#78716C]">
                        {formatJalaliDate(cp.startsAt)} تا {formatJalaliDate(cp.endsAt)}
                      </td>
                      <td className="py-2.5 px-3">{cp.allowWithProductDiscount ? 'مجاز' : 'غیرمجاز'}</td>
                      <td className="py-2.5 px-3 tabular-nums">{toPersianDigits(cp.usedCount)}</td>
                      <td className="py-2.5 px-3">
                        {confirmDeleteCouponId === cp.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/api/admin/coupons/${cp.id}`, {
                                    method: 'DELETE',
                                  });
                                  setConfirmDeleteCouponId(null);
                                  notify(`کد تخفیف ${cp.code} حذف شد.`, 'success');
                                  await onRefresh();
                                } catch (err) {
                                  notify(
                                    err instanceof ApiError ? err.message : 'حذف کد تخفیف ناموفق بود.',
                                    'error'
                                  );
                                }
                              }}
                              className="px-2.5 py-1 bg-[#991B1B] text-[#FFFFFF] rounded text-[11px]"
                            >
                              تایید حذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCouponId(null)}
                              className="px-2 py-1 border border-[#E5DFD5] rounded text-[11px]"
                            >
                              انصراف
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/api/admin/coupons/${cp.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ isActive: !cp.isActive }),
                                  });
                                  notify('وضعیت کد تخفیف تغییر کرد.', 'success');
                                  await onRefresh();
                                } catch (err) {
                                  notify(
                                    err instanceof ApiError ? err.message : 'تغییر وضعیت انجام نشد.',
                                    'error'
                                  );
                                }
                              }}
                              className="underline text-[#121110]"
                            >
                              {cp.isActive && !isExpired ? 'فعال (غیرفعال‌سازی)' : 'غیرفعال (فعال‌سازی)'}
                            </button>
                            {cp.isActive && !isExpired && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await apiFetch(`/api/admin/coupons/${cp.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ endNow: true }),
                                    });
                                    notify(`کد تخفیف ${cp.code} بلافاصله متوقف شد.`, 'success');
                                    await onRefresh();
                                  } catch (err) {
                                    notify(
                                      err instanceof ApiError ? err.message : 'توقف کد انجام نشد.',
                                      'error'
                                    );
                                  }
                                }}
                                className="px-2 py-0.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded text-[11px] text-[#78716C] hover:text-[#121110]"
                              >
                                پایان فوری
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCouponId(cp.id)}
                              className="text-[#991B1B] hover:underline inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminCmsSection({
  homepage,
  settings,
  onRefresh,
  notify,
}: {
  homepage: HomepageContent;
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}) {
  const [homeForm, setHomeForm] = useState(homepage);
  const [storeForm, setStoreForm] = useState(settings);

  const handleUpload = async (file: File, cb: (url: string) => void) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ url: string }>('/api/admin/uploads', {
        method: 'POST',
        body: fd,
      });
      cb(res.url);
      notify('تصویر بارگذاری شد.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'خطا در بارگذاری تصویر.', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await apiFetch('/api/admin/cms/homepage', {
            method: 'PATCH',
            body: JSON.stringify(homeForm),
          });
          notify('محتوای صفحه اصلی ذخیره شد.', 'success');
          await onRefresh();
        }}
        className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4"
      >
        <h3 className="text-sm font-semibold text-[#121110]">محتوای صفحه اصلی و بنرها</h3>
        <div>
          <label className="block text-xs mb-1">تیتر کوچک بالای هیرو</label>
          <input
            type="text"
            value={homeForm.heroKickerFa}
            onChange={(e) => setHomeForm({ ...homeForm, heroKickerFa: e.target.value })}
            className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs mb-1">تیتر اصلی صفحه</label>
          <input
            type="text"
            value={homeForm.heroTitleFa}
            onChange={(e) => setHomeForm({ ...homeForm, heroTitleFa: e.target.value })}
            className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs mb-1">توضیح هیرو</label>
          <textarea
            rows={2}
            value={homeForm.heroSubtitleFa}
            onChange={(e) => setHomeForm({ ...homeForm, heroSubtitleFa: e.target.value })}
            className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs mb-1">تصویر هیرو (مدل اصلی)</label>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={homeForm.heroImageUrl}
              onChange={(e) => setHomeForm({ ...homeForm, heroImageUrl: e.target.value })}
              className="flex-1 px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-left"
            />
            <label className="px-3 py-2 bg-[#F2EFE9] border border-[#E5DFD5] rounded-lg text-xs cursor-pointer flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" />
              <span>تغییر</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUpload(f, (url) => setHomeForm((h) => ({ ...h, heroImageUrl: url })));
                }}
              />
            </label>
          </div>
        </div>
        <div>
          <label className="block text-xs mb-1">متن نوار اعلانات بالا</label>
          <input
            type="text"
            value={homeForm.promoBannerTextFa}
            onChange={(e) => setHomeForm({ ...homeForm, promoBannerTextFa: e.target.value })}
            className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
          />
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={homeForm.promoBannerEnabled}
            onChange={(e) => setHomeForm({ ...homeForm, promoBannerEnabled: e.target.checked })}
          />
          <span>نمایش نوار اعلان بالای سایت</span>
        </label>
        <div>
          <label className="block text-xs mb-1">عنوان بخش داستان برند</label>
          <input
            type="text"
            value={homeForm.storyTitleFa}
            onChange={(e) => setHomeForm({ ...homeForm, storyTitleFa: e.target.value })}
            className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs mb-1">متن بخش داستان برند</label>
          <textarea
            rows={3}
            value={homeForm.storyBodyFa}
            onChange={(e) => setHomeForm({ ...homeForm, storyBodyFa: e.target.value })}
            className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
        >
          ذخیره محتوای صفحه اصلی
        </button>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await apiFetch('/api/admin/cms/store-settings', {
            method: 'PATCH',
            body: JSON.stringify({
              ...storeForm,
              reservationTtlMinutes: Number(storeForm.reservationTtlMinutes),
            }),
          });
          notify('تنظیمات عمومی فروشگاه ذخیره شد.', 'success');
          await onRefresh();
        }}
        className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4 h-fit"
      >
        <h3 className="text-sm font-semibold text-[#121110]">تنظیمات نام، لوگو و پشتیبانی فروشگاه</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs mb-1">نام لاتین برند</label>
            <input
              type="text"
              dir="ltr"
              value={storeForm.brandLatin}
              onChange={(e) => setStoreForm({ ...storeForm, brandLatin: e.target.value })}
              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs mb-1">نام فارسی برند</label>
            <input
              type="text"
              value={storeForm.brandPersian}
              onChange={(e) => setStoreForm({ ...storeForm, brandPersian: e.target.value })}
              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs mb-1">شعار و معرفی کوتاه</label>
          <input
            type="text"
            value={storeForm.taglineFa}
            onChange={(e) => setStoreForm({ ...storeForm, taglineFa: e.target.value })}
            className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs mb-1">آدرس لوگو (اختیاری)</label>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={storeForm.logoUrl}
              onChange={(e) => setStoreForm({ ...storeForm, logoUrl: e.target.value })}
              className="flex-1 px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-left"
            />
            <label className="px-3 py-2 bg-[#F2EFE9] border border-[#E5DFD5] rounded-lg text-xs cursor-pointer flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" />
              <span>آپلود</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUpload(f, (url) => setStoreForm((s) => ({ ...s, logoUrl: url })));
                }}
              />
            </label>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs mb-1">تلفن پشتیبانی</label>
            <input
              type="text"
              dir="ltr"
              value={storeForm.supportPhone}
              onChange={(e) => setStoreForm({ ...storeForm, supportPhone: e.target.value })}
              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs mb-1">مهلت رزرو موجودی (دقیقه)</label>
            <input
              type="number"
              min={5}
              max={120}
              value={storeForm.reservationTtlMinutes}
              onChange={(e) =>
                setStoreForm({ ...storeForm, reservationTtlMinutes: Number(e.target.value) })
              }
              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
        >
          ذخیره تنظیمات فروشگاه
        </button>
      </form>
    </div>
  );
}
