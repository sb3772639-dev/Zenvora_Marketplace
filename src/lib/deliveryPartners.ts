import type { DeliveryMethod, Order, PlatformSettings, SellerOrder } from '../types/marketplace';
import { formatPkr } from './formatters';

export interface DeliveryOptionMeta {
  id: DeliveryMethod;
  name: string;
  courierLabel: string;
  eta: string;
  description: string;
}

export const DELIVERY_OPTIONS: DeliveryOptionMeta[] = [
  {
    id: 'bykea',
    name: 'Bykea Parcel Express',
    courierLabel: 'Bykea',
    eta: 'Same Day · 1–3 Hours',
    description: 'On-demand Bykea bike rider pickup & doorstep parcel drop.',
  },
  {
    id: 'indrive',
    name: 'InDrive Courier / Moto',
    courierLabel: 'InDrive Delivery',
    eta: 'Same Day · 1–2 Hours',
    description: 'Fast InDrive rider dispatch directly from store to customer.',
  },
  {
    id: 'yango',
    name: 'Yango Delivery Express',
    courierLabel: 'Yango Delivery',
    eta: 'Same Day · 1–2 Hours',
    description: 'Priority Yango parcel courier with live rider phone details.',
  },
  {
    id: 'standard',
    name: 'Standard Courier (TCS / Leopards / Trax)',
    courierLabel: 'TCS Express',
    eta: '2–4 Business Days',
    description: 'Nationwide intercity parcel delivery across 100+ Pakistani cities.',
  },
];

export const DISPATCH_COURIERS = [
  'Bykea',
  'InDrive Delivery',
  'Yango Delivery',
  'TCS Express',
  'Leopards Courier',
  'Trax',
  'M&P',
  'PostEx',
  'Pakistan Post',
];

export function getDeliveryOptionMeta(method?: DeliveryMethod): DeliveryOptionMeta {
  return DELIVERY_OPTIONS.find((opt) => opt.id === method) || DELIVERY_OPTIONS[3];
}

export function getDeliveryFeePkr(
  method: DeliveryMethod,
  subtotalPkr: number,
  settings: PlatformSettings
): number {
  if (subtotalPkr <= 0) return 0;
  if (method === 'bykea') return settings.bykeaFeePkr ?? 300;
  if (method === 'indrive') return settings.indriveFeePkr ?? 350;
  if (method === 'yango') return settings.yangoFeePkr ?? 350;
  return subtotalPkr >= settings.freeShippingThresholdPkr ? 0 : settings.flatShippingPkr;
}

export function generateDeliveryPin(): string {
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function generateTrackingRef(courierName: string): string {
  const prefix = courierName.toLowerCase().includes('bykea')
    ? 'BYK'
    : courierName.toLowerCase().includes('indrive')
    ? 'IND'
    : courierName.toLowerCase().includes('yango')
    ? 'YNG'
    : 'ZV';
  return `${prefix}-${Date.now().toString().slice(-6)}`;
}

export function buildRiderDispatchBrief(
  sub: Pick<
    SellerOrder,
    | 'orderNumber'
    | 'storeName'
    | 'customerName'
    | 'customerPhone'
    | 'shippingCity'
    | 'shippingAddress'
    | 'paymentMethod'
    | 'paymentStatus'
    | 'subtotalPkr'
    | 'deliveryFeePkr'
    | 'deliveryPin'
    | 'courier'
    | 'items'
  >,
  parentOrder?: Pick<Order, 'totalPkr' | 'shippingPkr' | 'deliveryLabel'>
): string {
  const codCollect =
    sub.paymentMethod === 'cod' && sub.paymentStatus !== 'paid'
      ? formatPkr(parentOrder?.totalPkr ?? sub.subtotalPkr + (sub.deliveryFeePkr ?? 0))
      : 'PREPAID (Collect PKR 0)';
  const itemSummary = sub.items.map((i) => `${i.quantity}x ${i.productName}`).join(', ');
  return [
    `ZENVORA PARCEL DISPATCH — #${sub.orderNumber}`,
    `Service: ${sub.courier || parentOrder?.deliveryLabel || 'Bykea / InDrive / Yango'}`,
    `Pickup Store: ${sub.storeName}`,
    `Drop-off Customer: ${sub.customerName}`,
    `Customer Phone: ${sub.customerPhone || 'See order'}`,
    `Drop-off Address: ${sub.shippingAddress}, ${sub.shippingCity}`,
    `Items: ${itemSummary}`,
    `COD Collect: ${codCollect}`,
    sub.deliveryPin ? `Customer Handoff PIN: ${sub.deliveryPin}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
