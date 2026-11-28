import React, { useState } from 'react';
import { ProductVariant } from '../../types';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/currency';
import { X, Plus, PackagePlus, AlertTriangle, Check } from 'lucide-react';

interface StockTopupModalProps {
  variant: ProductVariant;
  onClose: () => void;
  onSuccess: (updatedVariant: ProductVariant, addedQty: number) => void;
}

export const StockTopupModal: React.FC<StockTopupModalProps> = ({
  variant,
  onClose,
  onSuccess
}) => {
  const [quantity, setQuantity] = useState<number>(5);
  const [cost, setCost] = useState<number>(variant.purchase_cost || 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0) return;

    setLoading(true);
    setError(null);
    try {
      const res = await api.post<{ success: boolean; variant: ProductVariant }>('/pos/quick-stock-topup', {
        variant_id: variant.id,
        quantity: Math.max(1, quantity),
        purchase_cost: cost
      });

      if (res.variant) {
        onSuccess(res.variant, quantity);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update stock');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#E9DFE2] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-3.5 bg-amber-500 text-stone-950 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <PackagePlus className="w-5 h-5" />
            <h3 className="font-bold text-sm">Instant Stock Top-Up / स्टॉक चढ़ाएं</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-900/70 hover:text-stone-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="p-3 bg-[#FBF9F6] border border-[#E9DFE2] rounded-xl">
            <div className="font-bold text-sm text-[#30262A]">{variant.product_name}</div>
            <div className="text-[11px] text-[#776C70] mt-0.5 flex items-center space-x-2">
              <span>Size: <strong>{variant.size}</strong></span>
              <span>•</span>
              <span>Color: <strong>{variant.color}</strong></span>
              <span>•</span>
              <span>Selling: <strong>{formatINR(variant.selling_price)}</strong></span>
            </div>
            <div className="mt-2 text-[11px] font-bold text-amber-800 bg-amber-100/70 px-2 py-1 rounded inline-block">
              Current Available Stock: {variant.stock_quantity} units
            </div>
          </div>

          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-bold text-[#30262A]">
              दुकान में कितने पीस आए हैं? (Quantity to Inward)
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="flex-1 px-3 py-2 bg-white border-2 border-amber-400 focus:border-amber-600 rounded-lg font-mono font-bold text-base text-stone-900 text-center focus:outline-none"
              />
              <span className="font-bold text-stone-700">Units</span>
            </div>
            <div className="flex gap-1.5 pt-1">
              {[1, 2, 5, 10, 20].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setQuantity(num)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                    quantity === num
                      ? 'bg-amber-500 text-stone-950 border-amber-600'
                      : 'bg-white text-[#776C70] border-[#E9DFE2] hover:bg-[#F8F5F0]'
                  }`}
                >
                  +{num}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-[#776C70]">Purchase Cost (₹ optional)</label>
            <input
              type="number"
              min="0"
              step="any"
              value={cost}
              onChange={(e) => setCost(Number(e.target.value) || 0)}
              className="w-full px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-mono text-xs text-[#30262A]"
            />
          </div>

          <div className="pt-2 border-t border-[#E9DFE2] flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 border border-[#E9DFE2] rounded-xl text-xs font-bold text-[#776C70] hover:bg-[#F8F5F0] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || quantity <= 0}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold rounded-xl text-xs flex items-center space-x-1.5 shadow-md cursor-pointer transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{loading ? 'Adding...' : 'Add Stock & Bill'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
