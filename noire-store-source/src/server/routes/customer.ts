import { and, desc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db, runImmediateTransaction, sqlite } from '../../db/index.ts';
import {
  cartItems,
  coupons,
  couponUsage,
  customerAddresses,
  customers,
  customerSessions,
  favorites,
  inventory,
  inventoryReservations,
  orderItems,
  orders,
  payments,
  products,
  storeSettings,
} from '../../db/schema.ts';
import {
  gregorianToJalali,
  isValidIranMobile,
  isValidPostalCode,
  normalizeIranMobile,
  normalizePersianText,
  normalizePostalCode,
} from '../../shared/jalali.ts';
import { CUSTOMER_SESSION_COOKIE, requireCustomer } from '../middleware/auth.ts';
import {
  clearCookie,
  createRateLimiter,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  setCookie,
  verifyPassword,
} from '../security.ts';
import {
  findCartForContext,
  GUEST_CART_COOKIE,
  loadCartItemsPricable,
  mergeGuestCartIntoCustomer,
} from '../services/cart.ts';
import { releaseExpiredReservations } from '../services/inventory.ts';
import { calculateOrderPricing } from '../services/pricing.ts';
import { getAuthMode } from '../services/sms.ts';

export const customerRouter = Router();

const authLimiter = createRateLimiter('customer-auth', 20, 60 * 1000);
const checkoutLimiter = createRateLimiter('customer-checkout', 15, 60 * 1000);

function createCustomerSession(res: Parameters<typeof setCookie>[0], customerId: number) {
  const token = generateOpaqueToken();
  const tokenHash = hashToken(token);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString();

  db.insert(customerSessions)
    .values({ customerId, tokenHash, expiresAt, createdAt: now })
    .run();

  setCookie(res, CUSTOMER_SESSION_COOKIE, token, 14 * 24 * 3600 * 1000);
}

customerRouter.get('/me', (req, res) => {
  res.json({
    customer: req.customer || null,
    authMode: getAuthMode(),
  });
});

const registerSchema = z.object({
  mobile: z.string().trim().min(10).max(16),
  fullName: z.string().trim().min(2).max(80),
  password: z.string().min(6).max(100),
  email: z.string().trim().email().optional().or(z.literal('')),
});

customerRouter.post('/auth/register', authLimiter, (req, res) => {
  if (getAuthMode() !== 'development') {
    return res.status(503).json({
      error: 'ثبت‌نام از طریق پیامک در این محیط هنوز فعال نشده است.',
    });
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'لطفاً اطلاعات ثبت‌نام را به‌درستی تکمیل کنید.' });
  }

  const mobile = normalizeIranMobile(parsed.data.mobile);
  if (!isValidIranMobile(mobile)) {
    return res.status(400).json({ error: 'شماره موبایل معتبر نیست (باید با 09 شروع شود و ۱۱ رقم باشد).' });
  }

  const existing = db.select().from(customers).where(eq(customers.mobile, mobile)).get();
  if (existing) {
    return res.status(409).json({
      error: 'این شماره موبایل قبلاً ثبت‌نام شده است. لطفاً وارد شوید.',
    });
  }

  const now = new Date().toISOString();
  const inserted = db
    .insert(customers)
    .values({
      mobile,
      fullName: normalizePersianText(parsed.data.fullName),
      email: parsed.data.email ? parsed.data.email.trim() : null,
      passwordHash: hashPassword(parsed.data.password),
      authMode: 'development',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const customerId = Number(inserted.lastInsertRowid);
  createCustomerSession(res, customerId);
  mergeGuestCartIntoCustomer(req.cookies?.[GUEST_CART_COOKIE], customerId);

  return res.status(201).json({
    customer: {
      id: customerId,
      mobile,
      fullName: normalizePersianText(parsed.data.fullName),
      email: parsed.data.email ? parsed.data.email.trim() : null,
    },
  });
});

const loginSchema = z.object({
  mobile: z.string().trim().min(10).max(16),
  password: z.string().min(1).max(100),
});

customerRouter.post('/auth/login', authLimiter, (req, res) => {
  if (getAuthMode() !== 'development') {
    return res.status(503).json({
      error: 'ورود پیامکی در این محیط غیرفعال است.',
    });
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'شماره موبایل و رمز عبور الزامی است.' });
  }

  const mobile = normalizeIranMobile(parsed.data.mobile);
  if (!isValidIranMobile(mobile)) {
    return res.status(400).json({ error: 'فرمت شماره موبایل صحیح نیست.' });
  }

  const customer = db.select().from(customers).where(eq(customers.mobile, mobile)).get();
  if (!customer || !verifyPassword(parsed.data.password, customer.passwordHash)) {
    return res.status(401).json({ error: 'شماره موبایل یا رمز عبور اشتباه است.' });
  }
  if (!customer.isActive) {
    return res.status(403).json({ error: 'این حساب کاربری غیرفعال شده است.' });
  }

  createCustomerSession(res, customer.id);
  mergeGuestCartIntoCustomer(req.cookies?.[GUEST_CART_COOKIE], customer.id);

  return res.json({
    customer: {
      id: customer.id,
      mobile: customer.mobile,
      fullName: customer.fullName,
      email: customer.email,
    },
  });
});

customerRouter.post('/auth/logout', (req, res) => {
  const token = req.cookies?.[CUSTOMER_SESSION_COOKIE];
  if (typeof token === 'string' && token.length >= 16) {
    db.delete(customerSessions)
      .where(eq(customerSessions.tokenHash, hashToken(token)))
      .run();
  }
  clearCookie(res, CUSTOMER_SESSION_COOKIE);
  res.json({ ok: true });
});

// ============================================================================
// CUSTOMER ADDRESSES
// ============================================================================

const addressSchema = z.object({
  title: z.string().trim().min(1, 'عنوان آدرس را وارد کنید.').max(40),
  recipientName: z.string().trim().min(2, 'نام گیرنده حداقل ۲ حرف باشد.').max(80),
  recipientMobile: z.string().trim().min(8, 'شماره موبایل گیرنده را وارد کنید.').max(24),
  province: z.string().trim().min(2, 'نام استان را وارد کنید.').max(60),
  city: z.string().trim().min(2, 'نام شهر را وارد کنید.').max(60),
  addressLine: z.string().trim().min(4, 'نشانی پستی باید حداقل ۴ کاراکتر باشد.').max(350),
  postalCode: z.string().trim().min(8, 'کد پستی ۱۰ رقمی را وارد کنید.').max(20),
  isDefault: z.boolean().optional(),
});

customerRouter.get('/addresses', requireCustomer, (req, res) => {
  const list = db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.customerId, req.customer!.id))
    .all();
  res.json({ addresses: list });
});

customerRouter.post('/addresses', requireCustomer, (req, res) => {
  const parsed = addressSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'اطلاعات آدرس را به‌صورت کامل وارد کنید.' });
  }

  const recipientMobile = normalizeIranMobile(parsed.data.recipientMobile);
  const postalCode = normalizePostalCode(parsed.data.postalCode);
  if (!isValidIranMobile(recipientMobile)) {
    return res.status(400).json({ error: 'شماره موبایل گیرنده معتبر نیست.' });
  }
  if (!isValidPostalCode(postalCode)) {
    return res.status(400).json({ error: 'کد پستی باید دقیقاً ۱۰ رقم باشد.' });
  }

  const now = new Date().toISOString();
  const existing = db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.customerId, req.customer!.id))
    .all();
  const makeDefault = Boolean(parsed.data.isDefault) || existing.length === 0;

  if (makeDefault) {
    db.update(customerAddresses)
      .set({ isDefault: false, updatedAt: now })
      .where(eq(customerAddresses.customerId, req.customer!.id))
      .run();
  }

  const inserted = db
    .insert(customerAddresses)
    .values({
      customerId: req.customer!.id,
      title: normalizePersianText(parsed.data.title),
      recipientName: normalizePersianText(parsed.data.recipientName),
      recipientMobile,
      province: normalizePersianText(parsed.data.province),
      city: normalizePersianText(parsed.data.city),
      addressLine: normalizePersianText(parsed.data.addressLine),
      postalCode,
      isDefault: makeDefault,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const created = db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.id, Number(inserted.lastInsertRowid)))
    .get();
  return res.status(201).json({ address: created });
});

customerRouter.patch('/addresses/:id', requireCustomer, (req, res) => {
  const id = Number(req.params.id);
  const parsed = addressSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'اطلاعات آدرس نامعتبر است.' });
  }

  const existing = db
    .select()
    .from(customerAddresses)
    .where(
      and(
        eq(customerAddresses.id, id),
        eq(customerAddresses.customerId, req.customer!.id)
      )
    )
    .get();
  if (!existing) {
    return res.status(404).json({ error: 'آدرس مورد نظر یافت نشد.' });
  }

  const recipientMobile = normalizeIranMobile(parsed.data.recipientMobile);
  const postalCode = normalizePostalCode(parsed.data.postalCode);
  if (!isValidIranMobile(recipientMobile)) {
    return res.status(400).json({ error: 'شماره موبایل گیرنده معتبر نیست.' });
  }
  if (!isValidPostalCode(postalCode)) {
    return res.status(400).json({ error: 'کد پستی باید دقیقاً ۱۰ رقم باشد.' });
  }

  const now = new Date().toISOString();
  if (parsed.data.isDefault) {
    db.update(customerAddresses)
      .set({ isDefault: false, updatedAt: now })
      .where(eq(customerAddresses.customerId, req.customer!.id))
      .run();
  }

  db.update(customerAddresses)
    .set({
      title: normalizePersianText(parsed.data.title),
      recipientName: normalizePersianText(parsed.data.recipientName),
      recipientMobile,
      province: normalizePersianText(parsed.data.province),
      city: normalizePersianText(parsed.data.city),
      addressLine: normalizePersianText(parsed.data.addressLine),
      postalCode,
      isDefault: parsed.data.isDefault ?? existing.isDefault,
      updatedAt: now,
    })
    .where(eq(customerAddresses.id, id))
    .run();

  const updated = db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.id, id))
    .get();
  return res.json({ address: updated });
});

customerRouter.delete('/addresses/:id', requireCustomer, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'شناسه آدرس نامعتبر است.' });
  }
  db.delete(customerAddresses)
    .where(
      and(
        eq(customerAddresses.id, id),
        eq(customerAddresses.customerId, req.customer!.id)
      )
    )
    .run();
  return res.json({ ok: true });
});

// ============================================================================
// FAVORITES
// ============================================================================

customerRouter.get('/favorites', requireCustomer, (req, res) => {
  const rows = db
    .select()
    .from(favorites)
    .where(eq(favorites.customerId, req.customer!.id))
    .all();
  res.json({ productIds: rows.map((r) => r.productId) });
});

customerRouter.post('/favorites/:productId', requireCustomer, (req, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId)) {
    return res.status(400).json({ error: 'شناسه محصول نامعتبر است.' });
  }
  const prod = db.select().from(products).where(eq(products.id, productId)).get();
  if (!prod) {
    return res.status(404).json({ error: 'محصول یافت نشد.' });
  }
  const existing = db
    .select()
    .from(favorites)
    .where(
      and(
        eq(favorites.customerId, req.customer!.id),
        eq(favorites.productId, productId)
      )
    )
    .get();
  if (!existing) {
    db.insert(favorites)
      .values({
        customerId: req.customer!.id,
        productId,
        createdAt: new Date().toISOString(),
      })
      .run();
  }
  return res.status(201).json({ ok: true });
});

customerRouter.delete('/favorites/:productId', requireCustomer, (req, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId)) {
    return res.status(400).json({ error: 'شناسه محصول نامعتبر است.' });
  }
  db.delete(favorites)
    .where(
      and(
        eq(favorites.customerId, req.customer!.id),
        eq(favorites.productId, productId)
      )
    )
    .run();
  return res.json({ ok: true });
});

// ============================================================================
// CHECKOUT, ORDER CREATION & PAYMENT STATE HANDLING
// ============================================================================

const checkoutSchema = z.object({
  addressId: z.number().int().positive().optional(),
  newAddress: addressSchema.optional(),
  saveNewAddress: z.boolean().optional(),
  shippingPaymentType: z.enum(['prepaid', 'on_delivery']),
  couponCode: z.string().trim().max(40).optional(),
  idempotencyKey: z.string().trim().min(12).max(100),
});

customerRouter.post('/checkout', requireCustomer, checkoutLimiter, (req, res) => {
  releaseExpiredReservations();
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return res.status(400).json({
      error: firstIssue?.message || 'اطلاعات تسویه‌حساب کامل یا معتبر نیست.',
    });
  }

  const customer = req.customer!;
  const { addressId, newAddress, saveNewAddress, shippingPaymentType, couponCode, idempotencyKey } =
    parsed.data;

  // Resolve delivery snapshot
  let delivery: {
    recipientName: string;
    recipientMobile: string;
    province: string;
    city: string;
    addressLine: string;
    postalCode: string;
  } | null = null;

  if (addressId) {
    const saved = db
      .select()
      .from(customerAddresses)
      .where(
        and(
          eq(customerAddresses.id, addressId),
          eq(customerAddresses.customerId, customer.id)
        )
      )
      .get();
    if (!saved) {
      return res.status(404).json({ error: 'آدرس انتخاب‌شده یافت نشد.' });
    }
    delivery = {
      recipientName: saved.recipientName,
      recipientMobile: saved.recipientMobile,
      province: saved.province,
      city: saved.city,
      addressLine: saved.addressLine,
      postalCode: saved.postalCode,
    };
  } else if (newAddress) {
    const recipientMobile = normalizeIranMobile(newAddress.recipientMobile);
    const postalCode = normalizePostalCode(newAddress.postalCode);
    if (!isValidIranMobile(recipientMobile)) {
      return res.status(400).json({ error: 'شماره موبایل گیرنده معتبر نیست.' });
    }
    if (!isValidPostalCode(postalCode)) {
      return res.status(400).json({ error: 'کد پستی باید دقیقاً ۱۰ رقم باشد.' });
    }
    delivery = {
      recipientName: normalizePersianText(newAddress.recipientName),
      recipientMobile,
      province: normalizePersianText(newAddress.province),
      city: normalizePersianText(newAddress.city),
      addressLine: normalizePersianText(newAddress.addressLine),
      postalCode,
    };
  } else {
    return res.status(400).json({ error: 'انتخاب یا ثبت آدرس تحویل الزامی است.' });
  }

  try {
    const outcome = runImmediateTransaction(() => {
      // Idempotency guard against duplicate submissions
      const existingPayment = db
        .select()
        .from(payments)
        .where(eq(payments.idempotencyKey, idempotencyKey))
        .get();
      if (existingPayment) {
        const existingOrder = db
          .select()
          .from(orders)
          .where(eq(orders.id, existingPayment.orderId))
          .get();
        if (existingOrder && existingOrder.customerId === customer.id) {
          return { orderNumber: existingOrder.orderNumber, deduplicated: true };
        }
      }

      let cart = findCartForContext(req, customer.id);
      let rawItems = cart ? loadCartItemsPricable(cart.id) : [];
      if (rawItems.length === 0 && req.cookies?.[GUEST_CART_COOKIE]) {
        mergeGuestCartIntoCustomer(req.cookies[GUEST_CART_COOKIE], customer.id);
        cart = findCartForContext(req, customer.id);
        rawItems = cart ? loadCartItemsPricable(cart.id) : [];
      }
      if (rawItems.length === 0) {
        throw new Error('EMPTY_CART');
      }

      // Check stock inside immediate lock
      for (const line of rawItems) {
        const inv = db
          .select()
          .from(inventory)
          .where(eq(inventory.variantId, line.variantId))
          .get();
        const available = inv ? Math.max(0, inv.stockQuantity - inv.reservedQuantity) : 0;
        if (available < line.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${line.productName}`);
        }
      }

      const pricing = calculateOrderPricing({
        items: rawItems,
        couponCode,
        customerId: customer.id,
        shippingPaymentType,
      });

      if (couponCode && couponCode.trim() && pricing.couponError) {
        throw new Error(`COUPON_ERROR:${pricing.couponError}`);
      }

      if (shippingPaymentType === 'on_delivery' && !pricing.shipping.allowPayOnDelivery && !pricing.shipping.isFreeShipping) {
        throw new Error('SHIPPING_MODE_DISABLED:پرداخت هزینه ارسال در محل غیرفعال است.');
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const settings = db.select().from(storeSettings).get();
      const ttlMin = settings?.reservationTtlMinutes || 15;
      const expiresAt = new Date(now.getTime() + ttlMin * 60 * 1000).toISOString();

      // Optionally save new address
      if (!addressId && newAddress && saveNewAddress) {
        const existingAddrs = db
          .select()
          .from(customerAddresses)
          .where(eq(customerAddresses.customerId, customer.id))
          .all();
        db.insert(customerAddresses)
          .values({
            customerId: customer.id,
            title: normalizePersianText(newAddress.title),
            recipientName: delivery!.recipientName,
            recipientMobile: delivery!.recipientMobile,
            province: delivery!.province,
            city: delivery!.city,
            addressLine: delivery!.addressLine,
            postalCode: delivery!.postalCode,
            isDefault: existingAddrs.length === 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .run();
      }

      const tehranNow = new Date(now.getTime() + 210 * 60 * 1000);
      const { jy } = gregorianToJalali(
        tehranNow.getUTCFullYear(),
        tehranNow.getUTCMonth() + 1,
        tehranNow.getUTCDate()
      );
      let orderNumber = '';
      for (let attempt = 0; attempt < 8; attempt++) {
        const randomTail = Math.floor(100000 + Math.random() * 899999);
        const candidate = `NR-${jy}-${randomTail}`;
        const clash = db
          .select({ id: orders.id })
          .from(orders)
          .where(eq(orders.orderNumber, candidate))
          .get();
        if (!clash) {
          orderNumber = candidate;
          break;
        }
      }
      if (!orderNumber) {
        orderNumber = `NR-${jy}-${Date.now().toString().slice(-6)}`;
      }

      const finalShippingType = pricing.shipping.isFreeShipping
        ? 'free'
        : shippingPaymentType;

      const insertedOrder = db
        .insert(orders)
        .values({
          orderNumber,
          customerId: customer.id,
          customerMobileSnapshot: customer.mobile,
          customerNameSnapshot: customer.fullName,
          recipientNameSnapshot: delivery!.recipientName,
          recipientMobileSnapshot: delivery!.recipientMobile,
          provinceSnapshot: delivery!.province,
          citySnapshot: delivery!.city,
          addressLineSnapshot: delivery!.addressLine,
          postalCodeSnapshot: delivery!.postalCode,
          status: 'pending_payment',
          paymentStatus: 'pending',
          shippingCompany: pricing.shipping.shippingCompany,
          shippingPaymentType: finalShippingType,
          shippingCostToman: pricing.shippingCostToman,
          shippingIsFree: pricing.shipping.isFreeShipping,
          shippingCampaignTitleSnapshot: pricing.shipping.activeCampaignTitle,
          subtotalOriginalToman: pricing.subtotalOriginalToman,
          productDiscountTotalToman: pricing.productDiscountTotalToman,
          couponId: pricing.couponId,
          couponCodeSnapshot: pricing.couponCode,
          couponDiscountToman: pricing.couponDiscountToman,
          productsPayableToman: pricing.productsPayableToman,
          totalOnlinePayableToman: pricing.totalOnlinePayableToman,
          totalPayOnDeliveryToman: pricing.totalPayOnDeliveryToman,
          refundStatus: 'not_applicable',
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();

      const orderId = Number(insertedOrder.lastInsertRowid);

      for (const line of pricing.lines) {
        db.insert(orderItems)
          .values({
            orderId,
            productId: line.productId,
            variantId: line.variantId,
            productNameSnapshot: line.productName,
            variantTitleSnapshot: line.variantTitle,
            skuSnapshot: line.sku,
            imageUrlSnapshot: line.imageUrl,
            unitOriginalPriceToman: line.unitOriginalPriceToman,
            unitProductDiscountToman: line.unitProductDiscountToman,
            unitCouponDiscountToman: line.unitCouponDiscountToman,
            unitFinalPriceToman: line.unitFinalPriceToman,
            quantity: line.quantity,
            lineTotalToman: line.lineTotalToman,
          })
          .run();

        db.insert(inventoryReservations)
          .values({
            orderId,
            variantId: line.variantId,
            quantity: line.quantity,
            status: 'active',
            expiresAt,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .run();

        sqlite
          .prepare(
            `UPDATE inventory
             SET reserved_quantity = reserved_quantity + ?,
                 updated_at = ?
             WHERE variant_id = ?`
          )
          .run(line.quantity, nowIso, line.variantId);
      }

      if (pricing.couponId) {
        db.insert(couponUsage)
          .values({
            couponId: pricing.couponId,
            customerId: customer.id,
            orderId,
            discountAmountToman: pricing.couponDiscountToman,
            createdAt: nowIso,
          })
          .run();

        sqlite
          .prepare(
            `UPDATE coupons SET used_count = used_count + 1, updated_at = ? WHERE id = ?`
          )
          .run(nowIso, pricing.couponId);
      }

      db.insert(payments)
        .values({
          orderId,
          idempotencyKey,
          gatewayName: process.env.PAYMENT_GATEWAY || 'disconnected',
          amountToman: pricing.totalOnlinePayableToman,
          status: 'pending',
          expiresAt,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();

      if (cart) {
        db.delete(cartItems).where(eq(cartItems.cartId, cart.id)).run();
      }

      return { orderNumber, deduplicated: false };
    });

    return res.status(201).json(outcome);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message === 'EMPTY_CART') {
      return res.status(400).json({ error: 'سبد خرید شما خالی است.' });
    }
    if (message.startsWith('INSUFFICIENT_STOCK:')) {
      const name = message.split(':')[1] || 'کالا';
      return res.status(409).json({
        error: `موجودی «${name}» برای تکمیل سفارش کافی نیست. لطفاً سبد خرید را بررسی کنید.`,
      });
    }
    if (message.startsWith('COUPON_ERROR:') || message.startsWith('SHIPPING_MODE_DISABLED:')) {
      return res.status(400).json({ error: message.split(':').slice(1).join(':') });
    }
    console.error('[POST /api/customer/checkout] unexpected error:', err);
    return res.status(500).json({ error: 'خطایی در ثبت سفارش رخ داد. لطفاً مجدداً تلاش کنید.' });
  }
});

customerRouter.get('/orders', requireCustomer, (req, res) => {
  releaseExpiredReservations();
  const list = db
    .select()
    .from(orders)
    .where(eq(orders.customerId, req.customer!.id))
    .orderBy(desc(orders.createdAt))
    .all();

  const enriched = list.map((o) => ({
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

customerRouter.get('/orders/:orderNumber', requireCustomer, (req, res) => {
  releaseExpiredReservations();
  const order = db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.orderNumber, req.params.orderNumber),
        eq(orders.customerId, req.customer!.id)
      )
    )
    .get();
  if (!order) {
    return res.status(404).json({ error: 'سفارش یافت نشد.' });
  }
  const items = db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).all();
  const paymentAttempts = db
    .select()
    .from(payments)
    .where(eq(payments.orderId, order.id))
    .orderBy(desc(payments.createdAt))
    .all();
  return res.json({ order: { ...order, items, payments: paymentAttempts } });
});

const paymentActionSchema = z.object({
  action: z.enum(['initiate_gateway', 'retry', 'mark_failed', 'mark_cancelled', 'mark_expired']),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
});

customerRouter.post('/orders/:orderNumber/payment-action', requireCustomer, (req, res) => {
  releaseExpiredReservations();
  const parsed = paymentActionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'عملیات پرداخت نامعتبر است.' });
  }

  const order = db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.orderNumber, req.params.orderNumber),
        eq(orders.customerId, req.customer!.id)
      )
    )
    .get();

  if (!order) {
    return res.status(404).json({ error: 'سفارش مورد نظر یافت نشد.' });
  }

  if (order.paymentStatus === 'successful' || order.status === 'cancelled') {
    return res.status(409).json({ error: 'وضعیت فعلی این سفارش امکان تغییر پرداخت ندارد.' });
  }

  const gatewayMode = process.env.PAYMENT_GATEWAY || 'disconnected';
  const { action } = parsed.data;

  if (action === 'initiate_gateway') {
    return res.status(200).json({
      gatewayConnected: gatewayMode !== 'disconnected',
      gatewayName: gatewayMode,
      message:
        'درگاه پرداخت بانکی در این نسخه به صورت عمدی متصل نشده است. هیچ پرداختی بدون تایید رسمی درگاه موفق ثبت نمی‌شود.',
    });
  }

  if (action === 'mark_failed' || action === 'mark_cancelled' || action === 'mark_expired') {
    const targetState =
      action === 'mark_failed'
        ? 'failed'
        : action === 'mark_cancelled'
          ? 'cancelled'
          : 'expired';
    const reasonText =
      targetState === 'failed'
        ? 'تراکنش ناموفق از سمت درگاه یا انصراف در مرحله پرداخت.'
        : targetState === 'cancelled'
          ? 'عملیات پرداخت توسط کاربر لغو شد.'
          : 'زمان مجاز تکمیل پرداخت به پایان رسید.';

    runImmediateTransaction(() => {
      const nowIso = new Date().toISOString();
      db.update(orders)
        .set({ paymentStatus: targetState, updatedAt: nowIso })
        .where(eq(orders.id, order.id))
        .run();

      const activePending = db
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, order.id), eq(payments.status, 'pending')))
        .all();
      for (const p of activePending) {
        db.update(payments)
          .set({ status: targetState, failureReason: reasonText, updatedAt: nowIso })
          .where(eq(payments.id, p.id))
          .run();
      }

      // Release active reservations immediately so stock is available again
      const resvs = db
        .select()
        .from(inventoryReservations)
        .where(
          and(
            eq(inventoryReservations.orderId, order.id),
            eq(inventoryReservations.status, 'active')
          )
        )
        .all();
      for (const r of resvs) {
        db.update(inventoryReservations)
          .set({ status: 'released', updatedAt: nowIso })
          .where(eq(inventoryReservations.id, r.id))
          .run();
        sqlite
          .prepare(
            `UPDATE inventory
             SET reserved_quantity = MAX(0, reserved_quantity - ?),
                 updated_at = ?
             WHERE variant_id = ?`
          )
          .run(r.quantity, nowIso, r.variantId);
      }
    });

    return res.json({ ok: true, paymentStatus: targetState });
  }

  // action === 'retry'
  try {
    runImmediateTransaction(() => {
      const now = new Date();
      const nowIso = now.toISOString();
      const settings = db.select().from(storeSettings).get();
      const ttlMin = settings?.reservationTtlMinutes || 15;
      const expiresAt = new Date(now.getTime() + ttlMin * 60 * 1000).toISOString();

      const existingPending = db
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, order.id), eq(payments.status, 'pending')))
        .get();
      if (existingPending && Date.parse(existingPending.expiresAt) > now.getTime()) {
        return; // Reuse existing active pending attempt without creating duplicate records
      }

      // Re-reserve stock safely for order items
      const items = db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, order.id))
        .all();

      for (const item of items) {
        if (!item.variantId) throw new Error('VARIANT_MISSING');
        const inv = db
          .select()
          .from(inventory)
          .where(eq(inventory.variantId, item.variantId))
          .get();
        const available = inv ? Math.max(0, inv.stockQuantity - inv.reservedQuantity) : 0;
        if (available < item.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${item.productNameSnapshot}`);
        }
      }

      for (const item of items) {
        db.insert(inventoryReservations)
          .values({
            orderId: order.id,
            variantId: item.variantId!,
            quantity: item.quantity,
            status: 'active',
            expiresAt,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .run();
        sqlite
          .prepare(
            `UPDATE inventory
             SET reserved_quantity = reserved_quantity + ?,
                 updated_at = ?
             WHERE variant_id = ?`
          )
          .run(item.quantity, nowIso, item.variantId);
      }

      db.update(orders)
        .set({ paymentStatus: 'pending', updatedAt: nowIso })
        .where(eq(orders.id, order.id))
        .run();

      db.insert(payments)
        .values({
          orderId: order.id,
          idempotencyKey: parsed.data.idempotencyKey || `retry-${order.id}-${Date.now()}`,
          gatewayName: gatewayMode,
          amountToman: order.totalOnlinePayableToman,
          status: 'pending',
          expiresAt,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();
    });

    return res.json({ ok: true, paymentStatus: 'pending' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      return res.status(409).json({
        error: `موجودی «${msg.split(':')[1]}» برای تلاش مجدد پرداخت کافی نیست.`,
      });
    }
    return res.status(400).json({ error: 'امکان ایجاد تلاش مجدد پرداخت وجود ندارد.' });
  }
});

// Server-side callback endpoint strictly rejecting unverified confirmations when gateway is disconnected
customerRouter.post('/payment-callback', (_req, res) => {
  const gatewayMode = process.env.PAYMENT_GATEWAY || 'disconnected';
  if (gatewayMode === 'disconnected') {
    return res.status(503).json({
      error:
        'درگاه پرداخت متصل نیست. تایید پرداخت بدون دریافت کد پیگیری معتبر از بانک امکان‌پذیر نیست.',
    });
  }
  return res.status(501).json({ error: 'پیکربندی تایید درگاه بانکی تکمیل نشده است.' });
});
