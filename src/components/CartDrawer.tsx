import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { DELIVERY_OPTIONS, getDeliveryFeePkr } from '../lib/deliveryPartners';
import { formatPkr } from '../lib/formatters';
import { KineticText } from './KineticText';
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
    deliveryMethod,
    setDeliveryMethod,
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
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1E291F]/50">
      <div className="bg-[#FFFDF7] w-full max-w-md h-full flex flex-col shadow-2xl border-l border-[#E6D9B8]">
        <div className="px-5 py-4 border-b border-[#E6D9B8] flex items-center justify-between">
          <div>
            <KineticText
              as="h2"
              text="Shopping Cart"
              italicWords={['Cart']}
              staggerMs={55}
              replayKey={String(open)}
              triggerOnView={false}
              className="text-lg font-bold text-[#1E291F]"
            />
            <p className="text-xs text-[#667567] tabular-nums">
              {cart.reduce((s, i) => s + i.quantity, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping cart"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#FFF8E6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length > 0 && (
          <div className="px-5 py-2.5 bg-[#EEF3EE] border-b border-[#C5D5C6] text-xs text-[#1E291F] flex items-center justify-between gap-2">
            <span>
              {deliveryMethod === 'standard'
                ? remainingForFreeShipping === 0
                  ? 'Free Standard Courier unlocked on this order.'
                  : `Add ${formatPkr(remainingForFreeShipping)} more for free Standard Courier.`
                : 'Same-day Bykea / InDrive / Yango rider charges apply.'}
            </span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-[#FFF8E6] border border-[#E6D9B8] flex items-center justify-center text-[#4D694E] mb-3">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[#1E291F]">Your cart is empty</p>
              <p className="text-xs text-[#667567] mt-1 max-w-xs">
                Browse electronics, fashion, leather craft, and daily essentials from verified sellers.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.productId}-${item.selectedSize || ''}-${item.selectedColor || ''}`}
                className="flex gap-3.5 pb-4 border-b border-[#EFE4C6] last:border-b-0"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#FFF8E6] border border-[#E6D9B8] shrink-0">
                  <ProductImage src={item.image} alt={item.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-[#667567] truncate">{item.storeName}</div>
                  <h4 className="text-sm font-semibold text-[#1E291F] line-clamp-2 leading-snug">
                    {item.name}
                  </h4>
                  {(item.selectedSize || item.selectedColor) && (
                    <div className="text-xs text-[#667567] mt-0.5">
                      {[item.selectedSize, item.selectedColor].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#4D694E] tabular-nums">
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
                        className="w-7 h-7 rounded border border-[#D6C79E] flex items-center justify-center text-[#354436] hover:bg-[#FFF8E6]"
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
                        className="w-7 h-7 rounded border border-[#D6C79E] flex items-center justify-center text-[#354436] hover:bg-[#FFF8E6]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() =>
                          removeFromCart(item.productId, item.selectedSize, item.selectedColor)
                        }
                        className="w-7 h-7 rounded flex items-center justify-center text-[#667567] hover:text-red-600 ml-1"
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
          <div className="border-t border-[#E6D9B8] p-5 bg-[#FFF8E6] space-y-4">
            <form onSubmit={handleCouponSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-[#667567] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. ZENVORA10)"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-xs font-mono uppercase focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#263627] text-[#FFF3D5] text-xs font-semibold hover:bg-[#3B523C] shrink-0"
              >
                Apply
              </button>
            </form>

            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs bg-[#EEF3EE] border border-[#C5D5C6] text-[#2B3D2C] px-3 py-1.5 rounded-lg">
                <span>
                  Applied: <strong>{appliedCoupon.code}</strong> (-{formatPkr(cartDiscountPkr)})
                </span>
                <button type="button" onClick={clearCoupon} className="underline font-medium">
                  Remove
                </button>
              </div>
            )}

            {couponMsg && !appliedCoupon && (
              <p className={`text-xs ${couponMsg.ok ? 'text-[#4D694E]' : 'text-red-600'}`}>
                {couponMsg.message}
              </p>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#354436]">
                <Truck className="w-3.5 h-3.5 text-[#4D694E]" />
                <span>Delivery Partner (Rider / Courier)</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DELIVERY_OPTIONS.map((opt) => {
                  const fee = getDeliveryFeePkr(opt.id, cartSubtotalPkr, settings);
                  const active = deliveryMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDeliveryMethod(opt.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors ${
                        active
                          ? 'bg-[#4D694E] text-[#FFF3D5] border-[#4D694E]'
                          : 'bg-[#FFFDF7] text-[#354436] border-[#D6C79E] hover:border-[#4D694E]'
                      }`}
                    >
                      <div className="font-bold truncate">{opt.courierLabel}</div>
                      <div className={`tabular-nums ${active ? 'text-[#FFF3D5]/90' : 'text-[#667567]'}`}>
                        {fee === 0 ? 'Free' : formatPkr(fee)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-[#475648]">
                <span>Subtotal</span>
                <span>{formatPkr(cartSubtotalPkr)}</span>
              </div>
              {cartDiscountPkr > 0 && (
                <div className="flex justify-between text-[#4D694E] font-medium">
                  <span>Discount</span>
                  <span>-{formatPkr(cartDiscountPkr)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#475648]">
                <span>Delivery Charges</span>
                <span>{cartShippingPkr === 0 ? 'Free' : formatPkr(cartShippingPkr)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#1E291F] pt-2 border-t border-[#E6D9B8] text-base">
                <span>Total</span>
                <span className="text-[#4D694E]">{formatPkr(cartTotalPkr)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="w-full py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
