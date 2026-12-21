import React, { useState, useEffect } from 'react';
import { OnlineOrder } from '../../types';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/currency';
import {
  Package,
  Truck,
  Globe,
  Search,
  CheckCircle2,
  Printer,
  ExternalLink,
  MessageCircle,
  X,
  RefreshCw,
  Scissors
} from 'lucide-react';

interface OnlineOrdersScreenProps {
  onPrintA4Invoice: (invoiceId: number) => void;
}

export const OnlineOrdersScreen: React.FC<OnlineOrdersScreenProps> = ({ onPrintA4Invoice }) => {
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Dispatch Modal (Shiprocket / Manual AWB)
  const [dispatchOrder, setDispatchOrder] = useState<OnlineOrder | null>(null);
  const [dispatchMode, setDispatchMode] = useState<'SHIPROCKET' | 'MANUAL'>('SHIPROCKET');
  const [weightKg, setWeightKg] = useState('1.5');
  const [lengthCm, setLengthCm] = useState('38');
  const [breadthCm, setBreadthCm] = useState('30');
  const [heightCm, setHeightCm] = useState('10');
  const [manualCourier, setManualCourier] = useState('Delhivery');
  const [manualAwb, setManualAwb] = useState('');
  const [manualTrackUrl, setManualTrackUrl] = useState('');
  const [booking, setBooking] = useState(false);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await api.get<{ orders: OnlineOrder[] }>(`/storefront/orders?${qs.toString()}`);
      setOrders(res.orders || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchOrders, 200);
    return () => clearTimeout(timer);
  }, [statusFilter, search]);

  const handleUpdateOrder = async (orderId: number, updates: any) => {
    try {
      await api.patch(`/storefront/orders/${orderId}`, updates);
      fetchOrders();
    } catch (err: any) {
      alert(err.message || 'Failed to update order');
    }
  };

  const handleBookShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchOrder) return;
    setBooking(true);
    try {
      const res = await api.post<any>(`/shipping/orders/${dispatchOrder.id}/book`, {
        mode: dispatchMode,
        weight_kg: Number(weightKg),
        length_cm: Number(lengthCm),
        breadth_cm: Number(breadthCm),
        height_cm: Number(heightCm),
        manual_courier: manualCourier,
        manual_awb: manualAwb,
        manual_tracking_url: manualTrackUrl
      });
      alert(res.message || 'Shipment booked!');
      setDispatchOrder(null);
      fetchOrders();
    } catch (err: any) {
      alert(err.message || 'Shipment booking failed');
    } finally {
      setBooking(false);
    }
  };

  const getWaOrderMsg = (o: OnlineOrder) => {
    const clean = String(o.customer_phone || '').replace(/\D/g, '');
    const target = clean.length === 10 ? `91${clean}` : clean;
    const trackNote = o.awb_code ? `\n📦 Tracking AWB: ${o.awb_code} (${o.courier_name || ''})` : '';
    const msg = `Namaste ${o.customer_name} ji! 🙏 Your AAVNI ETHNICWEAR order *${o.order_number}* status is currently *${o.order_status}*.${trackNote}`;
    return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="p-6 space-y-6 bg-[#F8F5F0] min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl text-[#30262A] tracking-wide">
            Online E-Commerce Orders & Courier Dispatch
          </h1>
          <p className="text-xs text-[#776C70]">
            Manage Domestic & International orders, book Shiprocket / Shiprocket X pickups, and print GST/Export invoices
          </p>
        </div>

        <button
          type="button"
          onClick={fetchOrders}
          className="px-4 py-2 bg-[#681C32] text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Orders</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {['ALL', 'NEW', 'CONFIRMED', 'ALTERATION', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                statusFilter === st ? 'bg-[#681C32] text-white border-[#681C32]' : 'bg-[#F8F5F0] text-[#776C70] border-[#E9DFE2]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-64">
          <Search className="w-4 h-4 text-[#776C70] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, Customer, AWB..."
            className="w-full pl-9 pr-3 py-1.5 bg-[#F8F5F0] border rounded-lg text-xs"
          />
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white p-12 rounded-2xl border text-center text-xs text-[#776C70]">Loading website orders...</div>
        ) : orders.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border text-center text-xs text-[#776C70]">No online orders found.</div>
        ) : (
          orders.map((ord) => (
            <div key={ord.id} className="bg-white p-5 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E9DFE2] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-base text-[#681C32]">{ord.order_number}</span>
                    {ord.is_international ? (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        INTERNATIONAL ({ord.country})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[#30262A] text-[10px] font-bold">
                        India ({ord.city})
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        ord.payment_status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : ord.payment_status === 'TOKEN_PAID'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {ord.payment_method} • {ord.payment_status}
                    </span>
                  </div>
                  <div className="text-xs text-[#30262A] font-semibold mt-1">
                    {ord.customer_name} • <span className="font-mono">{ord.customer_phone}</span>
                  </div>
                  <div className="text-[11px] text-[#776C70]">
                    {ord.shipping_address}, {ord.city}, {ord.state} {ord.pincode} ({ord.country})
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-mono font-bold text-lg text-[#681C32]">{formatINR(ord.grand_total_inr)}</div>
                  <div className="text-[11px] text-emerald-700 font-semibold">Paid: {formatINR(ord.paid_amount_inr)}</div>
                  {ord.balance_due_inr > 0 && (
                    <div className="text-[11px] text-[#B42332] font-bold">COD Due: {formatINR(ord.balance_due_inr)}</div>
                  )}
                </div>
              </div>

              {/* Items */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {(ord.items || []).map((it, idx) => (
                  <div key={idx} className="p-2.5 bg-[#F8F5F0] rounded-xl border border-[#E9DFE2] flex justify-between">
                    <div>
                      <div className="font-bold text-[#30262A]">{it.product_name}</div>
                      <div className="text-[11px] text-[#776C70]">
                        {it.design_code} • Size: <strong>{it.size}</strong> • {it.color} × {it.quantity}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-[#30262A]">{formatINR(it.line_total_inr)}</div>
                  </div>
                ))}
              </div>

              {ord.custom_measurements && (
                <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded-xl text-xs flex items-center space-x-2 text-amber-950">
                  <Scissors className="w-4 h-4 shrink-0 text-amber-700" />
                  <span><strong>Custom Measurements:</strong> {ord.custom_measurements}</span>
                </div>
              )}

              {/* Tracking & Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E9DFE2] text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={ord.order_status}
                    onChange={(e) => handleUpdateOrder(ord.id, { order_status: e.target.value })}
                    className="px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-bold text-[#30262A]"
                  >
                    {['NEW', 'CONFIRMED', 'ALTERATION', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RTO'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>

                  {ord.awb_code && (
                    <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg font-mono font-bold flex items-center space-x-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      <span>{ord.courier_name}: {ord.awb_code}</span>
                      {ord.tracking_url && (
                        <a href={ord.tracking_url} target="_blank" rel="noreferrer" className="underline ml-1">
                          <ExternalLink className="w-3 h-3 inline" />
                        </a>
                      )}
                    </span>
                  )}

                  {ord.label_url && (
                    <a
                      href={ord.label_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-white border border-[#E9DFE2] text-[#681C32] rounded-lg font-bold"
                    >
                      Download Label
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ord.balance_due_inr > 0 && (
                    <button
                      type="button"
                      onClick={() => handleUpdateOrder(ord.id, { payment_status: 'PAID' })}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-stone-950 rounded-lg font-bold cursor-pointer"
                    >
                      Mark Balance Paid
                    </button>
                  )}

                  {ord.invoice_id ? (
                    <button
                      type="button"
                      onClick={() => onPrintA4Invoice(ord.invoice_id!)}
                      className="px-3 py-1.5 bg-white border border-[#E9DFE2] hover:border-[#681C32] text-[#30262A] rounded-lg font-bold flex items-center space-x-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#681C32]" />
                      <span>Print GST / Export Bill</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUpdateOrder(ord.id, { generate_invoice: true })}
                      className="px-3 py-1.5 bg-white border border-[#E9DFE2] text-[#681C32] rounded-lg font-bold cursor-pointer"
                    >
                      Generate Invoice
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDispatchOrder(ord);
                      setManualAwb(ord.awb_code || '');
                    }}
                    className="px-3.5 py-1.5 bg-[#681C32] hover:bg-[#451222] text-white rounded-lg font-bold flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5 text-amber-300" />
                    <span>{ord.awb_code ? 'Update Shipping' : 'Ship via Shiprocket'}</span>
                  </button>

                  <a
                    href={getWaOrderMsg(ord)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-bold flex items-center space-x-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Shiprocket / Courier Dispatch Modal */}
      {dispatchOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-[#E9DFE2] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#681C32] text-white flex items-center justify-between">
              <h3 className="font-serif font-bold text-base">
                Dispatch {dispatchOrder.order_number} ({dispatchOrder.is_international ? 'Shiprocket X' : 'Shiprocket'})
              </h3>
              <button type="button" onClick={() => setDispatchOrder(null)}><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleBookShipment} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDispatchMode('SHIPROCKET')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${
                    dispatchMode === 'SHIPROCKET' ? 'bg-[#681C32] text-white border-[#681C32]' : 'bg-[#F8F5F0] text-[#776C70]'
                  }`}
                >
                  Auto Shiprocket API
                </button>
                <button
                  type="button"
                  onClick={() => setDispatchMode('MANUAL')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${
                    dispatchMode === 'MANUAL' ? 'bg-[#681C32] text-white border-[#681C32]' : 'bg-[#F8F5F0] text-[#776C70]'
                  }`}
                >
                  Manual Courier / AWB
                </button>
              </div>

              {dispatchMode === 'SHIPROCKET' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Parcel Weight (kg)</label>
                      <input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono" />
                    </div>
                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Length (cm)</label>
                      <input type="number" value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono" />
                    </div>
                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Breadth (cm)</label>
                      <input type="number" value={breadthCm} onChange={(e) => setBreadthCm(e.target.value)} className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono" />
                    </div>
                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Height (cm)</label>
                      <input type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono" />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#776C70]">
                    Pushes order to Shiprocket, assigns courier AWB, and generates printable shipping label.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-[#776C70] mb-1">Courier Name *</label>
                    <input required value={manualCourier} onChange={(e) => setManualCourier(e.target.value)} placeholder="Delhivery / BlueDart / DHL" className="w-full p-2 bg-[#F8F5F0] border rounded-lg" />
                  </div>
                  <div>
                    <label className="block font-bold text-[#776C70] mb-1">AWB Tracking Number *</label>
                    <input required value={manualAwb} onChange={(e) => setManualAwb(e.target.value)} placeholder="AWB123456789" className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-[#776C70] mb-1">Tracking Link (Optional)</label>
                    <input value={manualTrackUrl} onChange={(e) => setManualTrackUrl(e.target.value)} placeholder="https://..." className="w-full p-2 bg-[#F8F5F0] border rounded-lg" />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={booking}
                className="w-full py-3 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl font-bold cursor-pointer"
              >
                {booking ? 'Booking Shipment...' : 'Confirm & Dispatch'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
