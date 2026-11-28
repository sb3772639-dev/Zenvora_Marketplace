import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  LocateFixed,
  Lock,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DELIVERY_OPTIONS,
  detectBrowserLocation,
  generateDeliveryPin,
  getDeliveryFeePkr,
  getDeliveryOptionMeta,
} from '../lib/deliveryPartners';
import {
  formatPkr,
  generateSafeId,
  PAKISTAN_CITIES,
} from '../lib/formatters';
import { seedDevelopmentMarketplace } from '../lib/seedData';
import type {
  AppView,
  CartItem,
  DeliveryMethod,
  OrderItemSnapshot,
  PaymentMethod,
} from '../types/marketplace';

interface CheckoutViewProps {
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

export function CheckoutView({ onNavigate, onOpenAuth }: CheckoutViewProps) {
  const { firebaseUser, customerProfile, isAdmin, getIdToken } = useAuth();
  const {
    cart,
    settings,
    paymentProviders,
    appliedCoupon,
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
    orderNote,
    setOrderNote,
    clearCart,
    refreshPublicCatalog,
  } = useMarketplace();

  const [fullName, setFullName] = useState(
    customerProfile?.fullName || firebaseUser?.displayName || ''
  );
  const [phone, setPhone] = useState(deliveryLocation.phone || customerProfile?.phone || '');
  const [email, setEmail] = useState(customerProfile?.email || firebaseUser?.email || '');
  const [city, setCity] = useState(deliveryLocation.city || customerProfile?.city || 'Karachi');
  const [address, setAddress] = useState(deliveryLocation.address || customerProfile?.address || '');
  const [postalCode, setPostalCode] = useState(
    deliveryLocation.postalCode || customerProfile?.postalCode || ''
  );
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(preferredPaymentMethod || 'cod');

  useEffect(() => {
    setPaymentMethod(preferredPaymentMethod || 'cod');
  }, [preferredPaymentMethod]);

  useEffect(() => {
    if (deliveryLocation.city) setCity(deliveryLocation.city);
    if (deliveryLocation.address) setAddress(deliveryLocation.address);
    if (deliveryLocation.postalCode) setPostalCode(deliveryLocation.postalCode);
    if (deliveryLocation.phone) setPhone(deliveryLocation.phone);
  }, [deliveryLocation.city, deliveryLocation.address, deliveryLocation.postalCode, deliveryLocation.phone]);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    orderNumber: string;
    totalPkr: number;
    shippingPkr: number;
    deliveryLabel: string;
    deliveryPin: string;
    method: PaymentMethod;
    subOrderCount: number;
    gatewayForm?: { actionUrl: string; fields: Record<string, string> };
  } | null>(null);

  const sellerGroups = useMemo(() => {
    const map = new Map<string, { sellerId: string; storeName: string; items: CartItem[] }>();
    for (const item of cart) {
      const existing = map.get(item.sellerId);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.sellerId, {
          sellerId: item.sellerId,
          storeName: item.storeName,
          items: [item],
        });
      }
    }
    return Array.from(map.values());
  }, [cart]);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-4">
          <Lock className="w-10 h-10 text-[#4D694E] mx-auto" />
          <h1 className="text-xl font-bold text-[#1E291F]">Sign in to complete checkout</h1>
          <p className="text-sm text-[#475648]">
            Please sign in with your verified account so we can save your order history and tracking updates.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    );
  }

  if (completedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-5">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-emerald-700 mb-1">Order Recorded</div>
            <h1 className="text-2xl font-extrabold text-[#1E291F]">
              Order #{completedOrder.orderNumber} Confirmed
            </h1>
            <p className="text-sm text-[#475648] mt-1">
              Split across {completedOrder.subOrderCount} seller fulfillment order
              {completedOrder.subOrderCount === 1 ? '' : 's'}. Total:{' '}
              <strong className="tabular-nums text-[#1E291F]">{formatPkr(completedOrder.totalPkr)}</strong>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[#475648]">Delivery Service</div>
              <div className="font-bold text-[#1E291F] mt-0.5">{completedOrder.deliveryLabel}</div>
            </div>
            <div>
              <div className="text-[#475648]">Delivery Charges</div>
              <div className="font-bold text-[#4D694E] mt-0.5 tabular-nums">
                {completedOrder.shippingPkr === 0 ? 'Free' : formatPkr(completedOrder.shippingPkr)}
              </div>
            </div>
            <div>
              <div className="text-[#475648]">Parcel Handoff PIN</div>
              <div className="font-mono font-extrabold text-[#1E291F] mt-0.5">
                {completedOrder.deliveryPin}
              </div>
            </div>
          </div>

          {completedOrder.method === 'cod' ? (
            <div className="p-4 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] text-sm text-[#354436]">
              <strong>Cash on Delivery:</strong> Payment status is <em>Pending Collection</em>.
              Please keep {formatPkr(completedOrder.totalPkr)} ready and share PIN{' '}
              <strong className="font-mono">{completedOrder.deliveryPin}</strong> when the rider arrives.
            </div>
          ) : completedOrder.gatewayForm ? (
            <form
              action={completedOrder.gatewayForm.actionUrl}
              method="POST"
              className="p-4 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] space-y-3"
            >
              {Object.entries(completedOrder.gatewayForm.fields).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
              <p className="text-sm text-[#1E291F]">
                Your order is awaiting gateway verification. Proceed to the official{' '}
                <strong>{completedOrder.method === 'jazzcash' ? 'JazzCash' : 'Easypaisa'}</strong>{' '}
                hosted checkout to complete payment.
              </p>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
              >
                Continue to {completedOrder.method === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} Checkout
              </button>
            </form>
          ) : null}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="px-5 py-2.5 rounded-xl bg-[#263627] text-[#FFF3D5] text-sm font-semibold hover:bg-[#1E2B1F] transition-colors"
            >
              View Order History
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-2.5 rounded-xl border border-[#D6C79E] bg-[#FFFDF7] text-sm font-semibold text-[#354436] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#1E291F]">Your cart is empty</h1>
          <p className="text-sm text-[#475648]">Add products from the marketplace before checking out.</p>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="px-6 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
          >
            Browse Products
          </button>
        </div>
      </div>
    );
  }

  const jcConfigured = Boolean(paymentProviders?.jazzcash.configured);
  const epConfigured = Boolean(paymentProviders?.easypaisa.configured);

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) {
      onOpenAuth();
      return;
    }
    if (!firebaseUser.emailVerified) {
      setError('Please verify your email address before placing an order.');
      return;
    }
    if (fullName.trim().length < 2 || phone.trim().length < 7 || address.trim().length < 5) {
      setError('Please enter complete recipient name, phone number, and delivery address.');
      return;
    }
    if (paymentMethod === 'cod' && !settings.codEnabled) {
      setError('Cash on Delivery is currently disabled by marketplace settings.');
      return;
    }
    if (paymentMethod === 'jazzcash' && !jcConfigured) {
      setError('JazzCash merchant credentials are not configured yet. Please select Cash on Delivery or configure credentials in Admin -> Payment Setup.');
      return;
    }
    if (paymentMethod === 'easypaisa' && !epConfigured) {
      setError('Easypaisa merchant credentials are not configured yet. Please select Cash on Delivery or configure credentials in Admin -> Payment Setup.');
      return;
    }

    setPlacingOrder(true);
    setError(null);

    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication session expired. Please sign in again.');

      // 1. Server-side calculation & validation
      const calcRes = await fetch('/api/checkout/calculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: cart.map((c) => ({
            productId: c.productId,
            sellerId: c.sellerId,
            unitPricePkr: c.unitPricePkr,
            quantity: c.quantity,
          })),
          commissionRatePercent: 10,
          deliveryMethod,
          flatShippingPkr: settings.flatShippingPkr,
          freeShippingThresholdPkr: settings.freeShippingThresholdPkr,
          bykeaFeePkr: settings.bykeaFeePkr ?? 300,
          indriveFeePkr: settings.indriveFeePkr ?? 350,
          yangoFeePkr: settings.yangoFeePkr ?? 350,
          discountPkr: cartDiscountPkr,
        }),
      });

      const calcJson = (await calcRes.json()) as {
        error?: string;
        subtotalPkr: number;
        discountPkr: number;
        shippingPkr: number;
        deliveryMethod: DeliveryMethod;
        totalPkr: number;
        commissionRate: number;
        sellerSplits: Array<{
          sellerId: string;
          subtotalPkr: number;
          commissionRate: number;
          commissionPkr: number;
          netEarningsPkr: number;
        }>;
      };
      if (!calcRes.ok) {
        throw new Error(calcJson.error || 'Checkout totals validation failed.');
      }

      if (isPreviewCatalog) {
        if (isAdmin) {
          await seedDevelopmentMarketplace(firebaseUser.uid);
        } else {
          throw new Error(
            'The marketplace catalog is in starter preview mode. Ask the store administrator (sb3772639@gmail.com) to sign in once to sync inventory to Firestore before placing live orders.'
          );
        }
      }

      // 2. Verify live Firestore stock & balances before batch commit
      const batch = writeBatch(db);
      const now = serverTimestamp();
      const orderId = generateSafeId('ord');
      const orderNumber = `ZV${Date.now().toString().slice(-7)}`;
      const deliveryPin = generateDeliveryPin();
      const deliveryMeta = getDeliveryOptionMeta(calcJson.deliveryMethod || deliveryMethod);
      const initialPaymentStatus = paymentMethod === 'cod' ? 'pending' : 'awaiting_verification';

      for (const item of cart) {
        const prodRef = doc(db, 'products', item.productId);
        const prodSnap = await getDoc(prodRef);
        if (!prodSnap.exists()) {
          throw new Error(`Product "${item.name}" is no longer available.`);
        }
        const prodData = prodSnap.data() as { stock: number; soldCount?: number };
        if (prodData.stock < item.quantity) {
          throw new Error(`Insufficient stock for "${item.name}" (${prodData.stock} left).`);
        }

        batch.update(prodRef, {
          stock: prodData.stock - item.quantity,
          soldCount: (prodData.soldCount ?? 0) + item.quantity,
          updatedAt: now,
        });
      }

      const sellerIds = sellerGroups.map((g) => g.sellerId);

      // 3. Parent Customer Order
      batch.set(doc(db, 'orders', orderId), {
        orderNumber,
        customerId: firebaseUser.uid,
        customerName: fullName.trim().slice(0, 100),
        customerEmail: email.trim().slice(0, 180),
        customerPhone: phone.trim().slice(0, 24),
        shippingCity: city.slice(0, 64),
        shippingAddress: address.trim().slice(0, 300),
        postalCode: postalCode.trim().slice(0, 16),
        deliveryMethod: calcJson.deliveryMethod || deliveryMethod,
        deliveryLabel: deliveryMeta.name.slice(0, 80),
        deliveryPin,
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        paymentRef: `${paymentMethod.toUpperCase()}-${orderNumber}`,
        subtotalPkr: calcJson.subtotalPkr,
        shippingPkr: calcJson.shippingPkr,
        discountPkr: calcJson.discountPkr,
        ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
        ...(orderNote.trim() ? { orderNote: orderNote.trim().slice(0, 300) } : {}),
        totalPkr: calcJson.totalPkr,
        status: 'pending',
        sellerIds,
        createdAt: now,
        updatedAt: now,
      });

      // 4. Seller-scoped Suborders, Order Items, Commissions, Transactions & Balances
      for (const group of sellerGroups) {
        const split = calcJson.sellerSplits.find((s) => s.sellerId === group.sellerId)!;
        const subOrderId = generateSafeId('sord');

        const snapshots: OrderItemSnapshot[] = group.items.map((item) => ({
          productId: item.productId,
          productName: item.name.slice(0, 140),
          sku: item.sku.slice(0, 64),
          variantLabel: [item.selectedSize, item.selectedColor].filter(Boolean).join(' / ') || 'Standard',
          quantity: item.quantity,
          unitPricePkr: item.unitPricePkr,
          lineTotalPkr: item.unitPricePkr * item.quantity,
        }));

        batch.set(doc(db, 'seller_orders', subOrderId), {
          parentOrderId: orderId,
          orderNumber,
          sellerId: group.sellerId,
          storeName: group.storeName.slice(0, 80),
          customerId: firebaseUser.uid,
          customerName: fullName.trim().slice(0, 100),
          customerPhone: phone.trim().slice(0, 24),
          shippingCity: city.slice(0, 64),
          shippingAddress: address.trim().slice(0, 300),
          items: snapshots,
          subtotalPkr: split.subtotalPkr,
          commissionRate: split.commissionRate,
          commissionPkr: split.commissionPkr,
          netEarningsPkr: split.netEarningsPkr,
          paymentMethod,
          paymentStatus: initialPaymentStatus,
          status: 'pending',
          deliveryMethod: calcJson.deliveryMethod || deliveryMethod,
          deliveryFeePkr: calcJson.shippingPkr,
          deliveryPin,
          courier: deliveryMeta.courierLabel,
          createdAt: now,
          updatedAt: now,
        });

        for (const snapItem of snapshots) {
          const itemId = generateSafeId('oi');
          batch.set(doc(db, 'order_items', itemId), {
            orderId,
            sellerOrderId: subOrderId,
            productId: snapItem.productId,
            sellerId: group.sellerId,
            customerId: firebaseUser.uid,
            productName: snapItem.productName,
            sku: snapItem.sku,
            variantLabel: snapItem.variantLabel,
            quantity: snapItem.quantity,
            unitPricePkr: snapItem.unitPricePkr,
            lineTotalPkr: snapItem.lineTotalPkr,
            createdAt: now,
          });
        }

        const commId = generateSafeId('comm');
        batch.set(doc(db, 'commissions', commId), {
          orderId,
          sellerOrderId: subOrderId,
          sellerId: group.sellerId,
          grossAmountPkr: split.subtotalPkr,
          ratePercent: split.commissionRate,
          commissionAmountPkr: split.commissionPkr,
          sellerNetPkr: split.netEarningsPkr,
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        });

        batch.set(doc(db, 'transactions', generateSafeId('txn')), {
          sellerId: group.sellerId,
          orderId,
          sellerOrderId: subOrderId,
          type: 'sale_credit',
          amountPkr: split.subtotalPkr,
          note: `Order #${orderNumber} gross sales credit`,
          createdAt: now,
        });

        batch.set(doc(db, 'transactions', generateSafeId('txn')), {
          sellerId: group.sellerId,
          orderId,
          sellerOrderId: subOrderId,
          type: 'commission_debit',
          amountPkr: split.commissionPkr,
          note: `Platform ${split.commissionRate}% commission on #${orderNumber}`,
          createdAt: now,
        });

        const balRef = doc(db, 'seller_balances', group.sellerId);
        batch.update(balRef, {
          pendingBalancePkr: increment(split.netEarningsPkr),
          totalEarnedPkr: increment(split.netEarningsPkr),
          totalCommissionPaidPkr: increment(split.commissionPkr),
          updatedAt: now,
        });

        // Notify Seller
        batch.set(doc(db, 'notifications', generateSafeId('notif')), {
          userId: group.sellerId,
          title: `New Order #${orderNumber}`,
          message: `You received a new order worth ${formatPkr(split.subtotalPkr)} (Net: ${formatPkr(split.netEarningsPkr)}).`,
          type: 'order',
          isRead: false,
          createdAt: now,
        });
      }

      // 5. Payment record (never pre-marked paid!)
      const paymentId = generateSafeId('pay');
      batch.set(doc(db, 'payments', paymentId), {
        orderId,
        customerId: firebaseUser.uid,
        method: paymentMethod,
        amountPkr: calcJson.totalPkr,
        txnRef: `${paymentMethod.toUpperCase()}-${orderNumber}`,
        status: initialPaymentStatus,
        verifiedOnServer: false,
        createdAt: now,
        updatedAt: now,
      });

      // 6. Coupon usage count increment
      if (appliedCoupon) {
        batch.update(doc(db, 'coupons', appliedCoupon.id), {
          usageCount: appliedCoupon.usageCount + 1,
        });
      }

      // 7. Customer notification
      batch.set(doc(db, 'notifications', generateSafeId('notif')), {
        userId: firebaseUser.uid,
        title: `Order #${orderNumber} Placed`,
        message: `Your order of ${formatPkr(calcJson.totalPkr)} has been routed to ${sellerGroups.length} seller(s).`,
        type: 'order',
        isRead: false,
        createdAt: now,
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      }

      // 8. If JazzCash or Easypaisa selected and configured, initiate signed gateway form
      let gatewayForm: { actionUrl: string; fields: Record<string, string> } | undefined;
      if (paymentMethod === 'jazzcash' || paymentMethod === 'easypaisa') {
        const initRes = await fetch(`/api/payments/${paymentMethod}/initiate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            orderId,
            orderNumber,
            amountPkr: calcJson.totalPkr,
          }),
        });
        const initJson = (await initRes.json()) as {
          configured?: boolean;
          actionUrl?: string;
          fields?: Record<string, string>;
          error?: string;
        };
        if (!initRes.ok || !initJson.actionUrl || !initJson.fields) {
          throw new Error(initJson.error || 'Unable to initiate payment gateway.');
        }
        gatewayForm = { actionUrl: initJson.actionUrl, fields: initJson.fields };
      }

      await clearCart();
      await refreshPublicCatalog();

      setCompletedOrder({
        orderNumber,
        totalPkr: calcJson.totalPkr,
        shippingPkr: calcJson.shippingPkr,
        deliveryLabel: deliveryMeta.name,
        deliveryPin,
        method: paymentMethod,
        subOrderCount: sellerGroups.length,
        gatewayForm,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setPlacingOrder(false);
    }
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-extrabold text-[#1E291F] mb-6">Multi-Vendor Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Delivery & Rider Service Selection (Top) */}
          <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#1E291F] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#4D694E]" />
                Delivery Partner & Rider Charges
              </h2>
              <p className="text-xs text-[#667567] mt-1">
                Choose a local rider (Bykea, InDrive, Yango) or nationwide courier to deliver your parcel.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DELIVERY_OPTIONS.map((opt) => {
                const fee = getDeliveryFeePkr(opt.id, cartSubtotalPkr, settings);
                const selected = deliveryMethod === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`block p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#4D694E] bg-[#EEF3EE]'
                        : 'border-[#E6D9B8] bg-[#FFFDF7] hover:border-[#B8CAB9]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="deliveryMethod"
                          checked={selected}
                          onChange={() => setDeliveryMethod(opt.id)}
                          className="accent-[#4D694E] mt-1"
                        />
                        <div>
                          <div className="text-sm font-bold text-[#1E291F]">{opt.name}</div>
                          <div className="text-[11px] font-semibold text-[#4D694E] mt-0.5">{opt.eta}</div>
                          <div className="text-[11px] text-[#667567] mt-0.5">{opt.description}</div>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-[#1E291F] tabular-nums shrink-0">
                        {fee === 0 ? 'Free' : formatPkr(fee)}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Saved Address Quick Fill */}
          {customerProfile?.savedAddresses && customerProfile.savedAddresses.length > 0 && (
            <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-5">
              <div className="text-xs font-bold text-[#354436] mb-2">Saved Addresses</div>
              <div className="flex flex-wrap gap-2">
                {customerProfile.savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setFullName(addr.fullName);
                      setPhone(addr.phone);
                      setCity(addr.city);
                      setAddress(addr.address);
                      setPostalCode(addr.postalCode);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-xs font-medium text-[#1E291F] hover:border-[#4D694E] hover:bg-[#EEF3EE] transition-colors"
                  >
                    {addr.label} · {addr.city}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Shipping Information */}
          <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#1E291F] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#4D694E]" />
                Delivery Details (Pakistan)
              </h2>
              <button
                type="button"
                disabled={locatingGps}
                onClick={async () => {
                  setLocatingGps(true);
                  setGpsStatus(null);
                  try {
                    const detected = await detectBrowserLocation();
                    setCity(detected.city);
                    setAddress(detected.address);
                    if (detected.postalCode) setPostalCode(detected.postalCode);
                    setDeliveryLocation({
                      ...deliveryLocation,
                      city: detected.city,
                      area: detected.area,
                      address: detected.address,
                      postalCode: detected.postalCode || postalCode,
                      phone,
                      latitude: detected.latitude,
                      longitude: detected.longitude,
                    });
                    setGpsStatus(`Location detected: ${detected.city}`);
                  } catch (err) {
                    setGpsStatus(err instanceof Error ? err.message : 'Unable to detect GPS location.');
                  } finally {
                    setLocatingGps(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C5D5C6] bg-[#EEF3EE] text-xs font-bold text-[#263627] hover:border-[#4D694E] disabled:opacity-60 transition-colors"
              >
                <LocateFixed className="w-3.5 h-3.5 text-[#4D694E]" />
                {locatingGps ? 'Detecting GPS...' : 'Detect Current Location'}
              </button>
            </div>
            {gpsStatus && (
              <div className="p-2.5 rounded-lg bg-[#FFF8E6] border border-[#E6D9B8] text-xs text-[#354436]">
                {gpsStatus}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Complete Street Address</label>
              <textarea
                rows={2}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Street / Block / Sector / Landmark"
                className="w-full px-3.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Postal Code</label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="75500"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm font-mono focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">
                  Order / Gift Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="Call before arrival, gift message, etc."
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>
          </div>

          {/* Payment Method Selection */}
          <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1E291F] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#4D694E]" />
              Payment Method
            </h2>

            <div className="space-y-3">
              <label
                className={`block p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'cod'
                    ? 'border-[#4D694E] bg-[#EEF3EE]'
                    : 'border-[#E6D9B8] hover:border-[#B8CAB9]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'cod'}
                      disabled={!settings.codEnabled}
                      onChange={() => {
                        setPaymentMethod('cod');
                        setPreferredPaymentMethod('cod');
                      }}
                      className="accent-[#4D694E]"
                    />
                    <div>
                      <div className="text-sm font-bold text-[#1E291F]">Cash on Delivery (COD)</div>
                      <div className="text-xs text-[#667567]">
                        Pay in PKR upon parcel inspection at your doorstep.
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#4D694E]">
                    {settings.codEnabled ? 'Available' : 'Disabled'}
                  </span>
                </div>
              </label>

              <label
                className={`block p-4 rounded-xl border transition-colors ${
                  !jcConfigured ? 'opacity-75 bg-[#FFF8E6]' : 'cursor-pointer'
                } ${
                  paymentMethod === 'jazzcash'
                    ? 'border-[#4D694E] bg-[#EEF3EE]'
                    : 'border-[#E6D9B8] hover:border-[#B8CAB9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'jazzcash'}
                      disabled={!jcConfigured || !settings.jazzcashEnabled}
                      onChange={() => {
                        setPaymentMethod('jazzcash');
                        setPreferredPaymentMethod('jazzcash');
                      }}
                      className="accent-[#4D694E]"
                    />
                    <div>
                      <div className="text-sm font-bold text-[#1E291F]">JazzCash Mobile Account / Wallet</div>
                      <div className="text-xs text-[#667567]">
                        {jcConfigured
                          ? `Server-signed hosted checkout (${paymentProviders?.jazzcash.env})`
                          : 'Disabled: requires JAZZCASH_MERCHANT_ID, JAZZCASH_PASSWORD & JAZZCASH_INTEGRITY_SALT in server secrets.'}
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold shrink-0 ${jcConfigured ? 'text-[#4D694E]' : 'text-[#667567]'}`}>
                    {jcConfigured ? 'Sandbox Ready' : 'Credentials Needed'}
                  </span>
                </div>
              </label>

              <label
                className={`block p-4 rounded-xl border transition-colors ${
                  !epConfigured ? 'opacity-75 bg-[#FFF8E6]' : 'cursor-pointer'
                } ${
                  paymentMethod === 'easypaisa'
                    ? 'border-[#4D694E] bg-[#EEF3EE]'
                    : 'border-[#E6D9B8] hover:border-[#B8CAB9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'easypaisa'}
                      disabled={!epConfigured || !settings.easypaisaEnabled}
                      onChange={() => {
                        setPaymentMethod('easypaisa');
                        setPreferredPaymentMethod('easypaisa');
                      }}
                      className="accent-[#4D694E]"
                    />
                    <div>
                      <div className="text-sm font-bold text-[#1E291F]">Easypaisa Online Checkout</div>
                      <div className="text-xs text-[#667567]">
                        {epConfigured
                          ? `Encrypted merchant checkout (${paymentProviders?.easypaisa.env})`
                          : 'Disabled: requires EASYPAISA_STORE_ID & EASYPAISA_HASH_KEY in server secrets.'}
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold shrink-0 ${epConfigured ? 'text-[#4D694E]' : 'text-[#667567]'}`}>
                    {epConfigured ? 'Sandbox Ready' : 'Credentials Needed'}
                  </span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Summary & Seller Suborders Breakdown */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1E291F]">
              Order Summary ({sellerGroups.length} Seller Package{sellerGroups.length === 1 ? '' : 's'})
            </h2>

            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
              {sellerGroups.map((group) => (
                <div key={group.sellerId} className="p-3 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E291F]">
                    <Store className="w-3.5 h-3.5 text-[#4D694E]" />
                    {group.storeName}
                  </div>
                  {group.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.selectedSize || ''}-${item.selectedColor || ''}`}
                      className="flex justify-between gap-2 text-xs text-[#354436]"
                    >
                      <span className="truncate">
                        {item.quantity}x {item.name}
                      </span>
                      <span className="font-semibold tabular-nums shrink-0 text-[#1E291F]">
                        {formatPkr(item.unitPricePkr * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-[#E6D9B8] text-sm tabular-nums">
              <div className="flex justify-between text-[#475648]">
                <span>Subtotal</span>
                <span>{formatPkr(cartSubtotalPkr)}</span>
              </div>
              {cartDiscountPkr > 0 && (
                <div className="flex justify-between text-[#4D694E] font-medium">
                  <span>Promo ({appliedCoupon?.code})</span>
                  <span>-{formatPkr(cartDiscountPkr)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#475648]">
                <span>Delivery Charges ({getDeliveryOptionMeta(deliveryMethod).courierLabel})</span>
                <span>{cartShippingPkr === 0 ? 'Free' : formatPkr(cartShippingPkr)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-[#1E291F] pt-2 border-t border-[#E6D9B8]">
                <span>Grand Total</span>
                <span className="text-[#4D694E]">{formatPkr(cartTotalPkr)}</span>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={placingOrder}
              className="w-full py-3.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] disabled:opacity-60 transition-colors"
            >
              {placingOrder ? 'Processing Order...' : `Confirm Order · ${formatPkr(cartTotalPkr)}`}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-[#667567]">
              <ShieldCheck className="w-4 h-4 text-[#4D694E]" />
              Server-verified totals & isolated seller suborders
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
