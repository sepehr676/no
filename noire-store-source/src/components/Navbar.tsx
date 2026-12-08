import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronLeft,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { Product } from '../lib/types.ts';
import { formatToman, toPersianDigits } from '../shared/jalali.ts';
import { SafeImage } from './SafeImage.tsx';

function NoireMonogram() {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="w-8 h-8 shrink-0 text-[#121110]"
    >
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="33"
        rx="8"
        fill="#121110"
        stroke="#B5945B"
        strokeWidth="1.1"
      />
      <rect
        x="4.5"
        y="4.5"
        width="27"
        height="27"
        rx="5.5"
        stroke="#B5945B"
        strokeOpacity="0.35"
        strokeWidth="0.75"
      />
      <path
        d="M12.2 24.5V11.5H13.9L22.1 21.8V11.5H23.8V24.5H22.1L13.9 14.2V24.5H12.2Z"
        fill="#FAF8F5"
      />
      <circle cx="18" cy="7.3" r="1.1" fill="#B5945B" />
    </svg>
  );
}

export function Navbar() {
  const {
    route,
    navigate,
    bootstrap,
    customer,
    cart,
    setCartOpen,
    setAuthModalOpen,
    favoriteIds,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [expandedCatId, setExpandedCatId] = useState<number | null>(null);
  const [mobileExpandedCatId, setMobileExpandedCatId] = useState<number | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Instant Live Search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [headerHidden, setHeaderHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const lastScrollY = useRef(0);
  const anchorScrollY = useRef(0);
  const logoTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const settings = bootstrap?.storeSettings;
  const homepage = bootstrap?.homepageContent;
  const allCategories = bootstrap?.categories || [];
  const totalQty = (cart?.lines || []).reduce((acc, l) => acc + l.quantity, 0);

  const { topCategories, childrenByParentId } = useMemo(() => {
    const tops = allCategories.filter((c) => !c.parentId);
    const map = new Map<number, typeof allCategories>();
    for (const c of allCategories) {
      if (c.parentId) {
        const list = map.get(c.parentId) || [];
        list.push(c);
        map.set(c.parentId, list);
      }
    }
    return { topCategories: tops, childrenByParentId: map };
  }, [allCategories]);

  // Auto-expand jewelry if currently inside a jewelry subcategory
  useEffect(() => {
    if (!route.startsWith('/category/')) return;
    const slug = route.replace('/category/', '').split('?')[0];
    const active = allCategories.find((c) => c.slug === slug);
    if (active?.parentId) {
      setExpandedCatId(active.parentId);
      setMobileExpandedCatId(active.parentId);
    }
  }, [route, allCategories]);

  // Lock body scroll while mobile drawer or search modal is open
  useEffect(() => {
    if (!mobileOpen && !searchOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen, searchOpen]);

  // Focus live search input & Escape listener
  useEffect(() => {
    if (!searchOpen) return;
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [searchOpen]);

  // Debounced Live Search fetch
  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let active = true;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      apiFetch<{ products: Product[] }>(`/api/store/products?q=${encodeURIComponent(q)}`)
        .then((res) => {
          if (active) setSearchResults(res.products.slice(0, 6));
        })
        .catch(() => {
          if (active) setSearchResults([]);
        })
        .finally(() => {
          if (active) setSearchLoading(false);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery]);

  // Jitter-free headroom scroll behavior using directional accumulation (hysteresis)
  useEffect(() => {
    const startY = typeof window !== 'undefined' ? window.scrollY : 0;
    lastScrollY.current = startY;
    anchorScrollY.current = startY;
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const currentY = Math.max(0, window.scrollY);
        const prevY = lastScrollY.current;
        const stepDelta = currentY - prevY;

        setScrolled(currentY > 24);

        if (catDropdownOpen || mobileOpen || searchOpen || currentY <= 60) {
          setHeaderHidden(false);
          anchorScrollY.current = currentY;
        } else {
          if (
            (stepDelta > 0 && prevY < anchorScrollY.current) ||
            (stepDelta < 0 && prevY > anchorScrollY.current)
          ) {
            anchorScrollY.current = prevY;
          }
          const accumulatedDelta = currentY - anchorScrollY.current;

          if (accumulatedDelta > 28 && currentY > 120) {
            setHeaderHidden(true);
          } else if (accumulatedDelta < -10) {
            setHeaderHidden(false);
          }
        }

        lastScrollY.current = currentY;
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [catDropdownOpen, mobileOpen, searchOpen]);

  const showPromo =
    !bannerDismissed &&
    Boolean(homepage?.promoBannerEnabled) &&
    (homepage?.promoBannerTextFa?.trim().length ?? 0) > 0 &&
    !route.startsWith('/admin');

  const handleNav = (path: string) => {
    setMobileOpen(false);
    setCatDropdownOpen(false);
    setSearchOpen(false);
    navigate(path);
  };

  const navItems = [
    { label: 'خانه', href: '/', active: route === '/' },
    { label: 'فروشگاه', href: '/shop', active: route === '/shop' },
  ];

  // Live Search Portal
  const searchOverlayPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {searchOpen && (
              <div
                className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
                dir="rtl"
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSearchOpen(false)}
                  className="fixed inset-0 bg-[#121110]/55 backdrop-blur-xs"
                />
                <motion.div
                  initial={{ opacity: 0, y: -12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full max-w-2xl bg-[#FAF8F5] border border-[#E5DFD5] rounded-2xl shadow-2xl overflow-hidden"
                >
                  <div className="p-4 bg-[#FFFFFF] border-b border-[#E5DFD5] flex items-center gap-3">
                    <Search className="w-5 h-5 text-[#B5945B] shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="جستجو در نام محصول، دستبند، انگشتر، چرم، ابریشم..."
                      className="flex-1 bg-transparent text-sm text-[#121110] placeholder:text-[#78716C] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      aria-label="بستن جستجو"
                      className="p-1.5 text-[#78716C] hover:text-[#121110] rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-4 max-h-[65dvh] overflow-y-auto space-y-3">
                    {!searchQuery.trim() ? (
                      <div className="space-y-2.5">
                        <p className="text-xs text-[#78716C]">جستجوی سریع در دسته‌بندی‌ها</p>
                        <div className="flex flex-wrap gap-2">
                          {allCategories.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleNav(`/category/${c.slug}`)}
                              className="px-3.5 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] hover:border-[#B5945B] rounded-lg text-xs text-[#1C1917] transition-colors"
                            >
                              {c.nameFa}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : searchLoading ? (
                      <div className="space-y-2">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="h-16 bg-[#F2EFE9] rounded-xl animate-pulse" />
                        ))}
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div className="py-8 text-center space-y-2">
                        <p className="text-sm font-medium text-[#121110]">
                          محصولی با عبارت «{searchQuery}» یافت نشد
                        </p>
                        <p className="text-xs text-[#78716C]">
                          واژه دیگری امتحان کنید یا تمام کالاها را در فروشگاه ببینید.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E5DFD5] border border-[#E5DFD5] rounded-xl bg-[#FFFFFF]">
                        {searchResults.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNav(`/product/${item.slug}`)}
                            className="w-full p-3 flex items-center gap-3.5 text-right hover:bg-[#FAF8F5] transition-colors"
                          >
                            <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#F2EFE9] border border-[#E5DFD5] shrink-0">
                              <SafeImage src={item.primaryImageUrl} alt={item.titleFa} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-[#121110] truncate">
                                {item.titleFa}
                              </p>
                              <p className="text-xs text-[#78716C] truncate mt-0.5">
                                {item.categoryNameFa}
                                {item.materialFa ? ` · ${item.materialFa}` : ''}
                              </p>
                            </div>
                            <span className="text-xs sm:text-sm font-semibold text-[#121110] tabular-nums shrink-0">
                              {formatToman(item.effectivePriceToman)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  // Render mobile/tablet drawer via Portal directly into document.body
  const mobileDrawerPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {mobileOpen && (
              <div className="fixed inset-0 z-50 lg:hidden" dir="rtl">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setMobileOpen(false)}
                  className="fixed inset-0 bg-[#121110]/50 backdrop-blur-xs"
                />
                <motion.aside
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  aria-label="منوی موبایل"
                  className="fixed top-0 right-0 h-[100dvh] w-2/3 min-w-[260px] max-w-sm bg-[#FAF8F5] border-l border-[#E5DFD5] shadow-2xl flex flex-col"
                >
                  {/* Drawer Header */}
                  <div className="px-5 py-4 flex items-center justify-between border-b border-[#E5DFD5] bg-[#FFFFFF] shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <NoireMonogram />
                      <span className="font-editorial text-lg font-semibold tracking-widest text-[#121110] truncate">
                        {settings?.brandLatin || 'NOIRÉ'} · {settings?.brandPersian || 'نوآره'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileOpen(false)}
                      aria-label="بستن منو"
                      className="p-2 text-[#1C1917] hover:bg-[#F2EFE9] rounded-lg shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Scrollable Drawer Body */}
                  <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => handleNav('/')}
                      className={`text-right px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        route === '/' ? 'bg-[#F2EFE9] text-[#121110]' : 'hover:bg-[#F2EFE9]'
                      }`}
                    >
                      صفحه اصلی
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('/shop')}
                      className={`text-right px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        route === '/shop' ? 'bg-[#F2EFE9] text-[#121110]' : 'hover:bg-[#F2EFE9]'
                      }`}
                    >
                      همه محصولات
                    </button>

                    <div className="pt-3 pb-1 px-3 text-xs font-medium text-[#78716C]">
                      دسته‌بندی‌ها
                    </div>

                    {topCategories.map((c) => {
                      const subcats = childrenByParentId.get(c.id) || [];
                      const hasChildren = subcats.length > 0;
                      const isOpen = mobileExpandedCatId === c.id;

                      if (!hasChildren) {
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleNav(`/category/${c.slug}`)}
                            className={`text-right px-4 py-2.5 rounded-lg text-sm transition-colors ${
                              route === `/category/${c.slug}`
                                ? 'bg-[#F2EFE9] font-medium text-[#121110]'
                                : 'text-[#1C1917]/85 hover:bg-[#F2EFE9]'
                            }`}
                          >
                            {c.nameFa}
                          </button>
                        );
                      }

                      return (
                        <div key={c.id} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => setMobileExpandedCatId(isOpen ? null : c.id)}
                            aria-expanded={isOpen}
                            className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                              isOpen ? 'bg-[#F2EFE9] text-[#121110]' : 'text-[#121110] hover:bg-[#F2EFE9]'
                            }`}
                          >
                            <span>{c.nameFa}</span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#B5945B] transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.18 }}
                                className="overflow-hidden mr-4 pr-3 border-r-2 border-[#B5945B]/50 flex flex-col gap-0.5"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleNav(`/category/${c.slug}`)}
                                  className={`text-right px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                                    route === `/category/${c.slug}`
                                      ? 'bg-[#121110] text-[#FAF8F5]'
                                      : 'text-[#121110] hover:bg-[#F2EFE9]'
                                  }`}
                                >
                                  همه {c.nameFa}
                                </button>
                                {subcats.map((sub) => (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => handleNav(`/category/${sub.slug}`)}
                                    className={`text-right px-3 py-2 rounded-lg text-xs transition-colors ${
                                      route === `/category/${sub.slug}`
                                        ? 'bg-[#121110] text-[#FAF8F5] font-medium'
                                        : 'text-[#1C1917]/85 hover:bg-[#F2EFE9]'
                                    }`}
                                  >
                                    {sub.nameFa}
                                  </button>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}

                    <div className="my-2 border-t border-[#E5DFD5]" />
                    <button
                      type="button"
                      onClick={() => handleNav('/track')}
                      className="text-right px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-[#F2EFE9]"
                    >
                      پیگیری سفارش
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('/favorites')}
                      className="text-right px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-[#F2EFE9] flex items-center justify-between"
                    >
                      <span>علاقه‌مندی‌ها</span>
                      <Heart className="w-4 h-4 text-[#B5945B]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('/guide/size')}
                      className="text-right px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-[#F2EFE9]"
                    >
                      راهنمای سایز و نگهداری
                    </button>
                  </div>

                  {/* Drawer Footer */}
                  <div className="p-4 border-t border-[#E5DFD5] bg-[#FFFFFF] shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    {customer ? (
                      <button
                        type="button"
                        onClick={() => handleNav('/account')}
                        className="w-full py-2.5 px-4 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium"
                      >
                        حساب کاربری ({customer.fullName})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          setAuthModalOpen(true);
                        }}
                        className="w-full py-2.5 px-4 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium"
                      >
                        ورود / ثبت‌نام مشتری
                      </button>
                    )}
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <>
      {showPromo && (
        <div className="bg-[#121110] text-[#FAF8F5] text-[11px] sm:text-xs py-1.5 px-4 flex items-center justify-center relative min-h-[30px] border-b border-[#B5945B]/35">
          <p className="truncate text-center font-normal tracking-wide flex items-center gap-2 pl-6">
            <Sparkles className="w-3 h-3 text-[#B5945B] shrink-0 hidden sm:inline" />
            <span>{homepage?.promoBannerTextFa}</span>
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="بستن اعلان"
            className="absolute left-3 p-1 text-[#FAF8F5]/65 hover:text-[#FAF8F5] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header
        className={`sticky top-0 z-40 transition-transform ${
          headerHidden
            ? '-translate-y-full duration-300 ease-in-out'
            : 'translate-y-0 duration-200 ease-out'
        } ${
          scrolled
            ? 'bg-[#FAF8F5]/95 backdrop-blur-md shadow-[0_10px_30px_-14px_rgba(18,17,16,0.12)] border-b border-[#B5945B]/35'
            : 'bg-[#FAF8F5]/92 backdrop-blur-sm border-b border-[#E5DFD5]'
        }`}
      >
        <div className="h-[2px] w-full bg-gradient-to-l from-transparent via-[#B5945B]/75 to-transparent" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[68px] flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Menu Trigger + Brand Crest */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="باز کردن منو"
              className="lg:hidden p-2 -mr-2 text-[#1C1917] hover:bg-[#F2EFE9] rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                const now = Date.now();
                if (now - logoTapRef.current.lastAt > 2500) {
                  logoTapRef.current = { count: 1, lastAt: now };
                } else {
                  logoTapRef.current = {
                    count: logoTapRef.current.count + 1,
                    lastAt: now,
                  };
                }
                if (logoTapRef.current.count >= 5) {
                  logoTapRef.current = { count: 0, lastAt: 0 };
                  handleNav('/admin');
                  return;
                }
                handleNav('/');
              }}
              className="group flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B5945B] rounded-lg select-none"
            >
              {settings?.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.brandPersian}
                  className="h-8 w-auto object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="transition-transform duration-300 group-hover:scale-[1.04]">
                  <NoireMonogram />
                </div>
              )}
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-editorial text-xl sm:text-[22px] leading-none font-semibold tracking-[0.18em] text-[#121110]">
                    {settings?.brandLatin || 'NOIRÉ'}
                  </span>
                  <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-[#B5945B]" />
                  <span className="text-xs sm:text-sm font-medium text-[#1C1917] leading-none">
                    {settings?.brandPersian || 'نوآره'}
                  </span>
                </div>
                <span className="hidden xl:block text-[10px] tracking-wide text-[#78716C] mt-1">
                  آتلیه تخصصی اکسسوری لوکس
                </span>
              </div>
            </a>
          </div>

          {/* Zone 2: Framed Architectural Navigation Links */}
          <nav
            aria-label="منوی اصلی"
            className="hidden lg:flex items-center gap-1 xl:gap-2 px-3 py-1.5 rounded-xl bg-[#F2EFE9]/55 border border-[#E5DFD5]/80 text-[13px] font-medium text-[#1C1917]/80"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.href);
                }}
                className={`relative px-3.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors duration-200 ${
                  item.active ? 'text-[#121110]' : 'hover:text-[#121110] hover:bg-[#FAF8F5]/70'
                }`}
              >
                {item.label}
                {item.active && (
                  <motion.span
                    layoutId="noire-nav-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-3 bottom-0.5 h-[2px] bg-[#B5945B] rounded-full"
                  />
                )}
              </a>
            ))}

            {/* Interactive Hierarchical Categories Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setCatDropdownOpen(true)}
              onMouseLeave={() => setCatDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                aria-expanded={catDropdownOpen}
                className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors duration-200 ${
                  route.startsWith('/category/')
                    ? 'text-[#121110]'
                    : 'hover:text-[#121110] hover:bg-[#FAF8F5]/70'
                }`}
              >
                <span>دسته‌بندی‌ها</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#B5945B] transition-transform duration-200 ${
                    catDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
                {route.startsWith('/category/') && (
                  <motion.span
                    layoutId="noire-nav-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-3 bottom-0.5 h-[2px] bg-[#B5945B] rounded-full"
                  />
                )}
              </button>

              <AnimatePresence>
                {catDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="absolute top-full right-0 pt-3 w-72 z-50"
                  >
                    <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl shadow-xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-[#FAF8F5] border-b border-[#E5DFD5] flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#78716C]">
                          کالکشن‌های آتلیه نوآره
                        </span>
                        <span className="font-editorial text-[11px] tracking-[0.18em] text-[#B5945B]">
                          ATELIER
                        </span>
                      </div>
                      <div className="py-1.5 max-h-[70dvh] overflow-y-auto">
                        {topCategories.map((cat) => {
                          const subcats = childrenByParentId.get(cat.id) || [];
                          const hasChildren = subcats.length > 0;
                          const isExpanded = expandedCatId === cat.id;

                          return (
                            <div key={cat.id} className="px-1.5">
                              {hasChildren ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedCatId(isExpanded ? null : cat.id)
                                    }
                                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                                      isExpanded
                                        ? 'bg-[#F2EFE9] text-[#121110]'
                                        : 'text-[#1C1917] hover:bg-[#FAF8F5]'
                                    }`}
                                  >
                                    <span>{cat.nameFa}</span>
                                    <span className="flex items-center gap-1 text-[11px] text-[#78716C]">
                                      <span>{toPersianDigits(subcats.length)} زیرشاخه</span>
                                      <ChevronDown
                                        className={`w-3.5 h-3.5 text-[#B5945B] transition-transform duration-200 ${
                                          isExpanded ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </span>
                                  </button>

                                  <AnimatePresence initial={false}>
                                    {isExpanded && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.18, ease: 'easeOut' }}
                                        className="overflow-hidden"
                                      >
                                        <div className="mr-3 my-1 pr-3 border-r-2 border-[#B5945B]/50 flex flex-col gap-0.5">
                                          <a
                                            href={`/category/${cat.slug}`}
                                            onClick={(e) => {
                                              e.preventDefault();
                                              handleNav(`/category/${cat.slug}`);
                                            }}
                                            className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-[#121110] hover:bg-[#F2EFE9] transition-colors"
                                          >
                                            <span>همه {cat.nameFa}</span>
                                            <ChevronLeft className="w-3.5 h-3.5 text-[#B5945B]" />
                                          </a>
                                          {subcats.map((sub) => (
                                            <a
                                              key={sub.id}
                                              href={`/category/${sub.slug}`}
                                              onClick={(e) => {
                                                e.preventDefault();
                                                handleNav(`/category/${sub.slug}`);
                                              }}
                                              className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                                                route === `/category/${sub.slug}`
                                                  ? 'bg-[#121110] text-[#FAF8F5] font-medium'
                                                  : 'text-[#1C1917]/85 hover:bg-[#F2EFE9] hover:text-[#121110]'
                                              }`}
                                            >
                                              <span>{sub.nameFa}</span>
                                            </a>
                                          ))}
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </>
                              ) : (
                                <a
                                  href={`/category/${cat.slug}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleNav(`/category/${cat.slug}`);
                                  }}
                                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors ${
                                    route === `/category/${cat.slug}`
                                      ? 'bg-[#F2EFE9] text-[#121110] font-medium'
                                      : 'text-[#1C1917] hover:bg-[#FAF8F5]'
                                  }`}
                                >
                                  <span>{cat.nameFa}</span>
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <a
              href="/track"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/track');
              }}
              className={`relative px-3.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors duration-200 ${
                route === '/track' ? 'text-[#121110]' : 'hover:text-[#121110] hover:bg-[#FAF8F5]/70'
              }`}
            >
              پیگیری سفارش
              {route === '/track' && (
                <motion.span
                  layoutId="noire-nav-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-3 bottom-0.5 h-[2px] bg-[#B5945B] rounded-full"
                />
              )}
            </a>

            <a
              href="/favorites"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/favorites');
              }}
              className={`relative px-3.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors duration-200 flex items-center gap-1.5 ${
                route === '/favorites'
                  ? 'text-[#121110]'
                  : 'hover:text-[#121110] hover:bg-[#FAF8F5]/70'
              }`}
            >
              <span>علاقه‌مندی‌ها</span>
              {favoriteIds.length > 0 && (
                <span className="text-xs text-[#B5945B] tabular-nums">
                  ({toPersianDigits(favoriteIds.length)})
                </span>
              )}
              {route === '/favorites' && (
                <motion.span
                  layoutId="noire-nav-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-3 bottom-0.5 h-[2px] bg-[#B5945B] rounded-full"
                />
              )}
            </a>
          </nav>

          {/* Zone 3: Quick Search + Account + Luxury Bag CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="جستجوی سریع"
              className="p-2 text-[#1C1917] bg-[#FFFFFF]/80 border border-[#E5DFD5] hover:border-[#B5945B] rounded-xl transition-colors shrink-0"
            >
              <Search className="w-4 h-4 text-[#B5945B]" />
            </button>

            {customer ? (
              <button
                type="button"
                onClick={() => handleNav('/account')}
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-[#FFFFFF]/80 border border-[#E5DFD5] hover:border-[#B5945B] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5 text-[#B5945B]" />
                <span>{customer.fullName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-[#FFFFFF]/80 border border-[#E5DFD5] hover:border-[#B5945B] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5 text-[#B5945B]" />
                <span>ورود / ثبت‌نام</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="group flex items-center gap-2 px-4 py-2 bg-[#121110] text-[#FAF8F5] text-xs font-medium rounded-xl border border-[#121110] hover:border-[#B5945B]/70 hover:bg-[#1E1C1A] transition-all duration-200 shadow-xs whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 text-[#B5945B] transition-transform duration-200 group-hover:-translate-y-0.5" />
              <span>سبد خرید</span>
              <span className="tabular-nums text-[#D8C39E]">
                ({toPersianDigits(totalQty)})
              </span>
            </button>
          </div>
        </div>
      </header>

      {mobileDrawerPortal}
      {searchOverlayPortal}
    </>
  );
}
