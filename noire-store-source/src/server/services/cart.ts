import { eq } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { db, runImmediateTransaction } from '../../db/index.ts';
import {
  cartItems,
  categories,
  inventory,
  productImages,
  products,
  productVariants,
  shoppingCarts,
} from '../../db/schema.ts';
import { generateOpaqueToken, setCookie } from '../security.ts';
import { releaseExpiredReservations } from './inventory.ts';
import { calculateOrderPricing, type PricableCartLine, type PricingSummary } from './pricing.ts';

export const GUEST_CART_COOKIE = 'noire_guest_cart';

export function findCartForContext(
  req: Request,
  customerId?: number | null
) {
  if (customerId) {
    return db
      .select()
      .from(shoppingCarts)
      .where(eq(shoppingCarts.customerId, customerId))
      .get();
  }
  const guestToken = req.cookies?.[GUEST_CART_COOKIE];
  if (typeof guestToken === 'string' && guestToken.length >= 16) {
    return db
      .select()
      .from(shoppingCarts)
      .where(eq(shoppingCarts.guestToken, guestToken))
      .get();
  }
  return undefined;
}

export function getOrCreateCartForContext(
  req: Request,
  res: Response,
  customerId?: number | null
) {
  const existing = findCartForContext(req, customerId);
  if (existing) return existing;

  const now = new Date().toISOString();
  if (customerId) {
    const inserted = db
      .insert(shoppingCarts)
      .values({ customerId, guestToken: null, createdAt: now, updatedAt: now })
      .run();
    return db
      .select()
      .from(shoppingCarts)
      .where(eq(shoppingCarts.id, Number(inserted.lastInsertRowid)))
      .get()!;
  }

  const guestToken = generateOpaqueToken();
  setCookie(res, GUEST_CART_COOKIE, guestToken, 30 * 24 * 3600 * 1000);
  const inserted = db
    .insert(shoppingCarts)
    .values({ guestToken, customerId: null, createdAt: now, updatedAt: now })
    .run();
  return db
    .select()
    .from(shoppingCarts)
    .where(eq(shoppingCarts.id, Number(inserted.lastInsertRowid)))
    .get()!;
}

export function mergeGuestCartIntoCustomer(guestToken: string | undefined, customerId: number) {
  if (!guestToken || guestToken.length < 16) return;

  runImmediateTransaction(() => {
    const guestCart = db
      .select()
      .from(shoppingCarts)
      .where(eq(shoppingCarts.guestToken, guestToken))
      .get();
    if (!guestCart) return;

    const guestLines = db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, guestCart.id))
      .all();

    if (guestLines.length === 0) {
      db.delete(shoppingCarts).where(eq(shoppingCarts.id, guestCart.id)).run();
      return;
    }

    const now = new Date().toISOString();
    let customerCart = db
      .select()
      .from(shoppingCarts)
      .where(eq(shoppingCarts.customerId, customerId))
      .get();

    if (!customerCart) {
      const created = db
        .insert(shoppingCarts)
        .values({ customerId, guestToken: null, createdAt: now, updatedAt: now })
        .run();
      customerCart = db
        .select()
        .from(shoppingCarts)
        .where(eq(shoppingCarts.id, Number(created.lastInsertRowid)))
        .get()!;
    }

    for (const line of guestLines) {
      const inv = db
        .select()
        .from(inventory)
        .where(eq(inventory.variantId, line.variantId))
        .get();
      const maxAvail = inv ? Math.max(0, inv.stockQuantity - inv.reservedQuantity) : 0;
      if (maxAvail <= 0) continue;

      const existingCustLine = db
        .select()
        .from(cartItems)
        .where(eq(cartItems.cartId, customerCart.id))
        .all()
        .find((c) => c.variantId === line.variantId);

      if (existingCustLine) {
        const mergedQty = Math.min(maxAvail, existingCustLine.quantity + line.quantity);
        db.update(cartItems)
          .set({ quantity: mergedQty, updatedAt: now })
          .where(eq(cartItems.id, existingCustLine.id))
          .run();
      } else {
        db.insert(cartItems)
          .values({
            cartId: customerCart.id,
            productId: line.productId,
            variantId: line.variantId,
            quantity: Math.min(maxAvail, line.quantity),
            createdAt: now,
            updatedAt: now,
          })
          .run();
      }
    }

    db.delete(shoppingCarts).where(eq(shoppingCarts.id, guestCart.id)).run();
  });
}

export function loadCartItemsPricable(cartId: number): Array<PricableCartLine & { cartItemId: number; productSlug: string }> {
  const rows = db
    .select()
    .from(cartItems)
    .where(eq(cartItems.cartId, cartId))
    .all();

  const result: Array<PricableCartLine & { cartItemId: number; productSlug: string }> = [];

  for (const row of rows) {
    const product = db.select().from(products).where(eq(products.id, row.productId)).get();
    const variant = db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, row.variantId))
      .get();

    if (!product || !product.isActive || !variant || !variant.isActive) {
      continue;
    }

    const category = db
      .select()
      .from(categories)
      .where(eq(categories.id, product.categoryId))
      .get();
    if (!category || !category.isActive) {
      continue;
    }

    const inv = db
      .select()
      .from(inventory)
      .where(eq(inventory.variantId, variant.id))
      .get();
    const availableStock = inv ? Math.max(0, inv.stockQuantity - inv.reservedQuantity) : 0;

    const imgs = db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, product.id))
      .all()
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);

    result.push({
      cartItemId: row.id,
      productSlug: product.slug,
      productId: product.id,
      variantId: variant.id,
      productName: product.titleFa,
      variantTitle: variant.titleFa,
      sku: variant.sku,
      imageUrl: imgs[0]?.url || '',
      basePriceToman: product.basePriceToman,
      priceDeltaToman: variant.priceDeltaToman,
      discountType: product.discountType,
      discountValue: product.discountValue,
      discountStartsAt: product.discountStartsAt,
      discountEndsAt: product.discountEndsAt,
      quantity: row.quantity,
      availableStock,
    });
  }

  return result;
}

export function buildCartResponse(
  req: Request,
  customerId?: number | null,
  couponCode?: string | null,
  shippingPaymentType?: 'prepaid' | 'on_delivery'
): PricingSummary & { itemIds: Record<number, { cartItemId: number; productSlug: string }> } {
  releaseExpiredReservations();
  const cart = findCartForContext(req, customerId);
  const rawLines = cart ? loadCartItemsPricable(cart.id) : [];

  const pricing = calculateOrderPricing({
    items: rawLines,
    couponCode,
    customerId,
    shippingPaymentType,
  });

  const itemIds: Record<number, { cartItemId: number; productSlug: string }> = {};
  for (const r of rawLines) {
    itemIds[r.variantId] = { cartItemId: r.cartItemId, productSlug: r.productSlug };
  }

  return { ...pricing, itemIds };
}
