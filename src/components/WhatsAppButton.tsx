import { MessageCircle } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { buildWhatsAppUrl, effectivePrice, formatPkr } from '../lib/formatters';
import { PRIMARY_SUPPORT_PHONE } from '../lib/seedData';
import type { AppView, Product } from '../types/marketplace';

interface WhatsAppButtonProps {
  currentView: AppView;
  selectedProduct: Product | null;
}

export function WhatsAppButton({ currentView, selectedProduct }: WhatsAppButtonProps) {
  const { settings } = useMarketplace();
  const whatsappNumber =
    settings.supportPhone && settings.supportPhone !== '+92 300 0000000'
      ? settings.supportPhone
      : PRIMARY_SUPPORT_PHONE;

  const message =
    currentView === 'product' && selectedProduct
      ? `Assalam-o-Alaikum! I want to ask about "${selectedProduct.name}" (${formatPkr(
          effectivePrice(selectedProduct.pricePkr, selectedProduct.discountPricePkr)
        )}) from ${selectedProduct.storeName} on ${settings.marketplaceName}.`
      : `Assalam-o-Alaikum! I need support regarding ${settings.marketplaceName}.`;

  const href = buildWhatsAppUrl(whatsappNumber, message);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white font-semibold text-sm shadow-lg shadow-emerald-950/20 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
    >
      <MessageCircle className="w-5 h-5 fill-current" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
