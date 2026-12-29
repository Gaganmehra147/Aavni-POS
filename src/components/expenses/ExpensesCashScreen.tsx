import React, { useState, useEffect } from 'react';
import { CashSession } from '../../types';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../lib/currency';
import { Wallet, Plus, Lock, Unlock, AlertCircle, CheckCircle2, Calendar, Trash2, Landmark } from 'lucide-react';

function getLocalYmd(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ExpensesCashScreen: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [activeTab, setActiveTab] = useState<'EXPENSES' | 'CASH_TAKEN' | 'DRAWER'>('EXPENSES');
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expSummary, setExpSummary] = useState<{
    totalExpenses: number;
    cashExpenses: number;
    nonCashExpenses: number;
    count: number;
  }>({ totalExpenses: 0, cashExpenses: 0, nonCashExpenses: 0, count: 0 });
  const [cashTakenList, setCashTakenList] = useState<any[]>([]);
  const [cashTakenSummary, setCashTakenSummary] = useState<{
    totalCashTaken: number;
    bankDepositTotal: number;
    ownerWithdrawalTotal: number;
    otherTakenTotal: number;
    count: number;
  }>({ totalCashTaken: 0, bankDepositTotal: 0, ownerWithdrawalTotal: 0, otherTakenTotal: 0, count: 0 });
  const [dailyCashSummary, setDailyCashSummary] = useState<{
    date: string;
    openingDrawerCash?: number;
    cashSales: number;
    cashRefunds: number;
    cashExpenses: number;
    cashTaken?: number;
    periodNetCash?: number;
    netCash: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  // Calendar / Daily filter state (defaults to Today)
  const [dateFilterMode, setDateFilterMode] = useState<'today' | 'yesterday' | 'week' | 'month' | 'custom' | 'all'>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalYmd(0));

  // New Expense form
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expCategory, setExpCategory] = useState('Packaging');
  const [expAmount, setExpAmount] = useState<number>(0);
  const [expMode, setExpMode] = useState('CASH');
  const [expDesc, setExpDesc] = useState('');
  const [expDate, setExpDate] = useState<string>(() => getLocalYmd(0));

  // New Cash Taken / Bank Deposit form
  const [showAddCashTaken, setShowAddCashTaken] = useState(false);
  const [takenPurpose, setTakenPurpose] = useState('Bank Deposit');
  const [takenAmount, setTakenAmount] = useState<number>(0);
  const [takenDestination, setTakenDestination] = useState('');
  const [takenNotes, setTakenNotes] = useState('');
  const [takenDate, setTakenDate] = useState<string>(() => getLocalYmd(0));

  // Cash Session Drawer
  const [session, setSession] = useState<CashSession | null>(null);
  const [liveSummary, setLiveSummary] = useState<any>(null);
  const [openCashAmount, setOpenCashAmount] = useState<number>(5000);
  const [openRemarks, setOpenRemarks] = useState('Morning drawer opening float');
  const [countedCash, setCountedCash] = useState<number>(0);
  const [closeRemarks, setCloseRemarks] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const resolveExpenseDateQuery = () => {
    const today = getLocalYmd(0);
    if (dateFilterMode === 'today') return { start_date: today, end_date: today };
    if (dateFilterMode === 'yesterday') {
      const y = getLocalYmd(-1);
      return { start_date: y, end_date: y };
    }
    if (dateFilterMode === 'week') return { start_date: getLocalYmd(-6), end_date: today };
    if (dateFilterMode === 'month') {
      const now = new Date();
      const ms = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      return { start_date: ms, end_date: today };
    }
    if (dateFilterMode === 'custom' && selectedDate) {
      return { start_date: selectedDate, end_date: selectedDate };
    }
    return {};
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const q = resolveExpenseDateQuery();
      const qs = new URLSearchParams();
      if (q.start_date) qs.set('start_date', q.start_date);
      if (q.end_date) qs.set('end_date', q.end_date);
      const querySuffix = qs.toString() ? `?${qs.toString()}` : '';

      const [expRes, takenRes, sessRes] = await Promise.all([
        api.get<{ expenses: any[]; summary?: any; dailyCashSummary?: any }>(`/expenses${querySuffix}`),
        api.get<{ entries: any[]; summary?: any; dailyCashSummary?: any }>(`/expenses/cash-taken${querySuffix}`),
        api.get<{ session: CashSession | null; liveSummary: any; suggestedOpeningCash?: number }>('/expenses/cash-session/current')
      ]);
      setExpenses(expRes.expenses || []);
      if (expRes.summary) setExpSummary(expRes.summary);
      setCashTakenList(takenRes.entries || []);
      if (takenRes.summary) setCashTakenSummary(takenRes.summary);
      if (expRes.dailyCashSummary || takenRes.dailyCashSummary) {
        setDailyCashSummary(expRes.dailyCashSummary || takenRes.dailyCashSummary);
      }
      setSession(sessRes.session);
      setLiveSummary(sessRes.liveSummary);
      if (sessRes.liveSummary?.expectedCash !== undefined) {
        setCountedCash(sessRes.liveSummary.expectedCash);
      } else if (!sessRes.session && sessRes.suggestedOpeningCash !== undefined) {
        setOpenCashAmount(sessRes.suggestedOpeningCash);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [dateFilterMode, selectedDate]);

  const handleDeleteExpense = async (id: number, desc: string, amt: number) => {
    if (!isAdmin) return;
    if (!confirm(`Delete expense "${desc || 'Expense'}" (${formatINR(amt)})?\n\nCash drawer & report balance will update immediately.`)) {
      return;
    }
    try {
      const res = await api.delete<{ message: string }>(`/expenses/${id}`);
      setMessage({ type: 'success', text: res.message || 'Expense deleted' });
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to delete expense' });
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expAmount <= 0) return;
    try {
      await api.post('/expenses', {
        expense_date: expDate,
        category: expCategory,
        amount: expAmount,
        payment_mode: expMode,
        description: expDesc
      });
      setShowAddExpense(false);
      setExpAmount(0);
      setExpDesc('');
      setMessage({ type: 'success', text: 'Expense logged successfully' });
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to record expense' });
    }
  };

  const handleAddCashTaken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (takenAmount <= 0) return;
    try {
      await api.post('/expenses/cash-taken', {
        withdrawal_date: takenDate,
        purpose: takenPurpose,
        amount: takenAmount,
        destination: takenDestination,
        notes: takenNotes
      });
      setShowAddCashTaken(false);
      setTakenAmount(0);
      setTakenDestination('');
      setTakenNotes('');
      setMessage({ type: 'success', text: 'Cash taken / bank deposit logged & deducted from drawer' });
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to record cash taken' });
    }
  };

  const handleDeleteCashTaken = async (id: number, purpose: string, amt: number) => {
    if (!isAdmin) return;
    if (!confirm(`Delete cash taken entry "${purpose}" (${formatINR(amt)})?\n\nCash drawer & report balance will update immediately.`)) {
      return;
    }
    try {
      const res = await api.delete<{ message: string }>(`/expenses/cash-taken/${id}`);
      setMessage({ type: 'success', text: res.message || 'Cash taken entry deleted' });
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to delete entry' });
    }
  };

  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/expenses/cash-session/open', {
        opening_cash: openCashAmount,
        remarks: openRemarks
      });
      setMessage({ type: 'success', text: 'Cash session opened successfully' });
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to open session' });
    }
  };

  const handleCloseSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirm('Are you sure you want to reconcile and close the drawer session?')) {
      try {
        const res = await api.post<{ expectedCash: number; counted: number; variance: number }>(
          '/expenses/cash-session/close',
          {
            actual_cash: countedCash,
            remarks: closeRemarks
          }
        );
        setMessage({
          type: 'success',
          text: `Cash session closed. Variance: ${formatINR(res.variance)}`
        });
        fetchData();
      } catch (err: any) {
        setMessage({ type: 'error', text: err.message || 'Failed to close session' });
      }
    }
  };

  return (
    <div className="p-6 space-y-6 bg-[#F8F5F0] min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl text-[#30262A] tracking-wide">
            Expenses & Cash Drawer Closing
          </h1>
          <p className="text-xs text-[#776C70]">
            Track store operating costs, alteration fees, packaging, and perform daily physical cash drawer reconciliation
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setShowAddCashTaken(true)}
            className="px-4 py-2 bg-[#28794B] hover:bg-[#1E5D39] text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-xs"
          >
            <Landmark className="w-4 h-4" />
            <span>Record Cash Taken</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddExpense(true)}
            className="px-4 py-2 bg-[#681C32] hover:bg-[#451222] text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Record Expense</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#E9DFE2] space-x-4 overflow-x-auto">
        <button
          onClick={() => setActiveTab('EXPENSES')}
          className={`pb-2 text-xs font-bold transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'EXPENSES' ? 'border-[#681C32] text-[#681C32]' : 'border-transparent text-[#776C70]'
          }`}
        >
          Expense Ledger ({expenses.length})
        </button>
        <button
          onClick={() => setActiveTab('CASH_TAKEN')}
          className={`pb-2 text-xs font-bold transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'CASH_TAKEN' ? 'border-[#681C32] text-[#681C32]' : 'border-transparent text-[#776C70]'
          }`}
        >
          Cash Taken / Bank Deposit ({cashTakenList.length})
        </button>
        <button
          onClick={() => setActiveTab('DRAWER')}
          className={`pb-2 text-xs font-bold transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'DRAWER' ? 'border-[#681C32] text-[#681C32]' : 'border-transparent text-[#776C70]'
          }`}
        >
          Daily Cash Drawer Session
        </button>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center space-x-2 ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-[#28794B]'
              : 'bg-red-50 border-red-200 text-[#B42332]'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* EXPENSE LEDGER */}
      {activeTab === 'EXPENSES' && (
        <div className="space-y-4">
          {/* Calendar & Quick Daily Filter Bar */}
          <div className="p-3.5 bg-white rounded-2xl border border-[#E9DFE2] shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'today', label: 'Today (आज)' },
                { id: 'yesterday', label: 'Yesterday (कल)' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'all', label: 'All History' }
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDateFilterMode(pill.id as any)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                    dateFilterMode === pill.id
                      ? 'bg-[#681C32] text-white shadow-xs'
                      : 'bg-[#F8F5F0] text-[#776C70] hover:text-[#30262A]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-2 text-xs bg-[#F8F5F0] px-3 py-1.5 rounded-xl border border-[#E9DFE2]">
              <Calendar className="w-4 h-4 text-[#681C32]" />
              <span className="font-bold text-[#776C70]">Pick Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setDateFilterMode('custom');
                }}
                className="bg-white border border-[#E9DFE2] rounded-lg px-2 py-1 text-xs font-mono font-semibold text-[#30262A]"
              />
            </div>
          </div>

          {/* Daily Expense & Cash Drawer Deduction Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Period Total Expenses
              </span>
              <div className="text-xl font-bold font-mono text-[#B42332] mt-1">
                {formatINR(expSummary.totalExpenses)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">{expSummary.count} expense entries</div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Cash Expense (Drawer Deducted)
              </span>
              <div className="text-xl font-bold font-mono text-[#B42332] mt-1">
                - {formatINR(expSummary.cashExpenses)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">Deducted directly from cash</div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                UPI / Bank Expenses
              </span>
              <div className="text-xl font-bold font-mono text-[#30262A] mt-1">
                {formatINR(expSummary.nonCashExpenses)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">Paid digitally / bank</div>
            </div>

            <div className="bg-[#F6EBF0] p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#681C32] block">
                {session && dateFilterMode === 'today'
                  ? 'Live Cash Drawer Balance'
                  : `Total Drawer Cash (${dailyCashSummary?.date || 'Today'})`}
              </span>
              <div className="text-xl font-bold font-mono text-[#681C32] mt-1">
                {formatINR(
                  session && dateFilterMode === 'today'
                    ? liveSummary?.expectedCash || 0
                    : dailyCashSummary?.netCash || 0
                )}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">
                {session && dateFilterMode === 'today'
                  ? `Open ₹${Math.round(liveSummary?.openingCash || 0)} + Sales ₹${Math.round(liveSummary?.cashSales || 0)} - Exp ₹${Math.round(liveSummary?.cashExpenses || 0)} - Taken ₹${Math.round(liveSummary?.cashTaken || 0)}`
                  : `Prev ₹${Math.round(dailyCashSummary?.openingDrawerCash || 0)} + Sales ₹${Math.round(dailyCashSummary?.cashSales || 0)} - Exp ₹${Math.round(dailyCashSummary?.cashExpenses || 0)} - Taken ₹${Math.round(dailyCashSummary?.cashTaken || 0)}`}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-xs text-[#776C70]">Loading expenses...</div>
            ) : expenses.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#776C70]">
                No expenses recorded for this date/period. Click <strong>+ Record Expense</strong> above to add one.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F8F5F0] border-b text-[10px] font-bold text-[#776C70] uppercase tracking-wider">
                      <th className="p-3">Date</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Payment Mode</th>
                      <th className="p-3">Recorded By</th>
                      <th className="p-3 text-right">Amount</th>
                      {isAdmin && <th className="p-3 text-center">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-mono text-[#776C70]">{e.expense_date}</td>
                        <td className="p-3">
                          <span className="font-bold text-[11px] px-2 py-0.5 rounded bg-[#F6EBF0] text-[#681C32]">
                            {e.category}
                          </span>
                        </td>
                        <td className="p-3 text-[#30262A] font-medium">{e.description || '-'}</td>
                        <td className="p-3">
                          <span
                            className={`font-bold text-[10px] uppercase px-2 py-0.5 rounded ${
                              String(e.payment_mode).toUpperCase() === 'CASH'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {e.payment_mode}
                          </span>
                        </td>
                        <td className="p-3 text-[#776C70]">{e.recorded_by_name || 'Staff'}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#B42332] text-sm">
                          {formatINR(e.amount)}
                        </td>
                        {isAdmin && (
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(e.id, e.description, e.amount)}
                              className="p-1.5 rounded-lg text-[#B42332] hover:bg-red-50 cursor-pointer"
                              title="Delete expense (Admin only)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CASH TAKEN / BANK DEPOSIT LEDGER (Same Structure + Calendar) */}
      {activeTab === 'CASH_TAKEN' && (
        <div className="space-y-4">
          {/* Calendar & Quick Daily Filter Bar */}
          <div className="p-3.5 bg-white rounded-2xl border border-[#E9DFE2] shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'today', label: 'Today (आज)' },
                { id: 'yesterday', label: 'Yesterday (कल)' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'all', label: 'All History' }
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDateFilterMode(pill.id as any)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                    dateFilterMode === pill.id
                      ? 'bg-[#681C32] text-white shadow-xs'
                      : 'bg-[#F8F5F0] text-[#776C70] hover:text-[#30262A]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-2 text-xs bg-[#F8F5F0] px-3 py-1.5 rounded-xl border border-[#E9DFE2]">
              <Calendar className="w-4 h-4 text-[#681C32]" />
              <span className="font-bold text-[#776C70]">Pick Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setDateFilterMode('custom');
                }}
                className="bg-white border border-[#E9DFE2] rounded-lg px-2 py-1 text-xs font-mono font-semibold text-[#30262A]"
              />
            </div>
          </div>

          {/* Daily Cash Taken & Cash Drawer Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Period Total Cash Taken
              </span>
              <div className="text-xl font-bold font-mono text-[#681C32] mt-1">
                - {formatINR(cashTakenSummary.totalCashTaken)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">{cashTakenSummary.count} drawer transfer entries</div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Bank Deposits
              </span>
              <div className="text-xl font-bold font-mono text-[#28794B] mt-1">
                {formatINR(cashTakenSummary.bankDepositTotal)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">Physical cash sent to bank</div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#776C70] block">
                Owner / Safe Transfers
              </span>
              <div className="text-xl font-bold font-mono text-[#30262A] mt-1">
                {formatINR(cashTakenSummary.ownerWithdrawalTotal + cashTakenSummary.otherTakenTotal)}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">Non-expense drawer withdrawals</div>
            </div>

            <div className="bg-[#F6EBF0] p-4 rounded-xl border border-[#E9DFE2] shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#681C32] block">
                {session && dateFilterMode === 'today'
                  ? 'Live Cash Drawer Balance'
                  : `Total Drawer Cash (${dailyCashSummary?.date || 'Today'})`}
              </span>
              <div className="text-xl font-bold font-mono text-[#681C32] mt-1">
                {formatINR(
                  session && dateFilterMode === 'today'
                    ? liveSummary?.expectedCash || 0
                    : dailyCashSummary?.netCash || 0
                )}
              </div>
              <div className="text-[11px] text-[#776C70] mt-0.5">
                {session && dateFilterMode === 'today'
                  ? `Open ₹${Math.round(liveSummary?.openingCash || 0)} + Sales ₹${Math.round(liveSummary?.cashSales || 0)} - Exp ₹${Math.round(liveSummary?.cashExpenses || 0)} - Taken ₹${Math.round(liveSummary?.cashTaken || 0)}`
                  : `Prev ₹${Math.round(dailyCashSummary?.openingDrawerCash || 0)} + Sales ₹${Math.round(dailyCashSummary?.cashSales || 0)} - Exp ₹${Math.round(dailyCashSummary?.cashExpenses || 0)} - Taken ₹${Math.round(dailyCashSummary?.cashTaken || 0)}`}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-xs text-[#776C70]">Loading cash taken entries...</div>
            ) : cashTakenList.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#776C70]">
                No cash taken / bank deposit recorded for this date/period. Click <strong>+ Record Cash Taken</strong> above when cash is taken from the drawer for bank deposit.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F8F5F0] border-b text-[10px] font-bold text-[#776C70] uppercase tracking-wider">
                      <th className="p-3">Date</th>
                      <th className="p-3">Purpose</th>
                      <th className="p-3">Bank / Account / Recipient</th>
                      <th className="p-3">Notes / Slip Ref</th>
                      <th className="p-3">Recorded By</th>
                      <th className="p-3 text-right">Amount Taken</th>
                      {isAdmin && <th className="p-3 text-center">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {cashTakenList.map((w) => (
                      <tr key={w.id} className="hover:bg-[#FDFBFA]">
                        <td className="p-3 font-mono text-[#776C70]">{w.withdrawal_date}</td>
                        <td className="p-3">
                          <span className="font-bold text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-[#28794B] border border-emerald-200">
                            {w.purpose}
                          </span>
                        </td>
                        <td className="p-3 text-[#30262A] font-semibold">{w.destination || '-'}</td>
                        <td className="p-3 text-[#776C70]">{w.notes || '-'}</td>
                        <td className="p-3 text-[#776C70]">{w.recorded_by_name || 'Staff'}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#681C32] text-sm">
                          - {formatINR(w.amount)}
                        </td>
                        {isAdmin && (
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteCashTaken(w.id, w.purpose, w.amount)}
                              className="p-1.5 rounded-lg text-[#B42332] hover:bg-red-50 cursor-pointer"
                              title="Delete cash taken entry (Admin only)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CASH DRAWER CLOSING VIEW */}
      {activeTab === 'DRAWER' && (
        <div className="space-y-6">
          {session ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Live Drawer Reconciliation Stats */}
              <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
                <div className="flex items-center space-x-2 text-[#28794B] font-bold text-sm">
                  <Unlock className="w-4 h-4" />
                  <span>Session Active (Opened by {session.opened_by_name})</span>
                </div>
                <div className="text-xs text-[#776C70]">
                  Opened at: {new Date(session.opened_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </div>

                <div className="divide-y divide-[#E9DFE2] text-xs pt-2">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-[#776C70]">Opening Cash Float:</span>
                    <span className="font-mono font-bold text-[#30262A]">{formatINR(liveSummary?.openingCash)}</span>
                  </div>
                  <div className="py-2.5 flex justify-between text-[#28794B]">
                    <span>+ Cash Sales Collections:</span>
                    <span className="font-mono font-bold">{formatINR(liveSummary?.cashSales)}</span>
                  </div>
                  <div className="py-2.5 flex justify-between text-[#B42332]">
                    <span>- Cash Refunds Given:</span>
                    <span className="font-mono font-bold">- {formatINR(liveSummary?.cashRefunds)}</span>
                  </div>
                  <div className="py-2.5 flex justify-between text-[#B42332]">
                    <span>- Cash Expenses Paid:</span>
                    <span className="font-mono font-bold">- {formatINR(liveSummary?.cashExpenses)}</span>
                  </div>
                  <div className="py-2.5 flex justify-between text-[#B42332]">
                    <span>- Cash Taken / Bank Deposit:</span>
                    <span className="font-mono font-bold">- {formatINR(liveSummary?.cashTaken || 0)}</span>
                  </div>
                  <div className="py-3 flex justify-between font-bold text-sm text-[#681C32] bg-[#F6EBF0] px-3 rounded-lg mt-2">
                    <span>Expected Drawer Cash:</span>
                    <span className="font-mono text-base">{formatINR(liveSummary?.expectedCash)}</span>
                  </div>
                </div>

                <p className="text-[11px] text-[#776C70] italic">
                  Note: Digital collections (UPI, Cards) are settled to the bank account and excluded from physical drawer balance.
                </p>
              </div>

              {/* End of Day Closing Form */}
              <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
                <h3 className="font-serif font-bold text-base text-[#30262A] flex items-center space-x-2">
                  <Lock className="w-4 h-4 text-[#681C32]" />
                  <span>End-of-Day Physical Cash Drawer Closing</span>
                </h3>

                <form onSubmit={handleCloseSession} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-[#776C70] uppercase mb-1">
                      Actual Physical Cash Counted (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="any"
                      value={countedCash}
                      onChange={(e) => setCountedCash(Number(e.target.value) || 0)}
                      className="w-full p-3 border-2 border-[#E9DFE2] focus:border-[#681C32] rounded-xl font-mono text-xl font-bold text-[#30262A] focus:outline-none"
                    />
                  </div>

                  {/* Live Variance */}
                  {liveSummary && (
                    <div className="p-3 rounded-xl border flex justify-between items-center text-xs">
                      <span className="font-bold text-[#776C70]">Drawer Variance:</span>
                      <span
                        className={`font-mono font-bold text-sm ${
                          countedCash - liveSummary.expectedCash === 0
                            ? 'text-[#28794B]'
                            : countedCash - liveSummary.expectedCash < 0
                            ? 'text-[#B42332]'
                            : 'text-[#B7791F]'
                        }`}
                      >
                        {formatINR(countedCash - liveSummary.expectedCash)}
                        {countedCash - liveSummary.expectedCash === 0 ? ' (Balanced)' : countedCash - liveSummary.expectedCash < 0 ? ' (Shortage)' : ' (Surplus)'}
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-[#776C70] mb-1">Manager / Cashier Remarks</label>
                    <textarea
                      rows={2}
                      value={closeRemarks}
                      onChange={(e) => setCloseRemarks(e.target.value)}
                      placeholder="Count verified by Manager Rajesh Sharma"
                      className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-[#681C32] hover:bg-[#451222] text-white font-bold rounded-xl text-xs shadow-sm transition-colors cursor-pointer"
                  >
                    Close Session & Sign Off Drawer
                  </button>
                </form>
              </div>
            </div>
          ) : (
            /* Open New Session Box */
            <div className="max-w-md mx-auto bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#F6EBF0] text-[#681C32] mx-auto flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-lg text-[#30262A]">No Active Cash Session</h3>
              <p className="text-xs text-[#776C70]">
                Open a new drawer session with opening float to track cash flow throughout the retail shift.
              </p>

              <form onSubmit={handleOpenSession} className="space-y-3 text-xs text-left">
                <div>
                  <label className="block font-bold text-[#776C70] mb-1">Opening Cash Float (₹)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={openCashAmount}
                    onChange={(e) => setOpenCashAmount(Number(e.target.value) || 0)}
                    className="w-full p-2.5 border border-[#E9DFE2] rounded-lg font-mono font-bold text-base"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#776C70] mb-1">Remarks</label>
                  <input
                    type="text"
                    value={openRemarks}
                    onChange={(e) => setOpenRemarks(e.target.value)}
                    className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-[#28794B] hover:bg-[#1E5D39] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Open Cash Drawer Session
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Record Expense Modal */}
      {showAddExpense && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-[#E9DFE2]">
            <h3 className="font-serif font-bold text-base text-[#30262A] mb-4">Record Operating Expense</h3>
            <form onSubmit={handleAddExpense} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#776C70] mb-1">Expense Date *</label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-mono font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Category *</label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-semibold"
                >
                  <option value="Packaging">Packaging (Carry bags, tags, ribbons)</option>
                  <option value="Alteration">Tailoring / Alteration Charges</option>
                  <option value="Staff Salary">Staff Daily Wage / Salary Advance</option>
                  <option value="Electricity">Electricity / Generator Fuel</option>
                  <option value="Rent">Store Rent</option>
                  <option value="Transport">Transport / Courier / Freight</option>
                  <option value="Marketing">Local Marketing / Social Media</option>
                  <option value="Refreshments">Tea / Snacks / Refreshments</option>
                  <option value="Maintenance">Store Cleaning & Maintenance</option>
                  <option value="Other">Other Expenses</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={expAmount || ''}
                  onChange={(e) => setExpAmount(Number(e.target.value) || 0)}
                  className="w-full p-2 border border-[#E9DFE2] rounded-lg font-mono font-bold text-base text-[#B42332]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Payment Method</label>
                <select
                  value={expMode}
                  onChange={(e) => setExpMode(e.target.value)}
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                >
                  <option value="CASH">Cash Drawer</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">Bank Account</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Description / Bill Memo</label>
                <input
                  type="text"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="e.g. Paid for 200 luxury boutique bags"
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddExpense(false)}
                  className="px-3 py-2 border rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#681C32] text-white rounded-lg font-bold"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Cash Taken / Bank Deposit Modal */}
      {showAddCashTaken && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-[#E9DFE2]">
            <h3 className="font-serif font-bold text-base text-[#30262A] mb-1">
              Record Cash Taken / Bank Deposit
            </h3>
            <p className="text-[11px] text-[#776C70] mb-4">
              Deducts physical cash from drawer without counting it as a store P&amp;L expense.
            </p>
            <form onSubmit={handleAddCashTaken} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#776C70] mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={takenDate}
                  onChange={(e) => setTakenDate(e.target.value)}
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-mono font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Purpose *</label>
                <select
                  value={takenPurpose}
                  onChange={(e) => setTakenPurpose(e.target.value)}
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-semibold"
                >
                  <option value="Bank Deposit">Bank Deposit (Physical Cash → Bank)</option>
                  <option value="Owner Withdrawal">Owner / Partner Cash Taken</option>
                  <option value="Safe / Locker Transfer">Safe / Locker Cash Transfer</option>
                  <option value="Other Cash Taken">Other Cash Transfer</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Amount Taken (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={takenAmount || ''}
                  onChange={(e) => setTakenAmount(Number(e.target.value) || 0)}
                  placeholder="e.g. 15000"
                  className="w-full p-2 border border-[#E9DFE2] rounded-lg font-mono font-bold text-base text-[#28794B]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Bank Account / Taken By</label>
                <input
                  type="text"
                  value={takenDestination}
                  onChange={(e) => setTakenDestination(e.target.value)}
                  placeholder="e.g. HDFC Current A/C, SBI Deposit, Jinesh ji"
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-[#776C70] mb-1">Notes / Deposit Slip Ref</label>
                <input
                  type="text"
                  value={takenNotes}
                  onChange={(e) => setTakenNotes(e.target.value)}
                  placeholder="e.g. Evening cash deposit slip #402"
                  className="w-full p-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddCashTaken(false)}
                  className="px-3 py-2 border rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#28794B] hover:bg-[#1E5D39] text-white rounded-lg font-bold"
                >
                  Save Cash Taken
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
