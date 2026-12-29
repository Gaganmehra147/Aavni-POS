import { createClient, Client, Transaction } from '@libsql/client';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Data directory
const dataDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'aavni_pos.sqlite');

const dbUrl = process.env.DATABASE_URL || `file:${dbPath}`;
const dbAuthToken = process.env.DATABASE_AUTH_TOKEN || undefined;

export const client: Client = createClient({
  url: dbUrl,
  authToken: dbAuthToken
});

// Helper functions for clean async/await SQLite operations
export async function queryAll<T = any>(sql: string, args: any[] = []): Promise<T[]> {
  const result = await client.execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function queryOne<T = any>(sql: string, args: any[] = []): Promise<T | null> {
  const result = await client.execute({ sql, args });
  return (result.rows[0] as unknown as T) || null;
}

export async function run(sql: string, args: any[] = []): Promise<{ lastInsertRowid: number; rowsAffected: number }> {
  const result = await client.execute({ sql, args });
  return {
    lastInsertRowid: Number(result.lastInsertRowid || 0),
    rowsAffected: result.rowsAffected
  };
}

export async function exec(sql: string): Promise<void> {
  await client.executeMultiple(sql);
}

// Transaction wrapper
export async function withTransaction<T>(callback: (tx: Transaction) => Promise<T>): Promise<T> {
  const tx = await client.transaction('write');
  try {
    const result = await callback(tx);
    await tx.commit();
    return result;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function initDatabase() {
  await exec(`
    -- Users table
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'manager', 'cashier')),
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Store settings table
    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      brand_name TEXT DEFAULT 'AAVNI ETHNICWEAR',
      legal_name TEXT DEFAULT 'Aavni Ethnicwear Retail',
      address TEXT DEFAULT '1673, Sadashiv Niwas, Near Khatushyam Mandir, Gorakhpur Road, Jabalpur, Madhya Pradesh - 482001',
      city TEXT DEFAULT 'Jabalpur',
      state TEXT DEFAULT 'Madhya Pradesh',
      state_code TEXT DEFAULT '23',
      pincode TEXT DEFAULT '482001',
      phone TEXT DEFAULT '9516332354',
      email TEXT DEFAULT 'aavni.ethnicwear@gmail.com',
      tagline TEXT DEFAULT 'Ethnic Wear For Every You',
      logo_url TEXT DEFAULT '/aavni-logo.png',
      gstin TEXT DEFAULT '23BLAPM8179G2ZY',
      is_gst_registered INTEGER DEFAULT 1,
      gst_type TEXT DEFAULT 'regular',
      invoice_prefix TEXT DEFAULT 'AE/24-25/',
      invoice_next_seq INTEGER DEFAULT 1,
      return_policy TEXT DEFAULT 'Exchange within 7 days with original tag and bill. No cash refunds.',
      bank_name TEXT DEFAULT 'State Bank of India',
      bank_account TEXT DEFAULT '38291048291',
      bank_ifsc TEXT DEFAULT 'SBIN0001234',
      upi_id TEXT DEFAULT '9516331531@upi',
      default_print_format TEXT DEFAULT 'thermal-80',
      tax_calculation_mode TEXT DEFAULT 'inclusive',
      allow_negative_stock INTEGER DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Ensure initial settings row exists
    INSERT OR IGNORE INTO store_settings (id) VALUES (1);

    -- Categories table
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Suppliers table
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_person TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      state_code TEXT,
      gstin TEXT,
      balance REAL DEFAULT 0.0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Products master table
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      brand TEXT DEFAULT 'Aavni',
      design_code TEXT NOT NULL,
      description TEXT,
      fabric TEXT,
      hsn_code TEXT DEFAULT '6204',
      gst_rate REAL DEFAULT 5.0,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      image_url TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Product variants table
    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT UNIQUE NOT NULL,
      barcode TEXT UNIQUE NOT NULL,
      size TEXT NOT NULL,
      color TEXT NOT NULL,
      purchase_cost REAL NOT NULL,
      selling_price REAL NOT NULL,
      mrp REAL,
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      reorder_threshold INTEGER DEFAULT 3,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Customers table
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      email TEXT,
      address TEXT,
      city TEXT,
      state TEXT DEFAULT 'Madhya Pradesh',
      state_code TEXT DEFAULT '23',
      gstin TEXT,
      credit_balance REAL DEFAULT 0.0,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Invoices table
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT UNIQUE NOT NULL,
      invoice_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT,
      customer_gstin TEXT,
      customer_state_code TEXT DEFAULT '23',
      cashier_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      cashier_name TEXT NOT NULL,
      invoice_type TEXT NOT NULL DEFAULT 'RETAIL',
      is_interstate INTEGER DEFAULT 0,
      subtotal REAL NOT NULL,
      discount_total REAL DEFAULT 0.0,
      taxable_amount REAL NOT NULL,
      cgst_amount REAL DEFAULT 0.0,
      sgst_amount REAL DEFAULT 0.0,
      igst_amount REAL DEFAULT 0.0,
      tax_total REAL DEFAULT 0.0,
      round_off REAL DEFAULT 0.0,
      grand_total REAL NOT NULL,
      status TEXT DEFAULT 'COMPLETED',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Invoice items table
    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      design_code TEXT NOT NULL,
      size TEXT NOT NULL,
      color TEXT NOT NULL,
      sku TEXT NOT NULL,
      barcode TEXT NOT NULL,
      hsn_code TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      cost_price REAL NOT NULL,
      discount_amount REAL DEFAULT 0.0,
      taxable_amount REAL NOT NULL,
      gst_rate REAL NOT NULL,
      cgst_rate REAL DEFAULT 0.0,
      cgst_amount REAL DEFAULT 0.0,
      sgst_rate REAL DEFAULT 0.0,
      sgst_amount REAL DEFAULT 0.0,
      igst_rate REAL DEFAULT 0.0,
      igst_amount REAL DEFAULT 0.0,
      total_tax REAL DEFAULT 0.0,
      line_total REAL NOT NULL
    );

    -- Invoice payments table
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      payment_mode TEXT NOT NULL,
      amount REAL NOT NULL,
      tendered_amount REAL DEFAULT 0.0,
      change_returned REAL DEFAULT 0.0,
      reference_no TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Sales Returns table
    CREATE TABLE IF NOT EXISTS returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      return_number TEXT UNIQUE NOT NULL,
      original_invoice_id INTEGER NOT NULL REFERENCES invoices(id),
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      return_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      reason TEXT NOT NULL,
      total_refund_amount REAL NOT NULL,
      refund_mode TEXT NOT NULL,
      processed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Return items table
    CREATE TABLE IF NOT EXISTS return_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      return_id INTEGER NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
      original_item_id INTEGER REFERENCES invoice_items(id) ON DELETE SET NULL,
      variant_id INTEGER NOT NULL REFERENCES product_variants(id),
      quantity INTEGER NOT NULL,
      refund_unit_price REAL NOT NULL,
      restock_condition TEXT NOT NULL CHECK(restock_condition IN ('SALEABLE', 'DAMAGED')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Purchases table
    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_number TEXT UNIQUE NOT NULL,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
      supplier_invoice_no TEXT,
      purchase_date DATE NOT NULL,
      subtotal REAL NOT NULL,
      tax_total REAL DEFAULT 0.0,
      freight_charges REAL DEFAULT 0.0,
      grand_total REAL NOT NULL,
      paid_amount REAL DEFAULT 0.0,
      payment_status TEXT DEFAULT 'UNPAID',
      status TEXT DEFAULT 'RECEIVED',
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Purchase items table
    CREATE TABLE IF NOT EXISTS purchase_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES product_variants(id),
      quantity INTEGER NOT NULL,
      unit_cost REAL NOT NULL,
      gst_rate REAL DEFAULT 5.0,
      line_total REAL NOT NULL
    );

    -- Supplier payments table
    CREATE TABLE IF NOT EXISTS supplier_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
      purchase_id INTEGER REFERENCES purchases(id) ON DELETE SET NULL,
      amount REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      payment_date DATE NOT NULL,
      reference_no TEXT,
      notes TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Stock movements (immutable audit ledger)
    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      variant_id INTEGER NOT NULL REFERENCES product_variants(id),
      movement_type TEXT NOT NULL,
      quantity_change INTEGER NOT NULL,
      previous_stock INTEGER NOT NULL,
      new_stock INTEGER NOT NULL,
      reference_id TEXT,
      reason TEXT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Expenses table
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_date DATE NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      description TEXT,
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Cash Taken / Bank Deposit Withdrawals from Physical Drawer
    CREATE TABLE IF NOT EXISTS cash_withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      withdrawal_date DATE NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'Bank Deposit',
      amount REAL NOT NULL,
      destination TEXT,
      notes TEXT,
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Daily cash sessions
    CREATE TABLE IF NOT EXISTS cash_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_date DATE NOT NULL,
      opened_by INTEGER NOT NULL REFERENCES users(id),
      opening_cash REAL NOT NULL,
      opened_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      closed_by INTEGER REFERENCES users(id),
      closing_cash_actual REAL,
      expected_closing_cash REAL,
      variance REAL,
      closed_at DATETIME,
      status TEXT DEFAULT 'OPEN',
      remarks TEXT
    );

    -- Held carts
    CREATE TABLE IF NOT EXISTS held_carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT,
      customer_phone TEXT,
      cart_data TEXT NOT NULL,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Audit logs
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Online storefront customer inquiries (Video call / Showroom visit / Delivery)
    CREATE TABLE IF NOT EXISTS online_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
      product_name TEXT,
      design_code TEXT,
      selected_size TEXT,
      selected_color TEXT,
      price REAL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      city TEXT,
      inquiry_type TEXT NOT NULL DEFAULT 'VIDEO_CALL',
      preferred_date TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'NEW',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Full E-Commerce Online Orders (Domestic + International)
    CREATE TABLE IF NOT EXISTS online_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      shipping_address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT,
      pincode TEXT,
      country TEXT NOT NULL DEFAULT 'India',
      is_international INTEGER DEFAULT 0,
      currency_code TEXT NOT NULL DEFAULT 'INR',
      subtotal_inr REAL NOT NULL,
      discount_inr REAL DEFAULT 0.0,
      coupon_code TEXT,
      shipping_inr REAL DEFAULT 0.0,
      tax_total_inr REAL DEFAULT 0.0,
      grand_total_inr REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'PREPAID',
      paid_amount_inr REAL DEFAULT 0.0,
      balance_due_inr REAL DEFAULT 0.0,
      payment_status TEXT NOT NULL DEFAULT 'PENDING',
      razorpay_order_id TEXT,
      razorpay_payment_id TEXT,
      razorpay_signature TEXT,
      order_status TEXT NOT NULL DEFAULT 'NEW',
      courier_provider TEXT,
      shiprocket_order_id TEXT,
      shiprocket_shipment_id TEXT,
      awb_code TEXT,
      courier_name TEXT,
      tracking_url TEXT,
      label_url TEXT,
      custom_measurements TEXT,
      notes TEXT,
      invoice_id INTEGER REFERENCES invoices(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Online Order Items
    CREATE TABLE IF NOT EXISTS online_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES online_orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      design_code TEXT NOT NULL,
      size TEXT NOT NULL,
      color TEXT NOT NULL,
      hsn_code TEXT DEFAULT '6204',
      gst_rate REAL DEFAULT 5.0,
      quantity INTEGER NOT NULL,
      unit_price_inr REAL NOT NULL,
      line_total_inr REAL NOT NULL,
      custom_size_note TEXT
    );

    -- Discount Coupons
    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      discount_type TEXT NOT NULL CHECK(discount_type IN ('PERCENT', 'FLAT')),
      discount_value REAL NOT NULL,
      min_order_inr REAL DEFAULT 0.0,
      max_discount_inr REAL,
      is_active INTEGER DEFAULT 1,
      expires_at DATE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- CRM Customer Interaction Timeline & Follow-ups
    CREATE TABLE IF NOT EXISTS customer_interactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      user_name TEXT,
      channel TEXT NOT NULL DEFAULT 'WHATSAPP',
      summary TEXT NOT NULL,
      next_followup_date DATE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Verified Product Reviews & Ratings
    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      reviewer_name TEXT NOT NULL,
      reviewer_city TEXT,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      title TEXT,
      comment TEXT NOT NULL,
      photo_url TEXT,
      is_verified_purchase INTEGER DEFAULT 0,
      is_approved INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Customer Saved Addresses (India & International)
    CREATE TABLE IF NOT EXISTS customer_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      label TEXT DEFAULT 'Home',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address_line TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT,
      pincode TEXT,
      country TEXT NOT NULL DEFAULT 'India',
      is_default INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Database-Synced Wishlists
    CREATE TABLE IF NOT EXISTS wishlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(customer_id, product_id)
    );

    -- Newsletter & Launch Alert Subscribers
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact TEXT UNIQUE NOT NULL,
      source TEXT DEFAULT 'FOOTER',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Safe schema migrations for existing databases
  const ensureColumn = async (table: string, column: string, definition: string) => {
    const cols = await queryAll<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column)) {
      await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };

  await ensureColumn('products', 'show_online', 'INTEGER DEFAULT 0');
  await ensureColumn('products', 'is_featured', 'INTEGER DEFAULT 0');
  await ensureColumn('products', 'online_price', 'REAL');
  await ensureColumn('products', 'gallery_images', 'TEXT');
  await ensureColumn('products', 'video_url', 'TEXT');
  await ensureColumn('products', 'alteration_note', 'TEXT');
  await ensureColumn('products', 'occasion', 'TEXT');
  await ensureColumn('products', 'pattern_print', 'TEXT');
  await ensureColumn('products', 'sleeve_length', 'TEXT');
  await ensureColumn('products', 'neck_style', 'TEXT');
  await ensureColumn('products', 'badge_type', "TEXT DEFAULT 'NEW_ARRIVAL'");
  await ensureColumn('products', 'weight_kg', 'REAL DEFAULT 1.2');
  await ensureColumn('products', 'rating_avg', 'REAL DEFAULT 4.9');
  await ensureColumn('products', 'review_count', 'INTEGER DEFAULT 1');
  await ensureColumn('products', 'seo_title', 'TEXT');
  await ensureColumn('products', 'seo_description', 'TEXT');
  await ensureColumn('products', 'seo_keywords', 'TEXT');

  await ensureColumn('product_variants', 'reserved_quantity', 'INTEGER DEFAULT 0');

  await ensureColumn('customers', 'tags', 'TEXT');
  await ensureColumn('customers', 'wedding_date', 'DATE');
  await ensureColumn('customers', 'measurements_json', 'TEXT');
  await ensureColumn('customers', 'source', "TEXT DEFAULT 'POS'");
  await ensureColumn('customers', 'country', "TEXT DEFAULT 'India'");
  await ensureColumn('customers', 'last_contacted_at', 'DATETIME');
  await ensureColumn('customers', 'welcome_email_sent', 'INTEGER DEFAULT 0');

  await ensureColumn('store_settings', 'whatsapp_number', "TEXT DEFAULT '7441114154'");
  await ensureColumn('store_settings', 'meta_pixel_id', 'TEXT');
  await ensureColumn('store_settings', 'hero_title', "TEXT DEFAULT 'Partywear & Bridal Couture'");
  await ensureColumn('store_settings', 'hero_subtitle', "TEXT DEFAULT 'Handcrafted Lehengas, Designer Anarkalis & Festive Gowns starting ₹4,999 — Live Video Call & Showroom Visits in Jabalpur'");
  await ensureColumn('store_settings', 'hero_banner_url', 'TEXT');
  await ensureColumn('store_settings', 'google_maps_url', "TEXT DEFAULT 'https://maps.app.goo.gl/qKH6fthpK8MaMdXZ6'");

  // Payment Gateway, Shiprocket, Cloudinary & International Config
  await ensureColumn('store_settings', 'cloudinary_cloud_name', 'TEXT');
  await ensureColumn('store_settings', 'cloudinary_upload_preset', 'TEXT');
  await ensureColumn('store_settings', 'razorpay_key_id', 'TEXT');
  await ensureColumn('store_settings', 'razorpay_key_secret', 'TEXT');
  await ensureColumn('store_settings', 'razorpay_webhook_secret', 'TEXT');
  await ensureColumn('store_settings', 'razorpay_multi_currency', 'INTEGER DEFAULT 1');
  await ensureColumn('store_settings', 'enable_partial_cod', 'INTEGER DEFAULT 1');
  await ensureColumn('store_settings', 'token_advance_amount', 'REAL DEFAULT 1000.0');
  await ensureColumn('store_settings', 'enable_full_cod', 'INTEGER DEFAULT 0');
  await ensureColumn('store_settings', 'domestic_shipping_inr', 'REAL DEFAULT 0.0');
  await ensureColumn('store_settings', 'shiprocket_email', 'TEXT');
  await ensureColumn('store_settings', 'shiprocket_password', 'TEXT');
  await ensureColumn('store_settings', 'pickup_pincode', "TEXT DEFAULT '482001'");
  await ensureColumn('store_settings', 'pickup_location_name', "TEXT DEFAULT 'work'");
  await ensureColumn('store_settings', 'iec_code', 'TEXT');
  await ensureColumn('store_settings', 'gst_lut_number', 'TEXT');
  await ensureColumn('store_settings', 'enable_international', 'INTEGER DEFAULT 1');
  await ensureColumn('store_settings', 'intl_shipping_flat_inr', 'REAL DEFAULT 2800.0');
  await ensureColumn('store_settings', 'intl_free_above_inr', 'REAL DEFAULT 25000.0');
  await ensureColumn('store_settings', 'usd_rate', 'REAL DEFAULT 84.5');
  await ensureColumn('store_settings', 'cad_rate', 'REAL DEFAULT 61.5');
  await ensureColumn('store_settings', 'gbp_rate', 'REAL DEFAULT 107.0');
  await ensureColumn('store_settings', 'eur_rate', 'REAL DEFAULT 91.5');
  await ensureColumn('store_settings', 'aed_rate', 'REAL DEFAULT 23.0');
  await ensureColumn('store_settings', 'exchange_rates_json', 'TEXT');
  await ensureColumn('store_settings', 'exchange_rates_updated_at', 'TEXT');

  await run(
    "UPDATE store_settings SET whatsapp_number = '7441114154' WHERE id = 1 AND (whatsapp_number IS NULL OR TRIM(whatsapp_number) = '')"
  );

  // Performance Indexes for fast E-Commerce & CRM queries
  await exec(`
    CREATE INDEX IF NOT EXISTS idx_products_online ON products(is_active, show_online);
    CREATE INDEX IF NOT EXISTS idx_products_design_code ON products(design_code);
    CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
    CREATE INDEX IF NOT EXISTS idx_online_orders_number ON online_orders(order_number);
    CREATE INDEX IF NOT EXISTS idx_online_orders_customer ON online_orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_product ON product_reviews(product_id, is_approved);
  `);

  // Insert default categories if not already present
  const catCount = await queryOne<{ count: number }>('SELECT COUNT(*) as count FROM categories');
  if (!catCount || catCount.count === 0) {
    const defaultCats = [
      ['Kurtis', 'Everyday, cotton, printed, and festive casual kurtis'],
      ['Kurta Sets', 'Coordinated kurti with pant/palazzo and dupatta'],
      ['Anarkali Suits', 'Floor-length and flared heavy festive Anarkalis'],
      ['Unstitched Suit', 'Unstitched suit pieces, fabric sets, and dress materials'],
      ['Sarees', 'Banarasi, Chanderi, Kanjivaram, Georgette, Silk sarees'],
      ['Lehengas', 'Bridal, party wear, and sangeet designer lehengas'],
      ['Dupattas', 'Banarasi, Chiffon, Bandhani, and Organza dupattas'],
      ['Co-ord Sets', 'Modern fusion ethnic two-piece sets'],
      ['Dress Materials', 'Unstitched suit material sets with dupatta'],
      ['Accessories', 'Potli bags, stoles, and ethnic accessories'],
      ['Other', 'Miscellaneous garments and alterations']
    ];
    for (const [name, desc] of defaultCats) {
      await run('INSERT INTO categories (name, description) VALUES (?, ?)', [name, desc]);
    }
  } else {
    // Ensure Unstitched Suit exists even if categories already seeded
    const unstitched = await queryOne<{ id: number }>(
      "SELECT id FROM categories WHERE LOWER(name) IN ('unstitched suit', 'unstitched suits')"
    );
    if (!unstitched) {
      await run('INSERT INTO categories (name, description) VALUES (?, ?)', [
        'Unstitched Suit',
        'Unstitched suit pieces, fabric sets, and dress materials'
      ]);
    }
  }
}
