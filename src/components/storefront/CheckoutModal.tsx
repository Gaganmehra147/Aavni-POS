import React, { useState, useEffect } from 'react';
import { WebCartItem } from './CartDrawer';
import {
  COUNTRY_TO_CURRENCY,
  WORLD_CURRENCIES,
  formatWorldCurrency,
  getCurrencyMeta,
  setCustomerToken
} from './storefrontUtils';
import {
  X,
  ShieldCheck,
  CreditCard,
  Truck,
  CheckCircle2,
  Scissors,
  Globe,
  AlertCircle,
  QrCode
} from 'lucide-react';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

interface CheckoutModalProps {
  items: WebCartItem[];
  config: any;
  currencyCode: string;
  formatPrice: (inr: number) => string;
  onCurrencyChange?: (code: string) => void;
  appliedCoupon: { code: string; discount_inr: number } | null;
  onClose: () => void;
  onSuccessOrder: (orderNumber: string, emailSent?: boolean) => void;
  onTrackEvent: (name: string, params?: Record<string, any>) => void;
}

const COUNTRIES = [
  'India',
  'Canada',
  'United States',
  'United Kingdom',
  'UAE',
  'Australia',
  'Singapore',
  'Saudi Arabia',
  'Qatar',
  'Kuwait',
  'Oman',
  'Bahrain',
  'Germany',
  'France',
  'Italy',
  'Spain',
  'Netherlands',
  'Ireland',
  'Switzerland',
  'Japan',
  'Malaysia',
  'Thailand',
  'New Zealand',
  'South Africa',
  'Hong Kong',
  'Sweden',
  'Norway',
  'Denmark',
  'Mauritius',
  'Fiji',
  'Sri Lanka',
  'Nepal',
  'Bangladesh',
  'Indonesia',
  'Philippines',
  'South Korea',
  'Brazil',
  'Mexico',
  'Kenya',
  'Nigeria',
  'Israel',
  'Turkey',
  'Poland',
  'Other'
];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  items,
  config,
  currencyCode,
  onCurrencyChange,
  appliedCoupon,
  onClose,
  onSuccessOrder,
  onTrackEvent
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('India');
  const [pincode, setPincode] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [address, setAddress] = useState('');
  const [measurements, setMeasurements] = useState('');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'PREPAID' | 'PARTIAL_COD' | 'COD'>('PREPAID');
  const [preferQr, setPreferQr] = useState(false);
  const [shippingInfo, setShippingInfo] = useState<{ shippingInr: number; eta: string; serviceable: boolean }>({
    shippingInr: Number(config?.domestic_shipping_inr) || 0,
    eta: '3 - 6 business days across India',
    serviceable: true
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [completedOrderNo, setCompletedOrderNo] = useState('');

  const [localCurrency, setLocalCurrency] = useState(currencyCode || 'INR');
  useEffect(() => {
    setLocalCurrency(currencyCode || 'INR');
  }, [currencyCode]);

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    const matchedCurr = COUNTRY_TO_CURRENCY[nextCountry];
    if (matchedCurr && (nextCountry === 'India' || localCurrency === 'INR' || COUNTRY_TO_CURRENCY[country] === localCurrency)) {
      setLocalCurrency(matchedCurr);
      onCurrencyChange?.(matchedCurr);
    }
  };

  const formatCheckoutPrice = (inr: number) =>
    formatWorldCurrency(inr, localCurrency, config, { exactDecimals: true });
  const activeCurrMeta = getCurrencyMeta(localCurrency);

  const subtotalInr = items.reduce((s, it) => s + it.unit_price_inr * it.quantity, 0);
  const discountInr = appliedCoupon?.discount_inr || 0;
  const isInternational = country !== 'India';

  useEffect(() => {
    if (isInternational && paymentMethod !== 'PREPAID') {
      setPaymentMethod('PREPAID');
    }
  }, [isInternational]);

  // Check shipping charge & serviceability when country or pincode changes
  useEffect(() => {
    const check = async () => {
      try {
        const qs = new URLSearchParams({
          country,
          pincode,
          subtotal: String(Math.max(0, subtotalInr - discountInr))
        });
        const res = await fetch(`/api/shipping/serviceability?${qs.toString()}`);
        const data = await res.json();
        if (res.ok) {
          setShippingInfo({
            shippingInr: Number(data.shippingInr) || 0,
            eta: data.eta || '',
            serviceable: data.serviceable !== false
          });
        }
      } catch {
        // ignore
      }
    };
    const t = setTimeout(check, 250);
    return () => clearTimeout(t);
  }, [country, pincode, subtotalInr, discountInr]);

  const grandTotalInr = Math.round(Math.max(0, subtotalInr - discountInr) + shippingInfo.shippingInr);
  const tokenAmountInr = Math.min(grandTotalInr, Number(config?.token_advance_amount) || 1000);
  const payNowInr =
    paymentMethod === 'PREPAID' ? grandTotalInr : paymentMethod === 'PARTIAL_COD' ? tokenAmountInr : 0;

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          customer_email: email.trim() || null,
          shipping_address: address.trim(),
          city: city.trim(),
          state: stateName.trim() || null,
          pincode: pincode.trim() || null,
          country,
          currency_code: localCurrency,
          payment_method: paymentMethod,
          coupon_code: appliedCoupon?.code || null,
          custom_measurements: measurements.trim() || null,
          notes: notes.trim() || null,
          items: items.map((it) => ({ variant_id: it.variant_id, quantity: it.quantity }))
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place order');

      if (data.mode === 'COD') {
        if (data.customerToken) setCustomerToken(data.customerToken);
        onTrackEvent('Purchase', { value: grandTotalInr, currency: 'INR', order_number: data.orderNumber });
        setCompletedOrderNo(data.orderNumber);
        onSuccessOrder(data.orderNumber, Boolean(data.emailSent));
        setLoading(false);
        return;
      }

      // Open Razorpay Checkout Modal
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay payment SDK. Please check internet connection.');
      }

      const brandDisplay = (config?.brand_name || 'AAVNI ETHNICWEAR').toUpperCase();
      const logoSrc = config?.logo_url
        ? config.logo_url.startsWith('http')
          ? config.logo_url
          : `${window.location.origin}${config.logo_url.startsWith('/') ? '' : '/'}${config.logo_url}`
        : `${window.location.origin}/aavni-logo.png`;

      const rzp = new window.Razorpay({
        key: data.keyId || (import.meta as any).env?.VITE_RAZORPAY_KEY_ID,
        amount: data.amountPaise,
        currency: data.currency || 'INR',
        name: brandDisplay,
        image: logoSrc,
        description:
          paymentMethod === 'PARTIAL_COD'
            ? `${brandDisplay} • Token Advance (${data.orderNumber})`
            : `${brandDisplay} • Order ${data.orderNumber}`,
        order_id: data.razorpayOrderId,
        prefill: {
          name: name.trim(),
          contact: phone.trim(),
          email: email.trim() || undefined
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: `Scan & Pay QR (${brandDisplay})`,
                instruments: [{ method: 'upi' }]
              },
              cards: {
                name: 'All Global Credit & Debit Cards (Visa / Mastercard / Amex / RuPay)',
                instruments: [{ method: 'card' }]
              }
            },
            sequence: preferQr ? ['block.upi', 'block.cards'] : ['block.cards', 'block.upi'],
            preferences: { show_default_blocks: true }
          }
        },
        theme: { color: '#D14175' },
        handler: async (response: any) => {
          try {
            const vRes = await fetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: data.orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            });
            const vData = await vRes.json();
            if (!vRes.ok) throw new Error(vData.error || 'Payment verification failed');

            const tok = vData.customerToken || data.customerToken;
            if (tok) setCustomerToken(tok);
            onTrackEvent('Purchase', { value: data.paidNowInr, currency: localCurrency || 'INR', order_number: data.orderNumber });
            setCompletedOrderNo(data.orderNumber);
            onSuccessOrder(data.orderNumber, Boolean(vData.emailSent));
          } catch (vErr: any) {
            setError(vErr.message);
          } finally {
            setLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setError('Payment cancelled. You can retry anytime.');
            setLoading(false);
          }
        }
      });

      rzp.on('payment.failed', (resp: any) => {
        setError(resp?.error?.description || 'Payment failed. Please try another card or UPI QR.');
        setLoading(false);
      });

      rzp.open();
    } catch (err: any) {
      setError(err.message || 'Checkout failed');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[#FDFBFA] rounded-2xl w-full max-w-4xl shadow-2xl border border-[#E9DFE2] overflow-hidden my-4 max-h-[94vh] flex flex-col">
        <div className="px-6 py-4 bg-[#681C32] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-amber-300" />
            <h2 className="font-serif font-bold text-lg">Secure Checkout • {config?.brand_name || 'AAVNI ETHNICWEAR'}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 hover:bg-white/15 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {completedOrderNo ? (
          <div className="p-10 text-center space-y-4">
            <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto" />
            <h3 className="font-serif font-bold text-2xl text-[#30262A]">Order Confirmed! 🎉</h3>
            <p className="text-sm text-[#776C70]">
              Thank you <strong>{name}</strong>! Your order number is{' '}
              <span className="font-mono font-bold text-[#681C32] bg-[#F6EBF0] px-2.5 py-1 rounded">
                {completedOrderNo}
              </span>
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <a
                href={`/track-order?order=${encodeURIComponent(completedOrderNo)}`}
                className="px-6 py-2.5 bg-[#681C32] text-white rounded-xl text-xs font-bold"
              >
                Track Your Order
              </a>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 bg-white border border-[#E9DFE2] rounded-xl text-xs font-bold cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCheckoutSubmit} className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-5 gap-6 text-xs">
            {/* Left 3 cols: Shipping & Measurements */}
            <div className="md:col-span-3 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] space-y-3">
                <h3 className="font-bold text-sm text-[#30262A] border-b pb-2">1. Delivery Details (India & Worldwide)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="p-2.5 bg-[#F8F5F0] border rounded-lg" />
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp / Mobile *" className="p-2.5 bg-[#F8F5F0] border rounded-lg font-mono" />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (for tracking link)" className="p-2.5 bg-[#F8F5F0] border rounded-lg" />
                  <select value={country} onChange={(e) => handleCountryChange(e.target.value)} className="p-2.5 bg-[#F8F5F0] border rounded-lg font-bold">
                    {COUNTRIES.filter((c) => config?.enable_international !== false || c === 'India').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input required value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder={isInternational ? 'ZIP / Postal Code *' : '6-Digit Pincode *'} className="p-2.5 bg-[#F8F5F0] border rounded-lg font-mono" />
                  <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City *" className="p-2.5 bg-[#F8F5F0] border rounded-lg" />
                  <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State / Province" className="p-2.5 bg-[#F8F5F0] border rounded-lg sm:col-span-2" />
                  <textarea required rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House No, Street, Landmark *" className="p-2.5 bg-[#F8F5F0] border rounded-lg sm:col-span-2" />
                </div>

                {shippingInfo.eta && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center gap-2 font-semibold">
                    {isInternational ? <Globe className="w-4 h-4 shrink-0" /> : <Truck className="w-4 h-4 shrink-0" />}
                    <span>{shippingInfo.eta}</span>
                  </div>
                )}
              </div>

              <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] space-y-2.5">
                <h3 className="font-bold text-sm text-[#30262A] flex items-center gap-1.5">
                  <Scissors className="w-4 h-4 text-[#681C32]" />
                  <span>2. Custom Measurements / Alteration Note (Optional)</span>
                </h3>
                <textarea
                  rows={2}
                  value={measurements}
                  onChange={(e) => setMeasurements(e.target.value)}
                  placeholder="For custom stitching / NRI orders: Bust, Waist, Hip, Outfit Length, Sleeve length..."
                  className="w-full p-2.5 bg-[#F8F5F0] border rounded-lg"
                />
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Wedding / event date or special delivery note"
                  className="w-full p-2.5 bg-[#F8F5F0] border rounded-lg"
                />
              </div>
            </div>

            {/* Right 2 cols: Payment & Summary */}
            <div className="md:col-span-2 space-y-4">
              <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] space-y-3">
                <h3 className="font-bold text-sm text-[#30262A] border-b pb-2">3. Payment Option</h3>

                <label className={`block p-3 rounded-xl border-2 cursor-pointer ${paymentMethod === 'PREPAID' ? 'border-[#681C32] bg-[#F6EBF0]/60' : 'border-[#E9DFE2]'}`}>
                  <div className="flex items-center justify-between font-bold text-[#30262A]">
                    <span className="flex items-center gap-2">
                      <input type="radio" checked={paymentMethod === 'PREPAID'} onChange={() => setPaymentMethod('PREPAID')} className="accent-[#681C32]" />
                      100% Online Payment
                    </span>
                    <CreditCard className="w-4 h-4 text-[#681C32]" />
                  </div>
                  <p className="text-[11px] text-[#776C70] mt-1 pl-5">
                    All Global Credit &amp; Debit Cards (Visa, Mastercard, Amex, RuPay), UPI QR &amp; NetBanking
                  </p>
                </label>

                {paymentMethod !== 'COD' && (
                  <div className="p-3 rounded-xl bg-[#FFF5F7] border border-[#F0DCE3] space-y-2">
                    <p className="text-[11px] font-semibold text-[#2D2D2D]">
                      Choose Instant Payment Preference:
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPreferQr(false)}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition-colors ${
                          !preferQr
                            ? 'bg-[#2D2D2D] text-white border-[#2D2D2D]'
                            : 'bg-white text-[#2D2D2D] border-[#E6D9DE]'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>World Cards</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreferQr(true)}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition-colors ${
                          preferQr
                            ? 'bg-[#D14175] text-white border-[#D14175]'
                            : 'bg-white text-[#2D2D2D] border-[#E6D9DE]'
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>AAVNI UPI QR</span>
                      </button>
                    </div>
                    <p className="text-[10px] text-gray-500 leading-snug">
                      Accepts International Visa / Mastercard / Amex / Diners &amp; Instant GPay / PhonePe / Paytm QR under{' '}
                      <strong>{config?.brand_name || 'AAVNI ETHNICWEAR'}</strong>.
                    </p>
                  </div>
                )}

                {!isInternational && config?.enable_partial_cod && (
                  <label className={`block p-3 rounded-xl border-2 cursor-pointer ${paymentMethod === 'PARTIAL_COD' ? 'border-[#681C32] bg-[#F6EBF0]/60' : 'border-[#E9DFE2]'}`}>
                    <div className="flex items-center justify-between font-bold text-[#30262A]">
                      <span className="flex items-center gap-2">
                        <input type="radio" checked={paymentMethod === 'PARTIAL_COD'} onChange={() => setPaymentMethod('PARTIAL_COD')} className="accent-[#681C32]" />
                        Partial COD ({formatCheckoutPrice(tokenAmountInr)} Token)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#776C70] mt-1 pl-5">
                      Pay {formatCheckoutPrice(tokenAmountInr)} online now to lock your piece & pay remaining {formatCheckoutPrice(Math.max(0, grandTotalInr - tokenAmountInr))} on delivery.
                    </p>
                  </label>
                )}

                {!isInternational && config?.enable_full_cod && (
                  <label className={`block p-3 rounded-xl border-2 cursor-pointer ${paymentMethod === 'COD' ? 'border-[#681C32] bg-[#F6EBF0]/60' : 'border-[#E9DFE2]'}`}>
                    <div className="flex items-center gap-2 font-bold text-[#30262A]">
                      <input type="radio" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} className="accent-[#681C32]" />
                      <span>Cash on Delivery (Full COD)</span>
                    </div>
                  </label>
                )}
              </div>

              <div className="bg-white p-4 rounded-xl border border-[#E9DFE2] space-y-2.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F2E9ED]">
                  <span className="text-[11px] font-bold text-[#776C70] uppercase flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-[#681C32]" />
                    <span>Pay Currency</span>
                  </span>
                  <select
                    value={localCurrency}
                    onChange={(e) => {
                      setLocalCurrency(e.target.value);
                      onCurrencyChange?.(e.target.value);
                    }}
                    className="px-2 py-1 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-[11px] font-bold text-[#30262A]"
                  >
                    {WORLD_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.code} - {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-between text-[#776C70]">
                  <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="font-mono">{formatCheckoutPrice(subtotalInr)}</span>
                </div>
                {discountInr > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span className="font-mono">- {formatCheckoutPrice(discountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#776C70]">
                  <span>Shipping ({isInternational ? 'Air Express' : 'India'})</span>
                  <span className="font-mono">{shippingInfo.shippingInr === 0 ? 'FREE' : formatCheckoutPrice(shippingInfo.shippingInr)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-[#30262A] pt-2 border-t">
                  <span>Order Total ({activeCurrMeta.code})</span>
                  <span className="font-mono text-[#681C32]">{formatCheckoutPrice(grandTotalInr)}</span>
                </div>
                {localCurrency !== 'INR' && (
                  <p className="text-[10px] text-[#776C70] text-right font-mono">
                    Base INR Total: ₹{grandTotalInr.toLocaleString('en-IN')}
                  </p>
                )}
                {paymentMethod === 'PARTIAL_COD' && (
                  <div className="p-2 bg-amber-50 rounded-lg text-[11px] font-bold text-amber-900 flex justify-between">
                    <span>Pay Now (Token):</span>
                    <span className="font-mono">{formatCheckoutPrice(payNowInr)}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 mt-2 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl font-bold text-sm shadow-md cursor-pointer disabled:opacity-50"
                >
                  {loading
                    ? 'Processing...'
                    : paymentMethod === 'COD'
                    ? 'Place COD Order'
                    : `Pay ${formatCheckoutPrice(payNowInr)} (${activeCurrMeta.code})`}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
