export const MIN_PRODUCT_PRICE_PKR = 100;
export const MAX_PRODUCT_PRICE_PKR = 40000;

export function formatPkr(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `PKR ${rounded.toLocaleString('en-PK')}`;
}

export function computeDiscountPercent(pricePkr: number, discountPricePkr?: number): number {
  if (!discountPricePkr || discountPricePkr <= 0 || discountPricePkr >= pricePkr) {
    return 0;
  }
  return Math.round(((pricePkr - discountPricePkr) / pricePkr) * 100);
}

export function effectivePrice(pricePkr: number, discountPricePkr?: number): number {
  if (discountPricePkr && discountPricePkr > 0 && discountPricePkr < pricePkr) {
    return discountPricePkr;
  }
  return pricePkr;
}

export function safeUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'item';
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleDateString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-PK', { year: 'numeric', month: 'short', day: 'numeric' });
    }
  }
  return 'Recent';
}

export const PAKISTAN_CITIES = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Bahawalpur',
  'Abbottabad',
  'Sargodha',
] as const;

export function buildWhatsAppUrl(phone: string | undefined | null, message?: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length >= 10) {
    digits = `92${digits.slice(1)}`;
  }
  if (!digits) {
    digits = '923000000000';
  }
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

