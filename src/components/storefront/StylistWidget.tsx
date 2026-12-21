import React, { useState, useMemo } from 'react';
import { MessageCircle, Phone, Sparkles, X, ArrowRight, Video } from 'lucide-react';
import type { Product, StoreSettings } from '../../types';
import { CurrencyCode, formatCurrencyAmount, getProductPricing, getWhatsappUrl, navigateTo } from './storefrontUtils';

interface StylistWidgetProps {
  products: Product[];
  config?: Partial<StoreSettings> | null;
  currency: CurrencyCode;
  whatsappNumber?: string;
  phone?: string;
  hideFloating?: boolean;
}

const OCCASIONS = ['All Occasions', 'Bridal', 'Sangeet', 'Festive', 'Party', 'Cocktail'];
const BUDGETS = [
  { label: 'Any Budget', min: 0, max: Infinity },
  { label: 'Under ₹8,000', min: 0, max: 8000 },
  { label: '₹8,000 – ₹15,000', min: 8000, max: 15000 },
  { label: '₹15,000+', min: 15000, max: Infinity },
];

export const StylistWidget: React.FC<StylistWidgetProps> = ({
  products,
  config,
  currency,
  whatsappNumber = '7441114154',
  phone = '9516332354',
  hideFloating = false,
}) => {
  const [open, setOpen] = useState(false);
  const [occasion, setOccasion] = useState('All Occasions');
  const [budgetIdx, setBudgetIdx] = useState(0);
  const [sizePref, setSizePref] = useState('');

  const recommendations = useMemo(() => {
    const budget = BUDGETS[budgetIdx] || BUDGETS[0];
    return products
      .filter((p) => {
        const { selling } = getProductPricing(p);
        if (selling < budget.min || selling > budget.max) return false;
        if (occasion !== 'All Occasions') {
          const hay = `${p.occasion || ''} ${p.category_name || ''} ${p.name} ${p.description || ''}`.toLowerCase();
          if (!hay.includes(occasion.toLowerCase())) return false;
        }
        if (sizePref) {
          const sizes = (p.variants || []).map((v) => v.size?.toUpperCase());
          if (!sizes.includes(sizePref.toUpperCase())) return false;
        }
        return true;
      })
      .slice(0, 3);
  }, [products, occasion, budgetIdx, sizePref]);

  if (hideFloating) return null;

  const cleanTel = (phone || '7441114154').replace(/[^\d+]/g, '');
  const telHref = cleanTel.startsWith('+') ? `tel:${cleanTel}` : `tel:+91${cleanTel.replace(/^91/, '')}`;

  return (
    <>
      {open && (
        <div
          className="fixed bottom-24 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-[375px] max-w-[375px] bg-white border border-[#F0E6E9] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
          style={{ fontFamily: 'var(--font-outfit)' }}
        >
          <div className="bg-gradient-to-r from-[#2D2D2D] via-[#3A222B] to-[#D14175] text-white px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">Aavni Couture Stylist</p>
                <p className="text-[11px] text-white/80">Instant outfit picks &amp; live video trials</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-full hover:bg-white/15 transition-colors"
              aria-label="Close stylist"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3.5 max-h-[420px] overflow-y-auto bg-[#FCF9F6]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Occasion</p>
              <div className="flex flex-wrap gap-1.5">
                {OCCASIONS.map((occ) => (
                  <button
                    key={occ}
                    type="button"
                    onClick={() => setOccasion(occ)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      occasion === occ
                        ? 'bg-[#D14175] text-white border-[#D14175]'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-[#D14175]'
                    }`}
                  >
                    {occ}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 block mb-1">
                  Budget
                </label>
                <select
                  value={budgetIdx}
                  onChange={(e) => setBudgetIdx(Number(e.target.value))}
                  className="w-full text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-800 focus:outline-none focus:border-[#D14175]"
                >
                  {BUDGETS.map((b, i) => (
                    <option key={b.label} value={i}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 block mb-1">
                  Size
                </label>
                <select
                  value={sizePref}
                  onChange={(e) => setSizePref(e.target.value)}
                  className="w-full text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-800 focus:outline-none focus:border-[#D14175]"
                >
                  <option value="">Any Size</option>
                  {['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-[#2D2D2D]">
                  Curated Picks ({recommendations.length})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigateTo('/shop');
                  }}
                  className="text-[11px] text-[#D14175] font-medium hover:underline flex items-center gap-0.5"
                >
                  View All <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {recommendations.length === 0 ? (
                <div className="bg-white border border-dashed border-[#E6D9DE] rounded-xl p-3 text-center text-xs text-gray-500">
                  No exact match in quick filter — message our stylist on WhatsApp for bespoke couture options!
                </div>
              ) : (
                <div className="space-y-2">
                  {recommendations.map((item) => {
                    const { selling } = getProductPricing(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigateTo(`/product/${encodeURIComponent(item.design_code)}`);
                        }}
                        className="w-full flex items-center gap-3 p-2 bg-white border border-[#F0E6E9] rounded-xl hover:border-[#D14175] transition-colors text-left"
                      >
                        <img
                          src={item.image_url || '/banners/cat-bridal-portrait.jpg'}
                          alt={item.name}
                          className="w-12 h-14 rounded-lg object-cover object-top shrink-0 bg-[#FFF5F7]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#2D2D2D] truncate">{item.name}</p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {item.category_name || 'Couture'} {item.fabric ? `• ${item.fabric}` : ''}
                          </p>
                          <p className="text-xs font-semibold text-[#D14175] mt-0.5">
                            {formatCurrencyAmount(selling, currency, config)}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-gray-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <a
              href={getWhatsappUrl(
                whatsappNumber,
                `Hi Aavni Stylist! I am looking for ${occasion} wear (${BUDGETS[budgetIdx]?.label}${
                  sizePref ? `, Size ${sizePref}` : ''
                }). Please share live video trial slots & options.`
              )}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1FB857] text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Video className="w-4 h-4" />
              Book Live WhatsApp Video Call
            </a>
          </div>
        </div>
      )}

      {/* Floating Stack matching Missara bottom-right dock */}
      <div className="fixed bottom-4 right-3 sm:bottom-5 sm:right-6 z-40 flex flex-col items-end gap-2">
        <a
          href={getWhatsappUrl(
            whatsappNumber,
            'Hi Aavni Ethnicwear! I would like styling assistance & international shipping details.'
          )}
          target="_blank"
          rel="noreferrer"
          title="WhatsApp Stylist (7441114154)"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#25D366] hover:bg-[#1EB956] text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
          aria-label="Chat on WhatsApp"
        >
          <MessageCircle className="w-5 h-5" />
        </a>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          title="Aavni Couture Stylist"
          className="w-10 h-10 sm:w-auto sm:px-4 sm:py-2.5 rounded-full bg-[#D14175] hover:bg-[#B83263] text-white shadow-xl text-xs font-semibold tracking-wide flex items-center justify-center sm:gap-2 transition-transform hover:scale-105"
        >
          <Sparkles className="w-4 h-4 text-[#FFE8F0]" />
          <span className="hidden sm:inline">Stylist</span>
        </button>

        <a
          href={telHref}
          title="Call Studio"
          className="w-10 h-10 rounded-full bg-[#2D2D2D] hover:bg-black text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
          aria-label="Call Aavni Studio"
        >
          <Phone className="w-4 h-4" />
        </a>
      </div>
    </>
  );
};
