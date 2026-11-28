import { Eye, Heart, Scale, ShoppingBag, Star, Truck, Zap } from 'lucide-react';
import { computeDiscountPercent, effectivePrice, formatPkr } from '../lib/formatters';
import type { Product } from '../types/marketplace';
import { useMarketplace } from '../context/MarketplaceContext';
import { ProductImageSlides } from './ProductImageSlides';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const {
    addToCart,
    toggleWishlist,
    wishlistIds,
    compareIds,
    toggleCompare,
    setQuickViewProduct,
    settings,
  } = useMarketplace();
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const finalPrice = effectivePrice(product.pricePkr, product.discountPricePkr);
  const discountPct = computeDiscountPercent(product.pricePkr, product.discountPricePkr);
  const outOfStock = product.stock <= 0;
  const freeDelivery = finalPrice >= settings.freeShippingThresholdPkr;

  return (
    <article className="group bg-[#FFFDF7] border border-[#E6D9B8] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#FFF8E6] overflow-hidden">
        <ProductImageSlides
          images={product.images}
          alt={product.name}
          categoryName={product.categoryName}
          variant="card"
          autoPlay
          onImageClick={() => onSelect(product)}
        />

        {product.isFlashSale ? (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#4D694E] text-[#FFF3D5] text-[11px] font-bold shadow-sm">
            <Zap className="w-3 h-3 fill-current" />
            Flash Deal
          </span>
        ) : discountPct > 0 ? (
          <span className="absolute top-2.5 left-2.5 px-2 py-1 rounded-md bg-[#263627]/90 text-[#FFF3D5] text-[11px] font-bold tabular-nums">
            -{discountPct}%
          </span>
        ) : null}

        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => void toggleWishlist(product.id)}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            title="Save to Wishlist"
            className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors ${
              isWishlisted
                ? 'bg-[#4D694E] text-[#FFF3D5] border-[#4D694E]'
                : 'bg-[#FFFDF7]/90 text-[#354436] border-[#E6D9B8] hover:text-[#4D694E]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.name}`}
            title="Quick View"
            className="w-9 h-9 rounded-lg flex items-center justify-center border bg-[#FFFDF7]/90 text-[#354436] border-[#E6D9B8] hover:text-[#4D694E] hover:border-[#4D694E] transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            aria-label={isCompared ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
            title="Compare Product"
            className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors ${
              isCompared
                ? 'bg-[#4D694E] text-[#FFF3D5] border-[#4D694E]'
                : 'bg-[#FFFDF7]/90 text-[#354436] border-[#E6D9B8] hover:text-[#4D694E]'
            }`}
          >
            <Scale className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div data-kinetic-block className="flex items-center gap-1.5 text-xs text-[#667567] mb-1 truncate">
            <span className="truncate">{product.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.storeName}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left w-full focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="text-sm font-semibold text-[#1E291F] line-clamp-2 leading-snug group-hover:text-[#4D694E] transition-colors">
              {product.name}
            </h3>
          </button>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475648] tabular-nums">
            <span className="inline-flex items-center gap-1 font-medium text-[#1E291F]">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              {(product.rating ?? 4.8).toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{product.soldCount ?? 0} sold</span>
            <span aria-hidden="true">·</span>
            <span className={outOfStock ? 'text-red-600 font-medium' : 'text-[#4D694E] font-medium'}>
              {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
            </span>
          </div>

          {product.sizes && product.sizes.length > 0 && product.sizes[0] !== 'Standard' && product.sizes[0] !== 'Default' && (
            <div className="mt-1.5 text-[11px] text-[#475648] truncate">
              <span className="font-semibold text-[#354436]">Sizes:</span>{' '}
              {product.sizes.slice(0, 4).join(', ')}
              {product.sizes.length > 4 ? ` +${product.sizes.length - 4}` : ''}
            </div>
          )}

          {freeDelivery && !outOfStock && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#4D694E]">
              <Truck className="w-3 h-3" />
              Free Delivery
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[#EFE4C6] flex items-end justify-between gap-2">
          <div data-kinetic-block>
            <div className="text-base font-bold text-[#4D694E] tabular-nums">
              {formatPkr(finalPrice)}
            </div>
            {discountPct > 0 && (
              <div className="flex items-center gap-1.5 text-xs tabular-nums">
                <span className="line-through text-[#8B988C]">{formatPkr(product.pricePkr)}</span>
                <span className="font-semibold text-[#475648]">-{discountPct}%</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() =>
              addToCart(
                product,
                1,
                product.sizes?.[0],
                product.colors?.[0]
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#263627] text-[#FFF3D5] text-xs font-semibold hover:bg-[#4D694E] hover:text-white disabled:bg-[#EFE4C6] disabled:text-[#8B988C] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>
    </article>
  );
}
