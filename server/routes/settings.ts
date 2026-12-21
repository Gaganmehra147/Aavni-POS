import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { queryAll, queryOne, run, dbPath } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { seedDemoData, clearDemoData } from '../seed';
import { buildEffectiveRates, syncLiveExchangeRates } from '../services/currencyService';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'aavni_ethnicwear_jabalpur_secret_2026';

// Get Store Settings (Masks payment/shipping secrets unless authenticated as admin)
router.get('/', async (req: Request, res: Response) => {
  try {
    const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    let isAdmin = false;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET) as any;
        isAdmin = decoded?.role === 'admin';
      } catch {
        isAdmin = false;
      }
    }

    if (settings && !isAdmin) {
      const { razorpay_key_secret, razorpay_webhook_secret, shiprocket_password, ...safeSettings } = settings;
      const fx = buildEffectiveRates(settings);
      return res.json({ settings: { ...safeSettings, currency_rates: fx.rates } });
    }

    const fx = buildEffectiveRates(settings);
    res.json({ settings: settings ? { ...settings, currency_rates: fx.rates } : settings });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update Store Settings
router.put('/', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const {
      brand_name,
      legal_name,
      address,
      city,
      state,
      state_code,
      pincode,
      phone,
      email,
      gstin,
      is_gst_registered,
      gst_type,
      invoice_prefix,
      invoice_next_seq,
      return_policy,
      bank_name,
      bank_account,
      bank_ifsc,
      upi_id,
      default_print_format,
      tax_calculation_mode,
      allow_negative_stock,
      tagline,
      whatsapp_number,
      meta_pixel_id,
      hero_title,
      hero_subtitle,
      hero_banner_url,
      google_maps_url,
      cloudinary_cloud_name,
      cloudinary_upload_preset,
      razorpay_key_id,
      razorpay_key_secret,
      razorpay_webhook_secret,
      razorpay_multi_currency,
      enable_partial_cod,
      token_advance_amount,
      enable_full_cod,
      domestic_shipping_inr,
      shiprocket_email,
      shiprocket_password,
      pickup_pincode,
      pickup_location_name,
      iec_code,
      gst_lut_number,
      enable_international,
      intl_shipping_flat_inr,
      intl_free_above_inr,
      usd_rate,
      cad_rate,
      gbp_rate,
      eur_rate,
      aed_rate
    } = req.body;

    let cleanGstin = (gstin || '').trim().toUpperCase();
    let isRegistered = is_gst_registered ? 1 : 0;
    if (cleanGstin) {
      if (cleanGstin.length !== 15) {
        return res.status(400).json({ error: 'Indian GSTIN must be exactly 15 alphanumeric characters' });
      }
      isRegistered = 1;
    }

    await run(`
      UPDATE store_settings SET
        brand_name = ?,
        legal_name = ?,
        address = ?,
        city = ?,
        state = ?,
        state_code = ?,
        pincode = ?,
        phone = ?,
        email = ?,
        gstin = ?,
        is_gst_registered = ?,
        gst_type = ?,
        invoice_prefix = ?,
        invoice_next_seq = ?,
        return_policy = ?,
        bank_name = ?,
        bank_account = ?,
        bank_ifsc = ?,
        upi_id = ?,
        default_print_format = ?,
        tax_calculation_mode = ?,
        allow_negative_stock = ?,
        tagline = ?,
        whatsapp_number = ?,
        meta_pixel_id = ?,
        hero_title = ?,
        hero_subtitle = ?,
        hero_banner_url = ?,
        google_maps_url = ?,
        cloudinary_cloud_name = ?,
        cloudinary_upload_preset = ?,
        razorpay_key_id = ?,
        razorpay_key_secret = COALESCE(NULLIF(?, ''), razorpay_key_secret),
        razorpay_webhook_secret = COALESCE(NULLIF(?, ''), razorpay_webhook_secret),
        razorpay_multi_currency = ?,
        enable_partial_cod = ?,
        token_advance_amount = ?,
        enable_full_cod = ?,
        domestic_shipping_inr = ?,
        shiprocket_email = ?,
        shiprocket_password = COALESCE(NULLIF(?, ''), shiprocket_password),
        pickup_pincode = ?,
        pickup_location_name = ?,
        iec_code = ?,
        gst_lut_number = ?,
        enable_international = ?,
        intl_shipping_flat_inr = ?,
        intl_free_above_inr = ?,
        usd_rate = ?,
        cad_rate = ?,
        gbp_rate = ?,
        eur_rate = ?,
        aed_rate = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = 1
    `, [
      brand_name || 'AAVNI ETHNICWEAR',
      legal_name || 'Aavni Ethnicwear Retail',
      address || '1673, Sadashiv Niwas, Near Khatushyam Mandir, Gorakhpur Road, Jabalpur, Madhya Pradesh - 482001',
      city || 'Jabalpur',
      state || 'Madhya Pradesh',
      state_code || '23',
      pincode || '482001',
      phone || '9516332354',
      email || 'aavni.ethnicwear@gmail.com',
      cleanGstin,
      isRegistered,
      gst_type || (cleanGstin ? 'regular' : 'none'),
      invoice_prefix || 'AE/24-25/',
      parseInt(invoice_next_seq, 10) || 1,
      return_policy || 'Exchange within 7 days with original tag and bill. No cash refunds.',
      bank_name || 'State Bank of India',
      bank_account || '38291048291',
      bank_ifsc || 'SBIN0001234',
      upi_id || '9516331531@upi',
      default_print_format || 'thermal-80',
      tax_calculation_mode || 'exclusive',
      allow_negative_stock ? 1 : 0,
      tagline || 'Ethnic Wear For Every You',
      (whatsapp_number || '7441114154').replace(/\D/g, '') || '7441114154',
      meta_pixel_id ? String(meta_pixel_id).trim() : null,
      hero_title || 'Partywear & Bridal Couture',
      hero_subtitle ||
      'Handcrafted Lehengas, Designer Anarkalis & Festive Gowns starting ₹4,999 — Live Video Call & Showroom Visits in Jabalpur',
      hero_banner_url ? String(hero_banner_url).trim() : null,
      google_maps_url ||
      'https://maps.app.goo.gl/qKH6fthpK8MaMdXZ6',
      cloudinary_cloud_name ? String(cloudinary_cloud_name).trim() : null,
      cloudinary_upload_preset ? String(cloudinary_upload_preset).trim() : null,
      razorpay_key_id ? String(razorpay_key_id).trim() : null,
      razorpay_key_secret ? String(razorpay_key_secret).trim() : '',
      razorpay_webhook_secret ? String(razorpay_webhook_secret).trim() : '',
      razorpay_multi_currency ? 1 : 0,
      enable_partial_cod !== undefined ? (enable_partial_cod ? 1 : 0) : 1,
      Number(token_advance_amount) || 1000,
      enable_full_cod ? 1 : 0,
      Number(domestic_shipping_inr) || 0,
      shiprocket_email ? String(shiprocket_email).trim() : null,
      shiprocket_password ? String(shiprocket_password).trim() : '',
      pickup_pincode ? String(pickup_pincode).trim() : '482001',
      pickup_location_name ? String(pickup_location_name).trim() : 'Primary',
      iec_code ? String(iec_code).trim().toUpperCase() : null,
      gst_lut_number ? String(gst_lut_number).trim().toUpperCase() : null,
      enable_international !== undefined ? (enable_international ? 1 : 0) : 1,
      Number(intl_shipping_flat_inr) || 2800,
      Number(intl_free_above_inr) || 25000,
      Number(usd_rate) || 84.5,
      Number(cad_rate) || 61.5,
      Number(gbp_rate) || 107,
      Number(eur_rate) || 91.5,
      Number(aed_rate) || 23
    ]);

    await run(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'UPDATE_SETTINGS', 'store_settings', '1', 'Store settings updated')`,
      [req.user!.id]
    );

    res.json({ message: 'Store settings updated successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Sync Live World Exchange Rates (140+ currencies relative to INR)
router.post('/sync-rates', requireAuth, requireRole('admin'), async (_req: Request, res: Response) => {
  try {
    const result = await syncLiveExchangeRates(true);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to sync exchange rates' });
  }
});

// Download Database Backup (Direct SQLite binary download)
router.get('/backup/download', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `aavni_backup_${timestamp}.sqlite`;

    res.download(dbPath, filename, async (err) => {
      if (!err) {
        await run(
          `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
           VALUES (?, 'BACKUP_DOWNLOAD', 'database', 'sqlite', 'Database backup downloaded')`,
          [req.user!.id]
        );
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Export JSON Backup of All Tables
router.get('/backup/json', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const backupData = {
      store_settings: await queryAll('SELECT * FROM store_settings'),
      categories: await queryAll('SELECT * FROM categories'),
      suppliers: await queryAll('SELECT * FROM suppliers'),
      products: await queryAll('SELECT * FROM products'),
      product_variants: await queryAll('SELECT * FROM product_variants'),
      customers: await queryAll('SELECT * FROM customers'),
      invoices: await queryAll('SELECT * FROM invoices'),
      invoice_items: await queryAll('SELECT * FROM invoice_items'),
      payments: await queryAll('SELECT * FROM payments'),
      returns: await queryAll('SELECT * FROM returns'),
      return_items: await queryAll('SELECT * FROM return_items'),
      purchases: await queryAll('SELECT * FROM purchases'),
      purchase_items: await queryAll('SELECT * FROM purchase_items'),
      stock_movements: await queryAll('SELECT * FROM stock_movements'),
      expenses: await queryAll('SELECT * FROM expenses'),
      exported_at: new Date().toISOString()
    };

    res.setHeader('Content-Disposition', `attachment; filename=aavni_data_${Date.now()}.json`);
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify(backupData, null, 2));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Seed Demo Data
router.post('/demo-data/seed', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    await seedDemoData();
    res.json({ message: 'Demo data loaded successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Wipe Demo Data
router.post('/demo-data/clear', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    await clearDemoData();
    res.json({ message: 'Demo data cleared successfully. System ready for live production.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
