import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Heart,
  Minus,
  Plus,
  Scale,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getDeliveryFeePkr, getDeliveryOptionMeta } from '../lib/deliveryPartners';
import { computeDiscountPercent, effectivePrice, formatPkr } from '../lib/formatters';
import type { Product } from '../types/marketplace';
import { ProductImageSlides } from './ProductImageSlides';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onOpenFullProduct: (product: Product) => void;
  onBuyNow: () => void;
}

export function QuickViewModal({
  product,
  onClose,
  onOpenFullProduct,
  onBuyNow,
}: QuickViewModalProps) {
  const {
    addToCart,
    toggleWishlist,
    wishlistIds,
    compareIds,
    toggleCompare,
    settings,
    deliveryMethod,
    deliveryLocation,
  } = useMarketplace();

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!product) return;
    setSelectedSize(product.sizes?.[0] || '');
    setSelectedColor(product.colors?.[0] || '');
    setQty(1);
  }, [product]);

  if (!product) return null;

  const finalPrice = effectivePrice(product.pricePkr, product.discountPricePkr);
  const discountPct = computeDiscountPercent(product.pricePkr, product.discountPricePkr);
  const outOfStock = product.stock <= 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const deliveryFee = getDeliveryFeePkr(deliveryMethod, finalPrice * qty, settings);
  const deliveryMeta = getDeliveryOptionMeta(deliveryMethod);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E291F]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
    >
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#E6D9B8] bg-[#FFF8E6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#475648] truncate">
            <Store className="w-4 h-4 text-[#4D694E] shrink-0" />
            <span className="font-semibold text-[#1E291F] truncate">{product.storeName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.categoryName}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#EFE4C6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 overflow-y-auto">
          <div className="md:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#FFF8E6] border border-[#E6D9B8]">
              <ProductImageSlides
                images={product.images}
                alt={product.name}
                categoryName={product.categoryName}
                variant="gallery"
                autoPlay
              />
            </div>
          </div>

          <div className="md:col-span-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#667567]">
                <span>{product.brand}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">SKU {product.sku}</span>
              </div>

              <h2 className="text-xl font-extrabold text-[#1E291F] leading-snug">
                {product.name}
              </h2>

              <div className="flex items-center gap-2.5 text-xs text-[#475648] tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1E291F]">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {(product.rating ?? 4.8).toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{product.soldCount ?? 0} sold</span>
                <span aria-hidden="true">·</span>
                <span className={outOfStock ? 'text-red-600 font-semibold' : 'text-[#4D694E] font-semibold'}>
                  {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] flex items-baseline gap-2.5 tabular-nums">
                <span className="text-2xl font-extrabold text-[#4D694E]">
                  {formatPkr(finalPrice)}
                </span>
                {discountPct > 0 && (
                  <>
                    <span className="text-sm line-through text-[#8B988C]">
                      {formatPkr(product.pricePkr)}
                    </span>
                    <span className="text-xs font-bold text-[#4D694E]">-{discountPct}%</span>
                  </>
                )}
              </div>

              {product.sizes && product.sizes.length > 0 && (
                <div>
                  <div className="text-xs font-bold text-[#354436] mb-1.5">Size / Option</div>
                  <div className="flex flex-wrap gap-1.5">
                    {product.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                          selectedSize === size
                            ? 'border-[#4D694E] bg-[#EEF3EE] text-[#4D694E]'
                            : 'border-[#D6C79E] text-[#354436] hover:border-[#4D694E]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {product.colors && product.colors.length > 0 && (
                <div>
                  <div className="text-xs font-bold text-[#354436] mb-1.5">Color</div>
                  <div className="flex flex-wrap gap-1.5">
                    {product.colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                          selectedColor === color
                            ? 'border-[#4D694E] bg-[#EEF3EE] text-[#4D694E]'
                            : 'border-[#D6C79E] text-[#354436] hover:border-[#4D694E]'
                        }`}
                      >
                        {color}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-xs text-[#475648] line-clamp-3 leading-relaxed">
                {product.description}
              </p>

              <div className="p-2.5 rounded-lg bg-[#EEF3EE] border border-[#C5D5C6] text-xs text-[#263627] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Truck className="w-3.5 h-3.5 text-[#4D694E]" />
                  {deliveryLocation.city} · {deliveryMeta.courierLabel}
                </span>
                <span className="font-bold text-[#4D694E] tabular-nums">
                  {deliveryFee === 0 ? 'Free Delivery' : formatPkr(deliveryFee)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#E6D9B8]">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center border border-[#D6C79E] bg-[#FFFDF7] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2 text-[#354436] hover:bg-[#FFF8E6] rounded-l-xl"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-xs font-bold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2 text-[#354436] hover:bg-[#FFF8E6] rounded-r-xl"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    addToCart(product, qty, selectedSize, selectedColor);
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#263627] text-[#FFF3D5] text-xs font-bold hover:bg-[#1E2B1F] disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Add to Cart
                </button>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    addToCart(product, qty, selectedSize, selectedColor);
                    onClose();
                    onBuyNow();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] disabled:opacity-50"
                >
                  Buy Now
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleWishlist(product.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold ${
                      isWishlisted
                        ? 'border-[#4D694E] bg-[#EEF3EE] text-[#4D694E]'
                        : 'border-[#D6C79E] text-[#354436] hover:border-[#4D694E]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
                    {isWishlisted ? 'Saved' : 'Wishlist'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(product.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold ${
                      isCompared
                        ? 'border-[#4D694E] bg-[#EEF3EE] text-[#4D694E]'
                        : 'border-[#D6C79E] text-[#354436] hover:border-[#4D694E]'
                    }`}
                  >
                    <Scale className="w-3.5 h-3.5" />
                    {isCompared ? 'In Compare' : 'Compare'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullProduct(product);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[#4D694E] hover:underline"
                >
                  Full Product Page
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
