import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
    if (typeof parsed.projectId === 'string' && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = parsed.projectId;
    }
  } catch {
    firebaseProjectId = '';
  }
}

const adminApp =
  firebaseProjectId !== ''
    ? getApps().length > 0
      ? getApp()
      : initializeApp({ projectId: firebaseProjectId })
    : null;

interface AuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

// Simple sliding-window in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

async function verifyFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!adminApp) {
    res.status(503).json({ error: 'Authentication service is not configured.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty authentication token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.authUser = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

function getPaymentProviderStatus() {
  const jcMissing: string[] = [];
  if (!process.env.JAZZCASH_MERCHANT_ID) jcMissing.push('JAZZCASH_MERCHANT_ID');
  if (!process.env.JAZZCASH_PASSWORD) jcMissing.push('JAZZCASH_PASSWORD');
  if (!process.env.JAZZCASH_INTEGRITY_SALT) jcMissing.push('JAZZCASH_INTEGRITY_SALT');

  const epMissing: string[] = [];
  if (!process.env.EASYPAISA_STORE_ID) epMissing.push('EASYPAISA_STORE_ID');
  if (!process.env.EASYPAISA_HASH_KEY) epMissing.push('EASYPAISA_HASH_KEY');

  return {
    cod: {
      configured: true,
      mode: 'live',
      label: 'Cash on Delivery (COD)',
    },
    jazzcash: {
      configured: jcMissing.length === 0,
      env: process.env.JAZZCASH_ENV === 'production' ? 'production' : 'sandbox',
      missingVars: jcMissing,
      endpoint:
        process.env.JAZZCASH_ENV === 'production'
          ? 'https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/'
          : 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/',
    },
    easypaisa: {
      configured: epMissing.length === 0,
      env: process.env.EASYPAISA_ENV === 'production' ? 'production' : 'sandbox',
      missingVars: epMissing,
      endpoint:
        process.env.EASYPAISA_ENV === 'production'
          ? 'https://easypay.easypaisa.com.pk/easypay/Index.jsf'
          : 'https://easypaystg.easypaisa.com.pk/easypay/Index.jsf',
    },
  };
}

function computeJazzCashHash(params: Record<string, string>, integritySalt: string): string {
  const sortedKeys = Object.keys(params)
    .filter((k) => k !== 'pp_SecureHash' && params[k] !== '')
    .sort();
  const payload = [integritySalt, ...sortedKeys.map((k) => params[k])].join('&');
  return crypto.createHmac('sha256', integritySalt).update(payload).digest('hex').toUpperCase();
}

function formatJazzCashTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', rateLimit(120, 60_000));
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: false }));

  // Serve uploaded seller product assets safely
  app.get('/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(safeName)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const targetPath = path.resolve(uploadsDir, safeName);
    if (!targetPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(targetPath);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zenvora-marketplace', timestamp: new Date().toISOString() });
  });

  app.get('/api/payments/config', (_req, res) => {
    res.json(getPaymentProviderStatus());
  });

  const PAKISTAN_CITY_ZONES: Record<
    string,
    {
      lat: number;
      lng: number;
      postalCode: string;
      defaultArea: string;
      areas: Array<{ name: string; postalCode: string; lat: number; lng: number }>;
    }
  > = {
    Karachi: {
      lat: 24.8607,
      lng: 67.0011,
      postalCode: '75500',
      defaultArea: 'Clifton / DHA',
      areas: [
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
    },
    Lahore: {
      lat: 31.5204,
      lng: 74.3587,
      postalCode: '54000',
      defaultArea: 'Gulberg III',
      areas: [
        { name: 'Gulberg III', postalCode: '54660', lat: 31.5102, lng: 74.3441 },
        { name: 'DHA Phase 5', postalCode: '54792', lat: 31.4666, lng: 74.4074 },
        { name: 'Model Town', postalCode: '54700', lat: 31.4839, lng: 74.3257 },
        { name: 'Johar Town', postalCode: '54782', lat: 31.4697, lng: 74.2728 },
      ],
    },
    Islamabad: {
      lat: 33.6844,
      lng: 73.0479,
      postalCode: '44000',
      defaultArea: 'F-7 / Blue Area',
      areas: [
        { name: 'Blue Area', postalCode: '44000', lat: 33.7077, lng: 73.0501 },
        { name: 'F-7 Markaz', postalCode: '44000', lat: 33.7215, lng: 73.0575 },
        { name: 'G-11 Markaz', postalCode: '44000', lat: 33.6685, lng: 72.9985 },
      ],
    },
    Rawalpindi: {
      lat: 33.5651,
      lng: 73.0169,
      postalCode: '46000',
      defaultArea: 'Saddar / Bahria Town',
      areas: [
        { name: 'Saddar', postalCode: '46000', lat: 33.5973, lng: 73.0518 },
        { name: 'Bahria Town Phase 7', postalCode: '46220', lat: 33.4947, lng: 73.0992 },
      ],
    },
  };

  function findClosestZoneCity(lat: number, lng: number): string {
    const cityCoords: Array<{ city: string; lat: number; lng: number }> = [
      { city: 'Karachi', lat: 24.8607, lng: 67.0011 },
      { city: 'Lahore', lat: 31.5204, lng: 74.3587 },
      { city: 'Islamabad', lat: 33.6844, lng: 73.0479 },
      { city: 'Rawalpindi', lat: 33.5651, lng: 73.0169 },
      { city: 'Faisalabad', lat: 31.4504, lng: 73.135 },
      { city: 'Multan', lat: 30.1575, lng: 71.5249 },
      { city: 'Peshawar', lat: 34.0151, lng: 71.5249 },
      { city: 'Quetta', lat: 30.1798, lng: 66.975 },
      { city: 'Hyderabad', lat: 25.396, lng: 68.3578 },
    ];
    let best = 'Karachi';
    let bestDist = Infinity;
    for (const entry of cityCoords) {
      const d = (entry.lat - lat) ** 2 + (entry.lng - lng) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = entry.city;
      }
    }
    return best;
  }

  function isPrivateOrLocalIp(ip: string): boolean {
    const clean = ip.replace(/^::ffff:/, '').trim();
    if (!clean || clean === '::1' || clean === '127.0.0.1' || clean === 'localhost') return true;
    if (clean.startsWith('10.') || clean.startsWith('192.168.') || clean.startsWith('fc') || clean.startsWith('fd')) {
      return true;
    }
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)) return true;
    return false;
  }

  app.get('/api/location/zones', (_req, res) => {
    res.json({ defaultCity: 'Karachi', zones: PAKISTAN_CITY_ZONES });
  });

  app.get('/api/location/detect', async (req, res) => {
    const forwarded = req.headers['x-forwarded-for'];
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip || '';

    const karachiDefault = PAKISTAN_CITY_ZONES.Karachi;
    let detected = {
      city: 'Karachi',
      area: karachiDefault.defaultArea,
      address: 'Shahrah-e-Faisal / Clifton, Karachi',
      postalCode: karachiDefault.postalCode,
      latitude: karachiDefault.lat,
      longitude: karachiDefault.lng,
      source: 'karachi-hub' as 'ip' | 'karachi-hub',
      areas: karachiDefault.areas,
    };

    if (rawIp && !isPrivateOrLocalIp(rawIp)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const geoRes = await fetch(`https://ipapi.co/${encodeURIComponent(rawIp)}/json/`, {
          signal: controller.signal,
          headers: { 'User-Agent': 'ZenvoraMarketplace/1.0' },
        });
        if (geoRes.ok) {
          const data = (await geoRes.json()) as {
            country_code?: string;
            city?: string;
            postal?: string;
            latitude?: number;
            longitude?: number;
          };
          if (data.country_code === 'PK' && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
            const matchedCity =
              Object.keys(PAKISTAN_CITY_ZONES).find(
                (c) => data.city && data.city.toLowerCase().includes(c.toLowerCase())
              ) || findClosestZoneCity(data.latitude, data.longitude);
            const zone = PAKISTAN_CITY_ZONES[matchedCity] || karachiDefault;
            detected = {
              city: matchedCity,
              area: zone.defaultArea,
              address: `${zone.defaultArea}, ${matchedCity}`,
              postalCode: data.postal || zone.postalCode,
              latitude: Number(data.latitude.toFixed(5)),
              longitude: Number(data.longitude.toFixed(5)),
              source: 'ip',
              areas: zone.areas,
            };
          }
        }
      } catch {
        // Cleanly fall back to Karachi default hub
      } finally {
        clearTimeout(timer);
      }
    }

    res.json(detected);
  });

  app.get('/api/location/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid lat and lon query parameters are required.' });
      return;
    }

    const roundedLat = Number(lat.toFixed(5));
    const roundedLng = Number(lon.toFixed(5));
    let city = findClosestZoneCity(roundedLat, roundedLng);
    let area = '';
    let address = '';
    let postalCode = PAKISTAN_CITY_ZONES[city]?.postalCode || '75500';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const osmRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${roundedLat}&lon=${roundedLng}`,
        {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'Accept-Language': 'en',
            'User-Agent': 'ZenvoraMarketplace/1.0 (https://zenvora.pk)',
          },
        }
      );
      if (osmRes.ok) {
        const data = (await osmRes.json()) as {
          display_name?: string;
          address?: {
            city?: string;
            town?: string;
            county?: string;
            suburb?: string;
            neighbourhood?: string;
            road?: string;
            postcode?: string;
          };
        };
        if (data.address) {
          const candidateCity = data.address.city || data.address.town || data.address.county || '';
          const knownCities = [
            'Karachi',
            'Lahore',
            'Islamabad',
            'Rawalpindi',
            'Faisalabad',
            'Multan',
            'Peshawar',
            'Quetta',
            'Hyderabad',
            'Sialkot',
            'Gujranwala',
          ];
          const matched = knownCities.find((c) =>
            candidateCity.toLowerCase().includes(c.toLowerCase())
          );
          if (matched) city = matched;
          area = data.address.suburb || data.address.neighbourhood || '';
          postalCode = data.address.postcode || postalCode;
          const parts = [
            data.address.road,
            data.address.suburb || data.address.neighbourhood,
            matched || candidateCity || city,
          ].filter(Boolean);
          address = parts.join(', ') || data.display_name || '';
        }
      }
    } catch {
      // Fallback to GPS coordinates with matched Pakistani city
    } finally {
      clearTimeout(timer);
    }

    if (!address) {
      address = `GPS Pin (${roundedLat}, ${roundedLng}), ${city}`;
    }

    res.json({
      city,
      area,
      address,
      postalCode,
      latitude: roundedLat,
      longitude: roundedLng,
      source: 'gps',
    });
  });

  // Server-side image upload adapter (PNG/JPEG/WebP up to 2MB)
  app.post('/api/upload', rateLimit(25, 60_000), verifyFirebaseAuth, (req: AuthedRequest, res) => {
    if (!req.authUser?.emailVerified) {
      res.status(403).json({ error: 'Verified email required to upload images.' });
      return;
    }
    const { dataUrl } = req.body as { dataUrl?: unknown };
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Expected base64 image dataUrl string.' });
      return;
    }
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, and WebP images are supported.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be between 1 byte and 2 MB.' });
      return;
    }
    const fileName = `zv_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const destPath = path.resolve(uploadsDir, fileName);
    if (!destPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    res.json({ url: `/uploads/${fileName}` });
  });

  // Server-side multi-vendor order & commission calculator
  app.post('/api/checkout/calculate', verifyFirebaseAuth, (req: AuthedRequest, res) => {
    const body = req.body as {
      items?: Array<{
        productId?: string;
        sellerId?: string;
        unitPricePkr?: number;
        quantity?: number;
      }>;
      commissionRatePercent?: number;
      deliveryMethod?: 'standard' | 'bykea' | 'indrive' | 'yango';
      flatShippingPkr?: number;
      freeShippingThresholdPkr?: number;
      bykeaFeePkr?: number;
      indriveFeePkr?: number;
      yangoFeePkr?: number;
      discountPkr?: number;
    };

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      res.status(400).json({ error: 'Valid cart items array (1-50 items) is required.' });
      return;
    }

    // Enforce strict 10% platform commission on every sale
    const commissionRate = 10;

    const deliveryMethod =
      body.deliveryMethod === 'bykea' ||
      body.deliveryMethod === 'indrive' ||
      body.deliveryMethod === 'yango' ||
      body.deliveryMethod === 'standard'
        ? body.deliveryMethod
        : 'standard';

    const flatShipping =
      typeof body.flatShippingPkr === 'number' && body.flatShippingPkr >= 0 && body.flatShippingPkr <= 10000
        ? Math.round(body.flatShippingPkr)
        : 250;

    const freeThreshold =
      typeof body.freeShippingThresholdPkr === 'number' && body.freeShippingThresholdPkr >= 0
        ? body.freeShippingThresholdPkr
        : 5000;

    const bykeaFee =
      typeof body.bykeaFeePkr === 'number' && body.bykeaFeePkr >= 0 && body.bykeaFeePkr <= 10000
        ? Math.round(body.bykeaFeePkr)
        : 300;
    const indriveFee =
      typeof body.indriveFeePkr === 'number' && body.indriveFeePkr >= 0 && body.indriveFeePkr <= 10000
        ? Math.round(body.indriveFeePkr)
        : 350;
    const yangoFee =
      typeof body.yangoFeePkr === 'number' && body.yangoFeePkr >= 0 && body.yangoFeePkr <= 10000
        ? Math.round(body.yangoFeePkr)
        : 350;

    const sellerBuckets = new Map<string, number>();
    let subtotalPkr = 0;

    for (const item of body.items) {
      if (
        typeof item.sellerId !== 'string' ||
        !item.sellerId ||
        typeof item.unitPricePkr !== 'number' ||
        item.unitPricePkr <= 0 ||
        typeof item.quantity !== 'number' ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99
      ) {
        res.status(400).json({ error: 'Invalid cart item pricing or quantity.' });
        return;
      }
      const lineTotal = Math.round(item.unitPricePkr * item.quantity);
      subtotalPkr += lineTotal;
      sellerBuckets.set(item.sellerId, (sellerBuckets.get(item.sellerId) ?? 0) + lineTotal);
    }

    const discountPkr =
      typeof body.discountPkr === 'number' && body.discountPkr >= 0
        ? Math.min(Math.round(body.discountPkr), subtotalPkr)
        : 0;

    const shippingPkr =
      deliveryMethod === 'bykea'
        ? bykeaFee
        : deliveryMethod === 'indrive'
        ? indriveFee
        : deliveryMethod === 'yango'
        ? yangoFee
        : subtotalPkr >= freeThreshold
        ? 0
        : flatShipping;

    const totalPkr = Math.max(0, subtotalPkr - discountPkr + shippingPkr);

    const sellerSplits = Array.from(sellerBuckets.entries()).map(([sellerId, sellerSubtotal]) => {
      const commissionPkr = Math.round((sellerSubtotal * commissionRate) / 100);
      const netEarningsPkr = sellerSubtotal - commissionPkr;
      return {
        sellerId,
        subtotalPkr: sellerSubtotal,
        commissionRate,
        commissionPkr,
        netEarningsPkr,
      };
    });

    res.json({
      subtotalPkr,
      discountPkr,
      shippingPkr,
      deliveryMethod,
      totalPkr,
      commissionRate,
      sellerSplits,
    });
  });

  // JazzCash Hosted Checkout Initiation (Sandbox/Production)
  app.post('/api/payments/jazzcash/initiate', rateLimit(25, 60_000), verifyFirebaseAuth, (req: AuthedRequest, res) => {
    const status = getPaymentProviderStatus().jazzcash;
    if (!status.configured) {
      res.status(503).json({
        configured: false,
        provider: 'jazzcash',
        error: 'JazzCash merchant credentials are not configured on the server.',
        missingVars: status.missingVars,
      });
      return;
    }

    const { orderId, orderNumber, amountPkr } = req.body as {
      orderId?: unknown;
      orderNumber?: unknown;
      amountPkr?: unknown;
    };

    if (
      typeof orderId !== 'string' ||
      !/^[a-zA-Z0-9_-]{3,128}$/.test(orderId) ||
      typeof orderNumber !== 'string' ||
      typeof amountPkr !== 'number' ||
      amountPkr <= 0
    ) {
      res.status(400).json({ error: 'Valid orderId, orderNumber, and positive amountPkr are required.' });
      return;
    }

    const now = new Date();
    const expiry = new Date(now.getTime() + 60 * 60 * 1000);
    const txnRefNo = `T${formatJazzCashTimestamp(now)}${crypto.randomInt(100, 999)}`;
    const appOrigin =
      process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

    const fields: Record<string, string> = {
      pp_Version: '1.1',
      pp_TxnType: 'MWALLET',
      pp_Language: 'EN',
      pp_MerchantID: process.env.JAZZCASH_MERCHANT_ID || '',
      pp_SubMerchantID: '',
      pp_Password: process.env.JAZZCASH_PASSWORD || '',
      pp_BankID: 'TBANK',
      pp_ProductID: 'RETL',
      pp_TxnRefNo: txnRefNo,
      pp_Amount: String(Math.round(amountPkr * 100)),
      pp_TxnCurrency: 'PKR',
      pp_TxnDateTime: formatJazzCashTimestamp(now),
      pp_BillReference: orderNumber.slice(0, 20),
      pp_Description: `Zenvora Order ${orderNumber}`.slice(0, 80),
      pp_TxnExpiryDateTime: formatJazzCashTimestamp(expiry),
      pp_ReturnURL: `${appOrigin}/api/payments/jazzcash/callback`,
      ppmpf_1: orderId,
      ppmpf_2: req.authUser?.uid || '',
    };

    fields.pp_SecureHash = computeJazzCashHash(
      fields,
      process.env.JAZZCASH_INTEGRITY_SALT || ''
    );

    res.json({
      configured: true,
      env: status.env,
      actionUrl: status.endpoint,
      txnRefNo,
      fields,
    });
  });

  // JazzCash Server-Side Callback Verification
  app.post('/api/payments/jazzcash/callback', (req, res) => {
    const salt = process.env.JAZZCASH_INTEGRITY_SALT;
    if (!salt) {
      res.status(503).json({ verified: false, error: 'JazzCash integrity salt not configured.' });
      return;
    }
    const payload = req.body as Record<string, string>;
    const receivedHash = typeof payload.pp_SecureHash === 'string' ? payload.pp_SecureHash.toUpperCase() : '';
    const computedHash = computeJazzCashHash(payload, salt);

    const isValidSignature =
      receivedHash.length === computedHash.length &&
      crypto.timingSafeEqual(Buffer.from(receivedHash), Buffer.from(computedHash));

    const isSuccess = isValidSignature && payload.pp_ResponseCode === '000';
    res.json({
      verified: isSuccess,
      signatureValid: isValidSignature,
      responseCode: payload.pp_ResponseCode || '',
      responseMessage: payload.pp_ResponseMessage || '',
      txnRefNo: payload.pp_TxnRefNo || '',
      orderId: payload.ppmpf_1 || '',
    });
  });

  // Easypaisa Hosted Checkout Initiation (Sandbox/Production)
  app.post('/api/payments/easypaisa/initiate', rateLimit(25, 60_000), verifyFirebaseAuth, (req: AuthedRequest, res) => {
    const status = getPaymentProviderStatus().easypaisa;
    if (!status.configured) {
      res.status(503).json({
        configured: false,
        provider: 'easypaisa',
        error: 'Easypaisa merchant credentials are not configured on the server.',
        missingVars: status.missingVars,
      });
      return;
    }

    const { orderId, orderNumber, amountPkr } = req.body as {
      orderId?: unknown;
      orderNumber?: unknown;
      amountPkr?: unknown;
    };

    if (
      typeof orderId !== 'string' ||
      !/^[a-zA-Z0-9_-]{3,128}$/.test(orderId) ||
      typeof orderNumber !== 'string' ||
      typeof amountPkr !== 'number' ||
      amountPkr <= 0
    ) {
      res.status(400).json({ error: 'Valid orderId, orderNumber, and positive amountPkr are required.' });
      return;
    }

    const storeId = process.env.EASYPAISA_STORE_ID || '';
    const hashKey = process.env.EASYPAISA_HASH_KEY || '';
    const appOrigin =
      process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const formattedAmount = amountPkr.toFixed(1);
    const expiryDate = formatJazzCashTimestamp(new Date(Date.now() + 60 * 60 * 1000));
    const postBackURL = `${appOrigin}/api/payments/easypaisa/callback`;

    const hashString = `amount=${formattedAmount}&autoRedirect=1&expiryDate=${expiryDate}&orderRefNum=${orderNumber}&postBackURL=${postBackURL}&storeId=${storeId}`;
    const cipher = crypto.createCipheriv(
      'aes-128-ecb',
      Buffer.from(hashKey.padEnd(16, '0').slice(0, 16), 'utf8'),
      null
    );
    const merchantHashedReq = Buffer.concat([cipher.update(hashString, 'utf8'), cipher.final()]).toString('base64');

    res.json({
      configured: true,
      env: status.env,
      actionUrl: status.endpoint,
      txnRefNo: orderNumber,
      fields: {
        storeId,
        amount: formattedAmount,
        postBackURL,
        orderRefNum: orderNumber,
        expiryDate,
        autoRedirect: '1',
        merchantHashedReq,
      },
    });
  });

  // Easypaisa IPN / Callback Handler
  app.post('/api/payments/easypaisa/callback', (req, res) => {
    const hashKey = process.env.EASYPAISA_HASH_KEY;
    if (!hashKey) {
      res.status(503).json({ verified: false, error: 'Easypaisa hash key not configured.' });
      return;
    }
    const body = req.body as Record<string, string>;
    res.json({
      verified: body.status === '0000' && Boolean(body.orderRefNumber),
      status: body.status || '',
      orderRefNumber: body.orderRefNumber || '',
      desc: body.desc || '',
    });
  });

  // Contact form server relay validation
  app.post('/api/contact', rateLimit(15, 60_000), (req, res) => {
    const { email, type, message } = req.body as {
      email?: unknown;
      type?: unknown;
      message?: unknown;
    };
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }
    if (type !== 'contact' && type !== 'newsletter') {
      res.status(400).json({ error: 'Invalid submission type.' });
      return;
    }
    if (type === 'contact' && (typeof message !== 'string' || message.trim().length < 5)) {
      res.status(400).json({ error: 'Please include a message (at least 5 characters).' });
      return;
    }
    res.json({ ok: true });
  });

  // SEO robots.txt and sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const pages = ['/', '/?view=catalog', '/?view=seller-register', '/?view=about', '/?view=faq', '/?view=contact'];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
      .map((p) => `  <url><loc>${baseUrl}${p.replace(/&/g, '&amp;')}</loc><changefreq>daily</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Zenvora Marketplace server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
