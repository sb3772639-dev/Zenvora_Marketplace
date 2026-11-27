import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  RotateCcw,
  Search,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { getDeliveryOptionMeta } from '../lib/deliveryPartners';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatPkr, formatTimestamp } from '../lib/formatters';
import type { Order, OrderStatus, SellerOrder } from '../types/marketplace';
import { KineticText } from './KineticText';

interface TrackOrderProps {
  recentOrders: Order[];
  initialOrderId?: string;
}

interface DeliveryStep {
  key: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered';
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DELIVERY_STEPS: DeliveryStep[] = [
  {
    key: 'pending',
    label: 'Order Placed',
    sublabel: 'Received by Zenvora',
    icon: ClipboardCheck,
  },
  {
    key: 'confirmed',
    label: 'Confirmed',
    sublabel: 'Verified for dispatch',
    icon: CheckCircle2,
  },
  {
    key: 'processing',
    label: 'Packing',
    sublabel: 'Prepared by seller',
    icon: Package,
  },
  {
    key: 'shipped',
    label: 'In Transit',
    sublabel: 'With courier partner',
    icon: Truck,
  },
  {
    key: 'delivered',
    label: 'Delivered',
    sublabel: 'Handed to recipient',
    icon: PackageCheck,
  },
];

const STAGE_INDEX: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  processing: 2,
  shipped: 3,
  delivered: 4,
  cancelled: -1,
  refunded: -1,
};

function normalizeLookupInput(raw: string): string {
  return raw.trim().replace(/^#/, '');
}

function resolveEffectiveOrderStatus(order: Order, subs: SellerOrder[]): OrderStatus {
  if (order.status === 'cancelled' || order.status === 'refunded') {
    return order.status;
  }
  const activeSubs = subs.filter((s) => s.status !== 'cancelled' && s.status !== 'refunded');
  if (activeSubs.length === 0) {
    if (subs.length > 0 && subs.every((s) => s.status === 'refunded')) return 'refunded';
    if (subs.length > 0 && subs.every((s) => s.status === 'cancelled')) return 'cancelled';
    return order.status;
  }
  const minSubRank = Math.min(...activeSubs.map((s) => STAGE_INDEX[s.status] ?? 0));
  const parentRank = STAGE_INDEX[order.status] ?? 0;
  const effectiveRank = Math.max(parentRank, minSubRank);
  return DELIVERY_STEPS[effectiveRank]?.key ?? order.status;
}

function DeliveryProgressBar({ status }: { status: OrderStatus }) {
  const isTerminated = status === 'cancelled' || status === 'refunded';
  const activeIndex = STAGE_INDEX[status] ?? 0;
  const progressPercent = isTerminated
    ? 0
    : Math.round((activeIndex / (DELIVERY_STEPS.length - 1)) * 100);

  if (isTerminated) {
    return (
      <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-sm text-red-800">
        {status === 'cancelled' ? (
          <XCircle className="w-5 h-5 text-red-600 shrink-0" />
        ) : (
          <RotateCcw className="w-5 h-5 text-red-600 shrink-0" />
        )}
        <div>
          <div className="font-bold capitalize">Order {status}</div>
          <div className="text-xs text-red-700 mt-0.5">
            {status === 'cancelled'
              ? 'This order was cancelled before final delivery.'
              : 'This order has been marked as refunded.'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[#354436]">
          Current Stage:{' '}
          <span className="text-[#4D694E] font-bold">
            {DELIVERY_STEPS[activeIndex]?.label || 'Order Placed'}
          </span>
        </span>
        <span className="font-mono font-bold text-[#4D694E] tabular-nums">
          {progressPercent}% Complete
        </span>
      </div>

      {/* Horizontal Visual Progress Bar + Milestones */}
      <div className="relative pt-1">
        {/* Background & Active Fill Track (Desktop aligned with step centers) */}
        <div className="hidden sm:block absolute top-5 left-[10%] right-[10%] h-1.5 rounded-full bg-[#EFE4C6] overflow-hidden">
          <div
            className="h-full bg-[#4D694E] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Mobile Compact Bar */}
        <div className="sm:hidden h-2 w-full rounded-full bg-[#EFE4C6] overflow-hidden mb-4">
          <div
            className="h-full bg-[#4D694E] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] rounded-full"
            style={{ width: `${Math.max(8, progressPercent)}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 sm:gap-2 relative z-10">
          {DELIVERY_STEPS.map((step, idx) => {
            const completed = idx < activeIndex || (idx === activeIndex && status === 'delivered');
            const current = idx === activeIndex && status !== 'delivered';
            const StepIcon = step.icon;

            return (
              <div
                key={step.key}
                className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2"
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors ${
                    completed
                      ? 'bg-[#4D694E] border-[#4D694E] text-[#FFF3D5]'
                      : current
                      ? 'bg-[#263627] border-[#4D694E] text-[#FFF3D5] ring-4 ring-[#EEF3EE]'
                      : 'bg-[#FFFDF7] border-[#D6C79E] text-[#8B988C]'
                  }`}
                >
                  {completed ? <Check className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-bold leading-tight ${
                      completed || current ? 'text-[#1E291F]' : 'text-[#8B988C]'
                    }`}
                  >
                    {step.label}
                  </div>
                  <div className="text-[11px] text-[#667567] leading-tight mt-0.5">
                    {step.sublabel}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TrackOrder({ recentOrders, initialOrderId = '' }: TrackOrderProps) {
  const { firebaseUser, isAdmin } = useAuth();
  const [orderIdInput, setOrderIdInput] = useState(initialOrderId);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [trackedSubOrders, setTrackedSubOrders] = useState<SellerOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function fetchOrderById(rawInput: string) {
    if (!firebaseUser) return;
    const clean = normalizeLookupInput(rawInput);
    if (!clean) {
      setLookupError('Please enter your Order ID or Order Number (e.g. ZV1234567).');
      return;
    }

    setLoading(true);
    setLookupError(null);
    setHasSearched(true);

    try {
      let matchedOrder: Order | null = null;
      const upperClean = clean.toUpperCase();

      // Query user's orders from Firestore (respects owner-scoped list rule)
      const ordersQuery = isAdmin
        ? collection(db, 'orders')
        : query(collection(db, 'orders'), where('customerId', '==', firebaseUser.uid));

      let ordersSnap;
      try {
        ordersSnap = await getDocs(ordersQuery);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'orders');
        return;
      }

      const candidates = ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
      matchedOrder =
        candidates.find(
          (o) =>
            o.id.toLowerCase() === clean.toLowerCase() ||
            o.orderNumber.toUpperCase() === upperClean
        ) || null;

      // Fallback direct document get if Admin typed an exact doc ID
      if (!matchedOrder && isAdmin && /^[a-zA-Z0-9_-]+$/.test(clean)) {
        try {
          const directSnap = await getDoc(doc(db, 'orders', clean));
          if (directSnap.exists()) {
            matchedOrder = { id: directSnap.id, ...directSnap.data() } as Order;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `orders/${clean}`);
          return;
        }
      }

      if (!matchedOrder) {
        setTrackedOrder(null);
        setTrackedSubOrders([]);
        setLookupError(
          `No order found for "${rawInput.trim()}". Check the order number in your Order History or confirmation screen.`
        );
        return;
      }

      // Fetch associated seller fulfillment suborders from Firestore
      const subQuery = isAdmin
        ? query(collection(db, 'seller_orders'), where('parentOrderId', '==', matchedOrder.id))
        : query(collection(db, 'seller_orders'), where('customerId', '==', firebaseUser.uid));

      try {
        const subSnap = await getDocs(subQuery);
        const matchingSubs = subSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as SellerOrder))
          .filter((s) => s.parentOrderId === matchedOrder!.id);
        setTrackedOrder(matchedOrder);
        setTrackedSubOrders(matchingSubs);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'seller_orders');
      }
    } finally {
      setLoading(false);
    }
  }

  // Trigger initial fetch if navigated directly from an Order card
  useEffect(() => {
    if (initialOrderId && firebaseUser) {
      setOrderIdInput(initialOrderId);
      void fetchOrderById(initialOrderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrderId, firebaseUser?.uid]);

  // Live real-time listener while actively tracking a verified order
  useEffect(() => {
    if (!trackedOrder || !firebaseUser) return;
    const orderDocRef = doc(db, 'orders', trackedOrder.id);
    const unsubOrder = onSnapshot(
      orderDocRef,
      (snap) => {
        if (snap.exists()) {
          setTrackedOrder({ id: snap.id, ...snap.data() } as Order);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `orders/${trackedOrder.id}`);
      }
    );

    const subQuery = isAdmin
      ? query(collection(db, 'seller_orders'), where('parentOrderId', '==', trackedOrder.id))
      : query(collection(db, 'seller_orders'), where('customerId', '==', firebaseUser.uid));

    const unsubSubs = onSnapshot(
      subQuery,
      (snap) => {
        const matching = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as SellerOrder))
          .filter((s) => s.parentOrderId === trackedOrder.id);
        setTrackedSubOrders(matching);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'seller_orders');
      }
    );

    return () => {
      unsubOrder();
      unsubSubs();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackedOrder?.id, firebaseUser?.uid, isAdmin]);

  const effectiveStatus = useMemo(
    () => (trackedOrder ? resolveEffectiveOrderStatus(trackedOrder, trackedSubOrders) : 'pending'),
    [trackedOrder, trackedSubOrders]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void fetchOrderById(orderIdInput);
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
        <div>
          <KineticText
            as="h2"
            text="Track Your Delivery"
            italicWords={['Delivery']}
            staggerMs={45}
            triggerOnView={false}
            className="text-lg font-bold text-[#1E291F]"
          />
          <p className="text-xs text-[#475648] mt-1">
            Enter your Zenvora Order Number (e.g. <span className="font-mono font-semibold">ZV1234567</span>) or Order ID to fetch live delivery status from Firestore.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#667567] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder="Enter Order ID or #ZV order number..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D6C79E] bg-[#FFF8E6] text-sm font-mono text-[#1E291F] placeholder:text-[#8B988C] focus:outline-none focus:border-[#4D694E] focus:bg-[#FFFDF7]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Truck className="w-4 h-4" />
            {loading ? 'Checking Status...' : 'Track Order'}
          </button>
        </form>

        {recentOrders.length > 0 && (
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#667567]">Your recent orders:</span>
            {recentOrders.slice(0, 5).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => {
                  setOrderIdInput(ord.orderNumber);
                  void fetchOrderById(ord.orderNumber);
                }}
                className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold transition-colors ${
                  trackedOrder?.id === ord.id
                    ? 'bg-[#4D694E] text-[#FFF3D5] border-[#4D694E]'
                    : 'bg-[#FFF8E6] text-[#354436] border-[#D6C79E] hover:border-[#4D694E] hover:text-[#4D694E]'
                }`}
              >
                #{ord.orderNumber}
              </button>
            ))}
          </div>
        )}

        {lookupError && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {lookupError}
          </div>
        )}
      </div>

      {trackedOrder && (
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EFE4C6]">
            <div>
              <div className="text-xs font-semibold text-[#4D694E]">Live Shipment Progress</div>
              <h3 className="text-xl font-extrabold text-[#1E291F] font-mono mt-0.5">
                Order #{trackedOrder.orderNumber}
              </h3>
              <div className="text-xs text-[#667567] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Placed {formatTimestamp(trackedOrder.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span>ID: <span className="font-mono">{trackedOrder.id}</span></span>
                <span aria-hidden="true">·</span>
                <span className="uppercase">{trackedOrder.paymentMethod} ({trackedOrder.paymentStatus})</span>
              </div>
            </div>

            <div className="text-right tabular-nums">
              <div className="text-lg font-extrabold text-[#4D694E]">
                {formatPkr(trackedOrder.totalPkr)}
              </div>
              <div className="text-xs text-[#475648] inline-flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#4D694E]" />
                {trackedOrder.shippingCity}
              </div>
            </div>
          </div>

          <DeliveryProgressBar status={effectiveStatus} />

          <div className="p-4 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] text-xs text-[#354436] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <span className="font-semibold text-[#1E291F] block">Recipient</span>
              {trackedOrder.customerName} ({trackedOrder.customerPhone})
            </div>
            <div>
              <span className="font-semibold text-[#1E291F] block">Delivery Address</span>
              {trackedOrder.shippingAddress}, {trackedOrder.shippingCity}
            </div>
            <div>
              <span className="font-semibold text-[#1E291F] block">Delivery Service & Fee</span>
              {trackedOrder.deliveryLabel || getDeliveryOptionMeta(trackedOrder.deliveryMethod).name} ·{' '}
              <span className="font-bold text-[#4D694E] tabular-nums">
                {trackedOrder.shippingPkr === 0 ? 'Free' : formatPkr(trackedOrder.shippingPkr)}
              </span>
            </div>
            {trackedOrder.deliveryPin && (
              <div>
                <span className="font-semibold text-[#1E291F] block">Parcel Handoff PIN</span>
                <span className="font-mono font-extrabold text-[#4D694E]">
                  {trackedOrder.deliveryPin}
                </span>
              </div>
            )}
          </div>

          {trackedSubOrders.length > 0 && (
            <div className="space-y-4 pt-2">
              <h4 className="text-sm font-bold text-[#1E291F]">
                Seller Fulfillment Shipments ({trackedSubOrders.length})
              </h4>
              <div className="space-y-4">
                {trackedSubOrders.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 rounded-xl border border-[#E6D9B8] bg-[#FFF8E6]/60 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1E291F]">
                        <Store className="w-4 h-4 text-[#4D694E]" />
                        <span>{sub.storeName}</span>
                      </div>
                      <div className="text-xs text-[#475648] font-mono">
                        {sub.trackingNumber
                          ? `${sub.courier || 'Courier'}: ${sub.trackingNumber}`
                          : `${sub.courier || getDeliveryOptionMeta(sub.deliveryMethod).courierLabel} · Assigning rider`}
                      </div>
                    </div>

                    {(sub.riderName || sub.riderPhone) && (
                      <div className="p-3 rounded-lg bg-[#EEF3EE] border border-[#C5D5C6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#263627]">
                        <div className="inline-flex items-center gap-1.5 font-semibold">
                          <Truck className="w-3.5 h-3.5 text-[#4D694E]" />
                          <span>
                            Rider: {sub.riderName || 'Assigned Rider'} ({sub.courier || 'Delivery'})
                          </span>
                        </div>
                        {sub.riderPhone && (
                          <a
                            href={`tel:${sub.riderPhone}`}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#4D694E] hover:underline"
                          >
                            <Phone className="w-3 h-3" />
                            {sub.riderPhone}
                          </a>
                        )}
                      </div>
                    )}

                    <DeliveryProgressBar status={sub.status} />

                    <div className="pt-2 border-t border-[#EFE4C6] space-y-1 text-xs text-[#354436]">
                      {sub.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between gap-2">
                          <span>
                            {item.quantity}x {item.productName} ({item.variantLabel})
                          </span>
                          <span className="font-semibold tabular-nums text-[#1E291F]">
                            {formatPkr(item.lineTotalPkr)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!trackedOrder && !loading && !lookupError && !hasSearched && (
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 text-center text-sm text-[#667567]">
          Enter an Order Number above or select one of your recent orders to view live delivery progress.
        </div>
      )}
    </div>
  );
}
