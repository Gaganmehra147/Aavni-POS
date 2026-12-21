import { Router, Request, Response } from 'express';
import { queryOne, run } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { sendOrderEmailById } from '../services/emailService';

const router = Router();

let cachedToken: { token: string; email: string; expiresAt: number } | null = null;

function resolveShiprocketCredentials(settings: any) {
  const email = (settings?.shiprocket_email || process.env.SHIPROCKET_EMAIL || '').trim();
  const password = (settings?.shiprocket_password || process.env.SHIPROCKET_PASSWORD || '').trim();
  const pickupLocation = (settings?.pickup_location_name || process.env.SHIPROCKET_PICKUP_LOCATION || 'work').trim();
  const pickupPincode = (settings?.pickup_pincode || process.env.SHIPROCKET_PICKUP_PINCODE || '482001').trim();
  return { email, password, pickupLocation, pickupPincode };
}

async function getShiprocketToken(email?: string | null, password?: string | null): Promise<string> {
  const cleanEmail = (email || '').trim();
  const cleanPassword = (password || '').trim();
  if (!cleanEmail || !cleanPassword) {
    throw new Error('Shiprocket email and API password are not configured');
  }
  if (cachedToken && cachedToken.email === cleanEmail && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const res = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: cleanEmail, password: cleanPassword })
  });
  const data = (await res.json()) as any;
  if (!res.ok || !data.token) {
    throw new Error(data.message || 'Shiprocket authentication failed');
  }

  // Shiprocket tokens remain valid for ~10 days; cache for 8 days
  cachedToken = { token: data.token, email: cleanEmail, expiresAt: Date.now() + 8 * 24 * 3600 * 1000 };
  return data.token;
}

// 0. Admin: Test Shiprocket Connection & Pickup Addresses
router.post('/test', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    const saved = resolveShiprocketCredentials(settings);
    const email = String(req.body.shiprocket_email || saved.email || '').trim();
    const password = String(req.body.shiprocket_password || saved.password || '').trim();

    if (!email || !password) {
      return res.status(400).json({ error: 'Shiprocket API Email and Password are required.' });
    }

    const token = await getShiprocketToken(email, password);
    const pickupRes = await fetch('https://apiv2.shiprocket.in/v1/external/settings/company/pickup', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const pickupJson = (await pickupRes.json()) as any;
    const addresses = Array.isArray(pickupJson?.data?.shipping_address) ? pickupJson.data.shipping_address : [];
    const companyName = pickupJson?.data?.company_name || 'Shiprocket';

    res.json({
      connected: true,
      companyName,
      pickupCount: addresses.length,
      pickupAddresses: addresses.map((a: any) => ({
        pickup_location: a.pickup_location,
        name: a.name,
        address: a.address,
        address_2: a.address_2,
        city: a.city,
        state: a.state,
        pin_code: a.pin_code,
        phone: a.phone
      })),
      message:
        addresses.length > 0
          ? `Connected to Shiprocket (${companyName})! ${addresses.length} pickup location(s) active.`
          : `Connected to Shiprocket (${companyName})! Next: add a Pickup Address inside Shiprocket Dashboard.`
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Shiprocket test failed' });
  }
});

// 0b. Admin: Register/Sync Store Pickup Address inside Shiprocket
router.post('/pickup-address', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    const saved = resolveShiprocketCredentials(settings);
    const token = await getShiprocketToken(saved.email, saved.password);

    const pickupLocation = String(req.body.pickup_location || saved.pickupLocation || 'work').trim().slice(0, 36);
    const addressLine1 = String(
      req.body.address || '1673, Sadashiv Niwas, Gorakhpur Road'
    ).trim().slice(0, 80);
    const addressLine2 = String(req.body.address_2 || 'Near Khatushyam Mandir').trim().slice(0, 80);
    const city = String(req.body.city || settings?.city || 'Jabalpur').trim();
    const state = String(req.body.state || settings?.state || 'Madhya Pradesh').trim();
    const country = String(req.body.country || 'India').trim();
    const pinCode = String(req.body.pin_code || settings?.pincode || '482001').replace(/\D/g, '').slice(0, 6);
    const phone = String(req.body.phone || settings?.phone || '9516332354').replace(/\D/g, '').slice(-10);
    const email = String(req.body.email || settings?.email || 'aavni.ethnicwear@gmail.com').trim();
    const contactName = String(req.body.name || settings?.brand_name || 'AAVNI ETHNICWEAR').trim();

    if (pinCode.length !== 6 || phone.length !== 10) {
      return res.status(400).json({ error: 'Valid 6-digit pin_code and 10-digit phone are required.' });
    }

    const srRes = await fetch('https://apiv2.shiprocket.in/v1/external/settings/company/addpickup', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        pickup_location: pickupLocation,
        name: contactName,
        email,
        phone,
        address: addressLine1,
        address_2: addressLine2,
        city,
        state,
        country,
        pin_code: pinCode
      })
    });

    const srData = (await srRes.json()) as any;
    if (!srRes.ok || srData?.success === false) {
      const msg = srData?.message || JSON.stringify(srData?.errors || srData || 'Failed to add pickup address');
      return res.status(400).json({ error: msg, details: srData });
    }

    await run('UPDATE store_settings SET pickup_location_name = ?, pickup_pincode = ? WHERE id = 1', [
      pickupLocation,
      pinCode
    ]);

    res.json({
      success: true,
      pickup_location: pickupLocation,
      pin_code: pinCode,
      shiprocket: srData
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Failed to add Shiprocket pickup address' });
  }
});

// 1. Public Pincode / Country Shipping Check
router.get('/serviceability', async (req: Request, res: Response) => {
  try {
    const { pincode, country = 'India', subtotal = '0', weight = '1.2' } = req.query;
    const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');

    const isIntl = String(country).trim().toLowerCase() !== 'india';
    const numSubtotal = Number(subtotal) || 0;

    if (isIntl) {
      const freeAbove = Number(settings?.intl_free_above_inr) || 25000;
      const flatIntl = Number(settings?.intl_shipping_flat_inr) || 2800;
      const charge = numSubtotal >= freeAbove ? 0 : flatIntl;
      return res.json({
        serviceable: Boolean(settings?.enable_international),
        isInternational: true,
        shippingInr: charge,
        eta: '6 - 10 business days (Air Express via Shiprocket X / DHL)',
        freeAboveInr: freeAbove
      });
    }

    const cleanPin = String(pincode || '').replace(/\D/g, '');
    const domesticCharge = Number(settings?.domestic_shipping_inr) || 0;

    // If Shiprocket configured and valid 6-digit Indian pincode, query live serviceability
    const srCreds = resolveShiprocketCredentials(settings);
    if (cleanPin.length === 6 && srCreds.email && srCreds.password) {
      try {
        const token = await getShiprocketToken(srCreds.email, srCreds.password);
        const pickup = srCreds.pickupPincode || '482001';
        const url = `https://apiv2.shiprocket.in/v1/external/courier/serviceability/?pickup_postcode=${pickup}&delivery_postcode=${cleanPin}&weight=${weight}&cod=1`;
        const srRes = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        const srData = (await srRes.json()) as any;
        const couriers = srData?.data?.available_courier_companies || [];
        if (couriers.length > 0) {
          const fastest = couriers[0];
          return res.json({
            serviceable: true,
            isInternational: false,
            shippingInr: domesticCharge,
            eta: fastest.etd ? `Estimated delivery: ${fastest.etd}` : '3 - 6 business days across India',
            courierPreview: fastest.courier_name
          });
        }
      } catch (err: any) {
        console.warn('[Shiprocket] Serviceability fallback:', err?.message || err);
        // Fallback smoothly to standard domestic estimate
      }
    }

    res.json({
      serviceable: cleanPin.length === 6,
      isInternational: false,
      shippingInr: domesticCharge,
      eta: '3 - 6 business days across India'
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Staff: Book Order with Shiprocket / Shiprocket X (or save manual AWB)
router.post('/orders/:orderId/book', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const orderId = parseInt(String(req.params.orderId), 10);
    const {
      mode = 'SHIPROCKET',
      weight_kg = 1.2,
      length_cm = 38,
      breadth_cm = 30,
      height_cm = 10,
      manual_courier,
      manual_awb,
      manual_tracking_url
    } = req.body;

    const order = await queryOne<any>('SELECT * FROM online_orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ error: 'Online order not found' });

    // Manual dispatch fallback
    if (mode === 'MANUAL') {
      if (!manual_awb || !manual_courier) {
        return res.status(400).json({ error: 'Courier name and AWB tracking number are required' });
      }
      await run(
        `UPDATE online_orders SET
          courier_provider = 'MANUAL',
          courier_name = ?,
          awb_code = ?,
          tracking_url = ?,
          order_status = 'SHIPPED'
         WHERE id = ?`,
        [manual_courier.trim(), manual_awb.trim(), manual_tracking_url?.trim() || null, orderId]
      );
      void sendOrderEmailById(orderId, 'SHIPPED');
      return res.json({ message: 'Manual courier tracking updated', awb: manual_awb.trim() });
    }

    // Automated Shiprocket API booking
    const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    const srCreds = resolveShiprocketCredentials(settings);
    const token = await getShiprocketToken(srCreds.email, srCreds.password);

    const items = await (await import('../db')).queryAll<any>(
      'SELECT * FROM online_order_items WHERE order_id = ?',
      [orderId]
    );

    const isCodCollect = order.payment_method !== 'PREPAID' && Number(order.balance_due_inr) > 0;
    const codAmount = isCodCollect ? Number(order.balance_due_inr) : 0;

    const endpoint = order.is_international
      ? 'https://apiv2.shiprocket.in/v1/external/orders/create/adhoc'
      : 'https://apiv2.shiprocket.in/v1/external/orders/create/adhoc';

    const payload = {
      order_id: order.order_number,
      order_date: new Date(order.created_at || Date.now()).toISOString().slice(0, 16).replace('T', ' '),
      pickup_location: srCreds.pickupLocation || 'work',
      billing_customer_name: order.customer_name,
      billing_last_name: '.',
      billing_address: order.shipping_address,
      billing_city: order.city,
      billing_pincode: order.pincode || '482001',
      billing_state: order.state || 'Madhya Pradesh',
      billing_country: order.country || 'India',
      billing_email: order.customer_email || settings?.email || 'orders@aavniethnicwear.com',
      billing_phone: order.customer_phone,
      shipping_is_billing: true,
      order_items: items.map((it) => ({
        name: `${it.product_name} (${it.size})`,
        sku: `${it.design_code}-${it.size}`,
        units: it.quantity,
        selling_price: it.unit_price_inr,
        hsn: Number(it.hsn_code) || 6204
      })),
      payment_method: isCodCollect ? 'COD' : 'Prepaid',
      sub_total: isCodCollect ? codAmount : Number(order.grand_total_inr),
      length: Number(length_cm) || 38,
      breadth: Number(breadth_cm) || 30,
      height: Number(height_cm) || 10,
      weight: Number(weight_kg) || 1.2
    };

    const createRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const srOrder = (await createRes.json()) as any;
    if (!createRes.ok || !srOrder.order_id) {
      const rawMsg = srOrder?.message || JSON.stringify(srOrder?.errors || 'Shiprocket order push failed');
      if (String(rawMsg).toLowerCase().includes('billing/shipping address')) {
        throw new Error(
          `Shiprocket error: Please verify Pickup Address ("${srCreds.pickupLocation}", Pincode: ${srCreds.pickupPincode}) & Company Billing Address inside Shiprocket Dashboard -> Settings.`
        );
      }
      throw new Error(rawMsg);
    }

    const shipmentId = srOrder.shipment_id;
    let awbCode = srOrder.awb_code || null;
    let courierName = srOrder.courier_name || null;
    let labelUrl: string | null = null;

    // Auto-assign AWB & generate label if shipment_id returned
    if (shipmentId && !awbCode) {
      const awbRes = await fetch('https://apiv2.shiprocket.in/v1/external/courier/assign/awb', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ shipment_id: shipmentId })
      });
      const awbData = (await awbRes.json()) as any;
      awbCode = awbData?.response?.data?.awb_code || null;
      courierName = awbData?.response?.data?.courier_name || null;

      if (awbCode) {
        const lblRes = await fetch('https://apiv2.shiprocket.in/v1/external/courier/generate/label', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ shipment_id: [shipmentId] })
        });
        const lblData = (await lblRes.json()) as any;
        labelUrl = lblData?.label_url || null;
      }
    }

    const trackingUrl = awbCode ? `https://shiprocket.co/tracking/${awbCode}` : null;

    await run(
      `UPDATE online_orders SET
        courier_provider = ?,
        shiprocket_order_id = ?,
        shiprocket_shipment_id = ?,
        awb_code = ?,
        courier_name = ?,
        tracking_url = ?,
        label_url = ?,
        order_status = ?
       WHERE id = ?`,
      [
        order.is_international ? 'SHIPROCKET_X' : 'SHIPROCKET',
        String(srOrder.order_id),
        shipmentId ? String(shipmentId) : null,
        awbCode,
        courierName || 'Shiprocket',
        trackingUrl,
        labelUrl,
        awbCode ? 'SHIPPED' : 'PACKED',
        orderId
      ]
    );

    void sendOrderEmailById(orderId, awbCode ? 'SHIPPED' : 'PACKED');

    res.json({
      message: awbCode
        ? `Shipped via ${courierName}! AWB: ${awbCode}`
        : 'Order pushed to Shiprocket! Assign courier inside Shiprocket if needed.',
      shiprocketOrderId: srOrder.order_id,
      shipmentId,
      awbCode,
      courierName,
      trackingUrl,
      labelUrl
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Shipment booking failed' });
  }
});

export default router;
