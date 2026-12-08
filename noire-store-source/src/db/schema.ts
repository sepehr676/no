import {
  sqliteTable,
  integer,
  text,
  uniqueIndex,
  index,
} from 'drizzle-orm/sqlite-core';

// ============================================================================
// 1. CUSTOMERS & ADDRESSES
// ============================================================================

export const customers = sqliteTable(
  'customers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    mobile: text('mobile').notNull(), // Preserves leading zero, e.g., 09123456789
    fullName: text('full_name').notNull(),
    email: text('email'),
    passwordHash: text('password_hash').notNull(), // scrypt salt:hash (dev auth) or future OTP marker
    authMode: text('auth_mode').notNull().default('development'), // 'development' | 'sms'
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('idx_customers_mobile').on(t.mobile)]
);

export const customerAddresses = sqliteTable(
  'customer_addresses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    title: text('title').notNull(), // e.g., منزل، محل کار
    recipientName: text('recipient_name').notNull(),
    recipientMobile: text('recipient_mobile').notNull(),
    province: text('province').notNull(),
    city: text('city').notNull(),
    addressLine: text('address_line').notNull(),
    postalCode: text('postal_code').notNull(), // Preserves leading zero, 10 digits
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_customer_addresses_customer').on(t.customerId)]
);

export const customerSessions = sqliteTable(
  'customer_sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('idx_customer_sessions_token').on(t.tokenHash)]
);

// ============================================================================
// 2. ADMINISTRATORS, ROLES, PERMISSIONS & AUDIT LOG
// ============================================================================

export const adminRoles = sqliteTable(
  'admin_roles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull(),
    nameFa: text('name_fa').notNull(),
    descriptionFa: text('description_fa').notNull().default(''),
    isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('idx_admin_roles_slug').on(t.slug)]
);

export const adminPermissions = sqliteTable(
  'admin_permissions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull(), // e.g., 'products.write', 'orders.cancel', 'admins.manage'
    labelFa: text('label_fa').notNull(),
    groupFa: text('group_fa').notNull(),
  },
  (t) => [uniqueIndex('idx_admin_permissions_code').on(t.code)]
);

export const adminRolePermissions = sqliteTable(
  'admin_role_permissions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    roleId: integer('role_id')
      .notNull()
      .references(() => adminRoles.id, { onDelete: 'cascade' }),
    permissionId: integer('permission_id')
      .notNull()
      .references(() => adminPermissions.id, { onDelete: 'cascade' }),
  },
  (t) => [uniqueIndex('idx_role_permission_unique').on(t.roleId, t.permissionId)]
);

export const administrators = sqliteTable(
  'administrators',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    username: text('username').notNull(),
    fullName: text('full_name').notNull(),
    mobile: text('mobile').notNull(),
    passwordHash: text('password_hash').notNull(),
    roleId: integer('role_id')
      .notNull()
      .references(() => adminRoles.id, { onDelete: 'restrict' }),
    isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    lastLoginAt: text('last_login_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('idx_administrators_username').on(t.username)]
);

export const adminSessions = sqliteTable(
  'admin_sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    adminId: integer('admin_id')
      .notNull()
      .references(() => administrators.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('idx_admin_sessions_token').on(t.tokenHash)]
);

export const adminAuditLogs = sqliteTable(
  'admin_audit_logs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    adminId: integer('admin_id').references(() => administrators.id, { onDelete: 'set null' }),
    adminNameSnapshot: text('admin_name_snapshot').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    detailsJson: text('details_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_audit_logs_created').on(t.createdAt)]
);

// ============================================================================
// 3. CATEGORIES, PRODUCTS, IMAGES, VARIANTS & INVENTORY
// ============================================================================

export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    parentId: integer('parent_id'),
    slug: text('slug').notNull(),
    nameFa: text('name_fa').notNull(),
    descriptionFa: text('description_fa').notNull().default(''),
    imageUrl: text('image_url').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('idx_categories_slug').on(t.slug)]
);

export const products = sqliteTable(
  'products',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    slug: text('slug').notNull(),
    sku: text('sku').notNull(),
    titleFa: text('title_fa').notNull(),
    subtitleFa: text('subtitle_fa').notNull().default(''),
    descriptionFa: text('description_fa').notNull().default(''),
    materialFa: text('material_fa').notNull().default(''),
    basePriceToman: integer('base_price_toman').notNull(), // Integer Toman only
    discountType: text('discount_type').notNull().default('none'), // 'none' | 'percent' | 'fixed'
    discountValue: integer('discount_value').notNull().default(0), // % or Toman
    discountStartsAt: text('discount_starts_at'),
    discountEndsAt: text('discount_ends_at'),
    isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('idx_products_slug').on(t.slug),
    uniqueIndex('idx_products_sku').on(t.sku),
    index('idx_products_category').on(t.categoryId),
  ]
);

export const productImages = sqliteTable(
  'product_images',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    altFa: text('alt_fa').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
  },
  (t) => [index('idx_product_images_product').on(t.productId)]
);

export const productVariants = sqliteTable(
  'product_variants',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull(),
    titleFa: text('title_fa').notNull(), // e.g., طلایی مات · سایز استاندارد
    colorNameFa: text('color_name_fa').notNull().default(''),
    colorHex: text('color_hex').notNull().default('#B5945B'),
    sizeLabelFa: text('size_label_fa').notNull().default('تک‌سایز'),
    priceDeltaToman: integer('price_delta_toman').notNull().default(0),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (t) => [
    uniqueIndex('idx_product_variants_sku').on(t.sku),
    index('idx_product_variants_product').on(t.productId),
  ]
);

export const inventory = sqliteTable(
  'inventory',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    variantId: integer('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    stockQuantity: integer('stock_quantity').notNull().default(0),
    reservedQuantity: integer('reserved_quantity').notNull().default(0),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(3),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('idx_inventory_variant').on(t.variantId)]
);

export const inventoryReservations = sqliteTable(
  'inventory_reservations',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    variantId: integer('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    status: text('status').notNull().default('active'), // 'active' | 'consumed' | 'released' | 'expired'
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_reservations_order').on(t.orderId),
    index('idx_reservations_status_expiry').on(t.status, t.expiresAt),
  ]
);

// ============================================================================
// 4. SHOPPING CARTS, FAVORITES, ORDERS & PAYMENTS
// ============================================================================

export const shoppingCarts = sqliteTable(
  'shopping_carts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    guestToken: text('guest_token'),
    customerId: integer('customer_id').references(() => customers.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('idx_shopping_carts_guest').on(t.guestToken),
    index('idx_shopping_carts_customer').on(t.customerId),
  ]
);

export const cartItems = sqliteTable(
  'cart_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    cartId: integer('cart_id')
      .notNull()
      .references(() => shoppingCarts.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: integer('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(1),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('idx_cart_items_cart_variant').on(t.cartId, t.variantId)]
);

export const favorites = sqliteTable(
  'favorites',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('idx_favorites_customer_product').on(t.customerId, t.productId)]
);

export const orders = sqliteTable(
  'orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderNumber: text('order_number').notNull(), // e.g., NR-1405-10042
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    customerMobileSnapshot: text('customer_mobile_snapshot').notNull(),
    customerNameSnapshot: text('customer_name_snapshot').notNull(),
    recipientNameSnapshot: text('recipient_name_snapshot').notNull(),
    recipientMobileSnapshot: text('recipient_mobile_snapshot').notNull(),
    provinceSnapshot: text('province_snapshot').notNull(),
    citySnapshot: text('city_snapshot').notNull(),
    addressLineSnapshot: text('address_line_snapshot').notNull(),
    postalCodeSnapshot: text('postal_code_snapshot').notNull(),

    status: text('status').notNull().default('pending_payment'),
    // 'pending_payment' | 'paid_processing' | 'shipped' | 'delivered' | 'cancelled'
    paymentStatus: text('payment_status').notNull().default('pending'),
    // 'pending' | 'successful' | 'failed' | 'cancelled' | 'expired'

    shippingCompany: text('shipping_company').notNull().default('TIPAX'),
    shippingPaymentType: text('shipping_payment_type').notNull(), // 'prepaid' | 'on_delivery' | 'free'
    shippingCostToman: integer('shipping_cost_toman').notNull().default(0),
    shippingIsFree: integer('shipping_is_free', { mode: 'boolean' }).notNull().default(false),
    shippingCampaignTitleSnapshot: text('shipping_campaign_title_snapshot'),
    tipaxTrackingCode: text('tipax_tracking_code'),
    shippingAdminNote: text('shipping_admin_note'),

    subtotalOriginalToman: integer('subtotal_original_toman').notNull(),
    productDiscountTotalToman: integer('product_discount_total_toman').notNull().default(0),
    couponId: integer('coupon_id').references(() => coupons.id, { onDelete: 'set null' }),
    couponCodeSnapshot: text('coupon_code_snapshot'),
    couponDiscountToman: integer('coupon_discount_toman').notNull().default(0),
    productsPayableToman: integer('products_payable_toman').notNull(),
    totalOnlinePayableToman: integer('total_online_payable_toman').notNull(), // Products + prepaid shipping (never COD for products)
    totalPayOnDeliveryToman: integer('total_pay_on_delivery_toman').notNull().default(0), // Shipping only if on_delivery

    cancellationReason: text('cancellation_reason'),
    cancelledByAdminId: integer('cancelled_by_admin_id').references(() => administrators.id, {
      onDelete: 'set null',
    }),
    refundStatus: text('refund_status').notNull().default('not_applicable'), // 'not_applicable' | 'refund_required' | 'refunded'

    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('idx_orders_number').on(t.orderNumber),
    index('idx_orders_customer').on(t.customerId),
    index('idx_orders_mobile').on(t.customerMobileSnapshot),
  ]
);

export const orderItems = sqliteTable(
  'order_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
    variantId: integer('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    productNameSnapshot: text('product_name_snapshot').notNull(),
    variantTitleSnapshot: text('variant_title_snapshot').notNull(),
    skuSnapshot: text('sku_snapshot').notNull(),
    imageUrlSnapshot: text('image_url_snapshot').notNull(),
    unitOriginalPriceToman: integer('unit_original_price_toman').notNull(),
    unitProductDiscountToman: integer('unit_product_discount_toman').notNull().default(0),
    unitCouponDiscountToman: integer('unit_coupon_discount_toman').notNull().default(0),
    unitFinalPriceToman: integer('unit_final_price_toman').notNull(),
    quantity: integer('quantity').notNull(),
    lineTotalToman: integer('line_total_toman').notNull(),
  },
  (t) => [index('idx_order_items_order').on(t.orderId)]
);

export const payments = sqliteTable(
  'payments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    idempotencyKey: text('idempotency_key').notNull(),
    gatewayName: text('gateway_name').notNull().default('disconnected'),
    amountToman: integer('amount_toman').notNull(),
    status: text('status').notNull().default('pending'), // 'pending' | 'successful' | 'failed' | 'cancelled' | 'expired'
    authorityRef: text('authority_ref'),
    gatewayTrackingRef: text('gateway_tracking_ref'),
    failureReason: text('failure_reason'),
    verifiedAt: text('verified_at'),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('idx_payments_idempotency').on(t.idempotencyKey),
    index('idx_payments_order').on(t.orderId),
  ]
);

// ============================================================================
// 5. SHIPPING, COUPONS, STORE SETTINGS & HOMEPAGE CMS
// ============================================================================

export const shippingSettings = sqliteTable('shipping_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  shippingCompany: text('shipping_company').notNull().default('TIPAX'),
  fixedFeeToman: integer('fixed_fee_toman').notNull().default(85000),
  freeShippingMinOrderToman: integer('free_shipping_min_order_toman').notNull().default(3500000),
  allowPrepaid: integer('allow_prepaid', { mode: 'boolean' }).notNull().default(true),
  allowPayOnDelivery: integer('allow_pay_on_delivery', { mode: 'boolean' }).notNull().default(true),
  updatedAt: text('updated_at').notNull(),
});

export const shippingCampaigns = sqliteTable('shipping_campaigns', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  titleFa: text('title_fa').notNull(),
  minOrderToman: integer('min_order_toman').notNull().default(0),
  startsAt: text('starts_at').notNull(), // UTC ISO derived from Asia/Tehran Jalali start date
  endsAt: text('ends_at').notNull(), // UTC ISO derived from Asia/Tehran Jalali end date
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const coupons = sqliteTable(
  'coupons',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull(),
    titleFa: text('title_fa').notNull(),
    discountType: text('discount_type').notNull(), // 'percent' | 'fixed'
    discountValue: integer('discount_value').notNull(),
    maxDiscountToman: integer('max_discount_toman'),
    minOrderToman: integer('min_order_toman').notNull().default(0),
    allowWithProductDiscount: integer('allow_with_product_discount', { mode: 'boolean' })
      .notNull()
      .default(false),
    usageLimitTotal: integer('usage_limit_total'),
    usageLimitPerCustomer: integer('usage_limit_per_customer').notNull().default(1),
    usedCount: integer('used_count').notNull().default(0),
    startsAt: text('starts_at').notNull(),
    endsAt: text('ends_at').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('idx_coupons_code').on(t.code)]
);

export const couponUsage = sqliteTable(
  'coupon_usage',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    couponId: integer('coupon_id')
      .notNull()
      .references(() => coupons.id, { onDelete: 'cascade' }),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    discountAmountToman: integer('discount_amount_toman').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_coupon_usage_coupon_customer').on(t.couponId, t.customerId),
    uniqueIndex('idx_coupon_usage_order').on(t.orderId),
  ]
);

export const storeSettings = sqliteTable('store_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  brandLatin: text('brand_latin').notNull().default('NOIRÉ'),
  brandPersian: text('brand_persian').notNull().default('نوآره'),
  taglineFa: text('tagline_fa').notNull().default('جواهرات و اکسسوری‌های منتخب با طراحی ماندگار'),
  logoUrl: text('logo_url').notNull().default(''),
  supportPhone: text('support_phone').notNull().default('02122004500'),
  supportEmail: text('support_email').notNull().default('care@noire-atelier.ir'),
  instagramHandle: text('instagram_handle').notNull().default('@noire.atelier'),
  reservationTtlMinutes: integer('reservation_ttl_minutes').notNull().default(15),
  updatedAt: text('updated_at').notNull(),
});

export const homepageContent = sqliteTable('homepage_content', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  heroKickerFa: text('hero_kicker_fa').notNull(),
  heroTitleFa: text('hero_title_fa').notNull(),
  heroSubtitleFa: text('hero_subtitle_fa').notNull(),
  heroCtaTextFa: text('hero_cta_text_fa').notNull(),
  heroImageUrl: text('hero_image_url').notNull(),
  promoBannerTextFa: text('promo_banner_text_fa').notNull().default(''),
  promoBannerEnabled: integer('promo_banner_enabled', { mode: 'boolean' }).notNull().default(true),
  storyTitleFa: text('story_title_fa').notNull(),
  storyBodyFa: text('story_body_fa').notNull(),
  storyImageUrl: text('story_image_url').notNull(),
  updatedAt: text('updated_at').notNull(),
});
