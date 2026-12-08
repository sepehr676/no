import { and, eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  cartItems,
  categories,
  homepageContent,
  inventory,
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
  isNowWithinSchedule,
  isValidIranMobile,
  normalizeIranMobile,
  normalizePersianText,
  toEnglishDigits,
} from '../../shared/jalali.ts';
import { createRateLimiter } from '../security.ts';
import {
  buildCartResponse,
  getOrCreateCartForContext,
} from '../services/cart.ts';
import { releaseExpiredReservations } from '../services/inventory.ts';
import { computeUnitDiscount, isProductDiscountActive } from '../services/pricing.ts';
import { getAuthMode } from '../services/sms.ts';

export const publicRouter = Router();

const couponLimiter = createRateLimiter('coupon-preview', 25, 60 * 1000);
const trackLimiter = createRateLimiter('order-track', 15, 60 * 1000);

function serializeCatalogProduct(productId?: number) {
  releaseExpiredReservations();
  const now = new Date();
  const cats = db.select().from(categories).all();
  const catMap = new Map(cats.map((c) => [c.id, c]));

  const prods = productId
    ? db.select().from(products).where(eq(products.id, productId)).all()
    : db.select().from(products).all();

  const imgsAll = db.select().from(productImages).all();
  const varsAll = db.select().from(productVariants).all();
  const invAll = db.select().from(inventory).all();
  const invMap = new Map(invAll.map((i) => [i.variantId, i]));

  return prods
    .filter((p) => {
      if (!p.isActive) return false;
      const c = catMap.get(p.categoryId);
      if (!c || !c.isActive) return false;
      if (c.parentId) {
        const parent = catMap.get(c.parentId);
        if (!parent || !parent.isActive) return false;
      }
      return true;
    })
    .map((p) => {
      const category = catMap.get(p.categoryId)!;
      const parentCategory = category.parentId ? catMap.get(category.parentId) || null : null;
      const images = imgsAll
        .filter((i) => i.productId === p.id)
        .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);

      const variants = varsAll
        .filter((v) => v.productId === p.id && v.isActive)
        .map((v) => {
          const inv = invMap.get(v.id);
          const availableStock = inv
            ? Math.max(0, inv.stockQuantity - inv.reservedQuantity)
            : 0;
          const unitOriginalPriceToman = Math.max(0, p.basePriceToman + v.priceDeltaToman);
          const unitDiscountToman = computeUnitDiscount(
            unitOriginalPriceToman,
            p.discountType,
            p.discountValue,
            p.discountStartsAt,
            p.discountEndsAt,
            now
          );
          return {
            id: v.id,
            sku: v.sku,
            titleFa: v.titleFa,
            colorNameFa: v.colorNameFa,
            colorHex: v.colorHex,
            sizeLabelFa: v.sizeLabelFa,
            priceDeltaToman: v.priceDeltaToman,
            unitOriginalPriceToman,
            unitDiscountToman,
            unitFinalPriceToman: Math.max(0, unitOriginalPriceToman - unitDiscountToman),
            availableStock,
            inStock: availableStock > 0,
          };
        });

      const totalAvailableStock = variants.reduce((acc, v) => acc + v.availableStock, 0);
      const activeDiscount = isProductDiscountActive(
        p.discountType,
        p.discountValue,
        p.discountStartsAt,
        p.discountEndsAt,
        now
      );
      const defaultVariant = variants[0];
      const baseUnitFinal = defaultVariant
        ? defaultVariant.unitFinalPriceToman
        : Math.max(
            0,
            p.basePriceToman -
              computeUnitDiscount(
                p.basePriceToman,
                p.discountType,
                p.discountValue,
                p.discountStartsAt,
                p.discountEndsAt,
                now
              )
          );

      return {
        id: p.id,
        slug: p.slug,
        sku: p.sku,
        titleFa: p.titleFa,
        subtitleFa: p.subtitleFa,
        descriptionFa: p.descriptionFa,
        materialFa: p.materialFa,
        categoryId: p.categoryId,
        categorySlug: category.slug,
        categoryNameFa: category.nameFa,
        parentCategoryId: category.parentId ?? null,
        parentCategorySlug: parentCategory?.slug ?? null,
        parentCategoryNameFa: parentCategory?.nameFa ?? null,
        basePriceToman: p.basePriceToman,
        effectivePriceToman: baseUnitFinal,
        discountType: activeDiscount ? p.discountType : 'none',
        discountValue: activeDiscount ? p.discountValue : 0,
        hasActiveDiscount: activeDiscount,
        isFeatured: p.isFeatured,
        totalAvailableStock,
        inStock: totalAvailableStock > 0,
        primaryImageUrl: images[0]?.url || '',
        images,
        variants,
        createdAt: p.createdAt,
      };
    });
}

publicRouter.get('/bootstrap', (_req, res) => {
  releaseExpiredReservations();
  const settings = db.select().from(storeSettings).get();
  const homepage = db.select().from(homepageContent).get();
  const activeCategories = db
    .select()
    .from(categories)
    .where(eq(categories.isActive, true))
    .all()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const shipSettings = db.select().from(shippingSettings).get();
  const now = new Date();
  const activeCampaign = db
    .select()
    .from(shippingCampaigns)
    .where(eq(shippingCampaigns.isActive, true))
    .all()
    .find((c) => isNowWithinSchedule(c.startsAt, c.endsAt, now));

  res.json({
    storeSettings: settings,
    homepageContent: homepage,
    categories: activeCategories,
    shippingSummary: {
      shippingCompany: shipSettings?.shippingCompany || 'TIPAX',
      fixedFeeToman: shipSettings?.fixedFeeToman ?? 85000,
      freeShippingMinOrderToman: shipSettings?.freeShippingMinOrderToman ?? 3500000,
      allowPrepaid: shipSettings?.allowPrepaid ?? true,
      allowPayOnDelivery: shipSettings?.allowPayOnDelivery ?? true,
      activeCampaign: activeCampaign
        ? {
            id: activeCampaign.id,
            titleFa: activeCampaign.titleFa,
            minOrderToman: activeCampaign.minOrderToman,
            startsAt: activeCampaign.startsAt,
            endsAt: activeCampaign.endsAt,
          }
        : null,
    },
    authMode: getAuthMode(),
    paymentGatewayMode: process.env.PAYMENT_GATEWAY || 'disconnected',
  });
});

publicRouter.get('/products', (req, res) => {
  const all = serializeCatalogProduct();
  const q = typeof req.query.q === 'string' ? normalizePersianText(toEnglishDigits(req.query.q)).toLowerCase() : '';
  const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const featured = req.query.featured === 'true';
  const inStockOnly = req.query.inStock === 'true';
  const discountedOnly = req.query.discounted === 'true';
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';

  let allowedCategoryIds: Set<number> | null = null;
  if (categorySlug) {
    const allCats = db.select().from(categories).where(eq(categories.isActive, true)).all();
    const targetCat = allCats.find((c) => c.slug === categorySlug);
    if (!targetCat) {
      return res.json({ products: [] });
    }
    const childIds = allCats.filter((c) => c.parentId === targetCat.id).map((c) => c.id);
    allowedCategoryIds = new Set([targetCat.id, ...childIds]);
  }

  let filtered = all.filter((p) => {
    if (allowedCategoryIds && !allowedCategoryIds.has(p.categoryId)) return false;
    if (featured && !p.isFeatured) return false;
    if (inStockOnly && !p.inStock) return false;
    if (discountedOnly && !p.hasActiveDiscount) return false;
    if (minPrice !== null && !Number.isNaN(minPrice) && p.effectivePriceToman < minPrice) return false;
    if (maxPrice !== null && !Number.isNaN(maxPrice) && p.effectivePriceToman > maxPrice) return false;
    if (q) {
      const hay = normalizePersianText(
        `${p.titleFa} ${p.subtitleFa} ${p.descriptionFa} ${p.materialFa} ${p.categoryNameFa} ${p.sku}`
      ).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sort === 'price_asc') {
    filtered = filtered.sort((a, b) => a.effectivePriceToman - b.effectivePriceToman);
  } else if (sort === 'price_desc') {
    filtered = filtered.sort((a, b) => b.effectivePriceToman - a.effectivePriceToman);
  } else if (sort === 'newest') {
    filtered = filtered.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } else {
    filtered = filtered.sort(
      (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }

  res.json({ products: filtered });
});

publicRouter.get('/products/:slug', (req, res) => {
  const all = serializeCatalogProduct();
  const found = all.find((p) => p.slug === req.params.slug);
  if (!found) {
    return res.status(404).json({ error: 'محصول مورد نظر یافت نشد.' });
  }
  const related = all
    .filter((p) => p.categoryId === found.categoryId && p.id !== found.id)
    .slice(0, 3);
  return res.json({ product: found, related });
});

publicRouter.get('/cart', (req, res) => {
  const couponCode = typeof req.query.coupon === 'string' ? req.query.coupon : undefined;
  const shippingPaymentType =
    req.query.shippingPaymentType === 'on_delivery' ? 'on_delivery' : 'prepaid';
  const cartData = buildCartResponse(
    req,
    req.customer?.id,
    couponCode,
    shippingPaymentType
  );
  res.json(cartData);
});

const addCartItemSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(20).default(1),
});

publicRouter.post('/cart/items', (req, res) => {
  releaseExpiredReservations();
  const parsed = addCartItemSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات کالا برای افزودن به سبد نامعتبر است.' });
  }

  const { productId, variantId, quantity } = parsed.data;
  const product = db.select().from(products).where(eq(products.id, productId)).get();
  const variant = db.select().from(productVariants).where(eq(productVariants.id, variantId)).get();
  if (!product || !product.isActive || !variant || !variant.isActive || variant.productId !== product.id) {
    return res.status(404).json({ error: 'این محصول یا تنوع در حال حاضر فعال نیست.' });
  }

  const inv = db.select().from(inventory).where(eq(inventory.variantId, variantId)).get();
  const available = inv ? Math.max(0, inv.stockQuantity - inv.reservedQuantity) : 0;
  if (available <= 0) {
    return res.status(409).json({ error: 'متاسفانه این محصول در حال حاضر ناموجود است.' });
  }

  const cart = getOrCreateCartForContext(req, res, req.customer?.id);
  const existing = db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, variantId)))
    .get();

  const nextQty = (existing ? existing.quantity : 0) + quantity;
  if (nextQty > available) {
    return res.status(409).json({
      error: `حداکثر موجودی قابل سفارش برای این تنوع ${available.toLocaleString('fa-IR')} عدد است.`,
    });
  }

  const now = new Date().toISOString();
  if (existing) {
    db.update(cartItems)
      .set({ quantity: nextQty, updatedAt: now })
      .where(eq(cartItems.id, existing.id))
      .run();
  } else {
    db.insert(cartItems)
      .values({
        cartId: cart.id,
        productId,
        variantId,
        quantity,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  const cartData = buildCartResponse(req, req.customer?.id);
  return res.status(201).json(cartData);
});

const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(20),
});

publicRouter.patch('/cart/items/:id', (req, res) => {
  releaseExpiredReservations();
  const itemId = Number(req.params.id);
  const parsed = updateCartItemSchema.safeParse(req.body);
  if (!Number.isInteger(itemId) || !parsed.success) {
    return res.status(400).json({ error: 'تعداد درخواستی نامعتبر است.' });
  }

  const cart = getOrCreateCartForContext(req, res, req.customer?.id);
  const item = db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
    .get();
  if (!item) {
    return res.status(404).json({ error: 'آیتم در سبد خرید یافت نشد.' });
  }

  if (parsed.data.quantity === 0) {
    db.delete(cartItems).where(eq(cartItems.id, item.id)).run();
  } else {
    const inv = db.select().from(inventory).where(eq(inventory.variantId, item.variantId)).get();
    const available = inv ? Math.max(0, inv.stockQuantity - inv.reservedQuantity) : 0;
    if (parsed.data.quantity > available) {
      return res.status(409).json({
        error: `تنها ${available.toLocaleString('fa-IR')} عدد از این تنوع در انبار موجود است.`,
      });
    }
    db.update(cartItems)
      .set({ quantity: parsed.data.quantity, updatedAt: new Date().toISOString() })
      .where(eq(cartItems.id, item.id))
      .run();
  }

  return res.json(buildCartResponse(req, req.customer?.id));
});

publicRouter.delete('/cart/items/:id', (req, res) => {
  const itemId = Number(req.params.id);
  if (!Number.isInteger(itemId)) {
    return res.status(400).json({ error: 'شناسه آیتم نامعتبر است.' });
  }
  const cart = getOrCreateCartForContext(req, res, req.customer?.id);
  db.delete(cartItems)
    .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
    .run();
  return res.json(buildCartResponse(req, req.customer?.id));
});

publicRouter.post('/coupons/preview', couponLimiter, (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const shippingPaymentType =
    req.body?.shippingPaymentType === 'on_delivery' ? 'on_delivery' : 'prepaid';
  const summary = buildCartResponse(
    req,
    req.customer?.id,
    code,
    shippingPaymentType
  );
  if (code && summary.couponError) {
    return res.status(400).json({ error: summary.couponError, summary });
  }
  return res.json({ summary });
});

const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(4).max(32),
  mobile: z.string().trim().min(10).max(16),
});

publicRouter.post('/orders/track', trackLimiter, (req, res) => {
  releaseExpiredReservations();
  const parsed = trackOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'لطفاً شماره سفارش و شماره موبایل را به‌درستی وارد کنید.' });
  }

  const orderNumber = toEnglishDigits(parsed.data.orderNumber).trim().toUpperCase();
  const mobile = normalizeIranMobile(parsed.data.mobile);
  if (!isValidIranMobile(mobile)) {
    return res.status(400).json({ error: 'فرمت شماره موبایل صحیح نیست (مثال: 09123456789).' });
  }

  const order = db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .get();

  if (!order || order.customerMobileSnapshot !== mobile) {
    return res.status(404).json({
      error: 'سفارشی با این شماره سفارش و شماره موبایل ثبت نشده است.',
    });
  }

  const items = db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .all();

  const paymentAttempts = db
    .select()
    .from(payments)
    .where(eq(payments.orderId, order.id))
    .all()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return res.json({
    order: {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      shippingCompany: order.shippingCompany,
      shippingPaymentType: order.shippingPaymentType,
      shippingCostToman: order.shippingCostToman,
      shippingIsFree: order.shippingIsFree,
      shippingCampaignTitleSnapshot: order.shippingCampaignTitleSnapshot,
      tipaxTrackingCode: order.tipaxTrackingCode,
      shippingAdminNote: order.shippingAdminNote,
      subtotalOriginalToman: order.subtotalOriginalToman,
      productDiscountTotalToman: order.productDiscountTotalToman,
      couponCodeSnapshot: order.couponCodeSnapshot,
      couponDiscountToman: order.couponDiscountToman,
      productsPayableToman: order.productsPayableToman,
      totalOnlinePayableToman: order.totalOnlinePayableToman,
      totalPayOnDeliveryToman: order.totalPayOnDeliveryToman,
      recipientNameSnapshot: order.recipientNameSnapshot,
      provinceSnapshot: order.provinceSnapshot,
      citySnapshot: order.citySnapshot,
      cancellationReason: order.cancellationReason,
      refundStatus: order.refundStatus,
      createdAt: order.createdAt,
      items,
      latestPayment: paymentAttempts[0]
        ? {
            status: paymentAttempts[0].status,
            gatewayName: paymentAttempts[0].gatewayName,
            failureReason: paymentAttempts[0].failureReason,
            expiresAt: paymentAttempts[0].expiresAt,
          }
        : null,
    },
  });
});
