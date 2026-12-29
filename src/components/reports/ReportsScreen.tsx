import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/currency';
import {
  BarChart3,
  TrendingUp,
  Receipt,
  DollarSign,
  Package,
  Calendar,
  Download,
  Printer,
  Sparkles,
  Layers,
  FileSpreadsheet
} from 'lucide-react';

export const ReportsScreen: React.FC = () => {
  const [range, setRange] = useState<'today' | 'yesterday' | 'week' | 'month' | 'custom'>('today');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [customApplied, setCustomApplied] = useState(false);
  const [activeReportTab, setActiveReportTab] = useState<'DASHBOARD' | 'GST' | 'PROFIT_LOSS' | 'EXPENSES'>('DASHBOARD');

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [gstData, setGstData] = useState<any>(null);
  const [profitLossData, setProfitLossData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [reportError, setReportError] = useState<string | null>(null);

  const fetchReports = async () => {
    setLoading(true);
    setReportError(null);
    try {
      let queryParams = `range=${range}`;
      if (range === 'custom' && startDate && endDate) {
        queryParams += `&start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}`;
      }

      const [dash, gst, pl] = await Promise.all([
        api.get<any>(`/reports/dashboard?${queryParams}`),
        api.get<any>(`/reports/gst-report?${queryParams}`),
        api.get<any>(`/reports/profit-loss?${queryParams}`)
      ]);

      setDashboardData(dash);
      setGstData(gst);
      setProfitLossData(pl);
    } catch (e: any) {
      console.error(e);
      setReportError(e?.message || 'Failed to load live reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (range !== 'custom') {
      fetchReports();
    }
  }, [range]);

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (startDate && endDate) {
      setCustomApplied(true);
      fetchReports();
    }
  };

  // Export GST data as CSV for CA / Tax Filing
  const handleExportGstCsv = () => {
    if (!gstData) return;
    const periodLabel = gstData.dateRange?.label || range;
    const dates = `${gstData.dateRange?.startDate}_to_${gstData.dateRange?.endDate}`;

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += `AAVNI ETHNICWEAR - GST TAX REGISTER REPORT\n`;
    csvContent += `Report Period:,${periodLabel} (${gstData.dateRange?.startDate} to ${gstData.dateRange?.endDate})\n`;
    csvContent += `Export Date:,${new Date().toLocaleDateString('en-IN')}\n\n`;

    // 1. Rate-Wise Section
    csvContent += `--- GST RATE-WISE SALES BREAKDOWN ---\n`;
    csvContent += `GST Rate,Taxable Value (Rs),CGST (Rs),SGST (Rs),IGST (Rs),Total Tax (Rs),Gross Total (Rs)\n`;
    if (gstData.rateWise && gstData.rateWise.length > 0) {
      gstData.rateWise.forEach((r: any) => {
        csvContent += `${r.gst_rate}%,${r.total_taxable},${r.total_cgst},${r.total_sgst},${r.total_igst},${r.total_tax},${r.total_gross}\n`;
      });
    } else {
      csvContent += `No sales recorded in this period\n`;
    }

    if (gstData.summary) {
      const s = gstData.summary;
      csvContent += `TOTAL,${s.totalTaxable},${s.totalCgst},${s.totalSgst},${s.totalIgst},${s.totalTax},${s.totalGross}\n\n`;
    }

    // 2. HSN-Wise Section
    csvContent += `--- HSN-WISE SUMMARY (GSTR-1 HSN TABLE) ---\n`;
    csvContent += `HSN Code,Total Quantity,Taxable Value (Rs),Total Tax (Rs),Total Invoice Value (Rs)\n`;
    if (gstData.hsnWise && gstData.hsnWise.length > 0) {
      gstData.hsnWise.forEach((h: any) => {
        csvContent += `${h.hsn_code},${h.total_quantity},${h.total_taxable},${h.total_tax},${h.total_amount}\n`;
      });
    }

    // 3. Cash Drawer, Expenses & Cash Taken (Bank Deposit) Reconciliation
    if (gstData.drawerSummary) {
      const ds = gstData.drawerSummary;
      csvContent += `\n--- CASH DRAWER & CASH TAKEN (BANK DEPOSIT) SUMMARY ---\n`;
      csvContent += `Opening/Previous Drawer Cash (Rs),${ds.openingDrawerCash || 0}\n`;
      csvContent += `Cash Sales Collected (Rs),${ds.cashSales || 0}\n`;
      csvContent += `Cash Refunds (Rs),${ds.cashRefunds || 0}\n`;
      csvContent += `Cash Expenses Deducted (Rs),${ds.cashExpenses || 0}\n`;
      csvContent += `Cash Taken / Bank Deposits (Rs),${ds.cashTaken || 0}\n`;
      csvContent += `Closing Cash in Drawer (Rs),${ds.closingDrawerCash || 0}\n`;
    }
    if (gstData.periodCashTaken && gstData.periodCashTaken.length > 0) {
      csvContent += `\n--- ITEMIZED CASH TAKEN / BANK DEPOSITS ---\n`;
      csvContent += `Date,Purpose,Bank/Recipient,Notes,Recorded By,Amount (Rs)\n`;
      gstData.periodCashTaken.forEach((w: any) => {
        csvContent += `${w.withdrawal_date},"${w.purpose || ''}","${w.destination || ''}","${w.notes || ''}","${w.recorded_by_name || 'Staff'}",${w.amount}\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Aavni_GST_Report_${dates}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const metrics = dashboardData?.metrics || {};
  const activePeriod = dashboardData?.dateRange || gstData?.dateRange;
  const gstSummary = gstData?.summary || {};

  return (
    <div className="p-6 space-y-6 bg-[#F8F5F0] min-h-[calc(100vh-4rem)] print-page">
      {/* Executive Print Banner (Shown only when printing report) */}
      <div className="hidden print-only border-b-2 border-[#681C32] pb-3 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-serif font-bold text-xl text-[#30262A]">
              AAVNI ETHNICWEAR — RETAIL, GST &amp; CASH DRAWER REPORT
            </h1>
            <p className="text-xs text-[#776C70]">
              Period: <strong>{activePeriod?.label || range}</strong> ({activePeriod?.startDate}
              {activePeriod?.startDate !== activePeriod?.endDate ? ` to ${activePeriod?.endDate}` : ''}) • Section:{' '}
              <strong>
                {activeReportTab === 'DASHBOARD'
                  ? 'Executive Sales & Cash Drawer Dashboard'
                  : activeReportTab === 'GST'
                    ? 'GST & HSN Tax Register + Cash Taken Summary'
                    : activeReportTab === 'PROFIT_LOSS'
                      ? 'Profit & Loss / Valuation'
                      : 'Expenses, Cash Taken & Net Cash Reconciliation'}
              </strong>
            </p>
          </div>
          <div className="text-right text-[11px] text-[#776C70] font-mono">
            Printed: {new Date().toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Top Header */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl text-[#30262A] tracking-wide flex items-center gap-2">
            <span>Retail Analytics, GST & Profit Reports</span>
            <span className="text-xs font-sans font-bold bg-[#681C32] text-white px-2.5 py-0.5 rounded-full">
              Live IST
            </span>
          </h1>
          <p className="text-xs text-[#776C70]">
            Daily, yesterday, weekly, and monthly sales, tax registers, and profit estimations
          </p>
        </div>

        {/* Action Buttons: Print & Export */}
        <div className="flex items-center space-x-2">
          {activeReportTab === 'GST' && (
            <button
              type="button"
              onClick={handleExportGstCsv}
              className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-xs cursor-pointer transition-colors"
              title="Download GSTR Summary CSV for CA"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export GST CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-white border border-[#E9DFE2] hover:bg-[#F6EBF0] text-[#30262A] rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-xs cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4 text-[#681C32]" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {reportError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-[#B42332]">
          Report Error: {reportError}
        </div>
      )}

      {/* Date Filter Bar */}
      <div className="no-print p-3.5 bg-white rounded-2xl border border-[#E9DFE2] shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Quick Range Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: 'today', label: 'Today (आज)' },
            { id: 'yesterday', label: 'Yesterday (कल)' },
            { id: 'week', label: 'This Week (हफ़्ता)' },
            { id: 'month', label: 'This Month (महीना)' },
            { id: 'custom', label: 'Custom Date' }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setRange(item.id as any);
                if (item.id !== 'custom') {
                  setCustomApplied(false);
                }
              }}
              className={`px-3.5 py-2 rounded-xl font-bold transition-all cursor-pointer ${range === item.id
                ? 'bg-[#681C32] text-white shadow-xs'
                : 'bg-[#F8F5F0] text-[#776C70] hover:text-[#30262A]'
                }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Custom Date Form */}
        {range === 'custom' && (
          <form onSubmit={handleApplyCustom} className="flex items-center space-x-2 text-xs">
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-xs"
            />
            <span className="text-[#776C70] font-bold">to</span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-xs"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-[#681C32] hover:bg-[#451222] text-white rounded-lg font-bold transition-colors cursor-pointer"
            >
              Apply Filter
            </button>
          </form>
        )}

        {/* Active Period Badge */}
        {activePeriod && (
          <div className="text-xs text-[#776C70] font-mono flex items-center space-x-1.5 bg-[#F8F5F0] px-3 py-1.5 rounded-xl border border-[#E9DFE2]">
            <Calendar className="w-3.5 h-3.5 text-[#681C32]" />
            <span>
              <strong>{activePeriod.label}:</strong> {activePeriod.startDate} {activePeriod.startDate !== activePeriod.endDate && `→ ${activePeriod.endDate}`}
            </span>
          </div>
        )}
      </div>

      {/* Report Tabs */}
      <div className="no-print flex border-b border-[#E9DFE2] space-x-4 overflow-x-auto">
        {[
          { id: 'DASHBOARD', label: '1. Executive Sales Dashboard' },
          { id: 'GST', label: '2. GST & HSN Tax Register (GSTR Summary)' },
          { id: 'PROFIT_LOSS', label: '3. Profit & Loss / Valuation' },
          { id: 'EXPENSES', label: range === 'today' ? '4. Today Expense, Cash Taken & Cash' : `4. ${activePeriod?.label || 'Period'} Expense & Cash Taken` }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveReportTab(t.id as any)}
            className={`pb-2.5 text-xs font-bold transition-colors border-b-2 cursor-pointer ${activeReportTab === t.id
              ? 'border-[#681C32] text-[#681C32]'
              : 'border-transparent text-[#776C70] hover:text-[#30262A]'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-16 text-center text-sm font-semibold text-[#776C70] bg-white rounded-2xl border border-[#E9DFE2]">
          Aggregating store records for {activePeriod?.label || range}...
        </div>
      ) : activeReportTab === 'DASHBOARD' ? (
        /* ================= EXECUTIVE DASHBOARD ================= */
        <div className="space-y-6">
          {/* Key Financial Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Net Sales Revenue
              </span>
              <div className="text-2xl font-bold font-mono text-[#681C32] mt-1">
                {formatINR(metrics.netSales)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                {metrics.billsCount || 0} bills generated
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Estimated Gross Profit
              </span>
              <div className="text-2xl font-bold font-mono text-[#28794B] mt-1">
                {formatINR(metrics.grossProfit)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                COGS: {formatINR(metrics.cogs)}
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Total Tax Collected
              </span>
              <div className="text-2xl font-bold font-mono text-[#30262A] mt-1">
                {formatINR(metrics.taxCollected)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Taxable: {formatINR(metrics.taxableSales)}
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Discounts &amp; Refunds
              </span>
              <div className="text-2xl font-bold font-mono text-[#B42332] mt-1">
                {formatINR((metrics.discounts || 0) + (metrics.refundsTotal || 0))}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Refunds: {formatINR(metrics.refundsTotal)} ({metrics.returnsCount || 0})
              </div>
            </div>

            <div
              onClick={() => setActiveReportTab('EXPENSES')}
              className="bg-[#FFF8F6] p-4 rounded-2xl border border-[#F0D8D8] shadow-xs cursor-pointer hover:border-[#681C32] transition-colors"
              title="Click to inspect itemized expenses & cash deduction"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#B42332] block">
                {range === 'today' ? "Today's Expense" : `${activePeriod?.label || 'Period'} Expense`}
              </span>
              <div className="text-2xl font-bold font-mono text-[#B42332] mt-1">
                {formatINR(metrics.totalExpenses || 0)}
              </div>
              <div className="text-[11px] text-[#30262A] font-semibold mt-1 space-y-0.5">
                <div>
                  Cash Taken: <span className="font-mono text-[#681C32]">{formatINR(metrics.cashTaken || 0)}</span>
                </div>
                <div>
                  Drawer Cash: <span className="font-mono text-[#28794B]">{formatINR(metrics.closingDrawerCash ?? metrics.netCashInHand ?? 0)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Collections Breakdown & Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Collections (Cash vs UPI vs Card) */}
            <div className="bg-white p-5 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <h3 className="font-serif font-bold text-sm text-[#30262A] border-b border-[#E9DFE2] pb-3 mb-4 flex items-center justify-between">
                <span>Collections by Payment Mode</span>
                <span className="text-[11px] font-sans font-normal text-[#776C70]">
                  Period: {activePeriod?.label}
                </span>
              </h3>
              {!dashboardData?.paymentBreakdown || dashboardData.paymentBreakdown.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#776C70]">
                  No payment collections logged in this period.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {dashboardData.paymentBreakdown.map((p: any) => (
                    <div key={p.payment_mode} className="flex items-center justify-between p-3.5 rounded-xl bg-[#F8F5F0]">
                      <div className="flex items-center space-x-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#681C32]" />
                        <span className="font-bold text-xs uppercase text-[#30262A]">{p.payment_mode}</span>
                      </div>
                      <span className="font-mono font-bold text-sm text-[#681C32]">
                        {formatINR(p.total_amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Cash Drawer Carry-Forward & Expense Deduction Summary */}
              <div className="mt-4 pt-3 border-t border-[#E9DFE2] space-y-2 text-xs">
                <div className="flex justify-between text-[#776C70]">
                  <span>Previous / Opening Drawer Cash:</span>
                  <span className="font-mono font-bold text-[#30262A]">{formatINR(metrics.openingDrawerCash || 0)}</span>
                </div>
                <div className="flex justify-between text-[#776C70]">
                  <span>+ Cash Collected ({range === 'today' ? 'Today' : activePeriod?.label}):</span>
                  <span className="font-mono font-bold text-[#28794B]">+ {formatINR(metrics.cashCollected || 0)}</span>
                </div>
                {(metrics.cashRefunds || 0) > 0 && (
                  <div className="flex justify-between text-[#B42332]">
                    <span>- Cash Refunds:</span>
                    <span className="font-mono font-bold">- {formatINR(metrics.cashRefunds || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#B42332]">
                  <span>- {range === 'today' ? "Today's Cash Expense" : 'Period Cash Expense'} (Drawer Deducted):</span>
                  <span className="font-mono font-bold">- {formatINR(metrics.cashExpenses || 0)}</span>
                </div>
                <div className="flex justify-between text-[#681C32]">
                  <span>- Cash Taken / Bank Deposit (Drawer → Bank):</span>
                  <span className="font-mono font-bold">- {formatINR(metrics.cashTaken || 0)}</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl bg-[#F6EBF0] text-[#681C32] font-bold">
                  <span>Total Cash in Drawer (After Exp &amp; Taken):</span>
                  <span
                    className={`font-mono text-base ${(metrics.closingDrawerCash ?? metrics.netCashInHand ?? 0) < 0 ? 'text-[#B42332]' : 'text-[#681C32]'
                      }`}
                  >
                    {formatINR(metrics.closingDrawerCash ?? metrics.netCashInHand ?? 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Top Moving Ethnic Designs */}
            <div className="bg-white p-5 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <h3 className="font-serif font-bold text-sm text-[#30262A] border-b border-[#E9DFE2] pb-3 mb-4 flex items-center justify-between">
                <span>Top Moving Ethnic Designs</span>
                <span className="text-[11px] font-sans font-normal text-[#776C70]">
                  Period: {activePeriod?.label}
                </span>
              </h3>
              {!dashboardData?.topProducts || dashboardData.topProducts.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#776C70]">
                  No sales logged in this period.
                </div>
              ) : (
                <div className="space-y-3">
                  {dashboardData.topProducts.map((tp: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs border-b border-[#E9DFE2] pb-2 last:border-b-0">
                      <div>
                        <div className="font-bold text-[#30262A]">{tp.product_name}</div>
                        <div className="text-[10px] text-[#776C70]">
                          Code: {tp.design_code} • {tp.size}/{tp.color}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#28794B]">{tp.units_sold} units sold</div>
                        <div className="font-mono text-[11px] text-[#776C70]">{formatINR(tp.revenue)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bills List in this Period */}
          {dashboardData?.recentInvoices && dashboardData.recentInvoices.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
              <div className="p-4 bg-[#F8F5F0] border-b border-[#E9DFE2] font-bold text-xs text-[#30262A] flex items-center justify-between">
                <span>Bills Generated in {activePeriod?.label} ({dashboardData.recentInvoices.length})</span>
                <span className="text-[11px] text-[#776C70] font-normal">Latest invoices shown</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">Invoice No</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Payment Mode</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {dashboardData.recentInvoices.map((inv: any) => (
                      <tr key={inv.id} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-mono font-bold text-[#681C32]">{inv.invoice_number}</td>
                        <td className="p-3 font-medium text-[#30262A]">{inv.customer_name}</td>
                        <td className="p-3 uppercase text-[11px] font-bold text-[#776C70]">{inv.payment_modes || 'CASH'}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-green-50 text-[#28794B]">
                            {inv.status}
                          </span>
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-[#30262A]">
                          {formatINR(inv.grand_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Cash Taken / Bank Deposits in this Period (Visible on Screen & Print) */}
          {dashboardData?.periodCashTaken && dashboardData.periodCashTaken.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
              <div className="p-4 bg-[#F8F5F0] border-b border-[#E9DFE2] font-bold text-xs text-[#30262A] flex items-center justify-between">
                <span>Cash Taken / Bank Deposits in {activePeriod?.label} ({dashboardData.periodCashTaken.length})</span>
                <span className="font-mono text-[#681C32]">Total: - {formatINR(metrics.cashTaken || 0)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">Date</th>
                      <th className="p-3">Purpose</th>
                      <th className="p-3">Bank / Taken By</th>
                      <th className="p-3">Notes</th>
                      <th className="p-3 text-right">Amount Taken</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {dashboardData.periodCashTaken.map((w: any) => (
                      <tr key={w.id} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-mono text-[#776C70]">{w.withdrawal_date}</td>
                        <td className="p-3 font-bold text-[#28794B]">{w.purpose}</td>
                        <td className="p-3 font-semibold text-[#30262A]">{w.destination || '-'}</td>
                        <td className="p-3 text-[#776C70]">{w.notes || '-'}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#681C32]">- {formatINR(w.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : activeReportTab === 'GST' ? (
        /* ================= GST & HSN TAX REGISTERS ================= */
        <div className="space-y-6">
          {/* Key GST KPI Banner */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Total Taxable Value
              </span>
              <div className="text-xl font-bold font-mono text-[#30262A] mt-1">
                {formatINR(gstSummary.totalTaxable || 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Net base before GST
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                CGST (Central Tax)
              </span>
              <div className="text-xl font-bold font-mono text-[#681C32] mt-1">
                {formatINR(gstSummary.totalCgst || 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Intra-state collection
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                SGST (State Tax MP)
              </span>
              <div className="text-xl font-bold font-mono text-[#681C32] mt-1">
                {formatINR(gstSummary.totalSgst || 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Intra-state collection
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Total Tax (Net GST)
              </span>
              <div className="text-xl font-bold font-mono text-[#28794B] mt-1">
                {formatINR(gstSummary.totalTax || 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Gross: {formatINR(gstSummary.totalGross || 0)}
              </div>
            </div>
          </div>

          {/* Rate-Wise Tax Slabs Table */}
          <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            <div className="p-4 bg-[#F8F5F0] border-b border-[#E9DFE2] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-xs text-[#30262A]">
                  GST Rate-Wise Tax Breakdown (5%, 12%, 18%)
                </h3>
                <p className="text-[11px] text-[#776C70]">
                  Filtered strictly for: <strong>{activePeriod?.label}</strong> ({activePeriod?.startDate} to {activePeriod?.endDate})
                </p>
              </div>
            </div>
            {!gstData?.rateWise || gstData.rateWise.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#776C70]">
                No sales recorded for {activePeriod?.label}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">GST Rate</th>
                      <th className="p-3 text-right">Taxable Value</th>
                      <th className="p-3 text-right">CGST</th>
                      <th className="p-3 text-right">SGST</th>
                      <th className="p-3 text-right">IGST</th>
                      <th className="p-3 text-right">Total Tax Collected</th>
                      <th className="p-3 text-right">Gross Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {gstData.rateWise.map((rw: any) => (
                      <tr key={rw.gst_rate} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-bold text-[#681C32]">{rw.gst_rate}% Slab</td>
                        <td className="p-3 text-right font-mono">{formatINR(rw.total_taxable)}</td>
                        <td className="p-3 text-right font-mono text-[#776C70]">{formatINR(rw.total_cgst)}</td>
                        <td className="p-3 text-right font-mono text-[#776C70]">{formatINR(rw.total_sgst)}</td>
                        <td className="p-3 text-right font-mono text-[#776C70]">{formatINR(rw.total_igst)}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#28794B]">{formatINR(rw.total_tax)}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#30262A]">{formatINR(rw.total_gross)}</td>
                      </tr>
                    ))}
                    {/* Summary Row */}
                    <tr className="bg-[#F8F5F0] font-bold text-xs border-t-2 border-[#E9DFE2]">
                      <td className="p-3 text-[#30262A]">TOTAL ({activePeriod?.label})</td>
                      <td className="p-3 text-right font-mono">{formatINR(gstSummary.totalTaxable || 0)}</td>
                      <td className="p-3 text-right font-mono">{formatINR(gstSummary.totalCgst || 0)}</td>
                      <td className="p-3 text-right font-mono">{formatINR(gstSummary.totalSgst || 0)}</td>
                      <td className="p-3 text-right font-mono">{formatINR(gstSummary.totalIgst || 0)}</td>
                      <td className="p-3 text-right font-mono text-[#28794B]">{formatINR(gstSummary.totalTax || 0)}</td>
                      <td className="p-3 text-right font-mono text-[#681C32]">{formatINR(gstSummary.totalGross || 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* HSN-Wise Summary Table */}
          <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            <div className="p-4 bg-[#F8F5F0] border-b border-[#E9DFE2] font-bold text-xs text-[#30262A]">
              HSN-Wise Summary (GSTR-1 Table 12 Classification)
            </div>
            {!gstData?.hsnWise || gstData.hsnWise.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#776C70]">
                No HSN items billed in {activePeriod?.label}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">HSN Code</th>
                      <th className="p-3 text-center">Total Quantity</th>
                      <th className="p-3 text-right">Taxable Amount</th>
                      <th className="p-3 text-right">Total Tax</th>
                      <th className="p-3 text-right">Invoice Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {gstData.hsnWise.map((hw: any) => (
                      <tr key={hw.hsn_code} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-mono font-bold text-[#681C32]">{hw.hsn_code}</td>
                        <td className="p-3 text-center font-bold">{hw.total_quantity} pcs</td>
                        <td className="p-3 text-right font-mono">{formatINR(hw.total_taxable)}</td>
                        <td className="p-3 text-right font-mono text-[#28794B]">{formatINR(hw.total_tax)}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#30262A]">{formatINR(hw.total_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Cash Drawer, Cash Taken / Bank Deposit & Tax Reconciliation Summary (Shown on Screen & Print) */}
          <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            <div className="p-4 bg-[#F8F5F0] border-b border-[#E9DFE2] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-xs text-[#30262A]">
                  Cash Drawer, Bank Deposit (Cash Taken) &amp; Settlement Summary
                </h3>
                <p className="text-[11px] text-[#776C70]">
                  Reconciliation for {activePeriod?.label} ({activePeriod?.startDate}
                  {activePeriod?.startDate !== activePeriod?.endDate ? ` → ${activePeriod?.endDate}` : ''})
                </p>
              </div>
              <span className="font-mono font-bold text-xs text-[#681C32]">
                Drawer Closing: {formatINR(gstData?.drawerSummary?.closingDrawerCash ?? metrics.closingDrawerCash ?? 0)}
              </span>
            </div>

            <div className="p-4 grid grid-cols-2 md:grid-cols-6 gap-3 text-xs border-b border-[#E9DFE2]">
              <div className="p-2.5 rounded-xl bg-[#F8F5F0]">
                <span className="text-[10px] font-bold uppercase text-[#776C70] block">Opening Drawer</span>
                <span className="font-mono font-bold text-sm text-[#30262A]">
                  {formatINR(gstData?.drawerSummary?.openingDrawerCash ?? metrics.openingDrawerCash ?? 0)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8F5F0]">
                <span className="text-[10px] font-bold uppercase text-[#776C70] block">+ Cash Sales</span>
                <span className="font-mono font-bold text-sm text-[#28794B]">
                  + {formatINR(gstData?.drawerSummary?.cashSales ?? metrics.cashCollected ?? 0)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8F5F0]">
                <span className="text-[10px] font-bold uppercase text-[#776C70] block">- Cash Refunds</span>
                <span className="font-mono font-bold text-sm text-[#B42332]">
                  - {formatINR(gstData?.drawerSummary?.cashRefunds ?? metrics.cashRefunds ?? 0)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8F5F0]">
                <span className="text-[10px] font-bold uppercase text-[#776C70] block">- Cash Expenses</span>
                <span className="font-mono font-bold text-sm text-[#B42332]">
                  - {formatINR(gstData?.drawerSummary?.cashExpenses ?? metrics.cashExpenses ?? 0)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8F5F0]">
                <span className="text-[10px] font-bold uppercase text-[#681C32] block">- Cash Taken / Bank</span>
                <span className="font-mono font-bold text-sm text-[#681C32]">
                  - {formatINR(gstData?.drawerSummary?.cashTaken ?? metrics.cashTaken ?? 0)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F6EBF0] border border-[#E9DFE2]">
                <span className="text-[10px] font-bold uppercase text-[#681C32] block">= Closing Drawer</span>
                <span className="font-mono font-bold text-sm text-[#681C32]">
                  {formatINR(gstData?.drawerSummary?.closingDrawerCash ?? metrics.closingDrawerCash ?? 0)}
                </span>
              </div>
            </div>

            {gstData?.periodCashTaken && gstData.periodCashTaken.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">Date</th>
                      <th className="p-3">Purpose</th>
                      <th className="p-3">Bank / Account / Recipient</th>
                      <th className="p-3">Notes / Slip Ref</th>
                      <th className="p-3">Recorded By</th>
                      <th className="p-3 text-right">Amount Taken</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {gstData.periodCashTaken.map((w: any) => (
                      <tr key={w.id} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-mono text-[#776C70]">{w.withdrawal_date}</td>
                        <td className="p-3 font-bold text-[#28794B]">{w.purpose}</td>
                        <td className="p-3 font-semibold text-[#30262A]">{w.destination || '-'}</td>
                        <td className="p-3 text-[#776C70]">{w.notes || '-'}</td>
                        <td className="p-3 text-[#776C70]">{w.recorded_by_name || 'Staff'}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#681C32]">- {formatINR(w.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-[11px] text-[#776C70]">
                No Cash Taken / Bank Deposit entries recorded in {activePeriod?.label}.
              </div>
            )}
          </div>
        </div>
      ) : activeReportTab === 'PROFIT_LOSS' ? (
        /* ================= PROFIT & LOSS AND INVENTORY VALUATION ================= */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Operating Profit & Loss */}
          <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
            <h3 className="font-serif font-bold text-base text-[#30262A] border-b pb-2 flex items-center justify-between">
              <span>Trading & Operating Result</span>
              <span className="text-xs font-sans font-normal text-[#776C70]">
                Period: {activePeriod?.label}
              </span>
            </h3>
            <div className="divide-y divide-[#E9DFE2] text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#776C70]">Taxable Sales Revenue:</span>
                <span className="font-mono font-bold text-[#30262A]">
                  {formatINR(profitLossData?.taxableRevenue || 0)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between text-[#B42332]">
                <span>- Cost of Goods Sold (Purchase Cost):</span>
                <span className="font-mono font-bold">
                  - {formatINR(profitLossData?.cogs || 0)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between font-bold text-[#28794B] bg-green-50 px-2 rounded">
                <span>= Gross Profit:</span>
                <span className="font-mono text-sm">
                  {formatINR(profitLossData?.grossProfit || 0)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between text-[#B42332]">
                <span>- Store Operating Expenses:</span>
                <span className="font-mono font-bold">
                  - {formatINR(profitLossData?.expenses || 0)}
                </span>
              </div>
              <div className="py-3 flex justify-between font-bold text-sm text-[#681C32] bg-[#F6EBF0] px-3 rounded-lg mt-2">
                <span>= Net Operating Profit:</span>
                <span className="font-mono text-base">
                  {formatINR(profitLossData?.netProfit || 0)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between text-[#30262A] bg-[#F8F5F0] px-2 rounded mt-1">
                <span>Cash Taken / Bank Deposit (Drawer Transfer — Not Expense):</span>
                <span className="font-mono font-bold text-[#681C32]">
                  {formatINR(profitLossData?.cashTaken || 0)}
                </span>
              </div>
              <div className="py-2 flex justify-between text-[#776C70] px-2">
                <span>Closing Cash in Drawer (After Exp &amp; Cash Taken):</span>
                <span className="font-mono font-bold text-[#30262A]">
                  {formatINR(profitLossData?.drawerSummary?.closingDrawerCash ?? 0)}
                </span>
              </div>
            </div>
          </div>

          {/* Current Stock Valuation */}
          <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
            <h3 className="font-serif font-bold text-base text-[#30262A] border-b pb-2">
              Current Inventory Asset Valuation
            </h3>
            <div className="divide-y divide-[#E9DFE2] text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#776C70]">Total Units in Stock:</span>
                <span className="font-mono font-bold text-base text-[#30262A]">
                  {profitLossData?.inventoryValuation?.totalUnits || 0} units
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#776C70]">Asset Cost Valuation (FIFO/Avg):</span>
                <span className="font-mono font-bold text-[#681C32]">
                  {formatINR(profitLossData?.inventoryValuation?.costValue || 0)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#776C70]">Retail Market Value:</span>
                <span className="font-mono font-bold text-[#30262A]">
                  {formatINR(profitLossData?.inventoryValuation?.retailValue || 0)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between font-bold text-[#28794B] bg-green-50 px-2 rounded">
                <span>Potential Inventory Gross Margin:</span>
                <span className="font-mono text-sm">
                  {formatINR(profitLossData?.inventoryValuation?.potentialMargin || 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ================= 4. TODAY EXPENSE & NET CASH RECONCILIATION ================= */
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Previous Drawer Cash
              </span>
              <div className="text-2xl font-bold font-mono text-[#30262A] mt-1">
                {formatINR(metrics.openingDrawerCash || 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Carried forward balance
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Cash Sales Collected
              </span>
              <div className="text-2xl font-bold font-mono text-[#28794B] mt-1">
                + {formatINR(metrics.cashCollected || 0)}
              </div>
              {(metrics.cashRefunds || 0) > 0 && (
                <div className="text-[11px] text-[#B42332] mt-1">
                  Cash Refunds: - {formatINR(metrics.cashRefunds || 0)}
                </div>
              )}
            </div>
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Cash Expenses Deducted
              </span>
              <div className="text-2xl font-bold font-mono text-[#B42332] mt-1">
                - {formatINR(metrics.cashExpenses || 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Digital/Bank Exp: {formatINR(metrics.nonCashExpenses || 0)}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Cash Taken / Bank Deposit
              </span>
              <div className="text-2xl font-bold font-mono text-[#681C32] mt-1">
                - {formatINR(metrics.cashTaken || 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                {metrics.cashTakenCount || 0} drawer transfers • Total Exp: {formatINR(metrics.totalExpenses || 0)}
              </div>
            </div>
            <div className="bg-[#F6EBF0] p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#681C32] block">
                Total Cash in Drawer
              </span>
              <div
                className={`text-2xl font-bold font-mono mt-1 ${(metrics.closingDrawerCash ?? metrics.netCashInHand ?? 0) < 0 ? 'text-[#B42332]' : 'text-[#681C32]'
                  }`}
              >
                {formatINR(metrics.closingDrawerCash ?? metrics.netCashInHand ?? 0)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-1">
                Prev + Sales - Refunds - Exp - Taken
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            <div className="p-4 bg-[#F8F5F0] border-b border-[#E9DFE2] font-bold text-xs text-[#30262A] flex items-center justify-between">
              <span>Itemized Expenses ({activePeriod?.label})</span>
              <span className="text-[11px] text-[#776C70] font-normal">
                {activePeriod?.startDate} {activePeriod?.startDate !== activePeriod?.endDate && `→ ${activePeriod?.endDate}`}
              </span>
            </div>
            {!dashboardData?.periodExpenses || dashboardData.periodExpenses.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#776C70]">
                No expenses recorded for this period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">Date</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Mode</th>
                      <th className="p-3">Recorded By</th>
                      <th className="p-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {dashboardData.periodExpenses.map((e: any) => (
                      <tr key={e.id} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-mono text-[#776C70]">{e.expense_date}</td>
                        <td className="p-3">
                          <span className="font-bold text-[11px] px-2 py-0.5 rounded bg-[#F6EBF0] text-[#681C32]">
                            {e.category}
                          </span>
                        </td>
                        <td className="p-3 font-medium text-[#30262A]">{e.description || '-'}</td>
                        <td className="p-3 font-bold uppercase text-[11px]">{e.payment_mode}</td>
                        <td className="p-3 text-[#776C70]">{e.recorded_by_name || 'Staff'}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#B42332]">
                          - {formatINR(e.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Itemized Cash Taken / Bank Deposits Table */}
      <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
        <div className="p-4 bg-[#F8F5F0] border-b border-[#E9DFE2] font-bold text-xs text-[#30262A] flex items-center justify-between">
          <span>Itemized Cash Taken / Bank Deposits ({activePeriod?.label})</span>
          <span className="font-mono text-[#681C32]">
            Total: - {formatINR(metrics.cashTaken || 0)}
          </span>
        </div>
        {!dashboardData?.periodCashTaken || dashboardData.periodCashTaken.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#776C70]">
            No Cash Taken / Bank Deposit entries recorded for this period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-white border-b text-[10px] font-bold text-[#776C70] uppercase">
                  <th className="p-3">Date</th>
                  <th className="p-3">Purpose</th>
                  <th className="p-3">Bank / Account / Recipient</th>
                  <th className="p-3">Notes / Slip Ref</th>
                  <th className="p-3">Recorded By</th>
                  <th className="p-3 text-right">Amount Taken</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFE2]">
                {dashboardData.periodCashTaken.map((w: any) => (
                  <tr key={w.id} className="hover:bg-[#FDFBFA]">
                    <td className="p-3 font-mono text-[#776C70]">{w.withdrawal_date}</td>
                    <td className="p-3">
                      <span className="font-bold text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-[#28794B] border border-emerald-200">
                        {w.purpose}
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-[#30262A]">{w.destination || '-'}</td>
                    <td className="p-3 text-[#776C70]">{w.notes || '-'}</td>
                    <td className="p-3 text-[#776C70]">{w.recorded_by_name || 'Staff'}</td>
                    <td className="p-3 text-right font-mono font-bold text-[#681C32]">
                      - {formatINR(w.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </div>
      )}
    </div>
  );
};
