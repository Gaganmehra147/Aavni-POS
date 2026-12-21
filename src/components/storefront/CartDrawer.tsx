import React, { useState } from 'react';
import { X, ShoppingBag, Plus, Minus, Trash2, Tag, MessageCircle, ArrowRight, Sparkles } from 'lucide-react';

export interface WebCartItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  design_code: string;
  size: string;
  color: string;
  unit_price_inr: number;
  image?: string;
  max_stock: number;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  items: WebCartItem[];
  currencyCode: string;
  formatPrice: (inr: number) => string;
  whatsappNumber: string;
  appliedCoupon: { code: string; discount_inr: number } | null;
  onApplyCoupon: (coupon: { code: string; discount_inr: number } | null) => void;
  onUpdateQty: (variantId: number, delta: number) => void;
  onRemoveItem: (variantId: number) => void;
  onClose: () => void;
  onProceedCheckout: () => void;
  onTrackEvent: (name: string, params?: Record<string, any>) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  formatPrice,
  whatsappNumber,
  appliedCoupon,
  onApplyCoupon,
  onUpdateQty,
  onRemoveItem,
  onClose,
  onProceedCheckout,
  onTrackEvent
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  if (!isOpen) return null;

  const subtotalInr = items.reduce((s, it) => s + it.unit_price_inr * it.quantity, 0);
  const discountInr = appliedCoupon?.discount_inr || 0;
  const totalInr = Math.max(0, subtotalInr - discountInr);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    setCouponError('');
    try {
      const res = await fetch('/api/storefront/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal_inr: subtotalInr })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid coupon');
      onApplyCoupon({ code: data.code, discount_inr: data.discount_inr });
      setCouponInput('');
    } catch (err: any) {
      setCouponError(err.message);
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleWhatsAppBag = () => {
    onTrackEvent('Lead', { method: 'WhatsApp_Shortlist_Bag', value: totalInr, currency: 'INR' });
    const clean = whatsappNumber.replace(/\D/g, '');
    const waTarget = clean.length === 10 ? `91${clean}` : clean;
    const lines = items
      .map(
        (it, idx) =>
          `${idx + 1}. *${it.product_name}* (${it.design_code}) - Size: ${it.size}, Qty: ${it.quantity} — ${formatPrice(
            it.unit_price_inr * it.quantity
          )}`
      )
      .join('\n');
    const msg = `Namaste Aavni Ethnicwear! 🙏 Maine aapki website par ye outfits shortlist ki hain:\n\n${lines}\n\nTotal: ${formatPrice(
      totalInr
    )}\nPlease WhatsApp Video Call par inhe dikha dein!`;
    window.open(`https://wa.me/${waTarget}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
      <div className="bg-[#FDFBFA] w-full max-w-md h-full flex flex-col shadow-2xl border-l border-[#E9DFE2]">
        {/* Header */}
        <div className="px-5 py-4 bg-[#681C32] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShoppingBag className="w-5 h-5 text-amber-300" />
            <h3 className="font-serif font-bold text-base">
              Your Couture Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 hover:bg-white/15 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#776C70]">
              <Sparkles className="w-10 h-10 text-[#681C32]/30 mb-3" />
              <p className="font-serif font-bold text-base text-[#30262A]">Your bag is empty</p>
              <p className="text-xs mt-1">Explore our ₹5,000+ handcrafted partywear & bridal outfits to add pieces.</p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.variant_id} className="p-3 bg-white rounded-xl border border-[#E9DFE2] flex gap-3 shadow-2xs">
                <div className="w-16 h-20 rounded-lg overflow-hidden bg-[#F6EBF0] shrink-0">
                  {item.image ? (
                    <img src={item.image} alt={item.product_name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#681C32]/40">
                      <Sparkles className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <h4 className="font-bold text-xs text-[#30262A] truncate">{item.product_name}</h4>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.variant_id)}
                      className="text-[#776C70] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-[#776C70] mt-0.5">
                    {item.design_code} • Size: <strong>{item.size}</strong> • {item.color}
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="inline-flex items-center space-x-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.variant_id, -1)}
                        className="w-6 h-6 rounded bg-white flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-mono font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.variant_id, 1)}
                        disabled={item.quantity >= item.max_stock}
                        className="w-6 h-6 rounded bg-white flex items-center justify-center cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="font-mono font-bold text-sm text-[#681C32]">
                      {formatPrice(item.unit_price_inr * item.quantity)}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer & Checkout */}
        {items.length > 0 && (
          <div className="p-4 bg-white border-t border-[#E9DFE2] space-y-3">
            {/* Coupon Box */}
            {appliedCoupon ? (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                <span className="font-bold">
                  <Tag className="w-3.5 h-3.5 inline mr-1" />
                  {appliedCoupon.code} Applied (-{formatPrice(appliedCoupon.discount_inr)})
                </span>
                <button type="button" onClick={() => onApplyCoupon(null)} className="text-red-600 font-bold cursor-pointer">
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. BRIDAL10)"
                  className="flex-1 px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-xs font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={checkingCoupon}
                  className="px-3 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Apply
                </button>
              </form>
            )}
            {couponError && <div className="text-[11px] text-red-600">{couponError}</div>}

            <div className="space-y-1 text-xs pt-1">
              <div className="flex justify-between text-[#776C70]">
                <span>Subtotal</span>
                <span className="font-mono">{formatPrice(subtotalInr)}</span>
              </div>
              {discountInr > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Promo Discount</span>
                  <span className="font-mono">- {formatPrice(discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#30262A] pt-1 border-t border-[#E9DFE2]">
                <span>Estimated Total</span>
                <span className="font-mono text-[#681C32]">{formatPrice(totalInr)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onTrackEvent('InitiateCheckout', { value: totalInr, currency: 'INR' });
                onProceedCheckout();
              }}
              className="w-full py-3 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl text-sm font-bold flex items-center justify-center space-x-2 shadow-md cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleWhatsAppBag}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Shortlist & Video Call All on WhatsApp</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
