import { Transaction } from '@libsql/client';

export interface CheckoutLineInput {
  variant_id: number;
  quantity: number;
  custom_size_note?: string;
}

export interface ComputedOrderSummary {
  items: Array<{
    variant: any;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
    customSizeNote?: string;
  }>;
  isInternational: boolean;
  subtotalInr: number;
  discountInr: number;
  couponCode: string | null;
  shippingInr: number;
  taxTotalInr: number;
  grandTotalInr: number;
  paidNowInr: number;
  balanceDueInr: number;
}

/**
 * Validates cart stock, applies active coupon, calculates domestic/international shipping & payment split.
 */
export async function computeOnlineOrderSummary(
  tx: Transaction,
  rawItems: CheckoutLineInput[],
  options: {
    country: string;
    couponCode?: string | null;
    paymentMethod: 'PREPAID' | 'PARTIAL_COD' | 'COD';
    settings: any;
  }
): Promise<ComputedOrderSummary> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('Your shopping bag is empty');
  }

  const cleanCountry = (options.country || 'India').trim();
  const isInternational = cleanCountry.toLowerCase() !== 'india';
  if (isInternational && !options.settings?.enable_international) {
    throw new Error('International shipping is currently disabled');
  }

  let subtotalInr = 0;
  let taxTotalInr = 0;
  const computedItems: ComputedOrderSummary['items'] = [];

  for (const item of rawItems) {
    const qty = Math.max(1, parseInt(String(item.quantity), 10) || 1);
    const variant = (
      await tx.execute({
        sql: `SELECT v.*, p.name as product_name, p.design_code, p.hsn_code, p.gst_rate, p.online_price
              FROM product_variants v
              JOIN products p ON v.product_id = p.id
              WHERE v.id = ? AND v.is_active = 1 AND p.is_active = 1`,
        args: [item.variant_id]
      })
    ).rows[0] as any;

    if (!variant) {
      throw new Error(`Selected product variant (#${item.variant_id}) is no longer available`);
    }

    const freeStock = Math.max(0, (Number(variant.stock_quantity) || 0) - (Number(variant.reserved_quantity) || 0));
    if (freeStock < qty) {
      throw new Error(
        `Sorry, "${variant.product_name}" (${variant.size}) only has ${freeStock} unit(s) available right now.`
      );
    }

    const unitPriceInr = Number(variant.online_price || variant.selling_price) || 0;
    const lineTotalInr = Number((unitPriceInr * qty).toFixed(2));
    subtotalInr += lineTotalInr;

    if (!isInternational) {
      const gstRate = Number(variant.gst_rate) || 5.0;
      const taxable = lineTotalInr / (1 + gstRate / 100);
      taxTotalInr += lineTotalInr - taxable;
    }

    computedItems.push({
      variant,
      quantity: qty,
      unitPriceInr,
      lineTotalInr,
      customSizeNote: item.custom_size_note ? String(item.custom_size_note).trim() : undefined
    });
  }

  // Coupon discount
  let discountInr = 0;
  let appliedCoupon: string | null = null;
  if (options.couponCode && options.couponCode.trim()) {
    const code = options.couponCode.trim().toUpperCase();
    const coupon = (
      await tx.execute({
        sql: `SELECT * FROM coupons
              WHERE UPPER(code) = ? AND is_active = 1
                AND (expires_at IS NULL OR date(expires_at) >= date('now', 'localtime'))`,
        args: [code]
      })
    ).rows[0] as any;

    if (!coupon) {
      throw new Error(`Coupon "${code}" is invalid or expired`);
    }
    if (subtotalInr < (Number(coupon.min_order_inr) || 0)) {
      throw new Error(`Coupon "${code}" requires a minimum order of ₹${coupon.min_order_inr}`);
    }

    if (coupon.discount_type === 'PERCENT') {
      discountInr = (subtotalInr * Number(coupon.discount_value)) / 100;
      if (coupon.max_discount_inr) {
        discountInr = Math.min(discountInr, Number(coupon.max_discount_inr));
      }
    } else {
      discountInr = Number(coupon.discount_value) || 0;
    }
    discountInr = Math.min(subtotalInr, Math.round(discountInr));
    appliedCoupon = coupon.code;
  }

  // Shipping charges
  let shippingInr = 0;
  const netMerchandise = Math.max(0, subtotalInr - discountInr);
  if (isInternational) {
    const freeAbove = Number(options.settings?.intl_free_above_inr) || 25000;
    const flatIntl = Number(options.settings?.intl_shipping_flat_inr) || 2800;
    shippingInr = netMerchandise >= freeAbove ? 0 : flatIntl;
  } else {
    shippingInr = Number(options.settings?.domestic_shipping_inr) || 0;
  }

  const grandTotalInr = Math.round(netMerchandise + shippingInr);

  // Payment split rules
  let paidNowInr = grandTotalInr;
  let balanceDueInr = 0;
  if (options.paymentMethod === 'PARTIAL_COD') {
    if (isInternational) {
      throw new Error('Cash on Delivery is only available within India. Please choose Online Prepaid.');
    }
    if (!options.settings?.enable_partial_cod) {
      throw new Error('Partial COD is currently disabled');
    }
    const tokenAmt = Math.min(grandTotalInr, Number(options.settings?.token_advance_amount) || 1000);
    paidNowInr = tokenAmt;
    balanceDueInr = Math.max(0, grandTotalInr - tokenAmt);
  } else if (options.paymentMethod === 'COD') {
    if (isInternational) {
      throw new Error('Cash on Delivery is only available within India.');
    }
    if (!options.settings?.enable_full_cod) {
      throw new Error('Full Cash on Delivery is disabled. Please choose Prepaid or Token Advance.');
    }
    paidNowInr = 0;
    balanceDueInr = grandTotalInr;
  }

  return {
    items: computedItems,
    isInternational,
    subtotalInr: Number(subtotalInr.toFixed(2)),
    discountInr: Number(discountInr.toFixed(2)),
    couponCode: appliedCoupon,
    shippingInr: Number(shippingInr.toFixed(2)),
    taxTotalInr: Number(taxTotalInr.toFixed(2)),
    grandTotalInr,
    paidNowInr,
    balanceDueInr
  };
}

/**
 * Deducts inventory and generates a linked POS/GST/Export invoice when an online order is confirmed.
 */
export async function finalizeOnlineOrderInTx(
  tx: Transaction,
  orderId: number,
  options: { paymentRef?: string; paidAmountInr?: number }
) {
  const order = (
    await tx.execute({ sql: 'SELECT * FROM online_orders WHERE id = ?', args: [orderId] })
  ).rows[0] as any;
  if (!order) throw new Error('Online order not found');

  // Avoid double stock deduction if already finalized
  if (order.invoice_id) {
    return { invoiceId: order.invoice_id, alreadyFinalized: true };
  }

  const orderItems = (
    await tx.execute({ sql: 'SELECT * FROM online_order_items WHERE order_id = ?', args: [orderId] })
  ).rows as any[];

  const settings = (
    await tx.execute({ sql: 'SELECT * FROM store_settings WHERE id = 1', args: [] })
  ).rows[0] as any;

  // 1. Deduct stock and log movement
  for (const item of orderItems) {
    const v = (
      await tx.execute({ sql: 'SELECT * FROM product_variants WHERE id = ?', args: [item.variant_id] })
    ).rows[0] as any;

    if (v) {
      const prev = Number(v.stock_quantity) || 0;
      const next = Math.max(0, prev - Number(item.quantity));
      await tx.execute({
        sql: 'UPDATE product_variants SET stock_quantity = ? WHERE id = ?',
        args: [next, item.variant_id]
      });
      await tx.execute({
        sql: `INSERT INTO stock_movements (
                variant_id, movement_type, quantity_change, previous_stock, new_stock, reference_id, reason
              ) VALUES (?, 'SALE', ?, ?, ?, ?, ?)`,
        args: [
          item.variant_id,
          -Number(item.quantity),
          prev,
          next,
          order.order_number,
          `Online Order ${order.order_number} (${order.country})`
        ]
      });
    }
  }

  // 2. Generate linked GST / Zero-Rated Export Invoice
  const nextSeq = settings?.invoice_next_seq || 1;
  const prefix = settings?.invoice_prefix || 'AE/24-25/';
  const invoiceNumber = `${prefix}${String(nextSeq).padStart(4, '0')}`;
  await tx.execute({
    sql: 'UPDATE store_settings SET invoice_next_seq = invoice_next_seq + 1 WHERE id = 1',
    args: []
  });

  const isInterstate =
    !order.is_international &&
    order.state &&
    settings?.state &&
    order.state.trim().toLowerCase() !== settings.state.trim().toLowerCase();

  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  let totalTax = 0;

  const invoiceLines: any[] = [];
  for (const item of orderItems) {
    const v = (
      await tx.execute({
        sql: 'SELECT sku, barcode, purchase_cost FROM product_variants WHERE id = ?',
        args: [item.variant_id]
      })
    ).rows[0] as any;

    const lineGross = Number(item.line_total_inr) || 0;
    const gstRate = order.is_international ? 0 : Number(item.gst_rate) || 5.0;
    const taxable = order.is_international ? lineGross : lineGross / (1 + gstRate / 100);
    const tax = order.is_international ? 0 : lineGross - taxable;
    const cgst = !order.is_international && !isInterstate ? tax / 2 : 0;
    const sgst = !order.is_international && !isInterstate ? tax / 2 : 0;
    const igst = !order.is_international && isInterstate ? tax : 0;

    totalTaxable += taxable;
    totalCgst += cgst;
    totalSgst += sgst;
    totalIgst += igst;
    totalTax += tax;

    invoiceLines.push({
      item,
      v,
      taxable: Number(taxable.toFixed(2)),
      gstRate,
      cgstRate: !order.is_international && !isInterstate ? gstRate / 2 : 0,
      cgst: Number(cgst.toFixed(2)),
      sgstRate: !order.is_international && !isInterstate ? gstRate / 2 : 0,
      sgst: Number(sgst.toFixed(2)),
      igstRate: !order.is_international && isInterstate ? gstRate : 0,
      igst: Number(igst.toFixed(2)),
      tax: Number(tax.toFixed(2)),
      lineGross
    });
  }

  const invoiceType = order.is_international
    ? 'EXPORT_LUT'
    : settings?.is_gst_registered
    ? 'RETAIL_GST'
    : 'RETAIL';

  const nowIso = new Date().toISOString();
  const invRes = await tx.execute({
    sql: `INSERT INTO invoices (
            invoice_number, invoice_date, customer_id, customer_name, customer_phone, customer_state_code,
            cashier_name, invoice_type, is_interstate, subtotal, discount_total, taxable_amount,
            cgst_amount, sgst_amount, igst_amount, tax_total, round_off, grand_total, status, notes
          ) VALUES (?, ?, ?, ?, ?, ?, 'Online Storefront', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'COMPLETED', ?)`,
    args: [
      invoiceNumber,
      nowIso,
      order.customer_id || null,
      order.customer_name,
      order.customer_phone,
      order.is_international ? '96' : '23',
      invoiceType,
      isInterstate ? 1 : 0,
      order.subtotal_inr,
      order.discount_inr,
      Number(totalTaxable.toFixed(2)),
      Number(totalCgst.toFixed(2)),
      Number(totalSgst.toFixed(2)),
      Number(totalIgst.toFixed(2)),
      Number(totalTax.toFixed(2)),
      order.grand_total_inr,
      `Web Order ${order.order_number}${order.is_international && settings?.gst_lut_number ? ` | Export LUT: ${settings.gst_lut_number}` : ''}`
    ]
  });

  const invoiceId = Number(invRes.lastInsertRowid);

  for (const line of invoiceLines) {
    await tx.execute({
      sql: `INSERT INTO invoice_items (
              invoice_id, product_id, variant_id, product_name, design_code, size, color, sku, barcode,
              hsn_code, quantity, unit_price, cost_price, discount_amount, taxable_amount,
              gst_rate, cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount, total_tax, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        invoiceId,
        line.item.product_id,
        line.item.variant_id,
        line.item.product_name,
        line.item.design_code,
        line.item.size,
        line.item.color,
        line.v?.sku || line.item.design_code,
        line.v?.barcode || line.item.design_code,
        line.item.hsn_code || '6204',
        line.item.quantity,
        line.item.unit_price_inr,
        line.v?.purchase_cost || 0,
        line.taxable,
        line.gstRate,
        line.cgstRate,
        line.cgst,
        line.sgstRate,
        line.sgst,
        line.igstRate,
        line.igst,
        line.tax,
        line.lineGross
      ]
    });
  }

  const paidAmt = options.paidAmountInr ?? (Number(order.paid_amount_inr) || 0);
  if (paidAmt > 0) {
    await tx.execute({
      sql: `INSERT INTO payments (invoice_id, payment_mode, amount, reference_no)
            VALUES (?, 'RAZORPAY', ?, ?)`,
      args: [invoiceId, paidAmt, options.paymentRef || order.razorpay_payment_id || order.order_number]
    });
  }
  if ((Number(order.balance_due_inr) || 0) > 0) {
    await tx.execute({
      sql: `INSERT INTO payments (invoice_id, payment_mode, amount, reference_no)
            VALUES (?, 'COD_DUE', ?, ?)`,
      args: [invoiceId, Number(order.balance_due_inr), order.order_number]
    });
  }

  await tx.execute({
    sql: 'UPDATE online_orders SET invoice_id = ? WHERE id = ?',
    args: [invoiceId, orderId]
  });

  return { invoiceId, invoiceNumber, alreadyFinalized: false };
}
