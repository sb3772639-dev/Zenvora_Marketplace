import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react';
import { CATALOG_IMAGES } from '../assets/catalogImages';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { getDeliveryOptionMeta } from '../lib/deliveryPartners';
import { formatPkr } from '../lib/formatters';
import { seedDevelopmentMarketplace } from '../lib/seedData';
import type { AppView, Product } from '../types/marketplace';
import { KineticText } from './KineticText';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

interface HomeViewProps {
  onNavigate: (view: AppView, opts?: { categoryId?: string; sellerId?: string }) => void;
  onSelectProduct: (product: Product) => void;
  onOpenDelivery: () => void;
  onOpenPayments: () => void;
  onOpenVendors: () => void;
  onOpenReturns: () => void;
}

function getSecondsUntilMidnight(): number {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
}

export function HomeView({
  onNavigate,
  onSelectProduct,
  onOpenDelivery,
  onOpenPayments,
  onOpenVendors,
  onOpenReturns,
}: HomeViewProps) {
  const { firebaseUser, isAdmin } = useAuth();
  const {
    products,
    categories,
    stores,
    banners,
    settings,
    deliveryMethod,
    deliveryLocation,
    recentlyViewedIds,
    loadingCatalog,
    isPreviewCatalog,
    refreshPublicCatalog,
  } = useMarketplace();
  const activeDeliveryMeta = getDeliveryOptionMeta(deliveryMethod);

  const [activeTab, setActiveTab] = useState<'latest' | 'featured' | 'flash' | 'bestsellers' | 'recommended'>('featured');
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [countdownSec, setCountdownSec] = useState<number>(() => getSecondsUntilMidnight());
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isSlideshowPaused, setIsSlideshowPaused] = useState(false);
  const [isSlideshowHovered, setIsSlideshowHovered] = useState(false);

  const slides = useMemo(() => {
    const active = banners.filter((b) => b.isActive);
    return active.length > 0 ? active : banners;
  }, [banners]);

  const safeSlideIndex = slides.length > 0 ? activeSlideIndex % slides.length : 0;
  const primaryBanner = slides[safeSlideIndex] || banners[0];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdownSec(getSecondsUntilMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (slides.length <= 1 || isSlideshowPaused || isSlideshowHovered) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const interval = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [slides.length, isSlideshowPaused, isSlideshowHovered]);

  function handlePrevSlide() {
    if (slides.length <= 1) return;
    setActiveSlideIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function handleNextSlide() {
    if (slides.length <= 1) return;
    setActiveSlideIndex((prev) => (prev + 1) % slides.length);
  }

  const hours = String(Math.floor(countdownSec / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((countdownSec % 3600) / 60)).padStart(2, '0');
  const seconds = String(countdownSec % 60).padStart(2, '0');

  const flashProducts = useMemo(() => {
    const flash = products.filter((p) => p.isFlashSale || (p.discountPricePkr && p.discountPricePkr < p.pricePkr));
    return (flash.length > 0 ? flash : products).slice(0, 4);
  }, [products]);

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, products]
  );

  const displayedProducts = useMemo(() => {
    const getCreatedMs = (p: Product): number => {
      const ts = p.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
      if (ts?.toMillis) return ts.toMillis();
      if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
      return 0;
    };

    if (activeTab === 'latest') {
      return [...products].sort((a, b) => getCreatedMs(b) - getCreatedMs(a)).slice(0, 8);
    }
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
    const newlyAdded = products.filter((p) => !p.isFeatured).sort((a, b) => getCreatedMs(b) - getCreatedMs(a));
    const featured = products.filter((p) => p.isFeatured);
    return [...newlyAdded, ...featured].slice(0, 8);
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
      {/* Slim Category & Delivery Quick Bar */}
      <div className="bg-[#FFFDF7] border-b border-[#E6D9B8]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 overflow-x-auto text-xs font-medium text-[#354436]">
            {categories.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', { categoryId: 'all' })}
                  className="whitespace-nowrap shrink-0 text-[#4D694E] font-semibold hover:underline"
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
                      className="whitespace-nowrap shrink-0 hover:text-[#4D694E] transition-colors"
                    >
                      {cat.name}
                    </button>
                  ))}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenDelivery}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C5D5C6] bg-[#EEF3EE] text-xs font-bold text-[#263627] hover:border-[#4D694E] hover:bg-[#DCE6DD] transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-[#4D694E]" />
            <span>
              Delivery: {deliveryLocation.city} · {activeDeliveryMeta.courierLabel}
            </span>
          </button>
        </div>
      </div>

      {/* Hero Picture Slideshow */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-4">
        <div
          className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
          onMouseEnter={() => setIsSlideshowHovered(true)}
          onMouseLeave={() => setIsSlideshowHovered(false)}
          aria-roledescription="carousel"
          aria-label="Zenvora Featured Marketplace Slideshow"
        >
          <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <KineticText
                  as="div"
                  text="Pakistan Multi-Vendor Marketplace · PKR"
                  staggerMs={28}
                  baseDelayMs={20}
                  triggerOnView={false}
                  className="text-xs font-semibold text-[#4D694E] tracking-wide uppercase"
                />
                {slides.length > 1 && (
                  <span className="text-xs font-mono font-semibold text-[#667567] tabular-nums whitespace-nowrap shrink-0">
                    {String(safeSlideIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                  </span>
                )}
              </div>

              <KineticText
                as="h1"
                text={primaryBanner?.title || 'Shop Verified Pakistani Brands & Electronics'}
                italicWords={['Pakistani', 'Commerce,', 'Electronics', 'Leather', 'Botanical', 'Verified']}
                staggerMs={42}
                baseDelayMs={40}
                triggerOnView={false}
                replayKey={primaryBanner?.id || String(safeSlideIndex)}
                className="text-3xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight text-[#1E291F] leading-[1.12] [text-wrap:balance]"
              />
              <p
                key={primaryBanner?.id || safeSlideIndex}
                className="mt-4 text-sm sm:text-base text-[#475648] leading-relaxed max-w-md transition-opacity duration-300"
              >
                {primaryBanner?.subtitle ||
                  'Discover studio electronics, stitched menswear, handcrafted leather goods, and home essentials with nationwide Cash on Delivery, JazzCash, and Easypaisa.'}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('catalog', { categoryId: primaryBanner?.ctaCategory || 'all' })
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors whitespace-nowrap shrink-0"
                >
                  {primaryBanner?.ctaLabel || 'Browse Marketplace'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('seller-register')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#D6C79E] bg-[#FFF8E6] text-sm font-semibold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors whitespace-nowrap shrink-0"
                >
                  Become a Seller
                </button>
              </div>

              {/* Slide Switcher Indicators */}
              {slides.length > 1 && (
                <div className="flex items-center gap-2 pt-1">
                  {slides.map((slide, idx) => {
                    const isActive = idx === safeSlideIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setActiveSlideIndex(idx)}
                        aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                        aria-current={isActive ? 'true' : undefined}
                        className={`h-2 rounded-full transition-all duration-300 ${
                          isActive
                            ? 'w-8 bg-[#4D694E]'
                            : 'w-2.5 bg-[#D6C79E] hover:bg-[#4D694E]/60'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Picture Slideshow Stage */}
          <div className="lg:col-span-7 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[410px] bg-[#FFF8E6] overflow-hidden group">
            {slides.map((slide, idx) => {
              const isActive = idx === safeSlideIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => onNavigate('catalog', { categoryId: slide.ctaCategory || 'all' })}
                  tabIndex={isActive ? 0 : -1}
                  aria-hidden={!isActive}
                  aria-label={`Open ${slide.ctaLabel || slide.title}`}
                  className={`absolute inset-0 w-full h-full transition-opacity duration-700 ease-out focus-visible:outline-none ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  <ProductImage
                    src={slide.imageUrl || CATALOG_IMAGES.hero}
                    alt={slide.title}
                    className={`w-full h-full object-cover transition-transform duration-[4500ms] ease-out ${
                      isActive ? 'scale-[1.03]' : 'scale-100'
                    }`}
                  />
                </button>
              );
            })}

            {/* Measured Bottom Scrim + Thumbnail & Playback Controls */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  aria-label="Previous slide"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#FFFDF7]/90 border border-[#E6D9B8] text-[#1E291F] flex items-center justify-center shadow-sm hover:bg-[#FFFDF7] hover:text-[#4D694E] transition-colors focus-visible:outline-2 focus-visible:outline-[#4D694E]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextSlide}
                  aria-label="Next slide"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#FFFDF7]/90 border border-[#E6D9B8] text-[#1E291F] flex items-center justify-center shadow-sm hover:bg-[#FFFDF7] hover:text-[#4D694E] transition-colors focus-visible:outline-2 focus-visible:outline-[#4D694E]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 py-3.5 flex items-end justify-between gap-3">
                  {/* Thumbnail Strip */}
                  <div className="flex items-center gap-2 overflow-x-auto">
                    {slides.map((slide, idx) => {
                      const isActive = idx === safeSlideIndex;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setActiveSlideIndex(idx)}
                          aria-label={`Select slide ${idx + 1}: ${slide.title}`}
                          className={`relative w-14 h-9 sm:w-16 sm:h-10 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                            isActive
                              ? 'border-[#FFF3D5] scale-[1.03] shadow-sm'
                              : 'border-white/40 opacity-75 hover:opacity-100'
                          }`}
                        >
                          <ProductImage
                            src={slide.imageUrl || CATALOG_IMAGES.hero}
                            alt={slide.title}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Play / Pause Button */}
                  <button
                    type="button"
                    onClick={() => setIsSlideshowPaused((prev) => !prev)}
                    aria-label={isSlideshowPaused ? 'Play slideshow' : 'Pause slideshow'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-black/55 hover:bg-black/75 text-[#FFFDF7] text-xs font-semibold border border-white/25 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isSlideshowPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Value Proposition Row */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={onOpenDelivery}
            className="bg-[#EEF3EE] border border-[#4D694E]/40 hover:border-[#4D694E] hover:bg-[#DCE6DD] rounded-xl px-4 py-3 flex items-center gap-3 text-left transition-colors"
          >
            <Truck className="w-5 h-5 text-[#4D694E] shrink-0" />
            <div data-kinetic-block className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[#1E291F] truncate">
                Bykea · InDrive · Yango · Courier
              </div>
              <div className="text-xs text-[#354436] truncate">
                {deliveryLocation.city} · {activeDeliveryMeta.courierLabel} (Tap for location & riders →)
              </div>
            </div>
          </button>
          {[
            {
              icon: Wallet,
              title: 'Local Payments',
              sub: 'Cash on Delivery · JazzCash · Easypaisa',
              onClick: onOpenPayments,
            },
            {
              icon: ShieldCheck,
              title: 'Verified Vendors',
              sub: 'Admin-reviewed stores across Pakistan',
              onClick: onOpenVendors,
            },
            {
              icon: CheckCircle2,
              title: '7-Day Returns',
              sub: 'Order tracking & dispute protection',
              onClick: onOpenReturns,
            },
          ].map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={item.onClick}
              className="bg-[#FFFDF7] border border-[#E6D9B8] hover:border-[#4D694E] hover:bg-[#FFF8E6] rounded-xl px-4 py-3 flex items-center gap-3 text-left transition-colors"
            >
              <item.icon className="w-5 h-5 text-[#4D694E] shrink-0" />
              <div data-kinetic-block className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#1E291F] truncate">{item.title}</div>
                <div className="text-xs text-[#667567] truncate">{item.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Admin Sync Prompt shown only to signed-in Admin if Firestore has not been synced yet */}
      {isPreviewCatalog && isAdmin && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6">
          <div className="bg-[#FFFDF7] border border-[#B8CAB9] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#4D694E]">Admin Database Sync</div>
              <p className="text-sm text-[#354436] mt-0.5">
                Starter products are displayed in preview mode. Sync them to Firestore so live checkout, stock updates, and reviews are enabled.
              </p>
              {seedError && <p className="text-xs text-red-600 mt-1">{seedError}</p>}
            </div>

            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedCatalog()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Syncing Catalog...' : 'Sync Catalog to Firestore'}
            </button>
          </div>
        </section>
      )}

      {/* Daraz-style Flash Sale Strip with Live Countdown */}
      {flashProducts.length > 0 && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6">
          <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFE4C6]">
              <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                <div className="inline-flex items-center gap-2 text-[#4D694E] font-extrabold text-lg sm:text-xl">
                  <Zap className="w-5 h-5 fill-current" />
                  <KineticText
                    as="span"
                    text="Flash Sale"
                    italicWords={['Sale']}
                    staggerMs={55}
                    className="font-display"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-[#475648]">
                  <Clock className="w-3.5 h-3.5 text-[#667567]" />
                  <span>Ending in</span>
                  <div className="flex items-center gap-1 font-mono font-bold text-[#FFF3D5] tabular-nums">
                    <span className="px-2 py-1 rounded bg-[#4D694E]">{hours}</span>
                    <span className="text-[#1E291F]">:</span>
                    <span className="px-2 py-1 rounded bg-[#4D694E]">{minutes}</span>
                    <span className="text-[#1E291F]">:</span>
                    <span className="px-2 py-1 rounded bg-[#4D694E]">{seconds}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('catalog', { categoryId: 'all', sellerId: 'all' })}
                className="text-xs font-bold text-[#4D694E] hover:underline inline-flex items-center gap-1"
              >
                Shop All Flash Deals
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {flashProducts.map((product) => (
                <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Curated Marketplace Showcase (Flash Deals / Featured / Best Sellers / Recommended) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <KineticText
              as="h2"
              text="Marketplace Showcase"
              italicWords={['Showcase']}
              staggerMs={55}
              replayKey={activeTab}
              className="text-2xl font-bold text-[#1E291F]"
            />
            <p className="text-sm text-[#475648]">
              Live listings from verified sellers across Karachi, Lahore, and Islamabad
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFE4C6] rounded-xl overflow-x-auto">
            {(
              [
                { id: 'featured', label: 'Featured' },
                { id: 'latest', label: 'New Arrivals' },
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
                    ? 'bg-[#FFFDF7] text-[#1E291F] shadow-sm'
                    : 'text-[#475648] hover:text-[#1E291F]'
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
              <div key={i} className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-xl h-80 animate-pulse" />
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
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-[#D6C79E] bg-[#FFFDF7] text-sm font-semibold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors"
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
          <div className="lg:col-span-7 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <KineticText
                as="h3"
                text="Verified Stores"
                italicWords={['Verified']}
                staggerMs={55}
                className="text-lg font-bold text-[#1E291F]"
              />
              <button
                type="button"
                onClick={() => onNavigate('seller-register')}
                className="text-xs font-semibold text-[#4D694E] hover:underline"
              >
                Open your store
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stores.slice(0, 3).map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() =>
                    onNavigate('catalog', { categoryId: 'all', sellerId: store.sellerId })
                  }
                  className="p-4 rounded-xl border border-[#E6D9B8] bg-[#FFF8E6] hover:border-[#4D694E] hover:bg-[#EEF3EE] flex flex-col justify-between gap-3 text-left transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2 text-[#4D694E] mb-2">
                      <Store className="w-4 h-4" />
                      <span className="text-xs font-semibold text-[#667567]">
                        {store.city || 'Pakistan'}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[#1E291F]">{store.storeName}</h4>
                    <p className="text-xs text-[#475648] mt-1 line-clamp-2">{store.description}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#667567] tabular-nums pt-1">
                    <span>
                      {(store.rating ?? 4.8).toFixed(1)} rating · {store.totalSales ?? 0} orders
                    </span>
                    <span className="font-bold text-[#4D694E]">Visit →</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6">
            <KineticText
              as="h3"
              text="Shop by Category"
              italicWords={['Category']}
              staggerMs={55}
              className="text-lg font-bold text-[#1E291F] mb-4"
            />
            <div className="grid grid-cols-2 gap-3">
              {categories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate('catalog', { categoryId: cat.id, sellerId: 'all' })}
                  className="p-3.5 rounded-xl border border-[#E6D9B8] bg-[#FFF8E6] hover:border-[#4D694E] hover:bg-[#EEF3EE] text-left transition-colors"
                >
                  <div className="text-sm font-semibold text-[#1E291F]">{cat.name}</div>
                  <div className="text-xs text-[#667567] mt-0.5 line-clamp-1">
                    {cat.description || 'Explore verified products'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Recently Viewed Products */}
      {recentlyViewedProducts.length > 0 && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <KineticText
              as="h2"
              text="Recently Viewed"
              italicWords={['Viewed']}
              staggerMs={55}
              className="text-xl font-bold text-[#1E291F]"
            />
            <button
              type="button"
              onClick={() => onNavigate('catalog', { categoryId: 'all', sellerId: 'all' })}
              className="text-xs font-bold text-[#4D694E] hover:underline"
            >
              Browse More →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewedProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
