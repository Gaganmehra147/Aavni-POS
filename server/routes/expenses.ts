import { Router, Request, Response } from 'express';
import { queryAll, queryOne, run, withTransaction } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { getIstDateStr, computeCarryForwardDrawerSummary } from '../services/cashDrawerService';

const router = Router();

// List Expenses (with optional date filter + live cash drawer deduction summary)
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { start_date, end_date, category } = req.query;
    let query = `
      SELECT e.*, u.name as recorded_by_name
      FROM expenses e
      LEFT JOIN users u ON e.recorded_by = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (start_date) {
      query += ` AND date(e.expense_date) >= date(?)`;
      params.push(start_date);
    }
    if (end_date) {
      query += ` AND date(e.expense_date) <= date(?)`;
      params.push(end_date);
    }
    if (category) {
      query += ` AND e.category = ?`;
      params.push(category);
    }

    query += ` ORDER BY e.expense_date DESC, e.id DESC`;

    const expenses = await queryAll<any>(query, params);

    const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const cashExpenses = expenses
      .filter((e) => String(e.payment_mode || '').toUpperCase() === 'CASH')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const nonCashExpenses = Math.max(0, totalExpenses - cashExpenses);

    const todayStr = getIstDateStr();
    const targetStart = start_date ? String(start_date) : todayStr;
    const targetEnd = end_date ? String(end_date) : (start_date ? String(start_date) : todayStr);
    const drawerSummary = await computeCarryForwardDrawerSummary(targetStart, targetEnd);

    res.json({
      expenses,
      summary: {
        totalExpenses: Number(totalExpenses.toFixed(2)),
        cashExpenses: Number(cashExpenses.toFixed(2)),
        nonCashExpenses: Number(nonCashExpenses.toFixed(2)),
        count: expenses.length
      },
      dailyCashSummary: {
        date: targetStart === targetEnd ? targetStart : `${targetStart} to ${targetEnd}`,
        openingDrawerCash: drawerSummary.openingDrawerCash,
        cashSales: drawerSummary.cashSales,
        cashRefunds: drawerSummary.cashRefunds,
        cashExpenses: drawerSummary.cashExpenses,
        cashTaken: drawerSummary.cashTaken,
        periodNetCash: drawerSummary.periodNetCash,
        netCash: drawerSummary.closingDrawerCash
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// List Cash Taken / Bank Deposits (with date filter + live cash drawer deduction summary)
router.get('/cash-taken', requireAuth, async (req: Request, res: Response) => {
  try {
    const { start_date, end_date, purpose } = req.query;
    let query = `
      SELECT w.*, u.name as recorded_by_name
      FROM cash_withdrawals w
      LEFT JOIN users u ON w.recorded_by = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (start_date) {
      query += ` AND date(w.withdrawal_date) >= date(?)`;
      params.push(start_date);
    }
    if (end_date) {
      query += ` AND date(w.withdrawal_date) <= date(?)`;
      params.push(end_date);
    }
    if (purpose) {
      query += ` AND w.purpose = ?`;
      params.push(purpose);
    }

    query += ` ORDER BY w.withdrawal_date DESC, w.id DESC`;

    const entries = await queryAll<any>(query, params);
    const totalCashTaken = entries.reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
    const bankDepositTotal = entries
      .filter((w) => String(w.purpose || '').toLowerCase().includes('bank'))
      .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
    const ownerWithdrawalTotal = entries
      .filter((w) => String(w.purpose || '').toLowerCase().includes('owner'))
      .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
    const otherTakenTotal = Math.max(0, totalCashTaken - bankDepositTotal - ownerWithdrawalTotal);

    const todayStr = getIstDateStr();
    const targetStart = start_date ? String(start_date) : todayStr;
    const targetEnd = end_date ? String(end_date) : (start_date ? String(start_date) : todayStr);
    const drawerSummary = await computeCarryForwardDrawerSummary(targetStart, targetEnd);

    res.json({
      entries,
      summary: {
        totalCashTaken: Number(totalCashTaken.toFixed(2)),
        bankDepositTotal: Number(bankDepositTotal.toFixed(2)),
        ownerWithdrawalTotal: Number(ownerWithdrawalTotal.toFixed(2)),
        otherTakenTotal: Number(otherTakenTotal.toFixed(2)),
        count: entries.length
      },
      dailyCashSummary: {
        date: targetStart === targetEnd ? targetStart : `${targetStart} to ${targetEnd}`,
        openingDrawerCash: drawerSummary.openingDrawerCash,
        cashSales: drawerSummary.cashSales,
        cashRefunds: drawerSummary.cashRefunds,
        cashExpenses: drawerSummary.cashExpenses,
        cashTaken: drawerSummary.cashTaken,
        periodNetCash: drawerSummary.periodNetCash,
        netCash: drawerSummary.closingDrawerCash
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record Cash Taken / Bank Deposit from Drawer
router.post('/cash-taken', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const { withdrawal_date, purpose, amount, destination, notes } = req.body;
    const takenAmount = Number(amount);
    if (!takenAmount || takenAmount <= 0) {
      return res.status(400).json({ error: 'Valid positive amount is required' });
    }

    const cleanDate = (withdrawal_date && String(withdrawal_date).trim()) || getIstDateStr();
    const cleanPurpose = (purpose && String(purpose).trim()) || 'Bank Deposit';
    const cleanDest = destination ? String(destination).trim() : null;
    const cleanNotes = notes ? String(notes).trim() : null;

    const info = await run(
      `INSERT INTO cash_withdrawals (withdrawal_date, purpose, amount, destination, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cleanDate, cleanPurpose, takenAmount, cleanDest, cleanNotes, req.user!.id]
    );

    await run(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'CASH_TAKEN', 'cash_withdrawal', ?, ?)`,
      [
        req.user!.id,
        String(info.lastInsertRowid),
        `Cash taken ₹${takenAmount} (${cleanPurpose}${cleanDest ? ` → ${cleanDest}` : ''}) on ${cleanDate}`
      ]
    );

    res.status(201).json({
      id: info.lastInsertRowid,
      withdrawal_date: cleanDate,
      message: 'Cash taken entry recorded & deducted from drawer balance'
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin-only: Delete mistaken Cash Taken entry
router.delete('/cash-taken/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid entry ID' });
    }
    const existing = await queryOne<any>('SELECT * FROM cash_withdrawals WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Cash taken entry not found' });
    }
    await run('DELETE FROM cash_withdrawals WHERE id = ?', [id]);
    await run(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'DELETE_CASH_TAKEN', 'cash_withdrawal', ?, ?)`,
      [req.user!.id, String(id), `Deleted cash taken entry (${existing.purpose}, ₹${existing.amount})`]
    );
    res.json({ message: 'Cash taken entry deleted and cash drawer updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record Expense
router.post('/', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const { expense_date, category, amount, payment_mode, description } = req.body;
    const expAmount = Number(amount);
    if (!category || !expAmount || expAmount <= 0) {
      return res.status(400).json({ error: 'Valid category and positive amount are required' });
    }

    const cleanDate = (expense_date && String(expense_date).trim()) || getIstDateStr();

    const info = await run(`
      INSERT INTO expenses (expense_date, category, amount, payment_mode, description, recorded_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      cleanDate,
      category,
      expAmount,
      String(payment_mode || 'CASH').toUpperCase(),
      description || null,
      req.user!.id
    ]);

    res.status(201).json({ id: info.lastInsertRowid, expense_date: cleanDate, message: 'Expense recorded successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin-only: Delete mistaken expense entry
router.delete('/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid expense ID' });
    }
    const existing = await queryOne<any>('SELECT * FROM expenses WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Expense not found' });
    }
    await run('DELETE FROM expenses WHERE id = ?', [id]);
    await run(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'DELETE_EXPENSE', 'expense', ?, ?)`,
      [req.user!.id, String(id), `Deleted ${existing.payment_mode} expense (${existing.category}, ₹${existing.amount})`]
    );
    res.json({ message: 'Expense deleted and cash drawer updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get Current Active Cash Session
router.get('/cash-session/current', requireAuth, async (req: Request, res: Response) => {
  try {
    const session = await queryOne<any>(`
      SELECT cs.*, u.name as opened_by_name
      FROM cash_sessions cs
      JOIN users u ON cs.opened_by = u.id
      WHERE cs.status = 'OPEN'
      ORDER BY cs.id DESC LIMIT 1
    `);

    if (!session) {
      const todayCarry = await computeCarryForwardDrawerSummary(getIstDateStr(), getIstDateStr());
      return res.json({ session: null, suggestedOpeningCash: todayCarry.closingDrawerCash });
    }

    const sessionDate = session.session_date || getIstDateStr();

    const cashSales = (await queryOne<{ total: number }>(`
      SELECT COALESCE(SUM(p.amount), 0) as total
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      WHERE UPPER(p.payment_mode) = 'CASH'
        AND i.status = 'COMPLETED'
        AND (
          p.created_at >= ?
          OR (
            COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) = date(?)
            AND NOT EXISTS (
              SELECT 1 FROM cash_sessions prev
              WHERE prev.status = 'CLOSED'
                AND prev.session_date = ?
                AND prev.closed_at >= p.created_at
            )
          )
        )
    `, [session.opened_at, sessionDate, sessionDate]))?.total || 0;

    const cashRefunds = (await queryOne<{ total: number }>(`
      SELECT COALESCE(SUM(r.total_refund_amount), 0) as total
      FROM returns r
      WHERE UPPER(r.refund_mode) = 'CASH'
        AND (
          r.created_at >= ?
          OR (
            COALESCE(date(datetime(r.return_date, '+05:30')), date(r.return_date)) = date(?)
            AND NOT EXISTS (
              SELECT 1 FROM cash_sessions prev
              WHERE prev.status = 'CLOSED'
                AND prev.session_date = ?
                AND prev.closed_at >= r.created_at
            )
          )
        )
    `, [session.opened_at, sessionDate, sessionDate]))?.total || 0;

    const cashExpenses = (await queryOne<{ total: number }>(`
      SELECT COALESCE(SUM(e.amount), 0) as total
      FROM expenses e
      WHERE UPPER(e.payment_mode) = 'CASH'
        AND COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) >= date(?)
        AND (
          e.created_at >= ?
          OR (
            date(e.expense_date) = date(?)
            AND NOT EXISTS (
              SELECT 1 FROM cash_sessions prev
              WHERE prev.status = 'CLOSED'
                AND prev.session_date = ?
                AND prev.closed_at >= e.created_at
            )
          )
        )
    `, [sessionDate, session.opened_at, sessionDate, sessionDate]))?.total || 0;

    const cashTaken = (await queryOne<{ total: number }>(`
      SELECT COALESCE(SUM(w.amount), 0) as total
      FROM cash_withdrawals w
      WHERE COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) >= date(?)
        AND (
          w.created_at >= ?
          OR (
            date(w.withdrawal_date) = date(?)
            AND NOT EXISTS (
              SELECT 1 FROM cash_sessions prev
              WHERE prev.status = 'CLOSED'
                AND prev.session_date = ?
                AND prev.closed_at >= w.created_at
            )
          )
        )
    `, [sessionDate, session.opened_at, sessionDate, sessionDate]))?.total || 0;

    const expectedCash = session.opening_cash + cashSales - cashRefunds - cashExpenses - cashTaken;

    res.json({
      session,
      liveSummary: {
        openingCash: session.opening_cash,
        cashSales,
        cashRefunds,
        cashExpenses,
        cashTaken,
        expectedCash
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Open Cash Session
router.post('/cash-session/open', requireAuth, async (req: Request, res: Response) => {
  try {
    const existing = await queryOne("SELECT id FROM cash_sessions WHERE status = 'OPEN'");
    if (existing) {
      return res.status(400).json({ error: 'A cash session is already open' });
    }

    const { opening_cash, remarks } = req.body;
    const istToday = getIstDateStr();
    const amount =
      opening_cash !== undefined && opening_cash !== null && opening_cash !== ''
        ? Number(opening_cash) || 0
        : (await computeCarryForwardDrawerSummary(istToday, istToday)).closingDrawerCash;

    const info = await run(`
      INSERT INTO cash_sessions (session_date, opened_by, opening_cash, remarks)
      VALUES (?, ?, ?, ?)
    `, [istToday, req.user!.id, amount, remarks || null]);

    res.status(201).json({ id: info.lastInsertRowid, message: 'Cash session opened successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Close Cash Session
router.post('/cash-session/close', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  const { actual_cash, remarks } = req.body;
  const counted = Number(actual_cash);
  if (isNaN(counted) || counted < 0) {
    return res.status(400).json({ error: 'Valid counted cash amount is required' });
  }

  try {
    const result = await withTransaction(async (tx) => {
      const session = (await tx.execute({
        sql: "SELECT * FROM cash_sessions WHERE status = 'OPEN' ORDER BY id DESC LIMIT 1",
        args: []
      })).rows[0] as any;

      if (!session) throw new Error('No open cash session to close');

      const sessionDate = session.session_date || getIstDateStr();

      const cashSalesRow = (await tx.execute({
        sql: `SELECT COALESCE(SUM(p.amount), 0) as total
              FROM payments p
              JOIN invoices i ON p.invoice_id = i.id
              WHERE UPPER(p.payment_mode) = 'CASH'
                AND i.status = 'COMPLETED'
                AND (
                  p.created_at >= ?
                  OR (
                    COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) = date(?)
                    AND NOT EXISTS (
                      SELECT 1 FROM cash_sessions prev
                      WHERE prev.status = 'CLOSED'
                        AND prev.session_date = ?
                        AND prev.closed_at >= p.created_at
                    )
                  )
                )`,
        args: [session.opened_at, sessionDate, sessionDate]
      })).rows[0] as any;
      const cashSales = cashSalesRow ? cashSalesRow.total : 0;

      const cashRefundsRow = (await tx.execute({
        sql: `SELECT COALESCE(SUM(r.total_refund_amount), 0) as total
              FROM returns r
              WHERE UPPER(r.refund_mode) = 'CASH'
                AND (
                  r.created_at >= ?
                  OR (
                    COALESCE(date(datetime(r.return_date, '+05:30')), date(r.return_date)) = date(?)
                    AND NOT EXISTS (
                      SELECT 1 FROM cash_sessions prev
                      WHERE prev.status = 'CLOSED'
                        AND prev.session_date = ?
                        AND prev.closed_at >= r.created_at
                    )
                  )
                )`,
        args: [session.opened_at, sessionDate, sessionDate]
      })).rows[0] as any;
      const cashRefunds = cashRefundsRow ? cashRefundsRow.total : 0;

      const cashExpensesRow = (await tx.execute({
        sql: `SELECT COALESCE(SUM(e.amount), 0) as total
              FROM expenses e
              WHERE UPPER(e.payment_mode) = 'CASH'
                AND COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) >= date(?)
                AND (
                  e.created_at >= ?
                  OR (
                    date(e.expense_date) = date(?)
                    AND NOT EXISTS (
                      SELECT 1 FROM cash_sessions prev
                      WHERE prev.status = 'CLOSED'
                        AND prev.session_date = ?
                        AND prev.closed_at >= e.created_at
                    )
                  )
                )`,
        args: [sessionDate, session.opened_at, sessionDate, sessionDate]
      })).rows[0] as any;
      const cashExpenses = cashExpensesRow ? cashExpensesRow.total : 0;

      const cashTakenRow = (await tx.execute({
        sql: `SELECT COALESCE(SUM(w.amount), 0) as total
              FROM cash_withdrawals w
              WHERE COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) >= date(?)
                AND (
                  w.created_at >= ?
                  OR (
                    date(w.withdrawal_date) = date(?)
                    AND NOT EXISTS (
                      SELECT 1 FROM cash_sessions prev
                      WHERE prev.status = 'CLOSED'
                        AND prev.session_date = ?
                        AND prev.closed_at >= w.created_at
                    )
                  )
                )`,
        args: [sessionDate, session.opened_at, sessionDate, sessionDate]
      })).rows[0] as any;
      const cashTaken = cashTakenRow ? cashTakenRow.total : 0;

      const expectedCash = session.opening_cash + cashSales - cashRefunds - cashExpenses - cashTaken;
      const variance = Number((counted - expectedCash).toFixed(2));

      await tx.execute({
        sql: `UPDATE cash_sessions SET
                closed_by = ?,
                closing_cash_actual = ?,
                expected_closing_cash = ?,
                variance = ?,
                closed_at = CURRENT_TIMESTAMP,
                status = 'CLOSED',
                remarks = ?
              WHERE id = ?`,
        args: [req.user!.id, counted, expectedCash, variance, remarks || null, session.id]
      });

      return { expectedCash, counted, variance };
    });

    res.json({ message: 'Cash session closed and reconciled successfully', ...result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
