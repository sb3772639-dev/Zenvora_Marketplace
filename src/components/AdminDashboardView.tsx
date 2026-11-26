import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Package,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatPkr, formatTimestamp, generateSafeId, slugify } from '../lib/formatters';
import { seedDevelopmentMarketplace } from '../lib/seedData';
import type {
  AuditLog,
  Banner,
  Category,
  Coupon,
  CustomerProfile,
  Order,
  PayoutRequest,
  PlatformSettings,
  Product,
  RefundRequest,
  Review,
  SellerApplication,
  SellerOrder,
} from '../types/marketplace';

export function AdminDashboardView() {
  const { firebaseUser, isAdmin } = useAuth();
  const { settings, paymentProviders, refreshPublicCatalog } = useMarketplace();

  const [tab, setTab] = useState<
    'overview' | 'sellers' | 'catalog' | 'orders' | 'payouts' | 'marketing' | 'payments' | 'settings' | 'logs'
  >('overview');

  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [sellers, setSellers] = useState<SellerApplication[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allSubOrders, setAllSubOrders] = useState<SellerOrder[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [seeding, setSeeding] = useState(false);
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  // Category creation
  const [newCatName, setNewCatName] = useState('');
  // Coupon creation
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPct, setNewCouponPct] = useState('10');
  const [newCouponMin, setNewCouponMin] = useState('2000');

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<PlatformSettings>(settings);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!firebaseUser || !isAdmin) return;

    const listeners = [
      onSnapshot(
        collection(db, 'customers'),
        (s) => setCustomers(s.docs.map((d) => d.data() as CustomerProfile)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
      ),
      onSnapshot(
        collection(db, 'sellers'),
        (s) => setSellers(s.docs.map((d) => d.data() as SellerApplication)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'sellers')
      ),
      onSnapshot(
        collection(db, 'products'),
        (s) => setAllProducts(s.docs.map((d) => ({ id: d.id, ...d.data() } as Product))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'products')
      ),
      onSnapshot(
        collection(db, 'categories'),
        (s) => setAllCategories(s.docs.map((d) => ({ id: d.id, ...d.data() } as Category))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'categories')
      ),
      onSnapshot(
        collection(db, 'orders'),
        (s) => setAllOrders(s.docs.map((d) => ({ id: d.id, ...d.data() } as Order))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      ),
      onSnapshot(
        collection(db, 'seller_orders'),
        (s) => setAllSubOrders(s.docs.map((d) => ({ id: d.id, ...d.data() } as SellerOrder))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'seller_orders')
      ),
      onSnapshot(
        collection(db, 'payouts'),
        (s) => setPayouts(s.docs.map((d) => ({ id: d.id, ...d.data() } as PayoutRequest))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'payouts')
      ),
      onSnapshot(
        collection(db, 'refunds'),
        (s) => setRefunds(s.docs.map((d) => ({ id: d.id, ...d.data() } as RefundRequest))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'refunds')
      ),
      onSnapshot(
        collection(db, 'coupons'),
        (s) => setCoupons(s.docs.map((d) => ({ id: d.id, ...d.data() } as Coupon))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
      ),
      onSnapshot(
        collection(db, 'banners'),
        (s) => setBanners(s.docs.map((d) => ({ id: d.id, ...d.data() } as Banner))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'banners')
      ),
      onSnapshot(
        collection(db, 'reviews'),
        (s) => setReviews(s.docs.map((d) => ({ id: d.id, ...d.data() } as Review))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
      ),
      onSnapshot(
        collection(db, 'audit_logs'),
        (s) => setAuditLogs(s.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'audit_logs')
      ),
    ];

    return () => listeners.forEach((u) => u());
  }, [firebaseUser, isAdmin]);

  const metrics = useMemo(() => {
    const grossSales = allOrders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
      .reduce((s, o) => s + o.totalPkr, 0);
    const totalCommission = allSubOrders
      .filter((s) => s.status !== 'cancelled' && s.status !== 'refunded')
      .reduce((s, o) => s + o.commissionPkr, 0);

    const byMethod = {
      cod: allOrders.filter((o) => o.paymentMethod === 'cod').length,
      jazzcash: allOrders.filter((o) => o.paymentMethod === 'jazzcash').length,
      easypaisa: allOrders.filter((o) => o.paymentMethod === 'easypaisa').length,
    };

    return { grossSales, totalCommission, byMethod };
  }, [allOrders, allSubOrders]);

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 space-y-3">
          <ShieldCheck className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="text-xl font-bold text-zinc-900">Administrator Access Denied</h1>
          <p className="text-sm text-zinc-600">
            This control panel is restricted strictly to verified marketplace administrators.
          </p>
        </div>
      </div>
    );
  }

  async function logAction(action: string, targetType: string, targetId: string, details: string) {
    if (!firebaseUser) return;
    await setDoc(doc(db, 'audit_logs', generateSafeId('log')), {
      actorId: firebaseUser.uid,
      actorEmail: firebaseUser.email || '',
      action,
      targetType,
      targetId,
      details: details.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  }

  async function handleSeedCatalog() {
    if (!firebaseUser) return;
    setSeeding(true);
    setAdminMsg(null);
    try {
      await seedDevelopmentMarketplace(firebaseUser.uid);
      await refreshPublicCatalog();
      setAdminMsg('Development catalog, stores, coupons, and settings seeded successfully.');
    } catch (err) {
      setAdminMsg(err instanceof Error ? err.message : 'Seed failed.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleSellerStatus(seller: SellerApplication, status: 'approved' | 'rejected' | 'suspended') {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'sellers', seller.uid), { status, updatedAt: now });
    batch.update(doc(db, 'stores', seller.uid), { status, updatedAt: now });
    batch.set(doc(db, 'notifications', generateSafeId('notif')), {
      userId: seller.uid,
      title: `Seller Application ${status.toUpperCase()}`,
      message: `Your store "${seller.storeName}" status has been updated to ${status}.`,
      type: 'seller',
      isRead: false,
      createdAt: now,
    });
    try {
      await batch.commit();
      await logAction(`SELLER_${status.toUpperCase()}`, 'seller', seller.uid, `Updated ${seller.storeName} to ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sellers/${seller.uid}`);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const id = generateSafeId('cat');
    try {
      await setDoc(doc(db, 'categories', id), {
        name: newCatName.trim().slice(0, 64),
        slug: slugify(newCatName),
        description: `${newCatName.trim()} products`,
        isActive: true,
        sortOrder: allCategories.length + 1,
        createdAt: serverTimestamp(),
      });
      setNewCatName('');
      await logAction('CREATE_CATEGORY', 'category', id, newCatName);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `categories/${id}`);
    }
  }

  async function handleToggleProduct(prod: Product, field: 'isActive' | 'isFeatured' | 'isFlashSale') {
    await updateDoc(doc(db, 'products', prod.id), {
      [field]: !prod[field],
      updatedAt: serverTimestamp(),
    });
  }

  async function handleApproveProduct(prod: Product, approvalStatus: 'approved' | 'rejected') {
    await updateDoc(doc(db, 'products', prod.id), {
      approvalStatus,
      updatedAt: serverTimestamp(),
    });
    await logAction(`PRODUCT_${approvalStatus.toUpperCase()}`, 'product', prod.id, prod.name);
  }

  async function handleMarkOrderPaid(order: Order) {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'orders', order.id), {
      paymentStatus: 'paid',
      status: order.status === 'pending' ? 'confirmed' : order.status,
      updatedAt: now,
    });
    allSubOrders
      .filter((s) => s.parentOrderId === order.id)
      .forEach((s) => {
        batch.update(doc(db, 'seller_orders', s.id), {
          paymentStatus: 'paid',
          status: s.status === 'pending' ? 'confirmed' : s.status,
          updatedAt: now,
        });
      });
    await batch.commit();
    await logAction('CONFIRM_PAYMENT_PAID', 'order', order.id, `Confirmed payment for #${order.orderNumber}`);
  }

  async function handlePayoutDecision(payout: PayoutRequest, status: 'approved' | 'paid' | 'rejected') {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'payouts', payout.id), {
      status,
      adminNote: `Processed by admin on ${new Date().toISOString().slice(0, 10)}`,
      updatedAt: now,
    });

    if (status === 'paid') {
      const balRef = doc(db, 'seller_balances', payout.sellerId);
      const balSnap = await getDoc(balRef);
      if (balSnap.exists()) {
        const b = balSnap.data() as { availableBalancePkr: number; totalWithdrawnPkr: number };
        batch.update(balRef, {
          availableBalancePkr: Math.max(0, b.availableBalancePkr - payout.amountPkr),
          totalWithdrawnPkr: (b.totalWithdrawnPkr || 0) + payout.amountPkr,
          updatedAt: now,
        });
      }
      batch.set(doc(db, 'transactions', generateSafeId('txn')), {
        sellerId: payout.sellerId,
        type: 'payout_debit',
        amountPkr: payout.amountPkr,
        note: `Payout settled via ${payout.method} (${payout.accountNumber})`,
        createdAt: now,
      });
    }

    batch.set(doc(db, 'notifications', generateSafeId('notif')), {
      userId: payout.sellerId,
      title: `Payout ${status.toUpperCase()}`,
      message: `Your payout request for ${formatPkr(payout.amountPkr)} is now ${status}.`,
      type: 'payout',
      isRead: false,
      createdAt: now,
    });

    await batch.commit();
    await logAction(`PAYOUT_${status.toUpperCase()}`, 'payout', payout.id, `${payout.storeName} ${formatPkr(payout.amountPkr)}`);
  }

  async function handleRefundDecision(refund: RefundRequest, status: 'approved' | 'rejected' | 'refunded') {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'refunds', refund.id), {
      status,
      updatedAt: now,
    });
    if (status === 'refunded') {
      batch.update(doc(db, 'seller_orders', refund.sellerOrderId), {
        status: 'refunded',
        paymentStatus: 'refunded',
        updatedAt: now,
      });
      batch.set(doc(db, 'transactions', generateSafeId('txn')), {
        sellerId: refund.sellerId,
        orderId: refund.orderId,
        sellerOrderId: refund.sellerOrderId,
        type: 'refund_debit',
        amountPkr: refund.amountPkr,
        note: `Refund approved for order ${refund.orderId}`,
        createdAt: now,
      });
    }
    await batch.commit();
    await logAction(`REFUND_${status.toUpperCase()}`, 'refund', refund.id, formatPkr(refund.amountPkr));
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = newCouponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) return;
    const id = generateSafeId('cpn');
    await setDoc(doc(db, 'coupons', id), {
      code,
      discountType: 'percent',
      discountValue: Math.max(1, Math.min(80, Number(newCouponPct) || 10)),
      minOrderPkr: Math.max(0, Number(newCouponMin) || 0),
      maxDiscountPkr: 5000,
      isActive: true,
      usageCount: 0,
      createdAt: serverTimestamp(),
    });
    setNewCouponCode('');
    await logAction('CREATE_COUPON', 'coupon', id, code);
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await setDoc(doc(db, 'platform_settings', 'global'), {
      ...settingsDraft,
      currency: 'PKR',
      updatedAt: serverTimestamp(),
    });
    await logAction('UPDATE_PLATFORM_SETTINGS', 'platform_settings', 'global', 'Updated global marketplace configuration');
    setAdminMsg('Platform settings saved.');
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#f85606]">Administrator Control Panel</div>
          <h1 className="text-2xl font-extrabold text-zinc-900">Zenvora Marketplace Governance</h1>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={() => void handleSeedCatalog()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-bold hover:bg-[#f85606] transition-colors shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          {seeding ? 'Seeding...' : 'Seed Development Catalog'}
        </button>
      </div>

      {adminMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{adminMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-1 p-1 bg-stone-200/70 rounded-xl">
        {(
          [
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'sellers', label: `Sellers (${sellers.length})`, icon: Store },
            { id: 'catalog', label: `Catalog (${allProducts.length})`, icon: Package },
            { id: 'orders', label: `Orders (${allOrders.length})`, icon: Users },
            { id: 'payouts', label: `Payouts (${payouts.length})`, icon: DollarSign },
            { id: 'marketing', label: 'Coupons & Reviews', icon: Tag },
            { id: 'payments', label: 'Payment Setup', icon: CreditCard },
            { id: 'settings', label: 'Settings', icon: Settings },
            { id: 'logs', label: 'Audit Logs', icon: Activity },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === t.id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: 'Customers', val: String(customers.length) },
              { label: 'Sellers', val: String(sellers.length) },
              { label: 'Products', val: String(allProducts.length) },
              { label: 'Orders', val: String(allOrders.length) },
              { label: 'Gross Sales', val: formatPkr(metrics.grossSales) },
              { label: 'Platform Commission', val: formatPkr(metrics.totalCommission) },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-stone-200 rounded-2xl p-4">
                <div className="text-xs text-zinc-500">{k.label}</div>
                <div className="text-lg font-extrabold text-zinc-900 mt-1 tabular-nums">{k.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <h2 className="text-base font-bold text-zinc-900 mb-4">Orders by Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
              {[
                { label: 'Cash on Delivery (COD)', count: metrics.byMethod.cod },
                { label: 'JazzCash', count: metrics.byMethod.jazzcash },
                { label: 'Easypaisa', count: metrics.byMethod.easypaisa },
              ].map((row) => {
                const pct = allOrders.length ? Math.round((row.count / allOrders.length) * 100) : 0;
                return (
                  <div key={row.label} className="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="flex justify-between text-xs font-semibold text-zinc-700 mb-2">
                      <span>{row.label}</span>
                      <span>{row.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div className="h-full bg-[#f85606]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'sellers' && (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-500 bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3">Store & Owner</th>
                <th className="px-4 py-3">Contact & Verification</th>
                <th className="px-4 py-3">Commission</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Governance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {sellers.map((s) => (
                <tr key={s.uid}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-zinc-900">{s.storeName}</div>
                    <div className="text-xs text-zinc-500">{s.fullName} · {s.businessAddress}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div>{s.email} · {s.phone}</div>
                    <div className="font-mono text-zinc-500">Doc: {s.verificationDocRef}</div>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{s.commissionRate}%</td>
                  <td className="px-4 py-3 capitalize font-semibold">{s.status}</td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => void handleSellerStatus(s, 'approved')}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSellerStatus(s, 'rejected')}
                      className="px-2.5 py-1 rounded bg-stone-200 text-zinc-800 text-xs font-semibold"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSellerStatus(s, 'suspended')}
                      className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-semibold"
                    >
                      Suspend
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="space-y-6">
          <form onSubmit={handleAddCategory} className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-wrap gap-3 items-center">
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name (e.g. Sports & Fitness)"
              className="flex-1 min-w-[220px] px-3.5 py-2 rounded-lg border border-stone-300 text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#f85606] text-white text-xs font-bold">
              Add Category
            </button>
          </form>

          <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-zinc-500 bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Seller</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Approval</th>
                  <th className="px-4 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 tabular-nums">
                {allProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold text-zinc-900">{p.name}</td>
                    <td className="px-4 py-3 text-xs text-zinc-600">{p.storeName}</td>
                    <td className="px-4 py-3">{formatPkr(p.discountPricePkr || p.pricePkr)}</td>
                    <td className="px-4 py-3 capitalize">{p.approvalStatus}</td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      {p.approvalStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => void handleApproveProduct(p, 'approved')}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleToggleProduct(p, 'isFeatured')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                          p.isFeatured ? 'bg-orange-50 border-[#f85606] text-[#f85606]' : 'border-stone-300 text-zinc-600'
                        }`}
                      >
                        Featured
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleProduct(p, 'isFlashSale')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                          p.isFlashSale ? 'bg-amber-50 border-amber-500 text-amber-800' : 'border-stone-300 text-zinc-600'
                        }`}
                      >
                        Flash
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleProduct(p, 'isActive')}
                        className="px-2.5 py-1 rounded border border-stone-300 text-xs font-semibold"
                      >
                        {p.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-6">
          <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-zinc-500 bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 tabular-nums">
                {allOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">#{o.orderNumber}</td>
                    <td className="px-4 py-3 text-xs">{o.customerName} · {o.shippingCity}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">{o.paymentMethod}</td>
                    <td className="px-4 py-3 capitalize text-xs font-semibold">{o.paymentStatus}</td>
                    <td className="px-4 py-3 font-bold">{formatPkr(o.totalPkr)}</td>
                    <td className="px-4 py-3 text-right">
                      {o.paymentStatus !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => void handleMarkOrderPaid(o)}
                          className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Confirm Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {refunds.length > 0 && (
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-bold text-zinc-900">Refund Requests ({refunds.length})</h3>
              {refunds.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex flex-wrap justify-between items-center gap-3 text-xs">
                  <div>
                    <div className="font-bold text-zinc-900">{formatPkr(r.amountPkr)} · Status: {r.status}</div>
                    <div className="text-zinc-600">{r.reason}</div>
                  </div>
                  {r.status === 'requested' && (
                    <div className="space-x-2">
                      <button
                        type="button"
                        onClick={() => void handleRefundDecision(r, 'refunded')}
                        className="px-3 py-1 rounded bg-[#f85606] text-white font-semibold"
                      >
                        Approve & Refund
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRefundDecision(r, 'rejected')}
                        className="px-3 py-1 rounded bg-stone-200 text-zinc-800 font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'payouts' && (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-500 bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3">Seller</th>
                <th className="px-4 py-3">Account Details</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 tabular-nums">
              {payouts.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">{p.storeName}</td>
                  <td className="px-4 py-3 text-xs">
                    {p.method} · {p.accountTitle} · <span className="font-mono">{p.accountNumber}</span>
                  </td>
                  <td className="px-4 py-3 font-bold">{formatPkr(p.amountPkr)}</td>
                  <td className="px-4 py-3 capitalize font-semibold">{p.status}</td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    {p.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handlePayoutDecision(p, 'paid')}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Mark Paid
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePayoutDecision(p, 'rejected')}
                          className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-semibold"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'marketing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-900">Promo Coupons</h2>
            <form onSubmit={handleCreateCoupon} className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value)}
                placeholder="CODE20"
                className="px-3 py-2 rounded-lg border border-stone-300 text-xs font-mono uppercase"
              />
              <input
                type="number"
                required
                value={newCouponPct}
                onChange={(e) => setNewCouponPct(e.target.value)}
                placeholder="% off"
                className="px-3 py-2 rounded-lg border border-stone-300 text-xs tabular-nums"
              />
              <button type="submit" className="px-3 py-2 rounded-lg bg-[#f85606] text-white text-xs font-bold">
                Add Coupon
              </button>
            </form>
            <div className="space-y-2 text-xs">
              {coupons.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-zinc-900">{c.code}</span> · {c.discountValue}
                    {c.discountType === 'percent' ? '%' : ' PKR'} off (Min {formatPkr(c.minOrderPkr)})
                  </div>
                  <button
                    type="button"
                    onClick={() => void updateDoc(doc(db, 'coupons', c.id), { isActive: !c.isActive })}
                    className="font-semibold text-[#f85606]"
                  >
                    {c.isActive ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-900">Reviews & Banners ({banners.length})</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {reviews.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex justify-between gap-2">
                  <div>
                    <div className="font-bold text-zinc-900">{r.customerName} · {r.rating}/5</div>
                    <div className="text-zinc-600">{r.comment}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void updateDoc(doc(db, 'reviews', r.id), {
                        status: r.status === 'published' ? 'hidden' : 'published',
                      })
                    }
                    className="font-semibold text-[#f85606] shrink-0"
                  >
                    {r.status === 'published' ? 'Hide' : 'Publish'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-5">
          <h2 className="text-lg font-bold text-zinc-900">Pakistan Payment Gateway Configuration</h2>
          <p className="text-sm text-zinc-600">
            Online payment credentials are read strictly on the server from environment secrets—never stored in frontend code or Firestore.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-stone-200 bg-stone-50 space-y-2">
              <div className="text-sm font-bold text-zinc-900">Cash on Delivery (COD)</div>
              <div className="text-xs font-semibold text-emerald-700">Active</div>
              <p className="text-xs text-zinc-600">
                Records pending collection orders and marks paid only after admin or courier confirmation.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-stone-200 bg-stone-50 space-y-2">
              <div className="text-sm font-bold text-zinc-900">JazzCash Hosted Checkout</div>
              <div className={`text-xs font-semibold ${paymentProviders?.jazzcash.configured ? 'text-emerald-700' : 'text-amber-700'}`}>
                {paymentProviders?.jazzcash.configured ? `Configured (${paymentProviders.jazzcash.env})` : 'Disabled — Credentials Required'}
              </div>
              <p className="text-xs text-zinc-600">
                Set server secrets: <code>JAZZCASH_MERCHANT_ID</code>, <code>JAZZCASH_PASSWORD</code>, <code>JAZZCASH_INTEGRITY_SALT</code>.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-stone-200 bg-stone-50 space-y-2">
              <div className="text-sm font-bold text-zinc-900">Easypaisa Merchant API</div>
              <div className={`text-xs font-semibold ${paymentProviders?.easypaisa.configured ? 'text-emerald-700' : 'text-amber-700'}`}>
                {paymentProviders?.easypaisa.configured ? `Configured (${paymentProviders.easypaisa.env})` : 'Disabled — Credentials Required'}
              </div>
              <p className="text-xs text-zinc-600">
                Set server secrets: <code>EASYPAISA_STORE_ID</code>, <code>EASYPAISA_HASH_KEY</code>, <code>EASYPAISA_ACCOUNT_NUM</code>.
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4 max-w-3xl">
          <h2 className="text-lg font-bold text-zinc-900">Global Platform Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Marketplace Name</label>
              <input
                type="text"
                value={settingsDraft.marketplaceName}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, marketplaceName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Default Commission (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={settingsDraft.defaultCommissionPercent}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, defaultCommissionPercent: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Flat Shipping Fee (PKR)</label>
              <input
                type="number"
                min={0}
                value={settingsDraft.flatShippingPkr}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, flatShippingPkr: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Free Shipping Threshold (PKR)</label>
              <input
                type="number"
                min={0}
                value={settingsDraft.freeShippingThresholdPkr}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, freeShippingThresholdPkr: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settingsDraft.codEnabled}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, codEnabled: e.target.checked })}
              />
              Enable Cash on Delivery
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settingsDraft.sellerRegistrationOpen}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, sellerRegistrationOpen: e.target.checked })}
              />
              Allow New Seller Registrations
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settingsDraft.requireProductApproval}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, requireProductApproval: e.target.checked })}
              />
              Require Admin Product Approval
            </label>
          </div>

          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#f85606] text-white text-xs font-bold">
            Save Platform Settings
          </button>
        </form>
      )}

      {tab === 'logs' && (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-zinc-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 text-zinc-500">{formatTimestamp(l.createdAt)}</td>
                  <td className="px-4 py-3 font-mono">{l.actorEmail || l.actorId}</td>
                  <td className="px-4 py-3 font-bold text-zinc-900">{l.action}</td>
                  <td className="px-4 py-3">{l.targetType}:{l.targetId}</td>
                  <td className="px-4 py-3 text-zinc-600">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
