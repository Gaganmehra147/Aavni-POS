import React, { useState } from 'react';
import { Heart, Star, ShoppingBag, Eye } from 'lucide-react';
import type { Product, StoreSettings } from '../../types';
import {
  CurrencyCode,
  formatCurrencyAmount,
  getBadgeLabel,
  getPortraitObjectPosition,
  getProductAvailableSizes,
  getProductImages,
  getProductPricing,
  navigateTo,
} from './storefrontUtils';

interface MissaraProductCardProps {
  product: Product;
  currency: CurrencyCode;
  config?: Partial<StoreSettings> | null;
  isWishlisted: boolean;
  onToggleWishlist: (productId: number) => void;
  onQuickAdd: (product: Product, size: string) => void;
  onOpenQuickView?: (product: Product) => void;
}

export const MissaraProductCard: React.FC<MissaraProductCardProps> = ({
  product,
  currency,
  config,
  isWishlisted,
  onToggleWishlist,
  onQuickAdd,
  onOpenQuickView,
}) => {
  const [hovered, setHovered] = useState(false);
  const images = getProductImages(product);
  const primaryImg = images[0] || '/banners/cat-bridal-portrait.jpg';
  const secondaryImg = images[1] || primaryImg;
  const sizes = getProductAvailableSizes(product);
  const { selling, mrp, discountPct } = getProductPricing(product);
  const badgeLabel = getBadgeLabel(product.badge_type);
  const ratingAvg = Number(product.rating_avg) || 0;
  const reviewCount = Number(product.review_count) || 0;

  const totalStock =
    product.variants && product.variants.length > 0
      ? product.variants.reduce((acc, v) => acc + Math.max(0, Number(v.stock_quantity) || 0), 0)
      : Number(product.total_stock) || 1;
  const isOutOfStock = totalStock <= 0;

  const openProduct = () => {
    navigateTo(`/product/${encodeURIComponent(product.design_code)}`);
  };

  return (
    <div
      className="group relative flex flex-col bg-white rounded-xl overflow-hidden border border-[#F3EAEF] hover:border-[#E5C6D3] hover:shadow-xl transition-all duration-300"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Image Frame 3:4 Portrait */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#FFF5F7] cursor-pointer" onClick={openProduct}>
        <img
          src={hovered && secondaryImg !== primaryImg ? secondaryImg : primaryImg}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          style={{ objectPosition: getPortraitObjectPosition(hovered && secondaryImg !== primaryImg ? secondaryImg : primaryImg) }}
        />

        {/* Top-left Gold / Luxury Pill Badge */}
        {badgeLabel && (
          <span
            className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider shadow-sm"
            style={{
              backgroundColor: product.badge_type === 'NEW_ARRIVAL' ? '#2D2D2D' : '#D4AF37',
              color: '#FFFFFF',
            }}
          >
            {badgeLabel}
          </span>
        )}

        {/* Top-right Action Icons (Wishlist + Optional Quick View) */}
        <div
          className="absolute top-3 right-3 z-10 flex flex-col gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            title={isWishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
            aria-label={isWishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm shadow-sm flex items-center justify-center text-[#2D2D2D] hover:text-[#D14175] transition-colors"
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#D14175] text-[#D14175]' : ''}`} />
          </button>

          {onOpenQuickView && (
            <button
              type="button"
              onClick={() => onOpenQuickView(product)}
              title="Quick View"
              aria-label="Quick View"
              className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm shadow-sm flex items-center justify-center text-[#2D2D2D] hover:text-[#D14175] transition-all opacity-0 group-hover:opacity-100"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Out of stock badge */}
        {isOutOfStock && (
          <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
            <span className="px-3 py-1 rounded-full bg-white/95 text-[#2D2D2D] text-xs font-semibold uppercase tracking-wider">
              Made To Order
            </span>
          </div>
        )}

        {/* Hover Slide-Up QUICK ADD SIZE Bar (Missara parity) */}
        <div
          className="absolute inset-x-0 bottom-0 z-10 bg-white/95 backdrop-blur-md border-t border-[#F0E6E9] px-2.5 py-2.5 translate-y-full group-hover:translate-y-0 transition-transform duration-300"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-center gap-1 mb-1.5">
            <ShoppingBag className="w-3 h-3 text-[#D14175]" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#2D2D2D]">
              Quick Add Size
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1">
            {sizes.slice(0, 6).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onQuickAdd(product, sz)}
                className="min-w-[30px] px-2 py-1 rounded-md border border-[#E6D9DE] bg-white hover:bg-[#D14175] hover:text-white hover:border-[#D14175] text-[11px] font-medium text-[#2D2D2D] transition-colors"
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product Details */}
      <div className="p-2.5 sm:p-3.5 flex flex-col flex-1 justify-between cursor-pointer min-w-0" onClick={openProduct}>
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 truncate">
              {product.category_name || 'Designer Couture'}
              {product.fabric ? ` • ${product.fabric}` : ''}
            </span>
            {ratingAvg > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#2D2D2D] shrink-0">
                <Star className="w-3 h-3 fill-[#D4AF37] text-[#D4AF37]" />
                {ratingAvg.toFixed(1)}
                {reviewCount > 0 ? <span className="text-gray-400">({reviewCount})</span> : null}
              </span>
            )}
          </div>

          <h3
            className="text-sm sm:text-[15px] font-medium text-[#2D2D2D] group-hover:text-[#D14175] transition-colors line-clamp-2 leading-snug"
            style={{ fontFamily: 'var(--font-editorial)' }}
          >
            {product.name}
          </h3>
        </div>

        <div className="mt-2.5 pt-2 border-t border-[#FAF3F5] flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-baseline gap-1 sm:gap-1.5 flex-wrap min-w-0">
            <span className="text-xs sm:text-[15px] font-semibold text-[#D14175]">
              {formatCurrencyAmount(selling, currency, config)}
            </span>
            {discountPct > 0 && (
              <>
                <span className="text-[11px] sm:text-xs text-gray-400 line-through">
                  {formatCurrencyAmount(mrp, currency, config)}
                </span>
                <span className="text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 whitespace-nowrap">
                  {discountPct}% OFF
                </span>
              </>
            )}
          </div>

          {/* Mobile quick add fallback button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd(product, sizes[0] || 'M');
            }}
            className="sm:hidden shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full bg-[#FFF5F7] text-[#D14175] text-[11px] font-semibold border border-[#F3DCE4]"
          >
            + Bag
          </button>
        </div>
      </div>
    </div>
  );
};
