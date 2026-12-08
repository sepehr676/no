import React, { useState } from 'react';
import { Lock, Phone, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, ApiError } from '../lib/api.ts';

export function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    authMode,
    refreshCustomer,
    refreshCart,
    notify,
    route,
    navigate,
  } = useStore();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [mobile, setMobile] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'register') {
        await apiFetch('/api/customer/auth/register', {
          method: 'POST',
          body: JSON.stringify({ mobile, fullName, password }),
        });
        notify('حساب کاربری شما با موفقیت ساخته شد.', 'success');
      } else {
        await apiFetch('/api/customer/auth/login', {
          method: 'POST',
          body: JSON.stringify({ mobile, password }),
        });
        notify('خوش آمدید! سبد خرید شما همگام‌سازی شد.', 'success');
      }
      await refreshCustomer();
      await refreshCart();
      setAuthModalOpen(false);
      if (route === '/checkout') {
        navigate('/checkout');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در احراز هویت.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#121110]/50 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#FAF8F5] border border-[#E5DFD5] rounded-2xl shadow-xl">
        <div className="px-6 py-4 bg-[#FFFFFF] border-b border-[#E5DFD5] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#121110]">حساب کاربری مشتریان نوآره</h2>
            <p className="text-xs text-[#78716C] mt-0.5">
              {authMode === 'development'
                ? 'حالت احراز هویت توسعه (ارسال پیامک در نسخه فعلی غیرفعال است)'
                : 'احراز هویت با شماره موبایل'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="بستن"
            className="p-1.5 text-[#78716C] hover:text-[#121110] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2EFE9] rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors ${
                tab === 'login' ? 'bg-[#FFFFFF] text-[#121110] shadow-xs' : 'text-[#78716C]'
              }`}
            >
              ورود به حساب
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors ${
                tab === 'register' ? 'bg-[#FFFFFF] text-[#121110] shadow-xs' : 'text-[#78716C]'
              }`}
            >
              ثبت‌نام جدید
            </button>
          </div>

          {authMode === 'sms' ? (
            <div className="p-4 bg-[#FFF5F5] border border-[#FECACA] rounded-xl text-xs text-[#991B1B] leading-6">
              احراز هویت پیامکی در پیکربندی فعلی غیرفعال است و برای ورود مشتریان نیاز به اتصال پنل پیامک در تنظیمات سرور است.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                    نام و نام خانوادگی
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#78716C] absolute right-3 top-3" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: سارا محمدی"
                      className="w-full pr-9 pl-3 py-2.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg text-sm focus:outline-none focus:border-[#121110]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                  شماره موبایل (همراه با صفر اول)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#78716C] absolute right-3 top-3" />
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="09123456789"
                    className="w-full pr-9 pl-3 py-2.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums focus:outline-none focus:border-[#121110]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                  رمز عبور {tab === 'register' ? '(حداقل ۶ کاراکتر)' : ''}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#78716C] absolute right-3 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full pr-9 pl-3 py-2.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg text-sm focus:outline-none focus:border-[#121110]"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 bg-[#FFF5F5] border border-[#FECACA] rounded-lg text-xs text-[#991B1B]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#121110] text-[#FAF8F5] rounded-lg text-sm font-medium hover:bg-[#292524] transition-colors disabled:opacity-60"
              >
                {loading
                  ? 'در حال پردازش...'
                  : tab === 'register'
                    ? 'ثبت‌نام و ورود'
                    : 'ورود به حساب'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
