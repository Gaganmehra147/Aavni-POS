import React, { useState } from 'react';
import { WebCartItem } from './CartDrawer';
import {
  X,
  MessageCircle,
  Video,
  Calendar,
  CheckCircle2,
  Sparkles,
  Scissors,
  ShieldCheck,
  Play,
  ExternalLink,
  ShoppingBag
} from 'lucide-react';

interface ProductDetailModalProps {
  product: any;
  whatsappNumber: string;
  formatPrice: (inr: number) => string;
  onAddToCart: (item: WebCartItem) => void;
  onClose: () => void;
  onTrackEvent: (eventName: string, params?: Record<string, any>) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  whatsappNumber,
  formatPrice,
  onAddToCart,
  onClose,
  onTrackEvent
}) => {
  const images: string[] = Array.isArray(product.gallery_images) && product.gallery_images.length > 0
    ? product.gallery_images
    : product.primary_image
    ? [product.primary_image]
    : [];

  const variants: any[] = Array.isArray(product.variants) ? product.variants : [];
  const firstInStock = variants.find((v) => v.stock_quantity > 0) || variants[0] || null;

  const [activeImage, setActiveImage] = useState<string>(images[0] || '');
  const [showVideo, setShowVideo] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<any>(firstInStock);

  // Booking / Callback form
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custCity, setCustCity] = useState('');
  const [inquiryType, setInquiryType] = useState<'VIDEO_CALL' | 'SHOWROOM_VISIT' | 'HOME_DELIVERY'>('VIDEO_CALL');
  const [preferredDate, setPreferredDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const displayPrice = selectedVariant?.selling_price || product.min_price || 0;
  const displayMrp = selectedVariant?.mrp || product.max_mrp || 0;
  const isDirectVideoFile =
    typeof product.video_url === 'string' && /\.(mp4|webm|mov)(\?|$)/i.test(product.video_url);

  const handleWhatsAppClick = () => {
    onTrackEvent('Lead', {
      content_name: product.name,
      content_ids: [product.design_code],
      value: displayPrice,
      currency: 'INR',
      method: 'WhatsApp'
    });

    const cleanWa = whatsappNumber.replace(/\D/g, '');
    const waTarget = cleanWa.length === 10 ? `91${cleanWa}` : cleanWa;
    const sizeText = selectedVariant ? `Size: ${selectedVariant.size} (${selectedVariant.color})` : '';
    const msg = `Namaste Aavni Ethnicwear! 🙏\nMujhe ye partywear outfit dekhni hai:\n\n✨ *${product.name}*\n🏷️ Code: ${product.design_code}\n💰 Price: ${formatPrice(displayPrice)}\n${sizeText ? `📏 ${sizeText}\n` : ''}\nKya aap WhatsApp Video Call par iska live look aur details dikha sakte hain?`;
    window.open(`https://wa.me/${waTarget}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/storefront/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: product.id,
          variant_id: selectedVariant?.id || null,
          product_name: product.name,
          design_code: product.design_code,
          selected_size: selectedVariant?.size || null,
          selected_color: selectedVariant?.color || null,
          price: displayPrice,
          customer_name: custName.trim(),
          customer_phone: custPhone.trim(),
          city: custCity.trim(),
          inquiry_type: inquiryType,
          preferred_date: preferredDate || null,
          notes: notes.trim() || null
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit request');

      onTrackEvent('Lead', {
        content_name: product.name,
        content_ids: [product.design_code],
        value: displayPrice,
        currency: 'INR',
        method: inquiryType
      });

      setSubmitted(true);
    } catch (err: any) {
      setFormError(err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[#FDFBFA] rounded-2xl w-full max-w-4xl shadow-2xl border border-[#E9DFE2] overflow-hidden my-4 max-h-[94vh] flex flex-col">
        {/* Top bar */}
        <div className="px-5 py-3.5 bg-[#681C32] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span className="font-serif font-bold text-sm tracking-wider uppercase">
              {product.brand || 'AAVNI COUTURE'} • {product.design_code}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/15 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: Media Gallery */}
          <div className="space-y-3">
            <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#F6EBF0] border border-[#E9DFE2] relative flex items-center justify-center">
              {showVideo && product.video_url ? (
                isDirectVideoFile ? (
                  <video src={product.video_url} controls autoPlay className="w-full h-full object-cover" />
                ) : (
                  <div className="p-6 text-center space-y-3">
                    <Video className="w-12 h-12 text-[#681C32] mx-auto" />
                    <p className="text-xs text-[#30262A] font-medium">
                      Watch this outfit's live look & fabric movement video:
                    </p>
                    <a
                      href={product.video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#681C32] text-white rounded-xl text-xs font-bold"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Open Outfit Reel / Video</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )
              ) : activeImage ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  style={{
                    objectPosition: activeImage.includes('/banners/') ? '74% top' : 'center top'
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-6 text-[#776C70]">
                  <Sparkles className="w-10 h-10 mx-auto mb-2 text-[#681C32]/40" />
                  <p className="text-xs font-medium">Showroom Photo Coming Soon — Watch on WhatsApp Video Call</p>
                </div>
              )}

              {product.total_stock <= 0 ? (
                <span className="absolute top-3 left-3 px-3 py-1 bg-stone-900/85 text-white text-xs font-bold rounded-full">
                  SOLD OUT
                </span>
              ) : product.total_stock <= 2 ? (
                <span className="absolute top-3 left-3 px-3 py-1 bg-amber-400 text-stone-950 text-xs font-extrabold rounded-full shadow-xs">
                  Only {product.total_stock} Piece Left!
                </span>
              ) : null}
            </div>

            {/* Thumbnails + Video button */}
            {(images.length > 1 || product.video_url) && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setShowVideo(false);
                      setActiveImage(img);
                    }}
                    className={`w-14 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                      !showVideo && activeImage === img ? 'border-[#681C32]' : 'border-[#E9DFE2]'
                    }`}
                  >
                    <img src={img} alt={`View ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
                {product.video_url && (
                  <button
                    type="button"
                    onClick={() => setShowVideo(true)}
                    className={`w-14 h-16 rounded-lg border-2 shrink-0 flex flex-col items-center justify-center text-[10px] font-bold cursor-pointer ${
                      showVideo
                        ? 'border-[#681C32] bg-[#681C32] text-white'
                        : 'border-[#E9DFE2] bg-[#F6EBF0] text-[#681C32]'
                    }`}
                  >
                    <Play className="w-4 h-4 mb-0.5" />
                    <span>Video</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Outfit Details & Conversion Actions */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  {product.category_name && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#681C32] bg-[#F6EBF0] px-2.5 py-0.5 rounded-full">
                      {product.category_name}
                    </span>
                  )}
                  {product.is_featured ? (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full">
                      Signature Couture
                    </span>
                  ) : null}
                </div>
                <h2 className="font-serif font-bold text-2xl text-[#30262A]">{product.name}</h2>
                <div className="text-xs text-[#776C70] mt-1">
                  Design Code: <span className="font-mono font-bold text-[#30262A]">{product.design_code}</span>
                  {product.fabric && <> • Fabric: <strong className="text-[#30262A]">{product.fabric}</strong></>}
                </div>
              </div>

              {/* Price */}
              <div className="flex items-baseline space-x-3 py-2 border-y border-[#E9DFE2]">
                <span className="font-mono font-bold text-3xl text-[#681C32]">
                  {formatPrice(displayPrice)}
                </span>
                {displayMrp > displayPrice && (
                  <>
                    <span className="font-mono text-sm text-[#776C70] line-through">
                      {formatPrice(displayMrp)}
                    </span>
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {Math.round(((displayMrp - displayPrice) / displayMrp) * 100)}% OFF
                    </span>
                  </>
                )}
              </div>

              {/* Size / Variant Selection */}
              {variants.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#30262A] uppercase tracking-wider">Select Size & Color</span>
                    {selectedVariant && (
                      <span className={`font-semibold ${selectedVariant.stock_quantity > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        {selectedVariant.stock_quantity > 0
                          ? `Ready in Stock (${selectedVariant.stock_quantity} pcs)`
                          : 'Out of Stock'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v) => {
                      const isSel = selectedVariant?.id === v.id;
                      const out = v.stock_quantity <= 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariant(v)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            isSel
                              ? 'bg-[#681C32] text-white border-[#681C32] shadow-xs'
                              : out
                              ? 'bg-stone-100 text-stone-400 border-stone-200 line-through'
                              : 'bg-white text-[#30262A] border-[#E9DFE2] hover:border-[#681C32]'
                          }`}
                        >
                          {v.size} • {v.color}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Description & Alteration */}
              {product.description && (
                <p className="text-xs text-[#30262A] leading-relaxed bg-white p-3 rounded-xl border border-[#E9DFE2]">
                  {product.description}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-white border border-[#E9DFE2] flex items-center space-x-2 text-[#30262A]">
                  <Scissors className="w-4 h-4 text-[#681C32] shrink-0" />
                  <span>{product.alteration_note || 'Custom fitting & alteration margin available'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E9DFE2] flex items-center space-x-2 text-[#30262A]">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>100% Real Showroom Piece • Live Video Check</span>
                </div>
              </div>
            </div>

            {/* Conversion Buttons or Booking Form */}
            <div className="pt-2 space-y-2.5">
              {submitted ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                  <div className="flex items-center space-x-2 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>Request Received!</span>
                  </div>
                  <p className="text-xs">
                    Thank you {custName}! Hamari Jabalpur showroom stylist aapko jald hi{' '}
                    <strong>{custPhone}</strong> par contact karengi.
                  </p>
                  <button
                    type="button"
                    onClick={handleWhatsAppClick}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Chat Directly on WhatsApp Now</span>
                  </button>
                </div>
              ) : showBookingForm ? (
                <form onSubmit={handleBookingSubmit} className="p-4 bg-white rounded-xl border-2 border-[#681C32]/25 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#681C32] uppercase tracking-wider">
                      Book Video Call / Showroom Visit
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBookingForm(false)}
                      className="text-[#776C70] hover:text-[#30262A] font-bold cursor-pointer"
                    >
                      Back
                    </button>
                  </div>

                  {formError && (
                    <div className="p-2 bg-red-50 text-red-700 rounded-lg border border-red-200">{formError}</div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      placeholder="Your Full Name *"
                      className="px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                    />
                    <input
                      type="tel"
                      required
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      placeholder="WhatsApp / Mobile Number *"
                      className="px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-mono"
                    />
                    <input
                      type="text"
                      value={custCity}
                      onChange={(e) => setCustCity(e.target.value)}
                      placeholder="Your City (e.g. Jabalpur, Katni)"
                      className="px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                    />
                    <select
                      value={inquiryType}
                      onChange={(e) => setInquiryType(e.target.value as any)}
                      className="px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-semibold"
                    >
                      <option value="VIDEO_CALL">Live WhatsApp Video Call</option>
                      <option value="SHOWROOM_VISIT">Jabalpur Showroom Visit</option>
                      <option value="HOME_DELIVERY">Book for Courier Delivery</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                      title="Preferred date"
                    />
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Any size/alteration question..."
                      className="px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl font-bold cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? 'Submitting Request...' : 'Confirm Booking Request'}
                  </button>
                </form>
              ) : (
                <>
                  {selectedVariant && selectedVariant.stock_quantity > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onTrackEvent('AddToCart', {
                          content_name: product.name,
                          content_ids: [product.design_code],
                          value: displayPrice,
                          currency: 'INR'
                        });
                        onAddToCart({
                          variant_id: selectedVariant.id,
                          product_id: product.id,
                          product_name: product.name,
                          design_code: product.design_code,
                          size: selectedVariant.size,
                          color: selectedVariant.color,
                          unit_price_inr: displayPrice,
                          image: images[0],
                          max_stock: selectedVariant.stock_quantity,
                          quantity: 1
                        });
                      }}
                      className="w-full py-3.5 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl font-bold text-sm flex items-center justify-center space-x-2 shadow-md transition-all cursor-pointer"
                    >
                      <ShoppingBag className="w-5 h-5 text-amber-300" />
                      <span>Add to Bag • Buy / Token Book ({formatPrice(displayPrice)})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleWhatsAppClick}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center justify-center space-x-2 shadow-xs transition-all cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Enquire / Live Video Call on WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowBookingForm(true)}
                    className="w-full py-2.5 bg-white border border-[#E9DFE2] hover:border-[#681C32] text-[#681C32] rounded-xl font-bold text-xs flex items-center justify-center space-x-2 transition-all cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Book Showroom Visit / Request Callback</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
