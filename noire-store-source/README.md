# NOIRÉ (نوآره) — فروشگاه اکسسوری‌های لوکس

پلتفرم تمام‌استک فروش آنلاین اکسسوری **NOIRÉ (نوآره)** با پشتیبانی کامل از زبان فارسی، چیدمان راست‌به‌چپ (RTL)، تقویم شمسی و منطقه زمانی تهران (`Asia/Tehran`)، واحد پول **تومان** (تمام مبالغ در پایگاه داده به‌صورت عدد صحیح تومان ذخیره می‌شوند)، سبد خرید ماندگار، رزرو اتمیک موجودی انبار و پنل مدیریت مبتنی بر نقش (RBAC).

---

## پشته فناوری (Technology Stack)

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion, Lucide Icons
- **Backend**: Node.js, Express.js, Zod, Multer, Cookie-Parser
- **Database**: SQLite (`better-sqlite3` با حالت WAL و تراکنش‌های `BEGIN IMMEDIATE`) + Drizzle ORM و فایل‌های Migration
- **Security**: هش رمز عبور با `scrypt`، نشست‌های `HttpOnly; Secure; SameSite=None; Partitioned`، هدر محافظتی `X-Requested-With`، محدودسازی نرخ درخواست (Rate Limiting)، اعتبارسنجی بایت‌های جادویی تصویر (Magic Bytes) و کنترل دسترسی RBAC سمت سرور.

---

## ۱. پیش‌نیازها و نصب (Installation)

1. اطمینان حاصل کنید **Node.js v20+** و **npm** نصب است.
2. وابستگی‌ها را نصب کنید:
   ```bash
   npm install
   ```
3. فایل تنظیمات محیط را از نمونه آماده بسازید:
   ```bash
   cp .env.example .env
   ```
4. مقادیر `.env` را بر اساس محیط اجرا تنظیم کنید (در محیط توسعه مقادیر پیش‌فرض آماده است).

---

## ۲. راه‌اندازی پایگاه داده و مهاجرت‌ها (Database Setup)

- فایل‌های ساختار و Migration در مسیر `src/db/schema.ts` و `drizzle/` قرار دارند.
- برای اجرای Migration و تولید پایگاه داده SQLite:
  ```bash
  npm run db:migrate
  ```
- برای تولید Migration جدید پس از تغییر اسکیما:
  ```bash
  npm run db:generate
  ```
- داده‌های اولیه (تنظیمات فروشگاه، محتوای صفحه اصلی، دسته‌بندی‌ها، محصولات نمونه، تنظیمات تیپاکس، کدهای تخفیف و نقش‌های مدیریتی) هنگام اولین اجرای سرور به‌صورت خودکار در جدول‌ها ثبت می‌شوند.

**نکته پشتیبان‌گیری (Backup):** در محیط عملیاتی، از فایل پایگاه داده (`DATABASE_PATH`) و پوشه تصاویر بارگذاری‌شده (`UPLOAD_DIR`) به‌صورت زمان‌بندی‌شده (روزانه) نسخه پشتیبان تهیه کنید.

---

## ۳. اجرای محیط توسعه (Development)

```bash
npm run dev
```

سرور Express همراه با Vite در پورت `3000` بالا می‌آید (`http://localhost:3000`).

---

## ۴. بیلد و استقرار عملیاتی (Production Deployment)

1. در `.env` تولید حتماً موارد زیر را تنظیم کنید:
   - `NODE_ENV=production`
   - `SESSION_SECRET`: رشته تصادفی حداقل ۳۲ کاراکتری
   - `ADMIN_BOOTSTRAP_SECRET`: کلید امن برای راه‌اندازی مدیر ارشد اول
   - `DATABASE_PATH` و `UPLOAD_DIR`: مسیر ذخیره‌سازی ماندگار (Persistent Volume)
   - `AUTH_MODE=sms` (تنها پس از اتصال کامل سرویس پیامک)
   - `PAYMENT_GATEWAY` (تنها پس از اتصال درگاه بانکی)
2. بیلد نسخه نهایی کلاینت:
   ```bash
   npm run build
   ```
3. اجرای سرور عملیاتی:
   ```bash
   npm run start
   ```

برای راهنمای کامل راه‌اندازی مدیر ارشد، مدیریت محتوا، محصولات، تخفیف‌ها، تیپاکس و اتصال آینده درگاه بانکی و پیامک، فایل `docs/ADMIN_AND_INTEGRATION_GUIDE.md` را مطالعه کنید.
