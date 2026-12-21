import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Razorpay from 'razorpay';
import { queryOne, withTransaction } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { upsertCustomerByPhone, normalizePhone } from '../services/crmSync';
import { computeOnlineOrderSummary, finalizeOnlineOrderInTx } from '../services/orderHelper';
import { sendOrderEmailById } from '../services/emailService';
import {
  buildEffectiveRates,
  convertInrToMinorUnit,
  isValidCurrencyCode,
  syncLiveExchangeRates
} from '../services/currencyService';

const router = Router();
export const standardPaymentRoutes = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'aavni_ethnicwear_jabalpur_secret_2026';

function issueCustomerToken(customerId: number | null, phone: string): string | null {
  if (!customerId) return null;
  return jwt.sign({ customerId, phone, type: 'customer' }, JWT_SECRET, { expiresIn: '30d' });
}

function resolveRazorpayCredentials(settings: any) {
  const keyId = (settings?.razorpay_key_id || process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (settings?.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (settings?.razorpay_webhook_secret || process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  return { keyId, keySecret, webhookSecret };
}

function createRazorpayClient(keyId: string, keySecret: string) {
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  if (signature.length !== expectedSig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
}

function isRazorpayAuthError(err: any): boolean {
  const status = Number(err?.statusCode || err?.status);
  const desc = String(err?.error?.description || err?.message || '').toLowerCase();
  return status === 401 || desc.includes('authentication failed');
}

// 0. Admin: Test Razorpay API Key Connection
router.post('/razorpay/test', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    const saved = resolveRazorpayCredentials(settings);
    const keyId = String(req.body.razorpay_key_id || saved.keyId || '').trim();
    const keySecret = String(req.body.razorpay_key_secret || saved.keySecret || '').trim();

    if (!keyId || !keySecret) {
      return res.status(401).json({ error: 'Please enter both Razorpay Key ID and Key Secret first.' });
    }

    const rzp = createRazorpayClient(keyId, keySecret);
    await rzp.orders.all({ count: 1 });

    const mode = keyId.startsWith('rzp_live_') ? 'LIVE' : 'TEST';
    res.json({
      connected: true,
      mode,
      keyId,
      message: `Connected cleanly to Razorpay (${mode} Mode). Global Cards & UPI QR ready!`
    });
  } catch (error: any) {
    const status = isRazorpayAuthError(error) ? 401 : 500;
    res.status(status).json({
      error: error?.error?.description || error?.message || 'Failed to test Razorpay connection'
    });
  }
});

// 1. Create Online Order (with Razorpay Order if Prepaid/Partial COD, or direct if COD)
router.post('/razorpay/create-order', async (req: Request, res: Response) => {
  try {
    const {
      customer_name,
      customer_phone,
      customer_email,
      shipping_address,
      city,
      state,
      pincode,
      country = 'India',
      currency_code = 'INR',
      payment_method = 'PREPAID',
      coupon_code,
      custom_measurements,
      notes,
      items
    } = req.body;

    if (!customer_name || !String(customer_name).trim()) {
      return res.status(400).json({ error: 'Customer name is required' });
    }
    const cleanPhone = normalizePhone(customer_phone);
    if (cleanPhone.length < 7) {
      return res.status(400).json({ error: 'Valid mobile / WhatsApp number is required' });
    }
    if (!shipping_address || !city) {
      return res.status(400).json({ error: 'Complete shipping address and city are required' });
    }

    const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    const orderNumber = `AVN-WEB-${Date.now().toString().slice(-6)}`;

    const created = await withTransaction(async (tx) => {
      const summary = await computeOnlineOrderSummary(tx, items, {
        country,
        couponCode: coupon_code,
        paymentMethod: payment_method,
        settings
      });

      const customerId = await upsertCustomerByPhone(tx, {
        name: customer_name,
        phone: cleanPhone,
        email: customer_email,
        address: shipping_address,
        city,
        state,
        country,
        source: 'WEBSITE'
      });

      if (custom_measurements && customerId) {
        await tx.execute({
          sql: 'UPDATE customers SET measurements_json = ? WHERE id = ?',
          args: [String(custom_measurements), customerId]
        });
      }

      const initialPayStatus = payment_method === 'COD' ? 'PENDING' : 'PENDING';
      const initialOrderStatus = payment_method === 'COD' ? 'CONFIRMED' : 'NEW';

      const orderRes = await tx.execute({
        sql: `INSERT INTO online_orders (
                order_number, customer_id, customer_name, customer_phone, customer_email,
                shipping_address, city, state, pincode, country, is_international, currency_code,
                subtotal_inr, discount_inr, coupon_code, shipping_inr, tax_total_inr, grand_total_inr,
                payment_method, paid_amount_inr, balance_due_inr, payment_status, order_status,
                custom_measurements, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
        args: [
          orderNumber,
          customerId,
          customer_name.trim(),
          cleanPhone,
          customer_email?.trim() || null,
          shipping_address.trim(),
          city.trim(),
          state?.trim() || null,
          pincode?.trim() || null,
          country.trim(),
          summary.isInternational ? 1 : 0,
          currency_code || 'INR',
          summary.subtotalInr,
          summary.discountInr,
          summary.couponCode,
          summary.shippingInr,
          summary.taxTotalInr,
          summary.grandTotalInr,
          payment_method,
          summary.grandTotalInr,
          initialPayStatus,
          initialOrderStatus,
          custom_measurements || null,
          notes || null
        ]
      });

      const orderId = Number(orderRes.lastInsertRowid);

      for (const item of summary.items) {
        await tx.execute({
          sql: `INSERT INTO online_order_items (
                  order_id, product_id, variant_id, product_name, design_code, size, color,
                  hsn_code, gst_rate, quantity, unit_price_inr, line_total_inr, custom_size_note
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            orderId,
            item.variant.product_id,
            item.variant.id,
            item.variant.product_name,
            item.variant.design_code,
            item.variant.size,
            item.variant.color,
            item.variant.hsn_code || '6204',
            item.variant.gst_rate || 5.0,
            item.quantity,
            item.unitPriceInr,
            item.lineTotalInr,
            item.customSizeNote || null
          ]
        });
      }

      // If Full COD, finalize stock immediately
      if (payment_method === 'COD') {
        await finalizeOnlineOrderInTx(tx, orderId, { paidAmountInr: 0 });
      }

      return { orderId, orderNumber, summary, customerId, cleanPhone };
    });

    const customerToken = issueCustomerToken(created.customerId, created.cleanPhone);

    // For Full COD, await confirmation email so delivery status is confirmed before response
    if (payment_method === 'COD') {
      const mailRes = await sendOrderEmailById(created.orderId, 'CONFIRMED');
      return res.status(201).json({
        mode: 'COD',
        orderId: created.orderId,
        orderNumber: created.orderNumber,
        grandTotalInr: created.summary.grandTotalInr,
        emailSent: mailRes.sent,
        customerToken
      });
    }

    // Create Razorpay Order via official Razorpay SDK
    const { keyId, keySecret } = resolveRazorpayCredentials(settings);

    if (!keyId || !keySecret) {
      return res.status(401).json({
        error:
          'Online payment gateway (Razorpay) keys are not configured yet. Please configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in .env or Admin Settings.'
      });
    }

    await syncLiveExchangeRates(false);
    const freshSettings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
    const fx = buildEffectiveRates(freshSettings || settings);

    const rzpClient = createRazorpayClient(keyId, keySecret);
    const requestedCurr = String(currency_code || 'INR').trim().toUpperCase();
    const useMultiCurr =
      Boolean(freshSettings?.razorpay_multi_currency ?? settings?.razorpay_multi_currency) &&
      requestedCurr !== 'INR' &&
      isValidCurrencyCode(requestedCurr);

    const createRzpOrder = async (curr: string, minorAmount: number) => {
      return rzpClient.orders.create({
        amount: minorAmount,
        currency: curr,
        receipt: created.orderNumber,
        notes: {
          brand: settings?.brand_name || 'AAVNI ETHNICWEAR',
          order_id: String(created.orderId),
          order_number: created.orderNumber,
          payment_method,
          display_currency: requestedCurr
        }
      });
    };

    let orderCurrency = useMultiCurr ? requestedCurr : 'INR';
    let amountMinor = useMultiCurr
      ? convertInrToMinorUnit(created.summary.paidNowInr, requestedCurr, fx.rates)
      : Math.round(created.summary.paidNowInr * 100);

    if (!Number.isFinite(amountMinor) || amountMinor < 1) {
      return res.status(400).json({ error: 'Minimum payable amount is invalid.' });
    }

    let rzpOrder: any;
    try {
      rzpOrder = await createRzpOrder(orderCurrency, amountMinor);
    } catch (firstErr: any) {
      if (orderCurrency !== 'INR' && !isRazorpayAuthError(firstErr)) {
        // Graceful fallback to INR if multi-currency addon isn't enabled on merchant Razorpay account yet
        orderCurrency = 'INR';
        amountMinor = Math.round(created.summary.paidNowInr * 100);
        rzpOrder = await createRzpOrder('INR', amountMinor);
      } else if (isRazorpayAuthError(firstErr)) {
        return res.status(401).json({ error: firstErr?.error?.description || 'Razorpay authentication failed' });
      } else {
        return res.status(500).json({ error: firstErr?.error?.description || firstErr?.message || 'Failed to create Razorpay order' });
      }
    }

    if (!rzpOrder?.id) {
      return res.status(500).json({ error: 'Failed to initialize Razorpay payment order' });
    }

    await withTransaction(async (tx) => {
      await tx.execute({
        sql: 'UPDATE online_orders SET razorpay_order_id = ? WHERE id = ?',
        args: [rzpOrder.id, created.orderId]
      });
    });

    res.status(201).json({
      mode: 'RAZORPAY',
      keyId,
      razorpayOrderId: rzpOrder.id,
      amountPaise: amountMinor,
      currency: orderCurrency,
      orderId: created.orderId,
      orderNumber: created.orderNumber,
      paidNowInr: created.summary.paidNowInr,
      balanceDueInr: created.summary.balanceDueInr,
      grandTotalInr: created.summary.grandTotalInr,
      customerToken
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Order creation failed' });
  }
});

// 2. Verify Razorpay Signature & Confirm Order Atomically
router.post('/razorpay/verify', async (req: Request, res: Response) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing required Razorpay verification fields' });
    }

    const settings = await queryOne<any>('SELECT razorpay_key_secret FROM store_settings WHERE id = 1');
    const { keySecret: secret } = resolveRazorpayCredentials(settings);
    if (!secret) return res.status(401).json({ error: 'Razorpay secret not configured' });

    if (!verifyRazorpaySignature(String(razorpay_order_id), String(razorpay_payment_id), String(razorpay_signature), secret)) {
      return res.status(400).json({ error: 'Payment signature verification failed!' });
    }

    const result = await withTransaction(async (tx) => {
      const order = (
        await tx.execute({
          sql: 'SELECT * FROM online_orders WHERE id = ? OR razorpay_order_id = ? LIMIT 1',
          args: [orderId || 0, razorpay_order_id]
        })
      ).rows[0] as any;

      if (!order) throw new Error('Order not found');

      const paidAmt =
        order.payment_method === 'PARTIAL_COD'
          ? Math.max(0, Number(order.grand_total_inr) - Number(order.balance_due_inr))
          : Number(order.grand_total_inr);

      const payStatus = order.payment_method === 'PARTIAL_COD' ? 'TOKEN_PAID' : 'PAID';

      await tx.execute({
        sql: `UPDATE online_orders SET
                razorpay_payment_id = ?,
                razorpay_signature = ?,
                paid_amount_inr = ?,
                balance_due_inr = ?,
                payment_status = ?,
                order_status = CASE WHEN order_status = 'NEW' THEN 'CONFIRMED' ELSE order_status END
              WHERE id = ?`,
        args: [
          razorpay_payment_id,
          razorpay_signature,
          paidAmt,
          Math.max(0, Number(order.grand_total_inr) - paidAmt),
          payStatus,
          order.id
        ]
      });

      const inv = await finalizeOnlineOrderInTx(tx, order.id, {
        paymentRef: razorpay_payment_id,
        paidAmountInr: paidAmt
      });

      return {
        verifiedOrderId: order.id,
        orderNumber: order.order_number,
        customerId: order.customer_id,
        customerPhone: order.customer_phone,
        ...inv
      };
    });

    const mailRes = await sendOrderEmailById(result.verifiedOrderId, 'CONFIRMED');
    const customerToken = issueCustomerToken(result.customerId, result.customerPhone);
    res.json({ success: true, ...result, emailSent: mailRes.sent, customerToken });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Verification failed' });
  }
});

// 3. Razorpay Webhook (idempotent backup if user closes window after payment)
router.post('/razorpay/webhook', async (req: Request, res: Response) => {
  try {
    const settings = await queryOne<any>('SELECT razorpay_webhook_secret FROM store_settings WHERE id = 1');
    const { webhookSecret } = resolveRazorpayCredentials(settings);
    if (webhookSecret) {
      const sig = String(req.headers['x-razorpay-signature'] || '');
      const rawBody = (req as any).rawBody || Buffer.from(JSON.stringify(req.body));
      const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
      if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        return res.status(400).json({ error: 'Invalid Razorpay webhook signature' });
      }
    }

    const event = req.body;
    if (event?.event === 'payment.captured') {
      const payment = event.payload?.payment?.entity;
      const rzpOrderId = payment?.order_id;
      const rzpPayId = payment?.id;
      if (rzpOrderId && rzpPayId) {
        let capturedOrderId: number | null = null;
        await withTransaction(async (tx) => {
          const order = (
            await tx.execute({
              sql: 'SELECT * FROM online_orders WHERE razorpay_order_id = ? LIMIT 1',
              args: [rzpOrderId]
            })
          ).rows[0] as any;

          if (order && !order.invoice_id) {
            capturedOrderId = order.id;
            const paidAmt = Number(payment.amount || 0) / 100;
            const payStatus = paidAmt >= Number(order.grand_total_inr) ? 'PAID' : 'TOKEN_PAID';
            await tx.execute({
              sql: `UPDATE online_orders SET
                      razorpay_payment_id = ?,
                      paid_amount_inr = ?,
                      balance_due_inr = ?,
                      payment_status = ?,
                      order_status = 'CONFIRMED'
                    WHERE id = ?`,
              args: [
                rzpPayId,
                paidAmt,
                Math.max(0, Number(order.grand_total_inr) - paidAmt),
                payStatus,
                order.id
              ]
            });
            await finalizeOnlineOrderInTx(tx, order.id, {
              paymentRef: rzpPayId,
              paidAmountInr: paidAmt
            });
          }
        });
        if (capturedOrderId) {
          void sendOrderEmailById(capturedOrderId, 'CONFIRMED');
        }
      }
    }
    res.json({ received: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Standard Razorpay REST endpoints (/api/create-order and /api/verify-payment)
standardPaymentRoutes.post('/create-order', async (req: Request, res: Response) => {
  try {
    const amountPaise = Math.round(Number(req.body.amount));
    const currency = String(req.body.currency || 'INR').toUpperCase();
    const receipt = String(req.body.receipt || `AVN-RCPT-${Date.now()}`);

    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return res.status(400).json({ error: 'Amount must be at least 100 paise' });
    }

    const settings = await queryOne<any>('SELECT razorpay_key_id, razorpay_key_secret FROM store_settings WHERE id = 1');
    const { keyId, keySecret } = resolveRazorpayCredentials(settings);
    if (!keyId || !keySecret) {
      return res.status(401).json({ error: 'Razorpay credentials not configured' });
    }

    const rzp = createRazorpayClient(keyId, keySecret);
    const order = await rzp.orders.create({
      amount: amountPaise,
      currency,
      receipt
    });

    res.status(201).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: keyId
    });
  } catch (error: any) {
    const status = isRazorpayAuthError(error) ? 401 : 500;
    res.status(status).json({ error: error?.error?.description || error?.message || 'Failed to create order' });
  }
});

standardPaymentRoutes.post('/verify-payment', async (req: Request, res: Response) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing required payment verification fields' });
    }

    const settings = await queryOne<any>('SELECT razorpay_key_secret FROM store_settings WHERE id = 1');
    const { keySecret } = resolveRazorpayCredentials(settings);
    if (!keySecret) {
      return res.status(401).json({ error: 'Razorpay secret not configured' });
    }

    const matched = verifyRazorpaySignature(
      String(razorpay_order_id),
      String(razorpay_payment_id),
      String(razorpay_signature),
      keySecret
    );
    if (!matched) {
      return res.status(400).json({ error: 'Signature verification failed' });
    }

    // Also finalize matching online_orders record if this order originated from storefront
    let matchedOrderId: number | null = null;
    await withTransaction(async (tx) => {
      const order = (
        await tx.execute({
          sql: 'SELECT * FROM online_orders WHERE razorpay_order_id = ? LIMIT 1',
          args: [String(razorpay_order_id)]
        })
      ).rows[0] as any;
      if (order && !order.invoice_id) {
        matchedOrderId = order.id;
        const paidAmt =
          order.payment_method === 'PARTIAL_COD'
            ? Math.max(0, Number(order.grand_total_inr) - Number(order.balance_due_inr))
            : Number(order.grand_total_inr);
        const payStatus = order.payment_method === 'PARTIAL_COD' ? 'TOKEN_PAID' : 'PAID';
        await tx.execute({
          sql: `UPDATE online_orders SET
                  razorpay_payment_id = ?,
                  razorpay_signature = ?,
                  paid_amount_inr = ?,
                  balance_due_inr = ?,
                  payment_status = ?,
                  order_status = CASE WHEN order_status = 'NEW' THEN 'CONFIRMED' ELSE order_status END
                WHERE id = ?`,
          args: [
            String(razorpay_payment_id),
            String(razorpay_signature),
            paidAmt,
            Math.max(0, Number(order.grand_total_inr) - paidAmt),
            payStatus,
            order.id
          ]
        });
        await finalizeOnlineOrderInTx(tx, order.id, {
          paymentRef: String(razorpay_payment_id),
          paidAmountInr: paidAmt
        });
      }
    });

    if (matchedOrderId) {
      void sendOrderEmailById(matchedOrderId, 'CONFIRMED');
    }

    res.json({
      success: true,
      verified: true,
      order_id: razorpay_order_id,
      payment_id: razorpay_payment_id
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Verification failed' });
  }
});

export default router;
