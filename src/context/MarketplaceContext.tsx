import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { CATALOG_IMAGES, resolveProductImageByName } from '../assets/catalogImages';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PLATFORM_SETTINGS,
  PRIMARY_SUPPORT_PHONE,
  SEED_BANNERS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_STORES,
  seedDevelopmentMarketplace,
} from '../lib/seedData';
import { effectivePrice } from '../lib/formatters';
import { getDeliveryFeePkr } from '../lib/deliveryPartners';
import type {
  Banner,
  CartItem,
  Category,
  Coupon,
  DeliveryLocation,
  DeliveryMethod,
  PaymentMethod,
  PaymentProviderStatus,
  PlatformSettings,
  Product,
  Storefront,
} from '../types/marketplace';
import { useAuth } from './AuthContext';

interface MarketplaceContextValue {
  products: Product[];
  categories: Category[];
  stores: Storefront[];
  banners: Banner[];
  coupons: Coupon[];
  settings: PlatformSettings;
  paymentProviders: PaymentProviderStatus | null;
  cart: CartItem[];
  wishlistIds: string[];
  appliedCoupon: Coupon | null;
  loadingCatalog: boolean;
  isPreviewCatalog: boolean;
  cartSubtotalPkr: number;
  cartDiscountPkr: number;
  cartShippingPkr: number;
  cartTotalPkr: number;
  deliveryMethod: DeliveryMethod;
  setDeliveryMethod: (method: DeliveryMethod) => void;
  deliveryLocation: DeliveryLocation;
  setDeliveryLocation: (loc: DeliveryLocation) => void;
  preferredPaymentMethod: PaymentMethod;
  setPreferredPaymentMethod: (method: PaymentMethod) => void;
  refreshPaymentProviders: () => Promise<PaymentProviderStatus | null>;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  followedSellerIds: string[];
  toggleFollowStore: (sellerId: string) => void;
  orderNote: string;
  setOrderNote: (note: string) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  cartFeedback: string | null;
  clearCartFeedback: () => void;
  addToCart: (product: Product, quantity?: number, size?: string, color?: string) => void;
  updateCartQuantity: (productId: string, quantity: number, size?: string, color?: string) => void;
  removeFromCart: (productId: string, size?: string, color?: string) => void;
  clearCart: () => Promise<void>;
  applyCouponCode: (code: string) => { ok: boolean; message: string };
  clearCoupon: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  recentlyViewedIds: string[];
  recordProductView: (productId: string) => void;
  refreshPublicCatalog: () => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, isAdmin } = useAuth();
  const [dbProducts, setDbProducts] = useState<Product[]>([]);
  const [dbCategories, setDbCategories] = useState<Category[]>([]);
  const [dbStores, setDbStores] = useState<Storefront[]>([]);
  const [dbBanners, setDbBanners] = useState<Banner[]>([]);
  const [dbCoupons, setDbCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [paymentProviders, setPaymentProviders] = useState<PaymentProviderStatus | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>('');
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('zenvora_recently_viewed');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [deliveryMethod, setDeliveryMethodState] = useState<DeliveryMethod>(() => {
    try {
      const saved = localStorage.getItem('zenvora_delivery_method');
      if (saved === 'bykea' || saved === 'indrive' || saved === 'yango' || saved === 'standard') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'bykea';
  });
  const [deliveryLocation, setDeliveryLocationState] = useState<DeliveryLocation>(() => {
    try {
      const raw = localStorage.getItem('zenvora_delivery_location');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DeliveryLocation>;
        const isLegacyEmptyLahore =
          parsed.city === 'Lahore' &&
          !parsed.address &&
          !parsed.area &&
          !parsed.phone &&
          typeof parsed.latitude !== 'number';
        return {
          city:
            typeof parsed.city === 'string' && parsed.city && !isLegacyEmptyLahore
              ? parsed.city
              : 'Karachi',
          area: typeof parsed.area === 'string' ? parsed.area : '',
          address: typeof parsed.address === 'string' ? parsed.address : '',
          postalCode: typeof parsed.postalCode === 'string' ? parsed.postalCode : '',
          phone: typeof parsed.phone === 'string' ? parsed.phone : '',
          instructions: typeof parsed.instructions === 'string' ? parsed.instructions : '',
          latitude: typeof parsed.latitude === 'number' ? parsed.latitude : undefined,
          longitude: typeof parsed.longitude === 'number' ? parsed.longitude : undefined,
        };
      }
    } catch {
      // Ignore storage errors
    }
    return {
      city: 'Karachi',
      area: '',
      address: '',
      postalCode: '',
      phone: '',
      instructions: '',
    };
  });

  function setDeliveryMethod(method: DeliveryMethod) {
    setDeliveryMethodState(method);
    try {
      localStorage.setItem('zenvora_delivery_method', method);
    } catch {
      // Ignore storage errors
    }
  }

  function setDeliveryLocation(loc: DeliveryLocation) {
    setDeliveryLocationState(loc);
    try {
      localStorage.setItem('zenvora_delivery_location', JSON.stringify(loc));
    } catch {
      // Ignore storage errors
    }
  }
  const [preferredPaymentMethod, setPreferredPaymentMethodState] = useState<PaymentMethod>(() => {
    try {
      const saved = localStorage.getItem('zenvora_payment_method');
      if (saved === 'cod' || saved === 'jazzcash' || saved === 'easypaisa') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'cod';
  });

  function setPreferredPaymentMethod(method: PaymentMethod) {
    setPreferredPaymentMethodState(method);
    try {
      localStorage.setItem('zenvora_payment_method', method);
    } catch {
      // Ignore storage errors
    }
  }

  async function refreshPaymentProviders(): Promise<PaymentProviderStatus | null> {
    try {
      const res = await fetch('/api/payments/config');
      if (!res.ok) return null;
      const data = (await res.json()) as PaymentProviderStatus;
      setPaymentProviders(data);
      return data;
    } catch {
      return null;
    }
  }

  const [compareIds, setCompareIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('zenvora_compare_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 4) : [];
    } catch {
      return [];
    }
  });

  function toggleCompare(productId: string) {
    setCompareIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId].slice(-4);
      try {
        localStorage.setItem('zenvora_compare_ids', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function clearCompare() {
    setCompareIds([]);
    try {
      localStorage.removeItem('zenvora_compare_ids');
    } catch {
      // Ignore
    }
  }

  const [followedSellerIds, setFollowedSellerIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('zenvora_followed_stores');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  function toggleFollowStore(sellerId: string) {
    setFollowedSellerIds((prev) => {
      const next = prev.includes(sellerId)
        ? prev.filter((id) => id !== sellerId)
        : [...prev, sellerId].slice(0, 50);
      try {
        localStorage.setItem('zenvora_followed_stores', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }

  const [orderNote, setOrderNoteState] = useState<string>(() => {
    try {
      return localStorage.getItem('zenvora_order_note') || '';
    } catch {
      return '';
    }
  });

  function setOrderNote(note: string) {
    const clean = note.slice(0, 300);
    setOrderNoteState(clean);
    try {
      localStorage.setItem('zenvora_order_note', clean);
    } catch {
      // Ignore
    }
  }

  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);
  const cartToastTimerRef = useRef<number | null>(null);

  function clearCartFeedback() {
    setCartFeedback(null);
  }

  const autoSeededRef = useRef(false);

  function normalizeSettings(raw: PlatformSettings): PlatformSettings {
    const phone =
      !raw.supportPhone || raw.supportPhone === '+92 300 0000000'
        ? PRIMARY_SUPPORT_PHONE
        : raw.supportPhone;
    return {
      ...raw,
      supportPhone: phone,
      defaultCommissionPercent: 10,
      bykeaFeePkr: typeof raw.bykeaFeePkr === 'number' ? raw.bykeaFeePkr : 300,
      indriveFeePkr: typeof raw.indriveFeePkr === 'number' ? raw.indriveFeePkr : 350,
      yangoFeePkr: typeof raw.yangoFeePkr === 'number' ? raw.yangoFeePkr : 350,
    };
  }

  function recordProductView(productId: string) {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      try {
        localStorage.setItem('zenvora_recently_viewed', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  function normalizeProduct(prod: Product): Product {
    const seedMatch = SEED_PRODUCTS.find((s) => s.id === prod.id);
    const cleaned = (prod.images || [])
      .map((img) => {
        if (
          !img ||
          img.startsWith('/src/assets/') ||
          img.startsWith('/assets/') ||
          img.includes('hero_zenvora_marketplace')
        ) {
          return seedMatch?.images?.[0] || resolveProductImageByName(prod.name, prod.categoryName);
        }
        return img;
      })
      .filter(Boolean);
    if (cleaned.length === 0) {
      return {
        ...prod,
        images: [seedMatch?.images?.[0] || resolveProductImageByName(prod.name, prod.categoryName)],
      };
    }
    return { ...prod, images: cleaned };
  }

  function normalizeBanner(banner: Banner): Banner {
    const seedMatch = SEED_BANNERS.find((s) => s.id === banner.id);
    const firstImg = banner.imageUrl || '';
    if (!firstImg || firstImg.startsWith('/src/assets/') || firstImg.startsWith('/assets/')) {
      return { ...banner, imageUrl: seedMatch?.imageUrl || CATALOG_IMAGES.hero };
    }
    return banner;
  }

  async function refreshPublicCatalog() {
    setLoadingCatalog(true);
    try {
      const [prodSnap, catSnap, storeSnap, bannerSnap, settingsSnap] =
        await Promise.all([
          getDocs(
            query(
              collection(db, 'products'),
              where('isActive', '==', true),
              where('approvalStatus', '==', 'approved')
            )
          ),
          getDocs(collection(db, 'categories')),
          getDocs(query(collection(db, 'stores'), where('status', '==', 'approved'))),
          getDocs(query(collection(db, 'banners'), where('isActive', '==', true))),
          getDoc(doc(db, 'platform_settings', 'global')),
        ]);

      setDbProducts(prodSnap.docs.map((d) => normalizeProduct({ id: d.id, ...d.data() } as Product)));
      setDbCategories(
        catSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Category))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
      setDbStores(storeSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Storefront)));
      setDbBanners(
        bannerSnap.docs
          .map((d) => normalizeBanner({ id: d.id, ...d.data() } as Banner))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
      setDbCoupons([]);
      if (settingsSnap.exists()) {
        setSettings(normalizeSettings(settingsSnap.data() as PlatformSettings));
      }
    } catch (error) {
      console.error('Error loading marketplace catalog:', error);
    } finally {
      setLoadingCatalog(false);
    }
  }

  useEffect(() => {
    void refreshPublicCatalog();
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setPaymentProviders(data as PaymentProviderStatus);
      })
      .catch(() => {});
  }, []);

  // Real-time catalog subscriptions so updates from Admin/Seller appear instantly
  useEffect(() => {
    const unsubProducts = onSnapshot(
      query(
        collection(db, 'products'),
        where('isActive', '==', true),
        where('approvalStatus', '==', 'approved')
      ),
      (snap) => {
        setDbProducts(snap.docs.map((d) => normalizeProduct({ id: d.id, ...d.data() } as Product)));
        setLoadingCatalog(false);
      },
      (err) => {
        console.error('Products listener error:', err);
        setLoadingCatalog(false);
      }
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        setDbCategories(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as Category))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
      },
      (err) => {
        console.error('Categories listener error:', err);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'platform_settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSettings(normalizeSettings(snap.data() as PlatformSettings));
        }
      },
      (err) => {
        console.error('Platform settings listener error:', err);
      }
    );

    return () => {
      unsubProducts();
      unsubCategories();
      unsubSettings();
    };
  }, []);

  // Automatically initialize Firestore catalog on first Admin sign-in if database is empty
  useEffect(() => {
    if (
      !loadingCatalog &&
      isAdmin &&
      firebaseUser &&
      dbProducts.length === 0 &&
      !autoSeededRef.current
    ) {
      autoSeededRef.current = true;
      void seedDevelopmentMarketplace(firebaseUser.uid).then(() => refreshPublicCatalog());
    }
  }, [loadingCatalog, isAdmin, firebaseUser, dbProducts.length]);

  const isPreviewCatalog = !loadingCatalog && dbProducts.length === 0;
  const products = dbProducts.length > 0 ? dbProducts : SEED_PRODUCTS;
  const categories = dbCategories.length > 0 ? dbCategories : SEED_CATEGORIES;
  const stores = dbStores.length > 0 ? dbStores : SEED_STORES;
  const banners = useMemo(() => {
    if (dbBanners.length === 0) return SEED_BANNERS;
    const dbIds = new Set(dbBanners.map((b) => b.id));
    const extras = SEED_BANNERS.filter((sb) => !dbIds.has(sb.id));
    return [...dbBanners, ...extras].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [dbBanners]);
  const coupons = dbCoupons.length > 0 ? dbCoupons : SEED_COUPONS;

  // Load and sync persistent Cart & Wishlist when signed in
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      return;
    }

    const unsubCart = onSnapshot(
      doc(db, 'carts', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { items?: CartItem[]; couponCode?: string };
          if (Array.isArray(data.items)) {
            setCart(data.items);
          }
          setAppliedCouponCode('');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `carts/${firebaseUser.uid}`)
    );

    const unsubWish = onSnapshot(
      doc(db, 'wishlists', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { productIds?: string[] };
          if (Array.isArray(data.productIds)) {
            setWishlistIds(data.productIds);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `wishlists/${firebaseUser.uid}`)
    );

    return () => {
      unsubCart();
      unsubWish();
    };
  }, [firebaseUser]);

  async function persistCart(nextItems: CartItem[], nextCouponCode = appliedCouponCode) {
    setCart(nextItems);
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    try {
      await setDoc(doc(db, 'carts', firebaseUser.uid), {
        uid: firebaseUser.uid,
        items: nextItems.slice(0, 50),
        couponCode: nextCouponCode.slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `carts/${firebaseUser.uid}`);
    }
  }

  function addToCart(product: Product, quantity = 1, size?: string, color?: string) {
    const unitPricePkr = effectivePrice(product.pricePkr, product.discountPricePkr);
    const next = [...cart];
    const idx = next.findIndex(
      (i) =>
        i.productId === product.id &&
        (i.selectedSize || '') === (size || '') &&
        (i.selectedColor || '') === (color || '')
    );

    if (idx >= 0) {
      next[idx] = {
        ...next[idx],
        quantity: Math.min(product.stock, next[idx].quantity + quantity),
        unitPricePkr,
        maxStock: product.stock,
      };
    } else {
      next.push({
        productId: product.id,
        sellerId: product.sellerId,
        storeName: product.storeName,
        name: product.name,
        sku: product.sku,
        image: product.images[0] || '',
        unitPricePkr,
        quantity: Math.min(product.stock, Math.max(1, quantity)),
        selectedSize: size,
        selectedColor: color,
        maxStock: product.stock,
      });
    }
    void persistCart(next);
    setCartFeedback(`Added "${product.name}" to cart`);
    if (cartToastTimerRef.current) window.clearTimeout(cartToastTimerRef.current);
    cartToastTimerRef.current = window.setTimeout(() => setCartFeedback(null), 2600);
  }

  function updateCartQuantity(productId: string, quantity: number, size?: string, color?: string) {
    if (quantity <= 0) {
      removeFromCart(productId, size, color);
      return;
    }
    const next = cart.map((i) =>
      i.productId === productId &&
      (i.selectedSize || '') === (size || '') &&
      (i.selectedColor || '') === (color || '')
        ? { ...i, quantity: Math.min(i.maxStock || 99, quantity) }
        : i
    );
    void persistCart(next);
  }

  function removeFromCart(productId: string, size?: string, color?: string) {
    const next = cart.filter(
      (i) =>
        !(
          i.productId === productId &&
          (i.selectedSize || '') === (size || '') &&
          (i.selectedColor || '') === (color || '')
        )
    );
    void persistCart(next);
  }

  async function clearCart() {
    setAppliedCouponCode('');
    setOrderNote('');
    await persistCart([], '');
  }

  const cartSubtotalPkr = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPricePkr * item.quantity, 0),
    [cart]
  );

  const appliedCoupon: Coupon | null = null;
  const cartDiscountPkr = 0;

  const cartShippingPkr = useMemo(() => {
    if (cart.length === 0) return 0;
    return getDeliveryFeePkr(deliveryMethod, cartSubtotalPkr, settings);
  }, [cart.length, cartSubtotalPkr, deliveryMethod, settings]);

  const cartTotalPkr = Math.max(0, cartSubtotalPkr + cartShippingPkr);

  function applyCouponCode(_rawCode: string): { ok: boolean; message: string } {
    return { ok: false, message: 'Discount vouchers are not enabled.' };
  }

  function clearCoupon() {
    setAppliedCouponCode('');
    void persistCart(cart, '');
  }

  async function toggleWishlist(productId: string) {
    const exists = wishlistIds.includes(productId);
    const next = exists
      ? wishlistIds.filter((id) => id !== productId)
      : [...wishlistIds, productId].slice(0, 100);
    setWishlistIds(next);

    if (!firebaseUser || !firebaseUser.emailVerified) return;
    try {
      await setDoc(doc(db, 'wishlists', firebaseUser.uid), {
        uid: firebaseUser.uid,
        productIds: next,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `wishlists/${firebaseUser.uid}`);
    }
  }

  return (
    <MarketplaceContext.Provider
      value={{
        products,
        categories,
        stores,
        banners,
        coupons,
        settings,
        paymentProviders,
        cart,
        wishlistIds,
        appliedCoupon,
        loadingCatalog,
        isPreviewCatalog,
        cartSubtotalPkr,
        cartDiscountPkr,
        cartShippingPkr,
        cartTotalPkr,
        deliveryMethod,
        setDeliveryMethod,
        deliveryLocation,
        setDeliveryLocation,
        preferredPaymentMethod,
        setPreferredPaymentMethod,
        refreshPaymentProviders,
        compareIds,
        toggleCompare,
        clearCompare,
        followedSellerIds,
        toggleFollowStore,
        orderNote,
        setOrderNote,
        quickViewProduct,
        setQuickViewProduct,
        cartFeedback,
        clearCartFeedback,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        applyCouponCode,
        clearCoupon,
        toggleWishlist,
        recentlyViewedIds,
        recordProductView,
        refreshPublicCatalog,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used inside MarketplaceProvider');
  return ctx;
}
