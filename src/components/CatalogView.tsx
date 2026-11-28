import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  effectivePrice,
  formatPkr,
  MAX_PRODUCT_PRICE_PKR,
  MIN_PRODUCT_PRICE_PKR,
} from '../lib/formatters';
import type { Product } from '../types/marketplace';
import { KineticText } from './KineticText';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  selectedSellerId: string;
  onSelectSeller: (sellerId: string) => void;
  onSelectProduct: (product: Product) => void;
}

const PAGE_SIZE = 12;

const PRICE_PRESETS = [
  { id: 'all', label: 'Any Price (100 – 40,000)', min: '', max: '' },
  { id: 'under-5k', label: 'PKR 100 – 5,000', min: '100', max: '5000' },
  { id: '5k-15k', label: 'PKR 5,000 – 15,000', min: '5000', max: '15000' },
  { id: '15k-40k', label: 'PKR 15,000 – 40,000', min: '15000', max: '40000' },
];

export function CatalogView({
  searchQuery,
  onSearchChange,
  selectedCategoryId,
  onSelectCategory,
  selectedSellerId,
  onSelectSeller,
  onSelectProduct,
}: CatalogViewProps) {
  const { products, categories, stores, loadingCatalog } = useMarketplace();
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'rating' | 'sold'>('relevance');
  const [page, setPage] = useState(1);

  const brands = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.brand) set.add(p.brand);
    });
    return Array.from(set).sort();
  }, [products]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
    });
    return counts;
  }, [products]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Infinity;

    const list = products.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (selectedSellerId !== 'all' && p.sellerId !== selectedSellerId) return false;
      if (selectedBrand !== 'all' && p.brand !== selectedBrand) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (minRating > 0 && (p.rating ?? 0) < minRating) return false;

      const price = effectivePrice(p.pricePkr, p.discountPricePkr);
      if (price < min || price > max) return false;

      if (q) {
        const hay = `${p.name} ${p.description} ${p.brand} ${p.categoryName} ${p.storeName} ${p.sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort(
        (a, b) => effectivePrice(a.pricePkr, a.discountPricePkr) - effectivePrice(b.pricePkr, b.discountPricePkr)
      );
    }
    if (sortBy === 'price-desc') {
      return [...list].sort(
        (a, b) => effectivePrice(b.pricePkr, b.discountPricePkr) - effectivePrice(a.pricePkr, a.discountPricePkr)
      );
    }
    if (sortBy === 'rating') {
      return [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    }
    if (sortBy === 'sold') {
      return [...list].sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0));
    }
    return list;
  }, [products, searchQuery, selectedCategoryId, selectedSellerId, selectedBrand, inStockOnly, minRating, minPrice, maxPrice, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasActiveFilters =
    selectedCategoryId !== 'all' ||
    selectedSellerId !== 'all' ||
    selectedBrand !== 'all' ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    minRating > 0 ||
    inStockOnly ||
    Boolean(searchQuery.trim());

  function resetAllFilters() {
    onSelectCategory('all');
    onSelectSeller('all');
    setSelectedBrand('all');
    setMinPrice('');
    setMaxPrice('');
    setMinRating(0);
    setInStockOnly(false);
    onSearchChange('');
    setPage(1);
  }

  const activeCategoryName =
    selectedCategoryId === 'all'
      ? null
      : categories.find((c) => c.id === selectedCategoryId)?.name ?? null;

  const activeStore =
    selectedSellerId === 'all'
      ? null
      : stores.find((s) => s.sellerId === selectedSellerId) ?? null;

  const sellerOptions = useMemo(() => {
    const map = new Map<string, string>();
    stores.forEach((s) => map.set(s.sellerId, s.storeName));
    products.forEach((p) => {
      if (!map.has(p.sellerId)) map.set(p.sellerId, p.storeName);
    });
    return Array.from(map.entries()).map(([sellerId, storeName]) => ({ sellerId, storeName }));
  }, [stores, products]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-5 border-b border-[#E6D9B8]">
        <div>
          <KineticText
            as="h1"
            text={activeStore ? activeStore.storeName : activeCategoryName || 'Marketplace Catalog'}
            italicWords={['Catalog', 'Marketplace']}
            staggerMs={50}
            replayKey={`${selectedCategoryId}-${selectedSellerId}`}
            triggerOnView={false}
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E291F]"
          />
          <p className="text-sm text-[#475648] mt-1 tabular-nums">
            Showing {filtered.length} verified product{filtered.length === 1 ? '' : 's'} · Prices in PKR
            {activeStore?.city ? ` · Store in ${activeStore.city}` : ''}
            {searchQuery.trim() ? ` · Matching "${searchQuery.trim()}"` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative sm:hidden w-full">
            <Search className="w-4 h-4 text-[#667567] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setPage(1);
              }}
              placeholder="Search products in PKR..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-xs font-semibold text-[#354436] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear filters
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="px-3.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm font-medium text-[#1E291F] focus:outline-none focus:border-[#4D694E]"
          >
            <option value="relevance">Sort: Featured Relevance</option>
            <option value="sold">Sort: Best Selling</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 space-y-5 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFE4C6]">
            <span className="text-sm font-bold text-[#1E291F] flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#4D694E]" />
              Refine Results
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-semibold text-[#4D694E] hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#667567] mb-2">
              Category
            </h3>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                  selectedCategoryId === 'all'
                    ? 'bg-[#EEF3EE] text-[#4D694E] font-semibold'
                    : 'text-[#354436] hover:bg-[#FFF8E6]'
                }`}
              >
                <span>All Categories</span>
                <span className="text-xs text-[#667567] tabular-nums">{products.length}</span>
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.id);
                    setPage(1);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                    selectedCategoryId === cat.id
                      ? 'bg-[#EEF3EE] text-[#4D694E] font-semibold'
                      : 'text-[#354436] hover:bg-[#FFF8E6]'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="text-xs text-[#667567] tabular-nums">
                    {categoryCounts.get(cat.id) ?? 0}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#EFE4C6]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#667567] mb-2">
              Price Range (PKR)
            </h3>
            <div className="grid grid-cols-2 gap-2 mb-2.5">
              <input
                type="number"
                min={MIN_PRODUCT_PRICE_PKR}
                max={MAX_PRODUCT_PRICE_PKR}
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                placeholder={`Min ${MIN_PRODUCT_PRICE_PKR}`}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm tabular-nums focus:outline-none focus:border-[#4D694E]"
              />
              <input
                type="number"
                min={MIN_PRODUCT_PRICE_PKR}
                max={MAX_PRODUCT_PRICE_PKR}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder={`Max ${MAX_PRODUCT_PRICE_PKR.toLocaleString('en-PK')}`}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm tabular-nums focus:outline-none focus:border-[#4D694E]"
              />
            </div>
            <div className="space-y-1">
              {PRICE_PRESETS.map((preset) => {
                const active = minPrice === preset.min && maxPrice === preset.max;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setMinPrice(preset.min);
                      setMaxPrice(preset.max);
                      setPage(1);
                    }}
                    className={`w-full text-left px-2.5 py-1 rounded-md text-xs transition-colors ${
                      active
                        ? 'bg-[#EEF3EE] text-[#4D694E] font-semibold'
                        : 'text-[#475648] hover:bg-[#FFF8E6]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#EFE4C6]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#667567] mb-2">
              Customer Rating
            </h3>
            <div className="space-y-1">
              {[
                { value: 0, label: 'All Ratings' },
                { value: 4.5, label: '4.5 & above' },
                { value: 4, label: '4.0 & above' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setMinRating(opt.value);
                    setPage(1);
                  }}
                  className={`w-full flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${
                    minRating === opt.value
                      ? 'bg-[#EEF3EE] text-[#4D694E] font-semibold'
                      : 'text-[#475648] hover:bg-[#FFF8E6]'
                  }`}
                >
                  {opt.value > 0 && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {sellerOptions.length > 0 && (
            <div className="pt-3 border-t border-[#EFE4C6]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#667567] mb-2">
                Verified Store
              </h3>
              <select
                value={selectedSellerId}
                onChange={(e) => {
                  onSelectSeller(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              >
                <option value="all">All Stores</option>
                {sellerOptions.map((s) => (
                  <option key={s.sellerId} value={s.sellerId}>
                    {s.storeName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {brands.length > 0 && (
            <div className="pt-3 border-t border-[#EFE4C6]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#667567] mb-2">
                Brand
              </h3>
              <select
                value={selectedBrand}
                onChange={(e) => {
                  setSelectedBrand(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              >
                <option value="all">All Brands</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pt-3 border-t border-[#EFE4C6]">
            <label className="flex items-center gap-2.5 text-sm text-[#354436] cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-[#D6C79E] text-[#4D694E] focus:ring-[#4D694E]"
              />
              In-stock items only
            </label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loadingCatalog ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-xl h-80 animate-pulse" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-12 text-center space-y-3">
              <p className="text-base font-bold text-[#1E291F]">No products match your filters</p>
              <p className="text-sm text-[#475648] max-w-md mx-auto">
                {minPrice || maxPrice
                  ? `No listings found between ${minPrice ? formatPkr(Number(minPrice)) : 'PKR 0'} and ${maxPrice ? formatPkr(Number(maxPrice)) : 'any price'}.`
                  : 'Try clearing your search keyword or adjusting category and brand filters.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset All Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {paginated.map((product) => (
                  <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] disabled:opacity-40 hover:border-[#4D694E]"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-medium text-[#354436] px-3 tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] disabled:opacity-40 hover:border-[#4D694E]"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
