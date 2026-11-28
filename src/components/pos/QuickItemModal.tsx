import React, { useState, useEffect, useRef } from 'react';
import { Category, Supplier, ProductVariant } from '../../types';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/currency';
import { X, Sparkles, Plus, Barcode, Check, PackagePlus, AlertCircle } from 'lucide-react';

interface QuickItemModalProps {
  categories: Category[];
  suppliers: Supplier[];
  initialBarcode?: string;
  onClose: () => void;
  onSuccess: (variant: ProductVariant) => void;
}

const COMMON_SIZES = ['Free Size', 'M', 'L', 'XL', 'XXL', '3XL', 'Unstitched'];
const COMMON_COLORS = ['Maroon', 'Red', 'Pink', 'Blue', 'Yellow', 'Green', 'Black', 'Peach', 'Multi'];

export const QuickItemModal: React.FC<QuickItemModalProps> = ({
  categories,
  suppliers,
  initialBarcode = '',
  onClose,
  onSuccess
}) => {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>(categories[0]?.id || '');
  const [brand, setBrand] = useState('Aavni');
  const [designCode, setDesignCode] = useState(`AAV-${Math.floor(1000 + Math.random() * 9000)}`);
  const [fabric, setFabric] = useState('Cotton / Silk');
  const [hsnCode, setHsnCode] = useState('6204');
  const [gstRate, setGstRate] = useState<number>(5.0);
  const [supplierId, setSupplierId] = useState<number | ''>('');

  const [size, setSize] = useState('Free Size');
  const [color, setColor] = useState('Multi');
  const [sellingPrice, setSellingPrice] = useState<string>('');
  const [purchaseCost, setPurchaseCost] = useState<string>('');
  const [stockQuantity, setStockQuantity] = useState<number>(1);
  const [barcode, setBarcode] = useState(initialBarcode);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  // Quick margin calculation
  const numSelling = Number(sellingPrice) || 0;
  const numCost = Number(purchaseCost) || 0;
  const marginPercent = (numCost > 0 && numSelling > numCost)
    ? Math.round(((numSelling - numCost) / numCost) * 100)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product name is required');
      return;
    }
    if (!numSelling || numSelling <= 0) {
      setError('Selling price must be greater than 0');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.post<{ success: boolean; variant: ProductVariant }>('/pos/quick-item-and-stock', {
        name: name.trim(),
        category_id: categoryId || null,
        brand: brand.trim() || 'Aavni',
        design_code: designCode.trim().toUpperCase(),
        fabric: fabric.trim() || 'Ethnic Fabric',
        hsn_code: hsnCode.trim() || '6204',
        gst_rate: gstRate,
        supplier_id: supplierId || null,
        size: size.trim(),
        color: color.trim(),
        purchase_cost: numCost,
        selling_price: numSelling,
        mrp: numSelling,
        stock_quantity: Math.max(1, stockQuantity),
        barcode: barcode.trim() || undefined
      });

      if (res.variant) {
        onSuccess(res.variant);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to register item and stock');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-[#E9DFE2] overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#681C32] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-white/10 rounded-lg">
              <PackagePlus className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg tracking-wide flex items-center gap-2">
                Quick Add Item & Instant Stock
                <span className="text-[10px] font-sans font-bold bg-amber-400 text-stone-900 px-2 py-0.5 rounded-full uppercase">
                  Spot Stock-In
                </span>
              </h2>
              <p className="text-[11px] text-white/80">
                तुरंत नया माल सॉफ्टवेयर में चढ़ाएं और सीधे इसी बिल में ऐड करें
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Product Name & Category */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 space-y-1">
              <label className="block font-bold text-[#30262A]">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                ref={nameInputRef}
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cotton Printed Kurti Set"
                className="w-full px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] focus:border-[#681C32] rounded-lg font-medium text-sm text-[#30262A] focus:outline-none focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#776C70]">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] focus:border-[#681C32] rounded-lg text-xs text-[#30262A] focus:outline-none focus:bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Pricing, Cost & Margin */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 bg-[#FBF9F6] border border-[#E9DFE2] rounded-xl">
            <div className="space-y-1">
              <label className="block font-bold text-[#681C32]">
                Selling Price (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="₹ Selling price"
                className="w-full px-3 py-2 bg-white border-2 border-[#681C32]/30 focus:border-[#681C32] rounded-lg font-mono font-bold text-base text-[#681C32] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#776C70]">Purchase Cost (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                placeholder="₹ Cost (optional)"
                className="w-full px-3 py-2 bg-white border border-[#E9DFE2] focus:border-[#681C32] rounded-lg font-mono text-sm text-[#30262A] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#776C70]">Profit Margin</label>
              <div className="h-10 px-3 bg-white border border-[#E9DFE2] rounded-lg flex items-center justify-between">
                <span className="font-mono text-xs text-[#776C70]">
                  {numSelling && numCost ? `+${formatINR(numSelling - numCost)}` : '—'}
                </span>
                <span className={`font-mono font-bold text-xs px-2 py-0.5 rounded ${
                  marginPercent >= 40 ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-[#776C70]'
                }`}>
                  {marginPercent > 0 ? `${marginPercent}%` : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Stock Inward Quantity */}
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-stone-900 text-xs flex items-center gap-1.5">
                <span>दुकान में कुल कितने पीस आए हैं? (Total Stock Received)</span>
              </div>
              <p className="text-[11px] text-stone-600 mt-0.5">
                <strong>1 पीस</strong> अभी चालू बिल में जुड़ जाएगा, और बाक़ी <strong>{Math.max(0, stockQuantity - 1)} पीस</strong> दुकान के स्टॉक में सेव रहेंगे।
              </p>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <input
                type="number"
                min="1"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-20 px-3 py-1.5 bg-white border-2 border-amber-400 focus:border-amber-600 rounded-lg font-mono font-bold text-center text-sm text-stone-900 focus:outline-none shadow-xs"
              />
              <span className="font-bold text-stone-700">Units</span>
            </div>
          </div>

          {/* Size Pills */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-bold text-[#30262A]">Size</label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="Custom Size"
                className="w-28 px-2 py-0.5 text-right font-bold text-xs bg-[#F8F5F0] border border-[#E9DFE2] rounded"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    size === s
                      ? 'bg-[#681C32] text-white border-[#681C32]'
                      : 'bg-white text-[#776C70] border-[#E9DFE2] hover:bg-[#F8F5F0]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Color Pills */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-bold text-[#30262A]">Color</label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Custom Color"
                className="w-28 px-2 py-0.5 text-right font-bold text-xs bg-[#F8F5F0] border border-[#E9DFE2] rounded"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    color === c
                      ? 'bg-stone-900 text-white border-stone-900 font-bold'
                      : 'bg-white text-[#776C70] border-[#E9DFE2] hover:bg-[#F8F5F0]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Barcode & Style Code */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#E9DFE2]">
            <div className="space-y-1">
              <label className="block font-bold text-[#776C70] flex items-center gap-1">
                <Barcode className="w-3.5 h-3.5 text-[#681C32]" />
                <span>Barcode (Vendor Tag or Auto)</span>
              </label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Leave blank to auto-generate"
                className="w-full px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] focus:border-[#681C32] rounded-lg font-mono text-xs text-[#30262A] focus:outline-none focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#776C70]">Style / Design Code</label>
              <input
                type="text"
                value={designCode}
                onChange={(e) => setDesignCode(e.target.value)}
                placeholder="e.g. AAV-1001"
                className="w-full px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] focus:border-[#681C32] rounded-lg font-mono text-xs text-[#30262A] focus:outline-none focus:bg-white"
              />
            </div>
          </div>

          {/* Supplier & GST */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-[#776C70]">Supplier / Vendor</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-xs text-[#30262A]"
              >
                <option value="">(None / Walk-in Purchase)</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#776C70]">GST Rate</label>
              <select
                value={gstRate}
                onChange={(e) => setGstRate(Number(e.target.value))}
                className="w-full px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-xs text-[#30262A]"
              >
                <option value={5.0}>5.0% (Apparel under ₹1,000 / Standard Garments)</option>
                <option value={12.0}>12.0% (Apparel above ₹1,000 / Luxury Silk)</option>
                <option value={0.0}>0.0% (Exempt / Fabric pieces)</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-[#E9DFE2] flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 border border-[#E9DFE2] rounded-xl text-xs font-bold text-[#776C70] hover:bg-[#F8F5F0] transition-colors cursor-pointer"
            >
              Cancel (Esc)
            </button>
            <button
              type="submit"
              disabled={loading || !name.trim() || !numSelling}
              className="px-6 py-2.5 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl text-xs font-bold flex items-center space-x-2 shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-40"
            >
              {loading ? (
                <span>Saving Stock & Adding...</span>
              ) : (
                <>
                  <Check className="w-4 h-4 text-emerald-300" />
                  <span>Save Stock & Add to Bill</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
