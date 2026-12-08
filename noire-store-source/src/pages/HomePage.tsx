import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ProductCard } from '../components/ProductCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { useSeo } from '../lib/seo.ts';
import type { Product } from '../lib/types.ts';

export function HomePage() {
  const { bootstrap, navigate } = useStore();
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCategoryId, setExpandedCategoryId] = useState<number | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ products: Product[] }>('/api/store/products?featured=true')
      .then((res) => {
        if (active) setFeaturedProducts(res.products.slice(0, 6));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const homepage = bootstrap?.homepageContent;
  const allCategories = bootstrap?.categories || [];

  const heroSlides = useMemo(() => {
    const primaryUrl =
      homepage?.heroImageUrl || '/src/assets/images/hero_female_model_1796633058293.jpg';
    const slides = [
      {
        url: primaryUrl,
        alt: homepage?.heroTitleFa || 'مدل اکسسوری‌های لوکس نوآره',
        badge: 'لوک‌بوک فصل جدید',
        caption: 'انتخاب‌های برگزیده آتلیه نوآره',
        href: '/shop',
      },
      {
        url: '/src/assets/images/hero_jewelry_atelier_1796743345018.jpg',
        alt: 'کالکشن زیورآلات طلایی دست‌ساز نوآره',
        badge: 'کالکشن زیورآلات',
        caption: 'گردنبندها و دستبندهای آبکاری طلای ۱۸ عیار',
        href: '/category/jewelry',
      },
      {
        url: '/src/assets/images/hero_leather_eyewear_1796743343601.jpg',
        alt: 'کیف چرم طبیعی، ساعت و عینک آفتابی نوآره',
        badge: 'چرم، ساعت و عینک',
        caption: 'کیف‌های چرم دست‌دوز و فریم‌های استات ایتالیایی',
        href: '/category/bags',
      },
    ];
    return slides.filter((s, idx, arr) => arr.findIndex((x) => x.url === s.url) === idx);
  }, [homepage?.heroImageUrl, homepage?.heroTitleFa]);

  useEffect(() => {
    if (heroPaused || heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [heroPaused, heroSlides.length]);

  const activeSlide = heroSlides[heroIndex % heroSlides.length] || heroSlides[0];

  const homeJsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'OnlineStore',
        name: 'نوآره | NOIRÉ',
        alternateName: 'آتلیه اکسسوری نوآره',
        description:
          homepage?.heroSubtitleFa ||
          'فروشگاه تخصصی اکسسوری‌های لوکس شامل زیورآلات دست‌ساز، کیف چرم طبیعی، عینک و شال ابریشمی با ارسال تیپاکس در ایران.',
        areaServed: 'IR',
        availableLanguage: ['fa'],
        url: typeof window !== 'undefined' ? window.location.origin : undefined,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: bootstrap?.storeSettings?.supportPhone || '02122004500',
          contactType: 'customer service',
          areaServed: 'IR',
          availableLanguage: 'Persian',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'نوآره | NOIRÉ',
        url: typeof window !== 'undefined' ? window.location.origin : undefined,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${typeof window !== 'undefined' ? window.location.origin : ''}/shop?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
    [homepage?.heroSubtitleFa, bootstrap?.storeSettings?.supportPhone]
  );

  useSeo({
    title: 'نوآره | خرید آنلاین اکسسوری لوکس، زیورآلات و کیف',
    description:
      'خرید اینترنتی اکسسوری‌های لوکس نوآره شامل زیورآلات دست‌ساز، کیف چرم طبیعی، ساعت و شال ابریشمی با بسته‌بندی هدیه و ارسال مطمئن تیپاکس به سراسر ایران.',
    canonicalPath: '/',
    ogImage: activeSlide?.url,
    jsonLd: homeJsonLd,
  });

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

  const expandedCategory = topCategories.find((c) => c.id === expandedCategoryId) || null;
  const expandedSubcategories = expandedCategory
    ? childrenByParentId.get(expandedCategory.id) || []
    : [];

  return (
    <div className="space-y-20">
      {/* 1. Editorial Hero with Auto-Rotating Lookbook Photography */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl overflow-hidden shadow-xs"
        >
          <div className="lg:col-span-5 p-8 sm:p-12 lg:p-14 flex flex-col justify-center gap-6">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="text-xs font-medium tracking-wide text-[#B5945B]"
            >
              {homepage?.heroKickerFa || 'کالکشن منتخب آتلیه نوآره'}
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.14 }}
              className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#121110] leading-[1.35] [text-wrap:balance]"
            >
              {homepage?.heroTitleFa || 'ظرافتِ خاموش در هر جزئیات'}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
              className="text-sm sm:text-base text-[#1C1917]/75 leading-8 max-w-xl"
            >
              {homepage?.heroSubtitleFa ||
                'منتخبی از زیورآلات، کیف‌های چرم طبیعی، عینک‌های دست‌ساز، ساعت و شال‌های ابریشمی با طراحی ماندگار.'}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.26 }}
              className="flex flex-wrap items-center gap-4 pt-2"
            >
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="group px-6 py-3 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#292524] active:scale-[0.98] transition-all duration-200 flex items-center gap-2 whitespace-nowrap shadow-xs"
              >
                <span>{homepage?.heroCtaTextFa || 'مشاهده کالکشن'}</span>
                <ArrowLeft className="w-4 h-4 text-[#B5945B] transition-transform duration-200 group-hover:-translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/track')}
                className="px-5 py-3 bg-transparent border border-[#121110]/25 text-[#121110] rounded-xl text-sm font-medium hover:border-[#121110] hover:bg-[#FAF8F5]/60 active:scale-[0.98] transition-all duration-200 whitespace-nowrap"
              >
                پیگیری سفارش
              </button>
            </motion.div>
          </div>

          <div
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            className="lg:col-span-7 relative min-h-[320px] sm:min-h-[440px] lg:min-h-[540px] bg-[#E5DFD5] overflow-hidden group"
          >
            <AnimatePresence mode="sync">
              <motion.div
                key={activeSlide.url}
                initial={{ opacity: 0, scale: 1.035 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0"
              >
                <SafeImage
                  src={activeSlide.url}
                  alt={activeSlide.alt}
                  loading="eager"
                  className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                />
              </motion.div>
            </AnimatePresence>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#121110]/55 via-[#121110]/15 to-transparent" />

            <div className="absolute inset-x-4 bottom-4 z-10 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => navigate(activeSlide.href)}
                className="px-3.5 py-2 rounded-lg bg-[#FAF8F5]/90 backdrop-blur-sm border border-[#E5DFD5] text-right hover:bg-[#FFFFFF] transition-colors"
              >
                <p className="text-[10px] font-medium text-[#B5945B]">{activeSlide.badge}</p>
                <p className="text-xs font-medium text-[#121110] mt-0.5 flex items-center gap-1.5">
                  <span>{activeSlide.caption}</span>
                  <ArrowLeft className="w-3.5 h-3.5 text-[#78716C]" />
                </p>
              </button>

              {heroSlides.length > 1 && (
                <div className="flex items-center gap-2 bg-[#121110]/60 backdrop-blur-sm px-2.5 py-1.5 rounded-lg border border-[#FAF8F5]/15">
                  <button
                    type="button"
                    aria-label="تصویر قبلی"
                    onClick={() =>
                      setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                    }
                    className="p-1 text-[#FAF8F5]/80 hover:text-[#FAF8F5]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    {heroSlides.map((s, idx) => (
                      <button
                        key={s.url}
                        type="button"
                        aria-label={`اسلاید ${idx + 1}`}
                        onClick={() => setHeroIndex(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          idx === heroIndex % heroSlides.length
                            ? 'w-5 bg-[#B5945B]'
                            : 'w-1.5 bg-[#FAF8F5]/50 hover:bg-[#FAF8F5]/80'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="تصویر بعدی"
                    onClick={() => setHeroIndex((prev) => (prev + 1) % heroSlides.length)}
                    className="p-1 text-[#FAF8F5]/80 hover:text-[#FAF8F5]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Service Trust Strip */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6"
        >
          <div className="flex items-center gap-3 p-4 bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl hover:border-[#B5945B]/50 hover:-translate-y-0.5 transition-all duration-200">
            <Truck className="w-5 h-5 text-[#B5945B] shrink-0" strokeWidth={1.6} />
            <div>
              <p className="text-sm font-medium text-[#1C1917]">ارسال مطمئن با تیپاکس</p>
              <p className="text-xs text-[#78716C] mt-0.5">امکان پرداخت کرایه ارسال به‌صورت آنلاین یا در محل</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl hover:border-[#B5945B]/50 hover:-translate-y-0.5 transition-all duration-200">
            <ShieldCheck className="w-5 h-5 text-[#B5945B] shrink-0" strokeWidth={1.6} />
            <div>
              <p className="text-sm font-medium text-[#1C1917]">تضمین اصالت و متریال</p>
              <p className="text-xs text-[#78716C] mt-0.5">کنترل کیفیت دقیق پیش از بسته‌بندی اختصاصی</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl hover:border-[#B5945B]/50 hover:-translate-y-0.5 transition-all duration-200">
            <Sparkles className="w-5 h-5 text-[#B5945B] shrink-0" strokeWidth={1.6} />
            <div>
              <p className="text-sm font-medium text-[#1C1917]">بسته‌بندی هدیه آتلیه نوآره</p>
              <p className="text-xs text-[#78716C] mt-0.5">ارسال تمام سفارش‌ها در جعبه و ساک اختصاصی</p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 2. Independent Categories Showcase with Interactive Subcategory Expansion */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.4 }}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs text-[#78716C] mb-1">دسته‌بندی‌های منتخب</p>
            <h2 className="text-2xl font-semibold text-[#121110]">انتخاب بر اساس سبک</h2>
          </div>
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="text-sm font-medium text-[#1C1917] hover:text-[#B5945B] transition-colors flex items-center gap-1"
          >
            <span>همه محصولات</span>
            <ArrowLeft className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {topCategories.map((cat, idx) => {
            const subcats = childrenByParentId.get(cat.id) || [];
            const hasSubcategories = subcats.length > 0;
            const isExpanded = expandedCategoryId === cat.id;

            return (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (hasSubcategories) {
                      setExpandedCategoryId(isExpanded ? null : cat.id);
                    } else {
                      navigate(`/category/${cat.slug}`);
                    }
                  }}
                  aria-expanded={hasSubcategories ? isExpanded : undefined}
                  className={`w-full text-center group bg-[#FFFFFF] border rounded-xl overflow-hidden hover:-translate-y-1 transition-all duration-200 ${
                    isExpanded
                      ? 'border-[#B5945B] shadow-md ring-1 ring-[#B5945B]/30'
                      : 'border-[#E5DFD5] hover:border-[#B5945B]/60 hover:shadow-sm'
                  }`}
                >
                  <div className="aspect-[4/3] bg-[#F2EFE9] overflow-hidden relative">
                    <SafeImage
                      src={cat.imageUrl}
                      alt={cat.nameFa}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                    />
                  </div>
                  <div className="p-3.5 flex flex-col items-center justify-center gap-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-[#1C1917] group-hover:text-[#B5945B] transition-colors">
                        {cat.nameFa}
                      </h3>
                      {hasSubcategories && (
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[#B5945B] transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </div>
                    {hasSubcategories && (
                      <p className="text-[11px] text-[#78716C] line-clamp-1">
                        {subcats.map((s) => s.nameFa).join(' · ')}
                      </p>
                    )}
                  </div>
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Animated Subcategory Reveal Drawer (e.g. clicking زیورآلات opens دستبند, انگشتر, گردنبند, گوشواره) */}
        <AnimatePresence initial={false}>
          {expandedCategory && expandedSubcategories.length > 0 && (
            <motion.div
              key={expandedCategory.id}
              initial={{ opacity: 0, height: 0, y: -8 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="mt-5 p-5 sm:p-6 bg-[#F2EFE9]/85 border border-[#B5945B]/45 rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <p className="text-[11px] text-[#B5945B] font-medium">زیرشاخه‌های تخصصی</p>
                    <h3 className="text-base sm:text-lg font-semibold text-[#121110]">
                      کالکشن {expandedCategory.nameFa}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/category/${expandedCategory.slug}`)}
                    className="px-4 py-2 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium hover:bg-[#292524] transition-colors flex items-center gap-1.5"
                  >
                    <span>مشاهده همه {expandedCategory.nameFa}</span>
                    <ArrowLeft className="w-3.5 h-3.5 text-[#B5945B]" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {expandedSubcategories.map((sub, i) => (
                    <motion.button
                      key={sub.id}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: i * 0.04 }}
                      onClick={() => navigate(`/category/${sub.slug}`)}
                      className="group text-right p-3.5 bg-[#FFFFFF] border border-[#E5DFD5] hover:border-[#B5945B] rounded-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs flex items-center gap-3.5"
                    >
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#F2EFE9] border border-[#E5DFD5] shrink-0">
                        <SafeImage
                          src={sub.imageUrl}
                          alt={sub.nameFa}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.06]"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#121110] group-hover:text-[#B5945B] transition-colors truncate">
                            {sub.nameFa}
                          </span>
                          <ArrowLeft className="w-4 h-4 text-[#78716C] group-hover:text-[#B5945B] group-hover:-translate-x-0.5 transition-all shrink-0" />
                        </div>
                        {sub.descriptionFa && (
                          <p className="text-xs text-[#78716C] line-clamp-1 leading-5">
                            {sub.descriptionFa}
                          </p>
                        )}
                      </div>
                    </motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* 3. Featured Collection */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.4 }}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs text-[#78716C] mb-1">پیشنهاد ویژه آتلیه</p>
            <h2 className="text-2xl font-semibold text-[#121110]">برگزیده‌های نوآره</h2>
          </div>
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="text-sm font-medium text-[#1C1917] hover:text-[#B5945B] transition-colors flex items-center gap-1"
          >
            <span>مشاهده فروشگاه</span>
            <ArrowLeft className="w-4 h-4" />
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-96 bg-[#F2EFE9] border border-[#E5DFD5] rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProducts.map((product, idx) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
              >
                <ProductCard product={product} />
              </motion.div>
            ))}
          </div>
        )}
      </motion.section>

      {/* 4. Craftsmanship / Brand Story */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.4 }}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-hidden">
          <div className="lg:col-span-6 relative min-h-[280px] bg-[#F2EFE9] overflow-hidden group">
            <SafeImage
              src={
                homepage?.storyImageUrl ||
                '/src/assets/images/product_gold_jewelry_1796633058316.jpg'
              }
              alt={homepage?.storyTitleFa || 'داستان طراحی نوآره'}
              className="w-full h-full object-cover lg:absolute lg:inset-0 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          </div>
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center gap-5">
            <p className="text-xs text-[#B5945B] font-medium">فلسفه طراحی نوآره</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#121110] leading-snug [text-wrap:balance]">
              {homepage?.storyTitleFa || 'ساخته‌شده برای ماندگاری، نه نمایشِ لحظه‌ای'}
            </h2>
            <p className="text-sm sm:text-base text-[#1C1917]/75 leading-8">
              {homepage?.storyBodyFa}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-5 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#292524] active:scale-[0.98] transition-all duration-200"
              >
                کاوش در تمام اکسسوری‌ها
              </button>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
