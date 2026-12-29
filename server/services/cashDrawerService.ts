import { queryOne } from '../db';

export function getIstDateStr(offsetDays = 0): string {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600000);
  ist.setDate(ist.getDate() + offsetDays);
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const d = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function getCashFlowBetweenDates(startDate: string, endDate: string) {
  const salesRow = await queryOne<{ total: number }>(
    `SELECT COALESCE(SUM(p.amount), 0) as total
     FROM payments p
     JOIN invoices i ON p.invoice_id = i.id
     WHERE UPPER(p.payment_mode) = 'CASH'
       AND i.status = 'COMPLETED'
       AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) >= date(?)
       AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) <= date(?)`,
    [startDate, endDate]
  );

  const refundsRow = await queryOne<{ total: number }>(
    `SELECT COALESCE(SUM(r.total_refund_amount), 0) as total
     FROM returns r
     WHERE UPPER(r.refund_mode) = 'CASH'
       AND COALESCE(date(datetime(r.return_date, '+05:30')), date(r.return_date)) >= date(?)
       AND COALESCE(date(datetime(r.return_date, '+05:30')), date(r.return_date)) <= date(?)`,
    [startDate, endDate]
  );

  const expensesRow = await queryOne<{ total: number }>(
    `SELECT COALESCE(SUM(e.amount), 0) as total
     FROM expenses e
     WHERE UPPER(e.payment_mode) = 'CASH'
       AND COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) >= date(?)
       AND COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) <= date(?)`,
    [startDate, endDate]
  );

  const withdrawalsRow = await queryOne<{ total: number }>(
    `SELECT COALESCE(SUM(w.amount), 0) as total
     FROM cash_withdrawals w
     WHERE COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) >= date(?)
       AND COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) <= date(?)`,
    [startDate, endDate]
  );

  const cashSales = Number(salesRow?.total) || 0;
  const cashRefunds = Number(refundsRow?.total) || 0;
  const cashExpenses = Number(expensesRow?.total) || 0;
  const cashTaken = Number(withdrawalsRow?.total) || 0;

  return {
    cashSales: Number(cashSales.toFixed(2)),
    cashRefunds: Number(cashRefunds.toFixed(2)),
    cashExpenses: Number(cashExpenses.toFixed(2)),
    cashTaken: Number(cashTaken.toFixed(2)),
    netChange: Number((cashSales - cashRefunds - cashExpenses - cashTaken).toFixed(2))
  };
}

/**
 * Computes Opening Drawer Cash carried forward from previous days/sessions into `startDate`,
 * plus the period's Cash Sales / Refunds / Expenses and final Closing Drawer Cash.
 */
export async function computeCarryForwardDrawerSummary(startDate: string, endDate: string) {
  let openingDrawerCash = 0;

  const anchor = await queryOne<any>(
    `SELECT *,
            date(datetime(closed_at, '+05:30')) as closed_ist_date
     FROM cash_sessions
     WHERE date(session_date) <= date(?)
     ORDER BY date(session_date) DESC, id DESC
     LIMIT 1`,
    [startDate]
  );

  if (anchor) {
    if (anchor.session_date === startDate) {
      openingDrawerCash = Number(anchor.opening_cash) || 0;
    } else if (
      anchor.status === 'CLOSED' &&
      anchor.closed_ist_date &&
      anchor.closed_ist_date < startDate
    ) {
      const baseCash = Number(anchor.closing_cash_actual ?? anchor.expected_closing_cash ?? 0);
      // Add any cash transactions that occurred strictly after the closed session up to day before startDate
      const postSales =
        (
          await queryOne<{ total: number }>(
            `SELECT COALESCE(SUM(p.amount), 0) as total
             FROM payments p
             JOIN invoices i ON p.invoice_id = i.id
             WHERE UPPER(p.payment_mode) = 'CASH'
               AND i.status = 'COMPLETED'
               AND p.created_at > ?
               AND COALESCE(date(datetime(i.invoice_date, '+05:30')), date(i.invoice_date)) < date(?)`,
            [anchor.closed_at, startDate]
          )
        )?.total || 0;

      const postRefunds =
        (
          await queryOne<{ total: number }>(
            `SELECT COALESCE(SUM(r.total_refund_amount), 0) as total
             FROM returns r
             WHERE UPPER(r.refund_mode) = 'CASH'
               AND r.created_at > ?
               AND COALESCE(date(datetime(r.return_date, '+05:30')), date(r.return_date)) < date(?)`,
            [anchor.closed_at, startDate]
          )
        )?.total || 0;

      const postExpenses =
        (
          await queryOne<{ total: number }>(
            `SELECT COALESCE(SUM(e.amount), 0) as total
             FROM expenses e
             WHERE UPPER(e.payment_mode) = 'CASH'
               AND e.created_at > ?
               AND COALESCE(date(e.expense_date), date(datetime(e.created_at, '+05:30'))) < date(?)`,
            [anchor.closed_at, startDate]
          )
        )?.total || 0;

      const postWithdrawals =
        (
          await queryOne<{ total: number }>(
            `SELECT COALESCE(SUM(w.amount), 0) as total
             FROM cash_withdrawals w
             WHERE w.created_at > ?
               AND COALESCE(date(w.withdrawal_date), date(datetime(w.created_at, '+05:30'))) < date(?)`,
            [anchor.closed_at, startDate]
          )
        )?.total || 0;

      openingDrawerCash = baseCash + postSales - postRefunds - postExpenses - postWithdrawals;
    } else {
      // Anchor session started before startDate and remained open across startDate (e.g. multi-day shift)
      const prevStart = anchor.session_date;
      const d = new Date(`${startDate}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() - 1);
      const dayBeforeStart = d.toISOString().slice(0, 10);

      let priorNet = 0;
      if (prevStart <= dayBeforeStart) {
        const priorFlow = await getCashFlowBetweenDates(prevStart, dayBeforeStart);
        priorNet = priorFlow.netChange;
      }
      openingDrawerCash = (Number(anchor.opening_cash) || 0) + priorNet;
    }
  } else {
    // No prior session: carry forward net historical cash flow strictly before startDate
    const d = new Date(`${startDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    const dayBeforeStart = d.toISOString().slice(0, 10);
    const priorFlow = await getCashFlowBetweenDates('2000-01-01', dayBeforeStart);
    openingDrawerCash = priorFlow.netChange;
  }

  const periodFlow = await getCashFlowBetweenDates(startDate, endDate);
  const closingDrawerCash = Number((openingDrawerCash + periodFlow.netChange).toFixed(2));

  return {
    openingDrawerCash: Number(openingDrawerCash.toFixed(2)),
    cashSales: periodFlow.cashSales,
    cashRefunds: periodFlow.cashRefunds,
    cashExpenses: periodFlow.cashExpenses,
    cashTaken: periodFlow.cashTaken,
    periodNetCash: periodFlow.netChange,
    closingDrawerCash
  };
}
