import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  Lock,
  LogOut,
  MapPin,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SafeImage } from '../components/SafeImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, ApiError } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { CustomerAddress, OrderRecord } from '../lib/types.ts';
import { getCitiesForProvince, IRAN_PROVINCES } from '../shared/iranLocations.ts';
import { formatJalaliDate, formatToman, toPersianDigits } from '../shared/jalali.ts';
import { ORDER_STATUS_FA, PAYMENT_STATUS_FA } from './TrackOrderPage.tsx';

export function AccountPage() {
  useSeo({
    title: 'حساب کاربری و سفارش‌ها | فروشگاه نوآره',
    description: 'مشاهده سابقه سفارش‌ها و مدیریت آدرس‌های ارسال در حساب کاربری نوآره.',
    canonicalPath: '/account',
    robots: 'noindex, nofollow',
  });

  const { customer, setAuthModalOpen, logoutCustomer, navigate, notify } = useStore();
  const [tab, setTab] = useState<'orders' | 'addresses'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [customCityMode, setCustomCityMode] = useState(false);
  const [form, setForm] = useState({
    title: 'منزل',
    recipientName: '',
    recipientMobile: '',
    province: 'تهران',
    city: 'تهران',
    addressLine: '',
    postalCode: '',
    isDefault: false,
  });

  const loadData = useCallback(async () => {
    if (!customer) return;
    try {
      const [ordRes, addrRes] = await Promise.all([
        apiFetch<{ orders: OrderRecord[] }>('/api/customer/orders'),
        apiFetch<{ addresses: CustomerAddress[] }>('/api/customer/addresses'),
      ]);
      setOrders(ordRes.orders);
      setAddresses(addrRes.addresses);
    } catch {
      // ignore
    }
  }, [customer]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
          <h1 className="text-xl font-semibold text-[#121110]">پروفایل مشتریان آتلیه نوآره</h1>
          <p className="text-sm text-[#78716C] leading-7">
            برای مشاهده سوابق مرسوله‌ها، مدیریت دفترچه نشانی و پیگیری پرداخت‌ها وارد حساب کاربری خود شوید.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-7 py-3 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#292524] transition-colors"
          >
            ورود / ثبت‌نام
          </button>
        </motion.div>
      </div>
    );
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/customer/addresses/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        notify('نشانی با موفقیت ویرایش شد.', 'success');
      } else {
        await apiFetch('/api/customer/addresses', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('نشانی جدید ذخیره شد.', 'success');
      }
      setShowForm(false);
      setEditingId(null);
      await loadData();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ذخیره نشانی انجام نشد.', 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/api/customer/addresses/${id}`, { method: 'DELETE' });
      notify('نشانی حذف شد.', 'neutral');
      await loadData();
    } catch {
      notify('حذف نشانی انجام نشد.', 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12 space-y-8">
      {/* Editorial Client Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="pb-6 border-b border-[#E5DFD5] flex flex-wrap items-end justify-between gap-5"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#121110] text-[#B5945B] border border-[#B5945B]/45 flex items-center justify-center font-semibold text-lg shrink-0">
            {customer.fullName.trim().charAt(0)}
          </div>
          <div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#121110]">
                {customer.fullName}
              </h1>
              <span className="font-editorial text-xs tracking-[0.22em] text-[#B5945B] uppercase">
                CLIENT FOLIO
              </span>
            </div>
            <p dir="ltr" className="text-xs text-[#78716C] tabular-nums mt-1 text-right">
              {toPersianDigits(customer.mobile)}
              {customer.email ? ` · ${customer.email}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logoutCustomer}
          className="px-4 py-2.5 bg-[#FFFFFF] border border-[#E5DFD5] hover:border-[#121110] rounded-xl text-xs font-medium text-[#1C1917] flex items-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4 text-[#78716C]" />
          <span>خروج از حساب</span>
        </button>
      </motion.div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-[#F2EFE9] border border-[#E5DFD5] rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-all ${
              tab === 'orders'
                ? 'bg-[#121110] text-[#FAF8F5] shadow-xs'
                : 'text-[#1C1917] hover:bg-[#FAF8F5]/70'
            }`}
          >
            <Package className="w-3.5 h-3.5 text-[#B5945B]" />
            <span>سفارش‌های من ({toPersianDigits(orders.length)})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('addresses')}
            className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-all ${
              tab === 'addresses'
                ? 'bg-[#121110] text-[#FAF8F5] shadow-xs'
                : 'text-[#1C1917] hover:bg-[#FAF8F5]/70'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-[#B5945B]" />
            <span>دفترچه نشانی‌ها ({toPersianDigits(addresses.length)})</span>
          </button>
        </div>

        {tab === 'addresses' && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setCustomCityMode(false);
              setForm({
                title: 'منزل',
                recipientName: customer.fullName,
                recipientMobile: customer.mobile,
                province: 'تهران',
                city: 'تهران',
                addressLine: '',
                postalCode: '',
                isDefault: addresses.length === 0,
              });
              setShowForm(true);
            }}
            className="px-4 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-xl text-xs font-medium flex items-center gap-1.5 hover:bg-[#292524] transition-colors"
          >
            <Plus className="w-4 h-4 text-[#B5945B]" />
            <span>افزودن نشانی جدید</span>
          </button>
        )}
      </div>

      {tab === 'orders' ? (
        <div className="space-y-5">
          {orders.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-12 text-center space-y-4">
              <p className="text-base font-medium text-[#121110]">هنوز سفارشی ثبت نکرده‌اید</p>
              <p className="text-xs text-[#78716C]">
                پس از انتخاب اکسسوری‌های دلخواه و ثبت سفارش، سوابق مرسوله‌های شما در این بخش نگهداری می‌شود.
              </p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-6 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-xl text-xs font-medium"
              >
                مشاهده فروشگاه
              </button>
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.orderNumber}
                className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-hidden shadow-xs"
              >
                <div className="px-6 py-4 bg-[#FAF8F5] border-b border-[#E5DFD5] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p dir="ltr" className="text-sm sm:text-base font-semibold text-[#121110] tabular-nums text-right">
                      {ord.orderNumber}
                    </p>
                    <p className="text-xs text-[#78716C] mt-0.5 tabular-nums">
                      {formatJalaliDate(ord.createdAt, true)}
                    </p>
                  </div>
                  <div className="text-right sm:text-left text-xs space-y-0.5">
                    <p className="font-semibold text-[#121110]">
                      {ORDER_STATUS_FA[ord.status] || ord.status}
                    </p>
                    <p className="text-[#B5945B]">
                      {PAYMENT_STATUS_FA[ord.paymentStatus] || ord.paymentStatus}
                    </p>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  <div className="divide-y divide-[#E5DFD5] border border-[#E5DFD5] rounded-xl bg-[#FAF8F5]/40">
                    {ord.items.map((item) => (
                      <div key={item.id} className="p-3.5 flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F2EFE9] border border-[#E5DFD5] shrink-0">
                          <SafeImage src={item.imageUrlSnapshot} alt={item.productNameSnapshot} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-[#121110] truncate">
                            {item.productNameSnapshot}
                          </p>
                          <p className="text-[11px] text-[#78716C] mt-0.5 tabular-nums">
                            {item.variantTitleSnapshot} · تعداد {toPersianDigits(item.quantity)}
                          </p>
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[#121110] tabular-nums shrink-0">
                          {formatToman(item.lineTotalToman)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-[#121110] tabular-nums">
                      مبلغ فاکتور آنلاین: {formatToman(ord.totalOnlinePayableToman)}
                      {ord.tipaxTrackingCode && (
                        <span className="mr-3 text-xs font-normal text-[#78716C]">
                          · کد رهگیری تیپاکس: <span dir="ltr">{ord.tipaxTrackingCode}</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/payment/${ord.orderNumber}`)}
                      className="px-4 py-2 bg-[#121110] text-[#FAF8F5] rounded-xl text-xs font-medium hover:bg-[#292524] transition-colors flex items-center gap-1.5"
                    >
                      <span>
                        {ord.status === 'pending_payment'
                          ? 'ادامه تسویه و پرداخت'
                          : 'مشاهده پرونده سفارش'}
                      </span>
                      <ArrowLeft className="w-3.5 h-3.5 text-[#B5945B]" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {showForm && (
            <form
              onSubmit={handleSaveAddress}
              className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs text-[#78716C] mb-1.5">عنوان نشانی</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#78716C] mb-1.5">نام تحویل‌گیرنده</label>
                <input
                  type="text"
                  required
                  value={form.recipientName}
                  onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#78716C] mb-1.5">شماره موبایل گیرنده</label>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={form.recipientMobile}
                  onChange={(e) => setForm({ ...form, recipientMobile: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm text-left tabular-nums focus:outline-none focus:border-[#121110]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#78716C] mb-1.5">کد پستی ۱۰ رقمی</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm text-left tabular-nums focus:outline-none focus:border-[#121110]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#78716C] mb-1.5">استان</label>
                <select
                  required
                  value={form.province}
                  onChange={(e) => {
                    const nextProvince = e.target.value;
                    const nextCities = getCitiesForProvince(nextProvince);
                    setCustomCityMode(false);
                    setForm({
                      ...form,
                      province: nextProvince,
                      city: nextCities[0] || '',
                    });
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110]"
                >
                  {IRAN_PROVINCES.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#78716C] mb-1.5">شهر</label>
                {customCityMode ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="نام شهر"
                      className="flex-1 px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const list = getCitiesForProvince(form.province);
                        setCustomCityMode(false);
                        setForm({ ...form, city: list[0] || '' });
                      }}
                      className="px-3 py-2 bg-[#F2EFE9] border border-[#E5DFD5] rounded-xl text-xs"
                    >
                      لیست
                    </button>
                  </div>
                ) : (
                  <select
                    required
                    value={form.city}
                    onChange={(e) => {
                      if (e.target.value === '__OTHER__') {
                        setCustomCityMode(true);
                        setForm({ ...form, city: '' });
                      } else {
                        setForm({ ...form, city: e.target.value });
                      }
                    }}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110]"
                  >
                    {getCitiesForProvince(form.province).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__OTHER__">سایر شهرها (وارد کردن دستی)</option>
                  </select>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#78716C] mb-1.5">نشانی دقیق پستی</label>
                <textarea
                  rows={2}
                  required
                  value={form.addressLine}
                  onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110]"
                />
              </div>
              <label className="sm:col-span-2 flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  className="accent-[#121110]"
                />
                <span>انتخاب به‌عنوان نشانی پیش‌فرض مرسوله‌ها</span>
              </label>
              <div className="sm:col-span-2 flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 border border-[#E5DFD5] rounded-xl text-xs text-[#1C1917]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#121110] text-[#FAF8F5] rounded-xl text-xs font-medium"
                >
                  ذخیره نشانی
                </button>
              </div>
            </form>
          )}

          {addresses.length === 0 && !showForm ? (
            <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-10 text-center text-sm text-[#78716C]">
              هنوز نشانی‌ای در دفترچه شما ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#121110]">
                        {addr.title}
                        {addr.isDefault && (
                          <span className="text-xs font-medium text-[#B5945B] mr-1.5">· پیش‌فرض</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        aria-label="حذف نشانی"
                        className="p-1.5 text-[#78716C] hover:text-[#991B1B] rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs font-medium text-[#1C1917]">{addr.recipientName}</p>
                    <p className="text-xs text-[#78716C] leading-5">
                      {addr.province}، {addr.city} — {addr.addressLine}
                    </p>
                    <p className="text-[11px] text-[#78716C] tabular-nums">
                      کد پستی <span dir="ltr">{toPersianDigits(addr.postalCode)}</span> ·{' '}
                      <span dir="ltr">{toPersianDigits(addr.recipientMobile)}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const knownCities = getCitiesForProvince(addr.province);
                      setCustomCityMode(knownCities.length > 0 && !knownCities.includes(addr.city));
                      setEditingId(addr.id);
                      setForm({
                        title: addr.title,
                        recipientName: addr.recipientName,
                        recipientMobile: addr.recipientMobile,
                        province: addr.province,
                        city: addr.city,
                        addressLine: addr.addressLine,
                        postalCode: addr.postalCode,
                        isDefault: addr.isDefault,
                      });
                      setShowForm(true);
                    }}
                    className="self-start inline-flex items-center gap-1 text-xs font-medium text-[#121110] hover:text-[#B5945B] transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>ویرایش نشانی</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
