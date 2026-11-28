import { Scale, ShoppingBag, Star, Trash2, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { computeDiscountPercent, effectivePrice, formatPkr } from '../lib/formatters';
import type { Product } from '../types/marketplace';
import { ProductImage } from './ProductImage';

interface CompareModalProps {
  open: boolean;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

export function CompareModal({ open, onClose, onSelectProduct }: CompareModalProps) {
  const {
    products,
    compareIds,
    toggleCompare,
    clearCompare,
    addToCart,
    settings,
  } = useMarketplace();

  if (!open) return null;

  const comparedProducts = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E291F]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Compare Products Side by Side"
    >
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E6D9B8] bg-[#FFF8E6] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E291F] flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#4D694E]" />
              Compare Products ({comparedProducts.length}/4)
            </h2>
            <p className="text-xs text-[#475648] mt-0.5">
              Compare pricing, seller ratings, available sizes, and stock side by side.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {comparedProducts.length > 0 && (
              <button
                type="button"
                onClick={clearCompare}
                className="px-3 py-1.5 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-xs font-semibold text-[#354436] hover:border-red-400 hover:text-red-600"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product comparison"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#EFE4C6]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-x-auto flex-1">
          {comparedProducts.length === 0 ? (
            <div className="text-center py-12 text-sm text-[#667567]">
              Select up to 4 products using the Compare button on any product card to view them side by side.
            </div>
          ) : (
            <table className="w-full text-sm text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E6D9B8]">
                  <th className="py-3 pr-4 w-36 text-xs font-bold uppercase text-[#667567] align-top">
                    Specification
                  </th>
                  {comparedProducts.map((prod) => (
                    <th key={prod.id} className="py-3 px-3 align-top min-w-[180px]">
                      <div className="space-y-2">
                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#FFF8E6] border border-[#E6D9B8]">
                          <ProductImage
                            src={prod.images[0] || ''}
                            alt={prod.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => toggleCompare(prod.id)}
                            aria-label={`Remove ${prod.name} from compare`}
                            className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-[#FFFDF7]/90 border border-[#E6D9B8] text-[#475648] hover:text-red-600 flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(prod);
                          }}
                          className="text-left text-sm font-bold text-[#1E291F] hover:text-[#4D694E] line-clamp-2"
                        >
                          {prod.name}
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE4C6] text-xs text-[#354436]">
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Price (PKR)</td>
                  {comparedProducts.map((prod) => {
                    const price = effectivePrice(prod.pricePkr, prod.discountPricePkr);
                    const disc = computeDiscountPercent(prod.pricePkr, prod.discountPricePkr);
                    return (
                      <td key={prod.id} className="py-3 px-3 tabular-nums">
                        <span className="text-sm font-extrabold text-[#4D694E]">
                          {formatPkr(price)}
                        </span>
                        {disc > 0 && (
                          <span className="ml-1.5 text-[11px] text-[#8B988C] line-through">
                            {formatPkr(prod.pricePkr)}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Rating & Sales</td>
                  {comparedProducts.map((prod) => (
                    <td key={prod.id} className="py-3 px-3 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1E291F]">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {(prod.rating ?? 4.8).toFixed(1)}
                      </span>{' '}
                      · {prod.soldCount ?? 0} sold
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Verified Store</td>
                  {comparedProducts.map((prod) => (
                    <td key={prod.id} className="py-3 px-3 font-medium">
                      {prod.storeName}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Brand / Category</td>
                  {comparedProducts.map((prod) => (
                    <td key={prod.id} className="py-3 px-3">
                      {prod.brand} · {prod.categoryName}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Sizes / Variants</td>
                  {comparedProducts.map((prod) => (
                    <td key={prod.id} className="py-3 px-3">
                      {prod.sizes && prod.sizes.length > 0 ? prod.sizes.join(', ') : 'Standard'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Colors</td>
                  {comparedProducts.map((prod) => (
                    <td key={prod.id} className="py-3 px-3">
                      {prod.colors && prod.colors.length > 0 ? prod.colors.join(', ') : 'Default'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Courier Shipping</td>
                  {comparedProducts.map((prod) => {
                    const price = effectivePrice(prod.pricePkr, prod.discountPricePkr);
                    return (
                      <td key={prod.id} className="py-3 px-3 font-semibold text-[#4D694E]">
                        {price >= settings.freeShippingThresholdPkr
                          ? 'Free Standard Courier'
                          : `${formatPkr(settings.flatShippingPkr)} or Local Rider`}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-[#1E291F]">Availability</td>
                  {comparedProducts.map((prod) => (
                    <td key={prod.id} className="py-3 px-3">
                      <div className="space-y-2">
                        <div className={prod.stock <= 0 ? 'text-red-600 font-semibold' : 'text-[#4D694E] font-semibold'}>
                          {prod.stock <= 0 ? 'Out of stock' : `${prod.stock} units in stock`}
                        </div>
                        <button
                          type="button"
                          disabled={prod.stock <= 0}
                          onClick={() => addToCart(prod, 1, prod.sizes?.[0], prod.colors?.[0])}
                          className="w-full py-2 px-3 rounded-lg bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Add to Cart
                        </button>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
