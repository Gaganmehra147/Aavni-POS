import React, { useState, useEffect, useMemo } from 'react';
import {
  Heart,
  Star,
  Ruler,
  ShoppingBag,
  Zap,
  Video,
  Truck,
  Globe,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Play,
  X,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import type { ProductReview } from '../../types';
import { StorefrontChrome, useStorefrontData } from './StorefrontChrome';
import { MissaraProductCard } from './MissaraProductCard';
import {
  getBadgeLabel,
  getProductAvailableSizes,
  getProductColors,
  getProductImages,
  getProductPricing,
  getWhatsappUrl,
  navigateTo,
} from './storefrontUtils';
import { buildProductSeoFields, usePageSeo } from './seoMeta';

interface ProductDetailPageProps {
  designCode: string;
}

const SIZE_CHART_IN = [
  { size: 'XS', bust: 32, waist: 26, hip: 35, length: 54 },
  { size: 'S', bust: 34, waist: 28, hip: 37, length: 54 },
  { size: 'M', bust: 36, waist: 30, hip: 39, length: 55 },
  { size: 'L', bust: 38, waist: 32, hip: 41, length: 55 },
  { size: 'XL', bust: 40, waist: 34, hip: 43, length: 56 },
  { size: 'XXL', bust: 42, waist: 36, hip: 45, length: 56 },
];

const DELIVERY_COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'UAE',
  'Canada',
  'Australia',
  'Singapore',
];

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ designCode }) => {
  const sf = useStorefrontData();

  const product = useMemo(() => {
    const decoded = decodeURIComponent(designCode || '').toLowerCase();
    return (
      sf.products.find((p) => p.design_code.toLowerCase() === decoded) ||
      sf.products.find((p) => String(p.id) === decoded) ||
      null
    );
  }, [sf.products, designCode]);

  const images = useMemo(() => (product ? getProductImages(product) : []), [product]);
  const sizes = useMemo(() => (product ? getProductAvailableSizes(product) : ['S', 'M', 'L', 'XL']), [product]);

  const autoSeo = useMemo(() => {
    if (!product) return null;
    const { selling } = getProductPricing(product);
    return buildProductSeoFields({
      name: product.name,
      design_code: product.design_code,
      category_name: product.category_name,
      fabric: product.fabric,
      occasion: product.occasion,
      pattern_print: product.pattern_print,
      description: product.description,
      price_inr: selling,
    });
  }, [product]);

  const resolvedTitle =
    (product?.seo_title && product.seo_title.trim()) ||
    autoSeo?.seoTitle ||
    'Couture Piece — AAVNI ETHNICWEAR';
  const resolvedDesc =
    (product?.seo_description && product.seo_description.trim()) ||
    autoSeo?.seoDescription ||
    'Handcrafted bridal & partywear couture by AAVNI ETHNICWEAR.';
  const resolvedKeywords =
    (product?.seo_keywords && product.seo_keywords.trim()) || autoSeo?.seoKeywords;

  const productSchema = useMemo(() => {
    if (!product) return null;
    const { selling } = getProductPricing(product);
    const totalStock = (product.variants || []).reduce(
      (sum, v) => sum + Math.max(0, Number(v.stock_quantity) || 0),
      0
    );
    const firstImg = images[0] || '/banners/hero-lehenga.jpg';
    const absImg = /^https?:\/\//i.test(firstImg)
      ? firstImg
      : `https://aavni.international${firstImg.startsWith('/') ? '' : '/'}${firstImg}`;

    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.design_code,
      image: [absImg],
      description: resolvedDesc,
      brand: { '@type': 'Brand', name: 'AAVNI ETHNICWEAR' },
      category: product.category_name || 'Women Ethnicwear',
      offers: {
        '@type': 'Offer',
        url: `https://aavni.international/product/${encodeURIComponent(product.design_code)}`,
        priceCurrency: 'INR',
        price: selling,
        availability: totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
        seller: { '@type': 'Organization', name: 'AAVNI ETHNICWEAR' },
      },
    };
  }, [product, images, resolvedDesc]);

  usePageSeo({
    title: resolvedTitle,
    description: resolvedDesc,
    keywords: resolvedKeywords,
    canonicalPath: product
      ? `/product/${encodeURIComponent(product.design_code)}`
      : `/product/${encodeURIComponent(designCode || '')}`,
    ogImage: images[0] || '/banners/hero-lehenga.jpg',
    productSchema,
  });

  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [selectedSize, setSelectedSize] = useState('M');
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [sizeUnit, setSizeUnit] = useState<'in' | 'cm'>('in');
  const [calcBust, setCalcBust] = useState('36');
  const [calcWaist, setCalcWaist] = useState('30');

  // Delivery serviceability state
  const [deliveryCountry, setDeliveryCountry] = useState('India');
  const [pincode, setPincode] = useState('');
  const [serviceLoading, setServiceLoading] = useState(false);
  const [serviceInfo, setServiceInfo] = useState<{
    serviceable: boolean;
    isInternational: boolean;
    shippingInr: number;
    eta: string;
  } | null>(null);

  // Accordions
  const [openAcc, setOpenAcc] = useState<'details' | 'fit' | 'shipping' | null>('details');

  // Reviews state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [ratingAvg, setRatingAvg] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [breakdown, setBreakdown] = useState<Record<number, number>>({
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  });
  const [writeReviewOpen, setWriteReviewOpen] = useState(false);
  const [revName, setRevName] = useState('');
  const [revCity, setRevCity] = useState('');
  const [revPhone, setRevPhone] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);

  useEffect(() => {
    setActiveMediaIdx(0);
    setShowVideo(false);
    if (sizes.length > 0) setSelectedSize(sizes[0]);
  }, [designCode, sizes]);

  useEffect(() => {
    if (!designCode) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/storefront/products/${encodeURIComponent(designCode)}/reviews`);
        if (res.ok && active) {
          const data = await res.json();
          setReviews(Array.isArray(data.reviews) ? data.reviews : []);
          setRatingAvg(Number(data.ratingAvg) || 0);
          setReviewCount(Number(data.reviewCount) || 0);
          if (data.breakdown && typeof data.breakdown === 'object') setBreakdown(data.breakdown);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [designCode]);

  const checkDelivery = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (deliveryCountry === 'India' && !pincode.trim()) {
      sf.showToast('Please enter a 6-digit Indian pincode');
      return;
    }
    setServiceLoading(true);
    try {
      const subtotal = product ? getProductPricing(product).selling : 5000;
      const weight = Number(product?.weight_kg) || 1.2;
      const q = new URLSearchParams({
        country: deliveryCountry,
        pincode: pincode.trim(),
        subtotal: String(subtotal),
        weight: String(weight),
      });
      const res = await fetch(`/api/shipping/serviceability?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setServiceInfo(data);
      }
    } catch {
      sf.showToast('Unable to check delivery right now.');
    } finally {
      setServiceLoading(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !revName.trim() || !revComment.trim()) {
      sf.showToast('Please enter your name and review comment.');
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await fetch(`/api/storefront/products/${encodeURIComponent(product.design_code)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewer_name: revName.trim(),
          reviewer_city: revCity.trim(),
          phone: revPhone.trim(),
          rating: revRating,
          title: revTitle.trim(),
          comment: revComment.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        sf.showToast(data.message || 'Thank you! Your review has been published.');
        setWriteReviewOpen(false);
        setRevName('');
        setRevCity('');
        setRevPhone('');
        setRevTitle('');
        setRevComment('');
        // Refresh reviews
        const r2 = await fetch(`/api/storefront/products/${encodeURIComponent(product.design_code)}/reviews`);
        if (r2.ok) {
          const d2 = await r2.json();
          setReviews(d2.reviews || []);
          setRatingAvg(Number(d2.ratingAvg) || 0);
          setReviewCount(Number(d2.reviewCount) || 0);
          if (d2.breakdown && typeof d2.breakdown === 'object') setBreakdown(d2.breakdown);
        }
      } else {
        sf.showToast(data.error || 'Could not save review.');
      }
    } catch {
      sf.showToast('Failed to submit review.');
    } finally {
      setRevSubmitting(false);
    }
  };

  const calculatedSize = useMemo(() => {
    const rawBust = parseFloat(calcBust) || 0;
    const rawWaist = parseFloat(calcWaist) || 0;
    const bustIn = sizeUnit === 'cm' ? rawBust / 2.54 : rawBust;
    const waistIn = sizeUnit === 'cm' ? rawWaist / 2.54 : rawWaist;
    if (!bustIn && !waistIn) return null;
    for (const row of SIZE_CHART_IN) {
      if (bustIn <= row.bust + 0.5 && waistIn <= row.waist + 0.5) {
        return row.size;
      }
    }
    return 'XXL / Custom Tailored';
  }, [calcBust, calcWaist, sizeUnit]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return sf.products
      .filter((p) => p.id !== product.id)
      .sort((a, b) => {
        const aSame = a.category_id === product.category_id ? 1 : 0;
        const bSame = b.category_id === product.category_id ? 1 : 0;
        return bSame - aSame;
      })
      .slice(0, 4);
  }, [sf.products, product]);

  const whatsapp = sf.config?.whatsapp_number || '7441114154';

  return (
    <StorefrontChrome sf={sf}>
      {sf.loading ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="aspect-[3/4] rounded-2xl bg-[#FFF5F7] animate-pulse" />
            <div className="space-y-4">
              <div className="h-8 w-2/3 bg-[#FFF5F7] rounded animate-pulse" />
              <div className="h-6 w-1/3 bg-[#FFF5F7] rounded animate-pulse" />
              <div className="h-32 w-full bg-[#FCF9F6] rounded animate-pulse" />
            </div>
          </div>
        </div>
      ) : !product ? (
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h2 className="text-2xl font-semibold text-[#2D2D2D]" style={{ fontFamily: 'var(--font-editorial)' }}>
            Couture Piece Not Found
          </h2>
          <p className="text-sm text-gray-500 mt-2">
            This creation may have sold out or moved to our seasonal archive.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('/shop')}
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-widest"
          >
            <ArrowLeft className="w-4 h-4" /> Explore All Couture
          </button>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs text-gray-500 mb-6 flex-wrap">
            <button type="button" onClick={() => navigateTo('/')} className="hover:text-[#D14175]">
              Home
            </button>
            <span>/</span>
            <button type="button" onClick={() => navigateTo('/shop')} className="hover:text-[#D14175]">
              Shop
            </button>
            {product.category_name && (
              <>
                <span>/</span>
                <button
                  type="button"
                  onClick={() => navigateTo(`/shop?category=${encodeURIComponent(product.category_name || '')}`)}
                  className="hover:text-[#D14175]"
                >
                  {product.category_name}
                </button>
              </>
            )}
            <span>/</span>
            <span className="text-[#2D2D2D] font-medium truncate">{product.name}</span>
          </nav>

          {/* Main 2-Col PDP Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            {/* Left: Vertical Thumbnail Rail + Main Portrait Canvas (6 cols) */}
            <div className="lg:col-span-6 flex flex-col-reverse sm:flex-row gap-3.5">
              {/* Thumbnails */}
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible sm:w-20 shrink-0">
                {(images.length > 0 ? images : ['/banners/cat-bridal-portrait.jpg']).map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => {
                      setShowVideo(false);
                      setActiveMediaIdx(i);
                    }}
                    className={`w-16 sm:w-20 aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                      !showVideo && activeMediaIdx === i
                        ? 'border-[#D14175] shadow-md'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`${product.name} ${i + 1}`} className="w-full h-full object-cover object-top" />
                  </button>
                ))}

                {product.video_url && (
                  <button
                    type="button"
                    onClick={() => setShowVideo(true)}
                    className={`w-16 sm:w-20 aspect-[3/4] rounded-xl overflow-hidden border-2 bg-[#2D2D2D] text-white flex flex-col items-center justify-center gap-1 shrink-0 ${
                      showVideo ? 'border-[#D14175]' : 'border-transparent'
                    }`}
                  >
                    <Play className="w-5 h-5 fill-white" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider">Reel</span>
                  </button>
                )}
              </div>

              {/* Main Image / Video */}
              <div className="relative flex-1 aspect-[3/4] rounded-2xl overflow-hidden bg-[#FFF5F7] border border-[#F2E6EB]">
                {showVideo && product.video_url ? (
                  <video
                    src={product.video_url}
                    controls
                    autoPlay
                    loop
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={images[activeMediaIdx] || '/banners/cat-bridal-portrait.jpg'}
                    alt={product.name}
                    className="w-full h-full object-cover object-top"
                  />
                )}

                {getBadgeLabel(product.badge_type) && (
                  <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#D4AF37] text-white text-[11px] font-semibold uppercase tracking-widest shadow">
                    {getBadgeLabel(product.badge_type)}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => sf.toggleWishlist(product.id)}
                  aria-label="Toggle Wishlist"
                  className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/95 shadow-md flex items-center justify-center text-[#2D2D2D] hover:text-[#D14175]"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      sf.wishlistIds.includes(product.id) ? 'fill-[#D14175] text-[#D14175]' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Right: Pricing, Size Chart Calculator, Actions, Delivery Checker, Accordions (6 cols) */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D14175]">
                  <span>
                    {product.category_name || 'Designer Couture'}
                    {product.occasion ? ` • ${product.occasion}` : ''}
                  </span>
                  <span className="text-gray-400 tracking-wider">SKU: {product.design_code}</span>
                </div>

                <h1
                  className="text-2xl sm:text-4xl font-semibold text-[#2D2D2D] mt-2 leading-tight"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  {product.name}
                </h1>

                {/* Rating summary anchor */}
                <a
                  href="#reviews-section"
                  className="inline-flex items-center gap-2 mt-2.5 text-xs text-gray-600 hover:text-[#D14175]"
                >
                  <span className="inline-flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= Math.round(ratingAvg || 5)
                            ? 'fill-[#D4AF37] text-[#D4AF37]'
                            : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </span>
                  <span className="font-semibold text-[#2D2D2D]">
                    {reviewCount > 0 ? `${ratingAvg.toFixed(1)} (${reviewCount} Reviews)` : '5.0 Couture Quality'}
                  </span>
                </a>

                {/* Price Block */}
                {(() => {
                  const { selling, mrp, discountPct } = getProductPricing(product);
                  return (
                    <div className="mt-4 pt-4 border-t border-[#F3EAEF]">
                      <div className="flex items-baseline gap-3 flex-wrap">
                        <span className="text-2xl sm:text-3xl font-bold text-[#D14175]">
                          {sf.formatPrice(selling)}
                        </span>
                        {discountPct > 0 && (
                          <>
                            <span className="text-base text-gray-400 line-through">
                              {sf.formatPrice(mrp)}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                              Save {discountPct}%
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        Inclusive of GST &amp; finishing • Extra 10% savings on prepaid orders (`AAVNI500`)
                      </p>
                    </div>
                  );
                })()}
              </div>

              {/* Size Selector + Size Chart Button */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold uppercase tracking-widest text-[#2D2D2D]">
                    Select Size: <span className="text-[#D14175]">{selectedSize}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSizeChartOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D14175] hover:underline"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Size Chart &amp; Fit Calculator
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`min-w-[48px] px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                        selectedSize === sz
                          ? 'bg-[#2D2D2D] text-white border-[#2D2D2D] shadow-sm'
                          : 'bg-white text-[#2D2D2D] border-[#E6D9DE] hover:border-[#D14175]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedSize('Custom Fit')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                      selectedSize === 'Custom Fit'
                        ? 'bg-[#D14175] text-white border-[#D14175]'
                        : 'bg-[#FFF5F7] text-[#D14175] border-[#F0D6DF] hover:border-[#D14175]'
                    }`}
                  >
                    Custom Tailored
                  </button>
                </div>
              </div>

              {/* Attribute Highlights Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#FCF9F6] border border-[#EFE4E8] rounded-xl p-3.5 text-xs">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-gray-400 block">Color</span>
                  <span className="font-semibold text-[#2D2D2D]">
                    {getProductColors(product).join(', ') || 'Signature'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-gray-400 block">Fabric</span>
                  <span className="font-semibold text-[#2D2D2D]">{product.fabric || 'Designer Silk'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-gray-400 block">Work / Pattern</span>
                  <span className="font-semibold text-[#2D2D2D]">{product.pattern_print || 'Handcrafted'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-gray-400 block">Dispatch Weight</span>
                  <span className="font-semibold text-[#2D2D2D]">{Number(product.weight_kg) || 1.2} kg</span>
                </div>
              </div>

              {/* Primary Action Buttons */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => sf.addToBag(product, selectedSize, 1, true)}
                    className="py-3.5 px-6 rounded-full bg-[#2D2D2D] hover:bg-black text-white text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 shadow-md transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Add To Bag
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sf.addToBag(product, selectedSize, 1, false);
                      sf.setIsCheckoutOpen(true);
                    }}
                    className="py-3.5 px-6 rounded-full bg-[#D14175] hover:bg-[#B83263] text-white text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 shadow-md transition-colors"
                  >
                    <Zap className="w-4 h-4" />
                    Buy It Now
                  </button>
                </div>

                <a
                  href={getWhatsappUrl(
                    whatsapp,
                    `Hi Aavni Stylist! I want a Live Video Trial for "${product.name}" (Code: ${product.design_code}, Size: ${selectedSize}).`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 px-6 rounded-full border-2 border-[#25D366] text-[#15803D] hover:bg-[#25D366] hover:text-white text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
                >
                  <Video className="w-4 h-4" />
                  Book Live WhatsApp Video Call (+91 {whatsapp})
                </a>
              </div>

              {/* Pincode & Worldwide Shipping Checker */}
              <div className="bg-[#FFF5F7]/70 border border-[#F0DCE3] rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]">
                  <Truck className="w-4 h-4 text-[#D14175]" />
                  <span>Check Delivery &amp; Worldwide Shipping</span>
                </div>

                <form onSubmit={checkDelivery} className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={deliveryCountry}
                    onChange={(e) => {
                      setDeliveryCountry(e.target.value);
                      setServiceInfo(null);
                    }}
                    className="px-3 py-2 rounded-xl border border-[#E6D9DE] bg-white text-xs font-medium text-[#2D2D2D]"
                  >
                    {DELIVERY_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder={deliveryCountry === 'India' ? 'Enter 6-digit Pincode (e.g. 482001)' : 'Postal / ZIP Code (optional)'}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E6D9DE] bg-white text-xs focus:outline-none focus:border-[#D14175]"
                  />
                  <button
                    type="submit"
                    disabled={serviceLoading}
                    className="px-4 py-2 rounded-xl bg-[#2D2D2D] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#D14175] transition-colors disabled:opacity-50"
                  >
                    {serviceLoading ? 'Checking...' : 'Check'}
                  </button>
                </form>

                {serviceInfo && (
                  <div className="bg-white rounded-xl p-3 border border-[#EFE4E8] text-xs space-y-1">
                    <p className="font-semibold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {serviceInfo.isInternational
                        ? `DHL / FedEx International Express Available (${deliveryCountry})`
                        : 'Shiprocket Express & COD Serviceable'}
                    </p>
                    <p className="text-gray-600">
                      Estimated Delivery: <span className="font-semibold text-[#2D2D2D]">{serviceInfo.eta}</span> •
                      Shipping Fee:{' '}
                      <span className="font-semibold text-[#D14175]">
                        {serviceInfo.shippingInr === 0 ? 'FREE' : sf.formatPrice(serviceInfo.shippingInr)}
                      </span>
                    </p>
                  </div>
                )}
              </div>

              {/* 3 Collapsible Accordions */}
              <div className="border-t border-[#EFE4E8] divide-y divide-[#EFE4E8]">
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenAcc(openAcc === 'details' ? null : 'details')}
                    className="w-full py-3.5 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D]"
                  >
                    <span>Couture Details &amp; Craftsmanship</span>
                    {openAcc === 'details' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {openAcc === 'details' && (
                    <div className="pb-4 text-xs sm:text-sm text-gray-600 leading-relaxed space-y-1.5">
                      <p>
                        {product.description ||
                          'Handcrafted by master artisans at Aavni Ethnicwear Studio with rich lining, tailored finishing, and heritage embroidery.'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {product.sleeve_length ? `Sleeves: ${product.sleeve_length} • ` : ''}
                        {product.neck_style ? `Neckline: ${product.neck_style} • ` : ''}
                        Wash Care: Dry Clean Only.
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setOpenAcc(openAcc === 'fit' ? null : 'fit')}
                    className="w-full py-3.5 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D]"
                  >
                    <span>Custom Tailoring &amp; Sizing Assurance</span>
                    {openAcc === 'fit' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {openAcc === 'fit' && (
                    <div className="pb-4 text-xs sm:text-sm text-gray-600 leading-relaxed">
                      Every bridal &amp; partywear outfit includes generous internal seam margins (up to 2 inches) for easy
                      adjustments. Save your custom measurements in <button type="button" onClick={() => navigateTo('/account')} className="text-[#D14175] underline">My Account</button> or share them at checkout.
                    </div>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setOpenAcc(openAcc === 'shipping' ? null : 'shipping')}
                    className="w-full py-3.5 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D]"
                  >
                    <span>Domestic &amp; Global Express Shipping</span>
                    {openAcc === 'shipping' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {openAcc === 'shipping' && (
                    <div className="pb-4 text-xs sm:text-sm text-gray-600 leading-relaxed space-y-1">
                      <p className="flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-[#D14175]" /> Ready-to-ship styles dispatch within 24–48 hours.
                      </p>
                      <p className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" /> Insured worldwide delivery via DHL / FedEx (7–12 business days).
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Database Reviews & Write Review Section */}
          <section id="reviews-section" className="mt-16 pt-12 border-t border-[#EFE4E8]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#D14175]">
                  Verified Client Feedback
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#2D2D2D] mt-1" style={{ fontFamily: 'var(--font-editorial)' }}>
                  Customer Reviews ({reviewCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWriteReviewOpen((v) => !v)}
                className="px-6 py-2.5 rounded-full bg-[#2D2D2D] hover:bg-[#D14175] text-white text-xs font-semibold uppercase tracking-wider transition-colors self-start sm:self-auto"
              >
                {writeReviewOpen ? 'Close Review Form' : 'Write a Review'}
              </button>
            </div>

            {writeReviewOpen && (
              <form
                onSubmit={handleSubmitReview}
                className="mb-8 bg-[#FCF9F6] border border-[#EFE4E8] rounded-2xl p-6 space-y-4"
              >
                <h3 className="text-base font-semibold text-[#2D2D2D]">Share Your Experience</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    placeholder="Your Full Name *"
                    className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={revCity}
                    onChange={(e) => setRevCity(e.target.value)}
                    placeholder="City / Country (e.g. London, UK)"
                    className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={revPhone}
                    onChange={(e) => setRevPhone(e.target.value)}
                    placeholder="Order Phone (for Verified badge)"
                    className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-600">Your Rating:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRevRating(star)}
                      className="p-0.5"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= revRating ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Headline (e.g. Dream bridal outfit!)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                />

                <textarea
                  rows={3}
                  required
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Tell other brides & shoppers about the embroidery, fabric, and fit *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                />

                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="px-6 py-2.5 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-wider disabled:opacity-50"
                >
                  {revSubmitting ? 'Publishing...' : 'Publish Review'}
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Rating Summary Box */}
              <div className="lg:col-span-4 bg-[#FFF5F7] border border-[#F2DCE4] rounded-2xl p-6 h-fit">
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-bold text-[#2D2D2D]">
                    {reviewCount > 0 ? ratingAvg.toFixed(1) : '5.0'}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-gray-600 mt-1">
                  Based on {reviewCount} verified couture review{reviewCount === 1 ? '' : 's'}
                </p>

                <div className="mt-5 space-y-2">
                  {[5, 4, 3, 2, 1].map((stars) => {
                    const count = Number(breakdown?.[stars]) || 0;
                    const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
                    return (
                      <div key={stars} className="flex items-center gap-2 text-xs">
                        <span className="w-7 text-gray-600">{stars}★</span>
                        <div className="flex-1 h-2 bg-white rounded-full overflow-hidden">
                          <div className="h-full bg-[#D4AF37]" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-7 text-right text-gray-500">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Reviews Feed */}
              <div className="lg:col-span-8 space-y-4">
                {reviews.length === 0 ? (
                  <div className="bg-[#FCF9F6] border border-[#EFE4E8] rounded-2xl p-8 text-center">
                    <p className="text-sm font-medium text-[#2D2D2D]">
                      Be the first patron to review {product.name}.
                    </p>
                  </div>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="bg-white border border-[#EFE4E8] rounded-2xl p-5 space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#2D2D2D]">{rev.reviewer_name}</span>
                          {rev.reviewer_city && (
                            <span className="text-xs text-gray-400">• {rev.reviewer_city}</span>
                          )}
                          {rev.is_verified_purchase ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                              Verified Patron
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= rev.rating ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      {rev.title && <p className="text-sm font-semibold text-[#2D2D2D]">{rev.title}</p>}
                      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* You May Also Like */}
          {relatedProducts.length > 0 && (
            <section className="mt-16 pt-12 border-t border-[#EFE4E8]">
              <h2
                className="text-2xl sm:text-3xl font-semibold text-[#2D2D2D] mb-6"
                style={{ fontFamily: 'var(--font-editorial)' }}
              >
                You May Also Like
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {relatedProducts.map((rel) => (
                  <MissaraProductCard
                    key={rel.id}
                    product={rel}
                    currency={sf.currency}
                    config={sf.config}
                    isWishlisted={sf.wishlistIds.includes(rel.id)}
                    onToggleWishlist={sf.toggleWishlist}
                    onQuickAdd={(p, sz) => sf.addToBag(p, sz, 1, false)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Interactive Size Chart + Fit Calculator Modal */}
      {sizeChartOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#EFE4E8]">
            <div className="px-6 py-4 border-b border-[#EFE4E8] flex items-center justify-between bg-[#FFF5F7]">
              <div>
                <h3 className="text-lg font-semibold text-[#2D2D2D]" style={{ fontFamily: 'var(--font-editorial)' }}>
                  Aavni Couture Size Chart &amp; Fit Calculator
                </h3>
                <p className="text-xs text-gray-500">Toggle Inches / CM or enter your Bust &amp; Waist below</p>
              </div>
              <button
                type="button"
                onClick={() => setSizeChartOpen(false)}
                className="p-1.5 rounded-full hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Measurement Unit
                </span>
                <div className="inline-flex rounded-full bg-[#FCF9F6] border border-[#E6D9DE] p-1">
                  <button
                    type="button"
                    onClick={() => setSizeUnit('in')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      sizeUnit === 'in' ? 'bg-[#D14175] text-white' : 'text-gray-600'
                    }`}
                  >
                    Inches
                  </button>
                  <button
                    type="button"
                    onClick={() => setSizeUnit('cm')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      sizeUnit === 'cm' ? 'bg-[#D14175] text-white' : 'text-gray-600'
                    }`}
                  >
                    CM
                  </button>
                </div>
              </div>

              {/* Interactive Calculator */}
              <div className="bg-[#FCF9F6] border border-[#EFE4E8] rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D14175]">
                  Instant Fit Calculator
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="text-[11px] text-gray-600 block mb-1">
                      Bust ({sizeUnit === 'in' ? 'inches' : 'cm'})
                    </label>
                    <input
                      type="number"
                      value={calcBust}
                      onChange={(e) => setCalcBust(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E6D9DE] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-600 block mb-1">
                      Waist ({sizeUnit === 'in' ? 'inches' : 'cm'})
                    </label>
                    <input
                      type="number"
                      value={calcWaist}
                      onChange={(e) => setCalcWaist(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E6D9DE] bg-white text-sm"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 bg-[#FFF5F7] border border-[#F0DCE3] rounded-lg px-3 py-2 text-center">
                    <span className="text-[10px] uppercase tracking-wider text-gray-500 block">Recommended</span>
                    <span className="text-sm font-bold text-[#D14175]">{calculatedSize || 'M'}</span>
                  </div>
                </div>
              </div>

              {/* Chart Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EFE4E8] text-gray-500 uppercase text-[11px]">
                      <th className="py-2 px-3">Size</th>
                      <th className="py-2 px-3">Bust ({sizeUnit})</th>
                      <th className="py-2 px-3">Waist ({sizeUnit})</th>
                      <th className="py-2 px-3">Hip ({sizeUnit})</th>
                      <th className="py-2 px-3">Length ({sizeUnit})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5EDF0]">
                    {SIZE_CHART_IN.map((row) => {
                      const mult = sizeUnit === 'cm' ? 2.54 : 1;
                      const fmt = (n: number) => (sizeUnit === 'cm' ? Math.round(n * mult) : n);
                      return (
                        <tr
                          key={row.size}
                          className={calculatedSize === row.size ? 'bg-[#FFF5F7] font-semibold text-[#D14175]' : ''}
                        >
                          <td className="py-2.5 px-3 font-semibold">{row.size}</td>
                          <td className="py-2.5 px-3">{fmt(row.bust)}</td>
                          <td className="py-2.5 px-3">{fmt(row.waist)}</td>
                          <td className="py-2.5 px-3">{fmt(row.hip)}</td>
                          <td className="py-2.5 px-3">{fmt(row.length)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </StorefrontChrome>
  );
};

export default ProductDetailPage;
