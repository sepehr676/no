export interface StoreSettings {
  id: number;
  brandLatin: string;
  brandPersian: string;
  taglineFa: string;
  logoUrl: string;
  supportPhone: string;
  supportEmail: string;
  instagramHandle: string;
  reservationTtlMinutes: number;
}

export interface HomepageContent {
  id: number;
  heroKickerFa: string;
  heroTitleFa: string;
  heroSubtitleFa: string;
  heroCtaTextFa: string;
  heroImageUrl: string;
  promoBannerTextFa: string;
  promoBannerEnabled: boolean;
  storyTitleFa: string;
  storyBodyFa: string;
  storyImageUrl: string;
}

export interface Category {
  id: number;
  parentId?: number | null;
  slug: string;
  nameFa: string;
  descriptionFa: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductVariant {
  id: number;
  sku: string;
  titleFa: string;
  colorNameFa: string;
  colorHex: string;
  sizeLabelFa: string;
  priceDeltaToman: number;
  unitOriginalPriceToman: number;
  unitDiscountToman: number;
  unitFinalPriceToman: number;
  availableStock: number;
  inStock: boolean;
}

export interface ProductImage {
  id: number;
  productId: number;
  url: string;
  altFa: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface Product {
  id: number;
  slug: string;
  sku: string;
  titleFa: string;
  subtitleFa: string;
  descriptionFa: string;
  materialFa: string;
  categoryId: number;
  categorySlug: string;
  categoryNameFa: string;
  parentCategoryId?: number | null;
  parentCategorySlug?: string | null;
  parentCategoryNameFa?: string | null;
  basePriceToman: number;
  effectivePriceToman: number;
  discountType: string;
  discountValue: number;
  hasActiveDiscount: boolean;
  isFeatured: boolean;
  totalAvailableStock: number;
  inStock: boolean;
  primaryImageUrl: string;
  images: ProductImage[];
  variants: ProductVariant[];
  createdAt: string;
}

export interface CartLine {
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

export interface CartSummary {
  lines: CartLine[];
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
  itemIds: Record<number, { cartItemId: number; productSlug: string }>;
}

export interface Customer {
  id: number;
  mobile: string;
  fullName: string;
  email: string | null;
}

export interface CustomerAddress {
  id: number;
  customerId: number;
  title: string;
  recipientName: string;
  recipientMobile: string;
  province: string;
  city: string;
  addressLine: string;
  postalCode: string;
  isDefault: boolean;
}

export interface OrderItemSnapshot {
  id: number;
  productNameSnapshot: string;
  variantTitleSnapshot: string;
  skuSnapshot: string;
  imageUrlSnapshot: string;
  unitOriginalPriceToman: number;
  unitProductDiscountToman: number;
  unitCouponDiscountToman: number;
  unitFinalPriceToman: number;
  quantity: number;
  lineTotalToman: number;
}

export interface PaymentRecord {
  id: number;
  gatewayName: string;
  amountToman: number;
  status: 'pending' | 'successful' | 'failed' | 'cancelled' | 'expired';
  failureReason: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface OrderRecord {
  id?: number;
  orderNumber: string;
  status: 'pending_payment' | 'paid_processing' | 'shipped' | 'delivered' | 'cancelled';
  paymentStatus: 'pending' | 'successful' | 'failed' | 'cancelled' | 'expired';
  shippingCompany: string;
  shippingPaymentType: 'prepaid' | 'on_delivery' | 'free';
  shippingCostToman: number;
  shippingIsFree: boolean;
  shippingCampaignTitleSnapshot: string | null;
  tipaxTrackingCode: string | null;
  shippingAdminNote: string | null;
  subtotalOriginalToman: number;
  productDiscountTotalToman: number;
  couponCodeSnapshot: string | null;
  couponDiscountToman: number;
  productsPayableToman: number;
  totalOnlinePayableToman: number;
  totalPayOnDeliveryToman: number;
  customerNameSnapshot?: string;
  customerMobileSnapshot?: string;
  recipientNameSnapshot: string;
  recipientMobileSnapshot?: string;
  provinceSnapshot: string;
  citySnapshot: string;
  addressLineSnapshot?: string;
  postalCodeSnapshot?: string;
  cancellationReason: string | null;
  refundStatus: 'not_applicable' | 'refund_required' | 'refunded';
  createdAt: string;
  items: OrderItemSnapshot[];
  payments?: PaymentRecord[];
  latestPayment?: {
    status: string;
    gatewayName: string;
    failureReason: string | null;
    expiresAt: string;
  } | null;
}

export interface BootstrapData {
  storeSettings: StoreSettings;
  homepageContent: HomepageContent;
  categories: Category[];
  shippingSummary: {
    shippingCompany: string;
    fixedFeeToman: number;
    freeShippingMinOrderToman: number;
    allowPrepaid: boolean;
    allowPayOnDelivery: boolean;
    activeCampaign: {
      id: number;
      titleFa: string;
      minOrderToman: number;
      startsAt: string;
      endsAt: string;
    } | null;
  };
  authMode: 'development' | 'sms';
  paymentGatewayMode: string;
}

export interface AdminProfile {
  id: number;
  username: string;
  fullName: string;
  mobile: string;
  roleId: number;
  roleSlug: string;
  roleNameFa: string;
  isPrimary: boolean;
  permissions: string[];
}
