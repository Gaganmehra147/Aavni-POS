import { Router, Request, Response } from 'express';
import os from 'os';
import { queryAll, queryOne, run, withTransaction } from '../db';
import { requireAuth } from '../middleware/auth';
import { upsertCustomerByPhone } from '../services/crmSync';

const router = Router();

// In-memory real-time scanner synchronization
const scannerClients = new Map<string, Set<Response>>();
const scannerRecentEvents = new Map<string, Array<{ barcode: string; timestamp: number; variant?: any }>>();


// Hold Cart
router.post('/hold', requireAuth, async (req: Request, res: Response) => {
  try {
    const { customer_name, customer_phone, cart_data } = req.body;
    if (!cart_data) return res.status(400).json({ error: 'Cart data is required' });

    const info = await run(
      `INSERT INTO held_carts (customer_name, customer_phone, cart_data, created_by)
       VALUES (?, ?, ?, ?)`,
      [customer_name || 'Walk-in Customer', customer_phone || null, JSON.stringify(cart_data), req.user!.id]
    );

    res.status(201).json({ id: info.lastInsertRowid, message: 'Cart held successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// List Held Carts
router.get('/held', requireAuth, async (req: Request, res: Response) => {
  try {
    const carts = await queryAll(`
      SELECT h.*, u.name as cashier_name
      FROM held_carts h
      LEFT JOIN users u ON h.created_by = u.id
      ORDER BY h.id DESC
    `);

    const formatted = carts.map((c: any) => ({
      ...c,
      cart_data: JSON.parse(c.cart_data)
    }));

    res.json({ held_carts: formatted });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete Held Cart
router.delete('/held/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    await run('DELETE FROM held_carts WHERE id = ?', [id]);
    res.json({ message: 'Held cart removed' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Checkout / Finalize POS Sale (Atomic Transaction)
router.post('/checkout', requireAuth, async (req: Request, res: Response) => {
  const {
    customer_id,
    customer_name,
    customer_phone,
    customer_gstin,
    customer_state_code = '23',
    items,
    discount_total = 0,
    payments,
    notes,
    held_cart_id
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cannot checkout with an empty cart' });
  }

  if (!Array.isArray(payments) || payments.length === 0) {
    return res.status(400).json({ error: 'Payment details are required' });
  }

  try {
    const result = await withTransaction(async (tx) => {
      // 1. Fetch store settings
      const settings = (await tx.execute({ sql: 'SELECT * FROM store_settings WHERE id = 1', args: [] })).rows[0] as any;
      const storeStateCode = settings.state_code || '23';
      const isGstRegistered = Boolean(settings.is_gst_registered && settings.gstin);
      const isInterstate = isGstRegistered && (customer_state_code !== storeStateCode);

      // 1. First pass: Validate items, fetch variants and stock, compute base totals
      let calculatedSubtotal = 0;
      let totalItemDiscounts = 0;
      const fetchedItems: any[] = [];

      for (const item of items) {
        const v = (await tx.execute({
          sql: `SELECT v.*, p.name as product_name, p.design_code, p.hsn_code, p.gst_rate
                FROM product_variants v
                JOIN products p ON v.product_id = p.id
                WHERE v.id = ?`,
          args: [item.variant_id]
        })).rows[0] as any;

        if (!v) {
          throw new Error(`Variant ID ${item.variant_id} does not exist`);
        }

        const qty = parseInt(item.quantity, 10);
        if (qty <= 0) {
          throw new Error(`Invalid quantity for item: ${v.product_name}`);
        }

        if (v.stock_quantity < qty && !settings.allow_negative_stock) {
          throw new Error(
            `Insufficient stock for ${v.product_name} (${v.size}/${v.color}). Available: ${v.stock_quantity}, Requested: ${qty}`
          );
        }

        const unitPrice = Number(item.unit_price !== undefined ? item.unit_price : v.selling_price);
        const itemDiscount = Number(item.discount_amount || 0);

        calculatedSubtotal += (unitPrice * qty);
        totalItemDiscounts += itemDiscount;

        fetchedItems.push({ item, v, qty, unitPrice, itemDiscount });
      }

      const totalBillDiscount = Number(discount_total) || 0;
      const extraBillDiscount = Math.max(0, totalBillDiscount - totalItemDiscounts);
      const remainingBase = Math.max(1, calculatedSubtotal - totalItemDiscounts);

      let calculatedTaxable = 0;
      let calculatedCgst = 0;
      let calculatedSgst = 0;
      let calculatedIgst = 0;
      let calculatedTaxTotal = 0;

      const validatedItems: any[] = [];

      for (const entry of fetchedItems) {
        const { v, qty, unitPrice, itemDiscount, item } = entry;
        const itemGross = unitPrice * qty;

        // Allocate bill-level discount proportionally across items
        const allocatedBillDiscount = (calculatedSubtotal - totalItemDiscounts) > 0
          ? (extraBillDiscount * (itemGross - itemDiscount)) / remainingBase
          : 0;
        const effectiveNet = Math.max(0, itemGross - itemDiscount - allocatedBillDiscount);

        let taxableAmount = effectiveNet;
        let cgstRate = 0;
        let cgstAmount = 0;
        let sgstRate = 0;
        let sgstAmount = 0;
        let igstRate = 0;
        let igstAmount = 0;
        let lineTax = 0;

        const gstRate = isGstRegistered ? (Number(item.gst_rate !== undefined ? item.gst_rate : v.gst_rate) || 0) : 0;

        if (isGstRegistered && gstRate > 0) {
          if (settings.tax_calculation_mode === 'inclusive') {
            taxableAmount = Number((effectiveNet / (1 + (gstRate / 100))).toFixed(2));
            lineTax = Number((effectiveNet - taxableAmount).toFixed(2));
          } else {
            taxableAmount = Number(effectiveNet.toFixed(2));
            lineTax = Number(((taxableAmount * gstRate) / 100).toFixed(2));
          }

          if (isInterstate) {
            igstRate = gstRate;
            igstAmount = lineTax;
          } else {
            cgstRate = gstRate / 2;
            sgstRate = gstRate / 2;
            cgstAmount = Number((lineTax / 2).toFixed(2));
            sgstAmount = Number((lineTax - cgstAmount).toFixed(2));
          }
        }

        const totalItemDiscount = Number((itemDiscount + allocatedBillDiscount).toFixed(2));
        const lineTotal = settings.tax_calculation_mode === 'inclusive'
          ? Number(effectiveNet.toFixed(2))
          : Number((taxableAmount + lineTax).toFixed(2));

        calculatedTaxable += taxableAmount;
        calculatedCgst += cgstAmount;
        calculatedSgst += sgstAmount;
        calculatedIgst += igstAmount;
        calculatedTaxTotal += lineTax;

        validatedItems.push({
          variant: v,
          quantity: qty,
          unitPrice,
          costPrice: v.purchase_cost,
          discountAmount: totalItemDiscount,
          taxableAmount,
          gstRate,
          cgstRate,
          cgstAmount,
          sgstRate,
          sgstAmount,
          igstRate,
          igstAmount,
          lineTax,
          lineTotal
        });
      }

      calculatedTaxable = Number(calculatedTaxable.toFixed(2));
      calculatedCgst = Number(calculatedCgst.toFixed(2));
      calculatedSgst = Number(calculatedSgst.toFixed(2));
      calculatedIgst = Number(calculatedIgst.toFixed(2));
      calculatedTaxTotal = Number(calculatedTaxTotal.toFixed(2));

      let unroundedGrandTotal = (settings.tax_calculation_mode === 'inclusive')
        ? Math.max(0, calculatedSubtotal - totalBillDiscount)
        : Math.max(0, calculatedTaxable + calculatedTaxTotal);

      const roundedGrandTotal = Math.round(unroundedGrandTotal);
      const roundOff = Number((roundedGrandTotal - unroundedGrandTotal).toFixed(2));

      // Verify payments match grand total
      const totalPaid = payments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
      if (Math.abs(totalPaid - roundedGrandTotal) > 0.05) {
        throw new Error(`Total payment (₹${totalPaid.toFixed(2)}) must equal invoice grand total (₹${roundedGrandTotal.toFixed(2)})`);
      }

      // Generate Sequential Invoice Number
      const nextSeq = settings.invoice_next_seq || 1;
      const prefix = settings.invoice_prefix || 'AE/24-25/';
      const seqStr = String(nextSeq).padStart(4, '0');
      const invoiceNumber = `${prefix}${seqStr}`;

      await tx.execute({
        sql: 'UPDATE store_settings SET invoice_next_seq = invoice_next_seq + 1 WHERE id = 1',
        args: []
      });

      let invoiceType = 'RETAIL';
      if (isGstRegistered) {
        invoiceType = customer_gstin ? 'TAX_INVOICE' : 'RETAIL_GST';
      }

      // Auto-sync walk-in customer phone into 360° CRM
      let resolvedCustomerId = customer_id || null;
      if (!resolvedCustomerId && customer_phone) {
        resolvedCustomerId = await upsertCustomerByPhone(tx, {
          name: customer_name || 'Walk-in Customer',
          phone: customer_phone,
          gstin: customer_gstin || null,
          state_code: customer_state_code,
          source: 'POS'
        });
      }

      // Insert Invoice record
      const nowIso = new Date().toISOString();
      const invoiceInfo = await tx.execute({
        sql: `INSERT INTO invoices (
                invoice_number, invoice_date, customer_id, customer_name, customer_phone, customer_gstin, customer_state_code,
                cashier_id, cashier_name, invoice_type, is_interstate,
                subtotal, discount_total, taxable_amount, cgst_amount, sgst_amount, igst_amount, tax_total,
                round_off, grand_total, status, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)`,
        args: [
          invoiceNumber,
          nowIso,
          resolvedCustomerId,
          customer_name || 'Walk-in Customer',
          customer_phone || null,
          customer_gstin || null,
          customer_state_code,
          req.user!.id,
          req.user!.name,
          invoiceType,
          isInterstate ? 1 : 0,
          calculatedSubtotal,
          totalBillDiscount,
          calculatedTaxable,
          calculatedCgst,
          calculatedSgst,
          calculatedIgst,
          calculatedTaxTotal,
          roundOff,
          roundedGrandTotal,
          notes || null
        ]
      });

      const invoiceId = Number(invoiceInfo.lastInsertRowid);

      // Insert Items and Deduct Stock
      for (const vItem of validatedItems) {
        await tx.execute({
          sql: `INSERT INTO invoice_items (
                  invoice_id, product_id, variant_id, product_name, design_code, size, color, sku, barcode,
                  hsn_code, quantity, unit_price, cost_price, discount_amount, taxable_amount,
                  gst_rate, cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount, total_tax, line_total
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            invoiceId,
            vItem.variant.product_id,
            vItem.variant.id,
            vItem.variant.product_name,
            vItem.variant.design_code,
            vItem.variant.size,
            vItem.variant.color,
            vItem.variant.sku,
            vItem.variant.barcode,
            vItem.variant.hsn_code,
            vItem.quantity,
            vItem.unitPrice,
            vItem.costPrice,
            vItem.discountAmount,
            vItem.taxableAmount,
            vItem.gstRate,
            vItem.cgstRate,
            vItem.cgstAmount,
            vItem.sgstRate,
            vItem.sgstAmount,
            vItem.igstRate,
            vItem.igstAmount,
            vItem.lineTax,
            vItem.lineTotal
          ]
        });

        const prevStock = vItem.variant.stock_quantity;
        const newStock = prevStock - vItem.quantity;

        await tx.execute({
          sql: 'UPDATE product_variants SET stock_quantity = stock_quantity - ? WHERE id = ?',
          args: [vItem.quantity, vItem.variant.id]
        });

        await tx.execute({
          sql: `INSERT INTO stock_movements (
                  variant_id, movement_type, quantity_change, previous_stock, new_stock, reference_id, reason, user_id
                ) VALUES (?, 'SALE', ?, ?, ?, ?, ?, ?)`,
          args: [
            vItem.variant.id,
            -vItem.quantity,
            prevStock,
            newStock,
            invoiceNumber,
            `Sale on invoice ${invoiceNumber}`,
            req.user!.id
          ]
        });
      }

      // Record Payments
      for (const p of payments) {
        await tx.execute({
          sql: `INSERT INTO payments (
                  invoice_id, payment_mode, amount, tendered_amount, change_returned, reference_no
                ) VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            invoiceId,
            p.payment_mode,
            Number(p.amount) || 0,
            Number(p.tendered_amount) || Number(p.amount) || 0,
            Number(p.change_returned) || 0,
            p.reference_no || null
          ]
        });

        if (p.payment_mode === 'CREDIT' && resolvedCustomerId) {
          await tx.execute({
            sql: 'UPDATE customers SET credit_balance = credit_balance + ? WHERE id = ?',
            args: [Number(p.amount), resolvedCustomerId]
          });
        }
      }

      if (held_cart_id) {
        await tx.execute({ sql: 'DELETE FROM held_carts WHERE id = ?', args: [held_cart_id] });
      }

      await tx.execute({
        sql: `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
              VALUES (?, 'SALE_CHECKOUT', 'invoice', ?, ?)`,
        args: [req.user!.id, invoiceNumber, `Invoice ${invoiceNumber} created. Grand Total: ₹${roundedGrandTotal}`]
      });

      return {
        invoiceId,
        invoiceNumber,
        grandTotal: roundedGrandTotal
      };
    });

    res.status(201).json({
      message: 'Sale finalized successfully',
      ...result
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Helper to determine local LAN IPv4
function getLocalIpAddress(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// 1. Get host info for QR code connection
router.get('/mobile-scanner/host-info', (req: Request, res: Response) => {
  const localIp = getLocalIpAddress();
  const port = process.env.VITE_PORT || 3000;
  res.json({
    localIp,
    port,
    scannerUrl: `http://${localIp}:${port}/?view=mobile-scanner`
  });
});

// 2. Mobile client pushes a scanned barcode
router.post('/mobile-scanner/send', async (req: Request, res: Response) => {
  try {
    const { sessionId, barcode } = req.body;
    if (!sessionId || !barcode) {
      return res.status(400).json({ error: 'sessionId and barcode are required' });
    }

    const cleanBarcode = String(barcode).trim();

    // Look up product variant info to return immediately to phone
    const variant = await queryOne<any>(`
      SELECT pv.*, p.name as product_name, p.category, p.brand, p.hsn_code, p.gst_rate
      FROM product_variants pv
      JOIN products p ON pv.product_id = p.id
      WHERE pv.barcode = ? OR pv.sku = ?
      LIMIT 1
    `, [cleanBarcode, cleanBarcode]);

    const event = {
      barcode: cleanBarcode,
      timestamp: Date.now(),
      variant: variant || null
    };

    // Store in history
    if (!scannerRecentEvents.has(sessionId)) {
      scannerRecentEvents.set(sessionId, []);
    }
    const history = scannerRecentEvents.get(sessionId)!;
    history.push(event);
    if (history.length > 50) history.shift();

    // Broadcast to SSE clients
    const clients = scannerClients.get(sessionId);
    if (clients && clients.size > 0) {
      const payload = `data: ${JSON.stringify(event)}\n\n`;
      clients.forEach((client) => {
        try {
          client.write(payload);
        } catch (e) {
          clients.delete(client);
        }
      });
    }

    res.json({
      success: true,
      scanned: cleanBarcode,
      variant: variant || null
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. POS desktop listens for scans via Server-Sent Events (SSE)
router.get('/mobile-scanner/stream/:sessionId', (req: Request, res: Response) => {
  const { sessionId } = req.params;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  if (!scannerClients.has(sessionId)) {
    scannerClients.set(sessionId, new Set());
  }
  const clients = scannerClients.get(sessionId)!;
  clients.add(res);

  // Send initial ping
  res.write(`data: ${JSON.stringify({ type: 'connected', sessionId })}\n\n`);

  // Heartbeat to keep connection alive
  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch (e) {
      clearInterval(heartbeat);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
    if (clients.size === 0) {
      scannerClients.delete(sessionId);
    }
  });
});

// 4. Fallback Polling endpoint
router.get('/mobile-scanner/poll/:sessionId', (req: Request, res: Response) => {
  const { sessionId } = req.params;
  const since = Number(req.query.since) || 0;
  const history = scannerRecentEvents.get(sessionId) || [];
  const fresh = history.filter((e) => e.timestamp > since);
  res.json({ events: fresh, serverTime: Date.now() });
});

// 5. SPOT STOCK-IN: Create new product & variant with stock on-the-fly during POS billing
router.post('/quick-item-and-stock', requireAuth, async (req: Request, res: Response) => {
  try {
    const {
      name,
      category_id,
      brand = 'Aavni',
      design_code,
      fabric,
      hsn_code = '6204',
      gst_rate = 5.0,
      supplier_id,
      size = 'Free Size',
      color = 'Multi',
      purchase_cost = 0,
      selling_price,
      mrp,
      stock_quantity = 1,
      barcode: customBarcode
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Product name is required' });
    }
    const sellPrice = Number(selling_price);
    if (!sellPrice || sellPrice <= 0) {
      return res.status(400).json({ error: 'Valid selling price is required' });
    }

    const totalStock = Math.max(1, parseInt(stock_quantity, 10) || 1);
    const costPrice = Math.max(0, Number(purchase_cost) || 0);
    const mrpPrice = mrp ? Math.max(sellPrice, Number(mrp)) : sellPrice;

    const resultVariant = await withTransaction(async (tx) => {
      // 1. Resolve Design Code
      const cleanDesign = (design_code && design_code.trim())
        ? design_code.trim().toUpperCase()
        : `AAV-${Math.floor(1000 + Math.random() * 9000)}`;

      // 2. Check if product with this design code already exists
      let product = (await tx.execute({
        sql: 'SELECT id, name, design_code, category_id, brand, fabric, hsn_code, gst_rate FROM products WHERE UPPER(design_code) = ? LIMIT 1',
        args: [cleanDesign]
      })).rows[0] as any;

      let productId: number;
      if (product) {
        productId = product.id;
      } else {
        const prodInfo = await tx.execute({
          sql: `INSERT INTO products (
                  name, category_id, brand, design_code, description, fabric, hsn_code, gst_rate, supplier_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            name.trim(),
            category_id || null,
            brand.trim() || 'Aavni',
            cleanDesign,
            'Spot Stock-In during billing',
            fabric ? fabric.trim() : 'Ethnic Fabric',
            hsn_code || '6204',
            Number(gst_rate) || 5.0,
            supplier_id || null
          ]
        });
        productId = Number(prodInfo.lastInsertRowid);
      }

      // 3. Generate unique Barcode & SKU
      let finalBarcode = customBarcode ? customBarcode.trim() : '';
      if (!finalBarcode) {
        // Generate a collision-free 12-digit numeric barcode
        let isUnique = false;
        let attempts = 0;
        while (!isUnique && attempts < 10) {
          attempts++;
          const candidate = `890${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;
          const existing = (await tx.execute({
            sql: 'SELECT id FROM product_variants WHERE barcode = ?',
            args: [candidate]
          })).rows[0];
          if (!existing) {
            finalBarcode = candidate;
            isUnique = true;
          }
        }
        if (!finalBarcode) finalBarcode = `BC-${Date.now()}`;
      } else {
        // If custom barcode provided, check if it already exists
        const existing = (await tx.execute({
          sql: 'SELECT id FROM product_variants WHERE barcode = ?',
          args: [finalBarcode]
        })).rows[0];
        if (existing) {
          throw new Error(`Barcode "${finalBarcode}" is already assigned to another item in the system`);
        }
      }

      // Generate clean SKU
      const cleanSize = (size || 'FS').toString().trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      const cleanColor = (color || 'STD').toString().trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      let baseSku = `${cleanDesign.replace(/[^A-Z0-9]/g, '')}-${cleanSize}-${cleanColor}`;
      let finalSku = baseSku;
      let skuExists = (await tx.execute({
        sql: 'SELECT id FROM product_variants WHERE sku = ?',
        args: [finalSku]
      })).rows[0];
      if (skuExists) {
        finalSku = `${baseSku}-${Math.floor(10 + Math.random() * 90)}`;
      }

      // 4. Insert Variant
      const varInfo = await tx.execute({
        sql: `INSERT INTO product_variants (
                product_id, sku, barcode, size, color, purchase_cost, selling_price, mrp, stock_quantity, reorder_threshold
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 3)`,
        args: [
          productId,
          finalSku,
          finalBarcode,
          (size || 'Free Size').trim(),
          (color || 'Multi').trim(),
          costPrice,
          sellPrice,
          mrpPrice,
          totalStock
        ]
      });
      const variantId = Number(varInfo.lastInsertRowid);

      // 5. Record Stock Movement Audit
      await tx.execute({
        sql: `INSERT INTO stock_movements (
                variant_id, movement_type, quantity_change, previous_stock, new_stock, reference_id, reason, user_id
              ) VALUES (?, 'PURCHASE', ?, 0, ?, 'SPOT_STOCK_IN', 'Spot Stock-In during POS Billing', ?)`,
        args: [variantId, totalStock, totalStock, req.user!.id]
      });

      // 6. Fetch complete variant data with product & category names
      const completeVariant = (await tx.execute({
        sql: `SELECT v.*, 
                p.name as product_name, p.brand, p.design_code, p.fabric, p.hsn_code, p.gst_rate,
                c.name as category_name
              FROM product_variants v
              JOIN products p ON v.product_id = p.id
              LEFT JOIN categories c ON p.category_id = c.id
              WHERE v.id = ?`,
        args: [variantId]
      })).rows[0] as any;

      return completeVariant;
    });

    res.status(201).json({
      success: true,
      message: 'Product & Stock registered successfully',
      variant: resultVariant
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// 6. SPOT TOP-UP: Rapidly increment stock for an existing item right from POS counter
router.post('/quick-stock-topup', requireAuth, async (req: Request, res: Response) => {
  try {
    const { variant_id, quantity, purchase_cost } = req.body;
    const variantId = Number(variant_id);
    const addQty = parseInt(quantity, 10);

    if (!variantId || !addQty || addQty <= 0) {
      return res.status(400).json({ error: 'Valid variant_id and positive quantity are required' });
    }

    const updatedVariant = await withTransaction(async (tx) => {
      const v = (await tx.execute({
        sql: 'SELECT stock_quantity, purchase_cost FROM product_variants WHERE id = ?',
        args: [variantId]
      })).rows[0] as any;

      if (!v) throw new Error('Variant not found');

      const prevStock = v.stock_quantity;
      const nextStock = prevStock + addQty;
      const newCost = (purchase_cost !== undefined && Number(purchase_cost) > 0)
        ? Number(purchase_cost)
        : v.purchase_cost;

      await tx.execute({
        sql: 'UPDATE product_variants SET stock_quantity = ?, purchase_cost = ? WHERE id = ?',
        args: [nextStock, newCost, variantId]
      });

      await tx.execute({
        sql: `INSERT INTO stock_movements (
                variant_id, movement_type, quantity_change, previous_stock, new_stock, reference_id, reason, user_id
              ) VALUES (?, 'PURCHASE', ?, ?, ?, 'SPOT_TOPUP', 'Counter Stock Inward during POS billing', ?)`,
        args: [variantId, addQty, prevStock, nextStock, req.user!.id]
      });

      const complete = (await tx.execute({
        sql: `SELECT v.*, 
                p.name as product_name, p.brand, p.design_code, p.fabric, p.hsn_code, p.gst_rate,
                c.name as category_name
              FROM product_variants v
              JOIN products p ON v.product_id = p.id
              LEFT JOIN categories c ON p.category_id = c.id
              WHERE v.id = ?`,
        args: [variantId]
      })).rows[0] as any;

      return complete;
    });

    res.json({
      success: true,
      message: `Stock increased by +${addQty} units`,
      variant: updatedVariant
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
