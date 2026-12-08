import React from 'react';
import { ArrowRight, Gift, Ruler, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { motion } from 'motion/react';
import { SafeImage } from '../components/SafeImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { useSeo } from '../lib/seo.ts';
import { formatToman, toPersianDigits } from '../shared/jalali.ts';

function GuideShell({
  kicker,
  title,
  subtitle,
  children,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { navigate } = useStore();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="pb-6 border-b border-[#E5DFD5] space-y-2.5"
      >
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="inline-flex items-center gap-1.5 text-xs text-[#78716C] hover:text-[#121110] transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>بازگشت به فروشگاه</span>
        </button>
        <div className="flex items-baseline gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#121110]">{title}</h1>
          <span className="font-editorial text-xs tracking-[0.22em] text-[#B5945B] uppercase">
            {kicker}
          </span>
        </div>
        <p className="text-sm text-[#78716C] leading-7 max-w-2xl">{subtitle}</p>
      </motion.div>
      {children}
    </div>
  );
}

export function SizeGuidePage() {
  useSeo({
    title: 'راهنمای سایز انگشتر و دستبند | فروشگاه اکسسوری نوآره',
    description:
      'جدول استاندارد سایز انگشتر و دستبند به میلی‌متر و سانتی‌متر و روش دقیق اندازه‌گیری سایز دست در منزل برای خرید مطمئن از آتلیه نوآره.',
    canonicalPath: '/guide/size',
  });

  const ringSizes = [
    { fa: '۵۰ (۵.۵)', circumference: '۵۰ میلی‌متر', diameter: '۱۵.۹ میلی‌متر' },
    { fa: '۵۲ (۶)', circumference: '۵۲ میلی‌متر', diameter: '۱۶.۵ میلی‌متر' },
    { fa: '۵۴ (۷)', circumference: '۵۴ میلی‌متر', diameter: '۱۷.۲ میلی‌متر' },
    { fa: '۵۶ (۸)', circumference: '۵۶ میلی‌متر', diameter: '۱۷.۸ میلی‌متر' },
    { fa: '۵۸ (۸.۵)', circumference: '۵۸ میلی‌متر', diameter: '۱۸.۵ میلی‌متر' },
  ];

  const braceletSizes = [
    { label: 'سایز S/M (ظریف تا متوسط)', wrist: '۱۴.۵ تا ۱۶.۵ سانتی‌متر', fit: 'بنگل‌ها و زنجیرهای قابل تنظیم ۱۶ تا ۱۷.۵ سانتی‌متر' },
    { label: 'سایز M/L (متوسط تا آزاد)', wrist: '۱۷ تا ۱۸.۵ سانتی‌متر', fit: 'بنگل‌ها و دستبندهای ۱۸ تا ۱۹.۵ سانتی‌متر' },
  ];

  return (
    <GuideShell
      kicker="SIZE & FIT GUIDE"
      title="راهنمای انتخاب سایز انگشتر و دستبند"
      subtitle="برای انتخاب دقیق‌ترین سایز، اندازه دور انگشت یا مچ دست خود را مطابق روش زیر اندازه‌گیری کنید."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5DFD5]">
            <Ruler className="w-4 h-4 text-[#B5945B]" />
            <h2 className="text-base font-semibold text-[#121110]">جدول استاندارد سایز انگشتر</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-right">
              <thead>
                <tr className="border-b border-[#E5DFD5] text-[#78716C]">
                  <th className="py-2.5 font-medium">سایز در فروشگاه</th>
                  <th className="py-2.5 font-medium">محیط دور انگشت</th>
                  <th className="py-2.5 font-medium">قطر داخلی رینگ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD5] tabular-nums">
                {ringSizes.map((row) => (
                  <tr key={row.fa}>
                    <td className="py-3 font-semibold text-[#121110]">{row.fa}</td>
                    <td className="py-3 text-[#1C1917]">{row.circumference}</td>
                    <td className="py-3 text-[#78716C]">{row.diameter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-[#F2EFE9] border border-[#E5DFD5] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#121110]">روش ساده اندازه‌گیری در منزل</h2>
          <ol className="space-y-3 text-xs sm:text-sm text-[#1C1917]/85 leading-7 list-decimal pr-4">
            <li>یک نوار کاغذی باریک (حدود ۵ میلی‌متر عرض) را بدون کشیدگی بیش‌ازحد دور پایه انگشت بپیچید.</li>
            <li>نقطه تلاقی کاغذ را با خودکار علامت بزنید و طول آن را با خط‌کش بر حسب میلی‌متر بخوانید.</li>
            <li>در مدل‌های پهن‌تر مثل انگشتر سیگنت، اگر بین دو سایز هستید، سایز بزرگ‌تر را برگزینید.</li>
          </ol>
        </section>
      </div>

      <section className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#121110]">سایزبندی دستبند و بنگل</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {braceletSizes.map((item) => (
            <div key={item.label} className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5] space-y-1.5">
              <p className="text-sm font-semibold text-[#121110]">{item.label}</p>
              <p className="text-xs text-[#78716C] tabular-nums">محیط مچ: {item.wrist}</p>
              <p className="text-xs text-[#1C1917] tabular-nums">{item.fit}</p>
            </div>
          ))}
        </div>
      </section>
    </GuideShell>
  );
}

export function CareGuidePage() {
  useSeo({
    title: 'راهنمای مراقبت از زیورآلات، چرم و شال | نوآره',
    description:
      'اصول نگهداری و افزایش ماندگاری زیورآلات آبکاری طلا ۱۸ عیار، مروارید طبیعی، کیف چرم ایتالیایی، عینک آفتابی و شال ابریشمی نوآره.',
    canonicalPath: '/guide/care',
  });

  const pillars = [
    {
      title: 'زیورآلات آبکاری طلای ۱۸ عیار و استیل ۳۱۶',
      points: [
        'پیش از تماس با عطر، لوسیون، اسپری و آب استخر یا حمام زیورآلات خود را خارج کنید.',
        'پس از استفاده، سطح قطعه را با دستمال نرم بدون پرز تمیز کرده و در جعبه اختصاصی نوآره یا کیسه پارچه‌ای نگهداری کنید.',
      ],
    },
    {
      title: 'مروارید طبیعی و سنگ‌های ظریف',
      points: [
        'مروارید سطحی زنده دارد؛ همیشه پس از زدن آرایش و عطر، زیورآلات مرواریدی را به عنوان آخرین مرحله بپوشید.',
        'از نگهداری مروارید در کنار قطعات فلزی تیز بدون محافظ پارچه‌ای خودداری کنید.',
      ],
    },
    {
      title: 'کیف‌های چرم طبیعی ایتالیایی',
      points: [
        'برای حفظ فرم هندسی کیف، هنگام عدم استفاده داخل آن را با کاغذ ابریشم پر کرده و درون کاور پارچه‌ای قرار دهید.',
        'از تابش مستقیم آفتاب طولانی‌مدت و رطوبت شدید دور نگه دارید؛ برای پاک‌سازی تنها از دستمال خشک یا مرطوب بسیار ملایم استفاده کنید.',
      ],
    },
    {
      title: 'عینک آفتابی استات و شال ابریشم',
      points: [
        'عدسی عینک را فقط با دستمال میکروفایبر و آب ولرم تمیز کنید؛ از الکل یا پاک‌کننده شیشه خانگی استفاده نکنید.',
        'شال‌های ابریشمی توییل را به‌صورت دستی با آب سرد و شوینده ملایم شسته و در سایه روی سطح صاف خشک نمایید.',
      ],
    },
  ];

  return (
    <GuideShell
      kicker="ATELIER CARE"
      title="راهنمای مراقبت و نگهداری اکسسوری‌ها"
      subtitle="رعایت چند نکته ساده باعث می‌شود درخشش آبکاری، لطافت چرم و اصالت متریال قطعات نوآره سال‌ها مانند روز اول باقی بماند."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {pillars.map((pillar) => (
          <section key={pillar.title} className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B5945B] shrink-0" />
              <h2 className="text-base font-semibold text-[#121110]">{pillar.title}</h2>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-[#1C1917]/85 leading-7 list-disc pr-4">
              {pillar.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </GuideShell>
  );
}

export function ShippingReturnsPage() {
  const { bootstrap } = useStore();
  const ship = bootstrap?.shippingSummary;

  useSeo({
    title: 'قوانین ارسال تیپاکس، بسته‌بندی و مرجوعی | نوآره',
    description:
      'شرایط ارسال سراسری سفارش‌ها با تیپاکس، بسته‌بندی هدیه اختصاصی و ۷ روز ضمانت تعویض در فروشگاه اکسسوری نوآره.',
    canonicalPath: '/guide/shipping-returns',
  });

  return (
    <GuideShell
      kicker="DISPATCH & POLICY"
      title="قوانین ارسال تیپاکس، ضمانت و مرجوعی"
      subtitle="تمامی سفارش‌های آتلیه نوآره پیش از ارسال از نظر سلامت ظاهری، قفل‌ها و بسته‌بندی کنترل کیفیت می‌شوند."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-2.5">
          <Truck className="w-5 h-5 text-[#B5945B]" />
          <h2 className="text-base font-semibold text-[#121110]">ارسال سراسری با تیپاکس</h2>
          <p className="text-xs sm:text-sm text-[#78716C] leading-7 tabular-nums">
            هزینه ارسال ثابت تیپاکس در سراسر کشور{' '}
            {formatToman(ship?.fixedFeeToman || 85000)} است و برای سفارش‌های بالای{' '}
            {formatToman(ship?.freeShippingMinOrderToman || 3500000)} ارسال به‌صورت رایگان انجام می‌شود.
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-2.5">
          <Gift className="w-5 h-5 text-[#B5945B]" />
          <h2 className="text-base font-semibold text-[#121110]">بسته‌بندی هدیه اختصاصی</h2>
          <p className="text-xs sm:text-sm text-[#78716C] leading-7">
            تمام سفارش‌ها بدون هزینه اضافی داخل جعبه سخت آتلیه، کاغذ ابریشم و کارت مراقبت محصول ارسال می‌گردند.
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-2.5">
          <ShieldCheck className="w-5 h-5 text-[#B5945B]" />
          <h2 className="text-base font-semibold text-[#121110]">۷ روز ضمانت تعویض</h2>
          <p className="text-xs sm:text-sm text-[#78716C] leading-7">
            در صورت عدم تطابق سایز یا وجود هرگونه ایراد فیزیکی هنگام تحویل، تا ۷ روز کاری با حفظ پلمپ بسته‌بندی امکان تعویض وجود دارد (به جز گوشواره به دلایل بهداشتی).
          </p>
        </div>
      </div>
    </GuideShell>
  );
}

export function AboutAtelierPage() {
  const { bootstrap, navigate } = useStore();
  const home = bootstrap?.homepageContent;
  const settings = bootstrap?.storeSettings;

  useSeo({
    title: 'درباره آتلیه نوآره (NOIRÉ) | داستان برند و ارتباط با ما',
    description:
      'آشنایی با فلسفه طراحی آتلیه نوآره، استاندارد انتخاب متریال زیورآلات و کیف‌های چرمی و اطلاعات تماس پشتیبانی فروشگاه.',
    canonicalPath: '/about',
    ogImage: home?.storyImageUrl,
  });

  return (
    <GuideShell
      kicker="MAISON NOIRÉ"
      title="درباره آتلیه نوآره"
      subtitle={settings?.taglineFa || 'اکسسوری‌های منتخب با ظرافت معمارانه و متریال ماندگار'}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-hidden">
        <div className="lg:col-span-6 relative min-h-[280px] bg-[#F2EFE9]">
          <SafeImage
            src={home?.storyImageUrl || '/src/assets/images/product_gold_jewelry_1796633058316.jpg'}
            alt="آتلیه نوآره"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
        </div>
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center gap-5">
          <h2 className="text-xl sm:text-2xl font-semibold text-[#121110]">
            {home?.storyTitleFa || 'ساخته‌شده برای ماندگاری، نه نمایشِ لحظه‌ای'}
          </h2>
          <p className="text-sm text-[#1C1917]/80 leading-8">
            {home?.storyBodyFa ||
              'در آتلیه نوآره هر قطعه بر پایه تناسب فرم، سنگینی متعادل و بافت اصیل متریال انتخاب می‌شود.'}
          </p>
          <div className="pt-2 border-t border-[#E5DFD5] space-y-1.5 text-xs text-[#78716C] tabular-nums">
            <p>
              تلفن آتلیه: <span dir="ltr">{toPersianDigits(settings?.supportPhone || '02122004500')}</span>
            </p>
            <p>
              ایمیل پشتیبانی: <span dir="ltr">{settings?.supportEmail || 'care@noire-atelier.ir'}</span>
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-6 py-2.5 bg-[#121110] text-[#FAF8F5] rounded-xl text-sm font-medium hover:bg-[#292524] transition-colors"
            >
              کاوش در کالکشن نوآره
            </button>
          </div>
        </div>
      </div>
    </GuideShell>
  );
}
