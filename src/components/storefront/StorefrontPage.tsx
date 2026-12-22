import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Globe,
  Scissors,
  Video,
  ShieldCheck,
  Star,
  Quote,
  ArrowRight,
  Award,
} from 'lucide-react';
import { StorefrontChrome, useStorefrontData } from './StorefrontChrome';
import { MissaraProductCard } from './MissaraProductCard';
import { getPortraitObjectPosition, getWhatsappUrl, navigateTo } from './storefrontUtils';
import { usePageSeo } from './seoMeta';

const HERO_SLIDES = [
  {
    id: 'bridal',
    eyebrow: 'Royal Wedding & Sangeet Edit',
    title: 'Handcrafted Bridal & Party Couture',
    subtitle:
      'Heirloom zardozi lehengas, velvet silhouettes & designer ensembles starting ₹4,999 — tailored to your exact measurements.',
    ctaPrimary: 'Shop Bridal Lehengas',
    ctaPrimaryLink: '/shop?occasion=Bridal',
    ctaSecondary: 'Book Video Trial',
    image: '/banners/hero-lehenga.jpg',
    objectPos: '74% top',
  },
  {
    id: 'anarkali',
    eyebrow: 'Festive Luxury • Ready & Made-To-Order',
    title: 'Regal Anarkalis & Flowing Silhouettes',
    subtitle:
      'Effortless grace crafted in pure georgette, tissue & silk with intricate hand-embroidery for mehendi & reception nights.',
    ctaPrimary: 'Explore Anarkalis',
    ctaPrimaryLink: '/shop?category=Anarkali',
    ctaSecondary: 'Chat With Stylist',
    image: '/banners/hero-anarkali.jpg',
    objectPos: '72% top',
  },
  {
    id: 'saree',
    eyebrow: 'Worldwide Express Shipping',
    title: 'Heritage Drapes, Modern Glamour',
    subtitle:
      'Delivered to USA, UK, UAE, Canada & 25+ countries via DHL Express with custom blouse tailoring.',
    ctaPrimary: 'Shop Sarees & Gowns',
    ctaPrimaryLink: '/shop?category=Saree',
    ctaSecondary: 'Book Video Trial',
    image: '/banners/hero-saree.jpg',
    objectPos: '74% top',
  },
  {
    id: 'new',
    eyebrow: 'New Season Drop • 2026',
    title: 'The Cocktail & Reception Atelier',
    subtitle:
      'Statement sequins, mirrorwork & champagne golds designed to command every celebration room.',
    ctaPrimary: 'View New Arrivals',
    ctaPrimaryLink: '/shop?badge=NEW_ARRIVAL',
    ctaSecondary: 'Shop All Couture',
    image: '/banners/hero-lehenga.jpg',
    objectPos: '70% top',
  },
  {
    id: 'bestsellers',
    eyebrow: 'Most Loved Worldwide',
    title: 'Signature Bestsellers by Aavni',
    subtitle:
      'Discover our highest-rated bridal and partywear pieces chosen by brides & bridesmaids across the globe.',
    ctaPrimary: 'Shop Best Sellers',
    ctaPrimaryLink: '/shop?badge=BEST_SELLER',
    ctaSecondary: 'Explore Lookbook',
    image: '/banners/hero-anarkali.jpg',
    objectPos: '74% top',
  },
];

const CURATED_TABS = [
  { key: 'BEST_SELLER', label: 'Best Sellers' },
  { key: 'TRENDING', label: 'Trending Now' },
  { key: 'NEW_ARRIVAL', label: 'New Arrivals' },
  { key: 'ALL', label: 'All Couture' },
] as const;

const TESTIMONIALS = [
  {
    name: 'Ananya Sharma',
    location: 'London, United Kingdom',
    outfit: 'Crimson Bridal Zardozi Lehenga',
    quote:
      'Booked a WhatsApp video trial from London and my bridal lehenga arrived in 9 days via DHL with spotless blouse fitting. Truly boutique-level craftsmanship!',
  },
  {
    name: 'Meera & Kavya Patel',
    location: 'New Jersey, USA',
    outfit: 'Royal Velvet Anarkali & Sangeet Set',
    quote:
      'Ordered three matching bridesmaid outfits for my sister’s sangeet. Aavni customized every sleeve length and waist measurement without a single alteration needed here.',
  },
  {
    name: 'Riya Deshmukh',
    location: 'Mumbai, India',
    outfit: 'Champagne Tissue Reception Gown',
    quote:
      'The zari shimmer in person looks ten times richer than photos. Loved being able to pay ₹2,000 booking advance first and balance on delivery.',
  },
  {
    name: 'Sana Khan',
    location: 'Dubai, UAE',
    outfit: 'Midnight Silk Sequined Saree',
    quote:
      'Seamless multi-currency checkout in AED, crisp stitching, and super responsive stylist support on WhatsApp.',
  },
];

const CATEGORY_SHOWCASE = [
  {
    title: 'Bridal Lehengas',
    subtitle: 'Hand-Embroidered Heritage',
    image: '/banners/cat-bridal-portrait.jpg',
    filterLink: '/shop?occasion=Bridal',
  },
  {
    title: 'Party Wear',
    subtitle: 'Evening Glamour & Gowns',
    image: '/banners/cat-partywear.jpg',
    filterLink: '/shop?occasion=Party',
  },
  {
    title: 'Handwork & Mirror Work Velvet',
    subtitle: 'Rich Velvet & Artisanal Craft',
    image: '/banners/cat-velvet.jpg',
    filterLink: '/shop?fabric=Velvet&pattern=Mirror%20Work',
  },
  {
    title: 'Kaftaan',
    subtitle: 'Flowing Festive Luxury',
    image: '/banners/cat-kaftaan.jpg',
    filterLink: '/shop?category=Kaftaan',
  },
  {
    title: 'Co-ord Sets',
    subtitle: 'Modern Tailored Ethnic',
    image: '/banners/cat-coords.jpg',
    filterLink: '/shop?category=Co-ord%20Sets',
  },
  {
    title: 'Sarees',
    subtitle: 'Banarasi Silk & Handloom',
    image: '/banners/cat-saree-portrait.jpg',
    filterLink: '/shop?category=Sarees',
  },
  {
    title: 'Casual & Office Wear',
    subtitle: 'Effortless Daily Elegance',
    image: '/banners/cat-casual-office.jpg',
    filterLink: '/shop?occasion=Office%20Wear',
  },
  {
    title: 'Designer Anarkalis',
    subtitle: 'Floor-Length Royal Grace',
    image: '/banners/cat-anarkali-portrait.jpg',
    filterLink: '/shop?category=Anarkali',
  },
];

const QUICK_STYLE_PILLS = [
  { label: 'Party Wear', link: '/shop?occasion=Party' },
  { label: 'Casual Wear', link: '/shop?occasion=Casual' },
  { label: 'Office Wear', link: '/shop?occasion=Office' },
  { label: 'Handwork Collection', link: '/shop?pattern=Handwork' },
  { label: 'Mirror Work Velvet', link: '/shop?fabric=Velvet&pattern=Mirror%20Work' },
  { label: 'Kaftaan', link: '/shop?category=Kaftaan' },
  { label: 'Co-ord Sets', link: '/shop?category=Co-ord%20Sets' },
  { label: 'Sarees', link: '/shop?category=Sarees' },
];

export const StorefrontPage: React.FC = () => {
  const sf = useStorefrontData();
  usePageSeo({
    title: 'AAVNI ETHNICWEAR — Luxury Bridal & Partywear Couture | Jabalpur & Worldwide',
    description:
      'Shop handcrafted bridal lehengas, partywear gowns, velvet mirrorwork outfits, kaftaans, co-ord sets & Banarasi sarees starting ₹4,999. Express delivery across India, Canada, USA, UK & UAE.',
    canonicalPath: '/',
    ogImage: sf.config?.hero_banner_url || '/banners/hero-lehenga.jpg',
  });
  const [heroIdx, setHeroIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<(typeof CURATED_TABS)[number]['key']>('BEST_SELLER');
  const [testimonialIdx, setTestimonialIdx] = useState(0);

  const slides = useMemo(() => {
    if (sf.config?.hero_banner_url && sf.config.hero_banner_url.trim()) {
      const customFirst = {
        ...HERO_SLIDES[0],
        title: sf.config.hero_title || HERO_SLIDES[0].title,
        subtitle: sf.config.hero_subtitle || HERO_SLIDES[0].subtitle,
        image: sf.config.hero_banner_url,
      };
      return [customFirst, ...HERO_SLIDES.slice(1)];
    }
    return HERO_SLIDES;
  }, [sf.config]);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const tabProducts = useMemo(() => {
    if (activeTab === 'ALL') return sf.products.slice(0, 8);
    const exact = sf.products.filter((p) => (p.badge_type || '').toUpperCase() === activeTab);
    if (exact.length > 0) return exact.slice(0, 8);
    // Graceful fallback if store hasn't tagged all 3 tabs yet
    return sf.products.slice(0, 8);
  }, [sf.products, activeTab]);

  const activeSlide = slides[heroIdx] || slides[0];
  const whatsapp = sf.config?.whatsapp_number || '7441114154';

  const lookbookTiles = useMemo(() => {
    const prodTiles = sf.products.slice(0, 6).map((p) => ({
      title: p.name,
      tag: p.occasion || p.category_name || 'Couture',
      image: p.image_url || '/banners/cat-bridal-portrait.jpg',
      link: `/product/${encodeURIComponent(p.design_code)}`,
    }));
    const defaults = [
      { title: 'Crimson Bridal Edit', tag: 'Bridal', image: '/banners/cat-bridal-portrait.jpg', link: '/shop?occasion=Bridal' },
      { title: 'Emerald Anarkali Muse', tag: 'Anarkali', image: '/banners/cat-anarkali-portrait.jpg', link: '/shop?category=Anarkali' },
      { title: 'Banarasi Silk Drape', tag: 'Sarees', image: '/banners/cat-saree-portrait.jpg', link: '/shop?category=Sarees' },
      { title: 'Mirrorwork Velvet', tag: 'Velvet', image: '/banners/cat-velvet.jpg', link: '/shop?fabric=Velvet&pattern=Mirror%20Work' },
      { title: 'Ivory Zari Kaftaan', tag: 'Kaftaan', image: '/banners/cat-kaftaan.jpg', link: '/shop?category=Kaftaan' },
      { title: 'Champagne Co-ord Set', tag: 'Co-ord Sets', image: '/banners/cat-coords.jpg', link: '/shop?category=Co-ord%20Sets' },
    ];
    while (prodTiles.length < 6) {
      prodTiles.push(defaults[prodTiles.length]);
    }
    return prodTiles.slice(0, 6);
  }, [sf.products]);

  return (
    <StorefrontChrome sf={sf}>
      {/* SECTION 1: Full-Bleed 5-Slide Editorial Hero Carousel */}
      <section className="relative h-[500px] sm:h-[600px] lg:h-[660px] w-full overflow-hidden bg-[#2D1520]">
        <img
          src={activeSlide.image}
          alt={activeSlide.title}
          className="w-full h-full object-cover transition-all duration-700"
          style={{ objectPosition: activeSlide.objectPos || '74% top' }}
        />
        {/* Left-to-right editorial contrast scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#1A0D13]/90 via-[#1A0D13]/55 to-transparent" />

        <div className="absolute inset-0 max-w-7xl mx-auto px-5 sm:px-8 flex items-center">
          <div className="max-w-xl text-white space-y-4 sm:space-y-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-[#D4AF37]/50 text-[#F5D77F] text-[11px] font-semibold uppercase tracking-[0.22em]">
              <Sparkles className="w-3.5 h-3.5" />
              {activeSlide.eyebrow}
            </span>

            <h1
              className="text-3xl sm:text-5xl lg:text-6xl font-bold leading-[1.1] tracking-tight text-white"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              {activeSlide.title}
            </h1>

            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-lg">
              {activeSlide.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateTo(activeSlide.ctaPrimaryLink)}
                className="px-6 sm:px-8 py-3 sm:py-3.5 rounded-full bg-[#D14175] hover:bg-[#B83263] text-white text-xs sm:text-sm font-semibold uppercase tracking-widest shadow-lg transition-transform hover:scale-[1.02]"
              >
                {activeSlide.ctaPrimary}
              </button>
              <a
                href={getWhatsappUrl(whatsapp, `Hi Aavni! I'd love to book a live video call trial.`)}
                target="_blank"
                rel="noreferrer"
                className="px-5 sm:px-6 py-3 sm:py-3.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white text-xs sm:text-sm font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
              >
                <Video className="w-4 h-4 text-[#D4AF37]" />
                {activeSlide.ctaSecondary}
              </a>
            </div>
          </div>
        </div>

        {/* Hero Prev/Next Arrows */}
        <button
          type="button"
          onClick={() => setHeroIdx((prev) => (prev - 1 + slides.length) % slides.length)}
          aria-label="Previous slide"
          className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/35 hover:bg-black/60 text-white items-center justify-center backdrop-blur-xs transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => setHeroIdx((prev) => (prev + 1) % slides.length)}
          aria-label="Next slide"
          className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/35 hover:bg-black/60 text-white items-center justify-center backdrop-blur-xs transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Bottom Progress Indicators */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setHeroIdx(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === heroIdx ? 'w-8 bg-[#D4AF37]' : 'w-2.5 bg-white/45 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      </section>

      {/* SECTION 2: Shop By Categories Editorial Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#D14175]">
              Handcrafted Silhouettes
            </p>
            <h2
              className="text-2xl sm:text-4xl font-semibold text-[#2D2D2D] mt-1"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              Shop By Category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/shop')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] hover:text-[#D14175] transition-colors"
          >
            View All Categories <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {QUICK_STYLE_PILLS.map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={() => navigateTo(pill.link)}
              className="px-4 py-1.5 rounded-full bg-[#FFF5F7] hover:bg-[#D14175] text-[#2D2D2D] hover:text-white border border-[#F0DCE3] text-xs font-semibold transition-colors"
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {CATEGORY_SHOWCASE.map((cat) => (
            <button
              key={cat.title}
              type="button"
              onClick={() => navigateTo(cat.filterLink)}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden text-left shadow-sm hover:shadow-xl transition-all"
            >
              <img
                src={cat.image}
                alt={cat.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                style={{ objectPosition: getPortraitObjectPosition(cat.image) }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#F5D77F]">{cat.subtitle}</p>
                <h3
                  className="text-lg sm:text-xl font-semibold mt-0.5"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  {cat.title}
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/85 mt-1 group-hover:translate-x-1 transition-transform">
                  Explore <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SECTION 3: Double Split Editorial Promo Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div
            onClick={() => navigateTo('/shop?occasion=Bridal')}
            className="cursor-pointer group relative rounded-2xl overflow-hidden min-h-[260px] sm:min-h-[300px] bg-[#2D1520] flex items-end p-6 sm:p-8"
          >
            <img
              src="/banners/cat-bridal-portrait.jpg"
              alt="The Wedding & Sangeet Edit"
              className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:scale-105 transition-transform duration-700"
              style={{ objectPosition: 'center top' }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E0E15]/95 via-[#1E0E15]/45 to-transparent" />
            <div className="relative z-10 text-white max-w-md">
              <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#D4AF37]">
                Partywear &amp; Bridal Edit
              </span>
              <h3 className="text-2xl sm:text-3xl font-semibold mt-1" style={{ fontFamily: 'var(--font-editorial)' }}>
                Celebration Couture Starting {sf.formatPrice(4999)}
              </h3>
              <p className="text-xs sm:text-sm text-white/80 mt-2">
                Handcrafted velvet lehengas, mirrorwork anarkalis &amp; custom bridal trousseau sets.
              </p>
              <span className="inline-flex items-center gap-1.5 mt-4 text-xs font-semibold uppercase tracking-widest text-[#F5D77F]">
                Shop The Edit <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          <div
            onClick={() => navigateTo('/policies')}
            className="cursor-pointer group relative rounded-2xl overflow-hidden min-h-[260px] sm:min-h-[300px] bg-[#FFF5F7] border border-[#F0DCE3] flex items-end p-6 sm:p-8"
          >
            <img
              src="/banners/cat-saree-portrait.jpg"
              alt="Global Shipping Concierge"
              className="absolute inset-0 w-full h-full object-cover opacity-25 group-hover:scale-105 transition-transform duration-700"
              style={{ objectPosition: 'center top' }}
            />
            <div className="relative z-10 max-w-md">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D14175] text-white text-[10px] font-semibold uppercase tracking-widest">
                <Globe className="w-3.5 h-3.5" /> Worldwide Express Delivery
              </span>
              <h3 className="text-2xl sm:text-3xl font-semibold text-[#2D2D2D] mt-3" style={{ fontFamily: 'var(--font-editorial)' }}>
                Shipping From Jabalpur To USA, UK, UAE &amp; Beyond
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 mt-2 leading-relaxed">
                Pay in INR, USD, GBP, EUR or AED. Complimentary international express delivery on orders above{' '}
                {sf.formatPrice(Number(sf.config?.intl_free_above_inr) || 25000)}.
              </p>
              <span className="inline-flex items-center gap-1.5 mt-4 text-xs font-semibold uppercase tracking-widest text-[#D14175]">
                View Shipping &amp; Custom Fit <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Tabbed Curated For You Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#D14175]">
            Missara-Inspired Craftsmanship
          </p>
          <h2
            className="text-3xl sm:text-4xl font-semibold text-[#2D2D2D] mt-1"
            style={{ fontFamily: 'var(--font-editorial)' }}
          >
            Curated For You
          </h2>

          {/* Pill Tabs */}
          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-[#FCF9F6] border border-[#EFE4E8]">
            {CURATED_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 sm:px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all ${
                  activeTab === tab.key
                    ? 'bg-[#D14175] text-white shadow-sm'
                    : 'text-[#2D2D2D] hover:text-[#D14175]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {sf.loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="aspect-[3/4] rounded-xl bg-[#FFF5F7] animate-pulse" />
            ))}
          </div>
        ) : tabProducts.length === 0 ? (
          <div className="text-center py-14 bg-[#FCF9F6] rounded-2xl border border-[#EFE4E8]">
            <p className="text-base font-medium text-[#2D2D2D]">New Couture Creations Arriving Soon</p>
            <p className="text-xs text-gray-500 mt-1">Message our stylist on WhatsApp for private catalog previews.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {tabProducts.map((product) => (
              <MissaraProductCard
                key={product.id}
                product={product}
                currency={sf.currency}
                config={sf.config}
                isWishlisted={sf.wishlistIds.includes(product.id)}
                onToggleWishlist={sf.toggleWishlist}
                onQuickAdd={(p, sz) => sf.addToBag(p, sz, 1, false)}
              />
            ))}
          </div>
        )}

        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => navigateTo('/shop')}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full border-2 border-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-white text-xs font-semibold uppercase tracking-[0.2em] text-[#2D2D2D] transition-colors"
          >
            Explore All Couture Pieces <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* SECTION 5: Soft Blush Brand Promise Strip */}
      <section className="bg-[#FFF5F7] border-y border-[#F3DCE4] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {[
            {
              icon: Award,
              title: 'Artisanal Embroidery',
              desc: 'Intricate hand-finished zardozi, gotta patti & sequin artistry.',
            },
            {
              icon: Scissors,
              title: 'Custom Fit & Tailoring',
              desc: 'Made-to-measure blouse & lehenga lengths for XS to 5XL.',
            },
            {
              icon: Globe,
              title: 'Worldwide DHL / FedEx',
              desc: 'Insured door-to-door global delivery & Pan-India Shiprocket.',
            },
            {
              icon: ShieldCheck,
              title: 'Flexible Checkout',
              desc: 'Razorpay Prepaid, Partial COD Booking Advance & Multi-Currency.',
            },
          ].map((item) => (
            <div key={item.title} className="flex flex-col items-center text-center px-2">
              <div className="w-12 h-12 rounded-full bg-white border border-[#F0DCE3] shadow-xs flex items-center justify-center text-[#D14175] mb-3">
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-[#2D2D2D]" style={{ fontFamily: 'var(--font-editorial)' }}>
                {item.title}
              </h3>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 6: Customer Testimonials Carousel */}
      <section className="bg-[#FCF9F6] py-14 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#D14175]">
            Loved By Brides &amp; Global Patrons
          </p>
          <h2
            className="text-2xl sm:text-4xl font-semibold text-[#2D2D2D] mt-1 mb-8"
            style={{ fontFamily: 'var(--font-editorial)' }}
          >
            Stories In Aavni Couture
          </h2>

          <div className="relative bg-white rounded-2xl border border-[#EFE4E8] p-7 sm:p-10 shadow-sm">
            <Quote className="w-8 h-8 text-[#F2CFD9] mx-auto mb-4" />
            <div className="flex items-center justify-center gap-1 mb-4">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
              ))}
            </div>
            <p
              className="text-base sm:text-xl text-[#2D2D2D] leading-relaxed italic"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              &ldquo;{TESTIMONIALS[testimonialIdx].quote}&rdquo;
            </p>
            <div className="mt-6">
              <p className="text-sm font-semibold text-[#2D2D2D]">{TESTIMONIALS[testimonialIdx].name}</p>
              <p className="text-xs text-gray-500">
                {TESTIMONIALS[testimonialIdx].location} • {TESTIMONIALS[testimonialIdx].outfit}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setTestimonialIdx((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)
                }
                className="w-8 h-8 rounded-full border border-gray-200 hover:border-[#D14175] flex items-center justify-center text-gray-600 hover:text-[#D14175]"
                aria-label="Previous testimonial"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex gap-1.5">
                {TESTIMONIALS.map((t, i) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => setTestimonialIdx(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === testimonialIdx ? 'w-6 bg-[#D14175]' : 'w-1.5 bg-gray-300'
                    }`}
                    aria-label={`Testimonial ${i + 1}`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTestimonialIdx((prev) => (prev + 1) % TESTIMONIALS.length)}
                className="w-8 h-8 rounded-full border border-gray-200 hover:border-[#D14175] flex items-center justify-center text-gray-600 hover:text-[#D14175]"
                aria-label="Next testimonial"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: 6-Column Style Lookbook Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#D14175]">
              #AavniCouture Lookbook
            </p>
            <h2
              className="text-2xl sm:text-3xl font-semibold text-[#2D2D2D] mt-1"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              Styled For Every Celebration
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/shop')}
            className="text-xs font-semibold uppercase tracking-widest text-[#D14175] hover:underline"
          >
            Shop Lookbook
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {lookbookTiles.map((tile, i) => (
            <button
              key={`${tile.title}-${i}`}
              type="button"
              onClick={() => navigateTo(tile.link)}
              className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#FFF5F7] text-left"
            >
              <img
                src={tile.image}
                alt={tile.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                style={{ objectPosition: getPortraitObjectPosition(tile.image) }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-85 group-hover:opacity-100 transition-opacity" />
              <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                <span className="text-[9px] font-semibold uppercase tracking-widest text-[#F5D77F]">
                  {tile.tag}
                </span>
                <p className="text-xs font-medium line-clamp-1">{tile.title}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </StorefrontChrome>
  );
};

export default StorefrontPage;
