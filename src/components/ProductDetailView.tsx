import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Heart,
  HelpCircle,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  Scale,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  UserCheck,
  UserPlus,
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
import { DELIVERY_OPTIONS, getDeliveryFeePkr } from '../lib/deliveryPartners';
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
import type { Product, ProductQuestion, Review } from '../types/marketplace';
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
  onOpenDelivery: () => void;
}

export function ProductDetailView({
  product,
  onSelectProduct,
  onVisitStore,
  onBuyNow,
  onOpenAuth,
  onOpenDelivery,
}: ProductDetailViewProps) {
  const { firebaseUser, customerProfile, isAdmin } = useAuth();
  const {
    products,
    stores,
    isPreviewCatalog,
    addToCart,
    toggleWishlist,
    wishlistIds,
    compareIds,
    toggleCompare,
    followedSellerIds,
    toggleFollowStore,
    settings,
    deliveryMethod,
    setDeliveryMethod,
    deliveryLocation,
    setDeliveryLocation,
  } = useMarketplace();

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
  const [questions, setQuestions] = useState<ProductQuestion[]>([]);
  const [questionText, setQuestionText] = useState('');
  const [submittingQuestion, setSubmittingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);
  const deliveryCity = deliveryLocation.city || customerProfile?.city || 'Karachi';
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

  useEffect(() => {
    const q = query(
      collection(db, 'product_questions'),
      where('productId', '==', product.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setQuestions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProductQuestion)));
      },
      (err) => {
        console.error('Product Q&A listener error:', err);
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

  const sellerStore = useMemo(
    () => stores.find((s) => s.sellerId === product.sellerId),
    [stores, product.sellerId]
  );

  const finalPrice = effectivePrice(product.pricePkr, product.discountPricePkr);
  const discountPct = computeDiscountPercent(product.pricePkr, product.discountPricePkr);
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const isFollowingStore = followedSellerIds.includes(product.sellerId);
  const canAnswerQuestions =
    Boolean(firebaseUser?.emailVerified) &&
    (firebaseUser?.uid === product.sellerId || isAdmin);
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

  async function handleQuestionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) {
      onOpenAuth();
      return;
    }
    if (!firebaseUser.emailVerified) {
      setQuestionError('Please verify your email address before asking a question.');
      return;
    }
    const cleanQ = questionText.trim();
    if (cleanQ.length < 5) {
      setQuestionError('Please enter at least 5 characters for your question.');
      return;
    }
    setSubmittingQuestion(true);
    setQuestionError(null);
    const questionId = generateSafeId('pq');
    try {
      await setDoc(doc(db, 'product_questions', questionId), {
        productId: product.id,
        productName: product.name.slice(0, 140),
        sellerId: product.sellerId,
        customerId: firebaseUser.uid,
        customerName: (customerProfile?.fullName || firebaseUser.displayName || 'Customer').slice(0, 80),
        question: cleanQ.slice(0, 400),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setQuestionText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `product_questions/${questionId}`);
    } finally {
      setSubmittingQuestion(false);
    }
  }

  async function handleAnswerQuestion(qItem: ProductQuestion) {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const ans = (replyDrafts[qItem.id] || '').trim();
    if (!ans) return;
    setReplyBusyId(qItem.id);
    try {
      await updateDoc(doc(db, 'product_questions', qItem.id), {
        answer: ans.slice(0, 600),
        status: 'answered',
        updatedAt: serverTimestamp(),
      });
      setReplyDrafts((prev) => ({ ...prev, [qItem.id]: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `product_questions/${qItem.id}`);
    } finally {
      setReplyBusyId(null);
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
                onClick={() => toggleCompare(product.id)}
                aria-label={isCompared ? 'Remove from compare' : 'Add to compare'}
                title={isCompared ? 'Remove from compare' : 'Compare side by side'}
                className={`p-3 rounded-xl border transition-colors ${
                  isCompared
                    ? 'border-[#4D694E] bg-[#EEF3EE] text-[#4D694E]'
                    : 'border-[#D6C79E] text-[#354436] hover:border-[#4D694E]'
                }`}
              >
                <Scale className="w-5 h-5" />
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
              <div className="space-y-1.5 pb-2.5 border-b border-[#E6D9B8]">
                <div className="flex items-center justify-between text-[#354436] font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#4D694E]" />
                    Delivery Option (Rider / Courier)
                  </span>
                  <span className="text-[#4D694E] tabular-nums font-bold">
                    {(() => {
                      const fee = getDeliveryFeePkr(deliveryMethod, finalPrice * qty, settings);
                      return fee === 0 ? 'Free Delivery' : formatPkr(fee);
                    })()}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {DELIVERY_OPTIONS.map((opt) => {
                    const fee = getDeliveryFeePkr(opt.id, finalPrice * qty, settings);
                    const active = deliveryMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDeliveryMethod(opt.id)}
                        className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-[#4D694E] text-[#FFF3D5] border-[#4D694E]'
                            : 'bg-[#FFFDF7] text-[#354436] border-[#D6C79E] hover:border-[#4D694E]'
                        }`}
                      >
                        <div className="text-[11px] font-bold truncate">{opt.courierLabel}</div>
                        <div className={`text-[10px] tabular-nums ${active ? 'text-[#FFF3D5]/90' : 'text-[#667567]'}`}>
                          {fee === 0 ? 'Free' : formatPkr(fee)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E6D9B8]">
                <div className="flex flex-wrap items-center gap-2 text-[#354436]">
                  <MapPin className="w-4 h-4 text-[#4D694E] shrink-0" />
                  <span>Deliver to:</span>
                  <select
                    value={deliveryCity}
                    onChange={(e) =>
                      setDeliveryLocation({ ...deliveryLocation, city: e.target.value })
                    }
                    aria-label="Select delivery city"
                    className="px-2 py-1 rounded-md border border-[#D6C79E] bg-[#FFFDF7] text-xs font-semibold text-[#1E291F] focus:outline-none focus:border-[#4D694E]"
                  >
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={onOpenDelivery}
                    className="text-[11px] font-bold text-[#4D694E] hover:underline"
                  >
                    GPS & Full Address →
                  </button>
                </div>
                <span className="font-semibold text-[#1E291F] tabular-nums">
                  {estimatedDays}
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

              <div className="pt-2.5 border-t border-[#E6D9B8] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#354436] min-w-0">
                  <Store className="w-4 h-4 text-[#4D694E] shrink-0" />
                  <div className="min-w-0">
                    <div className="truncate">
                      Sold by <strong className="text-[#1E291F]">{product.storeName}</strong>
                    </div>
                    <div className="text-[11px] text-[#667567] tabular-nums">
                      {sellerStore?.city || 'Karachi'} · ★ {(sellerStore?.rating ?? 4.8).toFixed(1)}
                      {typeof sellerStore?.totalSales === 'number' ? ` · ${sellerStore.totalSales} sales` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFollowStore(product.sellerId)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                      isFollowingStore
                        ? 'border-[#4D694E] bg-[#4D694E] text-[#FFF3D5]'
                        : 'border-[#D6C79E] bg-[#FFFDF7] text-[#354436] hover:border-[#4D694E]'
                    }`}
                  >
                    {isFollowingStore ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        Follow Store
                      </>
                    )}
                  </button>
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

      {/* Product Questions & Answers (Daraz-style Q&A) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 h-fit">
          <div className="flex items-center gap-2 mb-1">
            <HelpCircle className="w-4 h-4 text-[#4D694E]" />
            <h2 className="text-lg font-bold text-[#1E291F]">Ask the Seller</h2>
          </div>
          <p className="text-xs text-[#667567] mb-4">
            Have a question about sizing, material, warranty, or Karachi/nationwide delivery?
          </p>

          <form onSubmit={handleQuestionSubmit} className="space-y-3">
            <textarea
              rows={3}
              required
              minLength={5}
              maxLength={400}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Ask about size fit, box contents, or dispatch time..."
              className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
            />
            {questionError && <p className="text-xs text-red-600">{questionError}</p>}
            <button
              type="submit"
              disabled={submittingQuestion}
              className="w-full py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-semibold hover:bg-[#3B523C] disabled:opacity-60 transition-colors"
            >
              {submittingQuestion
                ? 'Posting Question...'
                : firebaseUser
                ? 'Post Question'
                : 'Sign In to Ask'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6">
          <h2 className="text-lg font-bold text-[#1E291F] mb-4">
            Questions About This Product ({questions.length})
          </h2>
          {questions.length === 0 ? (
            <p className="text-sm text-[#667567]">
              No customer questions yet. Ask {product.storeName} directly using the form.
            </p>
          ) : (
            <div className="space-y-4">
              {questions.map((qItem) => (
                <div
                  key={qItem.id}
                  className="p-4 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-[#667567]">
                    <span className="font-bold text-[#1E291F]">Q: {qItem.question}</span>
                    <span className="shrink-0 ml-2">{formatTimestamp(qItem.createdAt)}</span>
                  </div>
                  <div className="text-[11px] text-[#667567]">Asked by {qItem.customerName}</div>

                  {qItem.answer ? (
                    <div className="pt-2 border-t border-[#E6D9B8] text-sm text-[#263627]">
                      <span className="font-bold text-[#4D694E]">Store Answer: </span>
                      {qItem.answer}
                    </div>
                  ) : canAnswerQuestions ? (
                    <div className="pt-2 border-t border-[#E6D9B8] flex gap-2">
                      <input
                        type="text"
                        maxLength={600}
                        value={replyDrafts[qItem.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [qItem.id]: e.target.value }))
                        }
                        placeholder="Write seller reply..."
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-xs focus:outline-none focus:border-[#4D694E]"
                      />
                      <button
                        type="button"
                        disabled={replyBusyId === qItem.id || !(replyDrafts[qItem.id] || '').trim()}
                        onClick={() => void handleAnswerQuestion(qItem)}
                        className="px-3 py-1.5 rounded-lg bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] disabled:opacity-50"
                      >
                        {replyBusyId === qItem.id ? 'Saving...' : 'Reply'}
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs italic text-[#667567]">
                      Awaiting reply from {product.storeName}
                    </div>
                  )}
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
