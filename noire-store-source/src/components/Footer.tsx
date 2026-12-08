import React from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { toPersianDigits } from '../shared/jalali.ts';

export function Footer() {
  const { bootstrap, navigate } = useStore();
  const settings = bootstrap?.storeSettings;
  const categories = (bootstrap?.categories || []).filter((c) => !c.parentId);

  return (
    <footer className="bg-[#121110] text-[#FAF8F5] mt-20 border-t border-[#292524]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div>
          <div className="flex items-center gap-2.5 mb-4">
            <span className="font-editorial text-2xl font-semibold tracking-[0.16em] text-[#FAF8F5]">
              {settings?.brandLatin || 'NOIRÉ'}
            </span>
            <span className="text-xs text-[#B5945B]">{settings?.brandPersian || 'نوآره'}</span>
          </div>
          <p className="text-sm text-[#FAF8F5]/70 leading-7">
            {settings?.taglineFa || 'اکسسوری‌های منتخب با ظرافت معمارانه و متریال ماندگار'}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#D8C39E] mb-4">دسته‌بندی محصولات</h3>
          <ul className="space-y-2.5 text-sm text-[#FAF8F5]/75">
            {categories.map((cat) => (
              <li key={cat.id}>
                <a
                  href={`/category/${cat.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/category/${cat.slug}`);
                  }}
                  className="hover:text-[#FAF8F5] transition-colors"
                >
                  {cat.nameFa}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#D8C39E] mb-4">راهنمای خرید و خدمات</h3>
          <ul className="space-y-2.5 text-sm text-[#FAF8F5]/75">
            <li>
              <a
                href="/guide/size"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/guide/size');
                }}
                className="hover:text-[#FAF8F5] transition-colors"
              >
                راهنمای سایز انگشتر و دستبند
              </a>
            </li>
            <li>
              <a
                href="/guide/care"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/guide/care');
                }}
                className="hover:text-[#FAF8F5] transition-colors"
              >
                مراقبت از زیورآلات و چرم
              </a>
            </li>
            <li>
              <a
                href="/guide/shipping-returns"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/guide/shipping-returns');
                }}
                className="hover:text-[#FAF8F5] transition-colors"
              >
                قوانین ارسال و مرجوعی
              </a>
            </li>
            <li>
              <a
                href="/track"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/track');
                }}
                className="hover:text-[#FAF8F5] transition-colors"
              >
                پیگیری وضعیت سفارش
              </a>
            </li>
            <li>
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/about');
                }}
                className="hover:text-[#FAF8F5] transition-colors"
              >
                درباره آتلیه نوآره
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#D8C39E] mb-4">ارتباط و ارسال</h3>
          <div className="space-y-2.5 text-sm text-[#FAF8F5]/75">
            <p className="tabular-nums">
              تلفن پشتیبانی:{' '}
              <span dir="ltr" className="inline-block text-[#FAF8F5]">
                {toPersianDigits(settings?.supportPhone || '02122004500')}
              </span>
            </p>
            <p>
              ایمیل:{' '}
              <span dir="ltr" className="inline-block text-[#FAF8F5]">
                {settings?.supportEmail || 'care@noire-atelier.ir'}
              </span>
            </p>
            <p>
              اینستاگرام:{' '}
              <span dir="ltr" className="inline-block text-[#FAF8F5]">
                {settings?.instagramHandle || '@noire.atelier'}
              </span>
            </p>
            <p className="text-xs text-[#FAF8F5]/55 pt-1">
              ارسال سراسری با شرکت تیپاکس (TIPAX)
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#292524] py-5 px-4 text-center text-xs text-[#FAF8F5]/55">
        تمامی حقوق مادی و معنوی متعلق به فروشگاه {settings?.brandPersian || 'نوآره'} ({settings?.brandLatin || 'NOIRÉ'}) است.
      </div>
    </footer>
  );
}
