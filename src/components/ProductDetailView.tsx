import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  Share2,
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
  buildWhatsAppUrl,
  computeDiscountPercent,
  effectivePrice,
  formatPkr,
  formatTimestamp,
  generateSafeId,
  PAKISTAN_CITIES,
} from '../lib/formatters';
import { PRIMARY_SUPPORT_PHONE } from '../lib/seedData';
import type { Product, Review } from '../types/marketplace';
import { KineticText } from './KineticText';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';
import { ProductImageSlides } from './ProductImageSlides';

interface ProductDetailViewProps {
  product: Product;
  onSelectProduct: (product: Product) => void;
  onVisitStore: (sellerId: string) => void;
  onBuyNow: () => void;
  onOpenAuth: () => void;
}

export function ProductDetailView({
  product,
  onSelectProduct,
  onVisitStore,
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
  const [deliveryCity, setDeliveryCity] = useState<string>(customerProfile?.city || 'Lahore');
  const [copiedShare, setCopiedShare] = useState(false);

  const majorHubs = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi'];
  const estimatedDays = majorHubs.includes(deliveryCity) ? '1–2 working days' : '3–5 working days';
  const whatsappNumber =
    settings.supportPhone && settings.supportPhone !== '+92 300 0000000'
      ? settings.supportPhone
      : PRIMARY_SUPPORT_PHONE;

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
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-12">
      {/* Contiguous Purchase Module */}
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#FFF8E6] border border-[#E6D9B8]">
            <ProductImageSlides
              images={product.images}
              alt={product.name}
              categoryName={product.categoryName}
              variant="gallery"
              autoPlay
              selectedIndex={selectedImageIdx}
              onIndexChange={setSelectedImageIdx}
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View slide ${idx + 1}`}
                  className={`relative w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                    selectedImageIdx === idx
                      ? 'border-[#4D694E] ring-1 ring-[#4D694E]'
                      : 'border-[#E6D9B8] opacity-75 hover:opacity-100'
                  }`}
                >
                  <ProductImage src={img} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-[#1E291F]/70 text-[#FFF3D5] text-[9px] font-mono tabular-nums">
                    {idx + 1}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-[#667567]">
              <span>{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">SKU {product.sku}</span>
            </div>

            <KineticText
              as="h1"
              text={product.name}
              staggerMs={42}
              replayKey={product.id}
              triggerOnView={false}
              className="text-2xl sm:text-3xl font-extrabold text-[#1E291F] leading-tight [text-wrap:balance]"
            />

            <div className="flex items-center gap-3 text-sm text-[#475648] tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-[#1E291F]">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                {(product.rating ?? 4.8).toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{reviews.length || product.reviewCount || 0} reviews</span>
              <span aria-hidden="true">·</span>
              <span>{product.soldCount ?? 0} sold</span>
            </div>

            <div className="p-4 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8]">
              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-3xl font-extrabold text-[#4D694E]">
                  {formatPkr(finalPrice)}
                </span>
                {discountPct > 0 && (
                  <>
                    <span className="text-base line-through text-[#8B988C]">
                      {formatPkr(product.pricePkr)}
                    </span>
                    <span className="text-xs font-bold text-[#4D694E]">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>
              <div className="mt-1 text-xs text-[#475648]">
                {outOfStock ? (
                  <span className="text-red-600 font-semibold">Currently out of stock</span>
                ) : (
                  <span>{product.stock} units available for immediate dispatch</span>
                )}
              </div>
            </div>

            {product.sizes && product.sizes.length > 0 && (
              <div>
                <div className="text-xs font-bold text-[#354436] mb-2">Size / Variant</div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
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
                <div className="text-xs font-bold text-[#354436] mb-2">Color</div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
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

            <p className="text-sm text-[#354436] leading-relaxed">{product.description}</p>
          </div>

          <div className="space-y-4 pt-4 border-t border-[#E6D9B8]">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center border border-[#D6C79E] bg-[#FFFDF7] rounded-xl">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-[#354436] hover:bg-[#FFF8E6] rounded-l-xl"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))}
                  className="p-2.5 text-[#354436] hover:bg-[#FFF8E6] rounded-r-xl"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product, qty, selectedSize, selectedColor)}
                className="flex-1 min-w-[140px] py-3 px-5 rounded-xl bg-[#263627] text-[#FFF3D5] text-sm font-bold hover:bg-[#1E2B1F] disabled:bg-[#EFE4C6] disabled:text-[#8B988C] flex items-center justify-center gap-2 transition-colors"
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
                className="flex-1 min-w-[140px] py-3 px-5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] disabled:bg-[#EFE4C6] disabled:text-[#8B988C] transition-colors"
              >
                Buy Now
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`p-3 rounded-xl border ${
                  isWishlisted
                    ? 'border-[#4D694E] bg-[#EEF3EE] text-[#4D694E]'
                    : 'border-[#D6C79E] text-[#354436] hover:border-[#4D694E]'
                }`}
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const text = `${product.name} — ${formatPkr(finalPrice)} on ${settings.marketplaceName}`;
                  navigator.clipboard?.writeText(`${text}\n${window.location.href}`).catch(() => {});
                  setCopiedShare(true);
                  setTimeout(() => setCopiedShare(false), 2000);
                }}
                aria-label="Share product"
                className="p-3 rounded-xl border border-[#D6C79E] text-[#354436] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors"
                title="Copy product link"
              >
                {copiedShare ? <Check className="w-5 h-5 text-[#4D694E]" /> : <Share2 className="w-5 h-5" />}
              </button>
            </div>

            <a
              href={buildWhatsAppUrl(
                whatsappNumber,
                `Assalam-o-Alaikum! I want to ask/order "${product.name}" (Qty: ${qty}${
                  selectedSize ? `, Size: ${selectedSize}` : ''
                }${selectedColor ? `, Color: ${selectedColor}` : ''}) at ${formatPkr(
                  finalPrice
                )} from ${product.storeName} on ${settings.marketplaceName}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl border border-[#C5D5C6] bg-[#EEF3EE] text-[#263627] hover:bg-[#DCE6DD] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
              Order or Ask on WhatsApp ({whatsappNumber})
            </a>

            {/* Daraz-style Delivery & Service Warranty Box */}
            <div className="rounded-xl border border-[#E6D9B8] bg-[#FFF8E6] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E6D9B8]">
                <div className="flex items-center gap-2 text-[#354436]">
                  <MapPin className="w-4 h-4 text-[#4D694E] shrink-0" />
                  <span>Deliver to:</span>
                  <select
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    aria-label="Select delivery city"
                    className="px-2 py-1 rounded-md border border-[#D6C79E] bg-[#FFFDF7] text-xs font-semibold text-[#1E291F] focus:outline-none focus:border-[#4D694E]"
                  >
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="font-semibold text-[#1E291F] tabular-nums">
                  {finalPrice * qty >= settings.freeShippingThresholdPkr
                    ? 'Free Delivery'
                    : formatPkr(settings.flatShippingPkr)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[#475648]">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#4D694E] shrink-0" />
                  <span>Est. {estimatedDays}</span>
                </div>
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[#4D694E] shrink-0" />
                  <span>7 Days Easy Return</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#4D694E] shrink-0" />
                  <span>100% Authentic · COD</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6D9B8] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#354436]">
                  <Store className="w-4 h-4 text-[#4D694E] shrink-0" />
                  <span>
                    Sold by <strong>{product.storeName}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onVisitStore(product.sellerId)}
                  className="text-xs font-bold text-[#4D694E] hover:underline whitespace-nowrap"
                >
                  Visit Store →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 h-fit">
          <KineticText
            as="h2"
            text="Write a Review"
            italicWords={['Review']}
            staggerMs={45}
            className="text-lg font-bold text-[#1E291F] mb-1"
          />
          <p className="text-xs text-[#667567] mb-4">Share feedback for other Zenvora shoppers.</p>

          <form onSubmit={handleReviewSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Rating</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                      reviewRating >= n
                        ? 'border-amber-400 bg-amber-50 text-amber-800'
                        : 'border-[#E6D9B8] text-[#667567]'
                    }`}
                  >
                    {n} <Star className="w-3 h-3 fill-current" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Headline</label>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Summary of your experience"
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Comment</label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Quality, delivery speed, and packaging..."
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>

            {reviewError && <p className="text-xs text-red-600">{reviewError}</p>}

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-xl bg-[#263627] text-[#FFF3D5] text-sm font-semibold hover:bg-[#4D694E] disabled:opacity-60 transition-colors"
            >
              {submittingReview ? 'Submitting...' : firebaseUser ? 'Publish Review' : 'Sign In to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6">
          <KineticText
            as="h2"
            text={`Customer Reviews (${reviews.length})`}
            italicWords={['Reviews']}
            staggerMs={45}
            className="text-lg font-bold text-[#1E291F] mb-4"
          />
          {reviews.length === 0 ? (
            <p className="text-sm text-[#667567]">
              No written reviews yet. Be the first verified customer to review this item.
            </p>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="pb-4 border-b border-[#EFE4C6] last:border-b-0">
                  <div className="flex items-center justify-between text-xs text-[#667567] mb-1">
                    <span className="font-semibold text-[#1E291F]">{rev.customerName}</span>
                    <span>{formatTimestamp(rev.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-amber-500 mb-1.5">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  {rev.title && <h4 className="text-sm font-semibold text-[#1E291F]">{rev.title}</h4>}
                  <p className="text-sm text-[#475648] mt-0.5">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section>
          <KineticText
            as="h2"
            text="Related Products"
            italicWords={['Related']}
            staggerMs={50}
            className="text-xl font-bold text-[#1E291F] mb-5"
          />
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
