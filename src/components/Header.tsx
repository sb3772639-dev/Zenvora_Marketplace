import React, { useMemo, useState } from 'react';
import {
  Bell,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatPkr, effectivePrice } from '../lib/formatters';
import type { AppView, Product } from '../types/marketplace';
import { ZenvoraLogo } from './ZenvoraLogo';

interface HeaderProps {
  currentView: AppView;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (view: AppView, opts?: { categoryId?: string }) => void;
  onSelectProduct: (product: Product) => void;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  onOpenDelivery: () => void;
}

export function Header({
  currentView,
  searchQuery,
  onSearchChange,
  onNavigate,
  onSelectProduct,
  onOpenCart,
  onOpenAuth,
  onOpenDelivery,
}: HeaderProps) {
  const { firebaseUser, isAdmin, isApprovedSeller, notifications, logout } = useAuth();
  const { products, cart, settings, deliveryLocation } = useMarketplace();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, searchQuery]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowSuggestions(false);
    onNavigate('catalog');
  }

  return (
    <header className="sticky top-0 z-40 bg-[#FFFDF7]/95 backdrop-blur border-b border-[#E6D9B8]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="Zenvora Home"
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D694E] rounded-lg py-1"
        >
          <ZenvoraLogo
            variant="light"
            size="md"
            label={settings.marketplaceName === 'Zenvora Marketplace' ? 'ZENVORA' : settings.marketplaceName}
          />
        </button>

        {/* Search Input with Live Database Suggestions */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xl hidden sm:block">
          <div className="flex items-center bg-[#FFF8E6] border border-[#D6C79E] rounded-lg focus-within:border-[#4D694E] focus-within:bg-[#FFFDF7] transition-colors">
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Search electronics, fashion, home essentials in PKR..."
              className="w-full bg-transparent px-3.5 py-2 text-sm text-[#1E291F] placeholder:text-[#667567] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search products"
              className="px-3.5 py-2 bg-[#4D694E] text-[#FFF3D5] rounded-r-lg hover:bg-[#3B523C] transition-colors shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#FFFDF7] border border-[#E6D9B8] rounded-xl shadow-lg overflow-hidden z-50">
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={() => {
                    setShowSuggestions(false);
                    onSelectProduct(item);
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FFF8E6] border-b border-[#EFE4C6] last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#1E291F] truncate">{item.name}</div>
                    <div className="text-xs text-[#667567] truncate">
                      {item.categoryName} · {item.storeName}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#4D694E] tabular-nums shrink-0">
                    {formatPkr(effectivePrice(item.pricePkr, item.discountPricePkr))}
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#354436]">
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            style={{ '--zv-delay': '40ms' } as React.CSSProperties}
            className={`zv-nav-glide whitespace-nowrap shrink-0 hover:text-[#4D694E] transition-colors ${
              currentView === 'catalog' ? 'text-[#4D694E] font-semibold' : ''
            }`}
          >
            Marketplace
          </button>
          <button
            type="button"
            onClick={() => onNavigate(isApprovedSeller ? 'seller-dashboard' : 'seller-register')}
            style={{ '--zv-delay': '85ms' } as React.CSSProperties}
            className={`zv-nav-glide whitespace-nowrap shrink-0 hover:text-[#4D694E] transition-colors ${
              currentView === 'seller-dashboard' || currentView === 'seller-register'
                ? 'text-[#4D694E] font-semibold'
                : ''
            }`}
          >
            {isApprovedSeller ? 'Seller Center' : 'Sell on Zenvora'}
          </button>
          <button
            type="button"
            onClick={() => (firebaseUser ? onNavigate('account') : onOpenAuth())}
            style={{ '--zv-delay': '130ms' } as React.CSSProperties}
            className={`zv-nav-glide whitespace-nowrap shrink-0 hover:text-[#4D694E] transition-colors ${
              currentView === 'account' ? 'text-[#4D694E] font-semibold' : ''
            }`}
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => onNavigate('faq')}
            style={{ '--zv-delay': '175ms' } as React.CSSProperties}
            className={`zv-nav-glide whitespace-nowrap shrink-0 hover:text-[#4D694E] transition-colors ${
              currentView === 'faq' ? 'text-[#4D694E] font-semibold' : ''
            }`}
          >
            Help
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              style={{ '--zv-delay': '220ms' } as React.CSSProperties}
              className={`zv-nav-glide whitespace-nowrap shrink-0 hover:text-[#4D694E] transition-colors ${
                currentView === 'admin' ? 'text-[#4D694E] font-semibold' : ''
              }`}
            >
              Admin
            </button>
          )}
        </nav>

        {/* Zone 3: Account & Cart Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          {firebaseUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMenu((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-xs font-semibold text-[#1E291F] hover:border-[#4D694E] transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-4 h-4 text-[#4D694E]" />
                <span className="max-w-[110px] truncate hidden md:inline">
                  {firebaseUser.displayName || firebaseUser.email?.split('@')[0]}
                </span>
                {unreadNotifications > 0 && (
                  <span className="text-[11px] font-bold text-[#4D694E] tabular-nums">
                    ({unreadNotifications})
                  </span>
                )}
              </button>

              {showMenu && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-[#FFFDF7] border border-[#E6D9B8] rounded-xl shadow-lg py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onNavigate('account');
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-[#354436] hover:bg-[#FFF8E6] flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#667567]" />
                      My Account & Orders
                    </span>
                    {unreadNotifications > 0 && (
                      <span className="text-xs font-bold text-[#4D694E] tabular-nums">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onNavigate(isApprovedSeller ? 'seller-dashboard' : 'seller-register');
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-[#354436] hover:bg-[#FFF8E6] flex items-center gap-2"
                  >
                    <Store className="w-4 h-4 text-[#667567]" />
                    {isApprovedSeller ? 'Seller Dashboard' : 'Become a Seller'}
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        onNavigate('admin');
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-[#354436] hover:bg-[#FFF8E6] flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#4D694E]" />
                      Admin Control Panel
                    </button>
                  )}

                  <div className="my-1 border-t border-[#EFE4C6]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      void logout();
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-xs font-semibold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDelivery}
            aria-label="Delivery and location options"
            title="Set delivery rider & location"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-xs font-semibold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-[#4D694E]" />
            <span className="max-w-[78px] truncate hidden sm:inline">
              {deliveryLocation.city}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Open shopping cart"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#4D694E] text-[#FFF3D5] text-xs font-semibold hover:bg-[#3B523C] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="tabular-nums">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors shrink-0"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileNavOpen && (
        <div className="lg:hidden border-t border-[#EFE4C6] bg-[#FFFDF7] px-4 py-3 space-y-1.5">
          {[
            { label: 'Marketplace Catalog', action: () => onNavigate('catalog') },
            {
              label: isApprovedSeller ? 'Seller Center' : 'Sell on Zenvora (10% Commission)',
              action: () => onNavigate(isApprovedSeller ? 'seller-dashboard' : 'seller-register'),
            },
            {
              label: 'Orders & Live Tracking',
              action: () => (firebaseUser ? onNavigate('account') : onOpenAuth()),
            },
            { label: `Delivery & GPS Location (${deliveryLocation.city})`, action: onOpenDelivery },
            { label: 'Help & FAQ', action: () => onNavigate('faq') },
            { label: 'Policies & Returns', action: () => onNavigate('policies') },
            { label: 'Contact Support', action: () => onNavigate('contact') },
            ...(isAdmin ? [{ label: 'Admin Control Panel', action: () => onNavigate('admin') }] : []),
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                item.action();
              }}
              className="w-full px-3 py-2 rounded-lg text-left text-sm font-medium text-[#354436] hover:bg-[#FFF8E6] hover:text-[#4D694E] transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Compact Mobile Search Bar */}
      <div className="sm:hidden px-4 pb-3 border-t border-[#EFE4C6] pt-2">
        <form onSubmit={handleSearchSubmit} className="flex items-center bg-[#FFF8E6] border border-[#D6C79E] rounded-lg focus-within:border-[#4D694E] focus-within:bg-[#FFFDF7]">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search products in PKR..."
            className="w-full bg-transparent px-3 py-1.5 text-sm text-[#1E291F] placeholder:text-[#667567] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search marketplace"
            className="px-3 py-1.5 bg-[#4D694E] text-[#FFF3D5] rounded-r-lg shrink-0"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>
    </header>
  );
}
