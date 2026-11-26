import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatPkr } from '../lib/formatters';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

export function CartDrawer({ open, onClose, onCheckout }: CartDrawerProps) {
  const {
    cart,
    settings,
    appliedCoupon,
    cartSubtotalPkr,
    cartDiscountPkr,
    cartShippingPkr,
    cartTotalPkr,
    updateCartQuantity,
    removeFromCart,
    applyCouponCode,
    clearCoupon,
  } = useMarketplace();

  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) return null;

  const remainingForFreeShipping = Math.max(0, settings.freeShippingThresholdPkr - cartSubtotalPkr);

  function handleCouponSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = applyCouponCode(couponInput);
    setCouponMsg(res);
    if (res.ok) setCouponInput('');
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">Shopping Cart</h2>
            <p className="text-xs text-zinc-500 tabular-nums">
              {cart.reduce((s, i) => s + i.quantity, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping cart"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length > 0 && (
          <div className="px-5 py-2.5 bg-orange-50 border-b border-orange-100 text-xs text-zinc-800">
            {remainingForFreeShipping === 0
              ? 'You unlocked free nationwide delivery on this order.'
              : `Add ${formatPkr(remainingForFreeShipping)} more for free shipping across Pakistan.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-stone-100 flex items-center justify-center text-zinc-400 mb-3">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-zinc-900">Your cart is empty</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                Browse electronics, fashion, leather craft, and daily essentials from verified sellers.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.productId}-${item.selectedSize || ''}-${item.selectedColor || ''}`}
                className="flex gap-3.5 pb-4 border-b border-stone-100 last:border-b-0"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                  <ProductImage src={item.image} alt={item.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-zinc-500 truncate">{item.storeName}</div>
                  <h4 className="text-sm font-semibold text-zinc-900 line-clamp-2 leading-snug">
                    {item.name}
                  </h4>
                  {(item.selectedSize || item.selectedColor) && (
                    <div className="text-xs text-zinc-500 mt-0.5">
                      {[item.selectedSize, item.selectedColor].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#f85606] tabular-nums">
                      {formatPkr(item.unitPricePkr * item.quantity)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() =>
                          updateCartQuantity(
                            item.productId,
                            item.quantity - 1,
                            item.selectedSize,
                            item.selectedColor
                          )
                        }
                        className="w-7 h-7 rounded border border-stone-200 flex items-center justify-center text-zinc-700 hover:bg-stone-100"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() =>
                          updateCartQuantity(
                            item.productId,
                            item.quantity + 1,
                            item.selectedSize,
                            item.selectedColor
                          )
                        }
                        className="w-7 h-7 rounded border border-stone-200 flex items-center justify-center text-zinc-700 hover:bg-stone-100"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() =>
                          removeFromCart(item.productId, item.selectedSize, item.selectedColor)
                        }
                        className="w-7 h-7 rounded flex items-center justify-center text-zinc-400 hover:text-red-600 ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-stone-200 p-5 bg-stone-50 space-y-4">
            <form onSubmit={handleCouponSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. ZENVORA10)"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-mono uppercase focus:outline-none focus:border-[#f85606]"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 shrink-0"
              >
                Apply
              </button>
            </form>

            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg">
                <span>
                  Applied: <strong>{appliedCoupon.code}</strong> (-{formatPkr(cartDiscountPkr)})
                </span>
                <button type="button" onClick={clearCoupon} className="underline font-medium">
                  Remove
                </button>
              </div>
            )}

            {couponMsg && !appliedCoupon && (
              <p className={`text-xs ${couponMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                {couponMsg.message}
              </p>
            )}

            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatPkr(cartSubtotalPkr)}</span>
              </div>
              {cartDiscountPkr > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatPkr(cartDiscountPkr)}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>Shipping</span>
                <span>{cartShippingPkr === 0 ? 'Free' : formatPkr(cartShippingPkr)}</span>
              </div>
              <div className="flex justify-between font-bold text-zinc-900 pt-2 border-t border-stone-200 text-base">
                <span>Total</span>
                <span className="text-[#f85606]">{formatPkr(cartTotalPkr)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="w-full py-3 rounded-xl bg-[#f85606] text-white text-sm font-bold hover:bg-[#e04a00] transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
