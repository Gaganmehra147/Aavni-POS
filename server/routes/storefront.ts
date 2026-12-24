import { Router, Request, Response } from 'express';
import { queryAll, queryOne, run, withTransaction } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { finalizeOnlineOrderInTx } from '../services/orderHelper';
import { sendOrderEmailById, OrderEmailStage } from '../services/emailService';
import { buildEffectiveRates, syncLiveExchangeRates } from '../services/currencyService';
import { generateGoogleMerchantFeedXml, resolveSiteBaseUrl } from '../services/seoService';

const router = Router();

function parseGallery(raw: any, fallbackImage?: string | null): string[] {
  let list: string[] = [];
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed.filter((u) => typeof u === 'string' && u.trim().length > 0);
      }
    } catch {
      // ignore invalid json
    }
  } else if (Array.isArray(raw)) {
    list = raw.filter((u) => typeof u === 'string' && u.trim().length > 0);
  }
  if (list.length === 0 && fallbackImage && fallbackImage.trim()) {
    list = [fallbackImage.trim()];
  }
  return list;
}

// 1. Public Storefront Config (NEVER exposes razorpay_key_secret, shiprocket_password, bank details, or users)
router.get('/config', async (_req: Request, res: Response) => {
  try {
    await syncLiveExchangeRates(false);
    const s = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    const fx = buildEffectiveRates(s);
    res.json({
      config: {
        brand_name: s?.brand_name || 'AAVNI ETHNICWEAR',
        tagline: s?.tagline || 'Ethnic Wear For Every You',
        address: s?.address || '1673, Sadashiv Niwas, Near Khatushyam Mandir, Gorakhpur Road, Jabalpur, Madhya Pradesh - 482001',
        city: s?.city || 'Jabalpur',
        state: s?.state || 'Madhya Pradesh',
        phone: s?.phone || '9516332354',
        whatsapp_number: (s?.whatsapp_number || '7441114154').replace(/\D/g, ''),
        email: s?.email || 'aavni.ethnicwear@gmail.com',
        logo_url: s?.logo_url || '/aavni-logo.png',
        meta_pixel_id: s?.meta_pixel_id || '',
        hero_title: s?.hero_title || 'Partywear & Bridal Couture',
        hero_subtitle:
          s?.hero_subtitle ||
          'Handcrafted Lehengas, Designer Anarkalis & Festive Gowns starting ₹4,999 — Live Video Call & Showroom Visits in Jabalpur',
        hero_banner_url: s?.hero_banner_url || '',
        google_maps_url:
          s?.google_maps_url ||
          'https://maps.app.goo.gl/qKH6fthpK8MaMdXZ6',
        return_policy: s?.return_policy || '',
        // Safe public e-commerce flags
        razorpay_enabled: Boolean(
          (s?.razorpay_key_id || process.env.RAZORPAY_KEY_ID) &&
            (s?.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET)
        ),
        razorpay_key_id: s?.razorpay_key_id || process.env.RAZORPAY_KEY_ID || '',
        razorpay_multi_currency: Boolean(s?.razorpay_multi_currency),
        enable_partial_cod: s?.enable_partial_cod !== 0,
        token_advance_amount: Number(s?.token_advance_amount) || 1000,
        enable_full_cod: Boolean(s?.enable_full_cod),
        domestic_shipping_inr: Number(s?.domestic_shipping_inr) || 0,
        enable_international: s?.enable_international !== 0,
        intl_shipping_flat_inr: Number(s?.intl_shipping_flat_inr) || 2800,
        intl_free_above_inr: Number(s?.intl_free_above_inr) || 25000,
        usd_rate: fx.rates.USD || Number(s?.usd_rate) || 84.5,
        cad_rate: fx.rates.CAD || Number(s?.cad_rate) || 61.5,
        gbp_rate: fx.rates.GBP || Number(s?.gbp_rate) || 107,
        eur_rate: fx.rates.EUR || Number(s?.eur_rate) || 91.5,
        aed_rate: fx.rates.AED || Number(s?.aed_rate) || 23,
        currency_rates: fx.rates,
        exchange_rates_updated_at: fx.updatedAt
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Public Storefront Products (Only active & show_online = 1; purchase_cost & supplier hidden)
router.get('/products', async (req: Request, res: Response) => {
  try {
    const { category, search, item, badge } = req.query;

    let sql = `
      SELECT
        p.id, p.name, p.category_id, c.name as category_name,
        p.brand, p.design_code, p.description, p.fabric,
        p.hsn_code, p.gst_rate, p.image_url, p.gallery_images, p.video_url,
        p.alteration_note, p.is_featured, p.online_price,
        p.occasion, p.pattern_print, p.sleeve_length, p.neck_style,
        p.seo_title, p.seo_description, p.seo_keywords,
        COALESCE(p.badge_type, 'NEW_ARRIVAL') as badge_type,
        COALESCE(p.weight_kg, 1.2) as weight_kg,
        COALESCE(p.rating_avg, 4.9) as rating_avg,
        COALESCE(p.review_count, 1) as review_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1 AND p.show_online = 1
    `;
    const params: any[] = [];

    if (category) {
      sql += ' AND p.category_id = ?';
      params.push(category);
    }
    if (item && String(item).trim()) {
      sql += ' AND UPPER(p.design_code) = ?';
      params.push(String(item).trim().toUpperCase());
    }
    if (badge && String(badge).trim()) {
      sql += ' AND p.badge_type = ?';
      params.push(String(badge).trim().toUpperCase());
    }
    if (search && String(search).trim()) {
      sql += ' AND (p.name LIKE ? OR p.design_code LIKE ? OR p.fabric LIKE ? OR c.name LIKE ? OR p.occasion LIKE ?)';
      const term = `%${String(search).trim()}%`;
      params.push(term, term, term, term, term);
    }

    sql += ' ORDER BY p.is_featured DESC, p.id DESC';

    const products = await queryAll<any>(sql, params);

    const variants = await queryAll<any>(`
      SELECT
        v.id, v.product_id, v.size, v.color, v.selling_price, v.mrp,
        v.stock_quantity, COALESCE(v.reserved_quantity, 0) as reserved_quantity
      FROM product_variants v
      JOIN products p ON v.product_id = p.id
      WHERE v.is_active = 1 AND p.is_active = 1 AND p.show_online = 1
      ORDER BY v.id ASC
    `);

    const variantMap: Record<number, any[]> = {};
    for (const v of variants) {
      if (!variantMap[v.product_id]) variantMap[v.product_id] = [];
      const available = Math.max(0, (Number(v.stock_quantity) || 0) - (Number(v.reserved_quantity) || 0));
      variantMap[v.product_id].push({
        ...v,
        available_quantity: available
      });
    }

    const formatted = products.map((p) => {
      const pVariants = variantMap[p.id] || [];
      const gallery = parseGallery(p.gallery_images, p.image_url);
      const prices = pVariants.map((v) => Number(p.online_price || v.selling_price) || 0).filter((n) => n > 0);
      const mrps = pVariants.map((v) => Number(v.mrp) || 0).filter((n) => n > 0);
      const totalStock = pVariants.reduce((sum, v) => sum + (Number(v.available_quantity) || 0), 0);

      return {
        ...p,
        gallery_images: gallery,
        primary_image: gallery[0] || '',
        min_price: prices.length > 0 ? Math.min(...prices) : Number(p.online_price) || 0,
        max_price: prices.length > 0 ? Math.max(...prices) : Number(p.online_price) || 0,
        max_mrp: mrps.length > 0 ? Math.max(...mrps) : 0,
        total_stock: totalStock,
        sizes: Array.from(new Set(pVariants.map((v) => v.size))),
        colors: Array.from(new Set(pVariants.map((v) => v.color))),
        variants: pVariants.map((v) => ({
          ...v,
          stock_quantity: v.available_quantity,
          selling_price: Number(p.online_price || v.selling_price)
        }))
      };
    });

    const categories = await queryAll<any>(`
      SELECT DISTINCT c.id, c.name
      FROM categories c
      JOIN products p ON p.category_id = c.id
      WHERE p.is_active = 1 AND p.show_online = 1
      ORDER BY c.name ASC
    `);

    res.json({ products: formatted, categories });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Public Coupon Validation
router.post('/coupons/validate', async (req: Request, res: Response) => {
  try {
    const { code, subtotal_inr = 0 } = req.body;
    if (!code || !String(code).trim()) {
      return res.status(400).json({ error: 'Enter a promo code' });
    }
    const cleanCode = String(code).trim().toUpperCase();
    const coupon = await queryOne<any>(
      `SELECT * FROM coupons
       WHERE UPPER(code) = ? AND is_active = 1
         AND (expires_at IS NULL OR date(expires_at) >= date('now', 'localtime'))`,
      [cleanCode]
    );
    if (!coupon) {
      return res.status(404).json({ error: 'Invalid or expired promo code' });
    }

    const sub = Number(subtotal_inr) || 0;
    if (sub < (Number(coupon.min_order_inr) || 0)) {
      return res.status(400).json({
        error: `Minimum order of ₹${coupon.min_order_inr} required for code ${coupon.code}`
      });
    }

    let discount =
      coupon.discount_type === 'PERCENT'
        ? (sub * Number(coupon.discount_value)) / 100
        : Number(coupon.discount_value);
    if (coupon.max_discount_inr) {
      discount = Math.min(discount, Number(coupon.max_discount_inr));
    }
    discount = Math.min(sub, Math.round(discount));

    res.json({
      valid: true,
      code: coupon.code,
      discount_inr: discount,
      message: `Promo code ${coupon.code} applied (-₹${discount})`
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Public Customer Order Tracking (/track-order)
router.get('/orders/track', async (req: Request, res: Response) => {
  try {
    const orderNumber = String(req.query.order_number || '').trim().toUpperCase();
    const phoneDigits = String(req.query.phone || '').replace(/\D/g, '');
    if (!orderNumber || phoneDigits.length < 4) {
      return res.status(400).json({ error: 'Order number and phone number are required' });
    }

    const order = await queryOne<any>(
      'SELECT * FROM online_orders WHERE UPPER(order_number) = ? LIMIT 1',
      [orderNumber]
    );
    if (!order || !String(order.customer_phone).endsWith(phoneDigits.slice(-4))) {
      return res.status(404).json({ error: 'No matching order found. Please check your Order Number and Mobile.' });
    }

    const items = await queryAll(
      'SELECT product_name, design_code, size, color, quantity, unit_price_inr, line_total_inr FROM online_order_items WHERE order_id = ?',
      [order.id]
    );

    res.json({
      order: {
        order_number: order.order_number,
        customer_name: order.customer_name,
        city: order.city,
        state: order.state,
        country: order.country,
        is_international: order.is_international,
        grand_total_inr: order.grand_total_inr,
        paid_amount_inr: order.paid_amount_inr,
        balance_due_inr: order.balance_due_inr,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        order_status: order.order_status,
        courier_name: order.courier_name,
        awb_code: order.awb_code,
        tracking_url: order.tracking_url,
        created_at: order.created_at,
        items
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Public Customer Inquiry / Video Call / Showroom Visit Booking
router.post('/inquiries', async (req: Request, res: Response) => {
  try {
    const {
      product_id,
      variant_id,
      product_name,
      design_code,
      selected_size,
      selected_color,
      price,
      customer_name,
      customer_phone,
      city,
      inquiry_type = 'VIDEO_CALL',
      preferred_date,
      notes
    } = req.body;

    if (!customer_name || !String(customer_name).trim()) {
      return res.status(400).json({ error: 'Please enter your name' });
    }
    const cleanPhone = String(customer_phone || '').replace(/\D/g, '');
    if (cleanPhone.length < 7) {
      return res.status(400).json({ error: 'Please enter a valid mobile / WhatsApp number' });
    }

    const allowedTypes = ['VIDEO_CALL', 'SHOWROOM_VISIT', 'HOME_DELIVERY'];
    const finalType = allowedTypes.includes(inquiry_type) ? inquiry_type : 'VIDEO_CALL';

    const info = await run(
      `INSERT INTO online_inquiries (
        product_id, variant_id, product_name, design_code, selected_size, selected_color,
        price, customer_name, customer_phone, city, inquiry_type, preferred_date, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW')`,
      [
        product_id || null,
        variant_id || null,
        product_name || null,
        design_code || null,
        selected_size || null,
        selected_color || null,
        price ? Number(price) : null,
        String(customer_name).trim(),
        cleanPhone.length > 10 && cleanPhone.startsWith('91') ? cleanPhone.slice(2) : cleanPhone,
        city ? String(city).trim() : null,
        finalType,
        preferred_date || null,
        notes ? String(notes).trim() : null
      ]
    );

    res.status(201).json({
      id: info.lastInsertRowid,
      message: 'Your request has been received! Our stylist will contact you shortly.'
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Protected Staff: List Online Inquiries
router.get('/inquiries', requireAuth, async (req: Request, res: Response) => {
  try {
    const { status } = req.query;
    let sql = 'SELECT * FROM online_inquiries';
    const params: any[] = [];
    if (status && status !== 'ALL') {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY id DESC LIMIT 200';

    const inquiries = await queryAll(sql, params);
    const newCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM online_inquiries WHERE status = 'NEW'"
    );

    res.json({ inquiries, newCount: newCountRow?.count || 0 });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/inquiries/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid inquiry ID' });

    const { status, notes } = req.body;
    const allowedStatuses = ['NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'];
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const existing = await queryOne<any>('SELECT * FROM online_inquiries WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Inquiry not found' });

    await run('UPDATE online_inquiries SET status = ?, notes = ? WHERE id = ?', [
      status || existing.status,
      notes !== undefined ? notes : existing.notes,
      id
    ]);

    res.json({ message: 'Inquiry updated successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 7. Protected Staff: List All Online Orders
router.get('/orders', requireAuth, async (req: Request, res: Response) => {
  try {
    const { status, search } = req.query;
    let sql = 'SELECT * FROM online_orders WHERE 1=1';
    const params: any[] = [];

    if (status && status !== 'ALL') {
      sql += ' AND order_status = ?';
      params.push(String(status));
    }
    if (search && String(search).trim()) {
      sql += ' AND (order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR awb_code LIKE ?)';
      const term = `%${String(search).trim()}%`;
      params.push(term, term, term, term);
    }
    sql += ' ORDER BY id DESC LIMIT 200';

    const orders = await queryAll<any>(sql, params);
    const allItems = await queryAll<any>('SELECT * FROM online_order_items ORDER BY id ASC');
    const itemMap: Record<number, any[]> = {};
    for (const it of allItems) {
      if (!itemMap[it.order_id]) itemMap[it.order_id] = [];
      itemMap[it.order_id].push(it);
    }

    const newCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM online_orders WHERE order_status IN ('NEW', 'CONFIRMED')"
    );

    res.json({
      orders: orders.map((o) => ({ ...o, items: itemMap[o.id] || [] })),
      activeCount: newCountRow?.count || 0
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 8. Protected Staff: Update Online Order Status / Mark Balance Collected / Generate Invoice
router.patch('/orders/:id', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const { order_status, payment_status, notes, generate_invoice } = req.body;

    const existing = await queryOne<any>('SELECT * FROM online_orders WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Order not found' });

    const result = await withTransaction(async (tx) => {
      let paid = Number(existing.paid_amount_inr) || 0;
      let due = Number(existing.balance_due_inr) || 0;
      let payStat = payment_status || existing.payment_status;

      if (payStat === 'PAID' && due > 0) {
        paid = Number(existing.grand_total_inr);
        due = 0;
      }

      await tx.execute({
        sql: `UPDATE online_orders SET
                order_status = COALESCE(?, order_status),
                payment_status = ?,
                paid_amount_inr = ?,
                balance_due_inr = ?,
                notes = COALESCE(?, notes)
              WHERE id = ?`,
        args: [order_status || null, payStat, paid, due, notes !== undefined ? notes : null, id]
      });

      let invoiceInfo: any = null;
      if ((generate_invoice || order_status === 'CONFIRMED' || order_status === 'PACKED') && !existing.invoice_id) {
        invoiceInfo = await finalizeOnlineOrderInTx(tx, id, { paidAmountInr: paid });
      }

      return { invoiceInfo };
    });

    const effectiveStatus = order_status || existing.order_status;
    let emailSent = false;
    const emailStages: OrderEmailStage[] = ['CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'];
    if (
      order_status &&
      order_status !== existing.order_status &&
      (emailStages as string[]).includes(effectiveStatus)
    ) {
      const mailRes = await sendOrderEmailById(id, effectiveStatus as OrderEmailStage);
      emailSent = mailRes.sent;
    }

    res.json({ message: 'Order updated successfully', ...result, emailSent });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 9. Protected Staff: Hold / Reserve Piece for Customer
router.post('/variants/:id/reserve', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const delta = parseInt(String(req.body.delta || 1), 10);
    const v = await queryOne<any>('SELECT stock_quantity, COALESCE(reserved_quantity, 0) as reserved_quantity FROM product_variants WHERE id = ?', [id]);
    if (!v) return res.status(404).json({ error: 'Variant not found' });

    const nextReserved = Math.max(0, Math.min(Number(v.stock_quantity), Number(v.reserved_quantity) + delta));
    await run('UPDATE product_variants SET reserved_quantity = ? WHERE id = ?', [nextReserved, id]);
    res.json({ reserved_quantity: nextReserved, message: `Reserved count updated to ${nextReserved}` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 10. Public Product Reviews & Ratings
router.get('/products/:code/reviews', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code).trim().toUpperCase();
    const product = await queryOne<any>(
      'SELECT id, rating_avg, review_count FROM products WHERE UPPER(design_code) = ? AND is_active = 1 LIMIT 1',
      [code]
    );
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const reviews = await queryAll<any>(
      'SELECT * FROM product_reviews WHERE product_id = ? AND is_approved = 1 ORDER BY id DESC',
      [product.id]
    );

    const breakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const star = Math.min(5, Math.max(1, Number(r.rating) || 5));
      breakdown[star]++;
    }

    res.json({
      reviews,
      ratingAvg: reviews.length > 0
        ? Number((reviews.reduce((s, r) => s + Number(r.rating), 0) / reviews.length).toFixed(1))
        : Number(product.rating_avg || 4.9),
      reviewCount: reviews.length,
      breakdown
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/products/:code/reviews', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code).trim().toUpperCase();
    const { reviewer_name, reviewer_city, rating = 5, title, comment, phone } = req.body;
    if (!reviewer_name || !comment || !String(comment).trim()) {
      return res.status(400).json({ error: 'Your name and review comment are required' });
    }
    const product = await queryOne<any>(
      'SELECT id FROM products WHERE UPPER(design_code) = ? AND is_active = 1 LIMIT 1',
      [code]
    );
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const cleanRating = Math.min(5, Math.max(1, parseInt(String(rating), 10) || 5));
    let customerId: number | null = null;
    let isVerified = 0;

    if (phone) {
      const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
      if (cleanPhone.length >= 7) {
        const cust = await queryOne<any>('SELECT id FROM customers WHERE phone = ?', [cleanPhone]);
        if (cust) {
          customerId = cust.id;
          const bought = await queryOne<any>(
            `SELECT oi.id FROM online_order_items oi
             JOIN online_orders o ON oi.order_id = o.id
             WHERE o.customer_id = ? AND oi.product_id = ? LIMIT 1`,
            [cust.id, product.id]
          );
          if (bought) isVerified = 1;
        }
      }
    }

    await run(
      `INSERT INTO product_reviews (product_id, customer_id, reviewer_name, reviewer_city, rating, title, comment, is_verified_purchase, is_approved)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        product.id,
        customerId,
        String(reviewer_name).trim(),
        reviewer_city ? String(reviewer_city).trim() : null,
        cleanRating,
        title ? String(title).trim() : null,
        String(comment).trim(),
        isVerified
      ]
    );

    const stats = await queryOne<{ avg_r: number; cnt: number }>(
      'SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM product_reviews WHERE product_id = ? AND is_approved = 1',
      [product.id]
    );
    if (stats) {
      await run('UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?', [
        Number((stats.avg_r || 5).toFixed(1)),
        stats.cnt || 1,
        product.id
      ]);
    }

    res.status(201).json({ message: 'Thank you! Your review has been published.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 11. Public Newsletter / Launch Alert Subscribe
router.post('/newsletter', async (req: Request, res: Response) => {
  try {
    const contact = String(req.body.contact || '').trim();
    if (!contact || contact.length < 5) {
      return res.status(400).json({ error: 'Please enter a valid email or WhatsApp number' });
    }
    await run('INSERT OR IGNORE INTO newsletter_subscribers (contact, source) VALUES (?, ?)', [
      contact,
      req.body.source || 'FOOTER'
    ]);
    res.status(201).json({ message: 'Subscribed! You will receive exclusive launch alerts & festive previews.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 12. Admin: Reviews & Subscribers Management
router.get('/reviews', requireAuth, async (_req: Request, res: Response) => {
  try {
    const reviews = await queryAll(
      `SELECT r.*, p.name as product_name, p.design_code
       FROM product_reviews r
       JOIN products p ON r.product_id = p.id
       ORDER BY r.id DESC LIMIT 200`
    );
    res.json({ reviews });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/reviews/:id', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const isApproved = req.body.is_approved ? 1 : 0;
    await run('UPDATE product_reviews SET is_approved = ? WHERE id = ?', [isApproved, id]);
    res.json({ message: 'Review status updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/subscribers', requireAuth, async (_req: Request, res: Response) => {
  try {
    const subscribers = await queryAll('SELECT * FROM newsletter_subscribers ORDER BY id DESC LIMIT 500');
    res.json({ subscribers });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Google Merchant Center / Shopping XML Product Feed
router.get('/google-feed.xml', async (req: Request, res: Response) => {
  try {
    const xml = await generateGoogleMerchantFeedXml(resolveSiteBaseUrl(req));
    res.type('application/xml').send(xml);
  } catch (error: any) {
    res.status(500).type('text/plain').send('Failed to generate product feed');
  }
});

export default router;
