import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useMarketplace } from '../context/MarketplaceContext';
import { buildWhatsAppUrl } from '../lib/formatters';
import { PRIMARY_SUPPORT_PHONE, SECONDARY_SUPPORT_PHONE } from '../lib/seedData';
import type { AppView } from '../types/marketplace';
import type {
  FontAutomationConfig,
  FontMotionMode,
  FontPreset,
  FontScaleMode,
} from '../lib/fontAutomation';
import { ZenvoraLogo } from './ZenvoraLogo';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  fontConfig: FontAutomationConfig;
  onFontConfigChange: (next: FontAutomationConfig) => void;
}

export function Footer({ onNavigate, fontConfig, onFontConfigChange }: FooterProps) {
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
    <footer className="bg-[#263627] text-[#E8DFC5] border-t border-[#3B523C] mt-16">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="mb-3.5">
            <ZenvoraLogo
              variant="dark"
              size="md"
              label={settings.marketplaceName === 'Zenvora Marketplace' ? 'ZENVORA' : settings.marketplaceName}
            />
          </div>
          <p className="text-sm text-[#CBD5C0] leading-relaxed mb-4">
            Pakistan's multi-vendor marketplace connecting trusted local brands and nationwide shoppers with transparent PKR pricing.
          </p>
          <div className="text-xs text-[#CBD5C0] space-y-1.5 border-t border-[#3B523C] pt-3">
            <div>
              Support: <span className="text-[#FFF3D5]">{settings.supportEmail}</span>
            </div>
            <div>
              Helpline / WhatsApp:{' '}
              <a
                href={`tel:${PRIMARY_SUPPORT_PHONE}`}
                className="text-[#FFF3D5] hover:text-white tabular-nums"
              >
                {PRIMARY_SUPPORT_PHONE}
              </a>
              {' · '}
              <a
                href={buildWhatsAppUrl(PRIMARY_SUPPORT_PHONE, `Assalam-o-Alaikum! I need help with ${settings.marketplaceName}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#25D366] hover:underline font-medium"
              >
                WhatsApp
              </a>
            </div>
            <div>
              Helpline 2:{' '}
              <a
                href={`tel:${SECONDARY_SUPPORT_PHONE}`}
                className="text-[#FFF3D5] hover:text-white tabular-nums"
              >
                {SECONDARY_SUPPORT_PHONE}
              </a>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#FFF3D5] mb-3.5">Customer Care</h4>
          <ul className="space-y-2.5 text-sm text-[#CBD5C0]">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                Browse Marketplace
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                Track Orders & Returns
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('faq')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                Help & FAQ
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                Contact Support
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#FFF3D5] mb-3.5">Marketplace & Policies</h4>
          <ul className="space-y-2.5 text-sm text-[#CBD5C0]">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('seller-register')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                Sell on Zenvora
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                About Zenvora
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('policies')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                Terms & Privacy Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('policies')}
                className="hover:text-[#FFF3D5] transition-colors"
              >
                Shipping & Refund Policy
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#FFF3D5] mb-3.5">Weekly Deals Newsletter</h4>
          <p className="text-sm text-[#CBD5C0] mb-3 leading-relaxed">
            Receive verified flash deal alerts and seasonal coupon codes in your inbox.
          </p>
          <form onSubmit={handleNewsletter} className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#1E2B1F] border border-[#3B523C] text-sm text-[#FFF3D5] placeholder:text-[#8FA090] focus:outline-none focus:border-[#FFF3D5]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#4D694E] text-[#FFF3D5] text-sm font-semibold hover:bg-[#5E7E5F] disabled:opacity-60 transition-colors shrink-0"
            >
              {submitting ? 'Joining...' : 'Join'}
            </button>
          </form>
          {status && (
            <p className={`mt-2 text-xs ${status.type === 'ok' ? 'text-emerald-300' : 'text-red-300'}`}>
              {status.msg}
            </p>
          )}
          <div className="mt-4 pt-3 border-t border-[#3B523C] text-xs text-[#CBD5C0]">
            Payments: Cash on Delivery · JazzCash · Easypaisa
          </div>
        </div>
      </div>

      <div className="border-t border-[#3B523C] py-4 px-4 sm:px-6 text-xs text-[#A8B8A9] max-w-[1360px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
        <span>© {new Date().getFullYear()} {settings.marketplaceName}. All rights reserved.</span>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="inline-flex items-center gap-2">
            <label htmlFor="zenvora-font-preset" className="text-[#CBD5C0]">
              Font Style:
            </label>
            <select
              id="zenvora-font-preset"
              value={fontConfig.preset}
              onChange={(e) =>
                onFontConfigChange({ ...fontConfig, preset: e.target.value as FontPreset })
              }
              className="px-2.5 py-1 rounded-md bg-[#1E2B1F] border border-[#3B523C] text-xs text-[#FFF3D5] focus:outline-none focus:border-[#FFF3D5]"
            >
              <option value="auto">Auto (Smart Context)</option>
              <option value="editorial">Editorial Serif</option>
              <option value="modern">Modern Sans</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-2">
            <label htmlFor="zenvora-font-scale" className="text-[#CBD5C0]">
              Scale:
            </label>
            <select
              id="zenvora-font-scale"
              value={fontConfig.scale}
              onChange={(e) =>
                onFontConfigChange({ ...fontConfig, scale: e.target.value as FontScaleMode })
              }
              className="px-2.5 py-1 rounded-md bg-[#1E2B1F] border border-[#3B523C] text-xs text-[#FFF3D5] focus:outline-none focus:border-[#FFF3D5]"
            >
              <option value="auto">Auto Fit</option>
              <option value="compact">Compact</option>
              <option value="large">Large</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-2">
            <label htmlFor="zenvora-font-motion" className="text-[#CBD5C0]">
              Motion:
            </label>
            <select
              id="zenvora-font-motion"
              value={fontConfig.motion}
              onChange={(e) =>
                onFontConfigChange({ ...fontConfig, motion: e.target.value as FontMotionMode })
              }
              className="px-2.5 py-1 rounded-md bg-[#1E2B1F] border border-[#3B523C] text-xs text-[#FFF3D5] focus:outline-none focus:border-[#FFF3D5]"
            >
              <option value="glide">Glide In (Auto)</option>
              <option value="subtle">Subtle</option>
              <option value="off">Off</option>
            </select>
          </div>

          <span className="hidden sm:inline text-[#CBD5C0]">
            Currency: PKR · Nationwide Delivery
          </span>
        </div>
      </div>
    </footer>
  );
}
