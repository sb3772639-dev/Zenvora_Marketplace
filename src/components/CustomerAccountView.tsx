import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Heart,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Store,
  Trash2,
  Truck,
  User as UserIcon,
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
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatPkr,
  formatTimestamp,
  generateSafeId,
  PAKISTAN_CITIES,
} from '../lib/formatters';
import type {
  Dispute,
  Order,
  Product,
  RefundRequest,
  SavedAddress,
  SellerOrder,
} from '../types/marketplace';
import { ProductCard } from './ProductCard';
import { TrackOrder } from './TrackOrder';

interface CustomerAccountViewProps {
  onSelectProduct: (product: Product) => void;
  onOpenAuth: () => void;
  initialTab?: 'orders' | 'track' | 'profile' | 'wishlist' | 'notifications';
}

export function CustomerAccountView({
  onSelectProduct,
  onOpenAuth,
  initialTab,
}: CustomerAccountViewProps) {
  const {
    firebaseUser,
    customerProfile,
    notifications,
    updateCustomerProfile,
    markNotificationRead,
    resendVerification,
  } = useAuth();
  const { products, stores, wishlistIds, followedSellerIds, toggleFollowStore, addToCart } =
    useMarketplace();

  const [tab, setTab] = useState<'orders' | 'track' | 'profile' | 'wishlist' | 'notifications'>(
    initialTab || 'orders'
  );
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [subOrders, setSubOrders] = useState<SellerOrder[]>([]);
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [buyAgainNotice, setBuyAgainNotice] = useState<string | null>(null);

  const [fullName, setFullName] = useState(customerProfile?.fullName || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [city, setCity] = useState(customerProfile?.city || 'Karachi');
  const [address, setAddress] = useState(customerProfile?.address || '');
  const [postalCode, setPostalCode] = useState(customerProfile?.postalCode || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [refundTarget, setRefundTarget] = useState<SellerOrder | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [disputeTarget, setDisputeTarget] = useState<SellerOrder | null>(null);
  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeDescription, setDisputeDescription] = useState('');
  const [disputeBusy, setDisputeBusy] = useState(false);
  const [disputeError, setDisputeError] = useState<string | null>(null);

  useEffect(() => {
    if (customerProfile) {
      setFullName(customerProfile.fullName || '');
      setPhone(customerProfile.phone || '');
      setCity(customerProfile.city || 'Karachi');
      setAddress(customerProfile.address || '');
      setPostalCode(customerProfile.postalCode || '');
    }
  }, [customerProfile]);

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('customerId', '==', firebaseUser.uid)),
      (snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubSub = onSnapshot(
      query(collection(db, 'seller_orders'), where('customerId', '==', firebaseUser.uid)),
      (snap) => setSubOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as SellerOrder))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'seller_orders')
    );

    const unsubRef = onSnapshot(
      query(collection(db, 'refunds'), where('customerId', '==', firebaseUser.uid)),
      (snap) => setRefunds(snap.docs.map((d) => ({ id: d.id, ...d.data() } as RefundRequest))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'refunds')
    );

    const unsubDisputes = onSnapshot(
      query(collection(db, 'disputes'), where('customerId', '==', firebaseUser.uid)),
      (snap) => setDisputes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Dispute))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'disputes')
    );

    return () => {
      unsubOrders();
      unsubSub();
      unsubRef();
      unsubDisputes();
    };
  }, [firebaseUser]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const followedStores = useMemo(
    () => stores.filter((s) => followedSellerIds.includes(s.sellerId)),
    [stores, followedSellerIds]
  );

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-4">
          <UserIcon className="w-10 h-10 text-[#4D694E] mx-auto" />
          <h1 className="text-xl font-bold text-[#1E291F]">Sign in to view your account</h1>
          <p className="text-sm text-[#475648]">Access saved addresses, order tracking, wishlist, and returns.</p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedMsg(null);
    try {
      await updateCustomerProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        city,
        address: address.trim(),
        postalCode: postalCode.trim(),
      });
      setProfileSavedMsg('Profile and default shipping address updated.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddSavedAddress() {
    if (!address.trim() || !phone.trim()) return;
    const nextList: SavedAddress[] = [
      ...(customerProfile?.savedAddresses || []),
      {
        id: generateSafeId('addr'),
        label: newAddrLabel.trim() || 'Address',
        fullName: fullName.trim() || firebaseUser?.displayName || 'Recipient',
        phone: phone.trim(),
        city,
        address: address.trim(),
        postalCode: postalCode.trim(),
      },
    ].slice(0, 10);
    await updateCustomerProfile({ savedAddresses: nextList });
    setProfileSavedMsg('Saved address added to address book.');
  }

  async function handleRemoveAddress(id: string) {
    const nextList = (customerProfile?.savedAddresses || []).filter((a) => a.id !== id);
    await updateCustomerProfile({ savedAddresses: nextList });
  }

  async function handleCancelOrder(order: Order) {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    const children = subOrders.filter((s) => s.parentOrderId === order.id && s.status === 'pending');
    children.forEach((s) => {
      batch.update(doc(db, 'seller_orders', s.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  }

  async function handleSubmitRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!refundTarget || !firebaseUser || refundReason.trim().length < 5) return;
    setRefundBusy(true);
    const refundId = generateSafeId('ref');
    try {
      await setDoc(doc(db, 'refunds', refundId), {
        orderId: refundTarget.parentOrderId,
        sellerOrderId: refundTarget.id,
        customerId: firebaseUser.uid,
        sellerId: refundTarget.sellerId,
        reason: refundReason.trim().slice(0, 500),
        amountPkr: refundTarget.subtotalPkr,
        status: 'requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRefundTarget(null);
      setRefundReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `refunds/${refundId}`);
    } finally {
      setRefundBusy(false);
    }
  }

  function handleBuyAgain(order: Order) {
    const orderSubs = subOrders.filter((s) => s.parentOrderId === order.id);
    let addedCount = 0;
    for (const sub of orderSubs) {
      for (const line of sub.items) {
        const liveProd = products.find((p) => p.id === line.productId && p.stock > 0);
        if (liveProd) {
          const [sizePart, colorPart] = (line.variantLabel || '').split('/').map((v) => v.trim());
          addToCart(
            liveProd,
            Math.min(line.quantity, liveProd.stock),
            sizePart && sizePart !== 'Standard' ? sizePart : liveProd.sizes?.[0],
            colorPart || liveProd.colors?.[0]
          );
          addedCount += 1;
        }
      }
    }
    setBuyAgainNotice(
      addedCount > 0
        ? `Added ${addedCount} available item${addedCount === 1 ? '' : 's'} from Order #${order.orderNumber} to your cart.`
        : `Items from Order #${order.orderNumber} are currently out of stock or unavailable.`
    );
    setTimeout(() => setBuyAgainNotice(null), 4000);
  }

  async function handleSubmitDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeTarget || !firebaseUser) return;
    const cleanSubj = disputeSubject.trim();
    const cleanDesc = disputeDescription.trim();
    if (cleanSubj.length < 3) {
      setDisputeError('Subject must be at least 3 characters.');
      return;
    }
    if (cleanDesc.length < 5) {
      setDisputeError('Description must be at least 5 characters.');
      return;
    }
    setDisputeBusy(true);
    setDisputeError(null);
    const disputeId = generateSafeId('dsp');
    try {
      await setDoc(doc(db, 'disputes', disputeId), {
        orderId: disputeTarget.parentOrderId,
        sellerOrderId: disputeTarget.id,
        customerId: firebaseUser.uid,
        sellerId: disputeTarget.sellerId,
        subject: cleanSubj.slice(0, 120),
        description: cleanDesc.slice(0, 800),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDisputeTarget(null);
      setDisputeSubject('');
      setDisputeDescription('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `disputes/${disputeId}`);
    } finally {
      setDisputeBusy(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {!firebaseUser.emailVerified && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex flex-wrap items-center justify-between gap-3">
          <span>Please verify your email ({firebaseUser.email}) to unlock full ordering & profile sync.</span>
          <button
            type="button"
            onClick={() => void resendVerification()}
            className="px-3.5 py-1.5 rounded-lg bg-amber-900 text-white text-xs font-semibold"
          >
            Resend Verification Email
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1E291F]">My Zenvora Account</h1>
          <p className="text-sm text-[#667567]">{firebaseUser.email}</p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-[#EFE4C6] rounded-xl">
          {(
            [
              { id: 'orders', label: 'Orders', icon: Package },
              { id: 'track', label: 'Track Order', icon: Truck },
              { id: 'profile', label: 'Profile & Addresses', icon: MapPin },
              { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
              { id: 'notifications', label: `Alerts (${notifications.filter((n) => !n.isRead).length})`, icon: Bell },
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

      {tab === 'orders' && (
        <div className="space-y-4">
          {buyAgainNotice && (
            <div className="p-3 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] text-xs font-semibold text-[#263627]">
              {buyAgainNotice}
            </div>
          )}

          {orders.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-10 text-center text-sm text-[#667567]">
              You have not placed any orders yet.
            </div>
          ) : (
            orders.map((order) => {
              const items = subOrders.filter((s) => s.parentOrderId === order.id);
              return (
                <div key={order.id} className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE4C6]">
                    <div>
                      <div className="text-sm font-bold text-[#1E291F] font-mono">
                        Order #{order.orderNumber}
                      </div>
                      <div className="text-xs text-[#667567]">
                        {formatTimestamp(order.createdAt)} · {order.paymentMethod.toUpperCase()} · Payment: {order.paymentStatus}
                        {order.deliveryLabel ? ` · ${order.deliveryLabel}` : ''}
                        {order.deliveryPin ? ` · PIN: ${order.deliveryPin}` : ''}
                      </div>
                      {order.orderNote && (
                        <div className="text-xs text-[#4D694E] mt-1 font-medium">
                          Order Note: {order.orderNote}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-bold uppercase text-[#4D694E]">{order.status}</span>
                      <span className="text-base font-extrabold text-[#1E291F] tabular-nums">
                        {formatPkr(order.totalPkr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBuyAgain(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4D694E] text-[#FFF3D5] text-xs font-semibold hover:bg-[#3B523C] transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Buy Again
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTrackingOrderId(order.orderNumber);
                          setTab('track');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-xs font-semibold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors"
                      >
                        <Truck className="w-3.5 h-3.5 text-[#4D694E]" />
                        Track Order
                      </button>
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleCancelOrder(order)}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {items.map((sub) => {
                      const existingRefund = refunds.find((r) => r.sellerOrderId === sub.id);
                      const existingDispute = disputes.find((d) => d.sellerOrderId === sub.id);
                      return (
                        <div key={sub.id} className="p-4 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#1E291F]">Seller: {sub.storeName}</span>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#354436] capitalize">
                                Status: {sub.status}
                              </span>
                              {sub.trackingNumber && (
                                <span className="font-mono text-[#475648]">
                                  · {sub.courier || 'Courier'}: {sub.trackingNumber}
                                </span>
                              )}
                              {sub.riderName && (
                                <span className="font-medium text-[#4D694E]">
                                  · Rider: {sub.riderName}
                                  {sub.riderPhone ? ` (${sub.riderPhone})` : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          {sub.items.map((line, idx) => (
                            <div key={idx} className="flex justify-between text-xs text-[#354436]">
                              <span>
                                {line.quantity}x {line.productName} ({line.variantLabel})
                              </span>
                              <span className="font-semibold tabular-nums text-[#1E291F]">{formatPkr(line.lineTotalPkr)}</span>
                            </div>
                          ))}

                          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-3">
                              {existingRefund ? (
                                <span className="text-xs font-semibold text-amber-700">
                                  Return/Refund Status: {existingRefund.status}
                                </span>
                              ) : sub.status === 'delivered' ? (
                                <button
                                  type="button"
                                  onClick={() => setRefundTarget(sub)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#4D694E] hover:underline"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Request Return / Refund
                                </button>
                              ) : (
                                <span className="text-xs text-[#667567]">
                                  Delivering to {sub.shippingCity}
                                </span>
                              )}

                              {existingDispute ? (
                                <span className="text-xs font-semibold text-[#263627] capitalize">
                                  · Dispute: {existingDispute.status.replace('_', ' ')}
                                </span>
                              ) : sub.status !== 'cancelled' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDisputeTarget(sub);
                                    setDisputeSubject('');
                                    setDisputeDescription('');
                                    setDisputeError(null);
                                  }}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#667567] hover:text-[#1E291F]"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  Open Dispute
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}

          {disputes.length > 0 && (
            <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold text-[#1E291F] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#4D694E]" />
                Buyer Protection Disputes ({disputes.length})
              </h2>
              <div className="space-y-2.5">
                {disputes.map((dsp) => (
                  <div
                    key={dsp.id}
                    className="p-3.5 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1E291F]">{dsp.subject}</span>
                      <span className="font-bold uppercase text-[#4D694E]">
                        {dsp.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-[#475648]">{dsp.description}</p>
                    {dsp.resolution && (
                      <p className="text-[#263627] font-semibold pt-1 border-t border-[#E6D9B8]">
                        Resolution: {dsp.resolution}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'track' && (
        <TrackOrder recentOrders={orders} initialOrderId={trackingOrderId} />
      )}

      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-[#1E291F]/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRefund}
            className="bg-[#FFFDF7] rounded-2xl border border-[#E6D9B8] max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-[#1E291F]">
              Request Refund for #{refundTarget.orderNumber}
            </h3>
            <p className="text-xs text-[#475648]">
              Seller: {refundTarget.storeName} · Amount: {formatPkr(refundTarget.subtotalPkr)}
            </p>
            <textarea
              rows={3}
              required
              minLength={5}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Explain why you are requesting a return or refund..."
              className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#D6C79E] text-xs font-semibold text-[#354436] hover:border-[#4D694E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={refundBusy}
                className="px-4 py-2 rounded-lg bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
              >
                {refundBusy ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {disputeTarget && (
        <div className="fixed inset-0 z-50 bg-[#1E291F]/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitDispute}
            className="bg-[#FFFDF7] rounded-2xl border border-[#E6D9B8] max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-[#1E291F]">
              Open Buyer Dispute for #{disputeTarget.orderNumber}
            </h3>
            <p className="text-xs text-[#475648]">
              Seller: {disputeTarget.storeName} · Escalates directly to Zenvora Buyer Protection.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Issue Subject</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={disputeSubject}
                onChange={(e) => setDisputeSubject(e.target.value)}
                placeholder="e.g. Wrong size received or damaged parcel"
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Details</label>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={800}
                value={disputeDescription}
                onChange={(e) => setDisputeDescription(e.target.value)}
                placeholder="Describe the issue in detail..."
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
            {disputeError && <p className="text-xs text-red-600">{disputeError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#D6C79E] text-xs font-semibold text-[#354436] hover:border-[#4D694E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={disputeBusy}
                className="px-4 py-2 rounded-lg bg-[#263627] text-[#FFF3D5] text-xs font-bold hover:bg-[#4D694E] transition-colors"
              >
                {disputeBusy ? 'Submitting...' : 'Open Dispute'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-[#1E291F]">Profile & Default Shipping Address</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Postal Code</label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm font-mono focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Street Address</label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>

            {profileSavedMsg && <p className="text-xs text-[#4D694E] font-medium">{profileSavedMsg}</p>}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newAddrLabel}
                  onChange={(e) => setNewAddrLabel(e.target.value)}
                  placeholder="Label (Home/Office)"
                  className="w-32 px-2.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-xs focus:outline-none focus:border-[#4D694E]"
                />
                <button
                  type="button"
                  onClick={() => void handleAddSavedAddress()}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-[#D6C79E] bg-[#FFFDF7] text-xs font-semibold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save to Address Book
                </button>
              </div>
            </div>
          </form>

          <div className="lg:col-span-5 bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-3 h-fit">
            <h2 className="text-base font-bold text-[#1E291F]">Saved Address Book</h2>
            {!customerProfile?.savedAddresses?.length ? (
              <p className="text-xs text-[#667567]">No additional shipping addresses saved yet.</p>
            ) : (
              customerProfile.savedAddresses.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl border border-[#E6D9B8] bg-[#FFF8E6] flex justify-between gap-3">
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-[#1E291F]">{a.label} · {a.city}</div>
                    <div className="text-[#354436]">{a.fullName} · {a.phone}</div>
                    <div className="text-[#667567]">{a.address}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveAddress(a.id)}
                    aria-label="Delete saved address"
                    className="text-[#8B988C] hover:text-red-600 self-start"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="space-y-6">
          {followedStores.length > 0 && (
            <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#1E291F] flex items-center gap-2">
                <Store className="w-4 h-4 text-[#4D694E]" />
                Followed Stores ({followedStores.length})
              </h2>
              <div className="flex flex-wrap gap-2.5">
                {followedStores.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#1E291F]">{st.storeName}</div>
                      <div className="text-[11px] text-[#667567]">{st.city || 'Karachi'}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFollowStore(st.sellerId)}
                      className="text-[11px] font-semibold text-[#667567] hover:text-red-600"
                    >
                      Unfollow
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {wishlistProducts.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-10 text-center text-sm text-[#667567]">
              Your wishlist is empty. Tap the heart icon on any product to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl divide-y divide-[#EFE4C6]">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#667567]">No notifications yet.</div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-center justify-between gap-4 ${n.isRead ? 'opacity-70' : 'bg-[#EEF3EE]'}`}
              >
                <div>
                  <div className="text-sm font-bold text-[#1E291F]">{n.title}</div>
                  <div className="text-xs text-[#475648] mt-0.5">{n.message}</div>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="text-xs font-semibold text-[#4D694E] hover:underline shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
