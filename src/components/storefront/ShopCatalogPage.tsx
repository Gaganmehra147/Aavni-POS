import React, { useState, useEffect, useMemo } from 'react';
import {
  SlidersHorizontal,
  X,
  Search,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { StorefrontChrome, useStorefrontData } from './StorefrontChrome';
import { MissaraProductCard } from './MissaraProductCard';
import { getProductAvailableSizes, getProductColors, getProductPricing } from './storefrontUtils';
import { usePageSeo } from './seoMeta';

const BUDGET_BUCKETS = [
  { id: 'under-6k', label: 'Under ₹6,000', min: 0, max: 6000 },
  { id: '6k-12k', label: '₹6,000 – ₹12,000', min: 6000, max: 12000 },
  { id: '12k-20k', label: '₹12,000 – ₹20,000', min: 12000, max: 20000 },
  { id: 'above-20k', label: '₹20,000+', min: 20000, max: Infinity },
];

export const ShopCatalogPage: React.FC = () => {
  const sf = useStorefrontData();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBadge, setSelectedBadge] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedFabrics, setSelectedFabrics] = useState<string[]>([]);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [selectedPatterns, setSelectedPatterns] = useState<string[]>([]);
  const [selectedSleeves, setSelectedSleeves] = useState<string[]>([]);
  const [selectedNecks, setSelectedNecks] = useState<string[]>([]);
  const [selectedBudgetId, setSelectedBudgetId] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price-asc' | 'price-desc' | 'rating'>('featured');

  const seoLabel = [
    selectedOccasions.join(', '),
    selectedCategories.join(', '),
    selectedFabrics.join(', '),
  ]
    .filter(Boolean)
    .join(' • ');

  usePageSeo({
    title: seoLabel
      ? `${seoLabel} — Shop Couture | AAVNI ETHNICWEAR`
      : 'Shop Bridal Lehengas, Partywear, Sarees, Kaftaan & Co-ord Sets | AAVNI ETHNICWEAR',
    description:
      'Browse handcrafted Indian bridal lehengas, partywear dresses, mirrorwork velvet suits, kaftaans, co-ord sets & sarees with shipping across India, Canada, USA, UK & UAE.',
    canonicalPath: '/shop',
  });
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Collapsible filter sections
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    size: true,
    category: true,
    occasion: true,
    fabric: true,
    budget: true,
    pattern: true,
    sleeve: false,
    neck: false,
  });

  // Sync URL params on mount / popstate
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get('category');
      const occ = params.get('occasion');
      const fab = params.get('fabric');
      const pat = params.get('pattern');
      const badge = params.get('badge');
      const q = params.get('search');

      setSelectedCategories(cat ? [cat] : []);
      setSelectedOccasions(occ ? [occ] : []);
      setSelectedFabrics(fab ? [fab] : []);
      setSelectedPatterns(pat ? [pat] : []);
      setSelectedBadge(badge || '');
      setSearchTerm(q || '');
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  // Derive distinct facet values dynamically + standard curated options
  const facets = useMemo(() => {
    const cats = new Set<string>([
      'Bridal Lehengas',
      'Party Wear',
      'Casual Wear',
      'Office Wear',
      'Kaftaan',
      'Co-ord Sets',
      'Sarees',
      'Anarkali',
      'Gown',
      ...sf.categories.map((c) => c.name),
    ]);
    const sizes = new Set<string>(['XS', 'S', 'M', 'L', 'XL', 'XXL']);
    const fabrics = new Set<string>(['Velvet', 'Silk', 'Georgette', 'Organza', 'Tissue', 'Chanderi', 'Cotton Silk']);
    const occasions = new Set<string>([
      'Bridal',
      'Party Wear',
      'Casual Wear',
      'Office Wear',
      'Sangeet',
      'Festive',
      'Cocktail',
      'Reception',
    ]);
    const patterns = new Set<string>(['Handwork', 'Mirror Work', 'Zardozi', 'Sequin', 'Floral Zari']);
    const sleeves = new Set<string>();
    const necks = new Set<string>();

    for (const p of sf.products) {
      if (p.category_name) cats.add(p.category_name);
      getProductAvailableSizes(p).forEach((s) => sizes.add(s));
      if (p.fabric) fabrics.add(p.fabric.trim());
      if (p.occasion) occasions.add(p.occasion.trim());
      if (p.pattern_print) patterns.add(p.pattern_print.trim());
      if (p.sleeve_length) sleeves.add(p.sleeve_length.trim());
      if (p.neck_style) necks.add(p.neck_style.trim());
    }

    return {
      categories: Array.from(cats),
      sizes: Array.from(sizes),
      fabrics: Array.from(fabrics),
      occasions: Array.from(occasions),
      patterns: Array.from(patterns),
      sleeves: Array.from(sleeves),
      necks: Array.from(necks),
    };
  }, [sf.products, sf.categories]);

  const toggleArr = (setter: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setter((prev) => (prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]));
  };

  const clearAllFilters = () => {
    setSearchTerm('');
    setSelectedBadge('');
    setSelectedCategories([]);
    setSelectedSizes([]);
    setSelectedFabrics([]);
    setSelectedOccasions([]);
    setSelectedPatterns([]);
    setSelectedSleeves([]);
    setSelectedNecks([]);
    setSelectedBudgetId('');
  };

  const filteredProducts = useMemo(() => {
    const budget = BUDGET_BUCKETS.find((b) => b.id === selectedBudgetId);
    const q = searchTerm.trim().toLowerCase();

    const list = sf.products.filter((p) => {
      if (selectedBadge && (p.badge_type || '').toUpperCase() !== selectedBadge.toUpperCase()) {
        return false;
      }

      if (q) {
        const hay = `${p.name} ${p.design_code} ${p.category_name || ''} ${p.fabric || ''} ${p.occasion || ''} ${getProductColors(p).join(' ')} ${p.pattern_print || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (selectedCategories.length > 0) {
        const hay = `${p.category_name || ''} ${p.name} ${p.occasion || ''} ${p.fabric || ''} ${p.pattern_print || ''}`.toLowerCase();
        const matched = selectedCategories.some((c) => {
          const term = c.toLowerCase().replace(/ wear$/, '').replace(/s$/, '').trim();
          return hay.includes(c.toLowerCase()) || (term.length >= 3 && hay.includes(term));
        });
        if (!matched) return false;
      }

      if (selectedSizes.length > 0) {
        const pSizes = getProductAvailableSizes(p).map((s) => s.toLowerCase());
        if (!selectedSizes.some((s) => pSizes.includes(s.toLowerCase()))) return false;
      }

      if (selectedFabrics.length > 0) {
        const f = `${p.fabric || ''} ${p.name} ${p.description || ''}`.toLowerCase();
        if (!selectedFabrics.some((sel) => f.includes(sel.toLowerCase()))) return false;
      }

      if (selectedOccasions.length > 0) {
        const occ = `${p.occasion || ''} ${p.category_name || ''} ${p.name} ${p.description || ''}`.toLowerCase();
        const matched = selectedOccasions.some((sel) => {
          const term = sel.toLowerCase().replace(/ wear$/, '').trim();
          return occ.includes(sel.toLowerCase()) || (term.length >= 3 && occ.includes(term));
        });
        if (!matched) return false;
      }

      if (selectedPatterns.length > 0) {
        const pat = `${p.pattern_print || ''} ${p.name} ${p.description || ''}`.toLowerCase();
        const matched = selectedPatterns.some((sel) => {
          const lower = sel.toLowerCase();
          if (lower === 'handwork') {
            return pat.includes('handwork') || pat.includes('hand') || pat.includes('zardozi') || pat.includes('mirror');
          }
          const compact = lower.replace(/\s+/g, '');
          return pat.includes(lower) || pat.includes(compact);
        });
        if (!matched) return false;
      }

      if (selectedSleeves.length > 0) {
        const slv = (p.sleeve_length || '').toLowerCase();
        if (!selectedSleeves.some((sel) => slv.includes(sel.toLowerCase()))) return false;
      }

      if (selectedNecks.length > 0) {
        const nck = (p.neck_style || '').toLowerCase();
        if (!selectedNecks.some((sel) => nck.includes(sel.toLowerCase()))) return false;
      }

      if (budget) {
        const { selling } = getProductPricing(p);
        if (selling < budget.min || selling > budget.max) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => getProductPricing(a).selling - getProductPricing(b).selling);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => getProductPricing(b).selling - getProductPricing(a).selling);
    } else if (sortBy === 'rating') {
      sorted.sort((a, b) => (Number(b.rating_avg) || 0) - (Number(a.rating_avg) || 0));
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => b.id - a.id);
    }
    return sorted;
  }, [
    sf.products,
    selectedBadge,
    searchTerm,
    selectedCategories,
    selectedSizes,
    selectedFabrics,
    selectedOccasions,
    selectedPatterns,
    selectedSleeves,
    selectedNecks,
    selectedBudgetId,
    sortBy,
  ]);

  const activeFilterCount =
    selectedCategories.length +
    selectedSizes.length +
    selectedFabrics.length +
    selectedOccasions.length +
    selectedPatterns.length +
    selectedSleeves.length +
    selectedNecks.length +
    (selectedBudgetId ? 1 : 0) +
    (selectedBadge ? 1 : 0);

  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const renderFilterSidebar = () => (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-[#EFE4E8] pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#D14175]" />
          <h3 className="text-sm font-semibold uppercase tracking-widest text-[#2D2D2D]">
            Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
          </h3>
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#D14175] hover:underline"
          >
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {/* Size Filter */}
      <div className="border-b border-[#F3EAEF] pb-4">
        <button
          type="button"
          onClick={() => toggleGroup('size')}
          className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
        >
          <span>Size</span>
          {openGroups.size ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {openGroups.size && (
          <div className="flex flex-wrap gap-1.5">
            {facets.sizes.map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleArr(setSelectedSizes, sz)}
                  className={`min-w-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#D14175] text-white border-[#D14175]'
                      : 'bg-white text-[#2D2D2D] border-gray-200 hover:border-[#D14175]'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Category */}
      <div className="border-b border-[#F3EAEF] pb-4">
        <button
          type="button"
          onClick={() => toggleGroup('category')}
          className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
        >
          <span>Category</span>
          {openGroups.category ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {openGroups.category && (
          <div className="space-y-1.5">
            {facets.categories.map((cat) => (
              <label key={cat} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#D14175]">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat)}
                  onChange={() => toggleArr(setSelectedCategories, cat)}
                  className="accent-[#D14175] rounded"
                />
                <span>{cat}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Occasion */}
      <div className="border-b border-[#F3EAEF] pb-4">
        <button
          type="button"
          onClick={() => toggleGroup('occasion')}
          className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
        >
          <span>Occasion</span>
          {openGroups.occasion ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {openGroups.occasion && (
          <div className="space-y-1.5">
            {facets.occasions.map((occ) => (
              <label key={occ} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#D14175]">
                <input
                  type="checkbox"
                  checked={selectedOccasions.includes(occ)}
                  onChange={() => toggleArr(setSelectedOccasions, occ)}
                  className="accent-[#D14175] rounded"
                />
                <span>{occ}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Fabric */}
      {facets.fabrics.length > 0 && (
        <div className="border-b border-[#F3EAEF] pb-4">
          <button
            type="button"
            onClick={() => toggleGroup('fabric')}
            className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
          >
            <span>Fabric</span>
            {openGroups.fabric ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {openGroups.fabric && (
            <div className="space-y-1.5">
              {facets.fabrics.map((fab) => (
                <label key={fab} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#D14175]">
                  <input
                    type="checkbox"
                    checked={selectedFabrics.includes(fab)}
                    onChange={() => toggleArr(setSelectedFabrics, fab)}
                    className="accent-[#D14175] rounded"
                  />
                  <span>{fab}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Budget */}
      <div className="border-b border-[#F3EAEF] pb-4">
        <button
          type="button"
          onClick={() => toggleGroup('budget')}
          className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
        >
          <span>Budget</span>
          {openGroups.budget ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {openGroups.budget && (
          <div className="space-y-1.5">
            {BUDGET_BUCKETS.map((b) => (
              <label key={b.id} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#D14175]">
                <input
                  type="radio"
                  name="budget-filter"
                  checked={selectedBudgetId === b.id}
                  onChange={() => setSelectedBudgetId(selectedBudgetId === b.id ? '' : b.id)}
                  onClick={() => {
                    if (selectedBudgetId === b.id) setSelectedBudgetId('');
                  }}
                  className="accent-[#D14175]"
                />
                <span>{b.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Pattern / Print */}
      {facets.patterns.length > 0 && (
        <div className="border-b border-[#F3EAEF] pb-4">
          <button
            type="button"
            onClick={() => toggleGroup('pattern')}
            className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
          >
            <span>Work &amp; Pattern</span>
            {openGroups.pattern ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {openGroups.pattern && (
            <div className="space-y-1.5">
              {facets.patterns.map((pat) => (
                <label key={pat} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#D14175]">
                  <input
                    type="checkbox"
                    checked={selectedPatterns.includes(pat)}
                    onChange={() => toggleArr(setSelectedPatterns, pat)}
                    className="accent-[#D14175] rounded"
                  />
                  <span>{pat}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sleeve Length */}
      {facets.sleeves.length > 0 && (
        <div className="border-b border-[#F3EAEF] pb-4">
          <button
            type="button"
            onClick={() => toggleGroup('sleeve')}
            className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
          >
            <span>Sleeve Length</span>
            {openGroups.sleeve ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {openGroups.sleeve && (
            <div className="space-y-1.5">
              {facets.sleeves.map((slv) => (
                <label key={slv} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#D14175]">
                  <input
                    type="checkbox"
                    checked={selectedSleeves.includes(slv)}
                    onChange={() => toggleArr(setSelectedSleeves, slv)}
                    className="accent-[#D14175] rounded"
                  />
                  <span>{slv}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Neck Style */}
      {facets.necks.length > 0 && (
        <div className="pb-2">
          <button
            type="button"
            onClick={() => toggleGroup('neck')}
            className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#2D2D2D] mb-2.5"
          >
            <span>Neck Style</span>
            {openGroups.neck ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {openGroups.neck && (
            <div className="space-y-1.5">
              {facets.necks.map((nck) => (
                <label key={nck} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#D14175]">
                  <input
                    type="checkbox"
                    checked={selectedNecks.includes(nck)}
                    onChange={() => toggleArr(setSelectedNecks, nck)}
                    className="accent-[#D14175] rounded"
                  />
                  <span>{nck}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <StorefrontChrome sf={sf}>
      {/* Catalog Editorial Header Banner */}
      <div className="bg-[#FFF5F7] border-b border-[#F3DCE4] py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#D14175]">
              <Sparkles className="w-3.5 h-3.5" /> Aavni Couture Archive
            </p>
            <h1
              className="text-3xl sm:text-4xl font-semibold text-[#2D2D2D] mt-1"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              {selectedBadge === 'BEST_SELLER'
                ? 'Best Sellers'
                : selectedBadge === 'NEW_ARRIVAL'
                ? 'New Arrivals'
                : selectedBadge === 'TRENDING'
                ? 'Trending Now'
                : selectedCategories.length === 1
                ? selectedCategories[0]
                : 'Shop All Couture'}
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Showing {filteredProducts.length} handcrafted creation{filteredProducts.length === 1 ? '' : 's'} •
              Worldwide Express Delivery
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['', 'BEST_SELLER', 'TRENDING', 'NEW_ARRIVAL'].map((b) => (
              <button
                key={b || 'all'}
                type="button"
                onClick={() => setSelectedBadge(b)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selectedBadge === b
                    ? 'bg-[#D14175] text-white'
                    : 'bg-white border border-[#EBD8DF] text-[#2D2D2D] hover:border-[#D14175]'
                }`}
              >
                {b === '' ? 'All' : b === 'BEST_SELLER' ? 'Best Sellers' : b === 'TRENDING' ? 'Trending' : 'New Arrivals'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Left Multi-Facet Sidebar + Right 4-Col Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col lg:flex-row gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-24 bg-[#FCF9F6] border border-[#EFE4E8] rounded-2xl p-5 max-h-[82vh] overflow-y-auto">
            {renderFilterSidebar()}
          </div>
        </aside>

        {/* Product Grid Column */}
        <div className="flex-1 min-w-0">
          {/* Toolbar: Search + Mobile Filter Trigger + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-[#F2E9ED]">
            <div className="flex items-center gap-2 flex-1 min-w-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6D9DE] bg-[#FCF9F6] text-xs font-semibold text-[#2D2D2D]"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#D14175]" />
                Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </button>

              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search silk, bridal, sangeet, code..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E6D9DE] bg-white text-xs sm:text-sm focus:outline-none focus:border-[#D14175]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500 hidden sm:inline">Sort by:</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-[#E6D9DE] bg-white text-xs font-medium text-[#2D2D2D] focus:outline-none focus:border-[#D14175]"
              >
                <option value="featured">Featured Couture</option>
                <option value="newest">Newest Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Customer Rating</option>
              </select>
            </div>
          </div>

          {/* Grid */}
          {sf.loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="aspect-[3/4] rounded-xl bg-[#FFF5F7] animate-pulse" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-16 px-4 bg-[#FCF9F6] rounded-2xl border border-[#EFE4E8]">
              <p className="text-lg font-medium text-[#2D2D2D]" style={{ fontFamily: 'var(--font-editorial)' }}>
                No matching couture pieces found
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Try clearing a few filters or search another silhouette.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 px-5 py-2.5 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-wider"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredProducts.map((product) => (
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
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileFilterOpen(false)} />
          <div className="relative z-10 w-80 max-w-[88vw] bg-white h-full overflow-y-auto p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold uppercase tracking-widest">Refine Collection</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1.5 rounded-full hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1">{renderFilterSidebar()}</div>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="mt-5 w-full py-3 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-widest"
            >
              Show {filteredProducts.length} Styles
            </button>
          </div>
        </div>
      )}
    </StorefrontChrome>
  );
};

export default ShopCatalogPage;
