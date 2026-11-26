import { Heart, ShoppingBag, Star } from 'lucide-react';
import { computeDiscountPercent, effectivePrice, formatPkr } from '../lib/formatters';
import type { Product } from '../types/marketplace';
import { useMarketplace } from '../context/MarketplaceContext';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { addToCart, toggleWishlist, wishlistIds } = useMarketplace();
  const isWishlisted = wishlistIds.includes(product.id);
  const finalPrice = effectivePrice(product.pricePkr, product.discountPricePkr);
  const discountPct = computeDiscountPercent(product.pricePkr, product.discountPricePkr);
  const outOfStock = product.stock <= 0;

  return (
    <article className="group bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="w-full h-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f85606]"
          aria-label={`View ${product.name}`}
        >
          <ProductImage
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-lg flex items-center justify-center border transition-colors ${
            isWishlisted
              ? 'bg-[#f85606] text-white border-[#f85606]'
              : 'bg-white/90 text-zinc-700 border-stone-200 hover:text-[#f85606]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 mb-1 truncate">
            <span className="truncate">{product.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.storeName}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left w-full focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="text-sm font-semibold text-zinc-900 line-clamp-2 leading-snug group-hover:text-[#f85606] transition-colors">
              {product.name}
            </h3>
          </button>

          <div className="mt-2 flex items-center gap-2 text-xs text-zinc-600 tabular-nums">
            <span className="inline-flex items-center gap-1 font-medium text-zinc-800">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              {(product.rating ?? 4.8).toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{product.soldCount ?? 0} sold</span>
            <span aria-hidden="true">·</span>
            <span className={outOfStock ? 'text-red-600 font-medium' : 'text-emerald-700'}>
              {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-stone-100 flex items-end justify-between gap-2">
          <div>
            <div className="text-base font-bold text-[#f85606] tabular-nums">
              {formatPkr(finalPrice)}
            </div>
            {discountPct > 0 && (
              <div className="flex items-center gap-1.5 text-xs tabular-nums">
                <span className="line-through text-zinc-400">{formatPkr(product.pricePkr)}</span>
                <span className="font-semibold text-zinc-700">-{discountPct}%</span>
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-[#f85606] disabled:bg-stone-200 disabled:text-zinc-400 transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>
    </article>
  );
}
