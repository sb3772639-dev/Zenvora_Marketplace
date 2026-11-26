import { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { MarketplaceProvider } from './context/MarketplaceContext';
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
import type { AppView, Product } from './types/marketplace';

function MarketplaceShell() {
  const [view, setView] = useState<AppView>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  function handleNavigate(nextView: AppView, opts?: { categoryId?: string }) {
    if (opts?.categoryId) {
      setSelectedCategoryId(opts.categoryId);
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectProduct(product: Product) {
    setSelectedProduct(product);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-zinc-900">
      <Header
        currentView={view}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNavigate={handleNavigate}
        onSelectProduct={handleSelectProduct}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {view === 'catalog' && (
          <CatalogView
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {view === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            onBack={() => handleNavigate('catalog')}
            onSelectProduct={handleSelectProduct}
            onBuyNow={() => handleNavigate('checkout')}
            onOpenAuth={() => setAuthOpen(true)}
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
          />
        )}

        {view === 'seller-register' && (
          <SellerRegisterView
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'seller-dashboard' && (
          <SellerDashboardView onNavigate={handleNavigate} />
        )}

        {view === 'admin' && <AdminDashboardView />}

        {(view === 'about' || view === 'faq' || view === 'contact' || view === 'policies') && (
          <InfoPagesView view={view} />
        )}
      </main>

      <Footer onNavigate={(v) => handleNavigate(v)} />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCheckout={() => handleNavigate('checkout')}
      />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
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
