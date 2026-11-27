import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, HelpCircle, Mail, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { db } from '../lib/firebase';
import { buildWhatsAppUrl } from '../lib/formatters';
import { PRIMARY_SUPPORT_PHONE, SECONDARY_SUPPORT_PHONE } from '../lib/seedData';
import type { AppView } from '../types/marketplace';
import { KineticText } from './KineticText';

interface InfoPagesViewProps {
  view: Extract<AppView, 'about' | 'faq' | 'contact' | 'policies'>;
}

const FAQS = [
  {
    q: 'How do Cash on Delivery, JazzCash, and Easypaisa work?',
    a: 'Cash on Delivery (COD) lets you pay the courier in PKR upon parcel arrival. JazzCash and Easypaisa are processed through server-verified hosted checkout flows once live merchant credentials are configured by the store administrator.',
  },
  {
    q: 'Can I order items from multiple sellers in a single checkout?',
    a: 'Yes. Zenvora creates a parent order for your convenience and automatically splits fulfillment suborders to each individual seller with separate courier tracking.',
  },
  {
    q: 'How do I become a seller on Zenvora Marketplace?',
    a: 'Sign in with your verified account, visit Sell on Zenvora, and submit your store name, business address, and verification reference. Our admin team reviews applications and activates approved stores.',
  },
  {
    q: 'What is the platform commission rate?',
    a: 'Zenvora charges a transparent 10% platform commission by default on completed seller order items.',
  },
  {
    q: 'How do returns and refunds work?',
    a: 'You can submit a return/refund request directly from your Account -> Order History panel within 7 days of delivery.',
  },
];

export function InfoPagesView({ view }: InfoPagesViewProps) {
  const { settings } = useMarketplace();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    setSent(false);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), type: 'contact', message: message.trim() }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Failed to send message.');

      await addDoc(collection(db, 'contact_messages'), {
        name: name.trim().slice(0, 100),
        email: email.trim().slice(0, 180),
        subject: subject.trim().slice(0, 140),
        message: message.trim().slice(0, 1200),
        type: 'contact',
        createdAt: serverTimestamp(),
      });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {view === 'about' && (
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-5">
          <div className="text-xs font-semibold text-[#4D694E]">About {settings.marketplaceName}</div>
          <KineticText
            as="h1"
            text="Empowering Pakistani Independent Sellers & Nationwide Shoppers"
            italicWords={['Pakistani', 'Independent']}
            staggerMs={45}
            replayKey={view}
            triggerOnView={false}
            className="text-3xl font-extrabold text-[#1E291F]"
          />
          <p className="text-base text-[#354436] leading-relaxed">
            {settings.marketplaceName} is a multi-vendor commerce platform engineered for Pakistan.
            Every listed merchant undergoes verification before publishing products, while buyers
            benefit from transparent PKR pricing, multi-seller cart splitting, real-time order
            tracking, and local payment rails including Cash on Delivery, JazzCash, and Easypaisa.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E6D9B8]">
            <div>
              <div className="text-2xl font-extrabold text-[#4D694E] tabular-nums">
                {settings.defaultCommissionPercent}%
              </div>
              <div className="text-xs text-[#475648] mt-1">Transparent seller commission</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#1E291F] tabular-nums">100+ Cities</div>
              <div className="text-xs text-[#475648] mt-1">Nationwide courier coverage</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#1E291F] tabular-nums">PKR</div>
              <div className="text-xs text-[#475648] mt-1">Local pricing & payouts</div>
            </div>
          </div>
        </div>
      )}

      {view === 'faq' && (
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-2 text-[#4D694E] text-xs font-semibold">
            <HelpCircle className="w-4 h-4" />
            Help Center
          </div>
          <KineticText
            as="h1"
            text="Frequently Asked Questions"
            italicWords={['Questions']}
            staggerMs={48}
            replayKey={view}
            triggerOnView={false}
            className="text-2xl font-extrabold text-[#1E291F]"
          />
          <div className="divide-y divide-[#E6D9B8]">
            {FAQS.map((item) => (
              <div key={item.q} className="py-4">
                <h3 className="text-base font-bold text-[#1E291F]">{item.q}</h3>
                <p className="text-sm text-[#475648] mt-1.5 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === 'contact' && (
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4">
            <div className="text-xs font-semibold text-[#4D694E]">Support Desk</div>
            <KineticText
              as="h1"
              text="Contact Zenvora"
              italicWords={['Zenvora']}
              staggerMs={55}
              replayKey={view}
              triggerOnView={false}
              className="text-2xl font-extrabold text-[#1E291F]"
            />
            <p className="text-sm text-[#475648] leading-relaxed">
              Need help with an order, seller onboarding, or payout inquiry? Send a message to our
              support team.
            </p>
            <div className="space-y-2.5 pt-2 text-sm text-[#354436]">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#4D694E]" />
                <span>{settings.supportEmail}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#4D694E] shrink-0" />
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                  <a href={`tel:${PRIMARY_SUPPORT_PHONE}`} className="hover:text-[#4D694E] font-medium">
                    {PRIMARY_SUPPORT_PHONE}
                  </a>
                  <span className="text-[#8B988C]">/</span>
                  <a href={`tel:${SECONDARY_SUPPORT_PHONE}`} className="hover:text-[#4D694E] font-medium">
                    {SECONDARY_SUPPORT_PHONE}
                  </a>
                </div>
              </div>
              <div className="pt-2">
                <a
                  href={buildWhatsAppUrl(
                    PRIMARY_SUPPORT_PHONE,
                    `Assalam-o-Alaikum! I need help with ${settings.marketplaceName}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold transition-colors"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  Chat on WhatsApp ({PRIMARY_SUPPORT_PHONE})
                </a>
              </div>
            </div>
          </div>

          <form onSubmit={handleContactSubmit} className="md:col-span-7 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D6C79E] bg-[#FFFDF7] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            {sent && (
              <div className="p-3 rounded-lg bg-[#EEF3EE] border border-[#C5D5C6] text-xs text-[#2B3D2C] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Message received. Our support team will follow up via email.
              </div>
            )}
            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-sm font-bold hover:bg-[#3B523C] disabled:opacity-60 transition-colors"
            >
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      )}

      {view === 'policies' && (
        <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-2 text-[#4D694E] text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            Marketplace Governance
          </div>
          <KineticText
            as="h1"
            text="Marketplace Policies"
            italicWords={['Policies']}
            staggerMs={55}
            replayKey={view}
            triggerOnView={false}
            className="text-2xl font-extrabold text-[#1E291F]"
          />

          <div className="space-y-5 divide-y divide-[#E6D9B8]">
            <div className="pt-2">
              <h2 className="text-base font-bold text-[#1E291F]">Terms & Conditions</h2>
              <p className="text-sm text-[#475648] mt-1.5 leading-relaxed">{settings.termsSummary}</p>
            </div>
            <div className="pt-4">
              <h2 className="text-base font-bold text-[#1E291F]">Privacy Policy</h2>
              <p className="text-sm text-[#475648] mt-1.5 leading-relaxed">{settings.privacySummary}</p>
            </div>
            <div className="pt-4">
              <h2 className="text-base font-bold text-[#1E291F]">Refund & Return Policy</h2>
              <p className="text-sm text-[#475648] mt-1.5 leading-relaxed">{settings.refundPolicySummary}</p>
            </div>
            <div className="pt-4">
              <h2 className="text-base font-bold text-[#1E291F]">Shipping Policy</h2>
              <p className="text-sm text-[#475648] mt-1.5 leading-relaxed">{settings.shippingPolicySummary}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
