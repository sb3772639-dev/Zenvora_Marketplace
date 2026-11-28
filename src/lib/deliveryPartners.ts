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

const PAKISTAN_CITY_COORDS: Array<{ city: string; lat: number; lng: number }> = [
  { city: 'Karachi', lat: 24.8607, lng: 67.0011 },
  { city: 'Lahore', lat: 31.5204, lng: 74.3587 },
  { city: 'Islamabad', lat: 33.6844, lng: 73.0479 },
  { city: 'Rawalpindi', lat: 33.5651, lng: 73.0169 },
  { city: 'Faisalabad', lat: 31.4504, lng: 73.135 },
  { city: 'Multan', lat: 30.1575, lng: 71.5249 },
  { city: 'Peshawar', lat: 34.0151, lng: 71.5249 },
  { city: 'Quetta', lat: 30.1798, lng: 66.975 },
  { city: 'Sialkot', lat: 32.4945, lng: 74.5229 },
  { city: 'Gujranwala', lat: 32.1877, lng: 74.1945 },
  { city: 'Hyderabad', lat: 25.396, lng: 68.3578 },
  { city: 'Bahawalpur', lat: 29.3544, lng: 71.6911 },
  { city: 'Abbottabad', lat: 34.1688, lng: 73.2215 },
  { city: 'Sargodha', lat: 32.0836, lng: 72.6711 },
];

export function findNearestPakistanCity(lat: number, lng: number): string {
  let bestCity = 'Karachi';
  let bestDist = Infinity;
  for (const entry of PAKISTAN_CITY_COORDS) {
    const dLat = entry.lat - lat;
    const dLng = entry.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      bestCity = entry.city;
    }
  }
  return bestCity;
}

export interface CityAreaPreset {
  name: string;
  postalCode: string;
  lat: number;
  lng: number;
}

export const PAKISTAN_CITY_AREAS: Record<string, CityAreaPreset[]> = {
  Karachi: [
    { name: 'DHA Phase 6', postalCode: '75500', lat: 24.7937, lng: 67.0645 },
    { name: 'Clifton Block 4', postalCode: '75600', lat: 24.8138, lng: 67.0299 },
    { name: 'Gulshan-e-Iqbal', postalCode: '75300', lat: 24.9204, lng: 67.0944 },
    { name: 'PECHS Block 6', postalCode: '75400', lat: 24.8673, lng: 67.0586 },
    { name: 'Bahadurabad', postalCode: '74800', lat: 24.8828, lng: 67.0672 },
    { name: 'North Nazimabad', postalCode: '74700', lat: 24.9372, lng: 67.0422 },
    { name: 'Saddar', postalCode: '74400', lat: 24.8532, lng: 67.0189 },
    { name: 'Gulistan-e-Johar', postalCode: '75290', lat: 24.918, lng: 67.1319 },
    { name: 'Malir Cantt', postalCode: '75070', lat: 24.9462, lng: 67.2063 },
  ],
  Lahore: [
    { name: 'Gulberg III', postalCode: '54660', lat: 31.5102, lng: 74.3441 },
    { name: 'DHA Phase 5', postalCode: '54792', lat: 31.4666, lng: 74.4074 },
    { name: 'Model Town', postalCode: '54700', lat: 31.4839, lng: 74.3257 },
    { name: 'Johar Town', postalCode: '54782', lat: 31.4697, lng: 74.2728 },
  ],
  Islamabad: [
    { name: 'Blue Area', postalCode: '44000', lat: 33.7077, lng: 73.0501 },
    { name: 'F-7 Markaz', postalCode: '44000', lat: 33.7215, lng: 73.0575 },
    { name: 'G-11 Markaz', postalCode: '44000', lat: 33.6685, lng: 72.9985 },
  ],
  Rawalpindi: [
    { name: 'Saddar', postalCode: '46000', lat: 33.5973, lng: 73.0518 },
    { name: 'Bahria Town Phase 7', postalCode: '46220', lat: 33.4947, lng: 73.0992 },
  ],
  Faisalabad: [
    { name: 'Peoples Colony', postalCode: '38000', lat: 31.4094, lng: 73.1095 },
    { name: 'D Ground', postalCode: '38000', lat: 31.4106, lng: 73.1128 },
  ],
  Multan: [
    { name: 'Cantt', postalCode: '60000', lat: 30.1864, lng: 71.4479 },
    { name: 'Model Town', postalCode: '60000', lat: 30.2219, lng: 71.4718 },
  ],
  Peshawar: [
    { name: 'Hayatabad', postalCode: '25000', lat: 33.9968, lng: 71.4418 },
    { name: 'University Town', postalCode: '25000', lat: 34.0012, lng: 71.5008 },
  ],
  Hyderabad: [
    { name: 'Latifabad', postalCode: '71000', lat: 25.3679, lng: 68.3484 },
    { name: 'Qasimabad', postalCode: '71100', lat: 25.3917, lng: 68.3292 },
  ],
  Quetta: [
    { name: 'Jinnah Road', postalCode: '87300', lat: 30.193, lng: 67.0112 },
    { name: 'Satellite Town', postalCode: '87300', lat: 30.1753, lng: 67.0372 },
  ],
};

export interface DetectedLocationResult {
  city: string;
  area: string;
  address: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  source: 'gps' | 'ip' | 'karachi-hub';
}

export async function detectBrowserLocation(): Promise<DetectedLocationResult> {
  // 1. Attempt hardware/browser GPS first with a snappy timeout so embedded iframes don't hang
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve(pos.coords),
          (err) => reject(err),
          { enableHighAccuracy: true, timeout: 3500, maximumAge: 60000 }
        );
      });

      const lat = Number(coords.latitude.toFixed(5));
      const lng = Number(coords.longitude.toFixed(5));

      try {
        const revRes = await fetch(`/api/location/reverse?lat=${lat}&lon=${lng}`);
        if (revRes.ok) {
          const revData = (await revRes.json()) as Partial<DetectedLocationResult>;
          if (revData.city && revData.address) {
            return {
              city: revData.city,
              area: revData.area || '',
              address: revData.address,
              postalCode: revData.postalCode || '',
              latitude: revData.latitude ?? lat,
              longitude: revData.longitude ?? lng,
              source: 'gps',
            };
          }
        }
      } catch {
        // Fall through to local nearest-city resolution
      }

      const fallbackCity = findNearestPakistanCity(lat, lng);
      return {
        city: fallbackCity,
        area: PAKISTAN_CITY_AREAS[fallbackCity]?.[0]?.name || '',
        address: `GPS Pin (${lat}, ${lng}), ${fallbackCity}`,
        postalCode: PAKISTAN_CITY_AREAS[fallbackCity]?.[0]?.postalCode || '75500',
        latitude: lat,
        longitude: lng,
        source: 'gps',
      };
    } catch {
      // Browser geolocation blocked/denied inside preview iframe or timed out -> seamless server fallback
    }
  }

  // 2. Seamless full-stack server fallback (IP geolocation / Karachi hub)
  try {
    const res = await fetch('/api/location/detect');
    if (res.ok) {
      const data = (await res.json()) as Partial<DetectedLocationResult>;
      return {
        city: data.city || 'Karachi',
        area: data.area || 'Clifton / DHA',
        address: data.address || 'Shahrah-e-Faisal / Clifton, Karachi',
        postalCode: data.postalCode || '75500',
        latitude: typeof data.latitude === 'number' ? data.latitude : 24.8607,
        longitude: typeof data.longitude === 'number' ? data.longitude : 67.0011,
        source: data.source === 'ip' ? 'ip' : 'karachi-hub',
      };
    }
  } catch {
    // Offline/network fallback
  }

  return {
    city: 'Karachi',
    area: 'Clifton / DHA',
    address: 'Shahrah-e-Faisal / Clifton, Karachi',
    postalCode: '75500',
    latitude: 24.8607,
    longitude: 67.0011,
    source: 'karachi-hub',
  };
}
