import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  coupons,
  couponUsage,
  shippingCampaigns,
  shippingSettings,
} from '../../db/schema.ts';
import { isNowWithinSchedule } from '../../shared/jalali.ts';

export interface PricableCartLine {
  productId: number;
  variantId: number;
  productName: string;
  variantTitle: string;
  sku: string;
  imageUrl: string;
  basePriceToman: number;
  priceDeltaToman: number;
  discountType: string;
  discountValue: number;
  discountStartsAt: string | null;
  discountEndsAt: string | null;
  quantity: number;
  availableStock: number;
}

export interface CalculatedLine {
  productId: number;
  variantId: number;
  productName: string;
  variantTitle: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  availableStock: number;
  unitOriginalPriceToman: number;
  unitProductDiscountToman: number;
  unitCouponDiscountToman: number;
  unitFinalPriceToman: number;
  lineTotalToman: number;
  hasProductDiscount: boolean;
}

export interface ShippingEvaluation {
  shippingCompany: string;
  baseFeeToman: number;
  freeShippingMinOrderToman: number;
  allowPrepaid: boolean;
  allowPayOnDelivery: boolean;
  isFreeShipping: boolean;
  freeShippingReason: string | null;
  activeCampaignTitle: string | null;
  effectiveFeeToman: number;
}

export interface PricingSummary {
  lines: CalculatedLine[];
  subtotalOriginalToman: number;
  productDiscountTotalToman: number;
  afterProductDiscountToman: number;
  couponApplied: boolean;
  couponId: number | null;
  couponCode: string | null;
  couponTitle: string | null;
  couponDiscountToman: number;
  couponError: string | null;
  productsPayableToman: number;
  shipping: ShippingEvaluation;
  shippingCostToman: number;
  totalOnlinePayableToman: number;
  totalPayOnDeliveryToman: number;
}

export function isProductDiscountActive(
  discountType: string,
  discountValue: number,
  startsAt: string | null,
  endsAt: string | null,
  now = new Date()
): boolean {
  if (!discountType || discountType === 'none' || discountValue <= 0) return false;
  const nowMs = now.getTime();
  if (startsAt) {
    const s = Date.parse(startsAt);
    if (!Number.isNaN(s) && nowMs < s) return false;
  }
  if (endsAt) {
    const e = Date.parse(endsAt);
    if (!Number.isNaN(e) && nowMs > e) return false;
  }
  return true;
}

export function computeUnitDiscount(
  unitOriginal: number,
  discountType: string,
  discountValue: number,
  startsAt: string | null,
  endsAt: string | null,
  now = new Date()
): number {
  if (!isProductDiscountActive(discountType, discountValue, startsAt, endsAt, now)) {
    return 0;
  }
  let discount = 0;
  if (discountType === 'percent') {
    const clampedPct = Math.min(100, Math.max(0, discountValue));
    discount = Math.floor((unitOriginal * clampedPct) / 100);
  } else if (discountType === 'fixed') {
    discount = Math.max(0, discountValue);
  }
  return Math.min(unitOriginal, discount);
}

export function evaluateShipping(
  productsPayableToman: number,
  now = new Date()
): ShippingEvaluation {
  const settings = db.select().from(shippingSettings).get() || {
    shippingCompany: 'TIPAX',
    fixedFeeToman: 85000,
    freeShippingMinOrderToman: 3500000,
    allowPrepaid: true,
    allowPayOnDelivery: true,
  };

  const campaigns = db
    .select()
    .from(shippingCampaigns)
    .where(eq(shippingCampaigns.isActive, true))
    .all();

  const activeCampaign = campaigns.find(
    (c) =>
      isNowWithinSchedule(c.startsAt, c.endsAt, now) &&
      productsPayableToman >= c.minOrderToman
  );

  let isFree = false;
  let reason: string | null = null;
  let campaignTitle: string | null = null;

  if (activeCampaign) {
    isFree = true;
    campaignTitle = activeCampaign.titleFa;
    reason = `طرح فعال ارسال رایگان: ${activeCampaign.titleFa}`;
  } else if (
    settings.freeShippingMinOrderToman > 0 &&
    productsPayableToman >= settings.freeShippingMinOrderToman
  ) {
    isFree = true;
    reason = 'سفارش به حداقل مبلغ ارسال رایگان رسیده است.';
  }

  return {
    shippingCompany: settings.shippingCompany,
    baseFeeToman: settings.fixedFeeToman,
    freeShippingMinOrderToman: settings.freeShippingMinOrderToman,
    allowPrepaid: settings.allowPrepaid,
    allowPayOnDelivery: settings.allowPayOnDelivery,
    isFreeShipping: isFree,
    freeShippingReason: reason,
    activeCampaignTitle: campaignTitle,
    effectiveFeeToman: isFree ? 0 : settings.fixedFeeToman,
  };
}

export function calculateOrderPricing(params: {
  items: PricableCartLine[];
  couponCode?: string | null;
  customerId?: number | null;
  shippingPaymentType?: 'prepaid' | 'on_delivery';
}): PricingSummary {
  const now = new Date();
  const nowMs = now.getTime();

  let subtotalOriginalToman = 0;
  let productDiscountTotalToman = 0;
  let anyProductHasDiscount = false;

  const lines: CalculatedLine[] = params.items.map((item) => {
    const unitOriginal = Math.max(0, item.basePriceToman + item.priceDeltaToman);
    const unitProductDiscount = computeUnitDiscount(
      unitOriginal,
      item.discountType,
      item.discountValue,
      item.discountStartsAt,
      item.discountEndsAt,
      now
    );
    if (unitProductDiscount > 0) {
      anyProductHasDiscount = true;
    }
    const unitAfterProduct = Math.max(0, unitOriginal - unitProductDiscount);
    subtotalOriginalToman += unitOriginal * item.quantity;
    productDiscountTotalToman += unitProductDiscount * item.quantity;

    return {
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantTitle: item.variantTitle,
      sku: item.sku,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
      availableStock: item.availableStock,
      unitOriginalPriceToman: unitOriginal,
      unitProductDiscountToman: unitProductDiscount,
      unitCouponDiscountToman: 0,
      unitFinalPriceToman: unitAfterProduct,
      lineTotalToman: unitAfterProduct * item.quantity,
      hasProductDiscount: unitProductDiscount > 0,
    };
  });

  const afterProductDiscountToman = Math.max(
    0,
    subtotalOriginalToman - productDiscountTotalToman
  );

  let couponApplied = false;
  let couponId: number | null = null;
  let couponCodeOut: string | null = null;
  let couponTitle: string | null = null;
  let couponDiscountToman = 0;
  let couponError: string | null = null;

  const trimmedCode = params.couponCode?.trim().toUpperCase();
  if (trimmedCode) {
    const coupon = db.select().from(coupons).where(eq(coupons.code, trimmedCode)).get();
    if (!coupon || !coupon.isActive) {
      couponError = 'کد تخفیف واردشده معتبر نیست یا غیرفعال شده است.';
    } else if (nowMs < Date.parse(coupon.startsAt) || nowMs > Date.parse(coupon.endsAt)) {
      couponError = 'بازه زمانی استفاده از این کد تخفیف فعال نیست.';
    } else if (
      coupon.usageLimitTotal !== null &&
      coupon.usedCount >= coupon.usageLimitTotal
    ) {
      couponError = 'سقف استفاده کل از این کد تخفیف تکمیل شده است.';
    } else if (afterProductDiscountToman < coupon.minOrderToman) {
      couponError = `حداقل مبلغ سبد خرید برای این کد ${coupon.minOrderToman.toLocaleString('fa-IR')} تومان است.`;
    } else if (!coupon.allowWithProductDiscount && anyProductHasDiscount) {
      couponError =
        'این کد تخفیف روی کالاهایی که تخفیف محصول دارند قابل ترکیب نیست.';
    } else {
      let customerUsageOk = true;
      if (params.customerId) {
        const usages = db
          .select()
          .from(couponUsage)
          .where(eq(couponUsage.couponId, coupon.id))
          .all()
          .filter((u) => u.customerId === params.customerId);
        if (usages.length >= coupon.usageLimitPerCustomer) {
          customerUsageOk = false;
          couponError = 'شما قبلاً به تعداد مجاز از این کد تخفیف استفاده کرده‌اید.';
        }
      }

      if (customerUsageOk) {
        let rawDiscount = 0;
        if (coupon.discountType === 'percent') {
          rawDiscount = Math.floor(
            (afterProductDiscountToman * Math.min(100, Math.max(0, coupon.discountValue))) / 100
          );
          if (coupon.maxDiscountToman && coupon.maxDiscountToman > 0) {
            rawDiscount = Math.min(rawDiscount, coupon.maxDiscountToman);
          }
        } else {
          rawDiscount = Math.max(0, coupon.discountValue);
        }

        couponDiscountToman = Math.min(afterProductDiscountToman, rawDiscount);
        couponApplied = couponDiscountToman > 0;
        couponId = coupon.id;
        couponCodeOut = coupon.code;
        couponTitle = coupon.titleFa;

        // Distribute coupon discount proportionally across lines for exact order-item snapshots
        if (couponDiscountToman > 0 && afterProductDiscountToman > 0) {
          let remainingToAllocate = couponDiscountToman;
          lines.forEach((line, index) => {
            if (line.lineTotalToman <= 0) return;
            const isLast = index === lines.length - 1;
            const lineShare = isLast
              ? remainingToAllocate
              : Math.min(
                  remainingToAllocate,
                  Math.floor((line.lineTotalToman / afterProductDiscountToman) * couponDiscountToman)
                );
            remainingToAllocate -= lineShare;
            const perUnit = Math.floor(lineShare / line.quantity);
            line.unitCouponDiscountToman = perUnit;
            line.unitFinalPriceToman = Math.max(0, line.unitFinalPriceToman - perUnit);
            line.lineTotalToman = Math.max(0, line.lineTotalToman - lineShare);
          });
        }
      }
    }
  }

  const productsPayableToman = Math.max(0, afterProductDiscountToman - couponDiscountToman);
  const shipping = evaluateShipping(productsPayableToman, now);

  const chosenShippingMode = shipping.isFreeShipping
    ? 'free'
    : params.shippingPaymentType || 'prepaid';

  const shippingCostToman = shipping.effectiveFeeToman;
  const totalOnlinePayableToman =
    productsPayableToman + (chosenShippingMode === 'prepaid' ? shippingCostToman : 0);
  const totalPayOnDeliveryToman =
    chosenShippingMode === 'on_delivery' ? shippingCostToman : 0;

  return {
    lines,
    subtotalOriginalToman,
    productDiscountTotalToman,
    afterProductDiscountToman,
    couponApplied,
    couponId,
    couponCode: couponCodeOut,
    couponTitle,
    couponDiscountToman,
    couponError,
    productsPayableToman,
    shipping,
    shippingCostToman,
    totalOnlinePayableToman,
    totalPayOnDeliveryToman,
  };
}
