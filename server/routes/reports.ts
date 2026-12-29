import { Router, Request, Response } from 'express';
import { queryAll, queryOne } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { computeCarryForwardDrawerSummary } from '../services/cashDrawerService';

const router = Router();

/**
 * Universal Date Range Resolver (IST: UTC + 5:30)
 * Ensures dates are perfectly aligned with Indian Standard Time regardless of server timezone.
 */
export function getReportDateRange(range?: string, start_date?: any, end_date?: any) {
  const now = new Date();
  const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
  const istNow = new Date(utcMs + (5.5 * 3600000));

  const toYMD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = toYMD(istNow);

  if (range === 'yesterday') {
    const yest = new Date(istNow);
    yest.setDate(yest.getDate() - 1);
    const yestStr = toYMD(yest);
    return { startDate: yestStr, endDate: yestStr, label: 'Yesterday', rangeKey: 'yesterday' };
  } else if (range === 'week') {
    const weekStart = new Date(istNow);
    weekStart.setDate(weekStart.getDate() - 6);
    return { startDate: toYMD(weekStart), endDate: todayStr, label: 'This Week (Last 7 Days)', rangeKey: 'week' };
  } else if (range === 'month') {
    const monthStart = `${istNow.getFullYear()}-${String(istNow.getMonth() + 1).padStart(2, '0')}-01`;
    return { startDate: monthStart, endDate: todayStr, label: 'This Month', rangeKey: 'month' };
  } else if (range === 'custom' && start_date && end_date) {
    return { startDate: String(start_date).trim(), endDate: String(end_date).trim(), label: 'Custom Range', rangeKey: 'custom' };
  } else {
    // Default: 'today'
    return { startDate: todayStr, endDate: todayStr, label: 'Today', rangeKey: 'today' };
  }
}

// 1. Dashboard Summary & Analytics
router.get('/dashboard', requireAuth, async (req: Request, res: Response) => {
  try {
    const { range = 'today', start_date, end_date } = req.query;
    const { startDate, endDate, label, rangeKey } = getReportDateRange(range as string, start_date, end_date);

    // Filter SQL matching invoice dates in Indian Standard Time
    const invoiceDateFilter = `
      COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) >= date(?) 
      AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) <= date(?)
    `;
    const returnDateFilter = `
      COALESCE(date(datetime(r.return_date, '+05:30')), date(r.return_date)) >= date(?) 
      AND COALESCE(date(datetime(r.return_date, '+05:30')), date(r.return_date)) <= date(?)
    `;
    const expenseDateFilter = `
      COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) >= date(?)
      AND COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) <= date(?)
    `;

    const salesMetrics = (await queryOne(`
      SELECT 
        COUNT(i.id) as bills_count,
        COALESCE(SUM(i.subtotal), 0) as gross_sales,
        COALESCE(SUM(i.discount_total), 0) as total_discounts,
        COALESCE(SUM(i.taxable_amount), 0) as total_taxable,
        COALESCE(SUM(i.tax_total), 0) as total_tax,
        COALESCE(SUM(i.grand_total), 0) as net_sales
      FROM invoices i
      WHERE i.status = 'COMPLETED' AND ${invoiceDateFilter}
    `, [startDate, endDate])) || { bills_count: 0, gross_sales: 0, total_discounts: 0, total_taxable: 0, total_tax: 0, net_sales: 0 };

    const returnsMetrics = (await queryOne(`
      SELECT 
        COUNT(r.id) as return_count,
        COALESCE(SUM(r.total_refund_amount), 0) as total_refunds,
        COALESCE(SUM(CASE WHEN UPPER(r.refund_mode) = 'CASH' THEN r.total_refund_amount ELSE 0 END), 0) as cash_refunds
      FROM returns r
      WHERE ${returnDateFilter}
    `, [startDate, endDate])) || { return_count: 0, total_refunds: 0, cash_refunds: 0 };

    const expenseMetrics = (await queryOne<any>(`
      SELECT
        COUNT(e.id) as expense_count,
        COALESCE(SUM(e.amount), 0) as total_expenses,
        COALESCE(SUM(CASE WHEN UPPER(e.payment_mode) = 'CASH' THEN e.amount ELSE 0 END), 0) as cash_expenses,
        COALESCE(SUM(CASE WHEN UPPER(e.payment_mode) != 'CASH' THEN e.amount ELSE 0 END), 0) as non_cash_expenses
      FROM expenses e
      WHERE ${expenseDateFilter}
    `, [startDate, endDate])) || { expense_count: 0, total_expenses: 0, cash_expenses: 0, non_cash_expenses: 0 };

    const periodExpenses = await queryAll(`
      SELECT e.*, u.name as recorded_by_name
      FROM expenses e
      LEFT JOIN users u ON e.recorded_by = u.id
      WHERE ${expenseDateFilter}
      ORDER BY e.expense_date DESC, e.id DESC
    `, [startDate, endDate]);

    const cashTakenDateFilter = `
      COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) >= date(?)
      AND COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) <= date(?)
    `;

    const periodCashTaken = await queryAll(`
      SELECT w.*, u.name as recorded_by_name
      FROM cash_withdrawals w
      LEFT JOIN users u ON w.recorded_by = u.id
      WHERE ${cashTakenDateFilter}
      ORDER BY w.withdrawal_date DESC, w.id DESC
    `, [startDate, endDate]);

    const paymentMetrics = await queryAll(`
      SELECT 
        p.payment_mode,
        COALESCE(SUM(p.amount), 0) as total_amount
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      WHERE i.status = 'COMPLETED' AND ${invoiceDateFilter}
      GROUP BY p.payment_mode
    `, [startDate, endDate]);

    const cogsMetrics = (await queryOne(`
      SELECT 
        COALESCE(SUM(ii.cost_price * ii.quantity), 0) as total_cogs
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      WHERE i.status = 'COMPLETED' AND ${invoiceDateFilter}
    `, [startDate, endDate])) || { total_cogs: 0 };

    const estimatedGrossProfit = Math.max(0, salesMetrics.total_taxable - cogsMetrics.total_cogs);

    const lowStockMetrics = (await queryOne(`
      SELECT 
        COUNT(CASE WHEN stock_quantity <= 0 THEN 1 END) as out_of_stock_count,
        COUNT(CASE WHEN stock_quantity > 0 AND stock_quantity <= reorder_threshold THEN 1 END) as low_stock_count
      FROM product_variants
      WHERE is_active = 1
    `)) || { low_stock_count: 0, out_of_stock_count: 0 };

    const topProducts = await queryAll(`
      SELECT 
        ii.product_name, ii.design_code, ii.size, ii.color,
        SUM(ii.quantity) as units_sold,
        SUM(ii.line_total) as revenue
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      WHERE i.status = 'COMPLETED' AND ${invoiceDateFilter}
      GROUP BY ii.variant_id
      ORDER BY units_sold DESC
      LIMIT 6
    `, [startDate, endDate]);

    const recentInvoices = await queryAll(`
      SELECT i.id, i.invoice_number, i.customer_name, i.grand_total, i.status, i.invoice_date, i.created_at,
        (SELECT GROUP_CONCAT(DISTINCT payment_mode) FROM payments WHERE invoice_id = i.id) as payment_modes
      FROM invoices i
      WHERE i.status = 'COMPLETED' AND ${invoiceDateFilter}
      ORDER BY i.id DESC
      LIMIT 10
    `, [startDate, endDate]);

    const pendingSupplierPayments = (await queryOne(`
      SELECT COALESCE(SUM(balance), 0) as total_supplier_debt FROM suppliers WHERE is_active = 1
    `)) || { total_supplier_debt: 0 };

    const pendingCustomerCredit = (await queryOne(`
      SELECT COALESCE(SUM(credit_balance), 0) as total_customer_credit FROM customers
    `)) || { total_customer_credit: 0 };

    const salesTrend = await queryAll(`
      SELECT 
        COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) as sale_date,
        COUNT(i.id) as bills,
        COALESCE(SUM(i.grand_total), 0) as total_sales
      FROM invoices i
      WHERE i.status = 'COMPLETED' AND ${invoiceDateFilter}
      GROUP BY sale_date
      ORDER BY sale_date ASC
    `, [startDate, endDate]);

    const drawerSummary = await computeCarryForwardDrawerSummary(startDate, endDate);
    const cashCollected = paymentMetrics
      .filter((p: any) => String(p.payment_mode || '').toUpperCase() === 'CASH')
      .reduce((sum: number, p: any) => sum + (Number(p.total_amount) || 0), 0);
    const cashRefunds = Number(returnsMetrics.cash_refunds) || 0;
    const cashExpenses = Number(expenseMetrics.cash_expenses) || 0;
    const totalExpenses = Number(expenseMetrics.total_expenses) || 0;
    const nonCashExpenses = Number(expenseMetrics.non_cash_expenses) || 0;
    const cashTaken = drawerSummary.cashTaken || 0;
    const periodNetCash = drawerSummary.periodNetCash;
    const openingDrawerCash = drawerSummary.openingDrawerCash;
    const closingDrawerCash = drawerSummary.closingDrawerCash;
    const netCashInHand = closingDrawerCash;

    res.json({
      dateRange: { startDate, endDate, label, rangeKey },
      metrics: {
        billsCount: salesMetrics.bills_count,
        grossSales: salesMetrics.gross_sales,
        discounts: salesMetrics.total_discounts,
        taxableSales: salesMetrics.total_taxable,
        taxCollected: salesMetrics.total_tax,
        netSales: salesMetrics.net_sales,
        returnsCount: returnsMetrics.return_count,
        refundsTotal: returnsMetrics.total_refunds,
        cashRefunds,
        cashCollected,
        totalExpenses,
        cashExpenses,
        nonCashExpenses,
        expenseCount: expenseMetrics.expense_count || 0,
        cashTaken,
        cashTakenCount: periodCashTaken.length,
        periodNetCash,
        openingDrawerCash,
        closingDrawerCash,
        netCashInHand,
        cogs: cogsMetrics.total_cogs,
        grossProfit: estimatedGrossProfit,
        lowStockCount: lowStockMetrics.low_stock_count,
        outOfStockCount: lowStockMetrics.out_of_stock_count,
        supplierDebt: pendingSupplierPayments.total_supplier_debt,
        customerCredit: pendingCustomerCredit.total_customer_credit
      },
      paymentBreakdown: paymentMetrics,
      periodExpenses,
      periodCashTaken,
      topProducts,
      recentInvoices,
      salesTrend
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. GST Sales & Tax Breakdown Report (Strictly filtered by date range)
router.get('/gst-report', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const { range = 'today', start_date, end_date } = req.query;
    const { startDate, endDate, label, rangeKey } = getReportDateRange(range as string, start_date, end_date);

    const filter = `
      i.status = 'COMPLETED'
      AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) >= date(?)
      AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) <= date(?)
    `;
    const params = [startDate, endDate];

    // Rate-wise GST breakdown
    const rateWise = await queryAll(`
      SELECT 
        ii.gst_rate,
        COALESCE(SUM(ii.taxable_amount), 0) as total_taxable,
        COALESCE(SUM(ii.cgst_amount), 0) as total_cgst,
        COALESCE(SUM(ii.sgst_amount), 0) as total_sgst,
        COALESCE(SUM(ii.igst_amount), 0) as total_igst,
        COALESCE(SUM(ii.total_tax), 0) as total_tax,
        COALESCE(SUM(ii.line_total), 0) as total_gross
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      WHERE ${filter}
      GROUP BY ii.gst_rate
      ORDER BY ii.gst_rate ASC
    `, params);

    // HSN-wise summary
    const hsnWise = await queryAll(`
      SELECT 
        ii.hsn_code,
        COALESCE(SUM(ii.quantity), 0) as total_quantity,
        COALESCE(SUM(ii.taxable_amount), 0) as total_taxable,
        COALESCE(SUM(ii.cgst_amount), 0) as total_cgst,
        COALESCE(SUM(ii.sgst_amount), 0) as total_sgst,
        COALESCE(SUM(ii.igst_amount), 0) as total_igst,
        COALESCE(SUM(ii.total_tax), 0) as total_tax,
        COALESCE(SUM(ii.line_total), 0) as total_amount
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      WHERE ${filter}
      GROUP BY ii.hsn_code
      ORDER BY total_amount DESC
    `, params);

    // Overall GST Totals for the period
    const totalTaxable = rateWise.reduce((sum, r) => sum + (Number(r.total_taxable) || 0), 0);
    const totalCgst = rateWise.reduce((sum, r) => sum + (Number(r.total_cgst) || 0), 0);
    const totalSgst = rateWise.reduce((sum, r) => sum + (Number(r.total_sgst) || 0), 0);
    const totalIgst = rateWise.reduce((sum, r) => sum + (Number(r.total_igst) || 0), 0);
    const totalTax = rateWise.reduce((sum, r) => sum + (Number(r.total_tax) || 0), 0);
    const totalGross = rateWise.reduce((sum, r) => sum + (Number(r.total_gross) || 0), 0);

    const drawerSummary = await computeCarryForwardDrawerSummary(startDate, endDate);
    const periodCashTaken = await queryAll(
      `SELECT w.*, u.name as recorded_by_name
       FROM cash_withdrawals w
       LEFT JOIN users u ON w.recorded_by = u.id
       WHERE COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) >= date(?)
         AND COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) <= date(?)
       ORDER BY w.withdrawal_date DESC, w.id DESC`,
      params
    );

    res.json({
      dateRange: { startDate, endDate, label, rangeKey },
      summary: {
        totalTaxable: Number(totalTaxable.toFixed(2)),
        totalCgst: Number(totalCgst.toFixed(2)),
        totalSgst: Number(totalSgst.toFixed(2)),
        totalIgst: Number(totalIgst.toFixed(2)),
        totalTax: Number(totalTax.toFixed(2)),
        totalGross: Number(totalGross.toFixed(2))
      },
      rateWise,
      hsnWise,
      drawerSummary,
      periodCashTaken
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Profit & Loss and Inventory Valuation Report (Strictly filtered by date range)
router.get('/profit-loss', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const { range = 'today', start_date, end_date } = req.query;
    const { startDate, endDate, label, rangeKey } = getReportDateRange(range as string, start_date, end_date);

    const invFilter = `
      i.status = 'COMPLETED'
      AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) >= date(?)
      AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) <= date(?)
    `;
    const expFilter = `COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) >= date(?) AND COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) <= date(?)`;
    const params = [startDate, endDate];

    const revenueData = (await queryOne(`
      SELECT 
        COALESCE(SUM(ii.taxable_amount), 0) as taxable_revenue,
        COALESCE(SUM(ii.cost_price * ii.quantity), 0) as cogs,
        COALESCE(SUM(ii.line_total), 0) as gross_revenue
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      WHERE ${invFilter}
    `, params)) || { taxable_revenue: 0, cogs: 0, gross_revenue: 0 };

    const totalExpenses = (await queryOne<{ total: number }>(`
      SELECT COALESCE(SUM(amount), 0) as total FROM expenses e WHERE ${expFilter}
    `, params))?.total || 0;

    const valuation = (await queryOne(`
      SELECT 
        COALESCE(SUM(stock_quantity), 0) as total_units,
        COALESCE(SUM(stock_quantity * purchase_cost), 0) as total_cost_value,
        COALESCE(SUM(stock_quantity * selling_price), 0) as total_retail_value
      FROM product_variants
      WHERE is_active = 1
    `)) || { total_units: 0, total_cost_value: 0, total_retail_value: 0 };

    const grossProfit = Math.max(0, revenueData.taxable_revenue - revenueData.cogs);
    const netProfit = grossProfit - totalExpenses;
    const drawerSummary = await computeCarryForwardDrawerSummary(startDate, endDate);

    res.json({
      dateRange: { startDate, endDate, label, rangeKey },
      taxableRevenue: Number(revenueData.taxable_revenue.toFixed(2)),
      grossRevenue: Number(revenueData.gross_revenue.toFixed(2)),
      cogs: Number(revenueData.cogs.toFixed(2)),
      grossProfit: Number(grossProfit.toFixed(2)),
      expenses: Number(totalExpenses.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      cashTaken: drawerSummary.cashTaken,
      drawerSummary,
      inventoryValuation: {
        totalUnits: valuation.total_units || 0,
        costValue: Number(valuation.total_cost_value.toFixed(2)),
        retailValue: Number(valuation.total_retail_value.toFixed(2)),
        potentialMargin: Number((valuation.total_retail_value - valuation.total_cost_value).toFixed(2))
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
