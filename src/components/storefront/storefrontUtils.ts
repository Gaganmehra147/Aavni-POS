import type { Product, StoreSettings } from '../../types';
import {
  WORLD_CURRENCIES,
  WORLD_CURRENCY_MAP,
  COUNTRY_TO_CURRENCY,
  isSupportedCurrency,
  getCurrencyMeta,
  getWorldCurrencyRate,
  convertInrAmount,
  formatWorldCurrency,
  type WorldCurrencyInfo
} from './worldCurrencies';

export type CurrencyCode = string;

export {
  WORLD_CURRENCIES,
  WORLD_CURRENCY_MAP,
  COUNTRY_TO_CURRENCY,
  isSupportedCurrency,
  getCurrencyMeta,
  convertInrAmount,
  formatWorldCurrency,
  type WorldCurrencyInfo
};

export const CURRENCY_OPTIONS = WORLD_CURRENCIES.filter((c) => c.popular).map((c) => ({
  code: c.code,
  symbol: c.symbol,
  label: `${c.code} (${c.symbol.trim()})`,
  flag: c.flag
}));

export const CUSTOMER_TOKEN_KEY = 'aavni_customer_token';
export const LOCAL_WISHLIST_KEY = 'aavni_wishlist_ids';
export const LOCAL_BAG_KEY = 'aavni_web_bag';
export const PREFERRED_CURRENCY_KEY = 'aavni_currency';

export function getStoredCurrency(): CurrencyCode {
  try {
    const saved = localStorage.getItem(PREFERRED_CURRENCY_KEY);
    if (saved && isSupportedCurrency(saved)) {
      return saved.toUpperCase();
    }
  } catch {
    // ignore storage errors
  }
  return 'INR';
}

export function setStoredCurrency(currency: CurrencyCode) {
  try {
    if (isSupportedCurrency(currency)) {
      localStorage.setItem(PREFERRED_CURRENCY_KEY, currency.toUpperCase());
    }
  } catch {
    // ignore
  }
}

export function getCurrencyRate(
  currency: CurrencyCode,
  config?: (Partial<StoreSettings> & { currency_rates?: Record<string, number> }) | null
): number {
  return getWorldCurrencyRate(currency, config);
}

export function formatCurrencyAmount(
  amountInr: number,
  currency: CurrencyCode = 'INR',
  config?: (Partial<StoreSettings> & { currency_rates?: Record<string, number> }) | null,
  options?: { exactDecimals?: boolean }
): string {
  return formatWorldCurrency(amountInr, currency, config, options);
}

export function getBadgeLabel(badgeType?: string | null): string | null {
  switch ((badgeType || '').toUpperCase()) {
    case 'BEST_SELLER':
      return 'Best Seller';
    case 'TRENDING':
      return 'Trending';
    case 'NEW_ARRIVAL':
      return 'New Arrival';
    case 'SIGNATURE':
      return 'Signature';
    default:
      return null;
  }
}

export function getProductImages(product: Product): string[] {
  const urls: string[] = [];
  if (Array.isArray(product.gallery_images)) {
    for (const item of product.gallery_images) {
      if (typeof item === 'string' && item.trim() && !urls.includes(item.trim())) {
        urls.push(item.trim());
      }
    }
  }
  if (product.image_url && !urls.includes(product.image_url.trim())) {
    urls.unshift(product.image_url.trim());
  }
  return urls;
}

export function getProductColors(product: Product): string[] {
  const anyP = product as any;
  if (Array.isArray(anyP.colors) && anyP.colors.length > 0) {
    return anyP.colors.filter(Boolean);
  }
  const set = new Set<string>();
  for (const v of product.variants || []) {
    if (v.color) set.add(v.color.trim());
  }
  return Array.from(set);
}

export function getProductAvailableSizes(product: Product): string[] {
  const set = new Set<string>();
  if (product.variants && product.variants.length > 0) {
    for (const v of product.variants) {
      if (v.size && Number(v.stock_quantity) > 0) {
        set.add(v.size.trim());
      }
    }
    if (set.size === 0) {
      for (const v of product.variants) {
        if (v.size) set.add(v.size.trim());
      }
    }
  }
  if (set.size === 0) {
    return ['S', 'M', 'L', 'XL'];
  }
  return Array.from(set);
}

export function getProductPricing(product: Product) {
  const anyP = product as any;
  const firstVar = product.variants?.[0];
  const selling =
    Number(product.online_price) ||
    Number(anyP.min_price) ||
    Number(firstVar?.selling_price) ||
    0;
  const mrp = Number(anyP.max_mrp) || Number(firstVar?.mrp) || selling;
  const discountPct = mrp > selling && mrp > 0 ? Math.round(((mrp - selling) / mrp) * 100) : 0;
  return { selling, mrp, discountPct };
}

export function getCustomerToken(): string | null {
  try {
    return localStorage.getItem(CUSTOMER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setCustomerToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export function navigateTo(path: string) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function getWhatsappUrl(phoneOrNumber: string | undefined | null, text: string): string {
  const raw = (phoneOrNumber || '7441114154').replace(/\D/g, '');
  const withCountry = raw.length === 10 ? `91${raw}` : raw || '917441114154';
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

export function getPortraitObjectPosition(src?: string | null): string {
  if (!src) return 'center top';
  if (src.includes('/banners/hero-')) {
    return '76% top';
  }
  return 'center top';
}
