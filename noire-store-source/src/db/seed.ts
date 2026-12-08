import { eq } from 'drizzle-orm';
import { db, runImmediateTransaction } from './index.ts';
import {
  adminPermissions,
  adminRolePermissions,
  adminRoles,
  categories,
  coupons,
  homepageContent,
  inventory,
  productImages,
  products,
  productVariants,
  shippingCampaigns,
  shippingSettings,
  storeSettings,
} from './schema.ts';

export const ALL_PERMISSIONS = [
  { code: 'dashboard.view', labelFa: 'مشاهده خلاصه مدیریت', groupFa: 'عمومی' },
  { code: 'products.read', labelFa: 'مشاهده محصولات و دسته‌ها', groupFa: 'کاتالوگ' },
  { code: 'products.write', labelFa: 'ایجاد و ویرایش محصولات و تخفیف‌ها', groupFa: 'کاتالوگ' },
  { code: 'categories.write', labelFa: 'مدیریت دسته‌بندی‌ها', groupFa: 'کاتالوگ' },
  { code: 'inventory.write', labelFa: 'مدیریت موجودی انبار', groupFa: 'انبار' },
  { code: 'orders.read', labelFa: 'مشاهده سفارش‌ها', groupFa: 'سفارش‌ها' },
  { code: 'orders.update', labelFa: 'به‌روزرسانی وضعیت و کد رهگیری تیپاکس', groupFa: 'سفارش‌ها' },
  { code: 'orders.cancel', labelFa: 'لغو سفارش و آزادسازی موجودی', groupFa: 'سفارش‌ها' },
  { code: 'customers.read', labelFa: 'مشاهده اطلاعات مشتریان', groupFa: 'مشتریان' },
  { code: 'shipping.write', labelFa: 'تنظیمات ارسال و کمپین ارسال رایگان', groupFa: 'ارسال و تخفیف' },
  { code: 'coupons.write', labelFa: 'مدیریت کدهای تخفیف', groupFa: 'ارسال و تخفیف' },
  { code: 'cms.write', labelFa: 'ویرایش محتوای صفحه اصلی و تنظیمات فروشگاه', groupFa: 'محتوا' },
  { code: 'admins.manage', labelFa: 'مدیریت مدیران و سطوح دسترسی', groupFa: 'امنیت' },
  { code: 'audit.read', labelFa: 'مشاهده گزارش عملیات مدیران', groupFa: 'امنیت' },
] as const;

export function ensureSeedData() {
  const now = new Date().toISOString();

  runImmediateTransaction(() => {
    // 1. Store Settings
    const existingSettings = db.select().from(storeSettings).all();
    if (existingSettings.length === 0) {
      db.insert(storeSettings)
        .values({
          brandLatin: 'NOIRÉ',
          brandPersian: 'نوآره',
          taglineFa: 'اکسسوری‌های منتخب با ظرافت معمارانه و متریال ماندگار',
          logoUrl: '',
          supportPhone: '02122004500',
          supportEmail: 'care@noire-atelier.ir',
          instagramHandle: '@noire.atelier',
          reservationTtlMinutes: 15,
          updatedAt: now,
        })
        .run();
    }

    // 2. Homepage Content
    const existingHome = db.select().from(homepageContent).all();
    if (existingHome.length === 0) {
      db.insert(homepageContent)
        .values({
          heroKickerFa: 'کالکشن پاییز و زمستان · طراحی محدود',
          heroTitleFa: 'ظرافتِ خاموش در هر جزئیات',
          heroSubtitleFa:
            'منتخبی از زیورآلات آبکاری‌شده، کیف‌های چرم طبیعی، عینک‌های دست‌ساز، ساعت‌های کلاسیک و شال‌های ابریشمی با بسته‌بندی اختصاصی نوآره.',
          heroCtaTextFa: 'مشاهده کالکشن',
          heroImageUrl: '/src/assets/images/hero_female_model_1796633058293.jpg',
          promoBannerTextFa: 'ارسال رایگان با تیپاکس برای سفارش‌های بالای ۳٬۵۰۰٬۰۰۰ تومان',
          promoBannerEnabled: true,
          storyTitleFa: 'ساخته‌شده برای ماندگاری، نه نمایشِ لحظه‌ای',
          storyBodyFa:
            'در آتلیه نوآره هر قطعه بر پایه تناسب فرم، سنگینی متعادل و بافت اصیل متریال انتخاب می‌شود. از چرم ایتالیایی دباغی‌شده تا برنج با آبکاری طلای ۱۸ عیار، تمرکز ما بر اکسسوری‌هایی است که با گذر زمان اصالت خود را حفظ می‌کنند.',
          storyImageUrl: '/src/assets/images/product_gold_jewelry_1796633058316.jpg',
          updatedAt: now,
        })
        .run();
    }

    // 3. Shipping Settings & Sample Campaign
    const existingShipping = db.select().from(shippingSettings).all();
    if (existingShipping.length === 0) {
      db.insert(shippingSettings)
        .values({
          shippingCompany: 'TIPAX',
          fixedFeeToman: 85000,
          freeShippingMinOrderToman: 3500000,
          allowPrepaid: true,
          allowPayOnDelivery: true,
          updatedAt: now,
        })
        .run();
    }

    const existingCampaigns = db.select().from(shippingCampaigns).all();
    if (existingCampaigns.length === 0) {
      const start = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();
      const end = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      db.insert(shippingCampaigns)
        .values({
          titleFa: 'جشنواره ارسال رایگان تیپاکس بالای ۳٬۵۰۰٬۰۰۰ تومان',
          minOrderToman: 3500000,
          startsAt: start,
          endsAt: end,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    // 4. RBAC Permissions & Roles
    for (const perm of ALL_PERMISSIONS) {
      const found = db
        .select()
        .from(adminPermissions)
        .where(eq(adminPermissions.code, perm.code))
        .get();
      if (!found) {
        db.insert(adminPermissions).values(perm).run();
      }
    }

    const allPerms = db.select().from(adminPermissions).all();
    const rolesSeed = [
      {
        slug: 'primary_admin',
        nameFa: 'مدیر ارشد (صاحب فروشگاه)',
        descriptionFa: 'دسترسی کامل به تمام بخش‌ها و مدیریت مدیران',
        isSystem: true,
        permCodes: allPerms.map((p) => p.code),
      },
      {
        slug: 'store_manager',
        nameFa: 'مدیر فروش و عملیات',
        descriptionFa: 'مدیریت محصولات، انبار، سفارش‌ها، مشتریان، ارسال و تخفیف‌ها',
        isSystem: true,
        permCodes: [
          'dashboard.view',
          'products.read',
          'products.write',
          'categories.write',
          'inventory.write',
          'orders.read',
          'orders.update',
          'orders.cancel',
          'customers.read',
          'shipping.write',
          'coupons.write',
          'cms.write',
        ],
      },
      {
        slug: 'order_operator',
        nameFa: 'اپراتور پردازش سفارش',
        descriptionFa: 'مشاهده سفارش‌ها، ثبت کد رهگیری تیپاکس و بررسی انبار',
        isSystem: true,
        permCodes: ['dashboard.view', 'products.read', 'orders.read', 'orders.update', 'customers.read'],
      },
      {
        slug: 'content_editor',
        nameFa: 'ویرایشگر محتوا و کاتالوگ',
        descriptionFa: 'ویرایش صفحه اصلی، دسته‌بندی‌ها و محصولات',
        isSystem: true,
        permCodes: ['dashboard.view', 'products.read', 'products.write', 'categories.write', 'cms.write'],
      },
    ];

    for (const r of rolesSeed) {
      let role = db.select().from(adminRoles).where(eq(adminRoles.slug, r.slug)).get();
      if (!role) {
        const res = db
          .insert(adminRoles)
          .values({
            slug: r.slug,
            nameFa: r.nameFa,
            descriptionFa: r.descriptionFa,
            isSystem: r.isSystem,
            createdAt: now,
          })
          .run();
        role = db
          .select()
          .from(adminRoles)
          .where(eq(adminRoles.id, Number(res.lastInsertRowid)))
          .get()!;
      }
      const existingRP = db
        .select()
        .from(adminRolePermissions)
        .where(eq(adminRolePermissions.roleId, role.id))
        .all();
      if (existingRP.length === 0) {
        for (const code of r.permCodes) {
          const p = allPerms.find((item) => item.code === code);
          if (p) {
            db.insert(adminRolePermissions)
              .values({ roleId: role.id, permissionId: p.id })
              .run();
          }
        }
      }
    }

    // 5. Categories & Jewelry Subcategories (idempotent by slug)
    const parentCatSeeds = [
      {
        slug: 'jewelry',
        nameFa: 'زیورآلات',
        descriptionFa: 'دستبند، انگشتر، گردنبند و گوشواره‌های برنجی با آبکاری طلای ۱۸ عیار',
        imageUrl: '/src/assets/images/product_gold_jewelry_1796633058316.jpg',
        sortOrder: 1,
      },
      {
        slug: 'bags',
        nameFa: 'کیف',
        descriptionFa: 'کیف‌های دستی و دوشی چرم طبیعی با یراق شامپاینی',
        imageUrl: '/src/assets/images/product_noir_bag_1796633059091.jpg',
        sortOrder: 2,
      },
      {
        slug: 'sunglasses',
        nameFa: 'عینک آفتابی',
        descriptionFa: 'فریم‌های استات دست‌ساز با محافظت کامل UV400',
        imageUrl: '/src/assets/images/product_obsidian_sunglasses_1796633058950.jpg',
        sortOrder: 3,
      },
      {
        slug: 'watches',
        nameFa: 'ساعت',
        descriptionFa: 'ساعت‌های مچی کلاسیک با صفحه مینیمال و بند چرم',
        imageUrl: '/src/assets/images/product_champagne_watch_1796633059295.jpg',
        sortOrder: 4,
      },
      {
        slug: 'scarves',
        nameFa: 'شال و روسری ابریشمی',
        descriptionFa: 'ابریشم توییل دست‌دوز با طرح‌های هندسی اختصاصی نوآره',
        imageUrl: '/src/assets/images/product_silk_scarf_1796633059640.jpg',
        sortOrder: 5,
      },
    ];

    for (const c of parentCatSeeds) {
      const existing = db.select().from(categories).where(eq(categories.slug, c.slug)).get();
      if (!existing) {
        db.insert(categories)
          .values({
            ...c,
            parentId: null,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          })
          .run();
      }
    }

    const jewelryParent = db.select().from(categories).where(eq(categories.slug, 'jewelry')).get();
    if (jewelryParent) {
      const jewelrySubSeeds = [
        {
          slug: 'bracelets',
          nameFa: 'دستبند',
          descriptionFa: 'دستبندهای زنجیری، بنگل‌های معمارانه و مدل‌های ظریف آبکاری طلای ۱۸ عیار',
          imageUrl: '/src/assets/images/product_cuff_bracelet_1796638632156.jpg',
          sortOrder: 11,
        },
        {
          slug: 'rings',
          nameFa: 'انگشتر',
          descriptionFa: 'انگشترهای سولیتر، بندانگشتی و فرم‌های مجسمه‌گون نوآره',
          imageUrl: '/src/assets/images/product_signet_ring_1796638631917.jpg',
          sortOrder: 12,
        },
        {
          slug: 'necklaces',
          nameFa: 'گردنبند',
          descriptionFa: 'گردنبندهای زنجیری، پلاک مدالیون و ست‌های لایه‌ای ظریف',
          imageUrl: '/src/assets/images/product_pendant_necklace_1796638630913.jpg',
          sortOrder: 13,
        },
        {
          slug: 'earrings',
          nameFa: 'گوشواره',
          descriptionFa: 'گوشواره‌های حلقه‌ای، میخی و آویزهای سبک روزمره و مجلسی',
          imageUrl: '/src/assets/images/product_gold_jewelry_1796633058316.jpg',
          sortOrder: 14,
        },
      ];

      for (const sub of jewelrySubSeeds) {
        const existingSub = db.select().from(categories).where(eq(categories.slug, sub.slug)).get();
        if (!existingSub) {
          db.insert(categories)
            .values({
              ...sub,
              parentId: jewelryParent.id,
              isActive: true,
              createdAt: now,
              updatedAt: now,
            })
            .run();
        } else {
          const updates: { parentId?: number; imageUrl?: string; updatedAt: string } = {
            updatedAt: now,
          };
          if (existingSub.parentId !== jewelryParent.id) {
            updates.parentId = jewelryParent.id;
          }
          if (
            existingSub.imageUrl === '/src/assets/images/product_gold_jewelry_1796633058316.jpg' &&
            sub.imageUrl !== existingSub.imageUrl
          ) {
            updates.imageUrl = sub.imageUrl;
          }
          if (updates.parentId !== undefined || updates.imageUrl !== undefined) {
            db.update(categories)
              .set(updates)
              .where(eq(categories.id, existingSub.id))
              .run();
          }
        }
      }
    }

    // 6. Products, Images, Variants & Inventory (idempotent by product slug)
    const catMap = new Map(
      db
        .select()
        .from(categories)
        .all()
        .map((c) => [c.slug, c.id])
    );

    // Reassign existing top-level jewelry seeds to their specific subcategories if still pointing to parent jewelry
    const earringsCatId = catMap.get('earrings');
    const necklacesCatId = catMap.get('necklaces');
    if (jewelryParent && earringsCatId) {
      const hoops = db
        .select()
        .from(products)
        .where(eq(products.slug, 'aurelia-sculpted-hoops'))
        .get();
      if (hoops && hoops.categoryId === jewelryParent.id) {
        db.update(products)
          .set({ categoryId: earringsCatId, updatedAt: now })
          .where(eq(products.id, hoops.id))
          .run();
      }
    }
    if (jewelryParent && necklacesCatId) {
      const pendant = db
        .select()
        .from(products)
        .where(eq(products.slug, 'lumiere-pendant-necklace'))
        .get();
      if (pendant && pendant.categoryId === jewelryParent.id) {
        db.update(products)
          .set({ categoryId: necklacesCatId, updatedAt: now })
          .where(eq(products.id, pendant.id))
          .run();
      }
    }

    const productSeeds = [
      {
        categorySlug: 'earrings',
        slug: 'aurelia-sculpted-hoops',
        sku: 'NR-JW-101',
        titleFa: 'گوشواره حلقه‌ای مجسمه‌گون اورلیا',
        subtitleFa: 'برنج با آبکاری طلای ۱۸ عیار مات',
        descriptionFa:
          'طراحی انحنادار و سبک برای استفاده روزمره و مجلسی، ضدحساسیت با قفل استیل و روکش طلای ۱۸ عیار مقاوم در برابر تغییر رنگ.',
        materialFa: 'برنج · آبکاری طلای ۱۸ عیار',
        basePriceToman: 1680000,
        discountType: 'percent',
        discountValue: 15,
        isFeatured: true,
        images: ['/src/assets/images/product_gold_jewelry_1796633058316.jpg'],
        variants: [
          {
            sku: 'NR-JW-101-GLD',
            titleFa: 'طلایی مات · سایز متوسط',
            colorNameFa: 'طلایی مات',
            colorHex: '#B5945B',
            sizeLabelFa: '۲۸ میلی‌متر',
            priceDeltaToman: 0,
            stockQuantity: 14,
          },
          {
            sku: 'NR-JW-101-CHM',
            titleFa: 'شامپاینی روشن · سایز کوچک',
            colorNameFa: 'شامپاینی',
            colorHex: '#D8C39E',
            sizeLabelFa: '۲۰ میلی‌متر',
            priceDeltaToman: -150000,
            stockQuantity: 8,
          },
        ],
      },
      {
        categorySlug: 'necklaces',
        slug: 'lumiere-pendant-necklace',
        sku: 'NR-JW-102',
        titleFa: 'گردنبند پلاک بیضی لومیر',
        subtitleFa: 'زنجیر ظریف ۴۵ سانتی‌متری با مدالیون بافت‌دار',
        descriptionFa:
          'گردنبند روزمره با زنجیر ایتالیایی ظریف و پلاک توخالی سبک که به‌تنهایی یا به‌صورت لایه‌ای جلوه‌ای خاص ایجاد می‌کند.',
        materialFa: 'استیل ۳۱۶ · آبکاری طلای ۱۸ عیار',
        basePriceToman: 1950000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: true,
        images: ['/src/assets/images/product_pendant_necklace_1796638630913.jpg'],
        variants: [
          {
            sku: 'NR-JW-102-45',
            titleFa: 'طلایی · زنجیر ۴۵ سانتی‌متر',
            colorNameFa: 'طلایی',
            colorHex: '#B5945B',
            sizeLabelFa: '۴۵ سانتی‌متر',
            priceDeltaToman: 0,
            stockQuantity: 10,
          },
          {
            sku: 'NR-JW-102-50',
            titleFa: 'طلایی · زنجیر ۵۰ سانتی‌متر',
            colorNameFa: 'طلایی',
            colorHex: '#B5945B',
            sizeLabelFa: '۵۰ سانتی‌متر',
            priceDeltaToman: 120000,
            stockQuantity: 5,
          },
        ],
      },
      {
        categorySlug: 'necklaces',
        slug: 'seraphina-layered-chain',
        sku: 'NR-JW-106',
        titleFa: 'گردنبند زنجیر و مروارید سرافینا',
        subtitleFa: 'زنجیر استیل ضدحساسیت با مروارید طبیعی باروک',
        descriptionFa:
          'طراحی دوکاره و ظریف مناسب استایل‌های روزمره و رسمی که به زیبایی روی یقه قرار می‌گیرد.',
        materialFa: 'استیل ۳۱۶ آبکاری طلای ۱۸ عیار · مروارید طبیعی',
        basePriceToman: 2150000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: false,
        images: [
          '/src/assets/images/product_pendant_necklace_1796638630913.jpg',
          '/src/assets/images/product_pearl_bracelet_1796638632870.jpg',
        ],
        variants: [
          {
            sku: 'NR-JW-106-GLD',
            titleFa: 'طلایی · ۴۲ تا ۴۷ سانتی‌متر',
            colorNameFa: 'طلایی شامپاینی',
            colorHex: '#B5945B',
            sizeLabelFa: '۴۲+۵ سانتی‌متر',
            priceDeltaToman: 0,
            stockQuantity: 8,
          },
        ],
      },
      {
        categorySlug: 'bracelets',
        slug: 'celeste-cuff-bracelet',
        sku: 'NR-JW-103',
        titleFa: 'دستبند بنگل معمارانه سلست',
        subtitleFa: 'فرم باز بیضی با قفل مگنتی مخفی و آبکاری طلای ۱۸ عیار',
        descriptionFa:
          'دستبند بنگل خوش‌فرم با لبه‌های صیقلی و طراحی مینیمال که به‌راحتی کنار ساعت مچی یا به‌تنهایی استایل دست را کامل می‌کند.',
        materialFa: 'برنج · آبکاری طلای ۱۸ عیار',
        basePriceToman: 1790000,
        discountType: 'percent',
        discountValue: 10,
        isFeatured: true,
        images: ['/src/assets/images/product_cuff_bracelet_1796638632156.jpg'],
        variants: [
          {
            sku: 'NR-JW-103-SM',
            titleFa: 'طلایی شامپاینی · سایز S/M',
            colorNameFa: 'طلایی شامپاینی',
            colorHex: '#B5945B',
            sizeLabelFa: '۱۶ تا ۱۷.۵ سانتی‌متر',
            priceDeltaToman: 0,
            stockQuantity: 11,
          },
          {
            sku: 'NR-JW-103-ML',
            titleFa: 'طلایی شامپاینی · سایز M/L',
            colorNameFa: 'طلایی شامپاینی',
            colorHex: '#D8C39E',
            sizeLabelFa: '۱۸ تا ۱۹.۵ سانتی‌متر',
            priceDeltaToman: 80000,
            stockQuantity: 7,
          },
        ],
      },
      {
        categorySlug: 'bracelets',
        slug: 'soleil-pearl-chain-bracelet',
        sku: 'NR-JW-105',
        titleFa: 'دستبند زنجیر و مروارید سولیل',
        subtitleFa: 'مروارید پرورشی طبیعی باروک با زنجیر برنج آبکاری طلای ۱۸ عیار',
        descriptionFa:
          'ترکیب لطافت مروارید طبیعی و زنجیر ظریف ایتالیایی با قفل قابل تنظیم برای مچ‌های ظریف تا متوسط.',
        materialFa: 'برنج آبکاری طلای ۱۸ عیار · مروارید طبیعی',
        basePriceToman: 1640000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: false,
        images: ['/src/assets/images/product_pearl_bracelet_1796638632870.jpg'],
        variants: [
          {
            sku: 'NR-JW-105-GLD',
            titleFa: 'طلایی · مروارید سفید عاجی',
            colorNameFa: 'طلایی / مروارید',
            colorHex: '#EDE6D8',
            sizeLabelFa: '۱۶ تا ۱۹ سانتی‌متر (قابل تنظیم)',
            priceDeltaToman: 0,
            stockQuantity: 10,
          },
        ],
      },
      {
        categorySlug: 'rings',
        slug: 'verona-signet-ring',
        sku: 'NR-JW-104',
        titleFa: 'انگشتر سیگنت بافت‌دار ورونا',
        subtitleFa: 'طراحی کلاسیک پهن با روکش مقاوم طلایی مات',
        descriptionFa:
          'انگشتر دست‌ساز با بدنه توپر، انحنای ارگونومیک داخل رینگ برای راحتی در طول روز و جلوه مات لوکس.',
        materialFa: 'استیل ۳۱۶ ضدحساسیت · آبکاری طلای ۱۸ عیار',
        basePriceToman: 1320000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: false,
        images: ['/src/assets/images/product_signet_ring_1796638631917.jpg'],
        variants: [
          {
            sku: 'NR-JW-104-52',
            titleFa: 'طلایی مات · سایز ۵۲',
            colorNameFa: 'طلایی مات',
            colorHex: '#B5945B',
            sizeLabelFa: 'سایز ۵۲ (۶)',
            priceDeltaToman: 0,
            stockQuantity: 9,
          },
          {
            sku: 'NR-JW-104-54',
            titleFa: 'طلایی مات · سایز ۵۴',
            colorNameFa: 'طلایی مات',
            colorHex: '#B5945B',
            sizeLabelFa: 'سایز ۵۴ (۷)',
            priceDeltaToman: 0,
            stockQuantity: 12,
          },
          {
            sku: 'NR-JW-104-56',
            titleFa: 'طلایی مات · سایز ۵۶',
            colorNameFa: 'طلایی مات',
            colorHex: '#B5945B',
            sizeLabelFa: 'سایز ۵۶ (۸)',
            priceDeltaToman: 0,
            stockQuantity: 6,
          },
        ],
      },
      {
        categorySlug: 'rings',
        slug: 'noor-twin-band-ring',
        sku: 'NR-JW-107',
        titleFa: 'انگشتر دوحلقه مینیمال نور',
        subtitleFa: 'فرم موازی ظریف با روکش شامپاینی و لبه‌های صیقلی',
        descriptionFa:
          'انگشتر مدرن دو ردیفه با وزن سبک و آبکاری ماندگار که جلوه‌ای معماری به انگشتان می‌دهد.',
        materialFa: 'برنج آبکاری طلای ۱۸ عیار',
        basePriceToman: 1190000,
        discountType: 'percent',
        discountValue: 10,
        isFeatured: false,
        images: ['/src/assets/images/product_signet_ring_1796638631917.jpg'],
        variants: [
          {
            sku: 'NR-JW-107-52',
            titleFa: 'شامپاینی روشن · سایز ۵۲',
            colorNameFa: 'شامپاینی روشن',
            colorHex: '#D8C39E',
            sizeLabelFa: 'سایز ۵۲ (۶)',
            priceDeltaToman: 0,
            stockQuantity: 10,
          },
          {
            sku: 'NR-JW-107-54',
            titleFa: 'طلایی مات · سایز ۵۴',
            colorNameFa: 'طلایی مات',
            colorHex: '#B5945B',
            sizeLabelFa: 'سایز ۵۴ (۷)',
            priceDeltaToman: 0,
            stockQuantity: 8,
          },
        ],
      },
      {
        categorySlug: 'bags',
        slug: 'noire-atelier-mini-top-handle',
        sku: 'NR-BG-201',
        titleFa: 'کیف دستی مینی آتلیه نوآره',
        subtitleFa: 'چرم طبیعی گاوی دانه ریز با قفل شامپاینی',
        descriptionFa:
          'ساختار هندسی مستحکم با آستر جیر نرم، جیب داخلی کارت و بند دوشی قابل تنظیم و جداشدنی.',
        materialFa: 'چرم طبیعی ایتالیایی · یراق برنجی',
        basePriceToman: 6850000,
        discountType: 'fixed',
        discountValue: 450000,
        isFeatured: true,
        images: [
          '/src/assets/images/product_noir_bag_1796633059091.jpg',
          '/src/assets/images/product_espresso_bag_1796638631648.jpg',
        ],
        variants: [
          {
            sku: 'NR-BG-201-BLK',
            titleFa: 'مشکی ابسیدین · قفل طلایی مات',
            colorNameFa: 'مشکی ابسیدین',
            colorHex: '#121110',
            sizeLabelFa: 'مینی (۲۱×۱۵ سانتی‌متر)',
            priceDeltaToman: 0,
            stockQuantity: 6,
          },
          {
            sku: 'NR-BG-201-ESP',
            titleFa: 'قهوه‌ای اسپرسو · قفل طلایی مات',
            colorNameFa: 'اسپرسو',
            colorHex: '#3B2B23',
            sizeLabelFa: 'مینی (۲۱×۱۵ سانتی‌متر)',
            priceDeltaToman: 0,
            stockQuantity: 4,
          },
        ],
      },
      {
        categorySlug: 'bags',
        slug: 'solstice-structured-clutch',
        sku: 'NR-BG-202',
        titleFa: 'کیف کلاچ ساختاریافته سولستیس',
        subtitleFa: 'چرم صاف مات مناسب استایل شب و رسمی',
        descriptionFa:
          'کیف کلاچ با فرم معماری دقیق و قفل مخفی مگنتی، دارای زنجیر ظریف مخفی شونده برای حمل روی شانه.',
        materialFa: 'چرم طبیعی · آستر مخمل',
        basePriceToman: 4900000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: false,
        images: ['/src/assets/images/product_espresso_bag_1796638631648.jpg'],
        variants: [
          {
            sku: 'NR-BG-202-ESP',
            titleFa: 'اسپرسو · تک‌سایز',
            colorNameFa: 'اسپرسو',
            colorHex: '#3B2B23',
            sizeLabelFa: 'تک‌سایز',
            priceDeltaToman: 0,
            stockQuantity: 7,
          },
        ],
      },
      {
        categorySlug: 'sunglasses',
        slug: 'obsidian-cat-eye-acetate',
        sku: 'NR-SG-301',
        titleFa: 'عینک آفتابی استات ابسیدین',
        subtitleFa: 'فریم استات دست‌ساز با لولای فلزی طلایی',
        descriptionFa:
          'عدسی‌های پلاریزه با استاندارد UV400 و فریم استات سلولزی سبک که فشار روی بینی ایجاد نمی‌کند. همراه با قاب چرمی و دستمال میکروفایبر.',
        materialFa: 'استات سلولزی · عدسی UV400',
        basePriceToman: 3250000,
        discountType: 'percent',
        discountValue: 10,
        isFeatured: true,
        images: [
          '/src/assets/images/product_obsidian_sunglasses_1796633058950.jpg',
          '/src/assets/images/product_tortoise_sunglasses_1796638633085.jpg',
        ],
        variants: [
          {
            sku: 'NR-SG-301-BLK',
            titleFa: 'فریم مشکی · عدسی دودی',
            colorNameFa: 'مشکی براق',
            colorHex: '#121110',
            sizeLabelFa: '۵۲-۲۰-۱۴۵',
            priceDeltaToman: 0,
            stockQuantity: 11,
          },
          {
            sku: 'NR-SG-301-TRT',
            titleFa: 'لاک‌پشتی تیره · عدسی قهوه‌ای',
            colorNameFa: 'لاک‌پشتی',
            colorHex: '#5C3D28',
            sizeLabelFa: '۵۲-۲۰-۱۴۵',
            priceDeltaToman: 150000,
            stockQuantity: 5,
          },
        ],
      },
      {
        categorySlug: 'sunglasses',
        slug: 'atelier-oval-sunglasses',
        sku: 'NR-SG-302',
        titleFa: 'عینک آفتابی بیضی مینیمال آتلیه',
        subtitleFa: 'طراحی باریک دهه ۹۰ با جزئیات دسته طلایی',
        descriptionFa:
          'فریم ظریف و خوش‌فرم مناسب صورت‌های بیضی و قلبی، با لولاهای پنج‌دندانه‌ای مقاوم.',
        materialFa: 'استات ایتالیایی · آلیاژ سبک',
        basePriceToman: 2980000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: false,
        images: ['/src/assets/images/product_obsidian_sunglasses_1796633058950.jpg'],
        variants: [
          {
            sku: 'NR-SG-302-BLK',
            titleFa: 'مشکی · جزئیات طلایی',
            colorNameFa: 'مشکی',
            colorHex: '#121110',
            sizeLabelFa: '۵۰-۱۹-۱۴۰',
            priceDeltaToman: 0,
            stockQuantity: 9,
          },
        ],
      },
      {
        categorySlug: 'watches',
        slug: 'vendome-slim-dress-watch',
        sku: 'NR-WT-401',
        titleFa: 'ساعت مچی کلاسیک واندوم',
        subtitleFa: 'قاب باریک طلایی شامپاینی با صفحه مشکی عمیق',
        descriptionFa:
          'موتور کوارتز دقیق ژاپنی، شیشه یاقوت مقاوم در برابر خط‌وخش و بند چرم طبیعی دباغی‌شده با سگک کلاسیک.',
        materialFa: 'استیل ضدزنگ · شیشه سافایر · بند چرم',
        basePriceToman: 7400000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: true,
        images: ['/src/assets/images/product_champagne_watch_1796633059295.jpg'],
        variants: [
          {
            sku: 'NR-WT-401-34',
            titleFa: 'قاب طلایی ۳۴ میلی‌متر · بند مشکی',
            colorNameFa: 'طلایی / مشکی',
            colorHex: '#B5945B',
            sizeLabelFa: '۳۴ میلی‌متر',
            priceDeltaToman: 0,
            stockQuantity: 5,
          },
          {
            sku: 'NR-WT-401-38',
            titleFa: 'قاب طلایی ۳۸ میلی‌متر · بند مشکی',
            colorNameFa: 'طلایی / مشکی',
            colorHex: '#B5945B',
            sizeLabelFa: '۳۸ میلی‌متر',
            priceDeltaToman: 350000,
            stockQuantity: 3,
          },
        ],
      },
      {
        categorySlug: 'scarves',
        slug: 'pavilion-silk-twill-scarf',
        sku: 'NR-SC-501',
        titleFa: 'روسری ابریشم توییل پاویلیون',
        subtitleFa: 'ابریشم ۱۰۰٪ طبیعی با لبه‌دوزی دستی',
        descriptionFa:
          'بافت لطیف و تنفس‌پذیر با چاپ دقیق هندسی در تناژ عاجی، مشکی و طلایی؛ قابل استفاده روی سر، گردن یا دسته کیف.',
        materialFa: 'ابریشم توییل طبیعی ۱۰۰٪',
        basePriceToman: 2450000,
        discountType: 'percent',
        discountValue: 10,
        isFeatured: true,
        images: ['/src/assets/images/product_silk_scarf_1796633059640.jpg'],
        variants: [
          {
            sku: 'NR-SC-501-90',
            titleFa: 'عاجی و مشکی · ۹۰×۹۰ سانتی‌متر',
            colorNameFa: 'عاجی / مشکی',
            colorHex: '#EDE6D8',
            sizeLabelFa: '۹۰×۹۰ سانتی‌متر',
            priceDeltaToman: 0,
            stockQuantity: 12,
          },
          {
            sku: 'NR-SC-501-70',
            titleFa: 'عاجی و مشکی · ۷۰×۷۰ سانتی‌متر',
            colorNameFa: 'عاجی / مشکی',
            colorHex: '#EDE6D8',
            sizeLabelFa: '۷۰×۷۰ سانتی‌متر',
            priceDeltaToman: -350000,
            stockQuantity: 8,
          },
        ],
      },
      {
        categorySlug: 'scarves',
        slug: 'serenade-silk-neck-ribbon',
        sku: 'NR-SC-502',
        titleFa: 'اسکارف باریک گردنی سرناد',
        subtitleFa: 'ابریشم ساتن لطیف مناسب استایل مینیمال',
        descriptionFa:
          'شال باریک سبک برای بستن دور گردن، مچ دست یا تزئین دسته کیف‌های دستی نوآره.',
        materialFa: 'ابریشم ساتن طبیعی',
        basePriceToman: 1180000,
        discountType: 'none',
        discountValue: 0,
        isFeatured: false,
        images: ['/src/assets/images/product_silk_scarf_1796633059640.jpg'],
        variants: [
          {
            sku: 'NR-SC-502-IVR',
            titleFa: 'عاجی و طلایی · ۶×۱۰۰ سانتی‌متر',
            colorNameFa: 'عاجی',
            colorHex: '#FAF8F5',
            sizeLabelFa: '۶×۱۰۰ سانتی‌متر',
            priceDeltaToman: 0,
            stockQuantity: 16,
          },
        ],
      },
    ];

    for (const p of productSeeds) {
      const existingProd = db.select().from(products).where(eq(products.slug, p.slug)).get();
      if (existingProd) continue;

      const categoryId = catMap.get(p.categorySlug);
      if (!categoryId) continue;

      const insertedProduct = db
        .insert(products)
        .values({
          categoryId,
          slug: p.slug,
          sku: p.sku,
          titleFa: p.titleFa,
          subtitleFa: p.subtitleFa,
          descriptionFa: p.descriptionFa,
          materialFa: p.materialFa,
          basePriceToman: p.basePriceToman,
          discountType: p.discountType,
          discountValue: p.discountValue,
          discountStartsAt: p.discountType !== 'none' ? now : null,
          discountEndsAt: null,
          isFeatured: p.isFeatured,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      const productId = Number(insertedProduct.lastInsertRowid);

      p.images.forEach((url, idx) => {
        db.insert(productImages)
          .values({
            productId,
            url,
            altFa: p.titleFa,
            sortOrder: idx,
            isPrimary: idx === 0,
          })
          .run();
      });

      for (const v of p.variants) {
        const insertedVariant = db
          .insert(productVariants)
          .values({
            productId,
            sku: v.sku,
            titleFa: v.titleFa,
            colorNameFa: v.colorNameFa,
            colorHex: v.colorHex,
            sizeLabelFa: v.sizeLabelFa,
            priceDeltaToman: v.priceDeltaToman,
            isActive: true,
          })
          .run();

        db.insert(inventory)
          .values({
            variantId: Number(insertedVariant.lastInsertRowid),
            stockQuantity: v.stockQuantity,
            reservedQuantity: 0,
            lowStockThreshold: 3,
            updatedAt: now,
          })
          .run();
      }
    }

    // Upgrade older generic placeholder photos on existing seeded items without touching admin-uploaded custom images
    const imageUpgradeMap: Record<string, { primary: string; secondary?: string }> = {
      'lumiere-pendant-necklace': {
        primary: '/src/assets/images/product_pendant_necklace_1796638630913.jpg',
      },
      'celeste-cuff-bracelet': {
        primary: '/src/assets/images/product_cuff_bracelet_1796638632156.jpg',
      },
      'verona-signet-ring': {
        primary: '/src/assets/images/product_signet_ring_1796638631917.jpg',
      },
      'noire-atelier-mini-top-handle': {
        primary: '/src/assets/images/product_noir_bag_1796633059091.jpg',
        secondary: '/src/assets/images/product_espresso_bag_1796638631648.jpg',
      },
      'obsidian-cat-eye-acetate': {
        primary: '/src/assets/images/product_obsidian_sunglasses_1796633058950.jpg',
        secondary: '/src/assets/images/product_tortoise_sunglasses_1796638633085.jpg',
      },
    };

    for (const [slugKey, cfg] of Object.entries(imageUpgradeMap)) {
      const prod = db.select().from(products).where(eq(products.slug, slugKey)).get();
      if (!prod) continue;
      const imgs = db.select().from(productImages).where(eq(productImages.productId, prod.id)).all();
      const firstImg = imgs[0];
      if (
        firstImg &&
        firstImg.url === '/src/assets/images/product_gold_jewelry_1796633058316.jpg' &&
        cfg.primary !== firstImg.url
      ) {
        db.update(productImages)
          .set({ url: cfg.primary })
          .where(eq(productImages.id, firstImg.id))
          .run();
      }
      if (cfg.secondary && imgs.length === 1 && !imgs.some((i) => i.url === cfg.secondary)) {
        db.insert(productImages)
          .values({
            productId: prod.id,
            url: cfg.secondary,
            altFa: `${prod.titleFa} · نمای رنگ دوم`,
            sortOrder: 1,
            isPrimary: false,
          })
          .run();
      }
    }

    // 7. Sample Coupons
    const existingCoupons = db.select().from(coupons).all();
    if (existingCoupons.length === 0) {
      const start = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const end = new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString();
      db.insert(coupons)
        .values([
          {
            code: 'NOIRE10',
            titleFa: '۱۰ درصد تخفیف خوش‌آمدگویی نوآره',
            discountType: 'percent',
            discountValue: 10,
            maxDiscountToman: 600000,
            minOrderToman: 1500000,
            allowWithProductDiscount: false,
            usageLimitTotal: 200,
            usageLimitPerCustomer: 1,
            usedCount: 0,
            startsAt: start,
            endsAt: end,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          },
          {
            code: 'ATELIER200',
            titleFa: '۲۰۰ هزار تومان هدیه خرید',
            discountType: 'fixed',
            discountValue: 200000,
            maxDiscountToman: 200000,
            minOrderToman: 2500000,
            allowWithProductDiscount: false,
            usageLimitTotal: 100,
            usageLimitPerCustomer: 1,
            usedCount: 0,
            startsAt: start,
            endsAt: end,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          },
        ])
        .run();
    }
  });
}
