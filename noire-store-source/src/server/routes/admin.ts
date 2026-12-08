import { ZipArchive } from 'archiver';
import crypto from 'crypto';
import { and, desc, eq, gt, inArray, ne } from 'drizzle-orm';
import { Router } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import { db, runImmediateTransaction, sqlite } from '../../db/index.ts';
import {
  adminAuditLogs,
  adminPermissions,
  adminRolePermissions,
  adminRoles,
  adminSessions,
  administrators,
  cartItems,
  categories,
  coupons,
  couponUsage,
  customers,
  favorites,
  homepageContent,
  inventory,
  inventoryReservations,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  shippingCampaigns,
  shippingSettings,
  storeSettings,
} from '../../db/schema.ts';
import {
  isValidIranMobile,
  jalaliDateStringToTehranUtcIso,
  normalizeIranMobile,
  normalizePersianText,
  toEnglishDigits,
} from '../../shared/jalali.ts';
import {
  ADMIN_SESSION_COOKIE,
  requireAdmin,
  requireAdminPermission,
} from '../middleware/auth.ts';
import {
  clearCookie,
  createRateLimiter,
  detectImageExtension,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  resolveSafeUploadPath,
  setCookie,
  verifyPassword,
} from '../security.ts';
import { releaseExpiredReservations } from '../services/inventory.ts';

export const adminRouter = Router();

const adminAuthLimiter = createRateLimiter('admin-auth', 15, 60 * 1000);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function writeAuditLog(
  admin: { id: number; fullName: string },
  action: string,
  entityType: string,
  entityId: string | number | null,
  details: Record<string, unknown> = {}
) {
  db.insert(adminAuditLogs)
    .values({
      adminId: admin.id,
      adminNameSnapshot: admin.fullName,
      action,
      entityType,
      entityId: entityId !== null ? String(entityId) : null,
      detailsJson: JSON.stringify(details),
      createdAt: new Date().toISOString(),
    })
    .run();
}

function createAdminSession(res: Parameters<typeof setCookie>[0], adminId: number) {
  const token = generateOpaqueToken();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
  db.insert(adminSessions)
    .values({
      adminId,
      tokenHash: hashToken(token),
      expiresAt,
      createdAt: now,
    })
    .run();
  setCookie(res, ADMIN_SESSION_COOKIE, token, 12 * 3600 * 1000);
}

// ============================================================================
// BOOTSTRAP & AUTHENTICATION
// ============================================================================

adminRouter.get('/bootstrap-status', (_req, res) => {
  const primary = db
    .select({ id: administrators.id })
    .from(administrators)
    .where(eq(administrators.isPrimary, true))
    .get();
  const configuredSecret = process.env.ADMIN_BOOTSTRAP_SECRET?.trim() || '';
  const requiresBootstrapSecret = configuredSecret.length > 0;
  const bootstrapBlockedInProd =
    process.env.NODE_ENV === 'production' && !primary && !requiresBootstrapSecret;
  res.json({
    hasPrimaryAdmin: Boolean(primary),
    requiresBootstrapSecret,
    bootstrapBlockedInProd,
  });
});

const bootstrapSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد.')
    .max(40, 'نام کاربری نباید بیشتر از ۴۰ کاراکتر باشد.')
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      'نام کاربری باید فقط با حروف انگلیسی، عدد، نقطه یا خط تیره نوشته شود.'
    ),
  fullName: z.string().trim().min(2, 'نام و نام خانوادگی را کامل وارد کنید.').max(80),
  mobile: z.string().trim().min(10, 'شماره موبایل را کامل وارد کنید.').max(24),
  password: z
    .string()
    .min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد.')
    .max(100, 'رمز عبور بیش از حد طولانی است.'),
  bootstrapSecret: z.string().optional(),
});

function buildAdminProfilePayload(adminId: number) {
  const adm = db.select().from(administrators).where(eq(administrators.id, adminId)).get();
  if (!adm) return null;
  const role = db.select().from(adminRoles).where(eq(adminRoles.id, adm.roleId)).get();
  if (!role) return null;
  const allPerms = db.select().from(adminPermissions).all();
  const permMap = new Map(allPerms.map((p) => [p.id, p.code]));
  const rolePerms = db
    .select()
    .from(adminRolePermissions)
    .where(eq(adminRolePermissions.roleId, role.id))
    .all();
  const permCodes = adm.isPrimary
    ? allPerms.map((p) => p.code)
    : rolePerms.map((rp) => permMap.get(rp.permissionId)).filter((c): c is string => Boolean(c));
  return {
    id: adm.id,
    username: adm.username,
    fullName: adm.fullName,
    mobile: adm.mobile,
    roleId: role.id,
    roleSlug: role.slug,
    roleNameFa: role.nameFa,
    isPrimary: adm.isPrimary,
    permissions: permCodes,
  };
}

adminRouter.post('/bootstrap', adminAuthLimiter, (req, res) => {
  const parsed = bootstrapSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return res.status(400).json({
      error:
        firstIssue ||
        'لطفاً نام کاربری (حروف انگلیسی)، نام کامل، موبایل معتبر و رمز عبور حداقل ۸ کاراکتری وارد کنید.',
    });
  }

  const configuredSecret = process.env.ADMIN_BOOTSTRAP_SECRET?.trim();
  if (process.env.NODE_ENV === 'production' && !configuredSecret) {
    return res.status(403).json({
      error:
        'راه‌اندازی اولیه بدون تنظیم ADMIN_BOOTSTRAP_SECRET در متغیرهای محیطی سرور در حالت عملیاتی مسدود است.',
    });
  }
  if (configuredSecret) {
    const provided = parsed.data.bootstrapSecret?.trim() || '';
    const expectedBuf = Buffer.from(configuredSecret);
    const actualBuf = Buffer.from(provided);
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      return res.status(403).json({ error: 'کلید راه‌اندازی اولیه (Bootstrap Secret) نامعتبر است.' });
    }
  }

  const mobile = normalizeIranMobile(parsed.data.mobile);
  if (!isValidIranMobile(mobile)) {
    return res.status(400).json({
      error: 'شماره موبایل معتبر نیست. لطفاً شماره ۱۱ رقمی با شروع 09 وارد کنید.',
    });
  }

  try {
    const adminId = runImmediateTransaction(() => {
      const existingPrimary = db
        .select()
        .from(administrators)
        .where(eq(administrators.isPrimary, true))
        .get();
      if (existingPrimary) {
        throw new Error('ALREADY_CLAIMED');
      }

      const primaryRole = db
        .select()
        .from(adminRoles)
        .where(eq(adminRoles.slug, 'primary_admin'))
        .get();
      if (!primaryRole) {
        throw new Error('MISSING_ROLE');
      }

      const now = new Date().toISOString();
      const inserted = db
        .insert(administrators)
        .values({
          username: parsed.data.username.toLowerCase(),
          fullName: normalizePersianText(parsed.data.fullName),
          mobile,
          passwordHash: hashPassword(parsed.data.password),
          roleId: primaryRole.id,
          isPrimary: true,
          isActive: true,
          lastLoginAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      const newId = Number(inserted.lastInsertRowid);
      writeAuditLog(
        { id: newId, fullName: normalizePersianText(parsed.data.fullName) },
        'PRIMARY_ADMIN_BOOTSTRAP',
        'administrator',
        newId,
        { username: parsed.data.username.toLowerCase() }
      );
      return newId;
    });

    createAdminSession(res, adminId);
    return res.status(201).json({ ok: true, admin: buildAdminProfilePayload(adminId) });
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
      return res.status(409).json({
        error: 'مدیر ارشد فروشگاه قبلاً تعریف شده است. لطفاً با نام کاربری و رمز عبور وارد شوید.',
      });
    }
    return res.status(500).json({ error: 'خطا در راه‌اندازی مدیر ارشد.' });
  }
});

const adminLoginSchema = z.object({
  username: z.string().trim().min(2).max(40),
  password: z.string().min(1).max(100),
});

adminRouter.post('/login', adminAuthLimiter, (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'نام کاربری و رمز عبور را وارد کنید.' });
  }

  const adm = db
    .select()
    .from(administrators)
    .where(eq(administrators.username, parsed.data.username.toLowerCase()))
    .get();
  if (!adm || !verifyPassword(parsed.data.password, adm.passwordHash)) {
    return res.status(401).json({ error: 'نام کاربری یا رمز عبور مدیر اشتباه است.' });
  }
  if (!adm.isActive) {
    return res.status(403).json({ error: 'حساب مدیریتی شما غیرفعال شده است.' });
  }

  db.update(administrators)
    .set({ lastLoginAt: new Date().toISOString() })
    .where(eq(administrators.id, adm.id))
    .run();
  createAdminSession(res, adm.id);
  return res.json({ ok: true, admin: buildAdminProfilePayload(adm.id) });
});

adminRouter.post('/logout', (req, res) => {
  const token = req.cookies?.[ADMIN_SESSION_COOKIE];
  if (typeof token === 'string' && token.length >= 16) {
    db.delete(adminSessions)
      .where(eq(adminSessions.tokenHash, hashToken(token)))
      .run();
  }
  clearCookie(res, ADMIN_SESSION_COOKIE);
  res.json({ ok: true });
});

adminRouter.get('/me', (req, res) => {
  res.json({ admin: req.admin || null });
});

// ============================================================================
// OVERVIEW KPIs
// ============================================================================

adminRouter.get('/overview', requireAdminPermission('dashboard.view'), (_req, res) => {
  releaseExpiredReservations();
  const allOrders = db.select().from(orders).all();
  const paidOrders = allOrders.filter((o) => o.paymentStatus === 'successful');
  const totalRevenueToman = paidOrders.reduce((s, o) => s + o.totalOnlinePayableToman, 0);
  const allCustomers = db.select({ id: customers.id }).from(customers).all();
  const allProducts = db.select({ id: products.id }).from(products).all();

  const lowStockVariants = db
    .select()
    .from(inventory)
    .all()
    .filter((i) => Math.max(0, i.stockQuantity - i.reservedQuantity) <= i.lowStockThreshold);

  const activeReservationsCount = db
    .select()
    .from(inventoryReservations)
    .where(eq(inventoryReservations.status, 'active'))
    .all().length;

  const recentLogs = db
    .select()
    .from(adminAuditLogs)
    .orderBy(desc(adminAuditLogs.createdAt))
    .limit(8)
    .all();

  res.json({
    kpis: {
      totalOrders: allOrders.length,
      paidOrders: paidOrders.length,
      pendingPaymentOrders: allOrders.filter((o) => o.paymentStatus === 'pending').length,
      cancelledOrders: allOrders.filter((o) => o.status === 'cancelled').length,
      totalRevenueToman,
      totalCustomers: allCustomers.length,
      totalProducts: allProducts.length,
      lowStockCount: lowStockVariants.length,
      activeReservationsCount,
    },
    recentLogs,
  });
});

// ============================================================================
// FILE UPLOADS (Validates magic bytes + confines path inside UPLOAD_DIR)
// ============================================================================

adminRouter.post(
  '/uploads',
  requireAdmin,
  upload.single('file'),
  (req, res) => {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'فایلی برای بارگذاری ارسال نشده است.' });
    }
    const ext = detectImageExtension(file.buffer);
    if (!ext) {
      return res.status(400).json({
        error: 'فرمت فایل مجاز نیست. تنها تصاویر واقعی JPG، PNG یا WEBP پذیرفته می‌شوند.',
      });
    }

    const uploadDir = path.resolve(process.env.UPLOAD_DIR || './data/uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    const filename = `noire_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const safePath = resolveSafeUploadPath(uploadDir, filename);
    if (!safePath) {
      return res.status(400).json({ error: 'مسیر ذخیره فایل نامعتبر است.' });
    }

    fs.writeFileSync(safePath, file.buffer);
    writeAuditLog(req.admin!, 'UPLOAD_IMAGE', 'media', filename, { size: file.size });
    return res.status(201).json({ url: `/uploads/${filename}` });
  }
);

// ============================================================================
// CATALOG: PRODUCTS, VARIANTS, CATEGORIES & INVENTORY
// ============================================================================

adminRouter.get('/catalog', requireAdminPermission('products.read'), (_req, res) => {
  releaseExpiredReservations();
  const cats = db.select().from(categories).all().sort((a, b) => a.sortOrder - b.sortOrder);
  const prods = db.select().from(products).all();
  const imgs = db.select().from(productImages).all();
  const vars = db.select().from(productVariants).all();
  const invs = db.select().from(inventory).all();
  const invMap = new Map(invs.map((i) => [i.variantId, i]));

  const detailedProducts = prods.map((p) => ({
    ...p,
    images: imgs.filter((i) => i.productId === p.id).sort((a, b) => a.sortOrder - b.sortOrder),
    variants: vars
      .filter((v) => v.productId === p.id)
      .map((v) => {
        const inv = invMap.get(v.id);
        return {
          ...v,
          stockQuantity: inv?.stockQuantity ?? 0,
          reservedQuantity: inv?.reservedQuantity ?? 0,
          availableStock: inv ? Math.max(0, inv.stockQuantity - inv.reservedQuantity) : 0,
          lowStockThreshold: inv?.lowStockThreshold ?? 3,
        };
      }),
  }));

  res.json({ categories: cats, products: detailedProducts });
});

const categorySchema = z.object({
  parentId: z.number().int().positive().nullable().optional(),
  slug: z.string().trim().min(2).max(50).regex(/^[a-z0-9-]+$/),
  nameFa: z.string().trim().min(2).max(60),
  descriptionFa: z.string().trim().max(250).default(''),
  imageUrl: z.string().trim().min(1).max(400),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

adminRouter.post('/categories', requireAdminPermission('categories.write'), (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات دسته‌بندی نامعتبر است.' });
  }
  const existing = db.select().from(categories).where(eq(categories.slug, parsed.data.slug)).get();
  if (existing) {
    return res.status(409).json({ error: 'این شناسه (Slug) دسته‌بندی قبلاً ثبت شده است.' });
  }
  if (parsed.data.parentId) {
    const parent = db.select().from(categories).where(eq(categories.id, parsed.data.parentId)).get();
    if (!parent) {
      return res.status(400).json({ error: 'دسته والد انتخاب‌شده یافت نشد.' });
    }
  }
  const now = new Date().toISOString();
  const inserted = db
    .insert(categories)
    .values({
      ...parsed.data,
      parentId: parsed.data.parentId ?? null,
      nameFa: normalizePersianText(parsed.data.nameFa),
      descriptionFa: normalizePersianText(parsed.data.descriptionFa),
      createdAt: now,
      updatedAt: now,
    })
    .run();
  writeAuditLog(req.admin!, 'CREATE_CATEGORY', 'category', Number(inserted.lastInsertRowid), {
    nameFa: parsed.data.nameFa,
  });
  res.status(201).json({ id: Number(inserted.lastInsertRowid) });
});

adminRouter.patch('/categories/:id', requireAdminPermission('categories.write'), (req, res) => {
  const id = Number(req.params.id);
  const parsed = categorySchema.partial().safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'اطلاعات دسته‌بندی نامعتبر است.' });
  }
  const existing = db.select().from(categories).where(eq(categories.id, id)).get();
  if (!existing) {
    return res.status(404).json({ error: 'دسته‌بندی یافت نشد.' });
  }
  if (parsed.data.parentId === id) {
    return res.status(400).json({ error: 'یک دسته نمی‌تواند والد خودش باشد.' });
  }
  db.update(categories)
    .set({
      ...(parsed.data.parentId !== undefined ? { parentId: parsed.data.parentId ?? null } : {}),
      ...(parsed.data.slug ? { slug: parsed.data.slug } : {}),
      ...(parsed.data.nameFa ? { nameFa: normalizePersianText(parsed.data.nameFa) } : {}),
      ...(parsed.data.descriptionFa !== undefined
        ? { descriptionFa: normalizePersianText(parsed.data.descriptionFa) }
        : {}),
      ...(parsed.data.imageUrl ? { imageUrl: parsed.data.imageUrl } : {}),
      ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(categories.id, id))
    .run();
  writeAuditLog(req.admin!, 'UPDATE_CATEGORY', 'category', id, parsed.data);
  res.json({ ok: true });
});

const productUpsertSchema = z.object({
  categoryId: z.number().int().positive(),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  sku: z.string().trim().min(2).max(40),
  titleFa: z.string().trim().min(2).max(120),
  subtitleFa: z.string().trim().max(180).default(''),
  descriptionFa: z.string().trim().max(2000).default(''),
  materialFa: z.string().trim().max(160).default(''),
  basePriceToman: z.number().int().min(1000).max(500000000),
  discountType: z.enum(['none', 'percent', 'fixed']).default('none'),
  discountValue: z.number().int().min(0).default(0),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  imageUrl: z.string().trim().min(1).max(400),
  variantTitleFa: z.string().trim().min(1).max(80).default('استاندارد'),
  variantColorNameFa: z.string().trim().max(40).default('طلایی'),
  variantColorHex: z.string().trim().max(20).default('#B5945B'),
  variantSizeLabelFa: z.string().trim().max(40).default('تک‌سایز'),
  initialStock: z.number().int().min(0).max(10000).default(5),
});

adminRouter.post('/products', requireAdminPermission('products.write'), (req, res) => {
  const parsed = productUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات محصول نامعتبر است.' });
  }
  const d = parsed.data;
  if (d.discountType === 'percent' && d.discountValue > 95) {
    return res.status(400).json({ error: 'تخفیف درصدی نمی‌تواند بیش از ۹۵ درصد باشد.' });
  }

  try {
    const productId = runImmediateTransaction(() => {
      const now = new Date().toISOString();
      const pRes = db
        .insert(products)
        .values({
          categoryId: d.categoryId,
          slug: d.slug,
          sku: d.sku.toUpperCase(),
          titleFa: normalizePersianText(d.titleFa),
          subtitleFa: normalizePersianText(d.subtitleFa),
          descriptionFa: normalizePersianText(d.descriptionFa),
          materialFa: normalizePersianText(d.materialFa),
          basePriceToman: d.basePriceToman,
          discountType: d.discountType,
          discountValue: d.discountValue,
          discountStartsAt: d.discountType !== 'none' ? now : null,
          isFeatured: d.isFeatured,
          isActive: d.isActive,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      const pid = Number(pRes.lastInsertRowid);
      db.insert(productImages)
        .values({
          productId: pid,
          url: d.imageUrl,
          altFa: normalizePersianText(d.titleFa),
          sortOrder: 0,
          isPrimary: true,
        })
        .run();

      const vRes = db
        .insert(productVariants)
        .values({
          productId: pid,
          sku: `${d.sku.toUpperCase()}-V1`,
          titleFa: normalizePersianText(d.variantTitleFa),
          colorNameFa: normalizePersianText(d.variantColorNameFa),
          colorHex: d.variantColorHex,
          sizeLabelFa: normalizePersianText(d.variantSizeLabelFa),
          priceDeltaToman: 0,
          isActive: true,
        })
        .run();

      db.insert(inventory)
        .values({
          variantId: Number(vRes.lastInsertRowid),
          stockQuantity: d.initialStock,
          reservedQuantity: 0,
          lowStockThreshold: 3,
          updatedAt: now,
        })
        .run();

      return pid;
    });

    writeAuditLog(req.admin!, 'CREATE_PRODUCT', 'product', productId, { titleFa: d.titleFa });
    return res.status(201).json({ id: productId });
  } catch {
    return res.status(409).json({ error: 'شناسه Slug یا SKU محصول تکراری است.' });
  }
});

const productImageInputSchema = z.object({
  url: z.string().trim().min(1).max(400),
  altFa: z.string().trim().max(180).optional(),
  isPrimary: z.boolean().optional(),
});

const productPatchSchema = z.object({
  categoryId: z.number().int().positive().optional(),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/).optional(),
  sku: z.string().trim().min(2).max(40).optional(),
  titleFa: z.string().trim().min(2).max(120).optional(),
  subtitleFa: z.string().trim().max(180).optional(),
  descriptionFa: z.string().trim().max(2000).optional(),
  materialFa: z.string().trim().max(160).optional(),
  basePriceToman: z.number().int().min(1000).max(500000000).optional(),
  discountType: z.enum(['none', 'percent', 'fixed']).optional(),
  discountValue: z.number().int().min(0).optional(),
  jalaliDiscountStart: z.string().trim().max(16).nullable().optional(),
  jalaliDiscountEnd: z.string().trim().max(16).nullable().optional(),
  clearDiscount: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  imageUrl: z.string().trim().min(1).max(400).optional(),
  images: z.array(productImageInputSchema).max(12).optional(),
});

adminRouter.patch('/products/:id', requireAdminPermission('products.write'), (req, res) => {
  const id = Number(req.params.id);
  const parsed = productPatchSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'اطلاعات ویرایش محصول نامعتبر است.' });
  }
  const existing = db.select().from(products).where(eq(products.id, id)).get();
  if (!existing) {
    return res.status(404).json({ error: 'محصول یافت نشد.' });
  }

  const d = parsed.data;
  const nextSlug = d.slug ? d.slug.toLowerCase() : undefined;
  const nextSku = d.sku ? d.sku.toUpperCase() : undefined;

  if (nextSlug) {
    const dupSlug = db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.slug, nextSlug), ne(products.id, id)))
      .get();
    if (dupSlug) {
      return res.status(409).json({ error: 'شناسه URL (Slug) برای محصول دیگری ثبت شده است.' });
    }
  }
  if (nextSku) {
    const dupSku = db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.sku, nextSku), ne(products.id, id)))
      .get();
    if (dupSku) {
      return res.status(409).json({ error: 'کد کالا (SKU) برای محصول دیگری ثبت شده است.' });
    }
  }

  const nextPrice = d.basePriceToman ?? existing.basePriceToman;
  const isClearingDiscount = d.clearDiscount === true || d.discountType === 'none';
  const nextDiscountType = isClearingDiscount ? 'none' : (d.discountType ?? existing.discountType);
  const nextDiscountValue = isClearingDiscount ? 0 : (d.discountValue ?? existing.discountValue);

  if (nextDiscountType === 'percent' && nextDiscountValue > 95) {
    return res.status(400).json({ error: 'تخفیف درصدی نمی‌تواند بیش از ۹۵ درصد باشد.' });
  }
  if (nextDiscountType === 'fixed' && nextDiscountValue >= nextPrice) {
    return res.status(400).json({ error: 'مبلغ تخفیف ثابت باید کمتر از قیمت پایه محصول باشد.' });
  }

  let nextStartsAt = existing.discountStartsAt;
  let nextEndsAt = existing.discountEndsAt;
  const now = new Date().toISOString();

  if (isClearingDiscount) {
    nextStartsAt = null;
    nextEndsAt = null;
  } else {
    if (d.jalaliDiscountStart !== undefined) {
      if (!d.jalaliDiscountStart) {
        nextStartsAt = null;
      } else {
        const parsedStart = jalaliDateStringToTehranUtcIso(d.jalaliDiscountStart, false);
        if (!parsedStart) {
          return res.status(400).json({ error: 'تاریخ شروع تخفیف نامعتبر است (فرمت: 1405-09-20).' });
        }
        nextStartsAt = parsedStart;
      }
    } else if (nextDiscountType !== 'none' && !nextStartsAt) {
      nextStartsAt = now;
    }

    if (d.jalaliDiscountEnd !== undefined) {
      if (!d.jalaliDiscountEnd) {
        nextEndsAt = null;
      } else {
        const parsedEnd = jalaliDateStringToTehranUtcIso(d.jalaliDiscountEnd, true);
        if (!parsedEnd) {
          return res.status(400).json({ error: 'تاریخ پایان تخفیف نامعتبر است (فرمت: 1405-09-30).' });
        }
        nextEndsAt = parsedEnd;
      }
    }

    if (nextStartsAt && nextEndsAt && Date.parse(nextStartsAt) > Date.parse(nextEndsAt)) {
      return res.status(400).json({ error: 'تاریخ پایان تخفیف نمی‌تواند قبل از تاریخ شروع باشد.' });
    }
  }

  runImmediateTransaction(() => {
    db.update(products)
      .set({
        ...(d.categoryId ? { categoryId: d.categoryId } : {}),
        ...(nextSlug ? { slug: nextSlug } : {}),
        ...(nextSku ? { sku: nextSku } : {}),
        ...(d.titleFa ? { titleFa: normalizePersianText(d.titleFa) } : {}),
        ...(d.subtitleFa !== undefined ? { subtitleFa: normalizePersianText(d.subtitleFa) } : {}),
        ...(d.descriptionFa !== undefined ? { descriptionFa: normalizePersianText(d.descriptionFa) } : {}),
        ...(d.materialFa !== undefined ? { materialFa: normalizePersianText(d.materialFa) } : {}),
        basePriceToman: nextPrice,
        discountType: nextDiscountType,
        discountValue: nextDiscountValue,
        discountStartsAt: nextStartsAt,
        discountEndsAt: nextEndsAt,
        ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        updatedAt: now,
      })
      .where(eq(products.id, id))
      .run();

    if (d.images && d.images.length > 0) {
      db.delete(productImages).where(eq(productImages.productId, id)).run();
      const hasPrimary = d.images.some((img) => img.isPrimary);
      d.images.forEach((img, idx) => {
        db.insert(productImages)
          .values({
            productId: id,
            url: img.url,
            altFa: normalizePersianText(img.altFa || d.titleFa || existing.titleFa),
            sortOrder: idx,
            isPrimary: hasPrimary ? Boolean(img.isPrimary) : idx === 0,
          })
          .run();
      });
    } else if (d.imageUrl) {
      const existingImgs = db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, id))
        .all();
      const primaryImg = existingImgs.find((img) => img.isPrimary) || existingImgs[0];
      if (primaryImg) {
        db.update(productImages)
          .set({ url: d.imageUrl, isPrimary: true })
          .where(eq(productImages.id, primaryImg.id))
          .run();
      } else {
        db.insert(productImages)
          .values({
            productId: id,
            url: d.imageUrl,
            altFa: normalizePersianText(d.titleFa || existing.titleFa),
            sortOrder: 0,
            isPrimary: true,
          })
          .run();
      }
    }
  });

  writeAuditLog(req.admin!, isClearingDiscount ? 'CLEAR_PRODUCT_DISCOUNT' : 'UPDATE_PRODUCT', 'product', id, d);
  res.json({ ok: true });
});

adminRouter.delete('/products/:id', requireAdminPermission('products.write'), (req, res) => {
  releaseExpiredReservations();
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'شناسه محصول نامعتبر است.' });
  }

  try {
    const result = runImmediateTransaction(() => {
      const existing = db.select().from(products).where(eq(products.id, id)).get();
      if (!existing) {
        throw new Error('NOT_FOUND');
      }

      const prodVariants = db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.productId, id))
        .all();
      const variantIds = prodVariants.map((v) => v.id);

      if (variantIds.length > 0) {
        const nowIso = new Date().toISOString();
        const activeRes = db
          .select({ id: inventoryReservations.id })
          .from(inventoryReservations)
          .where(
            and(
              inArray(inventoryReservations.variantId, variantIds),
              eq(inventoryReservations.status, 'active'),
              gt(inventoryReservations.expiresAt, nowIso)
            )
          )
          .get();
        if (activeRes) {
          throw new Error('ACTIVE_RESERVATION');
        }
      }

      // Preserve historical order item snapshots while detaching FK links cleanly
      db.update(orderItems)
        .set({ productId: null, variantId: null })
        .where(eq(orderItems.productId, id))
        .run();

      db.delete(cartItems).where(eq(cartItems.productId, id)).run();
      db.delete(favorites).where(eq(favorites.productId, id)).run();
      if (variantIds.length > 0) {
        db.delete(inventoryReservations).where(inArray(inventoryReservations.variantId, variantIds)).run();
        db.delete(inventory).where(inArray(inventory.variantId, variantIds)).run();
      }
      db.delete(productImages).where(eq(productImages.productId, id)).run();
      db.delete(productVariants).where(eq(productVariants.productId, id)).run();
      db.delete(products).where(eq(products.id, id)).run();

      return existing.titleFa;
    });

    writeAuditLog(req.admin!, 'DELETE_PRODUCT', 'product', id, { titleFa: result });
    return res.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      return res.status(404).json({ error: 'محصول یافت نشد.' });
    }
    if (err instanceof Error && err.message === 'ACTIVE_RESERVATION') {
      return res.status(409).json({
        error:
          'بخشی از موجودی این محصول هم‌اکنون در سبد/سفارش در انتظار پرداخت رزرو شده است و تا زمان لغو یا اتمام مهلت پرداخت قابل حذف نیست.',
      });
    }
    return res.status(500).json({ error: 'خطا در حذف محصول.' });
  }
});

const variantCreateSchema = z.object({
  sku: z.string().trim().min(2).max(50),
  titleFa: z.string().trim().min(1).max(80),
  colorNameFa: z.string().trim().max(40).default(''),
  colorHex: z.string().trim().max(20).default('#B5945B'),
  sizeLabelFa: z.string().trim().max(40).default('تک‌سایز'),
  priceDeltaToman: z.number().int().min(-50000000).max(500000000).default(0),
  stockQuantity: z.number().int().min(0).max(100000).default(5),
  lowStockThreshold: z.number().int().min(0).max(1000).default(3),
  isActive: z.boolean().default(true),
});

adminRouter.post('/products/:id/variants', requireAdminPermission('products.write'), (req, res) => {
  const productId = Number(req.params.id);
  const parsed = variantCreateSchema.safeParse(req.body);
  if (!Number.isInteger(productId) || !parsed.success) {
    return res.status(400).json({ error: 'اطلاعات تنوع محصول نامعتبر است.' });
  }
  const prod = db.select({ id: products.id }).from(products).where(eq(products.id, productId)).get();
  if (!prod) {
    return res.status(404).json({ error: 'محصول یافت نشد.' });
  }

  const d = parsed.data;
  const skuUpper = d.sku.toUpperCase();
  const dupSku = db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.sku, skuUpper))
    .get();
  if (dupSku) {
    return res.status(409).json({ error: 'کد SKU تنوع تکراری است.' });
  }

  const variantId = runImmediateTransaction(() => {
    const now = new Date().toISOString();
    const inserted = db
      .insert(productVariants)
      .values({
        productId,
        sku: skuUpper,
        titleFa: normalizePersianText(d.titleFa),
        colorNameFa: normalizePersianText(d.colorNameFa),
        colorHex: d.colorHex || '#B5945B',
        sizeLabelFa: normalizePersianText(d.sizeLabelFa),
        priceDeltaToman: d.priceDeltaToman,
        isActive: d.isActive,
      })
      .run();
    const vid = Number(inserted.lastInsertRowid);
    db.insert(inventory)
      .values({
        variantId: vid,
        stockQuantity: d.stockQuantity,
        reservedQuantity: 0,
        lowStockThreshold: d.lowStockThreshold,
        updatedAt: now,
      })
      .run();
    return vid;
  });

  writeAuditLog(req.admin!, 'CREATE_VARIANT', 'variant', variantId, { productId, sku: skuUpper });
  res.status(201).json({ id: variantId });
});

const variantPatchSchema = z.object({
  sku: z.string().trim().min(2).max(50).optional(),
  titleFa: z.string().trim().min(1).max(80).optional(),
  colorNameFa: z.string().trim().max(40).optional(),
  colorHex: z.string().trim().max(20).optional(),
  sizeLabelFa: z.string().trim().max(40).optional(),
  priceDeltaToman: z.number().int().min(-50000000).max(500000000).optional(),
  isActive: z.boolean().optional(),
  stockQuantity: z.number().int().min(0).max(100000).optional(),
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
});

adminRouter.patch('/variants/:variantId', requireAdmin, (req, res) => {
  if (
    !req.admin!.isPrimary &&
    !req.admin!.permissions.includes('products.write') &&
    !req.admin!.permissions.includes('inventory.write')
  ) {
    return res.status(403).json({ error: 'شما مجوز ویرایش تنوع یا موجودی را ندارید.' });
  }
  releaseExpiredReservations();
  const variantId = Number(req.params.variantId);
  const parsed = variantPatchSchema.safeParse(req.body);
  if (!Number.isInteger(variantId) || !parsed.success) {
    return res.status(400).json({ error: 'اطلاعات ویرایش تنوع نامعتبر است.' });
  }

  const d = parsed.data;
  const variant = db.select().from(productVariants).where(eq(productVariants.id, variantId)).get();
  if (!variant) {
    return res.status(404).json({ error: 'تنوع محصول یافت نشد.' });
  }

  if (d.sku) {
    const skuUpper = d.sku.toUpperCase();
    const dup = db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(and(eq(productVariants.sku, skuUpper), ne(productVariants.id, variantId)))
      .get();
    if (dup) {
      return res.status(409).json({ error: 'کد SKU تنوع برای محصول یا تنوع دیگری ثبت شده است.' });
    }
  }

  const inv = db.select().from(inventory).where(eq(inventory.variantId, variantId)).get();
  if (d.stockQuantity !== undefined && inv && d.stockQuantity < inv.reservedQuantity) {
    return res.status(409).json({
      error: `در حال حاضر ${inv.reservedQuantity} عدد در سفارش‌های در انتظار پرداخت رزرو شده است و موجودی کل نمی‌تواند کمتر از آن باشد.`,
    });
  }

  runImmediateTransaction(() => {
    db.update(productVariants)
      .set({
        ...(d.sku ? { sku: d.sku.toUpperCase() } : {}),
        ...(d.titleFa !== undefined ? { titleFa: normalizePersianText(d.titleFa) } : {}),
        ...(d.colorNameFa !== undefined ? { colorNameFa: normalizePersianText(d.colorNameFa) } : {}),
        ...(d.colorHex !== undefined ? { colorHex: d.colorHex } : {}),
        ...(d.sizeLabelFa !== undefined ? { sizeLabelFa: normalizePersianText(d.sizeLabelFa) } : {}),
        ...(d.priceDeltaToman !== undefined ? { priceDeltaToman: d.priceDeltaToman } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      })
      .where(eq(productVariants.id, variantId))
      .run();

    if (d.stockQuantity !== undefined || d.lowStockThreshold !== undefined) {
      const now = new Date().toISOString();
      if (inv) {
        db.update(inventory)
          .set({
            ...(d.stockQuantity !== undefined ? { stockQuantity: d.stockQuantity } : {}),
            ...(d.lowStockThreshold !== undefined ? { lowStockThreshold: d.lowStockThreshold } : {}),
            updatedAt: now,
          })
          .where(eq(inventory.variantId, variantId))
          .run();
      } else {
        db.insert(inventory)
          .values({
            variantId,
            stockQuantity: d.stockQuantity ?? 0,
            reservedQuantity: 0,
            lowStockThreshold: d.lowStockThreshold ?? 3,
            updatedAt: now,
          })
          .run();
      }
    }
  });

  writeAuditLog(req.admin!, 'UPDATE_VARIANT', 'variant', variantId, d);
  res.json({ ok: true });
});

adminRouter.delete('/variants/:variantId', requireAdmin, (req, res) => {
  if (
    !req.admin!.isPrimary &&
    !req.admin!.permissions.includes('products.write') &&
    !req.admin!.permissions.includes('inventory.write')
  ) {
    return res.status(403).json({ error: 'شما مجوز حذف از انبار را ندارید.' });
  }
  releaseExpiredReservations();
  const variantId = Number(req.params.variantId);
  if (!Number.isInteger(variantId)) {
    return res.status(400).json({ error: 'شناسه تنوع نامعتبر است.' });
  }
  const deleteProductIfLast = req.query.deleteProductIfLast === 'true';

  try {
    const info = runImmediateTransaction(() => {
      const variant = db.select().from(productVariants).where(eq(productVariants.id, variantId)).get();
      if (!variant) {
        throw new Error('NOT_FOUND');
      }
      const nowIso = new Date().toISOString();
      const activeRes = db
        .select({ id: inventoryReservations.id })
        .from(inventoryReservations)
        .where(
          and(
            eq(inventoryReservations.variantId, variantId),
            eq(inventoryReservations.status, 'active'),
            gt(inventoryReservations.expiresAt, nowIso)
          )
        )
        .get();
      if (activeRes) {
        throw new Error('ACTIVE_RESERVATION');
      }

      const siblingCount = db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.productId, variant.productId))
        .all().length;

      if (siblingCount <= 1) {
        if (!deleteProductIfLast) {
          throw new Error('LAST_VARIANT');
        }
        // Delete entire product cleanly
        db.update(orderItems)
          .set({ productId: null, variantId: null })
          .where(eq(orderItems.productId, variant.productId))
          .run();
        db.delete(cartItems).where(eq(cartItems.productId, variant.productId)).run();
        db.delete(favorites).where(eq(favorites.productId, variant.productId)).run();
        db.delete(inventoryReservations).where(eq(inventoryReservations.variantId, variantId)).run();
        db.delete(inventory).where(eq(inventory.variantId, variantId)).run();
        db.delete(productImages).where(eq(productImages.productId, variant.productId)).run();
        db.delete(productVariants).where(eq(productVariants.id, variantId)).run();
        db.delete(products).where(eq(products.id, variant.productId)).run();
        return { deletedProduct: true, productId: variant.productId, sku: variant.sku };
      }

      db.update(orderItems)
        .set({ variantId: null })
        .where(eq(orderItems.variantId, variantId))
        .run();
      db.delete(cartItems).where(eq(cartItems.variantId, variantId)).run();
      db.delete(inventoryReservations).where(eq(inventoryReservations.variantId, variantId)).run();
      db.delete(inventory).where(eq(inventory.variantId, variantId)).run();
      db.delete(productVariants).where(eq(productVariants.id, variantId)).run();
      return { deletedProduct: false, productId: variant.productId, sku: variant.sku };
    });

    writeAuditLog(
      req.admin!,
      info.deletedProduct ? 'DELETE_PRODUCT_VIA_LAST_VARIANT' : 'DELETE_VARIANT',
      'variant',
      variantId,
      info
    );
    return res.json({ ok: true, deletedProduct: info.deletedProduct });
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      return res.status(404).json({ error: 'تنوع محصول یافت نشد.' });
    }
    if (err instanceof Error && err.message === 'ACTIVE_RESERVATION') {
      return res.status(409).json({
        error: 'این تنوع در سفارش در انتظار پرداخت رزرو شده است و تا تعیین تکلیف قابل حذف نیست.',
      });
    }
    if (err instanceof Error && err.message === 'LAST_VARIANT') {
      return res.status(409).json({
        error: 'این تنها تنوع محصول است. برای حذف، تایید حذف کل محصول را انتخاب کنید.',
        code: 'LAST_VARIANT',
      });
    }
    return res.status(500).json({ error: 'خطا در حذف تنوع از انبار.' });
  }
});

adminRouter.patch('/inventory/:variantId', requireAdminPermission('inventory.write'), (req, res) => {
  releaseExpiredReservations();
  const variantId = Number(req.params.variantId);
  const schema = z.object({
    stockQuantity: z.number().int().min(0).max(100000),
    lowStockThreshold: z.number().int().min(0).max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(variantId) || !parsed.success) {
    return res.status(400).json({ error: 'مقدار موجودی نامعتبر است.' });
  }

  const inv = db.select().from(inventory).where(eq(inventory.variantId, variantId)).get();
  if (!inv) {
    return res.status(404).json({ error: 'تنوع محصول در انبار یافت نشد.' });
  }
  if (parsed.data.stockQuantity < inv.reservedQuantity) {
    return res.status(409).json({
      error: `در حال حاضر ${inv.reservedQuantity} عدد در سفارش‌های در انتظار پرداخت رزرو شده است و موجودی کل نمی‌تواند کمتر از آن باشد.`,
    });
  }

  db.update(inventory)
    .set({
      stockQuantity: parsed.data.stockQuantity,
      ...(parsed.data.lowStockThreshold !== undefined
        ? { lowStockThreshold: parsed.data.lowStockThreshold }
        : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(inventory.variantId, variantId))
    .run();

  writeAuditLog(req.admin!, 'UPDATE_INVENTORY', 'variant', variantId, parsed.data);
  res.json({ ok: true });
});

// ============================================================================
// ORDERS MANAGEMENT & TIPAX TRACKING
// ============================================================================

adminRouter.get('/orders', requireAdminPermission('orders.read'), (_req, res) => {
  releaseExpiredReservations();
  const allOrders = db.select().from(orders).orderBy(desc(orders.createdAt)).all();
  const enriched = allOrders.map((o) => ({
    ...o,
    items: db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).all(),
    payments: db
      .select()
      .from(payments)
      .where(eq(payments.orderId, o.id))
      .orderBy(desc(payments.createdAt))
      .all(),
  }));
  res.json({ orders: enriched });
});

const adminOrderPatchSchema = z.object({
  status: z.enum(['pending_payment', 'paid_processing', 'shipped', 'delivered', 'cancelled']).optional(),
  tipaxTrackingCode: z.string().trim().max(60).optional().nullable(),
  shippingAdminNote: z.string().trim().max(300).optional().nullable(),
  cancellationReason: z.string().trim().max(300).optional(),
});

adminRouter.patch('/orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = adminOrderPatchSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'اطلاعات به‌روزرسانی سفارش نامعتبر است.' });
  }

  const order = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order) {
    return res.status(404).json({ error: 'سفارش یافت نشد.' });
  }

  const d = parsed.data;
  const admin = req.admin!;

  if (d.status === 'cancelled') {
    if (!admin.isPrimary && !admin.permissions.includes('orders.cancel')) {
      return res.status(403).json({ error: 'شما مجوز لغو سفارش ندارید.' });
    }
    if (!d.cancellationReason || d.cancellationReason.trim().length < 3) {
      return res.status(400).json({ error: 'ثبت دلیل لغو سفارش الزامی است.' });
    }
    if (order.status === 'cancelled') {
      return res.status(409).json({ error: 'این سفارش قبلاً لغو شده است.' });
    }

    runImmediateTransaction(() => {
      const nowIso = new Date().toISOString();
      const wasPaid = order.paymentStatus === 'successful';

      // Release active reservations or restore confirmed stock
      const resvs = db
        .select()
        .from(inventoryReservations)
        .where(eq(inventoryReservations.orderId, order.id))
        .all();

      for (const r of resvs) {
        if (r.status === 'active') {
          db.update(inventoryReservations)
            .set({ status: 'released', updatedAt: nowIso })
            .where(eq(inventoryReservations.id, r.id))
            .run();
          sqlite
            .prepare(
              `UPDATE inventory SET reserved_quantity = MAX(0, reserved_quantity - ?), updated_at = ? WHERE variant_id = ?`
            )
            .run(r.quantity, nowIso, r.variantId);
        } else if (r.status === 'consumed') {
          db.update(inventoryReservations)
            .set({ status: 'released', updatedAt: nowIso })
            .where(eq(inventoryReservations.id, r.id))
            .run();
          sqlite
            .prepare(
              `UPDATE inventory SET stock_quantity = stock_quantity + ?, updated_at = ? WHERE variant_id = ?`
            )
            .run(r.quantity, nowIso, r.variantId);
        }
      }

      db.update(orders)
        .set({
          status: 'cancelled',
          paymentStatus: wasPaid ? order.paymentStatus : 'cancelled',
          cancellationReason: normalizePersianText(d.cancellationReason!),
          cancelledByAdminId: admin.id,
          refundStatus: wasPaid ? 'refund_required' : 'not_applicable',
          updatedAt: nowIso,
        })
        .where(eq(orders.id, order.id))
        .run();
    });

    writeAuditLog(admin, 'CANCEL_ORDER', 'order', order.orderNumber, {
      reason: d.cancellationReason,
    });
    return res.json({ ok: true });
  }

  if (!admin.isPrimary && !admin.permissions.includes('orders.update')) {
    return res.status(403).json({ error: 'شما مجوز ویرایش وضعیت سفارش را ندارید.' });
  }

  if ((d.status === 'paid_processing' || d.status === 'shipped' || d.status === 'delivered') && order.paymentStatus !== 'successful') {
    return res.status(409).json({
      error: 'سفارش بدون پرداخت تاییدشده نمی‌تواند به وضعیت آماده‌سازی یا ارسال‌شده منتقل شود.',
    });
  }

  db.update(orders)
    .set({
      ...(d.status ? { status: d.status } : {}),
      ...(d.tipaxTrackingCode !== undefined
        ? { tipaxTrackingCode: d.tipaxTrackingCode ? toEnglishDigits(d.tipaxTrackingCode.trim()) : null }
        : {}),
      ...(d.shippingAdminNote !== undefined
        ? { shippingAdminNote: d.shippingAdminNote ? normalizePersianText(d.shippingAdminNote) : null }
        : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(orders.id, order.id))
    .run();

  writeAuditLog(admin, 'UPDATE_ORDER', 'order', order.orderNumber, d);
  return res.json({ ok: true });
});

// ============================================================================
// CUSTOMERS READ
// ============================================================================

adminRouter.get('/customers', requireAdminPermission('customers.read'), (_req, res) => {
  const custs = db
    .select({
      id: customers.id,
      mobile: customers.mobile,
      fullName: customers.fullName,
      email: customers.email,
      authMode: customers.authMode,
      isActive: customers.isActive,
      createdAt: customers.createdAt,
    })
    .from(customers)
    .orderBy(desc(customers.createdAt))
    .all();

  const allOrders = db.select().from(orders).all();
  const enriched = custs.map((c) => {
    const custOrders = allOrders.filter((o) => o.customerId === c.id);
    return {
      ...c,
      ordersCount: custOrders.length,
      totalSpentToman: custOrders
        .filter((o) => o.paymentStatus === 'successful')
        .reduce((s, o) => s + o.totalOnlinePayableToman, 0),
    };
  });

  res.json({ customers: enriched });
});

// ============================================================================
// SHIPPING SETTINGS & JALALI FREE-SHIPPING CAMPAIGNS
// ============================================================================

adminRouter.get('/shipping', requireAdminPermission('shipping.write'), (_req, res) => {
  let settings = db.select().from(shippingSettings).get();
  if (!settings) {
    const now = new Date().toISOString();
    const ins = db
      .insert(shippingSettings)
      .values({
        shippingCompany: 'TIPAX',
        fixedFeeToman: 85000,
        freeShippingMinOrderToman: 3500000,
        allowPrepaid: true,
        allowPayOnDelivery: true,
        updatedAt: now,
      })
      .run();
    settings = db
      .select()
      .from(shippingSettings)
      .where(eq(shippingSettings.id, Number(ins.lastInsertRowid)))
      .get();
  }
  const campaigns = db.select().from(shippingCampaigns).orderBy(desc(shippingCampaigns.createdAt)).all();
  res.json({ settings, campaigns });
});

adminRouter.patch('/shipping/settings', requireAdminPermission('shipping.write'), (req, res) => {
  const raw = req.body || {};
  const fixedFeeToman = Number(toEnglishDigits(String(raw.fixedFeeToman ?? '')));
  const freeShippingMinOrderToman = Number(
    toEnglishDigits(String(raw.freeShippingMinOrderToman ?? ''))
  );
  const schema = z.object({
    fixedFeeToman: z.number().int().min(0).max(5000000),
    freeShippingMinOrderToman: z.number().int().min(0).max(100000000),
    allowPrepaid: z.boolean(),
    allowPayOnDelivery: z.boolean(),
  });
  const parsed = schema.safeParse({
    fixedFeeToman,
    freeShippingMinOrderToman,
    allowPrepaid: Boolean(raw.allowPrepaid),
    allowPayOnDelivery: Boolean(raw.allowPayOnDelivery),
  });
  if (!parsed.success) {
    return res.status(400).json({ error: 'مقادیر عددی تعرفه یا حداقل خرید ارسال تیپاکس نامعتبر است.' });
  }
  if (!parsed.data.allowPrepaid && !parsed.data.allowPayOnDelivery) {
    return res.status(400).json({
      error: 'حداقل یکی از روش‌های پرداخت کرایه ارسال تیپاکس (آنلاین یا در محل) باید فعال باشد.',
    });
  }

  const existing = db.select().from(shippingSettings).get();
  const now = new Date().toISOString();
  let updatedId = existing?.id || 1;
  if (existing) {
    db.update(shippingSettings)
      .set({ ...parsed.data, updatedAt: now })
      .where(eq(shippingSettings.id, existing.id))
      .run();
  } else {
    const ins = db
      .insert(shippingSettings)
      .values({
        shippingCompany: 'TIPAX',
        ...parsed.data,
        updatedAt: now,
      })
      .run();
    updatedId = Number(ins.lastInsertRowid);
  }
  const updated = db.select().from(shippingSettings).where(eq(shippingSettings.id, updatedId)).get();
  writeAuditLog(req.admin!, 'UPDATE_SHIPPING_SETTINGS', 'shipping', updatedId, parsed.data);
  res.json({ ok: true, settings: updated });
});

adminRouter.post('/shipping/campaigns', requireAdminPermission('shipping.write'), (req, res) => {
  const schema = z.object({
    titleFa: z.string().trim().min(3).max(120),
    minOrderToman: z.number().int().min(0).max(100000000),
    jalaliStart: z.string().trim().min(8).max(12), // YYYY-MM-DD in Asia/Tehran
    jalaliEnd: z.string().trim().min(8).max(12),
    isActive: z.boolean().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات کمپین ارسال رایگان نامعتبر است.' });
  }

  const startsAt = jalaliDateStringToTehranUtcIso(parsed.data.jalaliStart, false);
  const endsAt = jalaliDateStringToTehranUtcIso(parsed.data.jalaliEnd, true);
  if (!startsAt || !endsAt || Date.parse(startsAt) > Date.parse(endsAt)) {
    return res.status(400).json({ error: 'بازه تاریخ شمسی نامعتبر است (فرمت صحیح: 1405-09-20).' });
  }

  const now = new Date().toISOString();
  const inserted = db
    .insert(shippingCampaigns)
    .values({
      titleFa: normalizePersianText(parsed.data.titleFa),
      minOrderToman: parsed.data.minOrderToman,
      startsAt,
      endsAt,
      isActive: parsed.data.isActive,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog(
    req.admin!,
    'CREATE_SHIPPING_CAMPAIGN',
    'shipping_campaign',
    Number(inserted.lastInsertRowid),
    parsed.data
  );
  res.status(201).json({ id: Number(inserted.lastInsertRowid) });
});

adminRouter.delete('/shipping/campaigns/:id', requireAdminPermission('shipping.write'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'شناسه نامعتبر است.' });
  db.delete(shippingCampaigns).where(eq(shippingCampaigns.id, id)).run();
  writeAuditLog(req.admin!, 'DELETE_SHIPPING_CAMPAIGN', 'shipping_campaign', id);
  res.json({ ok: true });
});

// ============================================================================
// COUPONS MANAGEMENT
// ============================================================================

adminRouter.get('/coupons', requireAdminPermission('coupons.write'), (_req, res) => {
  const list = db.select().from(coupons).orderBy(desc(coupons.createdAt)).all();
  res.json({ coupons: list });
});

adminRouter.post('/coupons', requireAdminPermission('coupons.write'), (req, res) => {
  const schema = z.object({
    code: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9_-]+$/),
    titleFa: z.string().trim().min(2).max(100),
    discountType: z.enum(['percent', 'fixed']),
    discountValue: z.number().int().min(1),
    maxDiscountToman: z.number().int().min(0).nullable().optional(),
    minOrderToman: z.number().int().min(0).default(0),
    allowWithProductDiscount: z.boolean().default(false),
    usageLimitTotal: z.number().int().min(1).nullable().optional(),
    usageLimitPerCustomer: z.number().int().min(1).default(1),
    jalaliStart: z.string().trim().min(8).max(12),
    jalaliEnd: z.string().trim().min(8).max(12),
    isActive: z.boolean().default(true),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات کد تخفیف نامعتبر است.' });
  }
  const d = parsed.data;
  if (d.discountType === 'percent' && d.discountValue > 90) {
    return res.status(400).json({ error: 'درصد کد تخفیف نباید از ۹۰٪ بیشتر باشد.' });
  }

  const startsAt = jalaliDateStringToTehranUtcIso(d.jalaliStart, false);
  const endsAt = jalaliDateStringToTehranUtcIso(d.jalaliEnd, true);
  if (!startsAt || !endsAt || Date.parse(startsAt) > Date.parse(endsAt)) {
    return res.status(400).json({ error: 'بازه تاریخ شمسی کد تخفیف نامعتبر است.' });
  }

  try {
    const now = new Date().toISOString();
    const inserted = db
      .insert(coupons)
      .values({
        code: d.code.toUpperCase(),
        titleFa: normalizePersianText(d.titleFa),
        discountType: d.discountType,
        discountValue: d.discountValue,
        maxDiscountToman: d.maxDiscountToman ?? null,
        minOrderToman: d.minOrderToman,
        allowWithProductDiscount: d.allowWithProductDiscount,
        usageLimitTotal: d.usageLimitTotal ?? null,
        usageLimitPerCustomer: d.usageLimitPerCustomer,
        usedCount: 0,
        startsAt,
        endsAt,
        isActive: d.isActive,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    writeAuditLog(req.admin!, 'CREATE_COUPON', 'coupon', d.code.toUpperCase(), d);
    res.status(201).json({ id: Number(inserted.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'این کد تخفیف قبلاً ثبت شده است.' });
  }
});

adminRouter.patch('/coupons/:id', requireAdminPermission('coupons.write'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'شناسه کد تخفیف نامعتبر است.' });
  }
  const existing = db.select().from(coupons).where(eq(coupons.id, id)).get();
  if (!existing) {
    return res.status(404).json({ error: 'کد تخفیف یافت نشد.' });
  }

  const schema = z.object({
    isActive: z.boolean().optional(),
    endNow: z.boolean().optional(),
    titleFa: z.string().trim().min(2).max(100).optional(),
    discountType: z.enum(['percent', 'fixed']).optional(),
    discountValue: z.number().int().min(1).optional(),
    maxDiscountToman: z.number().int().min(0).nullable().optional(),
    minOrderToman: z.number().int().min(0).optional(),
    allowWithProductDiscount: z.boolean().optional(),
    jalaliStart: z.string().trim().min(8).max(12).optional(),
    jalaliEnd: z.string().trim().min(8).max(12).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات ویرایش کد تخفیف نامعتبر است.' });
  }

  const d = parsed.data;
  const now = new Date().toISOString();
  const nextType = d.discountType ?? existing.discountType;
  const nextVal = d.discountValue ?? existing.discountValue;
  if (nextType === 'percent' && nextVal > 90) {
    return res.status(400).json({ error: 'درصد کد تخفیف نباید از ۹۰٪ بیشتر باشد.' });
  }

  let nextStarts = existing.startsAt;
  let nextEnds = existing.endsAt;
  if (d.endNow) {
    nextEnds = now;
  } else {
    if (d.jalaliStart) {
      const s = jalaliDateStringToTehranUtcIso(d.jalaliStart, false);
      if (!s) return res.status(400).json({ error: 'تاریخ شروع شمسی نامعتبر است.' });
      nextStarts = s;
    }
    if (d.jalaliEnd) {
      const e = jalaliDateStringToTehranUtcIso(d.jalaliEnd, true);
      if (!e) return res.status(400).json({ error: 'تاریخ پایان شمسی نامعتبر است.' });
      nextEnds = e;
    }
    if (Date.parse(nextStarts) > Date.parse(nextEnds)) {
      return res.status(400).json({ error: 'بازه تاریخ شمسی کد تخفیف نامعتبر است.' });
    }
  }

  const nextActive = d.endNow ? false : (d.isActive ?? existing.isActive);

  db.update(coupons)
    .set({
      ...(d.titleFa ? { titleFa: normalizePersianText(d.titleFa) } : {}),
      ...(d.discountType ? { discountType: d.discountType } : {}),
      ...(d.discountValue !== undefined ? { discountValue: d.discountValue } : {}),
      ...(d.maxDiscountToman !== undefined ? { maxDiscountToman: d.maxDiscountToman } : {}),
      ...(d.minOrderToman !== undefined ? { minOrderToman: d.minOrderToman } : {}),
      ...(d.allowWithProductDiscount !== undefined
        ? { allowWithProductDiscount: d.allowWithProductDiscount }
        : {}),
      startsAt: nextStarts,
      endsAt: nextEnds,
      isActive: nextActive,
      updatedAt: now,
    })
    .where(eq(coupons.id, id))
    .run();

  writeAuditLog(req.admin!, d.endNow ? 'END_COUPON_EARLY' : 'UPDATE_COUPON', 'coupon', id, d);
  res.json({ ok: true });
});

adminRouter.delete('/coupons/:id', requireAdminPermission('coupons.write'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'شناسه کد تخفیف نامعتبر است.' });
  }

  const existing = db.select().from(coupons).where(eq(coupons.id, id)).get();
  if (!existing) {
    return res.status(404).json({ error: 'کد تخفیف یافت نشد.' });
  }

  runImmediateTransaction(() => {
    db.update(orders).set({ couponId: null }).where(eq(orders.couponId, id)).run();
    db.delete(couponUsage).where(eq(couponUsage.couponId, id)).run();
    db.delete(coupons).where(eq(coupons.id, id)).run();
  });

  writeAuditLog(req.admin!, 'DELETE_COUPON', 'coupon', existing.code, { id });
  res.json({ ok: true });
});

// ============================================================================
// HOMEPAGE CMS & STORE SETTINGS
// ============================================================================

adminRouter.get('/cms', requireAdminPermission('cms.write'), (_req, res) => {
  res.json({
    homepageContent: db.select().from(homepageContent).get(),
    storeSettings: db.select().from(storeSettings).get(),
  });
});

adminRouter.patch('/cms/homepage', requireAdminPermission('cms.write'), (req, res) => {
  const schema = z.object({
    heroKickerFa: z.string().trim().min(2).max(120),
    heroTitleFa: z.string().trim().min(2).max(120),
    heroSubtitleFa: z.string().trim().min(4).max(400),
    heroCtaTextFa: z.string().trim().min(2).max(40),
    heroImageUrl: z.string().trim().min(1).max(400),
    promoBannerTextFa: z.string().trim().max(200),
    promoBannerEnabled: z.boolean(),
    storyTitleFa: z.string().trim().min(2).max(150),
    storyBodyFa: z.string().trim().min(10).max(1200),
    storyImageUrl: z.string().trim().min(1).max(400),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات صفحه اصلی نامعتبر است.' });
  }

  const existing = db.select().from(homepageContent).get();
  const d = parsed.data;
  if (existing) {
    db.update(homepageContent)
      .set({
        heroKickerFa: normalizePersianText(d.heroKickerFa),
        heroTitleFa: normalizePersianText(d.heroTitleFa),
        heroSubtitleFa: normalizePersianText(d.heroSubtitleFa),
        heroCtaTextFa: normalizePersianText(d.heroCtaTextFa),
        heroImageUrl: d.heroImageUrl,
        promoBannerTextFa: normalizePersianText(d.promoBannerTextFa),
        promoBannerEnabled: d.promoBannerEnabled,
        storyTitleFa: normalizePersianText(d.storyTitleFa),
        storyBodyFa: normalizePersianText(d.storyBodyFa),
        storyImageUrl: d.storyImageUrl,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(homepageContent.id, existing.id))
      .run();
  }
  writeAuditLog(req.admin!, 'UPDATE_HOMEPAGE_CMS', 'homepage', existing?.id || 1);
  res.json({ ok: true });
});

adminRouter.patch('/cms/store-settings', requireAdminPermission('cms.write'), (req, res) => {
  const schema = z.object({
    brandLatin: z.string().trim().min(1).max(40),
    brandPersian: z.string().trim().min(1).max(40),
    taglineFa: z.string().trim().min(2).max(200),
    logoUrl: z.string().trim().max(400),
    supportPhone: z.string().trim().min(5).max(30),
    supportEmail: z.string().trim().email(),
    instagramHandle: z.string().trim().max(60),
    reservationTtlMinutes: z.number().int().min(5).max(120),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'تنظیمات فروشگاه نامعتبر است.' });
  }
  const existing = db.select().from(storeSettings).get();
  if (existing) {
    db.update(storeSettings)
      .set({
        ...parsed.data,
        brandPersian: normalizePersianText(parsed.data.brandPersian),
        taglineFa: normalizePersianText(parsed.data.taglineFa),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(storeSettings.id, existing.id))
      .run();
  }
  writeAuditLog(req.admin!, 'UPDATE_STORE_SETTINGS', 'store_settings', existing?.id || 1);
  res.json({ ok: true });
});

// ============================================================================
// MULTIPLE ADMINISTRATORS, RBAC ROLES & AUDIT LOGS
// ============================================================================

adminRouter.get('/team', requireAdminPermission('admins.manage'), (_req, res) => {
  const adminsList = db
    .select({
      id: administrators.id,
      username: administrators.username,
      fullName: administrators.fullName,
      mobile: administrators.mobile,
      roleId: administrators.roleId,
      isPrimary: administrators.isPrimary,
      isActive: administrators.isActive,
      lastLoginAt: administrators.lastLoginAt,
      createdAt: administrators.createdAt,
    })
    .from(administrators)
    .all();

  const roles = db.select().from(adminRoles).all();
  const permissions = db.select().from(adminPermissions).all();
  const rolePerms = db.select().from(adminRolePermissions).all();

  res.json({
    admins: adminsList,
    roles: roles.map((r) => ({
      ...r,
      permissionIds: rolePerms.filter((rp) => rp.roleId === r.id).map((rp) => rp.permissionId),
    })),
    permissions,
  });
});

adminRouter.post('/team/admins', requireAdminPermission('admins.manage'), (req, res) => {
  const schema = z.object({
    username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9_.-]+$/),
    fullName: z.string().trim().min(2).max(80),
    mobile: z.string().trim().min(10).max(16),
    password: z.string().min(8).max(100),
    roleId: z.number().int().positive(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات مدیر جدید نامعتبر است.' });
  }
  const mobile = normalizeIranMobile(parsed.data.mobile);
  if (!isValidIranMobile(mobile)) {
    return res.status(400).json({ error: 'شماره موبایل معتبر نیست.' });
  }

  const targetRole = db.select().from(adminRoles).where(eq(adminRoles.id, parsed.data.roleId)).get();
  if (!targetRole || targetRole.slug === 'primary_admin') {
    return res.status(403).json({ error: 'نقش مدیر ارشد قابل واگذاری به مدیر ثانویه نیست.' });
  }

  try {
    const now = new Date().toISOString();
    const inserted = db
      .insert(administrators)
      .values({
        username: parsed.data.username.toLowerCase(),
        fullName: normalizePersianText(parsed.data.fullName),
        mobile,
        passwordHash: hashPassword(parsed.data.password),
        roleId: targetRole.id,
        isPrimary: false,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    writeAuditLog(req.admin!, 'CREATE_ADMIN', 'administrator', Number(inserted.lastInsertRowid), {
      username: parsed.data.username.toLowerCase(),
      roleSlug: targetRole.slug,
    });
    res.status(201).json({ id: Number(inserted.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'نام کاربری مدیر تکراری است.' });
  }
});

adminRouter.patch('/team/admins/:id', requireAdminPermission('admins.manage'), (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    roleId: z.number().int().positive().optional(),
    isActive: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'اطلاعات نامعتبر است.' });
  }

  const target = db.select().from(administrators).where(eq(administrators.id, id)).get();
  if (!target) return res.status(404).json({ error: 'مدیر یافت نشد.' });

  // Rule: Secondary admins cannot disable or modify the primary administrator
  if (target.isPrimary && !req.admin!.isPrimary) {
    return res.status(403).json({ error: 'تغییر وضعیت مدیر ارشد مجاز نیست.' });
  }
  if (target.isPrimary && parsed.data.isActive === false) {
    return res.status(400).json({ error: 'مدیر ارشد اصلی را نمی‌توان غیرفعال کرد.' });
  }

  if (parsed.data.roleId) {
    const newRole = db.select().from(adminRoles).where(eq(adminRoles.id, parsed.data.roleId)).get();
    if (!newRole || (newRole.slug === 'primary_admin' && !target.isPrimary)) {
      return res.status(403).json({ error: 'انتخاب این نقش مجاز نیست.' });
    }
    if (target.id === req.admin!.id && !req.admin!.isPrimary) {
      return res.status(403).json({ error: 'امکان تغییر سطح دسترسی خودتان وجود ندارد.' });
    }
  }

  db.update(administrators)
    .set({
      ...(parsed.data.roleId && !target.isPrimary ? { roleId: parsed.data.roleId } : {}),
      ...(parsed.data.isActive !== undefined && !target.isPrimary
        ? { isActive: parsed.data.isActive }
        : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(administrators.id, id))
    .run();

  writeAuditLog(req.admin!, 'UPDATE_ADMIN', 'administrator', id, parsed.data);
  res.json({ ok: true });
});

adminRouter.patch('/team/roles/:id/permissions', requireAdminPermission('admins.manage'), (req, res) => {
  const roleId = Number(req.params.id);
  const schema = z.object({
    permissionIds: z.array(z.number().int().positive()),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(roleId) || !parsed.success) {
    return res.status(400).json({ error: 'لیست مجوزها نامعتبر است.' });
  }

  const role = db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).get();
  if (!role) return res.status(404).json({ error: 'نقش یافت نشد.' });
  if (role.slug === 'primary_admin') {
    return res.status(403).json({ error: 'مجوزهای نقش مدیر ارشد همواره کامل و غیرقابل محدودسازی است.' });
  }
  if (!req.admin!.isPrimary) {
    return res.status(403).json({ error: 'تنها مدیر ارشد مجاز به تغییر مجوز نقش‌هاست.' });
  }

  runImmediateTransaction(() => {
    db.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, roleId)).run();
    for (const pid of parsed.data.permissionIds) {
      db.insert(adminRolePermissions).values({ roleId, permissionId: pid }).run();
    }
  });

  writeAuditLog(req.admin!, 'UPDATE_ROLE_PERMISSIONS', 'admin_role', roleId, {
    permissionCount: parsed.data.permissionIds.length,
  });
  res.json({ ok: true });
});

adminRouter.get('/audit-logs', requireAdminPermission('audit.read'), (_req, res) => {
  const logs = db
    .select()
    .from(adminAuditLogs)
    .orderBy(desc(adminAuditLogs.createdAt))
    .limit(100)
    .all();
  res.json({ logs });
});

adminRouter.get('/export-source', requireAdmin, (req, res) => {
  if (!req.admin!.isPrimary) {
    return res.status(403).json({
      error: 'تنها مدیر ارشد اصلی مجاز به دریافت فایل کامل سورس‌کد پروژه است.',
    });
  }

  const rootDir = path.resolve('.');
  const allowedRootFiles = [
    '.env.example',
    '.gitignore',
    'README.md',
    'drizzle.config.ts',
    'index.html',
    'metadata.json',
    'package.json',
    'server.ts',
    'tsconfig.json',
    'vite.config.ts',
  ];
  const allowedRootDirs = ['src', 'drizzle', 'docs', 'scripts'];
  const blockedNames = new Set(['node_modules', 'dist', 'data', '.git', '.aistudio']);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="noire-store-source.zip"');
  res.setHeader('Cache-Control', 'no-store');

  const archive = new ZipArchive({ zlib: { level: 6 } });
  let filesAdded = 0;

  archive.on('error', (err) => {
    console.error('Source export archive error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'خطا در ساخت فایل فشرده سورس‌کد.' });
    } else {
      res.end();
    }
  });

  archive.pipe(res);

  const appendDirectorySafely = (dirRel: string) => {
    const absDir = path.resolve(rootDir, dirRel);
    if (!absDir.startsWith(rootDir + path.sep) || !fs.existsSync(absDir)) return;
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (blockedNames.has(entry.name)) continue;
      if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
      if (/\.(db|db-shm|db-wal|sqlite|sqlite3)$/i.test(entry.name)) continue;

      const relPath = path.posix.join(dirRel.replace(/\\/g, '/'), entry.name);
      const absPath = path.resolve(rootDir, relPath);
      if (!absPath.startsWith(rootDir + path.sep)) continue;

      const stat = fs.lstatSync(absPath);
      if (stat.isSymbolicLink()) continue;

      if (stat.isDirectory()) {
        appendDirectorySafely(relPath);
      } else if (stat.isFile()) {
        archive.file(absPath, { name: relPath });
        filesAdded += 1;
      }
    }
  };

  for (const fileName of allowedRootFiles) {
    const absPath = path.resolve(rootDir, fileName);
    if (
      absPath.startsWith(rootDir + path.sep) &&
      fs.existsSync(absPath) &&
      !fs.lstatSync(absPath).isSymbolicLink() &&
      fs.lstatSync(absPath).isFile()
    ) {
      archive.file(absPath, { name: fileName });
      filesAdded += 1;
    }
  }

  for (const dirName of allowedRootDirs) {
    appendDirectorySafely(dirName);
  }

  writeAuditLog(req.admin!, 'EXPORT_SOURCE_ARCHIVE', 'system', 0, { filesAdded });
  void archive.finalize();
});
