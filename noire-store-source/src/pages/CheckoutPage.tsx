import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Gift,
  Lock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SafeImage } from '../components/SafeImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, ApiError } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { CartSummary, CustomerAddress } from '../lib/types.ts';
import { getCitiesForProvince, IRAN_PROVINCES } from '../shared/iranLocations.ts';
import {
  formatToman,
  isValidIranMobile,
  isValidPostalCode,
  normalizeIranMobile,
  normalizePostalCode,
  toPersianDigits,
} from '../shared/jalali.ts';

export function CheckoutPage() {
  useSeo({
    title: 'تکمیل آدرس و ثبت نهایی سفارش | نوآره',
    description: 'انتخاب آدرس ارسال تیپاکس، اعمال کد تخفیف و ثبت سفارش در فروشگاه نوآره.',
    canonicalPath: '/checkout',
    robots: 'noindex, nofollow',
  });

  const {
    customer,
    setAuthModalOpen,
    cart,
    refreshCart,
    navigate,
    notify,
  } = useStore();

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new');
  const [newAddress, setNewAddress] = useState({
    title: 'منزل',
    recipientName: '',
    recipientMobile: '',
    province: 'تهران',
    city: 'تهران',
    addressLine: '',
    postalCode: '',
  });
  const [customCityMode, setCustomCityMode] = useState(false);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [shippingPaymentType, setShippingPaymentType] = useState<'prepaid' | 'on_delivery'>('prepaid');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [previewSummary, setPreviewSummary] = useState<CartSummary | null>(null);
  const [couponError, setCouponError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const idempotencyKey = useMemo(
    () => `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
    []
  );

  useEffect(() => {
    if (!customer) return;
    apiFetch<{ addresses: CustomerAddress[] }>('/api/customer/addresses')
      .then((res) => {
        setAddresses(res.addresses);
        const def = res.addresses.find((a) => a.isDefault) || res.addresses[0];
        if (def) setSelectedAddressId(def.id);
      })
      .catch(() => {});
  }, [customer]);

  useEffect(() => {
    if (customer && !newAddress.recipientName) {
      setNewAddress((prev) => ({
        ...prev,
        recipientName: customer.fullName,
        recipientMobile: customer.mobile,
      }));
    }
  }, [customer, newAddress.recipientName]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (appliedCoupon) params.set('coupon', appliedCoupon);
    params.set('shippingPaymentType', shippingPaymentType);
    apiFetch<CartSummary>(`/api/store/cart?${params.toString()}`)
      .then((data) => {
        setPreviewSummary(data);
        if (!data.shipping.isFreeShipping) {
          if (shippingPaymentType === 'prepaid' && !data.shipping.allowPrepaid && data.shipping.allowPayOnDelivery) {
            setShippingPaymentType('on_delivery');
          } else if (shippingPaymentType === 'on_delivery' && !data.shipping.allowPayOnDelivery && data.shipping.allowPrepaid) {
            setShippingPaymentType('prepaid');
          }
        }
      })
      .catch(() => {});
  }, [cart, appliedCoupon, shippingPaymentType]);

  const activeSummary = previewSummary || cart;
  const lines = activeSummary?.lines || [];
  const totalQty = lines.reduce((sum, l) => sum + l.quantity, 0);

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) {
      setAppliedCoupon('');
      return;
    }
    try {
      const res = await apiFetch<{ summary: CartSummary }>('/api/store/coupons/preview', {
        method: 'POST',
        body: JSON.stringify({
          code: couponInput.trim(),
          shippingPaymentType,
        }),
      });
      setAppliedCoupon(couponInput.trim().toUpperCase());
      setPreviewSummary(res.summary);
      notify('کد تخفیف با موفقیت اعمال شد.', 'success');
    } catch (err) {
      setAppliedCoupon('');
      setCouponError(err instanceof ApiError ? err.message : 'کد تخفیف معتبر نیست.');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');

    let normalizedNewAddress = newAddress;
    if (selectedAddressId === 'new') {
      const cleanMobile = normalizeIranMobile(newAddress.recipientMobile);
      const cleanPostal = normalizePostalCode(newAddress.postalCode);
      if (!isValidIranMobile(cleanMobile)) {
        setCheckoutError('شماره موبایل گیرنده معتبر نیست (باید با 09 شروع شود و ۱۱ رقم باشد).');
        return;
      }
      if (!isValidPostalCode(cleanPostal)) {
        setCheckoutError('کد پستی باید دقیقاً ۱۰ رقم باشد.');
        return;
      }
      if (newAddress.addressLine.trim().length < 4) {
        setCheckoutError('لطفاً نشانی دقیق پستی را کامل‌تر وارد کنید.');
        return;
      }
      normalizedNewAddress = {
        ...newAddress,
        title: newAddress.title.trim() || 'منزل',
        recipientName: newAddress.recipientName.trim(),
        recipientMobile: cleanMobile,
        province: newAddress.province.trim(),
        city: newAddress.city.trim(),
        addressLine: newAddress.addressLine.trim(),
        postalCode: cleanPostal,
      };
    }

    setSubmitting(true);
    try {
      const payload = {
        ...(selectedAddressId !== 'new'
          ? { addressId: selectedAddressId }
          : { newAddress: normalizedNewAddress, saveNewAddress }),
        shippingPaymentType,
        ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
        idempotencyKey,
      };

      const res = await apiFetch<{ orderNumber: string }>('/api/customer/checkout', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      notify('سفارش شما ثبت شد. به صفحه آماده‌سازی پرداخت هدایت می‌شوید.', 'success');
      void refreshCart().catch(() => {});
      navigate(`/payment/${res.orderNumber}`);
    } catch (err) {
      setCheckoutError(
        err instanceof ApiError
          ? err.message
          : 'خطا در ارتباط با سرور هنگام ثبت نهایی سفارش. لطفاً مجدداً تلاش کنید.'
      );
    } finally {
      setSubmitting(false);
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
          <h1 className="text-xl font-semibold text-[#121110]">
            ورود پیش از نهایی‌سازی مرسوله
          </h1>
          <p className="text-sm text-[#78716C] leading-7">
            تمامی اقلام سبد انتخابی شما محفوظ است. برای ثبت نشانی تحویل و دریافت کد رهگیری تیپاکس، با شماره موبایل خود وارد شوید.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-7 py-3 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#292524] transition-colors"
          >
            ورود یا عضویت سریع
          </button>
        </motion.div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 pt-16 text-center">
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-8 sm:p-10 space-y-4">
          <h1 className="text-xl font-semibold text-[#121110]">سبد انتخابی شما خالی است</h1>
          <p className="text-sm text-[#78716C]">
            ابتدا اکسسوری‌های دلخواه خود را از کالکشن نوآره برگزینید.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium"
          >
            بازگشت به فروشگاه
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-8">
      {/* Editorial Atelier Top Strip */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-8 pb-6 border-b border-[#E5DFD5] flex flex-col md:flex-row md:items-end justify-between gap-5"
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-1.5 text-xs text-[#78716C] hover:text-[#121110] transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>بازگشت به گالری محصولات</span>
          </button>
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#121110]">
              تنظیم مرسوله و نشانی تحویل
            </h1>
            <span className="font-editorial text-xs tracking-[0.22em] text-[#B5945B] uppercase">
              ATELIER DISPATCH
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#78716C]">
            هر سفارش پس از کنترل کیفیت نهایی، در جعبه اختصاصی نوآره بسته‌بندی و با تیپاکس ارسال می‌شود.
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
          <span className="flex items-center gap-1.5 font-semibold text-[#121110]">
            <span className="w-5 h-5 rounded-full bg-[#121110] text-[#FAF8F5] flex items-center justify-center tabular-nums text-[11px]">
              ۲
            </span>
            <span>نشانی و ارسال</span>
          </span>
          <span className="w-6 h-px bg-[#E5DFD5]" />
          <span className="flex items-center gap-1.5 text-[#78716C]">
            <span className="w-5 h-5 rounded-full bg-[#FAF8F5] border border-[#E5DFD5] flex items-center justify-center tabular-nums text-[11px]">
              ۳
            </span>
            <span>پرداخت بانکی</span>
          </span>
        </div>
      </motion.div>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Column: Address & Shipping Experience */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="lg:col-span-7 space-y-6"
        >
          {/* Delivery Destination */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5DFD5]">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#B5945B]" />
                <h2 className="text-base font-semibold text-[#121110]">گیرنده و نشانی تحویل</h2>
              </div>
              <span className="text-[11px] text-[#78716C]">
                {addresses.length > 0 ? 'انتخاب از دفترچه نشانی یا ثبت جدید' : 'ثبت نشانی تحویل'}
              </span>
            </div>

            {addresses.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => {
                  const selected = selectedAddressId === addr.id;
                  return (
                    <label
                      key={addr.id}
                      className={`relative flex flex-col justify-between gap-2 p-4 rounded-xl border cursor-pointer transition-all duration-200 ${
                        selected
                          ? 'border-[#121110] bg-[#FAF8F5] shadow-xs'
                          : 'border-[#E5DFD5] bg-[#FFFFFF] hover:border-[#B5945B]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="addressSelection"
                            checked={selected}
                            onChange={() => setSelectedAddressId(addr.id)}
                            className="accent-[#121110]"
                          />
                          <span className="text-sm font-semibold text-[#121110]">{addr.title}</span>
                        </div>
                        {addr.isDefault && (
                          <span className="text-[10px] text-[#B5945B] font-medium">پیش‌فرض</span>
                        )}
                      </div>

                      <div className="pr-5 space-y-1">
                        <p className="text-xs font-medium text-[#1C1917]">{addr.recipientName}</p>
                        <p className="text-xs text-[#78716C] leading-5">
                          {addr.province}، {addr.city} — {addr.addressLine}
                        </p>
                        <p className="text-[11px] text-[#78716C] tabular-nums pt-0.5">
                          کد پستی <span dir="ltr">{toPersianDigits(addr.postalCode)}</span> ·{' '}
                          <span dir="ltr">{toPersianDigits(addr.recipientMobile)}</span>
                        </p>
                      </div>
                    </label>
                  );
                })}

                <label
                  className={`flex items-center justify-center gap-2.5 p-4 rounded-xl border border-dashed cursor-pointer transition-all duration-200 ${
                    selectedAddressId === 'new'
                      ? 'border-[#121110] bg-[#FAF8F5]'
                      : 'border-[#D6CFC3] hover:border-[#B5945B]'
                  }`}
                >
                  <input
                    type="radio"
                    name="addressSelection"
                    checked={selectedAddressId === 'new'}
                    onChange={() => setSelectedAddressId('new')}
                    className="accent-[#121110]"
                  />
                  <span className="text-xs font-medium text-[#121110]">
                    ارسال به نشانی جدید
                  </span>
                </label>
              </div>
            )}

            {selectedAddressId === 'new' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs text-[#78716C] mb-1.5">عنوان نشانی</label>
                  <input
                    type="text"
                    required
                    value={newAddress.title}
                    onChange={(e) => setNewAddress({ ...newAddress, title: e.target.value })}
                    placeholder="منزل، محل کار یا..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#78716C] mb-1.5">نام و نام خانوادگی تحویل‌گیرنده</label>
                  <input
                    type="text"
                    required
                    value={newAddress.recipientName}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, recipientName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#78716C] mb-1.5">شماره تماس هماهنگی تیپاکس</label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={newAddress.recipientMobile}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, recipientMobile: e.target.value })
                    }
                    placeholder="09123456789"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm text-left tabular-nums focus:outline-none focus:border-[#121110] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#78716C] mb-1.5">کد پستی ۱۰ رقمی</label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={newAddress.postalCode}
                    onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                    placeholder="0123456789"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm text-left tabular-nums focus:outline-none focus:border-[#121110] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#78716C] mb-1.5">استان</label>
                  <select
                    required
                    value={newAddress.province}
                    onChange={(e) => {
                      const nextProvince = e.target.value;
                      const nextCities = getCitiesForProvince(nextProvince);
                      setCustomCityMode(false);
                      setNewAddress({
                        ...newAddress,
                        province: nextProvince,
                        city: nextCities[0] || '',
                      });
                    }}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110] transition-colors"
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
                        value={newAddress.city}
                        onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                        placeholder="نام شهر را وارد کنید"
                        className="flex-1 px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const list = getCitiesForProvince(newAddress.province);
                          setCustomCityMode(false);
                          setNewAddress({ ...newAddress, city: list[0] || '' });
                        }}
                        className="px-3 py-2 bg-[#F2EFE9] border border-[#E5DFD5] rounded-xl text-xs text-[#1C1917] shrink-0"
                      >
                        لیست
                      </button>
                    </div>
                  ) : (
                    <select
                      required
                      value={newAddress.city}
                      onChange={(e) => {
                        if (e.target.value === '__OTHER__') {
                          setCustomCityMode(true);
                          setNewAddress({ ...newAddress, city: '' });
                        } else {
                          setNewAddress({ ...newAddress, city: e.target.value });
                        }
                      }}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110] transition-colors"
                    >
                      {getCitiesForProvince(newAddress.province).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__OTHER__">سایر شهرها (وارد کردن دستی)</option>
                    </select>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#78716C] mb-1.5">نشانی کامل پستی</label>
                  <textarea
                    required
                    rows={2}
                    value={newAddress.addressLine}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, addressLine: e.target.value })
                    }
                    placeholder="خیابان، کوچه، پلاک، طبقه و واحد"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-sm focus:outline-none focus:border-[#121110] transition-colors"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveNewAddress}
                    onChange={(e) => setSaveNewAddress(e.target.checked)}
                    className="accent-[#121110]"
                  />
                  <span>ذخیره در دفترچه نشانی‌های حساب کاربری من</span>
                </label>
              </div>
            )}
          </section>

          {/* TIPAX Delivery & Atelier Packaging */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5DFD5]">
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#B5945B]" />
                <h2 className="text-base font-semibold text-[#121110]">شیوه ارسال و پرداخت کرایه</h2>
              </div>
              <span className="font-editorial text-xs tracking-widest text-[#78716C]">TIPAX</span>
            </div>

            {activeSummary?.shipping.isFreeShipping ? (
              <div className="p-4 bg-[#F2EFE9] border border-[#B5945B]/45 rounded-xl flex items-start gap-3">
                <PackageCheck className="w-5 h-5 text-[#B5945B] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#121110]">
                    ارسال تیپاکس مهمان آتلیه نوآره هستید (رایگان)
                  </p>
                  <p className="text-xs text-[#78716C] mt-1">
                    {activeSummary.shipping.freeShippingReason}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeSummary?.shipping.allowPrepaid && (
                    <label
                      className={`flex flex-col justify-between gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-200 ${
                        shippingPaymentType === 'prepaid'
                          ? 'border-[#121110] bg-[#FAF8F5] shadow-xs'
                          : 'border-[#E5DFD5] hover:border-[#B5945B]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shippingPayment"
                            checked={shippingPaymentType === 'prepaid'}
                            onChange={() => setShippingPaymentType('prepaid')}
                            className="accent-[#121110]"
                          />
                          <span className="text-sm font-medium text-[#121110]">
                            پرداخت آنلاین کرایه
                          </span>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-[#121110]">
                          {formatToman(activeSummary.shipping.baseFeeToman)}
                        </span>
                      </div>
                      <p className="text-xs text-[#78716C] pr-5 leading-5">
                        همراه مبلغ سفارش تسویه می‌شود و هنگام تحویل بسته هزینه‌ای پرداخت نمی‌کنید.
                      </p>
                    </label>
                  )}

                  {activeSummary?.shipping.allowPayOnDelivery && (
                    <label
                      className={`flex flex-col justify-between gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-200 ${
                        shippingPaymentType === 'on_delivery'
                          ? 'border-[#121110] bg-[#FAF8F5] shadow-xs'
                          : 'border-[#E5DFD5] hover:border-[#B5945B]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shippingPayment"
                            checked={shippingPaymentType === 'on_delivery'}
                            onChange={() => setShippingPaymentType('on_delivery')}
                            className="accent-[#121110]"
                          />
                          <span className="text-sm font-medium text-[#121110]">
                            پس‌کرایه تیپاکس در محل
                          </span>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-[#121110]">
                          {formatToman(activeSummary.shipping.baseFeeToman)}
                        </span>
                      </div>
                      <p className="text-xs text-[#78716C] pr-5 leading-5">
                        بهای کالاها آنلاین پرداخت می‌شود و تنها کرایه تیپاکس زمان تحویل دریافت می‌گردد.
                      </p>
                    </label>
                  )}
                </div>
              </div>
            )}

            {/* Signature Packaging Assurance */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5] flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#121110] text-[#B5945B] flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <p className="font-medium text-[#121110]">بسته‌بندی اختصاصی هدیه آتلیه نوآره</p>
                <p className="text-[#78716C] mt-0.5">
                  ارسال همراه با جعبه سخت، کاغذ ابریشم و کارت مراقبت اکسسوری بدون هزینه اضافه.
                </p>
              </div>
            </div>
          </section>
        </motion.div>

        {/* Receipt Summary Column */}
        <motion.aside
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-hidden lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto shadow-xs"
        >
          {/* Obsidian Boutique Receipt Header */}
          <div className="bg-[#121110] text-[#FAF8F5] px-6 py-4 flex items-center justify-between">
            <div>
              <p className="font-editorial text-xs tracking-[0.22em] text-[#B5945B]">NOIRÉ INVOICE</p>
              <h2 className="text-base font-medium mt-0.5">پیش‌فاکتور مرسوله</h2>
            </div>
            <span className="text-xs text-[#D8C39E] tabular-nums">
              {toPersianDigits(totalQty)} قطعه
            </span>
          </div>

          <div className="p-6 space-y-5">
            {/* Visual Product Line Items */}
            <div className="space-y-3 max-h-60 overflow-y-auto pl-1">
              {lines.map((l) => (
                <div key={l.variantId} className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F2EFE9] border border-[#E5DFD5] shrink-0">
                    <SafeImage src={l.imageUrl} alt={l.productName} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[#121110] truncate">{l.productName}</p>
                    <p className="text-[11px] text-[#78716C] truncate mt-0.5">
                      {l.variantTitle} · تعداد {toPersianDigits(l.quantity)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#121110] tabular-nums shrink-0">
                    {formatToman(l.lineTotalToman)}
                  </span>
                </div>
              ))}
            </div>

            {/* Integrated Coupon Strip */}
            <div className="pt-4 border-t border-dashed border-[#E5DFD5] space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-[#78716C]">
                <Tag className="w-3.5 h-3.5 text-[#B5945B]" />
                <span>کد هدیه یا تخفیف دارید؟</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="NOIRE10"
                  className="flex-1 px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl text-xs text-left uppercase focus:outline-none focus:border-[#121110]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 bg-[#F2EFE9] border border-[#E5DFD5] text-[#121110] rounded-xl text-xs font-medium hover:border-[#B5945B] transition-colors shrink-0"
                >
                  اعمال
                </button>
              </div>
              {couponError && <p className="text-xs text-[#991B1B]">{couponError}</p>}
              {activeSummary?.couponApplied && (
                <p className="text-xs text-[#1C1917]">
                  کد «{activeSummary.couponCode}» اعمال شد: {formatToman(activeSummary.couponDiscountToman)} کسر گردید.
                </p>
              )}
            </div>

            {/* Totals Breakdown */}
            {activeSummary && (
              <div className="pt-4 border-t border-[#E5DFD5] space-y-2.5 text-xs sm:text-sm">
                <div className="flex justify-between text-[#78716C]">
                  <span>جمع بهای کالاها</span>
                  <span className="tabular-nums">
                    {formatToman(activeSummary.subtotalOriginalToman)}
                  </span>
                </div>
                {activeSummary.productDiscountTotalToman > 0 && (
                  <div className="flex justify-between text-[#991B1B]">
                    <span>تخفیف مجموعه</span>
                    <span className="tabular-nums">
                      {formatToman(activeSummary.productDiscountTotalToman)} -
                    </span>
                  </div>
                )}
                {activeSummary.couponDiscountToman > 0 && (
                  <div className="flex justify-between text-[#991B1B]">
                    <span>کد تخفیف</span>
                    <span className="tabular-nums">
                      {formatToman(activeSummary.couponDiscountToman)} -
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#78716C]">
                  <span>ارسال تیپاکس</span>
                  <span className="tabular-nums">
                    {activeSummary.shipping.isFreeShipping
                      ? 'رایگان'
                      : shippingPaymentType === 'prepaid'
                        ? formatToman(activeSummary.shippingCostToman)
                        : 'پرداخت در محل'}
                  </span>
                </div>

                <div className="pt-3 border-t border-[#E5DFD5] flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[#121110]">قابل پرداخت آنلاین</span>
                  <span className="text-lg font-semibold text-[#121110] tabular-nums">
                    {formatToman(activeSummary.totalOnlinePayableToman)}
                  </span>
                </div>

                {activeSummary.totalPayOnDeliveryToman > 0 && (
                  <div className="flex justify-between text-xs text-[#78716C]">
                    <span>کرایه تیپاکس هنگام تحویل</span>
                    <span className="tabular-nums">
                      {formatToman(activeSummary.totalPayOnDeliveryToman)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {checkoutError && (
              <div className="p-3 bg-[#FFF5F5] border border-[#FECACA] rounded-xl text-xs text-[#991B1B]">
                {checkoutError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#1E1C1A] border border-[#121110] hover:border-[#B5945B]/70 active:scale-[0.99] transition-all duration-200 disabled:opacity-60"
            >
              {submitting ? 'در حال ثبت مرسوله و رزرو موجودی...' : 'تایید نشانی و ادامه به پرداخت'}
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-[#78716C]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B5945B]" />
              <span>رزرو خودکار موجودی کالا به مدت محدود پس از ثبت سفارش</span>
            </div>
          </div>
        </motion.aside>
      </form>
    </div>
  );
}
