import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Store,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import type { AppView, PaymentMethod } from '../types/marketplace';

interface FeatureModalBaseProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppView, opts?: { categoryId?: string; sellerId?: string; accountTab?: 'orders' | 'track' }) => void;
  onOpenAuth: () => void;
}

export function PaymentOptionsModal({
  open,
  onClose,
  onNavigate,
}: FeatureModalBaseProps) {
  const {
    cart,
    settings,
    paymentProviders,
    preferredPaymentMethod,
    setPreferredPaymentMethod,
    refreshPaymentProviders,
  } = useMarketplace();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRefreshing(true);
    void refreshPaymentProviders().finally(() => setRefreshing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const jcConfigured = Boolean(paymentProviders?.jazzcash.configured);
  const epConfigured = Boolean(paymentProviders?.easypaisa.configured);

  const options: Array<{
    id: PaymentMethod;
    title: string;
    subtitle: string;
    available: boolean;
    badge: string;
  }> = [
    {
      id: 'cod',
      title: 'Cash on Delivery (COD)',
      subtitle: 'Pay cash in PKR at your doorstep after checking your parcel.',
      available: settings.codEnabled,
      badge: settings.codEnabled ? 'Live & Active' : 'Disabled',
    },
    {
      id: 'jazzcash',
      title: 'JazzCash Mobile Wallet',
      subtitle: jcConfigured
        ? `Hosted merchant checkout (${paymentProviders?.jazzcash.env || 'sandbox'})`
        : 'Server-signed hosted checkout ready once merchant secrets are added in Admin.',
      available: jcConfigured && settings.jazzcashEnabled,
      badge: jcConfigured ? 'Configured' : 'Merchant Setup Needed',
    },
    {
      id: 'easypaisa',
      title: 'Easypaisa Online Checkout',
      subtitle: epConfigured
        ? `Encrypted Easypaisa gateway (${paymentProviders?.easypaisa.env || 'sandbox'})`
        : 'Encrypted gateway ready once store credentials are added in Admin.',
      available: epConfigured && settings.easypaisaEnabled,
      badge: epConfigured ? 'Configured' : 'Merchant Setup Needed',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E291F]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Local Payment Options"
    >
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[#E6D9B8] bg-[#FFF8E6] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E291F] flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#4D694E]" />
              Local Payment Options (PKR)
            </h2>
            <p className="text-xs text-[#475648] mt-0.5">
              Choose your preferred payment method for checkout across Pakistan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment options"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#EFE4C6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {refreshing && (
            <div className="text-xs text-[#667567]">Checking live server payment gateway status...</div>
          )}

          {options.map((opt) => {
            const selected = preferredPaymentMethod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!opt.available}
                onClick={() => setPreferredPaymentMethod(opt.id)}
                className={`w-full p-4 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 ${
                  !opt.available
                    ? 'border-[#E6D9B8] bg-[#FFF8E6]/60 opacity-75 cursor-not-allowed'
                    : selected
                    ? 'border-[#4D694E] bg-[#EEF3EE]'
                    : 'border-[#E6D9B8] bg-[#FFFDF7] hover:border-[#4D694E]'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#1E291F] flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#4D694E]" />
                    {opt.title}
                  </div>
                  <p className="text-xs text-[#475648]">{opt.subtitle}</p>
                </div>
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-md shrink-0 ${
                    selected
                      ? 'bg-[#4D694E] text-[#FFF3D5]'
                      : opt.available
                      ? 'bg-[#EEF3EE] text-[#4D694E]'
                      : 'bg-[#EFE4C6] text-[#667567]'
                  }`}
                >
                  {selected ? 'Selected' : opt.badge}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-6 py-4 border-t border-[#E6D9B8] bg-[#FFF8E6] flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('catalog', { categoryId: 'all' });
            }}
            className="px-4 py-2 rounded-xl border border-[#D6C79E] bg-[#FFFDF7] text-xs font-bold text-[#1E291F] hover:border-[#4D694E] transition-colors"
          >
            Browse Products
          </button>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('checkout');
              }}
              className="px-5 py-2 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors inline-flex items-center gap-1.5"
            >
              Proceed to Checkout
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function VerifiedVendorsModal({
  open,
  onClose,
  onNavigate,
}: FeatureModalBaseProps) {
  const { stores, products } = useMarketplace();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E291F]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Verified Pakistani Vendors"
    >
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E6D9B8] bg-[#FFF8E6] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E291F] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#4D694E]" />
              Verified Vendors Across Pakistan
            </h2>
            <p className="text-xs text-[#475648] mt-0.5">
              Every seller store is reviewed by Zenvora admin. 10% standard marketplace commission applies.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verified vendors"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#EFE4C6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-3 overflow-y-auto flex-1">
          {stores.length === 0 ? (
            <p className="text-sm text-[#667567] text-center py-6">
              Verified seller storefronts are loading.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {stores.map((store) => {
                const count = products.filter((p) => p.sellerId === store.sellerId).length;
                return (
                  <button
                    key={store.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('catalog', { categoryId: 'all', sellerId: store.sellerId });
                    }}
                    className="p-4 rounded-xl border border-[#E6D9B8] bg-[#FFF8E6] hover:border-[#4D694E] hover:bg-[#EEF3EE] text-left transition-colors flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4D694E]">
                          <Store className="w-3.5 h-3.5" />
                          {store.city || 'Karachi'}
                        </span>
                        <span className="text-[11px] font-semibold text-[#667567] tabular-nums">
                          {count} item{count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#1E291F]">{store.storeName}</div>
                      <p className="text-xs text-[#475648] mt-1 line-clamp-2">{store.description}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E6D9B8]/70">
                      <span className="text-[#667567] tabular-nums">
                        {(store.rating ?? 4.8).toFixed(1)} rating · {store.totalSales ?? 0} sales
                      </span>
                      <span className="font-bold text-[#4D694E]">Visit Store →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E6D9B8] bg-[#FFF8E6] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('seller-register');
            }}
            className="px-4 py-2 rounded-xl border border-[#D6C79E] bg-[#FFFDF7] text-xs font-bold text-[#1E291F] hover:border-[#4D694E] transition-colors"
          >
            Become a Seller (10% Commission)
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('catalog', { categoryId: 'all', sellerId: 'all' });
            }}
            className="px-5 py-2 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
          >
            Browse All Stores
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReturnsTrackingModal({
  open,
  onClose,
  onNavigate,
  onOpenAuth,
}: FeatureModalBaseProps) {
  const { firebaseUser } = useAuth();
  const { settings } = useMarketplace();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E291F]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Order Tracking and 7-Day Returns"
    >
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[#E6D9B8] bg-[#FFF8E6] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E291F] flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#4D694E]" />
              Order Tracking & 7-Day Returns
            </h2>
            <p className="text-xs text-[#475648] mt-0.5">
              Live rider tracking, handoff PIN verification, and 7-day buyer refund protection.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close returns and tracking modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#EFE4C6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-[#354436]">
          <div className="p-4 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] space-y-2 text-xs">
            <div className="font-bold text-[#1E291F] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#4D694E]" />
              How Zenvora Protects Your Order
            </div>
            <ul className="space-y-1.5 text-[#354436] list-disc pl-4">
              <li>Track every seller shipment live from packing to rider handoff.</li>
              <li>Verify your parcel with your 4-digit Delivery PIN on arrival.</li>
              <li>{settings.refundPolicySummary}</li>
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('account', { accountTab: 'track' });
                }}
                className="px-4 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors flex items-center justify-center gap-1.5"
              >
                <Truck className="w-4 h-4" />
                Open Live Order Tracker
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="px-4 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors flex items-center justify-center gap-1.5"
              >
                <Lock className="w-4 h-4" />
                Sign In to Track Order
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('policies');
              }}
              className="px-4 py-3 rounded-xl border border-[#D6C79E] bg-[#FFF8E6] text-xs font-bold text-[#1E291F] hover:border-[#4D694E] transition-colors"
            >
              Read Return & Refund Policy
            </button>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#E6D9B8] text-xs">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('faq');
              }}
              className="font-semibold text-[#4D694E] hover:underline"
            >
              Help & FAQ
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('contact');
              }}
              className="font-semibold text-[#4D694E] hover:underline"
            >
              Contact Support →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
