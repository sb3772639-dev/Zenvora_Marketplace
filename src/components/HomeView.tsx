import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  Wallet,
} from 'lucide-react';
import { CATALOG_IMAGES } from '../assets/catalogImages';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { seedDevelopmentMarketplace } from '../lib/seedData';
import type { AppView, Product } from '../types/marketplace';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

interface HomeViewProps {
  onNavigate: (view: AppView, opts?: { categoryId?: string }) => void;
  onSelectProduct: (product: Product) => void;
}

export function HomeView({ onNavigate, onSelectProduct }: HomeViewProps) {
  const { firebaseUser, isAdmin } = useAuth();
  const {
    products,
    categories,
    stores,
    banners,
    settings,
    loadingCatalog,
    isPreviewCatalog,
    refreshPublicCatalog,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<'featured' | 'flash' | 'bestsellers' | 'recommended'>('featured');
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const primaryBanner = banners[0];

  const displayedProducts = useMemo(() => {
    if (activeTab === 'flash') {
      const flash = products.filter((p) => p.isFlashSale || (p.discountPricePkr && p.discountPricePkr < p.pricePkr));
      return (flash.length > 0 ? flash : products).slice(0, 8);
    }
    if (activeTab === 'bestsellers') {
      return [...products].sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0)).slice(0, 8);
    }
    if (activeTab === 'recommended') {
      return [...products].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 8);
    }
    const featured = products.filter((p) => p.isFeatured);
    return (featured.length > 0 ? featured : products).slice(0, 8);
  }, [products, activeTab]);

  async function handleSeedCatalog() {
    if (!firebaseUser) return;
    setSeeding(true);
    setSeedError(null);
    try {
      await seedDevelopmentMarketplace(firebaseUser.uid);
      await refreshPublicCatalog();
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Unable to seed catalog.');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-12 pb-8">
      {/* Slim Category Bar */}
      {categories.length > 0 && (
        <div className="bg-white border-b border-stone-200">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-6 overflow-x-auto text-xs font-medium text-zinc-700">
            <button
              type="button"
              onClick={() => onNavigate('catalog', { categoryId: 'all' })}
              className="whitespace-nowrap shrink-0 text-[#f85606] font-semibold hover:underline"
            >
              All Categories
            </button>
            {categories
              .filter((c) => c.isActive)
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate('catalog', { categoryId: cat.id })}
                  className="whitespace-nowrap shrink-0 hover:text-[#f85606] transition-colors"
                >
                  {cat.name}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Hero Showcase */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-4">
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-semibold text-[#f85606] mb-3">
                Pakistan Multi-Vendor Marketplace · PKR
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 leading-tight [text-wrap:balance]">
                {primaryBanner?.title || 'Shop Verified Pakistani Brands & Electronics'}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-zinc-600 leading-relaxed max-w-md">
                {primaryBanner?.subtitle ||
                  'Discover studio electronics, stitched menswear, handcrafted leather goods, and home essentials with nationwide Cash on Delivery, JazzCash, and Easypaisa.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onNavigate('catalog', { categoryId: primaryBanner?.ctaCategory || 'all' })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#f85606] text-white text-sm font-bold hover:bg-[#e04a00] transition-colors whitespace-nowrap shrink-0"
              >
                {primaryBanner?.ctaLabel || 'Browse Marketplace'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('seller-register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-zinc-800 hover:border-[#f85606] hover:text-[#f85606] transition-colors whitespace-nowrap shrink-0"
              >
                Become a Seller
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-[380px] bg-stone-100">
            <ProductImage
              src={primaryBanner?.imageUrl || CATALOG_IMAGES.hero}
              alt="Zenvora Marketplace curated collection"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Value Proposition Row */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: Truck, title: 'Nationwide Delivery', sub: `Free over ${settings.freeShippingThresholdPkr.toLocaleString('en-PK')} PKR` },
            { icon: Wallet, title: 'Local Payments', sub: 'Cash on Delivery · JazzCash · Easypaisa' },
            { icon: ShieldCheck, title: 'Verified Vendors', sub: 'Admin-reviewed stores across Pakistan' },
            { icon: CheckCircle2, title: '7-Day Returns', sub: 'Order tracking & dispute protection' },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white border border-stone-200 rounded-xl px-4 py-3 flex items-center gap-3"
            >
              <item.icon className="w-5 h-5 text-[#f85606] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-900 truncate">{item.title}</div>
                <div className="text-xs text-zinc-500 truncate">{item.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Admin Sync Prompt shown only to signed-in Admin if Firestore has not been synced yet */}
      {isPreviewCatalog && isAdmin && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6">
          <div className="bg-white border border-orange-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#f85606]">Admin Database Sync</div>
              <p className="text-sm text-zinc-700 mt-0.5">
                Starter products are displayed in preview mode. Sync them to Firestore so live checkout, stock updates, and reviews are enabled.
              </p>
              {seedError && <p className="text-xs text-red-600 mt-1">{seedError}</p>}
            </div>

            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedCatalog()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f85606] text-white text-sm font-bold hover:bg-[#e04a00] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Syncing Catalog...' : 'Sync Catalog to Firestore'}
            </button>
          </div>
        </section>
      )}

      {/* Curated Marketplace Showcase (Flash Deals / Featured / Best Sellers / Recommended) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-zinc-900">Marketplace Showcase</h2>
            <p className="text-sm text-zinc-500">
              Live listings from verified sellers across Karachi, Lahore, and Islamabad
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-200/70 rounded-xl overflow-x-auto">
            {(
              [
                { id: 'featured', label: 'Featured' },
                { id: 'flash', label: 'Flash Deals' },
                { id: 'bestsellers', label: 'Best Selling' },
                { id: 'recommended', label: 'Recommended' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadingCatalog ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white border border-stone-200 rounded-xl h-80 animate-pulse" />
            ))}
          </div>
        ) : displayedProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {displayedProducts.map((product) => (
                <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
              ))}
            </div>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => onNavigate('catalog', { categoryId: 'all' })}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-zinc-900 hover:border-[#f85606] hover:text-[#f85606] transition-colors"
              >
                View Full Catalog ({products.length} items)
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : null}
      </section>

      {/* Featured Sellers & Categories */}
      {(stores.length > 0 || categories.length > 0) && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-zinc-900">Verified Stores</h3>
              <button
                type="button"
                onClick={() => onNavigate('seller-register')}
                className="text-xs font-semibold text-[#f85606] hover:underline"
              >
                Open your store
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stores.slice(0, 3).map((store) => (
                <div
                  key={store.id}
                  className="p-4 rounded-xl border border-stone-200 bg-stone-50 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-[#f85606] mb-2">
                      <Store className="w-4 h-4" />
                      <span className="text-xs font-semibold text-zinc-500">
                        {store.city || 'Pakistan'}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-zinc-900">{store.storeName}</h4>
                    <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{store.description}</p>
                  </div>
                  <div className="text-xs text-zinc-500 tabular-nums">
                    {(store.rating ?? 4.8).toFixed(1)} rating · {store.totalSales ?? 0} orders
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-zinc-900 mb-4">Shop by Category</h3>
            <div className="grid grid-cols-2 gap-3">
              {categories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate('catalog', { categoryId: cat.id })}
                  className="p-3.5 rounded-xl border border-stone-200 bg-stone-50 hover:border-[#f85606] hover:bg-orange-50/40 text-left transition-colors"
                >
                  <div className="text-sm font-semibold text-zinc-900">{cat.name}</div>
                  <div className="text-xs text-zinc-500 mt-0.5 line-clamp-1">
                    {cat.description || 'Explore verified products'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
