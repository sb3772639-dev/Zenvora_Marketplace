import React, { useMemo, useState } from 'react';
import {
  Bell,
  LogOut,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatPkr, effectivePrice } from '../lib/formatters';
import type { AppView, Product } from '../types/marketplace';

interface HeaderProps {
  currentView: AppView;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (view: AppView, opts?: { categoryId?: string }) => void;
  onSelectProduct: (product: Product) => void;
  onOpenCart: () => void;
  onOpenAuth: () => void;
}

export function Header({
  currentView,
  searchQuery,
  onSearchChange,
  onNavigate,
  onSelectProduct,
  onOpenCart,
  onOpenAuth,
}: HeaderProps) {
  const { firebaseUser, isAdmin, isApprovedSeller, notifications, logout } = useAuth();
  const { products, cart, settings } = useMarketplace();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-xl font-extrabold tracking-tight text-[#f85606] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f85606] rounded"
        >
          {settings.marketplaceName === 'Zenvora Marketplace' ? 'ZENVORA' : settings.marketplaceName}
        </button>

        {/* Search Input with Live Database Suggestions */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xl hidden sm:block">
          <div className="flex items-center bg-stone-100 border border-stone-200 rounded-lg focus-within:border-[#f85606] focus-within:bg-white transition-colors">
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
              className="w-full bg-transparent px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search products"
              className="px-3.5 py-2 bg-[#f85606] text-white rounded-r-lg hover:bg-[#e04a00] transition-colors shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-stone-200 rounded-xl shadow-lg overflow-hidden z-50">
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={() => {
                    setShowSuggestions(false);
                    onSelectProduct(item);
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-stone-50 border-b border-stone-100 last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-900 truncate">{item.name}</div>
                    <div className="text-xs text-zinc-500 truncate">
                      {item.categoryName} · {item.storeName}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#f85606] tabular-nums shrink-0">
                    {formatPkr(effectivePrice(item.pricePkr, item.discountPricePkr))}
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-zinc-700">
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className={`whitespace-nowrap shrink-0 hover:text-[#f85606] transition-colors ${
              currentView === 'catalog' ? 'text-[#f85606] font-semibold' : ''
            }`}
          >
            Marketplace
          </button>
          <button
            type="button"
            onClick={() => onNavigate(isApprovedSeller ? 'seller-dashboard' : 'seller-register')}
            className={`whitespace-nowrap shrink-0 hover:text-[#f85606] transition-colors ${
              currentView === 'seller-dashboard' || currentView === 'seller-register'
                ? 'text-[#f85606] font-semibold'
                : ''
            }`}
          >
            {isApprovedSeller ? 'Seller Center' : 'Sell on Zenvora'}
          </button>
          <button
            type="button"
            onClick={() => (firebaseUser ? onNavigate('account') : onOpenAuth())}
            className={`whitespace-nowrap shrink-0 hover:text-[#f85606] transition-colors ${
              currentView === 'account' ? 'text-[#f85606] font-semibold' : ''
            }`}
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => onNavigate('faq')}
            className={`whitespace-nowrap shrink-0 hover:text-[#f85606] transition-colors ${
              currentView === 'faq' ? 'text-[#f85606] font-semibold' : ''
            }`}
          >
            Help
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`whitespace-nowrap shrink-0 hover:text-[#f85606] transition-colors ${
                currentView === 'admin' ? 'text-[#f85606] font-semibold' : ''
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
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-stone-200 text-xs font-semibold text-zinc-800 hover:border-[#f85606] transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-4 h-4 text-[#f85606]" />
                <span className="max-w-[110px] truncate hidden md:inline">
                  {firebaseUser.displayName || firebaseUser.email?.split('@')[0]}
                </span>
                {unreadNotifications > 0 && (
                  <span className="text-[11px] font-bold text-[#f85606] tabular-nums">
                    ({unreadNotifications})
                  </span>
                )}
              </button>

              {showMenu && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-white border border-stone-200 rounded-xl shadow-lg py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onNavigate('account');
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-zinc-700 hover:bg-stone-50 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-zinc-500" />
                      My Account & Orders
                    </span>
                    {unreadNotifications > 0 && (
                      <span className="text-xs font-bold text-[#f85606] tabular-nums">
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
                    className="w-full px-4 py-2 text-left text-sm text-zinc-700 hover:bg-stone-50 flex items-center gap-2"
                  >
                    <Store className="w-4 h-4 text-zinc-500" />
                    {isApprovedSeller ? 'Seller Dashboard' : 'Become a Seller'}
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        onNavigate('admin');
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-zinc-700 hover:bg-stone-50 flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#f85606]" />
                      Admin Control Panel
                    </button>
                  )}

                  <div className="my-1 border-t border-stone-100" />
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
              className="px-3.5 py-2 rounded-lg border border-stone-200 text-xs font-semibold text-zinc-800 hover:border-[#f85606] hover:text-[#f85606] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Open shopping cart"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#f85606] text-white text-xs font-semibold hover:bg-[#e04a00] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="tabular-nums">{cartCount}</span>
          </button>
        </div>
      </div>

      {/* Compact Mobile Search Bar */}
      <div className="sm:hidden px-4 pb-3 border-t border-stone-100 pt-2">
        <form onSubmit={handleSearchSubmit} className="flex items-center bg-stone-100 border border-stone-200 rounded-lg focus-within:border-[#f85606] focus-within:bg-white">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search products in PKR..."
            className="w-full bg-transparent px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search marketplace"
            className="px-3 py-1.5 bg-[#f85606] text-white rounded-r-lg shrink-0"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>
    </header>
  );
}
