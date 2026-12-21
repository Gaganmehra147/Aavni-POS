import React, { useState, useEffect } from 'react';
import { formatINR } from '../../lib/currency';
import { Package, Search, Truck, CheckCircle2, ArrowLeft, ExternalLink, MessageCircle, Phone, Mail } from 'lucide-react';

export const TrackOrderPage: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const [orderNumber, setOrderNumber] = useState(params.get('order') || '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!orderNumber.trim() || !phone.trim()) return;
    setLoading(true);
    setError('');
    setOrder(null);

    try {
      const qs = new URLSearchParams({
        order_number: orderNumber.trim(),
        phone: phone.trim()
      });
      const res = await fetch(`/api/storefront/orders/track?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found');
      setOrder(data.order);
    } catch (err: any) {
      setError(err.message || 'Could not locate order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderNumber && phone) handleTrack();
  }, []);

  const steps = ['NEW', 'CONFIRMED', 'ALTERATION', 'PACKED', 'SHIPPED', 'DELIVERED'];
  const currentIdx = order ? Math.max(0, steps.indexOf(order.order_status)) : -1;

  return (
    <div className="min-h-screen bg-[#F8F5F0] text-[#30262A] font-sans">
      <header className="bg-white border-b border-[#E9DFE2] px-6 h-16 flex items-center justify-between">
        <a href="/" className="font-serif font-bold text-lg text-[#681C32] tracking-wider flex items-center space-x-2">
          <ArrowLeft className="w-4 h-4" />
          <span>AAVNI ETHNICWEAR</span>
        </a>
        <div className="flex items-center space-x-2">
          <a
            href="tel:+919516332354"
            className="hidden sm:inline-flex px-3 py-2 bg-[#FFF5F7] text-[#681C32] border border-[#E9DFE2] rounded-xl text-xs font-bold items-center space-x-1.5"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>9516332354</span>
          </a>
          <a
            href="mailto:aavni.ethnicwear@gmail.com"
            className="hidden md:inline-flex px-3 py-2 bg-[#FFF5F7] text-[#681C32] border border-[#E9DFE2] rounded-xl text-xs font-bold items-center space-x-1.5"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>aavni.ethnicwear@gmail.com</span>
          </a>
          <a
            href="https://wa.me/917441114154"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Support</span>
          </a>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
          <div className="flex items-center space-x-2">
            <Truck className="w-5 h-5 text-[#681C32]" />
            <h1 className="font-serif font-bold text-xl">Track Your Aavni Order</h1>
          </div>
          <p className="text-xs text-[#776C70]">
            Enter your Order Number (e.g. AVN-WEB-123456) and registered Mobile Number to see live status.
          </p>

          <form onSubmit={handleTrack} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
              placeholder="Order # (AVN-WEB-...)"
              className="p-2.5 bg-[#F8F5F0] border rounded-xl font-mono font-bold uppercase"
            />
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile Number *"
              className="p-2.5 bg-[#F8F5F0] border rounded-xl font-mono"
            />
            <button
              type="submit"
              disabled={loading}
              className="py-2.5 px-4 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl font-bold flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? 'Checking...' : 'Track Order'}</span>
            </button>
          </form>

          {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs">{error}</div>}
        </div>

        {order && (
          <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-5 text-xs">
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <div className="font-mono font-bold text-base text-[#681C32]">{order.order_number}</div>
                <div className="text-[#776C70]">
                  {order.customer_name} • {order.city}, {order.country}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono font-bold text-base">{formatINR(order.grand_total_inr)}</div>
                <div className="text-[11px] font-bold text-emerald-700">{order.payment_status}</div>
              </div>
            </div>

            {/* Stepper */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              {steps.map((st, idx) => {
                const done = idx <= currentIdx;
                return (
                  <div
                    key={st}
                    className={`p-2 rounded-xl border text-[10px] font-bold ${
                      done ? 'bg-[#681C32] text-white border-[#681C32]' : 'bg-[#F8F5F0] text-[#776C70] border-[#E9DFE2]'
                    }`}
                  >
                    {done && <CheckCircle2 className="w-3.5 h-3.5 mx-auto mb-0.5 text-amber-300" />}
                    <span>{st}</span>
                  </div>
                );
              })}
            </div>

            {order.awb_code && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-emerald-900">Courier: {order.courier_name}</span>
                  <div className="font-mono text-emerald-800">AWB: {order.awb_code}</div>
                </div>
                {order.tracking_url && (
                  <a
                    href={order.tracking_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-bold flex items-center space-x-1"
                  >
                    <span>Live Courier Track</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="font-bold uppercase text-[#776C70]">Items</div>
              {(order.items || []).map((it: any, i: number) => (
                <div key={i} className="p-2.5 bg-[#F8F5F0] rounded-lg flex justify-between">
                  <span>
                    <strong>{it.product_name}</strong> ({it.size}, {it.color}) × {it.quantity}
                  </span>
                  <span className="font-mono font-bold">{formatINR(it.line_total_inr)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
