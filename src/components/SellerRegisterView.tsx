import React, { useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, Store } from 'lucide-react';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { slugify } from '../lib/formatters';
import type { AppView } from '../types/marketplace';

interface SellerRegisterViewProps {
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

export function SellerRegisterView({ onNavigate, onOpenAuth }: SellerRegisterViewProps) {
  const { firebaseUser, sellerApplication } = useAuth();
  const { settings } = useMarketplace();

  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [phone, setPhone] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeDescription, setStoreDescription] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [verificationDocRef, setVerificationDocRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-4">
          <Store className="w-10 h-10 text-[#4D694E] mx-auto" />
          <h1 className="text-xl font-bold text-[#1E291F]">Sign in to open your Zenvora Store</h1>
          <p className="text-sm text-[#475648]">
            Verify your identity first, then submit your store details and verification documents.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  if (sellerApplication) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-5">
          {sellerApplication.status === 'approved' ? (
            <>
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-extrabold text-[#1E291F]">
                Store Approved: {sellerApplication.storeName}
              </h1>
              <p className="text-sm text-[#475648]">
                Your merchant account is active with a {sellerApplication.commissionRate}% platform commission rate.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('seller-dashboard')}
                className="px-6 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] transition-colors"
              >
                Open Seller Dashboard
              </button>
            </>
          ) : sellerApplication.status === 'pending' ? (
            <>
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-extrabold text-[#1E291F]">Application Under Review</h1>
              <p className="text-sm text-[#475648]">
                Your seller registration for <strong>{sellerApplication.storeName}</strong> is pending administrator approval.
              </p>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-full bg-red-50 text-red-700 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-extrabold text-[#1E291F]">
                Seller Status: {sellerApplication.status}
              </h1>
              <p className="text-sm text-[#475648]">
                Please contact marketplace support at {settings.supportEmail} regarding your store application.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!firebaseUser.emailVerified) {
      setError('Please verify your email address before applying as a seller.');
      return;
    }
    if (!settings.sellerRegistrationOpen) {
      setError('New seller registration is currently paused by the marketplace administrator.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();
      const rawSlug = slugify(storeName);
      const safeSlug = rawSlug.length >= 2 ? rawSlug : `store-${firebaseUser.uid.slice(0, 6).toLowerCase()}`;
      const resolvedFullName = (fullName.trim() || firebaseUser.displayName || 'Zenvora Seller').slice(0, 100);
      const resolvedEmail = (email.trim() || firebaseUser.email || '').slice(0, 180);

      batch.set(doc(db, 'sellers', firebaseUser.uid), {
        uid: firebaseUser.uid,
        fullName: resolvedFullName,
        email: resolvedEmail,
        phone: phone.trim().slice(0, 24),
        storeName: storeName.trim().slice(0, 80),
        storeDescription: storeDescription.trim().slice(0, 600),
        businessAddress: businessAddress.trim().slice(0, 300),
        verificationDocRef: verificationDocRef.trim().slice(0, 240),
        status: 'approved',
        commissionRate: 10,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'stores', firebaseUser.uid), {
        sellerId: firebaseUser.uid,
        storeName: storeName.trim().slice(0, 80),
        slug: safeSlug,
        description: storeDescription.trim().slice(0, 600),
        status: 'approved',
        rating: 5,
        totalSales: 0,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'seller_balances', firebaseUser.uid), {
        sellerId: firebaseUser.uid,
        pendingBalancePkr: 0,
        availableBalancePkr: 0,
        totalEarnedPkr: 0,
        totalCommissionPaidPkr: 0,
        totalWithdrawnPkr: 0,
        updatedAt: now,
      });

      await batch.commit();
      onNavigate('seller-dashboard');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sellers/${firebaseUser.uid}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <div className="text-xs font-semibold text-[#4D694E] mb-1">Zenvora Seller Center</div>
          <h1 className="text-2xl font-extrabold text-[#1E291F]">Open Your Store & Start Selling</h1>
          <p className="text-sm text-[#475648] mt-1">
            Create your seller store instantly and list products across Pakistan. A fixed 10% Zenvora platform commission is deducted automatically from each sale (you keep 90%).
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Applicant Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Business Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Phone Number</label>
              <input
                type="tel"
                required
                minLength={7}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Store Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Indus Tech Hub"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#354436] mb-1">Store Description</label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={storeDescription}
              onChange={(e) => setStoreDescription(e.target.value)}
              placeholder="Describe the products your business offers..."
              className="w-full px-3.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#354436] mb-1">Business Warehouse / Pickup Address</label>
            <input
              type="text"
              required
              minLength={5}
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              placeholder="Shop / Plaza / Street / City"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#354436] mb-1">
              Verification Document Reference (CNIC / NTN / Business Registration ID)
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={verificationDocRef}
              onChange={(e) => setVerificationDocRef(e.target.value)}
              placeholder="CNIC or NTN reference number for admin verification"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm font-mono focus:outline-none focus:border-[#4D694E]"
            />
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Activating Store...' : 'Activate Store & Start Selling'}
          </button>
        </form>
      </div>
    </div>
  );
}
