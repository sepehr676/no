CREATE TABLE `admin_audit_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`admin_id` integer,
	`admin_name_snapshot` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text,
	`details_json` text DEFAULT '{}' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`admin_id`) REFERENCES `administrators`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_audit_logs_created` ON `admin_audit_logs` (`created_at`);--> statement-breakpoint
CREATE TABLE `admin_permissions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`label_fa` text NOT NULL,
	`group_fa` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_admin_permissions_code` ON `admin_permissions` (`code`);--> statement-breakpoint
CREATE TABLE `admin_role_permissions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`role_id` integer NOT NULL,
	`permission_id` integer NOT NULL,
	FOREIGN KEY (`role_id`) REFERENCES `admin_roles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`permission_id`) REFERENCES `admin_permissions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_role_permission_unique` ON `admin_role_permissions` (`role_id`,`permission_id`);--> statement-breakpoint
CREATE TABLE `admin_roles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name_fa` text NOT NULL,
	`description_fa` text DEFAULT '' NOT NULL,
	`is_system` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_admin_roles_slug` ON `admin_roles` (`slug`);--> statement-breakpoint
CREATE TABLE `admin_sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`admin_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`admin_id`) REFERENCES `administrators`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_admin_sessions_token` ON `admin_sessions` (`token_hash`);--> statement-breakpoint
CREATE TABLE `administrators` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`username` text NOT NULL,
	`full_name` text NOT NULL,
	`mobile` text NOT NULL,
	`password_hash` text NOT NULL,
	`role_id` integer NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`last_login_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`role_id`) REFERENCES `admin_roles`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_administrators_username` ON `administrators` (`username`);--> statement-breakpoint
CREATE TABLE `cart_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cart_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`variant_id` integer NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`cart_id`) REFERENCES `shopping_carts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_cart_items_cart_variant` ON `cart_items` (`cart_id`,`variant_id`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name_fa` text NOT NULL,
	`description_fa` text DEFAULT '' NOT NULL,
	`image_url` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_categories_slug` ON `categories` (`slug`);--> statement-breakpoint
CREATE TABLE `coupon_usage` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`coupon_id` integer NOT NULL,
	`customer_id` integer NOT NULL,
	`order_id` integer NOT NULL,
	`discount_amount_toman` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`coupon_id`) REFERENCES `coupons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_coupon_usage_coupon_customer` ON `coupon_usage` (`coupon_id`,`customer_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_coupon_usage_order` ON `coupon_usage` (`order_id`);--> statement-breakpoint
CREATE TABLE `coupons` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`title_fa` text NOT NULL,
	`discount_type` text NOT NULL,
	`discount_value` integer NOT NULL,
	`max_discount_toman` integer,
	`min_order_toman` integer DEFAULT 0 NOT NULL,
	`allow_with_product_discount` integer DEFAULT false NOT NULL,
	`usage_limit_total` integer,
	`usage_limit_per_customer` integer DEFAULT 1 NOT NULL,
	`used_count` integer DEFAULT 0 NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_coupons_code` ON `coupons` (`code`);--> statement-breakpoint
CREATE TABLE `customer_addresses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`customer_id` integer NOT NULL,
	`title` text NOT NULL,
	`recipient_name` text NOT NULL,
	`recipient_mobile` text NOT NULL,
	`province` text NOT NULL,
	`city` text NOT NULL,
	`address_line` text NOT NULL,
	`postal_code` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_customer_addresses_customer` ON `customer_addresses` (`customer_id`);--> statement-breakpoint
CREATE TABLE `customer_sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`customer_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_customer_sessions_token` ON `customer_sessions` (`token_hash`);--> statement-breakpoint
CREATE TABLE `customers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`mobile` text NOT NULL,
	`full_name` text NOT NULL,
	`email` text,
	`password_hash` text NOT NULL,
	`auth_mode` text DEFAULT 'development' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_customers_mobile` ON `customers` (`mobile`);--> statement-breakpoint
CREATE TABLE `favorites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`customer_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_favorites_customer_product` ON `favorites` (`customer_id`,`product_id`);--> statement-breakpoint
CREATE TABLE `homepage_content` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`hero_kicker_fa` text NOT NULL,
	`hero_title_fa` text NOT NULL,
	`hero_subtitle_fa` text NOT NULL,
	`hero_cta_text_fa` text NOT NULL,
	`hero_image_url` text NOT NULL,
	`promo_banner_text_fa` text DEFAULT '' NOT NULL,
	`promo_banner_enabled` integer DEFAULT true NOT NULL,
	`story_title_fa` text NOT NULL,
	`story_body_fa` text NOT NULL,
	`story_image_url` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `inventory` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`variant_id` integer NOT NULL,
	`stock_quantity` integer DEFAULT 0 NOT NULL,
	`reserved_quantity` integer DEFAULT 0 NOT NULL,
	`low_stock_threshold` integer DEFAULT 3 NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_inventory_variant` ON `inventory` (`variant_id`);--> statement-breakpoint
CREATE TABLE `inventory_reservations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`variant_id` integer NOT NULL,
	`quantity` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_reservations_order` ON `inventory_reservations` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_reservations_status_expiry` ON `inventory_reservations` (`status`,`expires_at`);--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`product_id` integer,
	`variant_id` integer,
	`product_name_snapshot` text NOT NULL,
	`variant_title_snapshot` text NOT NULL,
	`sku_snapshot` text NOT NULL,
	`image_url_snapshot` text NOT NULL,
	`unit_original_price_toman` integer NOT NULL,
	`unit_product_discount_toman` integer DEFAULT 0 NOT NULL,
	`unit_coupon_discount_toman` integer DEFAULT 0 NOT NULL,
	`unit_final_price_toman` integer NOT NULL,
	`quantity` integer NOT NULL,
	`line_total_toman` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_order_items_order` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_number` text NOT NULL,
	`customer_id` integer NOT NULL,
	`customer_mobile_snapshot` text NOT NULL,
	`customer_name_snapshot` text NOT NULL,
	`recipient_name_snapshot` text NOT NULL,
	`recipient_mobile_snapshot` text NOT NULL,
	`province_snapshot` text NOT NULL,
	`city_snapshot` text NOT NULL,
	`address_line_snapshot` text NOT NULL,
	`postal_code_snapshot` text NOT NULL,
	`status` text DEFAULT 'pending_payment' NOT NULL,
	`payment_status` text DEFAULT 'pending' NOT NULL,
	`shipping_company` text DEFAULT 'TIPAX' NOT NULL,
	`shipping_payment_type` text NOT NULL,
	`shipping_cost_toman` integer DEFAULT 0 NOT NULL,
	`shipping_is_free` integer DEFAULT false NOT NULL,
	`shipping_campaign_title_snapshot` text,
	`tipax_tracking_code` text,
	`shipping_admin_note` text,
	`subtotal_original_toman` integer NOT NULL,
	`product_discount_total_toman` integer DEFAULT 0 NOT NULL,
	`coupon_id` integer,
	`coupon_code_snapshot` text,
	`coupon_discount_toman` integer DEFAULT 0 NOT NULL,
	`products_payable_toman` integer NOT NULL,
	`total_online_payable_toman` integer NOT NULL,
	`total_pay_on_delivery_toman` integer DEFAULT 0 NOT NULL,
	`cancellation_reason` text,
	`cancelled_by_admin_id` integer,
	`refund_status` text DEFAULT 'not_applicable' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`coupon_id`) REFERENCES `coupons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`cancelled_by_admin_id`) REFERENCES `administrators`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_orders_number` ON `orders` (`order_number`);--> statement-breakpoint
CREATE INDEX `idx_orders_customer` ON `orders` (`customer_id`);--> statement-breakpoint
CREATE INDEX `idx_orders_mobile` ON `orders` (`customer_mobile_snapshot`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`idempotency_key` text NOT NULL,
	`gateway_name` text DEFAULT 'disconnected' NOT NULL,
	`amount_toman` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`authority_ref` text,
	`gateway_tracking_ref` text,
	`failure_reason` text,
	`verified_at` text,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_payments_idempotency` ON `payments` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idx_payments_order` ON `payments` (`order_id`);--> statement-breakpoint
CREATE TABLE `product_images` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`product_id` integer NOT NULL,
	`url` text NOT NULL,
	`alt_fa` text DEFAULT '' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_product_images_product` ON `product_images` (`product_id`);--> statement-breakpoint
CREATE TABLE `product_variants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`product_id` integer NOT NULL,
	`sku` text NOT NULL,
	`title_fa` text NOT NULL,
	`color_name_fa` text DEFAULT '' NOT NULL,
	`color_hex` text DEFAULT '#B5945B' NOT NULL,
	`size_label_fa` text DEFAULT 'تک‌سایز' NOT NULL,
	`price_delta_toman` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_product_variants_sku` ON `product_variants` (`sku`);--> statement-breakpoint
CREATE INDEX `idx_product_variants_product` ON `product_variants` (`product_id`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`slug` text NOT NULL,
	`sku` text NOT NULL,
	`title_fa` text NOT NULL,
	`subtitle_fa` text DEFAULT '' NOT NULL,
	`description_fa` text DEFAULT '' NOT NULL,
	`material_fa` text DEFAULT '' NOT NULL,
	`base_price_toman` integer NOT NULL,
	`discount_type` text DEFAULT 'none' NOT NULL,
	`discount_value` integer DEFAULT 0 NOT NULL,
	`discount_starts_at` text,
	`discount_ends_at` text,
	`is_featured` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_products_slug` ON `products` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_products_sku` ON `products` (`sku`);--> statement-breakpoint
CREATE INDEX `idx_products_category` ON `products` (`category_id`);--> statement-breakpoint
CREATE TABLE `shipping_campaigns` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title_fa` text NOT NULL,
	`min_order_toman` integer DEFAULT 0 NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shipping_settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`shipping_company` text DEFAULT 'TIPAX' NOT NULL,
	`fixed_fee_toman` integer DEFAULT 85000 NOT NULL,
	`free_shipping_min_order_toman` integer DEFAULT 3500000 NOT NULL,
	`allow_prepaid` integer DEFAULT true NOT NULL,
	`allow_pay_on_delivery` integer DEFAULT true NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shopping_carts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guest_token` text,
	`customer_id` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_shopping_carts_guest` ON `shopping_carts` (`guest_token`);--> statement-breakpoint
CREATE INDEX `idx_shopping_carts_customer` ON `shopping_carts` (`customer_id`);--> statement-breakpoint
CREATE TABLE `store_settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`brand_latin` text DEFAULT 'NOIRÉ' NOT NULL,
	`brand_persian` text DEFAULT 'نوآره' NOT NULL,
	`tagline_fa` text DEFAULT 'جواهرات و اکسسوری‌های منتخب با طراحی ماندگار' NOT NULL,
	`logo_url` text DEFAULT '' NOT NULL,
	`support_phone` text DEFAULT '02122004500' NOT NULL,
	`support_email` text DEFAULT 'care@noire-atelier.ir' NOT NULL,
	`instagram_handle` text DEFAULT '@noire.atelier' NOT NULL,
	`reservation_ttl_minutes` integer DEFAULT 15 NOT NULL,
	`updated_at` text NOT NULL
);
