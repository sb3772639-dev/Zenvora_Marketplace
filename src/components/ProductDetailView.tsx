import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  computeDiscountPercent,
  effectivePrice,
  formatPkr,
  formatTimestamp,
  generateSafeId,
} from '../lib/formatters';
import type { Product, Review } from '../types/marketplace';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

interface ProductDetailViewProps {
  product: Product;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onBuyNow: () => void;
  onOpenAuth: () => void;
}

export function ProductDetailView({
  product,
  onBack,
  onSelectProduct,
  onBuyNow,
  onOpenAuth,
}: ProductDetailViewProps) {
  const { firebaseUser, customerProfile, isAdmin } = useAuth();
  const { products, isPreviewCatalog, addToCart, toggleWishlist, wishlistIds, settings } = useMarketplace();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || '');
  const [selectedColor, setSelectedColor] = useState(product.colors?.[0] || '');
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedSize(product.sizes?.[0] || '');
    setSelectedColor(product.colors?.[0] || '');
    setQty(1);
  }, [product.id]);

  useEffect(() => {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', product.id),
      where('status', '==', 'published')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setReviews(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Review)));
      },
      (err) => {
        console.error('Reviews listener error:', err);
      }
    );
    return () => unsub();
  }, [product.id]);

  const relatedProducts = useMemo(
    () =>
      products
        .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
        .slice(0, 4),
    [products, product.id, product.categoryId]
  );

  const finalPrice = effectivePrice(product.pricePkr, product.discountPricePkr);
  const discountPct = computeDiscountPercent(product.pricePkr, product.discountPricePkr);
  const isWishlisted = wishlistIds.includes(product.id);
  const outOfStock = product.stock <= 0;

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) {
      onOpenAuth();
      return;
    }
    if (!firebaseUser.emailVerified) {
      setReviewError('Please verify your email address before submitting a review.');
      return;
    }
    if (reviewComment.trim().length < 3) {
      setReviewError('Please write at least a few words for your review.');
      return;
    }

    if (isPreviewCatalog && !isAdmin) {
      setReviewError('Catalog is still in starter preview mode. An administrator must sign in once to sync products before publishing reviews.');
      return;
    }

    setSubmittingReview(true);
    setReviewError(null);
    const reviewId = generateSafeId('rev');
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        productId: product.id,
        sellerId: product.sellerId,
        customerId: firebaseUser.uid,
        customerName: (customerProfile?.fullName || firebaseUser.displayName || 'Customer').slice(0, 80),
        rating: reviewRating,
        title: reviewTitle.trim().slice(0, 120),
        comment: reviewComment.trim().slice(0, 1000),
        status: 'published',
        createdAt: serverTimestamp(),
      });

      const nextCount = (product.reviewCount ?? reviews.length) + 1;
      const currentTotal = (product.rating ?? 4.8) * (product.reviewCount ?? reviews.length);
      const nextAvg = Number(((currentTotal + reviewRating) / nextCount).toFixed(2));
      await updateDoc(doc(db, 'products', product.id), {
        rating: nextAvg,
        reviewCount: nextCount,
        updatedAt: serverTimestamp(),
      });

      setReviewTitle('');
      setReviewComment('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `reviews/${reviewId}`);
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 hover:text-[#f85606]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </button>

      {/* Contiguous Purchase Module */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 border border-stone-200">
            <ProductImage
              src={product.images[selectedImageIdx] || product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                    selectedImageIdx === idx ? 'border-[#f85606]' : 'border-stone-200'
                  }`}
                >
                  <ProductImage src={img} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span>{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">SKU {product.sku}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 leading-tight [text-wrap:balance]">
              {product.name}
            </h1>

            <div className="flex items-center gap-3 text-sm text-zinc-600 tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-900">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                {(product.rating ?? 4.8).toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{reviews.length || product.reviewCount || 0} reviews</span>
              <span aria-hidden="true">·</span>
              <span>{product.soldCount ?? 0} sold</span>
            </div>

            <div className="p-4 rounded-xl bg-stone-50 border border-stone-200">
              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-3xl font-extrabold text-[#f85606]">
                  {formatPkr(finalPrice)}
                </span>
                {discountPct > 0 && (
                  <>
                    <span className="text-base line-through text-zinc-400">
                      {formatPkr(product.pricePkr)}
                    </span>
                    <span className="text-xs font-bold text-emerald-700">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>
              <div className="mt-1 text-xs text-zinc-600">
                {outOfStock ? (
                  <span className="text-red-600 font-semibold">Currently out of stock</span>
                ) : (
                  <span>{product.stock} units available for immediate dispatch</span>
                )}
              </div>
            </div>

            {product.sizes && product.sizes.length > 0 && (
              <div>
                <div className="text-xs font-bold text-zinc-700 mb-2">Size / Variant</div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        selectedSize === size
                          ? 'border-[#f85606] bg-orange-50 text-[#f85606]'
                          : 'border-stone-300 text-zinc-700 hover:border-zinc-400'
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
                <div className="text-xs font-bold text-zinc-700 mb-2">Color</div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        selectedColor === color
                          ? 'border-[#f85606] bg-orange-50 text-[#f85606]'
                          : 'border-stone-300 text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-sm text-zinc-700 leading-relaxed">{product.description}</p>
          </div>

          <div className="space-y-4 pt-4 border-t border-stone-200">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center border border-stone-300 rounded-xl">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-zinc-700 hover:bg-stone-100 rounded-l-xl"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))}
                  className="p-2.5 text-zinc-700 hover:bg-stone-100 rounded-r-xl"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product, qty, selectedSize, selectedColor)}
                className="flex-1 min-w-[140px] py-3 px-5 rounded-xl bg-zinc-900 text-white text-sm font-bold hover:bg-zinc-800 disabled:bg-stone-300 flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Cart
              </button>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  addToCart(product, qty, selectedSize, selectedColor);
                  onBuyNow();
                }}
                className="flex-1 min-w-[140px] py-3 px-5 rounded-xl bg-[#f85606] text-white text-sm font-bold hover:bg-[#e04a00] disabled:bg-stone-300"
              >
                Buy Now
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`p-3 rounded-xl border ${
                  isWishlisted
                    ? 'border-[#f85606] bg-orange-50 text-[#f85606]'
                    : 'border-stone-300 text-zinc-700 hover:border-[#f85606]'
                }`}
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-zinc-600 pt-2">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#f85606] shrink-0" />
                <span>Sold by <strong>{product.storeName}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#f85606] shrink-0" />
                <span>
                  Shipping: {finalPrice * qty >= settings.freeShippingThresholdPkr ? 'Free' : formatPkr(settings.flatShippingPkr)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#f85606] shrink-0" />
                <span>COD · JazzCash · Easypaisa</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 h-fit">
          <h2 className="text-lg font-bold text-zinc-900 mb-1">Write a Review</h2>
          <p className="text-xs text-zinc-500 mb-4">Share feedback for other Zenvora shoppers.</p>

          <form onSubmit={handleReviewSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Rating</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                      reviewRating >= n
                        ? 'border-amber-400 bg-amber-50 text-amber-800'
                        : 'border-stone-200 text-zinc-500'
                    }`}
                  >
                    {n} <Star className="w-3 h-3 fill-current" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Headline</label>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Summary of your experience"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Comment</label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Quality, delivery speed, and packaging..."
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>

            {reviewError && <p className="text-xs text-red-600">{reviewError}</p>}

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-xl bg-zinc-900 text-white text-sm font-semibold hover:bg-[#f85606] disabled:opacity-60 transition-colors"
            >
              {submittingReview ? 'Submitting...' : firebaseUser ? 'Publish Review' : 'Sign In to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6">
          <h2 className="text-lg font-bold text-zinc-900 mb-4">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-zinc-500">
              No written reviews yet. Be the first verified customer to review this item.
            </p>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="pb-4 border-b border-stone-100 last:border-b-0">
                  <div className="flex items-center justify-between text-xs text-zinc-500 mb-1">
                    <span className="font-semibold text-zinc-900">{rev.customerName}</span>
                    <span>{formatTimestamp(rev.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-amber-500 mb-1.5">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  {rev.title && <h4 className="text-sm font-semibold text-zinc-900">{rev.title}</h4>}
                  <p className="text-sm text-zinc-600 mt-0.5">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-zinc-900 mb-5">Related Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
