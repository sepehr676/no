import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';
import fs from 'fs';
import { db, sqlite } from './index.ts';

export function runMigrations() {
  const migrationsFolder = path.resolve('./drizzle');
  if (fs.existsSync(migrationsFolder) && fs.existsSync(path.join(migrationsFolder, 'meta', '_journal.json'))) {
    migrate(db, { migrationsFolder });
    const cols = sqlite.prepare("PRAGMA table_info('categories')").all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === 'parent_id')) {
      sqlite.exec('ALTER TABLE categories ADD COLUMN parent_id INTEGER;');
    }
    return;
  }

  // Fallback idempotent DDL bootstrap if drizzle migration folder hasn't been generated yet
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mobile TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT,
      password_hash TEXT NOT NULL,
      auth_mode TEXT NOT NULL DEFAULT 'development',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_mobile TEXT NOT NULL,
      province TEXT NOT NULL,
      city TEXT NOT NULL,
      address_line TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_fa TEXT NOT NULL,
      description_fa TEXT NOT NULL DEFAULT '',
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      label_fa TEXT NOT NULL,
      group_fa TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_role_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL REFERENCES admin_roles(id) ON DELETE CASCADE,
      permission_id INTEGER NOT NULL REFERENCES admin_permissions(id) ON DELETE CASCADE,
      UNIQUE(role_id, permission_id)
    );
    CREATE TABLE IF NOT EXISTS administrators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL REFERENCES admin_roles(id) ON DELETE RESTRICT,
      is_primary INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL REFERENCES administrators(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER REFERENCES administrators(id) ON DELETE SET NULL,
      admin_name_snapshot TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      slug TEXT NOT NULL UNIQUE,
      name_fa TEXT NOT NULL,
      description_fa TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL UNIQUE,
      title_fa TEXT NOT NULL,
      subtitle_fa TEXT NOT NULL DEFAULT '',
      description_fa TEXT NOT NULL DEFAULT '',
      material_fa TEXT NOT NULL DEFAULT '',
      base_price_toman INTEGER NOT NULL,
      discount_type TEXT NOT NULL DEFAULT 'none',
      discount_value INTEGER NOT NULL DEFAULT 0,
      discount_starts_at TEXT,
      discount_ends_at TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      alt_fa TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_primary INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT NOT NULL UNIQUE,
      title_fa TEXT NOT NULL,
      color_name_fa TEXT NOT NULL DEFAULT '',
      color_hex TEXT NOT NULL DEFAULT '#B5945B',
      size_label_fa TEXT NOT NULL DEFAULT 'تک‌سایز',
      price_delta_toman INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      variant_id INTEGER NOT NULL UNIQUE REFERENCES product_variants(id) ON DELETE CASCADE,
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      reserved_quantity INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 3,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shipping_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shipping_company TEXT NOT NULL DEFAULT 'TIPAX',
      fixed_fee_toman INTEGER NOT NULL DEFAULT 85000,
      free_shipping_min_order_toman INTEGER NOT NULL DEFAULT 3500000,
      allow_prepaid INTEGER NOT NULL DEFAULT 1,
      allow_pay_on_delivery INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shipping_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_fa TEXT NOT NULL,
      min_order_toman INTEGER NOT NULL DEFAULT 0,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title_fa TEXT NOT NULL,
      discount_type TEXT NOT NULL,
      discount_value INTEGER NOT NULL,
      max_discount_toman INTEGER,
      min_order_toman INTEGER NOT NULL DEFAULT 0,
      allow_with_product_discount INTEGER NOT NULL DEFAULT 0,
      usage_limit_total INTEGER,
      usage_limit_per_customer INTEGER NOT NULL DEFAULT 1,
      used_count INTEGER NOT NULL DEFAULT 0,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      customer_mobile_snapshot TEXT NOT NULL,
      customer_name_snapshot TEXT NOT NULL,
      recipient_name_snapshot TEXT NOT NULL,
      recipient_mobile_snapshot TEXT NOT NULL,
      province_snapshot TEXT NOT NULL,
      city_snapshot TEXT NOT NULL,
      address_line_snapshot TEXT NOT NULL,
      postal_code_snapshot TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_payment',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      shipping_company TEXT NOT NULL DEFAULT 'TIPAX',
      shipping_payment_type TEXT NOT NULL,
      shipping_cost_toman INTEGER NOT NULL DEFAULT 0,
      shipping_is_free INTEGER NOT NULL DEFAULT 0,
      shipping_campaign_title_snapshot TEXT,
      tipax_tracking_code TEXT,
      shipping_admin_note TEXT,
      subtotal_original_toman INTEGER NOT NULL,
      product_discount_total_toman INTEGER NOT NULL DEFAULT 0,
      coupon_id INTEGER REFERENCES coupons(id) ON DELETE SET NULL,
      coupon_code_snapshot TEXT,
      coupon_discount_toman INTEGER NOT NULL DEFAULT 0,
      products_payable_toman INTEGER NOT NULL,
      total_online_payable_toman INTEGER NOT NULL,
      total_pay_on_delivery_toman INTEGER NOT NULL DEFAULT 0,
      cancellation_reason TEXT,
      cancelled_by_admin_id INTEGER REFERENCES administrators(id) ON DELETE SET NULL,
      refund_status TEXT NOT NULL DEFAULT 'not_applicable',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
      product_name_snapshot TEXT NOT NULL,
      variant_title_snapshot TEXT NOT NULL,
      sku_snapshot TEXT NOT NULL,
      image_url_snapshot TEXT NOT NULL,
      unit_original_price_toman INTEGER NOT NULL,
      unit_product_discount_toman INTEGER NOT NULL DEFAULT 0,
      unit_coupon_discount_toman INTEGER NOT NULL DEFAULT 0,
      unit_final_price_toman INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      line_total_toman INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inventory_reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shopping_carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guest_token TEXT UNIQUE,
      customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cart_id INTEGER NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(cart_id, variant_id)
    );
    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(customer_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      idempotency_key TEXT NOT NULL UNIQUE,
      gateway_name TEXT NOT NULL DEFAULT 'disconnected',
      amount_toman INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      authority_ref TEXT,
      gateway_tracking_ref TEXT,
      failure_reason TEXT,
      verified_at TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS coupon_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coupon_id INTEGER NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
      discount_amount_toman INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      brand_latin TEXT NOT NULL DEFAULT 'NOIRÉ',
      brand_persian TEXT NOT NULL DEFAULT 'نوآره',
      tagline_fa TEXT NOT NULL,
      logo_url TEXT NOT NULL DEFAULT '',
      support_phone TEXT NOT NULL DEFAULT '02122004500',
      support_email TEXT NOT NULL DEFAULT 'care@noire-atelier.ir',
      instagram_handle TEXT NOT NULL DEFAULT '@noire.atelier',
      reservation_ttl_minutes INTEGER NOT NULL DEFAULT 15,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS homepage_content (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hero_kicker_fa TEXT NOT NULL,
      hero_title_fa TEXT NOT NULL,
      hero_subtitle_fa TEXT NOT NULL,
      hero_cta_text_fa TEXT NOT NULL,
      hero_image_url TEXT NOT NULL,
      promo_banner_text_fa TEXT NOT NULL DEFAULT '',
      promo_banner_enabled INTEGER NOT NULL DEFAULT 1,
      story_title_fa TEXT NOT NULL,
      story_body_fa TEXT NOT NULL,
      story_image_url TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations();
  console.log('Database migrations completed.');
}
