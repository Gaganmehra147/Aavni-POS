import { Router, Request, Response } from 'express';
import { queryAll, queryOne, run, withTransaction } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

// List Invoices
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { start_date, end_date, search, status, limit = 100 } = req.query;

    let query = `
      SELECT i.*, 
        (SELECT GROUP_CONCAT(DISTINCT payment_mode) FROM payments WHERE invoice_id = i.id) as payment_modes,
        (SELECT COUNT(*) FROM invoice_items WHERE invoice_id = i.id) as item_count
      FROM invoices i
      WHERE 1=1
    `;
    const params: any[] = [];

    if (start_date) {
      query += ` AND date(i.invoice_date) >= date(?)`;
      params.push(start_date);
    }
    if (end_date) {
      query += ` AND date(i.invoice_date) <= date(?)`;
      params.push(end_date);
    }
    if (status) {
      query += ` AND i.status = ?`;
      params.push(status);
    }
    if (search) {
      query += ` AND (i.invoice_number LIKE ? OR i.customer_name LIKE ? OR i.customer_phone LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    query += ` ORDER BY i.id DESC LIMIT ?`;
    params.push(Number(limit));

    const invoices = await queryAll(query, params);
    res.json({ invoices });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single invoice complete details
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const isNum = !isNaN(Number(id));

    const invoice = await (isNum
      ? queryOne('SELECT * FROM invoices WHERE id = ?', [Number(id)])
      : queryOne('SELECT * FROM invoices WHERE invoice_number = ?', [id]));

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const items = await queryAll('SELECT * FROM invoice_items WHERE invoice_id = ?', [invoice.id]);
    const payments = await queryAll('SELECT * FROM payments WHERE invoice_id = ?', [invoice.id]);
    const store = await queryOne('SELECT * FROM store_settings WHERE id = 1');

    res.json({
      invoice,
      items,
      payments,
      store
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Audit log a reprint
router.post('/:id/reprint-log', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    await run(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'REPRINT_INVOICE', 'invoice', ?, 'Invoice printed/reprinted')`,
      [req.user!.id, String(id)]
    );

    res.json({ message: 'Reprint logged' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin-only: Delete a false/mistake invoice, restore stock, reverse credit balance, and log audit
router.delete('/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const invoiceId = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({ error: 'Invalid invoice ID' });
    }

    const deletedInfo = await withTransaction(async (tx) => {
      const invRes = await tx.execute({ sql: 'SELECT * FROM invoices WHERE id = ?', args: [invoiceId] });
      const invoice = invRes.rows[0] as any;
      if (!invoice) {
        throw new Error('NOT_FOUND:Invoice not found');
      }

      const retRes = await tx.execute({
        sql: 'SELECT COUNT(*) as cnt FROM returns WHERE original_invoice_id = ?',
        args: [invoiceId]
      });
      if (Number((retRes.rows[0] as any)?.cnt || 0) > 0) {
        throw new Error('HAS_RETURNS:Cannot delete an invoice that already has sales returns processed against it.');
      }

      const itemsRes = await tx.execute({
        sql: 'SELECT * FROM invoice_items WHERE invoice_id = ?',
        args: [invoiceId]
      });

      for (const item of itemsRes.rows as any[]) {
        const qty = Number(item.quantity) || 0;
        if (item.variant_id && qty > 0) {
          const vRes = await tx.execute({
            sql: 'SELECT stock_quantity FROM product_variants WHERE id = ?',
            args: [item.variant_id]
          });
          const variant = vRes.rows[0] as any;
          if (variant) {
            const prevStock = Number(variant.stock_quantity) || 0;
            const newStock = prevStock + qty;
            await tx.execute({
              sql: 'UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?',
              args: [qty, item.variant_id]
            });
            await tx.execute({
              sql: `INSERT INTO stock_movements (
                      variant_id, movement_type, quantity_change, previous_stock, new_stock, reference_id, reason, user_id
                    ) VALUES (?, 'ADJUSTMENT', ?, ?, ?, ?, ?, ?)`,
              args: [
                item.variant_id,
                qty,
                prevStock,
                newStock,
                invoice.invoice_number,
                `Stock restored on Admin deletion of false invoice ${invoice.invoice_number}`,
                req.user!.id
              ]
            });
          }
        }
      }

      const payRes = await tx.execute({
        sql: "SELECT COALESCE(SUM(amount), 0) as credit_amt FROM payments WHERE invoice_id = ? AND payment_mode = 'CREDIT'",
        args: [invoiceId]
      });
      const creditAmt = Number((payRes.rows[0] as any)?.credit_amt || 0);
      if (creditAmt > 0 && invoice.customer_id) {
        await tx.execute({
          sql: 'UPDATE customers SET credit_balance = MAX(0, credit_balance - ?) WHERE id = ?',
          args: [creditAmt, invoice.customer_id]
        });
      }

      await tx.execute({ sql: 'DELETE FROM invoices WHERE id = ?', args: [invoiceId] });

      await tx.execute({
        sql: `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
              VALUES (?, 'DELETE_INVOICE', 'invoice', ?, ?)`,
        args: [
          req.user!.id,
          invoice.invoice_number,
          `Admin deleted false invoice ${invoice.invoice_number} (${invoice.customer_name}, ₹${invoice.grand_total})`
        ]
      });

      return {
        invoiceNumber: invoice.invoice_number,
        customerName: invoice.customer_name,
        grandTotal: Number(invoice.grand_total) || 0
      };
    });

    res.json({
      message: `Invoice ${deletedInfo.invoiceNumber} deleted and stock restored`,
      ...deletedInfo
    });
  } catch (error: any) {
    const msg = String(error?.message || 'Failed to delete invoice');
    if (msg.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ error: msg.replace('NOT_FOUND:', '') });
    }
    if (msg.startsWith('HAS_RETURNS:')) {
      return res.status(400).json({ error: msg.replace('HAS_RETURNS:', '') });
    }
    res.status(500).json({ error: msg });
  }
});

export default router;
