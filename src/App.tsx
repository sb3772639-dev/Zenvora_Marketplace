import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Home, Scale, X } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { ProductDetailView } from './components/ProductDetailView';
import { CheckoutView } from './components/CheckoutView';
import { CustomerAccountView } from './components/CustomerAccountView';
import { SellerRegisterView } from './components/SellerRegisterView';
import { SellerDashboardView } from './components/SellerDashboardView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { InfoPagesView } from './components/InfoPagesView';
import { CartDrawer } from './components/CartDrawer';
import { AuthModal } from './components/AuthModal';
import { DeliveryModal } from './components/DeliveryModal';
import { QuickViewModal } from './components/QuickViewModal';
import { CompareModal } from './components/CompareModal';
import {
  PaymentOptionsModal,
  ReturnsTrackingModal,
  VerifiedVendorsModal,
} from './components/MarketplaceFeatureModals';
import { WhatsAppButton } from './components/WhatsAppButton';
import {
  applyFontAutomationToDocument,
  loadFontAutomationConfig,
  saveFontAutomationConfig,
  setupAutoTypographyMotion,
  type FontAutomationConfig,
} from './lib/fontAutomation';
import type { AppView, Product } from './types/marketplace';

interface NavEntry {
  view: AppView;
  categoryId: string;
  sellerId: string;
  product: Product | null;
}

const VIEW_LABELS: Record<AppView, string> = {
  home: 'Home',
  catalog: 'Marketplace',
  product: 'Product Details',
  checkout: 'Checkout',
  account: 'My Account & Orders',
  'seller-register': 'Become a Seller',
  'seller-dashboard': 'Seller Dashboard',
  admin: 'Admin Control Panel',
  about: 'About Zenvora',
  faq: 'Help & FAQ',
  contact: 'Contact Support',
  policies: 'Marketplace Policies',
};

function MarketplaceShell() {
  const {
    recordProductView,
    categories,
    quickViewProduct,
    setQuickViewProduct,
    compareIds,
    clearCompare,
    cartFeedback,
    clearCartFeedback,
  } = useMarketplace();
  const [view, setView] = useState<AppView>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [selectedSellerId, setSelectedSellerId] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [historyStack, setHistoryStack] = useState<NavEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [vendorsOpen, setVendorsOpen] = useState(false);
  const [returnsOpen, setReturnsOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<'orders' | 'track'>('orders');
  const [fontConfig, setFontConfig] = useState<FontAutomationConfig>(() => loadFontAutomationConfig());
  const historyRef = useRef<NavEntry[]>([]);
  historyRef.current = historyStack;
  const skipNextPopRef = useRef(false);
  const appShellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const activeCategoryId =
      view === 'product' && selectedProduct ? selectedProduct.categoryId : selectedCategoryId;

    const syncTypography = () => {
      applyFontAutomationToDocument({
        config: fontConfig,
        view,
        categoryId: activeCategoryId,
        categories,
      });
    };

    syncTypography();
    window.addEventListener('resize', syncTypography, { passive: true });
    return () => window.removeEventListener('resize', syncTypography);
  }, [fontConfig, view, selectedCategoryId, selectedProduct, categories]);

  useEffect(() => {
    return setupAutoTypographyMotion(appShellRef.current, fontConfig.motion);
  }, [view, selectedProduct?.id, selectedCategoryId, selectedSellerId, fontConfig.motion]);

  function handleFontConfigChange(next: FontAutomationConfig) {
    setFontConfig(next);
    saveFontAutomationConfig(next);
  }

  const handleBack = useCallback((fromPopState = false) => {
    const stack = historyRef.current;
    if (stack.length > 0) {
      const prev = stack[stack.length - 1];
      setHistoryStack(stack.slice(0, -1));
      setView(prev.view);
      setSelectedCategoryId(prev.categoryId);
      setSelectedSellerId(prev.sellerId);
      setSelectedProduct(prev.product);
    } else {
      setView('home');
    }
    if (!fromPopState && window.history.state?.zenvoraNav) {
      skipNextPopRef.current = true;
      window.history.back();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      if (skipNextPopRef.current) {
        skipNextPopRef.current = false;
        return;
      }
      if (historyRef.current.length > 0) {
        handleBack(true);
      } else {
        setView('home');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleBack]);

  function pushCurrentSnapshot(
    nextView: AppView,
    nextCategoryId: string,
    nextSellerId: string,
    nextProductId?: string
  ) {
    if (
      nextView === view &&
      nextCategoryId === selectedCategoryId &&
      nextSellerId === selectedSellerId &&
      nextProductId === selectedProduct?.id
    ) {
      return;
    }
    setHistoryStack((prev) => [
      ...prev.slice(-24),
      {
        view,
        categoryId: selectedCategoryId,
        sellerId: selectedSellerId,
        product: selectedProduct,
      },
    ]);
    try {
      window.history.pushState({ zenvoraNav: true, view: nextView }, '');
    } catch {
      // Ignore if pushState is restricted in sandboxed frame
    }
  }

  function handleNavigate(
    nextView: AppView,
    opts?: { categoryId?: string; sellerId?: string; accountTab?: 'orders' | 'track' }
  ) {
    const nextCategory = opts?.categoryId ?? selectedCategoryId;
    const nextSeller = opts?.sellerId ?? selectedSellerId;
    pushCurrentSnapshot(nextView, nextCategory, nextSeller, selectedProduct?.id);
    if (opts?.categoryId !== undefined) {
      setSelectedCategoryId(opts.categoryId);
    }
    if (opts?.sellerId !== undefined) {
      setSelectedSellerId(opts.sellerId);
    }
    if (nextView === 'account') {
      setAccountTab(opts?.accountTab || 'orders');
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectProduct(product: Product) {
    pushCurrentSnapshot('product', selectedCategoryId, selectedSellerId, product.id);
    recordProductView(product.id);
    setSelectedProduct(product);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const previousEntry = historyStack[historyStack.length - 1];
  const backLabel = previousEntry ? `Back to ${VIEW_LABELS[previousEntry.view]}` : 'Back to Home';

  return (
    <div ref={appShellRef} className="min-h-screen flex flex-col bg-[#FFF3D5] text-[#1E291F]">
      <Header
        currentView={view}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNavigate={handleNavigate}
        onSelectProduct={handleSelectProduct}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenDelivery={() => setDeliveryOpen(true)}
      />

      {view !== 'home' && (
        <div className="bg-[#FFFDF7]/90 border-b border-[#E6D9B8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => handleBack(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6D9B8] bg-[#FFFDF7] text-xs font-semibold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel}</span>
              </button>

              {previousEntry && previousEntry.view !== 'home' && (
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#475648] hover:text-[#4D694E] hover:bg-[#FFF8E6] transition-colors shrink-0"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Home</span>
                </button>
              )}
            </div>

            <span className="text-xs font-medium text-[#667567] truncate">
              {view === 'product' && selectedProduct ? selectedProduct.name : VIEW_LABELS[view]}
            </span>
          </div>
        </div>
      )}

      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onOpenDelivery={() => setDeliveryOpen(true)}
            onOpenPayments={() => setPaymentsOpen(true)}
            onOpenVendors={() => setVendorsOpen(true)}
            onOpenReturns={() => setReturnsOpen(true)}
          />
        )}

        {view === 'catalog' && (
          <CatalogView
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            selectedSellerId={selectedSellerId}
            onSelectSeller={setSelectedSellerId}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {view === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            onSelectProduct={handleSelectProduct}
            onVisitStore={(sellerId) =>
              handleNavigate('catalog', { categoryId: 'all', sellerId })
            }
            onBuyNow={() => handleNavigate('checkout')}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenDelivery={() => setDeliveryOpen(true)}
          />
        )}

        {view === 'checkout' && (
          <CheckoutView
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'account' && (
          <CustomerAccountView
            onSelectProduct={handleSelectProduct}
            onOpenAuth={() => setAuthOpen(true)}
            initialTab={accountTab}
          />
        )}

        {view === 'seller-register' && (
          <SellerRegisterView
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'seller-dashboard' && (
          <SellerDashboardView
            onNavigate={handleNavigate}
            onVisitStore={(sellerId) =>
              handleNavigate('catalog', { categoryId: 'all', sellerId })
            }
          />
        )}

        {view === 'admin' && <AdminDashboardView />}

        {(view === 'about' || view === 'faq' || view === 'contact' || view === 'policies') && (
          <InfoPagesView view={view} />
        )}
      </main>

      <Footer
        onNavigate={(v) => handleNavigate(v)}
        fontConfig={fontConfig}
        onFontConfigChange={handleFontConfigChange}
      />

      <WhatsAppButton currentView={view} selectedProduct={selectedProduct} />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCheckout={() => handleNavigate('checkout')}
        onOpenDelivery={() => {
          setCartOpen(false);
          setDeliveryOpen(true);
        }}
      />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

      <DeliveryModal
        open={deliveryOpen}
        onClose={() => setDeliveryOpen(false)}
        onCheckout={() => handleNavigate('checkout')}
        onBrowse={() => handleNavigate('catalog', { categoryId: 'all' })}
      />

      <PaymentOptionsModal
        open={paymentsOpen}
        onClose={() => setPaymentsOpen(false)}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <VerifiedVendorsModal
        open={vendorsOpen}
        onClose={() => setVendorsOpen(false)}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <ReturnsTrackingModal
        open={returnsOpen}
        onClose={() => setReturnsOpen(false)}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onOpenFullProduct={handleSelectProduct}
        onBuyNow={() => handleNavigate('checkout')}
      />

      <CompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        onSelectProduct={handleSelectProduct}
      />

      {compareIds.length > 0 && !compareOpen && (
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#263627] text-[#FFF3D5] shadow-xl border border-[#4D694E] text-xs">
          <Scale className="w-4 h-4 text-[#FFF3D5]" />
          <span className="font-semibold tabular-nums">
            {compareIds.length}/4 selected to compare
          </span>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="px-3 py-1 rounded-lg bg-[#FFF3D5] text-[#1E291F] font-bold hover:bg-[#FFE8B3] transition-colors"
          >
            Compare Now
          </button>
          <button
            type="button"
            onClick={clearCompare}
            aria-label="Clear compare list"
            className="p-1 text-[#FFF3D5]/80 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {cartFeedback && !cartOpen && (
        <div className="fixed top-20 right-4 z-40 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#FFFDF7] text-[#1E291F] shadow-xl border border-[#4D694E] text-xs max-w-xs">
          <CheckCircle2 className="w-4 h-4 text-[#4D694E] shrink-0" />
          <span className="font-semibold truncate">{cartFeedback}</span>
          <button
            type="button"
            onClick={() => {
              clearCartFeedback();
              setCartOpen(true);
            }}
            className="font-bold text-[#4D694E] hover:underline shrink-0"
          >
            Cart
          </button>
          <button
            type="button"
            onClick={clearCartFeedback}
            aria-label="Dismiss notification"
            className="text-[#667567] hover:text-[#1E291F]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MarketplaceProvider>
          <MarketplaceShell />
        </MarketplaceProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
export default App;
