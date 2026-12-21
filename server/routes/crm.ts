import { Router, Request, Response } from 'express';
import { queryAll, queryOne, run } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { normalizePhone } from '../services/crmSync';
3





const router = Router();

// 1. Unified 360° CRM Customer List (Merges POS Invoices + Online Orders + Website Inquiries)
router.get('/customers', requireAuth, async (req: Request, res: Response) => {
  try {
    const { search, tag, source, followup_due } = req.query;

    let sql = `
      SELECT c.*,
        (SELECT COUNT(*) FROM invoices i WHERE i.customer_id = c.id AND i.status = 'COMPLETED') as total_bills,
        COALESCE((SELECT SUM(i.grand_total) FROM invoices i WHERE i.customer_id = c.id AND i.status = 'COMPLETED'), 0) as total_spent,
        (SELECT COUNT(*) FROM online_orders o WHERE o.customer_id = c.id AND o.order_status != 'CANCELLED') as online_orders_count,
        COALESCE((SELECT SUM(o.grand_total_inr) FROM online_orders o WHERE o.customer_id = c.id AND o.order_status != 'CANCELLED'), 0) as online_spent,
        (SELECT COUNT(*) FROM online_inquiries iq WHERE iq.customer_phone = c.phone) as inquiries_count,
        (SELECT COUNT(*) FROM wishlists w WHERE w.customer_id = c.id) as wishlist_count,
        (SELECT MAX(next_followup_date) FROM customer_interactions ci WHERE ci.customer_id = c.id) as next_followup_date
      FROM customers c
      WHERE 1=1
    `;
    const params: any[] = [];

    if (search && String(search).trim()) {
      sql += ' AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.city LIKE ? OR c.tags LIKE ?)';
      const term = `%${String(search).trim()}%`;
      params.push(term, term, term, term, term);
    }
    if (tag && tag !== 'ALL') {
      sql += ' AND c.tags LIKE ?';
      params.push(`%${String(tag)}%`);
    }
    if (source && source !== 'ALL') {
      sql += ' AND c.source = ?';
      params.push(String(source));
    }

    sql += ' ORDER BY c.id DESC LIMIT 300';

    let customers = await queryAll<any>(sql, params);

    if (followup_due === 'true') {
      const today = new Date().toISOString().split('T')[0];
      customers = customers.filter(
        (c) => c.next_followup_date && String(c.next_followup_date) <= today
      );
    }

    res.json({ customers });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Full 360° Customer Profile Details
router.get('/customers/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid customer ID' });

    const customer = await queryOne<any>('SELECT * FROM customers WHERE id = ?', [id]);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const invoices = await queryAll(
      `SELECT i.*,
        (SELECT GROUP_CONCAT(DISTINCT payment_mode) FROM payments WHERE invoice_id = i.id) as payment_modes
       FROM invoices i WHERE i.customer_id = ? ORDER BY i.id DESC`,
      [id]
    );

    const onlineOrders = await queryAll(
      'SELECT * FROM online_orders WHERE customer_id = ? ORDER BY id DESC',
      [id]
    );

    const inquiries = await queryAll(
      'SELECT * FROM online_inquiries WHERE customer_phone = ? ORDER BY id DESC',
      [customer.phone]
    );

    const interactions = await queryAll(
      'SELECT * FROM customer_interactions WHERE customer_id = ? ORDER BY id DESC',
      [id]
    );

    res.json({
      customer,
      invoices,
      onlineOrders,
      inquiries,
      interactions
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Create Customer from CRM
router.post('/customers', requireAuth, async (req: Request, res: Response) => {
  try {
    const { name, phone, email, address, city, state, country, tags, wedding_date, measurements_json, notes } = req.body;
    const cleanPhone = normalizePhone(phone);
    if (!name || cleanPhone.length < 7) {
      return res.status(400).json({ error: 'Customer name and valid phone are required' });
    }
    const existing = await queryOne('SELECT id FROM customers WHERE phone = ?', [cleanPhone]);
    if (existing) {
      return res.status(400).json({ error: `Customer with phone ${cleanPhone} already exists` });
    }

    const info = await run(
      `INSERT INTO customers (
        name, phone, email, address, city, state, country, tags, wedding_date, measurements_json, notes, source, last_contacted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CRM', CURRENT_TIMESTAMP)`,
      [
        name.trim(),
        cleanPhone,
        email?.trim() || null,
        address?.trim() || null,
        city?.trim() || 'Jabalpur',
        state?.trim() || 'Madhya Pradesh',
        country?.trim() || 'India',
        tags?.trim() || null,
        wedding_date || null,
        measurements_json || null,
        notes?.trim() || null
      ]
    );

    res.status(201).json({ id: info.lastInsertRowid, message: 'Customer profile created' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Update CRM Customer Profile (Tags, Wedding Date, Measurements, Notes)
router.put('/customers/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const { name, email, address, city, state, country, tags, wedding_date, measurements_json, notes } = req.body;

    const existing = await queryOne<any>('SELECT * FROM customers WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Customer not found' });

    await run(
      `UPDATE customers SET
        name = ?, email = ?, address = ?, city = ?, state = ?, country = ?,
        tags = ?, wedding_date = ?, measurements_json = ?, notes = ?
       WHERE id = ?`,
      [
        name?.trim() || existing.name,
        email !== undefined ? email?.trim() || null : existing.email,
        address !== undefined ? address?.trim() || null : existing.address,
        city !== undefined ? city?.trim() || null : existing.city,
        state !== undefined ? state?.trim() || null : existing.state,
        country !== undefined ? country?.trim() || 'India' : existing.country,
        tags !== undefined ? tags?.trim() || null : existing.tags,
        wedding_date !== undefined ? wedding_date || null : existing.wedding_date,
        measurements_json !== undefined ? measurements_json || null : existing.measurements_json,
        notes !== undefined ? notes?.trim() || null : existing.notes,
        id
      ]
    );

    res.json({ message: 'Customer CRM profile updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Log Customer Follow-up / Interaction
router.post('/customers/:id/interactions', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const { channel = 'WHATSAPP', summary, next_followup_date } = req.body;
    if (!summary || !String(summary).trim()) {
      return res.status(400).json({ error: 'Interaction summary is required' });
    }

    await run(
      `INSERT INTO customer_interactions (customer_id, user_id, user_name, channel, summary, next_followup_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, req.user!.id, req.user!.name, channel, String(summary).trim(), next_followup_date || null]
    );

    await run('UPDATE customers SET last_contacted_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.status(201).json({ message: 'Interaction logged' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Discount Coupons Management
router.get('/coupons', requireAuth, async (_req: Request, res: Response) => {
  try {
    const coupons = await queryAll('SELECT * FROM coupons ORDER BY id DESC');
    res.json({ coupons });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/coupons', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const { code, discount_type = 'FLAT', discount_value, min_order_inr = 0, max_discount_inr, expires_at } = req.body;
    if (!code || !discount_value) {
      return res.status(400).json({ error: 'Coupon code and discount value are required' });
    }
    const cleanCode = String(code).trim().toUpperCase();
    const info = await run(
      `INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_discount_inr, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cleanCode, discount_type, Number(discount_value), Number(min_order_inr) || 0, max_discount_inr ? Number(max_discount_inr) : null, expires_at || null]
    );
    res.status(201).json({ id: info.lastInsertRowid, code: cleanCode });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/coupons/:id', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    await run('DELETE FROM coupons WHERE id = ?', [parseInt(String(req.params.id), 10)]);
    res.json({ message: 'Coupon deleted' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
