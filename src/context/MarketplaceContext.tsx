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
  DeliveryMethod,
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
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('bykea');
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
    const firstImg = banner.imageUrl || '';
    if (!firstImg || firstImg.startsWith('/src/assets/') || firstImg.startsWith('/assets/')) {
      return { ...banner, imageUrl: CATALOG_IMAGES.hero };
    }
    return banner;
  }

  async function refreshPublicCatalog() {
    setLoadingCatalog(true);
    try {
      const [prodSnap, catSnap, storeSnap, bannerSnap, couponSnap, settingsSnap] =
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
          getDocs(query(collection(db, 'coupons'), where('isActive', '==', true))),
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
      setDbCoupons(couponSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Coupon)));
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
  const banners = dbBanners.length > 0 ? dbBanners : SEED_BANNERS;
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
          if (typeof data.couponCode === 'string') {
            setAppliedCouponCode(data.couponCode);
          }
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
    await persistCart([], '');
  }

  const cartSubtotalPkr = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPricePkr * item.quantity, 0),
    [cart]
  );

  const appliedCoupon = useMemo(
    () =>
      coupons.find(
        (c) => c.isActive && c.code.toUpperCase() === appliedCouponCode.toUpperCase()
      ) ?? null,
    [coupons, appliedCouponCode]
  );

  const cartDiscountPkr = useMemo(() => {
    if (!appliedCoupon || cartSubtotalPkr < appliedCoupon.minOrderPkr) return 0;
    if (appliedCoupon.discountType === 'fixed') {
      return Math.min(appliedCoupon.discountValue, cartSubtotalPkr);
    }
    const raw = Math.round((cartSubtotalPkr * appliedCoupon.discountValue) / 100);
    return appliedCoupon.maxDiscountPkr ? Math.min(raw, appliedCoupon.maxDiscountPkr) : raw;
  }, [appliedCoupon, cartSubtotalPkr]);

  const cartShippingPkr = useMemo(() => {
    if (cart.length === 0) return 0;
    return getDeliveryFeePkr(deliveryMethod, cartSubtotalPkr, settings);
  }, [cart.length, cartSubtotalPkr, deliveryMethod, settings]);

  const cartTotalPkr = Math.max(0, cartSubtotalPkr - cartDiscountPkr + cartShippingPkr);

  function applyCouponCode(rawCode: string): { ok: boolean; message: string } {
    const normalized = rawCode.trim().toUpperCase();
    const match = coupons.find((c) => c.isActive && c.code.toUpperCase() === normalized);
    if (!match) {
      return { ok: false, message: 'Coupon code is invalid or expired.' };
    }
    if (cartSubtotalPkr < match.minOrderPkr) {
      return {
        ok: false,
        message: `Minimum order of PKR ${match.minOrderPkr.toLocaleString('en-PK')} required for ${match.code}.`,
      };
    }
    setAppliedCouponCode(match.code);
    void persistCart(cart, match.code);
    return { ok: true, message: `Coupon ${match.code} applied.` };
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
