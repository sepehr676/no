import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  Users,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext.tsx';
import { apiFetch, ApiError } from '../../lib/api.ts';
import { useSeo } from '../../lib/seo.ts';
import type {
  AdminProfile,
  Category,
  HomepageContent,
  OrderRecord,
  StoreSettings,
} from '../../lib/types.ts';
import { formatJalaliDate, formatToman, toPersianDigits } from '../../shared/jalali.ts';
import { AdminCatalogSection, type AdminCatalogProduct } from './AdminCatalogSection.tsx';
import {
  AdminCmsSection,
  AdminShippingCouponsSection,
  type CouponRecord,
  type ShippingCampaignRecord,
  type ShippingSettingsRecord,
} from './AdminMarketingCmsSection.tsx';
import { AdminOrdersSection } from './AdminOrdersSection.tsx';
import {
  AdminTeamSection,
  type AdminPermItem,
  type AdminRoleItem,
  type AdminUserItem,
} from './AdminTeamSection.tsx';

type AdminTab =
  | 'overview'
  | 'catalog'
  | 'orders'
  | 'customers'
  | 'marketing'
  | 'cms'
  | 'team';

export function AdminDashboardPage() {
  useSeo({
    title: 'پنل مدیریت فروشگاه نوآره',
    description: 'مدیریت محصولات، انبار، سفارش‌ها، تخفیف‌ها و تنظیمات فروشگاه نوآره.',
    canonicalPath: '/admin',
    robots: 'noindex, nofollow',
  });

  const { notify, refreshBootstrap, navigate } = useStore();
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState<{
    hasPrimaryAdmin: boolean;
    requiresBootstrapSecret: boolean;
    bootstrapBlockedInProd?: boolean;
  } | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [setupForm, setSetupForm] = useState({
    username: 'owner',
    fullName: '',
    mobile: '',
    password: '',
    confirmPassword: '',
    bootstrapSecret: '',
  });
  const [authError, setAuthError] = useState('');
  const [authLoadError, setAuthLoadError] = useState('');
  const [downloadingSource, setDownloadingSource] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [kpis, setKpis] = useState<Record<string, number> | null>(null);
  const [recentLogs, setRecentLogs] = useState<
    Array<{ id: number; adminNameSnapshot: string; action: string; entityType: string; createdAt: string }>
  >([]);
  const [catalogData, setCatalogData] = useState<{
    categories: Category[];
    products: AdminCatalogProduct[];
  }>({ categories: [], products: [] });
  const [ordersData, setOrdersData] = useState<OrderRecord[]>([]);
  const [customersData, setCustomersData] = useState<
    Array<{
      id: number;
      fullName: string;
      mobile: string;
      createdAt: string;
      ordersCount: number;
      totalSpentToman: number;
    }>
  >([]);
  const [shippingData, setShippingData] = useState<{
    settings: ShippingSettingsRecord | null;
    campaigns: ShippingCampaignRecord[];
  }>({ settings: null, campaigns: [] });
  const [couponsData, setCouponsData] = useState<CouponRecord[]>([]);
  const [cmsData, setCmsData] = useState<{
    homepageContent: HomepageContent | null;
    storeSettings: StoreSettings | null;
  }>({ homepageContent: null, storeSettings: null });
  const [teamData, setTeamData] = useState<{
    admins: AdminUserItem[];
    roles: AdminRoleItem[];
    permissions: AdminPermItem[];
  }>({ admins: [], roles: [], permissions: [] });

  const hasPerm = useCallback(
    (code: string) => Boolean(admin && (admin.isPrimary || admin.permissions.includes(code))),
    [admin]
  );

  const loadAuthState = useCallback(async () => {
    setCheckingAuth(true);
    setAuthLoadError('');
    try {
      const fetchBoth = () =>
        Promise.all([
          apiFetch<{
            hasPrimaryAdmin: boolean;
            requiresBootstrapSecret: boolean;
            bootstrapBlockedInProd?: boolean;
          }>('/api/admin/bootstrap-status'),
          apiFetch<{ admin: AdminProfile | null }>('/api/admin/me'),
        ]);

      let result;
      try {
        result = await fetchBoth();
      } catch {
        await new Promise((r) => setTimeout(r, 450));
        result = await fetchBoth();
      }
      const [boot, me] = result;
      setBootstrapStatus(boot);
      setAdmin(me.admin);
    } catch (err) {
      setAuthLoadError(
        err instanceof ApiError
          ? err.message
          : 'دریافت وضعیت پنل مدیریت با خطا مواجه شد. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    loadAuthState();
  }, [loadAuthState]);

  const loadSectionData = useCallback(async () => {
    if (!admin) return;
    try {
      if (hasPerm('dashboard.view')) {
        const ov = await apiFetch<{
          kpis: Record<string, number>;
          recentLogs: typeof recentLogs;
        }>('/api/admin/overview');
        setKpis(ov.kpis);
        setRecentLogs(ov.recentLogs);
      }
      if (hasPerm('products.read')) {
        const cat = await apiFetch<{ categories: Category[]; products: AdminCatalogProduct[] }>(
          '/api/admin/catalog'
        );
        setCatalogData(cat);
      }
      if (hasPerm('orders.read')) {
        const ord = await apiFetch<{ orders: OrderRecord[] }>('/api/admin/orders');
        setOrdersData(ord.orders);
      }
      if (hasPerm('customers.read')) {
        const cust = await apiFetch<{ customers: typeof customersData }>('/api/admin/customers');
        setCustomersData(cust.customers);
      }
      if (hasPerm('shipping.write')) {
        const sh = await apiFetch<{
          settings: ShippingSettingsRecord;
          campaigns: ShippingCampaignRecord[];
        }>('/api/admin/shipping');
        setShippingData(sh);
      }
      if (hasPerm('coupons.write')) {
        const cp = await apiFetch<{ coupons: CouponRecord[] }>('/api/admin/coupons');
        setCouponsData(cp.coupons);
      }
      if (hasPerm('cms.write')) {
        const cms = await apiFetch<{
          homepageContent: HomepageContent;
          storeSettings: StoreSettings;
        }>('/api/admin/cms');
        setCmsData(cms);
      }
      if (hasPerm('admins.manage')) {
        const tm = await apiFetch<{
          admins: AdminUserItem[];
          roles: AdminRoleItem[];
          permissions: AdminPermItem[];
        }>('/api/admin/team');
        setTeamData(tm);
      }
    } catch {
      // Permission-gated endpoints gracefully skipped when unauthorized
    }
  }, [admin, hasPerm]);

  useEffect(() => {
    loadSectionData();
  }, [loadSectionData]);

  if (checkingAuth) {
    return (
      <div className="max-w-5xl mx-auto px-4 pt-12">
        <div className="h-64 bg-[#F2EFE9] rounded-2xl animate-pulse" />
      </div>
    );
  }

  // First-Run Primary Admin Bootstrap OR Login
  if (!admin) {
    if (authLoadError || !bootstrapStatus) {
      return (
        <div className="max-w-md mx-auto px-4 pt-12">
          <div className="bg-[#FFFFFF] border border-[#FECACA] rounded-2xl p-7 space-y-4 text-center">
            <h1 className="text-lg font-semibold text-[#121110]">خطا در اتصال به پنل مدیریت</h1>
            <p className="text-xs text-[#78716C] leading-6">
              {authLoadError || 'وضعیت مدیران از سرور دریافت نشد.'}
            </p>
            <button
              type="button"
              onClick={() => void loadAuthState()}
              className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
            >
              تلاش مجدد
            </button>
          </div>
        </div>
      );
    }

    if (!bootstrapStatus.hasPrimaryAdmin) {
      if (bootstrapStatus.bootstrapBlockedInProd) {
        return (
          <div className="max-w-md mx-auto px-4 pt-12">
            <div className="bg-[#FFFFFF] border border-[#FECACA] rounded-2xl p-7 space-y-3">
              <p className="text-xs text-[#991B1B] font-medium">دسترسی راه‌اندازی مسدود است</p>
              <h1 className="text-lg font-semibold text-[#121110]">
                نیاز به تنظیم کلید امنیتی سرور
              </h1>
              <p className="text-xs text-[#78716C] leading-6">
                در محیط عملیاتی، برای جلوگیری از ثبت‌نام افراد غیرمجاز، ابتدا مقدار{' '}
                <code dir="ltr" className="px-1 py-0.5 bg-[#FAF8F5] rounded text-[#121110]">
                  ADMIN_BOOTSTRAP_SECRET
                </code>{' '}
                را در تنظیمات متغیرهای محیطی سرور ثبت کنید و سپس مجدداً تلاش نمایید.
              </p>
            </div>
          </div>
        );
      }

      return (
        <div className="max-w-md mx-auto px-4 pt-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthError('');
              const cleanUsername = setupForm.username.trim();
              if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(cleanUsername)) {
                setAuthError('نام کاربری باید حداقل ۳ کاراکتر و فقط شامل حروف انگلیسی و عدد باشد (مثلاً owner).');
                return;
              }
              if (setupForm.password.length < 8) {
                setAuthError('رمز عبور باید حداقل ۸ کاراکتر باشد.');
                return;
              }
              if (setupForm.password !== setupForm.confirmPassword) {
                setAuthError('رمز عبور و تکرار رمز عبور مطابقت ندارند.');
                return;
              }
              try {
                const res = await apiFetch<{ ok: boolean; admin?: AdminProfile | null }>(
                  '/api/admin/bootstrap',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      username: cleanUsername,
                      fullName: setupForm.fullName,
                      mobile: setupForm.mobile,
                      password: setupForm.password,
                      bootstrapSecret: setupForm.bootstrapSecret,
                    }),
                  }
                );
                notify('حساب مدیر ارشد فروشگاه ایجاد شد و ثبت‌نام عمومی برای همیشه قفل گردید.', 'success');
                setBootstrapStatus((prev) =>
                  prev ? { ...prev, hasPrimaryAdmin: true } : { hasPrimaryAdmin: true, requiresBootstrapSecret: false }
                );
                if (res.admin) {
                  setAdmin(res.admin);
                } else {
                  await loadAuthState();
                }
              } catch (err) {
                setAuthError(err instanceof ApiError ? err.message : 'خطا در راه‌اندازی مدیر.');
              }
            }}
            className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-7 space-y-4 shadow-xs"
          >
            <div>
              <p className="text-xs text-[#B5945B] font-medium">راه‌اندازی یک‌بارمصرف و قفل خودکار</p>
              <h1 className="text-xl font-semibold text-[#121110] mt-1">
                ثبت مدیر ارشد اصلی نوآره
              </h1>
              <p className="text-xs text-[#78716C] mt-1.5 leading-5">
                هیچ رمز پیش‌فرضی وجود ندارد. بلافاصله پس از ثبت اولین مدیر ارشد، این صفحه برای همیشه قفل می‌شود و هیچ فرد دیگری امکان ساخت حساب مدیریتی نخواهد داشت.
              </p>
            </div>

            <div>
              <label className="block text-xs mb-1">نام کاربری (انگلیسی)</label>
              <input
                type="text"
                dir="ltr"
                required
                value={setupForm.username}
                onChange={(e) => setSetupForm({ ...setupForm, username: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">نام و نام خانوادگی</label>
              <input
                type="text"
                required
                value={setupForm.fullName}
                onChange={(e) => setSetupForm({ ...setupForm, fullName: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">شماره موبایل</label>
              <input
                type="tel"
                dir="ltr"
                required
                value={setupForm.mobile}
                onChange={(e) => setSetupForm({ ...setupForm, mobile: e.target.value })}
                placeholder="09123456789"
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">رمز عبور قوی (حداقل ۸ کاراکتر)</label>
              <input
                type="password"
                required
                minLength={8}
                value={setupForm.password}
                onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">تکرار رمز عبور</label>
              <input
                type="password"
                required
                minLength={8}
                value={setupForm.confirmPassword}
                onChange={(e) => setSetupForm({ ...setupForm, confirmPassword: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
              />
            </div>
            {bootstrapStatus.requiresBootstrapSecret && (
              <div>
                <label className="block text-xs mb-1">کلید راه‌اندازی سرور (Bootstrap Secret)</label>
                <input
                  type="password"
                  required
                  value={setupForm.bootstrapSecret}
                  onChange={(e) => setSetupForm({ ...setupForm, bootstrapSecret: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
            )}

            {authError && (
              <div className="p-3 bg-[#FFF5F5] border border-[#FECACA] rounded-lg text-xs text-[#991B1B]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-sm font-medium"
            >
              ثبت مدیر ارشد و قفل‌کردن ثبت‌نام
            </button>
          </form>
        </div>
      );
    }

    return (
      <div className="max-w-md mx-auto px-4 pt-12">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setAuthError('');
            try {
              const res = await apiFetch<{ ok: boolean; admin?: AdminProfile | null }>(
                '/api/admin/login',
                {
                  method: 'POST',
                  body: JSON.stringify(loginForm),
                }
              );
              if (res.admin) {
                setAdmin(res.admin);
              } else {
                await loadAuthState();
              }
            } catch (err) {
              setAuthError(err instanceof ApiError ? err.message : 'ورود ناموفق بود.');
            }
          }}
          className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-7 space-y-4"
        >
          <div>
            <h1 className="text-xl font-semibold text-[#121110]">ورود به پنل مدیریت نوآره</h1>
            <p className="text-[11px] text-[#78716C] mt-1">
              ثبت‌نام عمومی مدیران بسته است و ورود تنها با حساب‌های تاییدشده انجام می‌شود.
            </p>
          </div>
          <div>
            <label className="block text-xs mb-1">نام کاربری</label>
            <input
              type="text"
              dir="ltr"
              required
              value={loginForm.username}
              onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs mb-1">رمز عبور</label>
            <input
              type="password"
              required
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
            />
          </div>
          {authError && (
            <div className="p-3 bg-[#FFF5F5] border border-[#FECACA] rounded-lg text-xs text-[#991B1B]">
              {authError}
            </div>
          )}
          <button
            type="submit"
            className="w-full py-2.5 bg-[#121110] text-[#FAF8F5] rounded-lg text-sm font-medium"
          >
            ورود به داشبورد مدیریت
          </button>
        </form>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; visible: boolean }> = [
    {
      id: 'overview',
      label: 'نمای کلی',
      icon: <LayoutDashboard className="w-4 h-4" />,
      visible: hasPerm('dashboard.view'),
    },
    {
      id: 'catalog',
      label: 'محصولات و انبار',
      icon: <ShoppingBag className="w-4 h-4" />,
      visible: hasPerm('products.read'),
    },
    {
      id: 'orders',
      label: 'سفارش‌ها و تیپاکس',
      icon: <Package className="w-4 h-4" />,
      visible: hasPerm('orders.read'),
    },
    {
      id: 'customers',
      label: 'مشتریان',
      icon: <Users className="w-4 h-4" />,
      visible: hasPerm('customers.read'),
    },
    {
      id: 'marketing',
      label: 'ارسال و تخفیف‌ها',
      icon: <Tag className="w-4 h-4" />,
      visible: hasPerm('shipping.write') || hasPerm('coupons.write'),
    },
    {
      id: 'cms',
      label: 'محتوای صفحه اصلی',
      icon: <Settings className="w-4 h-4" />,
      visible: hasPerm('cms.write'),
    },
    {
      id: 'team',
      label: 'مدیران و دسترسی‌ها',
      icon: <Shield className="w-4 h-4" />,
      visible: hasPerm('admins.manage'),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Admin Sidebar */}
        <aside className="w-full lg:w-64 bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-4 space-y-4 shrink-0">
          <div className="pb-3 border-b border-[#E5DFD5] space-y-1.5">
            <p className="text-sm font-semibold text-[#121110]">{admin.fullName}</p>
            <p className="text-xs text-[#78716C]">{admin.roleNameFa}</p>
            <p className="text-[11px] text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md px-2 py-1">
              ثبت‌نام عمومی قفل و محافظت‌شده است
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {navItems
              .filter((i) => i.visible)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    activeTab === item.id
                      ? 'bg-[#121110] text-[#FAF8F5]'
                      : 'text-[#1C1917] hover:bg-[#F2EFE9]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
          </nav>

          <div className="pt-3 border-t border-[#E5DFD5] flex flex-col gap-2">
            {admin.isPrimary && (
              <button
                type="button"
                disabled={downloadingSource}
                onClick={async () => {
                  setDownloadingSource(true);
                  try {
                    const res = await fetch('/api/admin/export-source', {
                      credentials: 'include',
                    });
                    if (!res.ok) {
                      const errBody = await res.json().catch(() => ({}));
                      throw new Error(errBody.error || 'خطا در دانلود سورس‌کد.');
                    }
                    const blob = await res.blob();
                    const objectUrl = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = objectUrl;
                    link.download = 'noire-store-source.zip';
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    URL.revokeObjectURL(objectUrl);
                    notify('فایل کامل سورس‌کد آماده و دانلود شد.', 'success');
                  } catch (err) {
                    notify(
                      err instanceof Error ? err.message : 'خطا در دریافت فایل سورس‌کد.',
                      'error'
                    );
                  } finally {
                    setDownloadingSource(false);
                  }
                }}
                className="w-full py-2 px-3 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {downloadingSource ? 'در حال فشرده‌سازی...' : 'دانلود کامل کد سایت (ZIP)'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full py-2 px-3 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-[#1C1917]"
            >
              بازگشت به فروشگاه
            </button>
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/admin/logout', { method: 'POST' });
                setAdmin(null);
              }}
              className="w-full py-2 px-3 text-xs text-[#991B1B] hover:bg-[#FFF5F5] rounded-lg flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج از مدیریت</span>
            </button>
          </div>
        </aside>

        {/* Main Admin Content */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {activeTab === 'overview' && kpis && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl p-4">
                  <p className="text-xs text-[#78716C]">فروش تاییدشده</p>
                  <p className="text-lg font-semibold text-[#121110] tabular-nums mt-1">
                    {formatToman(kpis.totalRevenueToman)}
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl p-4">
                  <p className="text-xs text-[#78716C]">کل سفارش‌ها</p>
                  <p className="text-lg font-semibold text-[#121110] tabular-nums mt-1">
                    {toPersianDigits(kpis.totalOrders)}
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl p-4">
                  <p className="text-xs text-[#78716C]">مشتریان ثبت‌نامی</p>
                  <p className="text-lg font-semibold text-[#121110] tabular-nums mt-1">
                    {toPersianDigits(kpis.totalCustomers)}
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl p-4">
                  <p className="text-xs text-[#78716C]">کالاهای کم‌موجودی</p>
                  <p className="text-lg font-semibold text-[#991B1B] tabular-nums mt-1">
                    {toPersianDigits(kpis.lowStockCount)}
                  </p>
                </div>
              </div>

              <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[#121110]">آخرین رویدادهای مدیریتی</h2>
                {recentLogs.length === 0 ? (
                  <p className="text-xs text-[#78716C]">رویدادی ثبت نشده است.</p>
                ) : (
                  <div className="divide-y divide-[#E5DFD5] text-xs">
                    {recentLogs.map((log) => (
                      <div key={log.id} className="py-2.5 flex justify-between gap-4">
                        <span>
                          <strong>{log.adminNameSnapshot}</strong> · {log.action} ({log.entityType})
                        </span>
                        <span className="text-[#78716C] tabular-nums">
                          {formatJalaliDate(log.createdAt, true)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'catalog' && (
            <AdminCatalogSection
              categories={catalogData.categories}
              products={catalogData.products}
              canWriteProducts={hasPerm('products.write')}
              canWriteCategories={hasPerm('categories.write')}
              canWriteInventory={hasPerm('inventory.write')}
              onRefresh={async () => {
                await loadSectionData();
                await refreshBootstrap();
              }}
              notify={notify}
            />
          )}

          {activeTab === 'orders' && (
            <AdminOrdersSection
              orders={ordersData}
              canUpdateOrders={hasPerm('orders.update')}
              canCancelOrders={hasPerm('orders.cancel')}
              onRefresh={loadSectionData}
              notify={notify}
            />
          )}

          {activeTab === 'customers' && (
            <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#F2EFE9] border-b border-[#E5DFD5] text-[#78716C]">
                  <tr>
                    <th className="py-3 px-4">نام و نام خانوادگی</th>
                    <th className="py-3 px-4">شماره موبایل</th>
                    <th className="py-3 px-4">تعداد سفارش</th>
                    <th className="py-3 px-4">مجموع خرید تاییدشده</th>
                    <th className="py-3 px-4">تاریخ عضویت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD5]">
                  {customersData.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-medium text-[#121110]">{c.fullName}</td>
                      <td dir="ltr" className="py-3 px-4 text-right tabular-nums">
                        {toPersianDigits(c.mobile)}
                      </td>
                      <td className="py-3 px-4 tabular-nums">{toPersianDigits(c.ordersCount)}</td>
                      <td className="py-3 px-4 tabular-nums">{formatToman(c.totalSpentToman)}</td>
                      <td className="py-3 px-4 text-[#78716C]">
                        {formatJalaliDate(c.createdAt, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'marketing' && (
            <AdminShippingCouponsSection
              shippingSettings={shippingData.settings}
              campaigns={shippingData.campaigns}
              coupons={couponsData}
              canWriteShipping={hasPerm('shipping.write')}
              canWriteCoupons={hasPerm('coupons.write')}
              onRefresh={async () => {
                await loadSectionData();
                await refreshBootstrap();
              }}
              notify={notify}
            />
          )}

          {activeTab === 'cms' && cmsData.homepageContent && cmsData.storeSettings && (
            <AdminCmsSection
              homepage={cmsData.homepageContent}
              settings={cmsData.storeSettings}
              onRefresh={async () => {
                await loadSectionData();
                await refreshBootstrap();
              }}
              notify={notify}
            />
          )}

          {activeTab === 'team' && (
            <AdminTeamSection
              currentAdmin={admin}
              admins={teamData.admins}
              roles={teamData.roles}
              permissions={teamData.permissions}
              onRefresh={loadSectionData}
              notify={notify}
            />
          )}
        </div>
      </div>
    </div>
  );
}
