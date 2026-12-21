import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Menu,
  Search,
  User,
  Heart,
  ShoppingBag,
  X,
  ChevronRight,
  Globe,
  Check,
  Sparkles,
  MessageCircle,
  MapPin,
  Mail,
  Phone,
  Trash2,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import type { Product, StoreSettings } from '../../types';
import { CartDrawer, type WebCartItem } from './CartDrawer';
import { CheckoutModal } from './CheckoutModal';
import { StylistWidget } from './StylistWidget';
import {
  CURRENCY_OPTIONS,
  CurrencyCode,
  LOCAL_BAG_KEY,
  LOCAL_WISHLIST_KEY,
  WORLD_CURRENCIES,
  formatCurrencyAmount,
  getCurrencyMeta,
  getCustomerToken,
  getProductColors,
  getProductImages,
  getProductPricing,
  getStoredCurrency,
  getWhatsappUrl,
  navigateTo,
  setCustomerToken,
  setStoredCurrency,
} from './storefrontUtils';

export interface StorefrontHookResult {
  config: Partial<StoreSettings> | null;
  products: Product[];
  categories: { id: number; name: string }[];
  loading: boolean;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  formatPrice: (inr: number) => string;
  bag: WebCartItem[];
  wishlistIds: number[];
  customerName: string | null;
  appliedCoupon: { code: string; discount_inr: number } | null;
  setAppliedCoupon: (c: { code: string; discount_inr: number } | null) => void;
  isCartOpen: boolean;
  setIsCartOpen: (v: boolean) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (v: boolean) => void;
  authPromptOpen: boolean;
  setAuthPromptOpen: (v: boolean) => void;
  setCustomerName: (name: string | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  orderSuccessNumber: string | null;
  setOrderSuccessNumber: (num: string | null) => void;
  orderEmailSent: boolean;
  addToBag: (product: Product, size: string, qty?: number, openDrawer?: boolean) => void;
  updateBagQty: (variantId: number, delta: number) => void;
  removeBagItem: (variantId: number) => void;
  toggleWishlist: (productId: number) => void;
  handleCheckoutSuccess: (orderNumber: string, emailSent?: boolean) => void;
  trackEvent: (name: string, params?: Record<string, any>) => void;
  refreshStorefront: () => Promise<void>;
}

export function useStorefrontData(): StorefrontHookResult {
  const [config, setConfig] = useState<Partial<StoreSettings> | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [currency, setCurrencyState] = useState<CurrencyCode>(getStoredCurrency);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount_inr: number } | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [orderSuccessNumber, setOrderSuccessNumber] = useState<string | null>(null);
  const [orderEmailSent, setOrderEmailSent] = useState(false);

  const [bag, setBag] = useState<WebCartItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_BAG_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_WISHLIST_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_BAG_KEY, JSON.stringify(bag));
    } catch {
      // ignore
    }
  }, [bag]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  const setCurrency = useCallback((c: CurrencyCode) => {
    setCurrencyState(c);
    setStoredCurrency(c);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const refreshStorefront = useCallback(async () => {
    try {
      const [cfgRes, prodRes] = await Promise.all([
        fetch('/api/storefront/config'),
        fetch('/api/storefront/products'),
      ]);
      if (cfgRes.ok) {
        const cfgJson = await cfgRes.json();
        setConfig(cfgJson.config || null);
      }
      if (prodRes.ok) {
        const prodJson = await prodRes.json();
        setProducts(Array.isArray(prodJson.products) ? prodJson.products : []);
        setCategories(Array.isArray(prodJson.categories) ? prodJson.categories : []);
      }

      const token = getCustomerToken();
      if (token) {
        const meRes = await fetch('/api/customer/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (meRes.ok) {
          const meJson = await meRes.json();
          if (meJson.customer?.name) setCustomerName(meJson.customer.name);
          if (Array.isArray(meJson.wishlistProductIds) && meJson.wishlistProductIds.length > 0) {
            setWishlistIds((prev) => Array.from(new Set([...prev, ...meJson.wishlistProductIds])));
          }
        }
      }
    } catch (err) {
      console.error('Storefront load failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
  }, [refreshStorefront]);

  const formatPrice = useCallback(
    (inr: number) => formatCurrencyAmount(inr, currency, config),
    [currency, config]
  );

  const trackEvent = useCallback((name: string, params?: Record<string, any>) => {
    try {
      const w = window as any;
      if (typeof w.fbq === 'function') {
        w.fbq('track', name, params);
      }
    } catch {
      // ignore tracking errors
    }
  }, []);

  const addToBag = useCallback(
    (product: Product, size: string, qty = 1, openDrawer = false) => {
      const variants = product.variants || [];
      const matchingVariant =
        variants.find((v) => v.size?.toLowerCase() === size.toLowerCase()) ||
        variants[0];

      const variantId = matchingVariant ? matchingVariant.id : product.id;
      const chosenSize = size || matchingVariant?.size || 'M';
      const chosenColor = matchingVariant?.color || getProductColors(product)[0] || 'Signature';
      const maxStock = Math.max(1, Number(matchingVariant?.stock_quantity) || Number(product.total_stock) || 10);
      const { selling } = getProductPricing(product);
      const imgs = getProductImages(product);

      setBag((prev) => {
        const idx = prev.findIndex((i) => i.variant_id === variantId && i.size === chosenSize);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(maxStock, next[idx].quantity + qty),
          };
          return next;
        }
        return [
          ...prev,
          {
            variant_id: variantId,
            product_id: product.id,
            product_name: product.name,
            design_code: product.design_code,
            size: chosenSize,
            color: chosenColor,
            unit_price_inr: selling,
            image: imgs[0] || '/banners/cat-bridal-portrait.jpg',
            max_stock: maxStock,
            quantity: Math.min(maxStock, qty),
          },
        ];
      });

      trackEvent('AddToCart', {
        content_name: product.name,
        content_ids: [product.design_code],
        value: selling,
        currency: 'INR',
      });

      if (openDrawer) {
        setIsCartOpen(true);
      } else {
        showToast(`Added "${product.name}" (Size ${chosenSize}) to your bag`);
      }
    },
    [showToast, trackEvent]
  );

  const updateBagQty = useCallback((variantId: number, delta: number) => {
    setBag((prev) =>
      prev
        .map((item) =>
          item.variant_id === variantId
            ? { ...item, quantity: Math.min(item.max_stock, Math.max(0, item.quantity + delta)) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeBagItem = useCallback((variantId: number) => {
    setBag((prev) => prev.filter((item) => item.variant_id !== variantId));
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      let added = false;
      setWishlistIds((prev) => {
        if (prev.includes(productId)) {
          added = false;
          return prev.filter((id) => id !== productId);
        }
        added = true;
        return [...prev, productId];
      });

      const token = getCustomerToken();
      if (token) {
        try {
          await fetch('/api/customer/wishlist/toggle', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ product_id: productId }),
          });
        } catch {
          // ignore network errors
        }
      } else if (added) {
        try {
          if (!sessionStorage.getItem('aavni_dismissed_auth_prompt')) {
            setAuthPromptOpen(true);
          }
        } catch {
          setAuthPromptOpen(true);
        }
      }
      showToast(added ? 'Saved to your Wishlist' : 'Removed from Wishlist');
    },
    [showToast]
  );

  const handleCheckoutSuccess = useCallback(
    (orderNumber: string, emailSent = false) => {
      setBag([]);
      setAppliedCoupon(null);
      setIsCheckoutOpen(false);
      setIsCartOpen(false);
      setOrderEmailSent(emailSent);
      setOrderSuccessNumber(orderNumber);
      void refreshStorefront();
    },
    [refreshStorefront]
  );

  return {
    config,
    products,
    categories,
    loading,
    currency,
    setCurrency,
    formatPrice,
    bag,
    wishlistIds,
    customerName,
    appliedCoupon,
    setAppliedCoupon,
    isCartOpen,
    setIsCartOpen,
    isCheckoutOpen,
    setIsCheckoutOpen,
    authPromptOpen,
    setAuthPromptOpen,
    setCustomerName,
    toastMessage,
    showToast,
    orderSuccessNumber,
    setOrderSuccessNumber,
    orderEmailSent,
    addToBag,
    updateBagQty,
    removeBagItem,
    toggleWishlist,
    handleCheckoutSuccess,
    trackEvent,
    refreshStorefront,
  };
}

interface StorefrontChromeProps {
  sf: StorefrontHookResult;
  children: React.ReactNode;
}

export const StorefrontChrome: React.FC<StorefrontChromeProps> = ({ sf, children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [currencyDropdownOpen, setCurrencyDropdownOpen] = useState(false);
  const [currencySearch, setCurrencySearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [newsletterInput, setNewsletterInput] = useState('');
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterDone, setNewsletterDone] = useState<string | null>(null);
  const [qsName, setQsName] = useState('');
  const [qsPhone, setQsPhone] = useState('');
  const [qsEmail, setQsEmail] = useState('');
  const [qsCity, setQsCity] = useState('');
  const [qsBusy, setQsBusy] = useState(false);

  const primaryPhone = (sf.config?.phone || '9516332354').replace(/\D/g, '').slice(-10) || '9516332354';
  const whatsapp = (sf.config?.whatsapp_number || '7441114154').replace(/\D/g, '').slice(-10) || '7441114154';
  const contactEmail = sf.config?.email || 'aavni.ethnicwear@gmail.com';
  const brandTagline = sf.config?.tagline || 'Ethnic Wear For Every You';
  const brandName = (sf.config?.brand_name || 'AAVNI').toUpperCase();
  const bagCount = sf.bag.reduce((sum, item) => sum + item.quantity, 0);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sf.products.slice(0, 6);
    return sf.products
      .filter((p) =>
        `${p.name} ${p.design_code} ${p.category_name || ''} ${p.fabric || ''} ${p.occasion || ''} ${getProductColors(p).join(' ')}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 8);
  }, [searchQuery, sf.products]);

  const wishlistedProducts = useMemo(
    () => sf.products.filter((p) => sf.wishlistIds.includes(p.id)),
    [sf.products, sf.wishlistIds]
  );

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterInput.trim()) return;
    setNewsletterBusy(true);
    try {
      const res = await fetch('/api/storefront/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact: newsletterInput.trim(), source: 'footer' }),
      });
      const data = await res.json();
      if (res.ok) {
        setNewsletterDone(data.message || 'Welcome to the Aavni Inner Circle!');
        setNewsletterInput('');
      } else {
        sf.showToast(data.error || 'Could not subscribe right now.');
      }
    } catch {
      sf.showToast('Network error subscribing to updates.');
    } finally {
      setNewsletterBusy(false);
    }
  };

  const anyOverlayOpen =
    menuOpen || searchOpen || wishlistOpen || sf.isCartOpen || sf.isCheckoutOpen || sf.authPromptOpen;

  const handleQuickSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qsPhone.trim() || !qsName.trim()) {
      sf.showToast('Please enter your Name & Mobile Number.');
      return;
    }
    setQsBusy(true);
    try {
      const res = await fetch('/api/customer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: qsName.trim(),
          phone: qsPhone.trim(),
          email: qsEmail.trim() || undefined,
          city: qsCity.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        setCustomerToken(data.token);
        sf.setCustomerName(data.customer?.name || qsName.trim());
        for (const pid of sf.wishlistIds) {
          await fetch('/api/customer/wishlist/toggle', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${data.token}`,
            },
            body: JSON.stringify({ product_id: pid }),
          }).catch(() => {});
        }
        sf.setAuthPromptOpen(false);
        setQsName('');
        setQsPhone('');
        setQsEmail('');
        setQsCity('');
        sf.showToast(
          data.welcomeEmailSent
            ? 'Welcome to the Aavni Family! Check your inbox for your welcome gift ✨'
            : 'Saved to your Aavni Account ✨'
        );
      } else {
        sf.showToast(data.error || 'Could not create account.');
      }
    } catch {
      sf.showToast('Network error creating account.');
    } finally {
      setQsBusy(false);
    }
  };
  const activeCurr = getCurrencyMeta(sf.currency);
  const filteredCurrencies = useMemo(() => {
    const q = currencySearch.trim().toLowerCase();
    if (!q) return WORLD_CURRENCIES;
    return WORLD_CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
    );
  }, [currencySearch]);

  return (
    <div
      className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-white text-[#2D2D2D]"
      style={{ fontFamily: 'var(--font-outfit)' }}
    >
      {/* 1. Missara-style Top Marquee Announcement Strip */}
      <div className="w-full max-w-full min-w-0 bg-[#2D2D2D] text-white text-[10px] sm:text-xs py-2 overflow-hidden border-b border-white/10">
        <div className="animate-aavni-marquee flex items-center gap-12 whitespace-nowrap font-medium tracking-wider uppercase">
          <span>✨ FLAT ₹500 OFF ON PREPAID ORDERS ABOVE ₹5,000 • USE CODE: AAVNI500</span>
          <span>🌍 WORLDWIDE EXPRESS SHIPPING (USA, UK, UAE, CANADA &amp; EUROPE)</span>
          <span>💎 HANDCRAFTED LUXURY PARTYWEAR &amp; BRIDAL COUTURE • FREE STUDIO TRIALS IN JABALPUR</span>
          <span>
            📞 CALL US:{' '}
            <a href={`tel:+91${primaryPhone}`} className="underline hover:text-[#F5D77F]">
              +91 {primaryPhone}
            </a>{' '}
            /{' '}
            <a href={`tel:+91${whatsapp}`} className="underline hover:text-[#F5D77F]">
              +91 {whatsapp}
            </a>
          </span>
          <span>
            ✉️{' '}
            <a href={`mailto:${contactEmail}`} className="underline hover:text-[#F5D77F]">
              {contactEmail}
            </a>
          </span>
          <span>✨ FLAT ₹500 OFF ON PREPAID ORDERS ABOVE ₹5,000 • USE CODE: AAVNI500</span>
          <span>🌍 WORLDWIDE EXPRESS SHIPPING (USA, UK, UAE, CANADA &amp; EUROPE)</span>
        </div>
      </div>

      {/* 2. Sticky Glass Header (Menu | Search | Centered AAVNI Crest | Currency | Account | Wishlist | Bag) */}
      <header className="sticky top-0 z-30 w-full max-w-full bg-white/95 backdrop-blur-md border-b border-[#F2E9ED] transition-shadow">
        <div className="w-full max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-20 flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          {/* Left Navigation Controls */}
          <div className="flex items-center gap-1.5 sm:gap-5 sm:flex-1 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] hover:text-[#D14175] transition-colors p-1 sm:py-1.5"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
              <span className="hidden md:inline">Menu</span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] hover:text-[#D14175] transition-colors p-1 sm:py-1.5"
              aria-label="Search collection"
            >
              <Search className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden md:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('/shop')}
              className="hidden lg:inline-flex text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] hover:text-[#D14175] transition-colors"
            >
              Shop All
            </button>
          </div>

          {/* Centered Stacked Editorial Brand Logo */}
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="flex flex-col items-center justify-center text-center group min-w-0 shrink px-1"
          >
            <span
              className="text-lg sm:text-3xl font-bold tracking-[0.12em] sm:tracking-[0.18em] text-[#2D2D2D] group-hover:text-[#D14175] transition-colors leading-none"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              {brandName.split(' ')[0]}.
            </span>
            <span className="text-[7px] sm:text-[10px] tracking-[0.12em] sm:tracking-[0.26em] uppercase text-[#D14175] font-semibold mt-0.5 sm:mt-1 truncate max-w-[125px] sm:max-w-none">
              {brandTagline}
            </span>
          </button>

          {/* Right Utilities: Currency | Account | Wishlist | Bag */}
          <div className="flex items-center justify-end gap-1 sm:gap-4 sm:flex-1 shrink-0">
            {/* Multi-Currency Selector (All World Currencies) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setCurrencyDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full border border-[#EAE0E4] bg-[#FCF9F6] hover:border-[#D14175] text-[10px] sm:text-[11px] font-semibold text-[#2D2D2D] transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Select currency"
              >
                <Globe className="hidden sm:inline w-3.5 h-3.5 text-[#D14175]" />
                <span>{activeCurr.flag}</span>
                <span>{activeCurr.code}</span>
              </button>

              {currencyDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setCurrencyDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-1rem))] bg-white border border-[#EFE4E8] rounded-2xl shadow-2xl p-2.5 z-20 space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={currencySearch}
                        onChange={(e) => setCurrencySearch(e.target.value)}
                        placeholder="Search country / currency (e.g. Canada, CAD)"
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#FCF9F6] border border-[#EAE0E4] rounded-lg focus:outline-none focus:border-[#D14175]"
                        autoFocus
                      />
                    </div>
                    {!currencySearch.trim() && (
                      <div className="flex flex-wrap gap-1">
                        {CURRENCY_OPTIONS.slice(0, 8).map((opt) => (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => {
                              sf.setCurrency(opt.code);
                              setCurrencyDropdownOpen(false);
                              setCurrencySearch('');
                            }}
                            className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                              sf.currency === opt.code
                                ? 'bg-[#D14175] text-white border-[#D14175]'
                                : 'bg-[#FCF9F6] text-[#2D2D2D] border-[#EFE4E8] hover:border-[#D14175]'
                            }`}
                          >
                            {opt.flag} {opt.code}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="max-h-56 overflow-y-auto divide-y divide-[#F7F1F3]">
                      {filteredCurrencies.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => {
                            sf.setCurrency(opt.code);
                            setCurrencyDropdownOpen(false);
                            setCurrencySearch('');
                          }}
                          className={`w-full px-2.5 py-2 text-left text-xs flex items-center justify-between hover:bg-[#FFF5F7] rounded-lg transition-colors cursor-pointer ${
                            sf.currency === opt.code ? 'text-[#D14175] font-semibold bg-[#FFF5F7]/70' : 'text-[#2D2D2D]'
                          }`}
                        >
                          <span className="truncate pr-2">
                            {opt.flag} <strong>{opt.code}</strong> · {opt.country}
                          </span>
                          <span className="text-[11px] text-gray-500 shrink-0 flex items-center gap-1">
                            <span>{opt.symbol.trim()}</span>
                            {sf.currency === opt.code && <Check className="w-3.5 h-3.5 text-[#D14175]" />}
                          </span>
                        </button>
                      ))}
                      {filteredCurrencies.length === 0 && (
                        <p className="text-[11px] text-gray-400 text-center py-3">No currency matched "{currencySearch}"</p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Customer Account */}
            <button
              type="button"
              onClick={() => navigateTo('/account')}
              title={sf.customerName ? `Account (${sf.customerName})` : 'My Account & Orders'}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D2D2D] hover:text-[#D14175] transition-colors p-1 sm:p-1.5"
            >
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden xl:inline max-w-[85px] truncate">
                {sf.customerName ? sf.customerName.split(' ')[0] : 'Account'}
              </span>
            </button>

            {/* Wishlist Drawer Trigger */}
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              className="relative p-1 sm:p-1.5 text-[#2D2D2D] hover:text-[#D14175] transition-colors"
              aria-label="Open Wishlist"
            >
              <Heart className={`w-4 h-4 sm:w-5 sm:h-5 ${sf.wishlistIds.length > 0 ? 'text-[#D14175]' : ''}`} />
              {sf.wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D14175] text-white text-[9px] font-bold flex items-center justify-center">
                  {sf.wishlistIds.length}
                </span>
              )}
            </button>

            {/* Shopping Bag Drawer Trigger */}
            <button
              type="button"
              onClick={() => sf.setIsCartOpen(true)}
              className="relative inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full bg-[#FFF5F7] hover:bg-[#D14175] text-[#2D2D2D] hover:text-white border border-[#F3DCE4] transition-colors shrink-0 whitespace-nowrap"
              aria-label="Open Shopping Bag"
            >
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="text-xs font-semibold hidden sm:inline">Bag</span>
              <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-[#D14175] text-white text-[10px] font-bold flex items-center justify-center">
                {bagCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 w-full">{children}</main>

      {/* 3. Dark Charcoal Luxury Footer (Missara 4-Column + Newsletter) */}
      <footer className="bg-[#2D2D2D] text-white pt-14 pb-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          {/* Col 1: Brand Story */}
          <div>
            <p
              className="text-2xl font-bold tracking-[0.18em] text-white"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              {brandName.split(' ')[0]}.
            </p>
            <p className="text-[11px] uppercase tracking-[0.25em] text-[#D4AF37] mt-1">
              {brandTagline} • Est. Jabalpur
            </p>
            <p className="text-sm text-white/70 mt-4 leading-relaxed">
              Handcrafted bridal lehengas, embroidered anarkalis, cocktail gowns, and heritage sarees — curated for
              modern celebrations across India &amp; worldwide.
            </p>
            <div className="mt-4 space-y-2 text-xs text-white/75">
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#D14175] shrink-0 mt-0.5" />
                <a
                  href={sf.config?.google_maps_url || 'https://maps.app.goo.gl/qKH6fthpK8MaMdXZ6'}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white underline"
                  title="Open Showroom Location in Google Maps"
                >
                  {sf.config?.address || '1673, Sadashiv Niwas, Near Khatushyam Mandir, Gorakhpur Road, Jabalpur, Madhya Pradesh - 482001'}
                </a>
              </p>
              <p className="flex items-center gap-2 flex-wrap">
                <Phone className="w-4 h-4 text-[#D14175] shrink-0" />
                <span>Call:</span>
                <a href={`tel:+91${primaryPhone}`} className="hover:text-white underline font-medium">
                  +91 {primaryPhone}
                </a>
                <span>,</span>
                <a href={`tel:+91${whatsapp}`} className="hover:text-white underline font-medium">
                  +91 {whatsapp}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                <a href={getWhatsappUrl(whatsapp, 'Hi Aavni Studio!')} target="_blank" rel="noreferrer" className="hover:text-white underline">
                  WhatsApp Concierge: +91 {whatsapp}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <a href={`mailto:${contactEmail}`} className="hover:text-white underline break-all">
                  {contactEmail}
                </a>
              </p>
            </div>
          </div>

          {/* Col 2: Shop Collections */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4AF37] mb-4">
              Shop Collections
            </h4>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li>
                <button type="button" onClick={() => navigateTo('/shop')} className="hover:text-white transition-colors">
                  All Couture Pieces
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('/shop?badge=BEST_SELLER')}
                  className="hover:text-white transition-colors"
                >
                  Best Sellers
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('/shop?badge=NEW_ARRIVAL')}
                  className="hover:text-white transition-colors"
                >
                  New Arrivals
                </button>
              </li>
              {sf.categories.slice(0, 4).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => navigateTo(`/shop?category=${encodeURIComponent(cat.name)}`)}
                    className="hover:text-white transition-colors"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Client Care & Policies */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4AF37] mb-4">
              Client Care
            </h4>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li>
                <button type="button" onClick={() => navigateTo('/account')} className="hover:text-white transition-colors">
                  My Account &amp; Measurements
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigateTo('/track-order')} className="hover:text-white transition-colors">
                  Track Your Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigateTo('/policies')} className="hover:text-white transition-colors">
                  Worldwide Shipping &amp; Customs
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigateTo('/policies')} className="hover:text-white transition-colors">
                  Returns, Exchanges &amp; Alterations
                </button>
              </li>
              <li>
                <a
                  href={getWhatsappUrl(whatsapp, 'Hi! I want to book a Live WhatsApp Video Trial.')}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Book Live Video Call Trial
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Join the Aavni Inner Circle (Newsletter) */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4AF37] mb-4">
              Join The Aavni Inner Circle
            </h4>
            <p className="text-xs text-white/70 leading-relaxed mb-4">
              Receive private invitations to new bridal drops, trunk shows, and exclusive subscriber privileges.
            </p>
            <form onSubmit={handleSubscribe} className="space-y-2.5">
              <input
                type="text"
                value={newsletterInput}
                onChange={(e) => setNewsletterInput(e.target.value)}
                placeholder="Email or WhatsApp number..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#D14175]"
              />
              <button
                type="submit"
                disabled={newsletterBusy}
                className="w-full py-2.5 rounded-lg bg-[#D14175] hover:bg-[#B83263] text-white text-xs font-semibold uppercase tracking-widest transition-colors disabled:opacity-60"
              >
                {newsletterBusy ? 'Joining...' : 'Subscribe Now'}
              </button>
            </form>
            {newsletterDone && (
              <p className="mt-2.5 text-xs text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {newsletterDone}
              </p>
            )}
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/55">
          <p>© {new Date().getFullYear()} {sf.config?.brand_name || 'Aavni Ethnicwear'}. All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span>Razorpay Secured</span>
            <span>•</span>
            <span>DHL / FedEx International</span>
            <span>•</span>
            <span>Shiprocket Domestic</span>
          </p>
        </div>
      </footer>

      {/* Left Slide-Out Menu Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMenuOpen(false)} />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-[#F0E6E9] flex items-center justify-between bg-[#FFF5F7]">
              <div>
                <p
                  className="text-xl font-bold tracking-[0.15em] text-[#2D2D2D]"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  {brandName.split(' ')[0]}.
                </p>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#D14175]">Couture Directory</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-2 rounded-full hover:bg-white text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Shop</p>
                <div className="space-y-1">
                  {[
                    { label: 'Home Showcase', path: '/' },
                    { label: 'Shop All Couture', path: '/shop' },
                    { label: 'Bridal Lehengas', path: '/shop?occasion=Bridal' },
                    { label: 'Party Wear', path: '/shop?occasion=Party' },
                    { label: 'Casual Wear', path: '/shop?occasion=Casual' },
                    { label: 'Office Wear', path: '/shop?occasion=Office' },
                    { label: 'Handwork & Mirror Work Velvet', path: '/shop?fabric=Velvet&pattern=Mirror%20Work' },
                    { label: 'Kaftaan', path: '/shop?category=Kaftaan' },
                    { label: 'Co-ord Sets', path: '/shop?category=Co-ord%20Sets' },
                    { label: 'Sarees', path: '/shop?category=Sarees' },
                    { label: 'Best Sellers', path: '/shop?badge=BEST_SELLER' },
                    { label: 'New Arrivals', path: '/shop?badge=NEW_ARRIVAL' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigateTo(item.path);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-[#2D2D2D] hover:bg-[#FFF5F7] hover:text-[#D14175] transition-colors"
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                  ))}
                </div>
              </div>

              {sf.categories.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">
                    By Category
                  </p>
                  <div className="space-y-1">
                    {sf.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          navigateTo(`/shop?category=${encodeURIComponent(cat.name)}`);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-[#FFF5F7] hover:text-[#D14175] transition-colors"
                      >
                        <span>{cat.name}</span>
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">
                  Client Services
                </p>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigateTo('/account');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-[#FFF5F7]"
                  >
                    <span>My Account &amp; Saved Fit</span>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigateTo('/track-order');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-[#FFF5F7]"
                  >
                    <span>Track Order</span>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigateTo('/policies');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-[#FFF5F7]"
                  >
                    <span>Shipping &amp; Return Policies</span>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#F0E6E9] bg-[#FCF9F6] space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[#2D2D2D]">
                <a
                  href={`tel:+91${primaryPhone}`}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white border border-[#E6D9DE] hover:border-[#D14175] font-semibold"
                >
                  <Phone className="w-3.5 h-3.5 text-[#D14175]" />
                  <span>{primaryPhone}</span>
                </a>
                <a
                  href={`tel:+91${whatsapp}`}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white border border-[#E6D9DE] hover:border-[#D14175] font-semibold"
                >
                  <Phone className="w-3.5 h-3.5 text-[#D14175]" />
                  <span>{whatsapp}</span>
                </a>
              </div>
              <a
                href={`mailto:${contactEmail}`}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white border border-[#E6D9DE] hover:border-[#D14175] text-xs font-medium text-[#2D2D2D]"
              >
                <Mail className="w-3.5 h-3.5 text-[#D14175]" />
                <span>{contactEmail}</span>
              </a>
              <a
                href={getWhatsappUrl(whatsapp, 'Hi Aavni! I need help selecting an outfit.')}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#25D366] text-white text-xs font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp ({whatsapp})
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Top Autocomplete Search Overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex flex-col">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setSearchOpen(false)} />
          <div className="relative z-10 bg-white w-full border-b border-[#EFE4E8] shadow-2xl">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5">
              <div className="flex items-center gap-3 border-b-2 border-[#2D2D2D] pb-2">
                <Search className="w-5 h-5 text-[#D14175]" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      setSearchOpen(false);
                      navigateTo(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
                    }
                  }}
                  placeholder="Search Bridal Lehenga, Velvet Anarkali, Silk, Sangeet, AVN-WEB-01..."
                  className="flex-1 text-base sm:text-lg bg-transparent focus:outline-none text-[#2D2D2D] placeholder:text-gray-400"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="p-1.5 rounded-full hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">
                    {searchQuery.trim() ? `Matches (${searchMatches.length})` : 'Popular Creations'}
                  </p>
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigateTo(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
                      }}
                      className="text-xs font-semibold text-[#D14175] hover:underline flex items-center gap-1"
                    >
                      View all results <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto">
                  {searchMatches.map((item) => {
                    const { selling } = getProductPricing(item);
                    const imgs = getProductImages(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigateTo(`/product/${encodeURIComponent(item.design_code)}`);
                        }}
                        className="flex items-center gap-3 p-2.5 rounded-xl border border-[#F3EAEF] hover:border-[#D14175] hover:bg-[#FFF5F7]/50 text-left transition-colors"
                      >
                        <img
                          src={imgs[0] || '/banners/cat-bridal-portrait.jpg'}
                          alt={item.name}
                          className="w-14 h-16 rounded-lg object-cover object-top bg-[#FFF5F7] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#2D2D2D] truncate" style={{ fontFamily: 'var(--font-editorial)' }}>
                            {item.name}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {item.category_name || 'Couture'} {item.fabric ? `• ${item.fabric}` : ''}
                          </p>
                          <p className="text-xs font-semibold text-[#D14175] mt-0.5">
                            {sf.formatPrice(selling)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {searchMatches.length === 0 && (
                    <p className="text-sm text-gray-500 py-4 col-span-2 text-center">
                      No matching pieces found for &ldquo;{searchQuery}&rdquo;.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Right Slide-Out Wishlist Drawer */}
      {wishlistOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/45 backdrop-blur-xs" onClick={() => setWishlistOpen(false)} />
          <div className="relative z-10 w-96 max-w-[92vw] bg-white h-full shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-[#F0E6E9] flex items-center justify-between bg-[#FFF5F7]">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-[#D14175] fill-[#D14175]" />
                <h3 className="text-lg font-semibold text-[#2D2D2D]" style={{ fontFamily: 'var(--font-editorial)' }}>
                  Saved Wishlist ({wishlistedProducts.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWishlistOpen(false)}
                className="p-1.5 rounded-full hover:bg-white text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {wishlistedProducts.length === 0 ? (
                <div className="text-center py-16 px-4">
                  <Heart className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-[#2D2D2D]">Your wishlist is empty</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Tap the heart icon on any lehenga, anarkali, or saree to curate your wardrobe.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setWishlistOpen(false);
                      navigateTo('/shop');
                    }}
                    className="mt-5 px-5 py-2.5 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-wider"
                  >
                    Explore Couture
                  </button>
                </div>
              ) : (
                wishlistedProducts.map((p) => {
                  const imgs = getProductImages(p);
                  const { selling } = getProductPricing(p);
                  return (
                    <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-[#F0E6E9] bg-[#FCF9F6]">
                      <img
                        src={imgs[0] || '/banners/cat-bridal-portrait.jpg'}
                        alt={p.name}
                        onClick={() => {
                          setWishlistOpen(false);
                          navigateTo(`/product/${encodeURIComponent(p.design_code)}`);
                        }}
                        className="w-16 h-20 rounded-lg object-cover object-top cursor-pointer shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => {
                            setWishlistOpen(false);
                            navigateTo(`/product/${encodeURIComponent(p.design_code)}`);
                          }}
                          className="text-sm font-medium text-[#2D2D2D] hover:text-[#D14175] text-left line-clamp-1"
                          style={{ fontFamily: 'var(--font-editorial)' }}
                        >
                          {p.name}
                        </button>
                        <p className="text-xs font-semibold text-[#D14175] mt-0.5">{sf.formatPrice(selling)}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <button
                            type="button"
                            onClick={() => {
                              sf.addToBag(p, p.variants?.[0]?.size || 'M', 1, true);
                              setWishlistOpen(false);
                            }}
                            className="px-3 py-1 rounded-full bg-[#2D2D2D] hover:bg-[#D14175] text-white text-[11px] font-semibold transition-colors"
                          >
                            Move to Bag
                          </button>
                          <button
                            type="button"
                            onClick={() => sf.toggleWishlist(p.id)}
                            className="p-1 text-gray-400 hover:text-rose-600"
                            title="Remove"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Existing Shopping Bag Drawer */}
      <CartDrawer
        isOpen={sf.isCartOpen}
        items={sf.bag}
        currencyCode={sf.currency}
        formatPrice={sf.formatPrice}
        whatsappNumber={whatsapp}
        appliedCoupon={sf.appliedCoupon}
        onApplyCoupon={sf.setAppliedCoupon}
        onUpdateQty={sf.updateBagQty}
        onRemoveItem={sf.removeBagItem}
        onClose={() => sf.setIsCartOpen(false)}
        onProceedCheckout={() => {
          sf.setIsCartOpen(false);
          sf.setIsCheckoutOpen(true);
        }}
        onTrackEvent={sf.trackEvent}
      />

      {/* Existing Checkout Modal */}
      {sf.isCheckoutOpen && (
        <CheckoutModal
          items={sf.bag}
          config={sf.config}
          currencyCode={sf.currency}
          formatPrice={sf.formatPrice}
          onCurrencyChange={sf.setCurrency}
          appliedCoupon={sf.appliedCoupon}
          onClose={() => sf.setIsCheckoutOpen(false)}
          onSuccessOrder={sf.handleCheckoutSuccess}
          onTrackEvent={sf.trackEvent}
        />
      )}

      {/* Quick Join Aavni Family / Save Wishlist Modal */}
      {sf.authPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-[#F0E6E9] relative">
            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.setItem('aavni_dismissed_auth_prompt', '1');
                } catch {
                  // ignore
                }
                sf.setAuthPromptOpen(false);
              }}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-gray-100 text-gray-500"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <div className="w-11 h-11 rounded-full bg-[#FFF5F7] text-[#D14175] flex items-center justify-center mx-auto mb-2.5">
                <Heart className="w-5 h-5 fill-[#D14175]" />
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#D14175]">
                Save Your Wishlist &amp; Get ₹500 Off
              </p>
              <h3 className="text-2xl font-semibold text-[#2D2D2D] mt-1" style={{ fontFamily: 'var(--font-editorial)' }}>
                Join The Aavni Family
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Create your ID in 10 seconds to save your favorite pieces, receive a welcome mail, &amp; get festive offers.
              </p>
            </div>

            <form onSubmit={handleQuickSignup} className="space-y-3 text-sm">
              <input
                type="text"
                required
                value={qsName}
                onChange={(e) => setQsName(e.target.value)}
                placeholder="Full Name *"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] focus:outline-none focus:border-[#D14175]"
              />
              <input
                type="tel"
                required
                value={qsPhone}
                onChange={(e) => setQsPhone(e.target.value)}
                placeholder="Mobile / WhatsApp Number *"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] focus:outline-none focus:border-[#D14175]"
              />
              <input
                type="email"
                required
                value={qsEmail}
                onChange={(e) => setQsEmail(e.target.value)}
                placeholder="Email Address (for Welcome Mail &amp; Tracking) *"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] focus:outline-none focus:border-[#D14175]"
              />
              <input
                type="text"
                value={qsCity}
                onChange={(e) => setQsCity(e.target.value)}
                placeholder="City (e.g. Jabalpur, Mumbai, London)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] focus:outline-none focus:border-[#D14175]"
              />
              <button
                type="submit"
                disabled={qsBusy}
                className="w-full py-3 rounded-full bg-[#D14175] hover:bg-[#B83263] text-white text-xs font-semibold uppercase tracking-[0.18em] shadow-md transition-colors disabled:opacity-60"
              >
                {qsBusy ? 'Creating Your ID...' : 'Save Wishlist & Join Aavni'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.setItem('aavni_dismissed_auth_prompt', '1');
                } catch {
                  // ignore
                }
                sf.setAuthPromptOpen(false);
              }}
              className="mt-3 w-full text-center text-xs text-gray-400 hover:text-gray-600"
            >
              Continue as Guest
            </button>
          </div>
        </div>
      )}

      {/* Order Placed Confirmation Modal */}
      {sf.orderSuccessNumber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center shadow-2xl border border-[#F0E6E9]">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-7 h-7" />
            </div>
            <h3 className="text-2xl font-semibold text-[#2D2D2D]" style={{ fontFamily: 'var(--font-editorial)' }}>
              Order Confirmed!
            </h3>
            <p className="text-sm text-gray-600 mt-2">
              Thank you for shopping with Aavni Couture. Your order reference is:
            </p>
            <p className="text-lg font-bold text-[#D14175] mt-2 tracking-wider">{sf.orderSuccessNumber}</p>
            {sf.orderEmailSent && (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 mt-3">
                Order confirmation email has been sent to your inbox!
              </p>
            )}
            <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const ord = sf.orderSuccessNumber;
                  sf.setOrderSuccessNumber(null);
                  navigateTo(`/track-order?order=${encodeURIComponent(ord || '')}`);
                }}
                className="px-5 py-2.5 rounded-full bg-[#2D2D2D] text-white text-xs font-semibold uppercase tracking-wider"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => {
                  sf.setOrderSuccessNumber(null);
                  navigateTo('/account');
                }}
                className="px-5 py-2.5 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-wider"
              >
                View My Orders
              </button>
              <button
                type="button"
                onClick={() => sf.setOrderSuccessNumber(null)}
                className="px-5 py-2.5 rounded-full border border-gray-300 text-gray-700 text-xs font-semibold uppercase tracking-wider"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-center Missara Toast Notification */}
      {sf.toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#2D2D2D] text-white text-xs sm:text-sm font-medium shadow-2xl flex items-center gap-2 border border-white/15 animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>{sf.toastMessage}</span>
        </div>
      )}

      {/* Floating WhatsApp + Couture Stylist + Call Dock (hidden when drawers are open) */}
      <StylistWidget
        products={sf.products}
        config={sf.config}
        currency={sf.currency}
        whatsappNumber={whatsapp}
        phone={sf.config?.phone}
        hideFloating={anyOverlayOpen}
      />
    </div>
  );
};
