import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  DollarSign,
  Edit3,
  Images,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { resolveProductImageByName } from '../assets/catalogImages';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  DISPATCH_COURIERS,
  generateTrackingRef,
  getDeliveryOptionMeta,
} from '../lib/deliveryPartners';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatPkr, formatTimestamp, generateSafeId } from '../lib/formatters';
import { uploadProductImageFile } from '../lib/storageAdapter';
import { ParcelDispatchModal } from './ParcelDispatchModal';
import { ProductImageSlides } from './ProductImageSlides';
import type {
  AppView,
  CommissionRecord,
  FinancialTransaction,
  OrderStatus,
  PayoutRequest,
  Product,
  SellerBalance,
  SellerOrder,
  Storefront,
} from '../types/marketplace';

interface SellerDashboardViewProps {
  onNavigate: (view: AppView) => void;
}

export function SellerDashboardView({ onNavigate }: SellerDashboardViewProps) {
  const { firebaseUser, sellerApplication, isApprovedSeller } = useAuth();
  const { categories, settings, refreshPublicCatalog } = useMarketplace();

  const [tab, setTab] = useState<'overview' | 'products' | 'orders' | 'finance' | 'store'>('overview');
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [myOrders, setMyOrders] = useState<SellerOrder[]>([]);
  const [myCommissions, setMyCommissions] = useState<CommissionRecord[]>([]);
  const [myTransactions, setMyTransactions] = useState<FinancialTransaction[]>([]);
  const [myPayouts, setMyPayouts] = useState<PayoutRequest[]>([]);
  const [myBalance, setMyBalance] = useState<SellerBalance | null>(null);
  const [myStore, setMyStore] = useState<Storefront | null>(null);

  // Product Form State
  const [showProdForm, setShowProdForm] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pDiscount, setPDiscount] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pSizes, setPSizes] = useState('Standard');
  const [pColors, setPColors] = useState('Default');
  const [pImages, setPImages] = useState<string[]>([]);
  const [newImgUrl, setNewImgUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProd, setSavingProd] = useState(false);
  const [prodError, setProdError] = useState<string | null>(null);

  // Order tracking & rider dispatch form
  const [trackingDrafts, setTrackingDrafts] = useState<
    Record<string, { courier: string; tracking: string; riderName: string; riderPhone: string }>
  >({});
  const [dispatchSlipOrder, setDispatchSlipOrder] = useState<SellerOrder | null>(null);

  // Payout form
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'bank_transfer' | 'jazzcash' | 'easypaisa'>('jazzcash');
  const [payoutTitle, setPayoutTitle] = useState('');
  const [payoutNumber, setPayoutNumber] = useState('');
  const [payoutMsg, setPayoutMsg] = useState<string | null>(null);

  // Store branding form
  const [sName, setSName] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sCity, setSCity] = useState('');
  const [storeSavedMsg, setStoreSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser || !isApprovedSeller) return;
    const uid = firebaseUser.uid;

    const u1 = onSnapshot(
      query(collection(db, 'products'), where('sellerId', '==', uid)),
      (snap) => setMyProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );
    const u2 = onSnapshot(
      query(collection(db, 'seller_orders'), where('sellerId', '==', uid)),
      (snap) => setMyOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as SellerOrder))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'seller_orders')
    );
    const u3 = onSnapshot(
      query(collection(db, 'commissions'), where('sellerId', '==', uid)),
      (snap) => setMyCommissions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommissionRecord))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'commissions')
    );
    const u4 = onSnapshot(
      query(collection(db, 'transactions'), where('sellerId', '==', uid)),
      (snap) => setMyTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FinancialTransaction))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
    );
    const u5 = onSnapshot(
      query(collection(db, 'payouts'), where('sellerId', '==', uid)),
      (snap) => setMyPayouts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PayoutRequest))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'payouts')
    );
    const u6 = onSnapshot(
      doc(db, 'seller_balances', uid),
      (snap) => setMyBalance(snap.exists() ? (snap.data() as SellerBalance) : null),
      (err) => handleFirestoreError(err, OperationType.GET, `seller_balances/${uid}`)
    );
    const u7 = onSnapshot(
      doc(db, 'stores', uid),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() } as Storefront;
          setMyStore(data);
          setSName(data.storeName);
          setSDesc(data.description);
          setSCity(data.city || '');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `stores/${uid}`)
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
    };
  }, [firebaseUser, isApprovedSeller]);

  const stats = useMemo(() => {
    const grossRevenue = myOrders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
      .reduce((sum, o) => sum + o.subtotalPkr, 0);
    const pendingOrders = myOrders.filter((o) => ['pending', 'confirmed', 'processing', 'shipped'].includes(o.status)).length;
    const completedOrders = myOrders.filter((o) => o.status === 'delivered').length;
    return {
      totalOrders: myOrders.length,
      totalProducts: myProducts.length,
      grossRevenue,
      pendingOrders,
      completedOrders,
    };
  }, [myOrders, myProducts]);

  if (!firebaseUser || !isApprovedSeller) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-4">
          <Store className="w-10 h-10 text-[#4D694E] mx-auto" />
          <h1 className="text-xl font-bold text-[#1E291F]">Approved Seller Access Required</h1>
          <p className="text-sm text-[#475648]">
            {sellerApplication
              ? `Your store application is currently "${sellerApplication.status}".`
              : 'Apply to become a Zenvora seller to access the Merchant Dashboard.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('seller-register')}
            className="px-6 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
          >
            Go to Seller Registration
          </button>
        </div>
      </div>
    );
  }

  function openNewProductModal() {
    setEditingProd(null);
    setPName('');
    setPDesc('');
    setPSku(`ZV-${Date.now().toString().slice(-5)}`);
    setPCategoryId(categories[0]?.id || 'cat_electronics');
    setPBrand(sellerApplication?.storeName || '');
    setPPrice('');
    setPDiscount('');
    setPStock('10');
    setPSizes('Standard');
    setPColors('Default');
    setPImages([]);
    setProdError(null);
    setShowProdForm(true);
  }

  function openEditProductModal(prod: Product) {
    setEditingProd(prod);
    setPName(prod.name);
    setPDesc(prod.description);
    setPSku(prod.sku);
    setPCategoryId(prod.categoryId);
    setPBrand(prod.brand);
    setPPrice(String(prod.pricePkr));
    setPDiscount(prod.discountPricePkr ? String(prod.discountPricePkr) : '');
    setPStock(String(prod.stock));
    setPSizes((prod.sizes || ['Standard']).join(', '));
    setPColors((prod.colors || ['Default']).join(', '));
    setPImages(prod.images.length ? prod.images : [resolveProductImageByName(prod.name, prod.categoryName)]);
    setProdError(null);
    setShowProdForm(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadingImg(true);
    setProdError(null);
    try {
      const remainingSlots = Math.max(0, 8 - pImages.length);
      const filesToUpload = files.slice(0, remainingSlots);
      const uploadedUrls: string[] = [];
      for (const file of filesToUpload) {
        const url = await uploadProductImageFile(file);
        uploadedUrls.push(url);
      }
      if (uploadedUrls.length > 0) {
        setPImages((prev) => [...prev, ...uploadedUrls].slice(0, 8));
      }
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  }

  function moveSlide(index: number, direction: -1 | 1) {
    setPImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    const priceNum = Number(pPrice);
    const discountNum = pDiscount ? Number(pDiscount) : 0;
    const stockNum = Math.max(0, Math.floor(Number(pStock)));
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setProdError('Enter a valid price in PKR.');
      return;
    }
    if (pImages.length === 0) {
      setProdError('Add at least one product image.');
      return;
    }

    setSavingProd(true);
    setProdError(null);
    const catObj = categories.find((c) => c.id === pCategoryId);
    const prodId = editingProd ? editingProd.id : generateSafeId('prod');
    const approvalStatus = editingProd
      ? editingProd.approvalStatus
      : settings.requireProductApproval
      ? 'pending'
      : 'approved';

    const payload = {
      sellerId: firebaseUser.uid,
      storeName: (sellerApplication?.storeName || myStore?.storeName || 'Zenvora Seller').slice(0, 80),
      name: pName.trim().slice(0, 140),
      description: pDesc.trim().slice(0, 2400),
      sku: pSku.trim().slice(0, 64),
      categoryId: pCategoryId || 'cat_electronics',
      categoryName: (catObj?.name || 'Electronics').slice(0, 64),
      brand: (pBrand.trim() || 'Generic').slice(0, 64),
      pricePkr: Math.round(priceNum),
      ...(discountNum > 0 && discountNum < priceNum ? { discountPricePkr: Math.round(discountNum) } : {}),
      stock: stockNum,
      images: pImages.slice(0, 8),
      sizes: pSizes.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12),
      colors: pColors.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12),
      isFeatured: editingProd?.isFeatured ?? false,
      isFlashSale: editingProd?.isFlashSale ?? false,
      isActive: editingProd?.isActive ?? true,
      approvalStatus,
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      if (editingProd) {
        batch.update(doc(db, 'products', prodId), payload);
      } else {
        batch.set(doc(db, 'products', prodId), {
          ...payload,
          rating: 5,
          reviewCount: 0,
          soldCount: 0,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(
        doc(db, 'inventory', prodId),
        {
          productId: prodId,
          sellerId: firebaseUser.uid,
          stock: stockNum,
          reserved: 0,
          lowStockThreshold: 5,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      setShowProdForm(false);
      await refreshPublicCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${prodId}`);
    } finally {
      setSavingProd(false);
    }
  }

  async function handleDeleteProduct(productId: string) {
    try {
      await deleteDoc(doc(db, 'products', productId));
      await refreshPublicCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  }

  async function handleUpdateSubOrder(subOrder: SellerOrder, nextStatus: OrderStatus) {
    if (!firebaseUser) return;
    const draft = trackingDrafts[subOrder.id] || {
      courier: subOrder.courier || getDeliveryOptionMeta(subOrder.deliveryMethod).courierLabel,
      tracking: subOrder.trackingNumber || '',
      riderName: subOrder.riderName || '',
      riderPhone: subOrder.riderPhone || '',
    };

    const resolvedTracking =
      nextStatus === 'shipped' && !draft.tracking.trim()
        ? generateTrackingRef(draft.courier)
        : draft.tracking.trim();

    const batch = writeBatch(db);
    batch.update(doc(db, 'seller_orders', subOrder.id), {
      status: nextStatus,
      courier: draft.courier.slice(0, 64),
      trackingNumber: resolvedTracking.slice(0, 80),
      riderName: draft.riderName.trim().slice(0, 80),
      riderPhone: draft.riderPhone.trim().slice(0, 24),
      updatedAt: serverTimestamp(),
    });

    if (nextStatus === 'shipped' && subOrder.status !== 'shipped') {
      batch.set(doc(db, 'notifications', generateSafeId('notif')), {
        userId: subOrder.customerId,
        title: `Parcel Dispatched (#${subOrder.orderNumber})`,
        message: `Your parcel from ${subOrder.storeName} is on the way via ${draft.courier}${
          draft.riderName ? ` (Rider: ${draft.riderName}${draft.riderPhone ? ` · ${draft.riderPhone}` : ''})` : ''
        }. Ref: ${resolvedTracking || 'Assigned'}.`,
        type: 'order',
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    // If marking delivered and commission was pending, release seller net earnings from pending -> available
    if (nextStatus === 'delivered' && subOrder.status !== 'delivered') {
      const comm = myCommissions.find((c) => c.sellerOrderId === subOrder.id && c.status === 'pending');
      if (comm) {
        batch.update(doc(db, 'commissions', comm.id), {
          status: 'available',
          updatedAt: serverTimestamp(),
        });
        if (myBalance && myBalance.pendingBalancePkr >= comm.sellerNetPkr) {
          batch.update(doc(db, 'seller_balances', firebaseUser.uid), {
            pendingBalancePkr: myBalance.pendingBalancePkr - comm.sellerNetPkr,
            availableBalancePkr: myBalance.availableBalancePkr + comm.sellerNetPkr,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.set(doc(db, 'notifications', generateSafeId('notif')), {
        userId: subOrder.customerId,
        title: `Parcel Delivered (#${subOrder.orderNumber})`,
        message: `Your parcel from ${subOrder.storeName} has been marked delivered.`,
        type: 'order',
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      if (resolvedTracking && !draft.tracking.trim()) {
        setTrackingDrafts((prev) => ({
          ...prev,
          [subOrder.id]: { ...draft, tracking: resolvedTracking },
        }));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `seller_orders/${subOrder.id}`);
    }
  }

  async function handlePayoutRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    const amt = Math.round(Number(payoutAmount));
    const available = myBalance?.availableBalancePkr ?? 0;
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayoutMsg('Enter a valid payout amount in PKR.');
      return;
    }
    if (amt > available) {
      setPayoutMsg(`Requested amount exceeds available balance (${formatPkr(available)}).`);
      return;
    }

    const payoutId = generateSafeId('payreq');
    try {
      await setDoc(doc(db, 'payouts', payoutId), {
        sellerId: firebaseUser.uid,
        storeName: (sellerApplication?.storeName || 'Store').slice(0, 80),
        amountPkr: amt,
        method: payoutMethod,
        accountTitle: payoutTitle.trim().slice(0, 100),
        accountNumber: payoutNumber.trim().slice(0, 40),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPayoutAmount('');
      setPayoutTitle('');
      setPayoutNumber('');
      setPayoutMsg('Payout request submitted for admin approval.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `payouts/${payoutId}`);
    }
  }

  async function handleSaveStoreBranding(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'stores', firebaseUser.uid), {
        storeName: sName.trim().slice(0, 80),
        description: sDesc.trim().slice(0, 600),
        city: sCity.trim().slice(0, 64),
        updatedAt: serverTimestamp(),
      });
      setStoreSavedMsg('Store branding saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${firebaseUser.uid}`);
    }
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#4D694E]">
            Seller Center · Fixed 10% Platform Commission on Every Sale
          </div>
          <h1 className="text-2xl font-extrabold text-[#1E291F]">
            {sellerApplication?.storeName || 'My Store Dashboard'}
          </h1>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-[#EFE4C6] rounded-xl">
          {(
            [
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'products', label: `Products (${myProducts.length})`, icon: Package },
              { id: 'orders', label: `Orders (${myOrders.length})`, icon: ShoppingBag },
              { id: 'finance', label: 'Earnings & Payouts', icon: DollarSign },
              { id: 'store', label: 'Store Branding', icon: Store },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-[#4D694E] text-[#FFF3D5] shadow-sm'
                  : 'text-[#354436] hover:text-[#1E291F]'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Gross Sales', val: formatPkr(stats.grossRevenue) },
              { label: 'Available Balance', val: formatPkr(myBalance?.availableBalancePkr ?? 0) },
              { label: 'Pending Balance', val: formatPkr(myBalance?.pendingBalancePkr ?? 0) },
              { label: 'Orders (Pending / Done)', val: `${stats.pendingOrders} / ${stats.completedOrders}` },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-5">
                <div className="text-xs text-[#667567]">{kpi.label}</div>
                <div className="text-xl font-extrabold text-[#1E291F] mt-1 tabular-nums">{kpi.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6">
            <h2 className="text-base font-bold text-[#1E291F] mb-4">Recent Seller Suborders</h2>
            {myOrders.length === 0 ? (
              <p className="text-sm text-[#667567]">No customer orders received yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-[#667567] border-b border-[#E6D9B8]">
                    <tr>
                      <th className="py-2 pr-4">Order</th>
                      <th className="py-2 pr-4">Customer</th>
                      <th className="py-2 pr-4">Subtotal</th>
                      <th className="py-2 pr-4">Commission</th>
                      <th className="py-2 pr-4">Net Earnings</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE4C6] tabular-nums text-[#354436]">
                    {myOrders.slice(0, 6).map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#1E291F]">#{o.orderNumber}</td>
                        <td className="py-3 pr-4">{o.customerName} · {o.shippingCity}</td>
                        <td className="py-3 pr-4">{formatPkr(o.subtotalPkr)}</td>
                        <td className="py-3 pr-4 text-[#667567]">-{formatPkr(o.commissionPkr)}</td>
                        <td className="py-3 pr-4 font-bold text-emerald-700">{formatPkr(o.netEarningsPkr)}</td>
                        <td className="py-3 capitalize font-semibold text-[#4D694E]">{o.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-[#1E291F]">Your Product Catalog</h2>
            <button
              type="button"
              onClick={openNewProductModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>

          <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[#667567] bg-[#FFF8E6] border-b border-[#E6D9B8]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE4C6] tabular-nums text-[#354436]">
                {myProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold text-[#1E291F]">{p.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#667567]">{p.sku}</td>
                    <td className="px-4 py-3 font-semibold text-[#4D694E]">
                      {formatPkr(p.discountPricePkr || p.pricePkr)}
                    </td>
                    <td className="px-4 py-3">{p.stock}</td>
                    <td className="px-4 py-3 capitalize">{p.approvalStatus}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditProductModal(p)}
                        className="p-1.5 rounded-lg border border-[#E6D9B8] bg-[#FFF8E6] text-[#354436] hover:border-[#4D694E] hover:text-[#4D694E]"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(p.id)}
                        className="p-1.5 rounded-lg border border-[#E6D9B8] bg-[#FFF8E6] text-red-600 hover:bg-red-50"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showProdForm && (
        <div className="fixed inset-0 z-50 bg-[#1E291F]/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-[#1E291F]">
              {editingProd ? 'Edit Product' : 'Add New Product'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">SKU</label>
                <input
                  type="text"
                  required
                  value={pSku}
                  onChange={(e) => setPSku(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm font-mono focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Category</label>
                <select
                  value={pCategoryId}
                  onChange={(e) => setPCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Brand</label>
                <input
                  type="text"
                  required
                  value={pBrand}
                  onChange={(e) => setPBrand(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Price (PKR)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm tabular-nums focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Discount Price</label>
                <input
                  type="number"
                  min={0}
                  value={pDiscount}
                  onChange={(e) => setPDiscount(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm tabular-nums focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Stock Qty</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm tabular-nums focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            {Number(pPrice) > 0 && (() => {
              const effectiveUnitPrice =
                Number(pDiscount) > 0 && Number(pDiscount) < Number(pPrice)
                  ? Number(pDiscount)
                  : Number(pPrice);
              const commissionFee = Math.round((effectiveUnitPrice * 10) / 100);
              const sellerNet = effectiveUnitPrice - commissionFee;
              return (
                <div className="p-3 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#263627] tabular-nums">
                  <span>
                    Sale Price: <strong className="font-bold">{formatPkr(effectiveUnitPrice)}</strong>
                  </span>
                  <span>
                    Zenvora Commission (10%): <strong className="font-bold">-{formatPkr(commissionFee)}</strong>
                  </span>
                  <span>
                    Your Net Earnings (90%): <strong className="font-extrabold text-[#4D694E]">{formatPkr(sellerNet)}</strong>
                  </span>
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Sizes (comma-separated)</label>
                <input
                  type="text"
                  value={pSizes}
                  onChange={(e) => setPSizes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Colors (comma-separated)</label>
                <input
                  type="text"
                  value={pColors}
                  onChange={(e) => setPColors(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Description</label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>

            <div className="space-y-3 p-4 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#354436]">
                  <Images className="w-4 h-4 text-[#4D694E]" />
                  Product Slide Pictures ({pImages.length}/8)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const catName = categories.find((c) => c.id === pCategoryId)?.name || '';
                    const autoImg = resolveProductImageByName(pName || catName, catName);
                    if (autoImg) {
                      setPImages((prev) =>
                        prev.includes(autoImg) ? prev : [...prev, autoImg].slice(0, 8)
                      );
                    }
                  }}
                  className="text-[11px] font-semibold text-[#4D694E] hover:underline"
                >
                  + Auto-add matching studio photo
                </button>
              </div>
              <p className="text-[11px] text-[#667567]">
                Upload multiple photos to display as interactive slides on the marketplace cards and product page.
              </p>

              {pImages.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start pt-1">
                  <div className="sm:col-span-5">
                    <div className="text-[11px] font-semibold text-[#475648] mb-1.5">
                      Live Slides Preview
                    </div>
                    <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#D6C79E] bg-[#FFFDF7]">
                      <ProductImageSlides
                        images={pImages}
                        alt={pName || 'Product Slide Preview'}
                        variant="card"
                        autoPlay
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-7 flex flex-wrap gap-2.5">
                    {pImages.map((img, i) => (
                      <div
                        key={`${img}-${i}`}
                        className="relative w-20 rounded-lg overflow-hidden border border-[#D6C79E] bg-[#FFFDF7]"
                      >
                        <div className="aspect-square relative">
                          <img src={img} alt={`Slide ${i + 1}`} className="w-full h-full object-cover" />
                          <span className="absolute top-0.5 left-0.5 px-1 py-0.5 rounded bg-[#1E291F]/80 text-[#FFF3D5] text-[9px] font-semibold">
                            {i === 0 ? 'Slide 1' : `#${i + 1}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPImages((prev) => prev.filter((_, idx) => idx !== i))}
                            aria-label={`Remove slide ${i + 1}`}
                            className="absolute top-0.5 right-0.5 bg-red-600/90 text-white text-[10px] w-4 h-4 rounded flex items-center justify-center hover:bg-red-700"
                          >
                            ×
                          </button>
                        </div>
                        <div className="flex items-center justify-between px-1 py-1 bg-[#FFF8E6] border-t border-[#E6D9B8]">
                          <button
                            type="button"
                            disabled={i === 0}
                            onClick={() => moveSlide(i, -1)}
                            aria-label="Move slide left"
                            className="p-0.5 text-[#354436] hover:text-[#4D694E] disabled:opacity-30"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={i === pImages.length - 1}
                            onClick={() => moveSlide(i, 1)}
                            aria-label="Move slide right"
                            className="p-0.5 text-[#354436] hover:text-[#4D694E] disabled:opacity-30"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 items-center pt-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#4D694E] bg-[#4D694E] text-xs font-semibold text-[#FFF3D5] cursor-pointer hover:bg-[#3B523C] transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImg ? 'Uploading Slides...' : 'Upload Slide Photos (Multiple)'}
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                </label>
                <input
                  type="url"
                  value={newImgUrl}
                  onChange={(e) => setNewImgUrl(e.target.value)}
                  placeholder="Or paste HTTPS image URL..."
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-[#1E291F] placeholder:text-[#8B988C] text-xs focus:outline-none focus:border-[#4D694E]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newImgUrl.trim().startsWith('http')) {
                      setPImages((prev) => [...prev, newImgUrl.trim()].slice(0, 8));
                      setNewImgUrl('');
                    }
                  }}
                  className="px-3 py-2 rounded-lg bg-[#EFE4C6] text-[#1E291F] text-xs font-semibold hover:bg-[#E6D9B8]"
                >
                  Add URL
                </button>
              </div>
            </div>

            {prodError && <p className="text-xs text-red-600">{prodError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProdForm(false)}
                className="px-4 py-2 rounded-lg border border-[#D6C79E] text-xs font-semibold text-[#354436] hover:border-[#4D694E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProd}
                className="px-5 py-2 rounded-lg bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
              >
                {savingProd ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-10 text-center text-sm text-[#667567]">
              No seller orders assigned to your store yet.
            </div>
          ) : (
            myOrders.map((sub) => {
              const deliveryMeta = getDeliveryOptionMeta(sub.deliveryMethod);
              const draft = trackingDrafts[sub.id] || {
                courier: sub.courier || deliveryMeta.courierLabel,
                tracking: sub.trackingNumber || '',
                riderName: sub.riderName || '',
                riderPhone: sub.riderPhone || '',
              };
              return (
                <div key={sub.id} className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold font-mono text-[#1E291F]">
                          Suborder #{sub.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#EEF3EE] border border-[#C5D5C6] text-[11px] font-semibold text-[#263627]">
                          {deliveryMeta.courierLabel}
                          {typeof sub.deliveryFeePkr === 'number'
                            ? ` · Fee: ${sub.deliveryFeePkr === 0 ? 'Free' : formatPkr(sub.deliveryFeePkr)}`
                            : ''}
                        </span>
                        {sub.deliveryPin && (
                          <span className="px-2 py-0.5 rounded bg-[#FFF8E6] border border-[#D6C79E] text-[11px] font-mono font-bold text-[#1E291F]">
                            PIN: {sub.deliveryPin}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#667567] mt-1">
                        {formatTimestamp(sub.createdAt)} · Deliver to: {sub.customerName}
                        {sub.customerPhone ? ` (${sub.customerPhone})` : ''} · {sub.shippingAddress},{' '}
                        {sub.shippingCity}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-bold text-[#1E291F]">
                        Gross: {formatPkr(sub.subtotalPkr)}
                      </div>
                      <div className="text-xs text-emerald-700 font-semibold">
                        Your Net ({100 - sub.commissionRate}%): {formatPkr(sub.netEarningsPkr)}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#FFF8E6] border border-[#E6D9B8] rounded-xl p-3 space-y-1 text-xs text-[#354436]">
                    {sub.items.map((item, i) => (
                      <div key={i} className="flex justify-between">
                        <span>
                          {item.quantity}x {item.productName} ({item.variantLabel})
                        </span>
                        <span className="font-semibold tabular-nums text-[#1E291F]">{formatPkr(item.lineTotalPkr)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#FFF8E6]/60 border border-[#E6D9B8] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E291F]">
                        <Truck className="w-3.5 h-3.5 text-[#4D694E]" />
                        <span>Rider & Parcel Dispatch (Bykea / InDrive / Yango / Courier)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDispatchSlipOrder(sub)}
                        className="px-3 py-1 rounded-lg border border-[#4D694E] bg-[#EEF3EE] text-[#263627] text-xs font-bold hover:bg-[#4D694E] hover:text-[#FFF3D5] transition-colors"
                      >
                        Parcel Slip & Copy Rider Info
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <select
                        value={draft.courier}
                        onChange={(e) =>
                          setTrackingDrafts((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, courier: e.target.value },
                          }))
                        }
                        className="px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-[#1E291F] text-xs focus:outline-none focus:border-[#4D694E]"
                      >
                        {DISPATCH_COURIERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={draft.tracking}
                        onChange={(e) =>
                          setTrackingDrafts((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, tracking: e.target.value },
                          }))
                        }
                        placeholder="Ride / Tracking Ref"
                        className="px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-[#1E291F] placeholder:text-[#8B988C] text-xs font-mono focus:outline-none focus:border-[#4D694E]"
                      />
                      <input
                        type="text"
                        value={draft.riderName}
                        onChange={(e) =>
                          setTrackingDrafts((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, riderName: e.target.value },
                          }))
                        }
                        placeholder="Rider Name (optional)"
                        className="px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-[#1E291F] placeholder:text-[#8B988C] text-xs focus:outline-none focus:border-[#4D694E]"
                      />
                      <input
                        type="tel"
                        value={draft.riderPhone}
                        onChange={(e) =>
                          setTrackingDrafts((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, riderPhone: e.target.value },
                          }))
                        }
                        placeholder="Rider Phone (03xx-xxxxxxx)"
                        className="px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-[#1E291F] placeholder:text-[#8B988C] text-xs font-mono focus:outline-none focus:border-[#4D694E]"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2 justify-end pt-1">
                      {(['confirmed', 'processing', 'shipped', 'delivered'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={sub.status === 'cancelled' || sub.status === 'refunded'}
                          onClick={() => void handleUpdateSubOrder(sub, st)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-colors ${
                            sub.status === st
                              ? 'bg-[#4D694E] text-[#FFF3D5] border-[#4D694E]'
                              : 'border-[#D6C79E] bg-[#FFFDF7] text-[#354436] hover:border-[#4D694E] hover:text-[#4D694E]'
                          }`}
                        >
                          {st === 'shipped' ? 'Dispatch Parcel (In Transit)' : st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'finance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Available for Payout', val: formatPkr(myBalance?.availableBalancePkr ?? 0) },
              { label: 'Pending Delivery Settlement', val: formatPkr(myBalance?.pendingBalancePkr ?? 0) },
              { label: 'Total Net Earned (90%)', val: formatPkr(myBalance?.totalEarnedPkr ?? 0) },
              { label: 'Commission Paid (10%)', val: formatPkr(myBalance?.totalCommissionPaidPkr ?? 0) },
            ].map((k) => (
              <div key={k.label} className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-5">
                <div className="text-xs text-[#667567]">{k.label}</div>
                <div className="text-xl font-extrabold text-[#1E291F] mt-1 tabular-nums">{k.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handlePayoutRequest}
              className="lg:col-span-5 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-[#1E291F]">Request Payout</h2>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Amount (PKR)</label>
                <input
                  type="number"
                  required
                  min={100}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm tabular-nums focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Method</label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as typeof payoutMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                >
                  <option value="jazzcash">JazzCash</option>
                  <option value="easypaisa">Easypaisa</option>
                  <option value="bank_transfer">Bank Transfer (IBAN)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Account Title</label>
                <input
                  type="text"
                  required
                  value={payoutTitle}
                  onChange={(e) => setPayoutTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Account / Wallet Number</label>
                <input
                  type="text"
                  required
                  value={payoutNumber}
                  onChange={(e) => setPayoutNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm font-mono focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              {payoutMsg && <p className="text-xs text-[#4D694E] font-medium">{payoutMsg}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
              >
                Submit Payout Request
              </button>
            </form>

            <div className="lg:col-span-7 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1E291F]">Payout & Ledger History</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {myPayouts.map((p) => (
                  <div key={p.id} className="p-3 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] flex justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#1E291F]">{formatPkr(p.amountPkr)} via {p.method}</div>
                      <div className="text-[#667567]">{p.accountTitle} · {p.accountNumber}</div>
                    </div>
                    <span className="font-bold capitalize text-[#4D694E]">{p.status}</span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-[#E6D9B8]">
                <h3 className="text-xs font-bold text-[#354436] mb-2">Immutable Financial Ledger</h3>
                <div className="space-y-1.5 max-h-64 overflow-y-auto text-xs tabular-nums">
                  {myTransactions.map((t) => (
                    <div key={t.id} className="flex justify-between py-1.5 border-b border-[#EFE4C6]">
                      <span className="text-[#354436]">{t.note}</span>
                      <span className={t.type === 'sale_credit' ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                        {t.type === 'sale_credit' ? '+' : '-'}{formatPkr(t.amountPkr)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'store' && (
        <form onSubmit={handleSaveStoreBranding} className="max-w-2xl bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#1E291F]">Storefront Branding</h2>
          <div>
            <label className="block text-xs font-semibold text-[#354436] mb-1">Store Display Name</label>
            <input
              type="text"
              required
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#354436] mb-1">City</label>
            <input
              type="text"
              value={sCity}
              onChange={(e) => setSCity(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#354436] mb-1">Store Description</label>
            <textarea
              rows={3}
              required
              value={sDesc}
              onChange={(e) => setSDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
            />
          </div>
          {storeSavedMsg && <p className="text-xs text-[#4D694E] font-medium">{storeSavedMsg}</p>}
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
          >
            Update Storefront
          </button>
        </form>
      )}

      {dispatchSlipOrder && (
        <ParcelDispatchModal
          subOrder={dispatchSlipOrder}
          onClose={() => setDispatchSlipOrder(null)}
        />
      )}
    </div>
  );
}
