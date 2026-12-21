import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { queryAll, queryOne, run, withTransaction } from '../db';
import { upsertCustomerByPhone, normalizePhone } from '../services/crmSync';
import { sendWelcomeEmail } from '../services/emailService';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'aavni_ethnicwear_jabalpur_secret_2026';

interface CustomerRequest extends Request {
  customerAuth?: { customerId: number; phone: string };
}

function requireCustomerAuth(req: CustomerRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Please sign in to your account' });
  }
  try {
    const decoded = jwt.verify(auth.split(' ')[1], JWT_SECRET) as any;
    if (decoded?.type !== 'customer' || !decoded?.customerId) {
      return res.status(401).json({ error: 'Invalid customer session' });
    }
    req.customerAuth = { customerId: decoded.customerId, phone: decoded.phone };
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

// 1. Customer Quick Sign-Up / Sign-In (by Phone + Name + Email) — links straight to 360° CRM & sends Welcome Email
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { phone, name, email, city, country } = req.body;
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length < 7) {
      return res.status(400).json({ error: 'Please enter a valid mobile / WhatsApp number' });
    }

    const customer = await withTransaction(async (tx) => {
      const custId = await upsertCustomerByPhone(tx, {
        name: name?.trim() || 'Valued Guest',
        phone: cleanPhone,
        email: email?.trim() || null,
        city: city?.trim() || null,
        country: country?.trim() || 'India',
        source: 'WEBSITE'
      });
      const row = (
        await tx.execute({ sql: 'SELECT * FROM customers WHERE id = ?', args: [custId] })
      ).rows[0] as any;
      return row;
    });

    const token = jwt.sign(
      { customerId: customer.id, phone: customer.phone, type: 'customer' },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    // Send "Welcome to the Aavni Family" email once when customer registers with a valid email
    let welcomeEmailSent = false;
    const targetEmail = (email?.trim() || customer.email || '').trim();
    if (targetEmail && Number(customer.welcome_email_sent) !== 1) {
      const mailRes = await sendWelcomeEmail({
        to: targetEmail,
        name: customer.name,
        phone: customer.phone
      });
      if (mailRes.sent) {
        welcomeEmailSent = true;
        await run('UPDATE customers SET welcome_email_sent = 1 WHERE id = ?', [customer.id]);
      }
    }

    res.json({ token, customer, welcomeEmailSent });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Get Customer Account Dashboard (Profile, Orders, Addresses, Wishlist)
router.get('/me', requireCustomerAuth, async (req: CustomerRequest, res: Response) => {
  try {
    const cid = req.customerAuth!.customerId;
    const customer = await queryOne<any>('SELECT * FROM customers WHERE id = ?', [cid]);
    if (!customer) return res.status(404).json({ error: 'Account not found' });

    const cleanPhone = String(customer.phone || '').replace(/\D/g, '');
    const altPhone = cleanPhone.startsWith('0') ? cleanPhone.slice(1) : `0${cleanPhone}`;
    const custEmail = String(customer.email || '').trim().toLowerCase();

    const orders = await queryAll<any>(
      `SELECT * FROM online_orders
       WHERE customer_id = ?
          OR customer_phone = ?
          OR customer_phone = ?
          OR (? != '' AND LOWER(customer_email) = ?)
       ORDER BY id DESC LIMIT 50`,
      [cid, cleanPhone, altPhone, custEmail, custEmail]
    );
    const orderIds = orders.map((o) => o.id);
    const orderItems =
      orderIds.length > 0
        ? await queryAll<any>(
            `SELECT * FROM online_order_items WHERE order_id IN (${orderIds.map(() => '?').join(',')}) ORDER BY id ASC`,
            orderIds
          )
        : [];
    const itemMap: Record<number, any[]> = {};
    for (const it of orderItems) {
      if (!itemMap[it.order_id]) itemMap[it.order_id] = [];
      itemMap[it.order_id].push(it);
    }

    const addresses = await queryAll(
      'SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, id DESC',
      [cid]
    );

    const wishlistRows = await queryAll<{ product_id: number }>(
      'SELECT product_id FROM wishlists WHERE customer_id = ?',
      [cid]
    );

    res.json({
      customer,
      orders: orders.map((o) => ({ ...o, items: itemMap[o.id] || [] })),
      addresses,
      wishlistProductIds: wishlistRows.map((w) => w.product_id)
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Update Customer Profile & Measurements
router.put('/me', requireCustomerAuth, async (req: CustomerRequest, res: Response) => {
  try {
    const cid = req.customerAuth!.customerId;
    const { name, email, city, country, measurements_json } = req.body;
    const existing = await queryOne<any>('SELECT * FROM customers WHERE id = ?', [cid]);
    if (!existing) return res.status(404).json({ error: 'Account not found' });

    await run(
      `UPDATE customers SET name = ?, email = ?, city = ?, country = ?, measurements_json = ? WHERE id = ?`,
      [
        name?.trim() || existing.name,
        email !== undefined ? email?.trim() || null : existing.email,
        city !== undefined ? city?.trim() || null : existing.city,
        country !== undefined ? country?.trim() || 'India' : existing.country,
        measurements_json !== undefined ? measurements_json : existing.measurements_json,
        cid
      ]
    );
    const updated = await queryOne('SELECT * FROM customers WHERE id = ?', [cid]);
    res.json({ customer: updated, message: 'Profile updated successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Add Saved Address (India or International)
router.post('/addresses', requireCustomerAuth, async (req: CustomerRequest, res: Response) => {
  try {
    const cid = req.customerAuth!.customerId;
    const { label = 'Home', full_name, phone, address_line, city, state, pincode, country = 'India', is_default } =
      req.body;
    if (!full_name || !phone || !address_line || !city) {
      return res.status(400).json({ error: 'Name, phone, address, and city are required' });
    }
    if (is_default) {
      await run('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?', [cid]);
    }
    const info = await run(
      `INSERT INTO customer_addresses (customer_id, label, full_name, phone, address_line, city, state, pincode, country, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [cid, label, full_name.trim(), phone.trim(), address_line.trim(), city.trim(), state || null, pincode || null, country, is_default ? 1 : 0]
    );
    const addresses = await queryAll(
      'SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, id DESC',
      [cid]
    );
    res.status(201).json({ id: info.lastInsertRowid, addresses });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/addresses/:id', requireCustomerAuth, async (req: CustomerRequest, res: Response) => {
  try {
    const cid = req.customerAuth!.customerId;
    const id = parseInt(String(req.params.id), 10);
    await run('DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?', [id, cid]);
    res.json({ message: 'Address removed' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Toggle Wishlist Product in DB
router.post('/wishlist/toggle', requireCustomerAuth, async (req: CustomerRequest, res: Response) => {
  try {
    const cid = req.customerAuth!.customerId;
    const productId = parseInt(String(req.body.product_id), 10);
    if (!productId) return res.status(400).json({ error: 'product_id required' });

    const existing = await queryOne<{ id: number }>(
      'SELECT id FROM wishlists WHERE customer_id = ? AND product_id = ?',
      [cid, productId]
    );
    let saved = false;
    if (existing) {
      await run('DELETE FROM wishlists WHERE id = ?', [existing.id]);
    } else {
      await run('INSERT OR IGNORE INTO wishlists (customer_id, product_id) VALUES (?, ?)', [cid, productId]);
      saved = true;
    }

    const rows = await queryAll<{ product_id: number }>('SELECT product_id FROM wishlists WHERE customer_id = ?', [cid]);
    res.json({ saved, wishlistProductIds: rows.map((r) => r.product_id) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
