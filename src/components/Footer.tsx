import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useMarketplace } from '../context/MarketplaceContext';
import type { AppView } from '../types/marketplace';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { settings } = useMarketplace();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleNewsletter(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus({ type: 'err', msg: 'Enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      const apiRes = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), type: 'newsletter' }),
      });
      if (!apiRes.ok) throw new Error('Unable to register newsletter subscription.');
      await addDoc(collection(db, 'contact_messages'), {
        email: email.trim().slice(0, 180),
        type: 'newsletter',
        createdAt: serverTimestamp(),
      });
      setEmail('');
      setStatus({ type: 'ok', msg: 'Subscribed to Zenvora deals and updates.' });
    } catch {
      setStatus({ type: 'err', msg: 'Could not subscribe right now. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="bg-zinc-950 text-stone-300 border-t border-zinc-800 mt-16">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="text-lg font-extrabold tracking-tight text-[#f85606] mb-3">
            {settings.marketplaceName}
          </div>
          <p className="text-sm text-stone-400 leading-relaxed mb-4">
            Pakistan's multi-vendor marketplace connecting trusted local brands and nationwide shoppers with transparent PKR pricing.
          </p>
          <div className="text-xs text-stone-400 space-y-1.5 border-t border-zinc-800/80 pt-3">
            <div>
              Support: <span className="text-stone-200">{settings.supportEmail}</span>
            </div>
            <div>
              Helpline: <span className="text-stone-200 tabular-nums">{settings.supportPhone}</span>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3.5">Customer Care</h4>
          <ul className="space-y-2.5 text-sm text-stone-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="hover:text-white transition-colors"
              >
                Browse Marketplace
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="hover:text-white transition-colors"
              >
                Track Orders & Returns
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('faq')}
                className="hover:text-white transition-colors"
              >
                Help & FAQ
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="hover:text-white transition-colors"
              >
                Contact Support
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3.5">Marketplace & Policies</h4>
          <ul className="space-y-2.5 text-sm text-stone-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('seller-register')}
                className="hover:text-white transition-colors"
              >
                Sell on Zenvora
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="hover:text-white transition-colors"
              >
                About Zenvora
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('policies')}
                className="hover:text-white transition-colors"
              >
                Terms & Privacy Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('policies')}
                className="hover:text-white transition-colors"
              >
                Shipping & Refund Policy
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3.5">Weekly Deals Newsletter</h4>
          <p className="text-sm text-stone-400 mb-3 leading-relaxed">
            Receive verified flash deal alerts and seasonal coupon codes in your inbox.
          </p>
          <form onSubmit={handleNewsletter} className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#f85606]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#f85606] text-white text-sm font-semibold hover:bg-[#e04a00] disabled:opacity-60 transition-colors shrink-0"
            >
              {submitting ? 'Joining...' : 'Join'}
            </button>
          </form>
          {status && (
            <p className={`mt-2 text-xs ${status.type === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
              {status.msg}
            </p>
          )}
          <div className="mt-4 pt-3 border-t border-zinc-800/80 text-xs text-stone-400">
            Payments: Cash on Delivery · JazzCash · Easypaisa
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-800 py-4 px-4 sm:px-6 text-xs text-stone-500 max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© {new Date().getFullYear()} {settings.marketplaceName}. All rights reserved.</span>
        <span>Currency: PKR · Nationwide Delivery Across Pakistan</span>
      </div>
    </footer>
  );
}
