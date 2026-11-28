import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { CATALOG_IMAGES } from '../assets/catalogImages';
import type { Banner, Category, Coupon, Product, Storefront } from '../types/marketplace';
import { db, handleFirestoreError, OperationType } from './firebase';

export const PRIMARY_SUPPORT_PHONE = '03181026110';
export const SECONDARY_SUPPORT_PHONE = '03173711436';

export const DEFAULT_PLATFORM_SETTINGS = {
  marketplaceName: 'Zenvora Marketplace',
  supportEmail: 'support@zenvora.pk',
  supportPhone: PRIMARY_SUPPORT_PHONE,
  currency: 'PKR' as const,
  defaultCommissionPercent: 10,
  flatShippingPkr: 250,
  freeShippingThresholdPkr: 5000,
  bykeaFeePkr: 300,
  indriveFeePkr: 350,
  yangoFeePkr: 350,
  codEnabled: true,
  sellerRegistrationOpen: true,
  requireProductApproval: false,
  jazzcashEnabled: true,
  easypaisaEnabled: true,
  termsSummary:
    'Zenvora Marketplace connects independent Pakistani sellers with nationwide buyers. Sellers remain responsible for product authenticity and timely dispatch, while Zenvora facilitates order tracking, 10% platform commission settlement, and dispute resolution.',
  privacySummary:
    'Customer phone numbers, delivery addresses, and order records are isolated per user and shared strictly with the fulfilling seller for courier dispatch.',
  refundPolicySummary:
    'Eligible unopened or defective items may be requested for return and refund within 7 days of delivery through your Order History dashboard.',
  shippingPolicySummary:
    'Standard nationwide delivery across Karachi, Lahore, Islamabad, and 100+ Pakistani cities takes 2-5 business days. Orders of PKR 5,000 or more qualify for free shipping.',
};

export const SEED_CATEGORIES: Category[] = [
  { id: 'cat_electronics', name: 'Electronics', slug: 'electronics', description: 'Audio, smartwatches, and everyday tech', isActive: true, sortOrder: 1 },
  { id: 'cat_fashion', name: 'Pakistani Fashion', slug: 'fashion', description: 'Stitched kurtas, shawls, and artisanal apparel', isActive: true, sortOrder: 2 },
  { id: 'cat_leather', name: 'Bags & Leather', slug: 'leather', description: 'Handcrafted satchels, wallets, and travel goods', isActive: true, sortOrder: 3 },
  { id: 'cat_home', name: 'Home & Kitchen', slug: 'home-kitchen', description: 'Coffee kettles, ceramics, and appliances', isActive: true, sortOrder: 4 },
  { id: 'cat_beauty', name: 'Beauty & Care', slug: 'beauty', description: 'Botanical serums, skincare, and grooming', isActive: true, sortOrder: 5 },
  { id: 'cat_computing', name: 'Computing', slug: 'computing', description: 'Mechanical keyboards, desk setups, and accessories', isActive: true, sortOrder: 6 },
];

export const SEED_STORES: Storefront[] = [
  {
    id: 'store_karachi_audio',
    sellerId: 'seed_seller_karachi',
    storeName: 'Karachi Sound & Tech',
    slug: 'karachi-sound-tech',
    description: 'Authorized distributor of studio headphones, smart wearables, and mechanical desk gear.',
    city: 'Karachi',
    rating: 4.9,
    totalSales: 412,
    status: 'approved',
  },
  {
    id: 'store_lahore_loom',
    sellerId: 'seed_seller_lahore',
    storeName: 'Lahore Loom & Craft',
    slug: 'lahore-loom-craft',
    description: 'Fine Egyptian cotton menswear, handloom wool shawls, and full-grain Sialkot leather goods.',
    city: 'Lahore',
    rating: 4.8,
    totalSales: 289,
    status: 'approved',
  },
  {
    id: 'store_islamabad_atelier',
    sellerId: 'seed_seller_islamabad',
    storeName: 'Margalla Living & Care',
    slug: 'margalla-living-care',
    description: 'Precision kitchen hardware and cold-pressed botanical skincare curated in Islamabad.',
    city: 'Islamabad',
    rating: 4.9,
    totalSales: 196,
    status: 'approved',
  },
];

export const SEED_PRODUCTS: Product[] = [
  {
    id: 'prod_anc_headphones',
    sellerId: 'seed_seller_karachi',
    storeName: 'Karachi Sound & Tech',
    name: 'Obsidian Studio ANC Wireless Headphones',
    description:
      'Active noise-canceling wireless over-ear headphones with 42-hour battery life, brushed aluminum hinges, USB-C fast charging, and low-latency multipoint Bluetooth 5.3.',
    sku: 'KST-ANC-401',
    categoryId: 'cat_electronics',
    categoryName: 'Electronics',
    brand: 'Auralis Audio',
    pricePkr: 24500,
    discountPricePkr: 18900,
    stock: 34,
    images: [CATALOG_IMAGES.headphones],
    sizes: ['Standard'],
    colors: ['Matte Obsidian', 'Brushed Silver'],
    rating: 4.9,
    reviewCount: 48,
    soldCount: 162,
    isFeatured: true,
    isFlashSale: true,
    isActive: true,
    approvalStatus: 'approved',
  },
  {
    id: 'prod_titanium_watch',
    sellerId: 'seed_seller_karachi',
    storeName: 'Karachi Sound & Tech',
    name: 'Apex Titanium Series Smartwatch',
    description:
      'AMOLED Always-On sapphire display housed in grade-2 brushed titanium with 24/7 heart rate, sleep tracking, GPS workout telemetry, and breathable woven nylon band.',
    sku: 'KST-WTCH-209',
    categoryId: 'cat_electronics',
    categoryName: 'Electronics',
    brand: 'Apex Wearables',
    pricePkr: 32000,
    discountPricePkr: 26500,
    stock: 22,
    images: [CATALOG_IMAGES.smartwatch],
    sizes: ['41mm', '45mm'],
    colors: ['Titanium Charcoal', 'Graphite'],
    rating: 4.8,
    reviewCount: 31,
    soldCount: 118,
    isFeatured: true,
    isFlashSale: true,
    isActive: true,
    approvalStatus: 'approved',
  },
  {
    id: 'prod_ivory_kurta_set',
    sellerId: 'seed_seller_lahore',
    storeName: 'Lahore Loom & Craft',
    name: 'Embroidered Ivory Cotton Kurta & Wool Shawl',
    description:
      'Tailored 100% long-staple Pakistani cotton kurta featuring tonal threadwork along the collar and placket, paired with a soft textured camel-tone winter shawl.',
    sku: 'LLC-KRT-112',
    categoryId: 'cat_fashion',
    categoryName: 'Pakistani Fashion',
    brand: 'Lahore Loom',
    pricePkr: 9800,
    discountPricePkr: 7450,
    stock: 45,
    images: [CATALOG_IMAGES.kurta],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Ivory & Camel'],
    rating: 4.9,
    reviewCount: 64,
    soldCount: 245,
    isFeatured: true,
    isFlashSale: false,
    isActive: true,
    approvalStatus: 'approved',
  },
  {
    id: 'prod_cognac_satchel',
    sellerId: 'seed_seller_lahore',
    storeName: 'Lahore Loom & Craft',
    name: 'Full-Grain Cognac Leather Messenger Satchel',
    description:
      'Hand-stitched in Sialkot using vegetable-tanned full-grain cowhide leather, solid antique brass buckles, padded 15-inch laptop sleeve, and adjustable shoulder strap.',
    sku: 'LLC-BAG-305',
    categoryId: 'cat_leather',
    categoryName: 'Bags & Leather',
    brand: 'Atherton Craft',
    pricePkr: 19500,
    discountPricePkr: 15800,
    stock: 16,
    images: [CATALOG_IMAGES.satchel],
    sizes: ['15-inch Laptop'],
    colors: ['Cognac Tan', 'Espresso Brown'],
    rating: 4.9,
    reviewCount: 29,
    soldCount: 94,
    isFeatured: true,
    isFlashSale: true,
    isActive: true,
    approvalStatus: 'approved',
  },
  {
    id: 'prod_gooseneck_kettle',
    sellerId: 'seed_seller_islamabad',
    storeName: 'Margalla Living & Care',
    name: 'Precision Variable-Temp Gooseneck Kettle',
    description:
      '1200W quick-boil stainless steel pour-over electric kettle with PID degree-accurate temperature hold dial and ergonomic counterbalanced handle.',
    sku: 'MLC-KTL-510',
    categoryId: 'cat_home',
    categoryName: 'Home & Kitchen',
    brand: 'Stamlin Home',
    pricePkr: 14800,
    discountPricePkr: 11900,
    stock: 28,
    images: [CATALOG_IMAGES.kettle],
    sizes: ['0.9 Liter'],
    colors: ['Warm Stone Grey', 'Matte Black'],
    rating: 4.8,
    reviewCount: 22,
    soldCount: 83,
    isFeatured: true,
    isFlashSale: false,
    isActive: true,
    approvalStatus: 'approved',
  },
  {
    id: 'prod_botanica_serum',
    sellerId: 'seed_seller_islamabad',
    storeName: 'Margalla Living & Care',
    name: 'Botanica Vitamin C Renew Serum & Cream Duo',
    description:
      'Dermatologist-tested cold-pressed botanical Vitamin C + hyaluronic acid serum paired with a ceramide barrier moisture cream for daily hydration.',
    sku: 'MLC-SKN-088',
    categoryId: 'cat_beauty',
    categoryName: 'Beauty & Care',
    brand: 'Botanica Pure',
    pricePkr: 5400,
    discountPricePkr: 4200,
    stock: 60,
    images: [CATALOG_IMAGES.serum],
    sizes: ['30ml + 50g Duo'],
    colors: ['Natural'],
    rating: 4.7,
    reviewCount: 53,
    soldCount: 310,
    isFeatured: true,
    isFlashSale: true,
    isActive: true,
    approvalStatus: 'approved',
  },
  {
    id: 'prod_mech_keyboard',
    sellerId: 'seed_seller_karachi',
    storeName: 'Karachi Sound & Tech',
    name: 'Zenvora 65% Hot-Swap Mechanical Keyboard',
    description:
      'Tri-mode wireless (2.4GHz, Bluetooth 5.0, USB-C) compact 65% mechanical keyboard with PBT double-shot keycaps, gasket mount acoustics, and warm tactile switches.',
    sku: 'KST-KBD-650',
    categoryId: 'cat_computing',
    categoryName: 'Computing',
    brand: 'KeyForge',
    pricePkr: 16500,
    discountPricePkr: 13400,
    stock: 19,
    images: [CATALOG_IMAGES.keyboard],
    sizes: ['65% Compact'],
    colors: ['Chalk & Burnt Orange'],
    rating: 4.9,
    reviewCount: 37,
    soldCount: 141,
    isFeatured: true,
    isFlashSale: false,
    isActive: true,
    approvalStatus: 'approved',
  },
  {
    id: 'prod_travel_sleeve',
    sellerId: 'seed_seller_lahore',
    storeName: 'Lahore Loom & Craft',
    name: 'Minimalist Leather Tech Organizer & Folio',
    description:
      'Slim vegetable-tanned leather laptop folio and cable organizer crafted for daily commute across Lahore, Karachi, and Islamabad.',
    sku: 'LLC-ACC-214',
    categoryId: 'cat_leather',
    categoryName: 'Bags & Leather',
    brand: 'Atherton Craft',
    pricePkr: 6800,
    discountPricePkr: 5200,
    stock: 38,
    images: [CATALOG_IMAGES.folio],
    sizes: ['14-inch', '16-inch'],
    colors: ['Natural Saddle', 'Cognac'],
    rating: 4.7,
    reviewCount: 18,
    soldCount: 72,
    isFeatured: false,
    isFlashSale: false,
    isActive: true,
    approvalStatus: 'approved',
  },
];

export const SEED_BANNERS: Banner[] = [
  {
    id: 'banner_main_1',
    title: 'Curated Pakistani Commerce, Delivered Nationwide',
    subtitle:
      'Verified local brands and electronics with transparent PKR pricing, Bykea, InDrive, Yango, and Cash on Delivery.',
    ctaLabel: 'Browse Marketplace',
    ctaCategory: 'all',
    imageUrl: CATALOG_IMAGES.hero,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'banner_main_2',
    title: 'Studio Audio, Smartwatches & Mechanical Gear',
    subtitle:
      'Flagship ANC headphones, titanium wearables, and hot-swap keyboards dispatched directly from verified Karachi tech stores.',
    ctaLabel: 'Shop Electronics',
    ctaCategory: 'cat_electronics',
    imageUrl: CATALOG_IMAGES.heroElectronics,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'banner_main_3',
    title: 'Tailored Pakistani Cotton & Sialkot Leather',
    subtitle:
      'Long-staple embroidered kurtas, camel wool shawls, and hand-stitched full-grain leather satchels crafted in Lahore and Sialkot.',
    ctaLabel: 'Explore Fashion',
    ctaCategory: 'cat_fashion',
    imageUrl: CATALOG_IMAGES.heroFashion,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'banner_main_4',
    title: 'Modern Living & Cold-Pressed Botanical Care',
    subtitle:
      'Precision variable-temp kitchenware and dermatologist-tested skincare curated in Islamabad with 7-day return protection.',
    ctaLabel: 'Shop Home & Care',
    ctaCategory: 'cat_home',
    imageUrl: CATALOG_IMAGES.heroLifestyle,
    isActive: true,
    sortOrder: 4,
  },
];

export const SEED_COUPONS: Coupon[] = [];

export async function seedDevelopmentMarketplace(adminUid: string): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  for (const cat of SEED_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      isActive: cat.isActive,
      sortOrder: cat.sortOrder,
      createdAt: now,
    });
  }

  for (const store of SEED_STORES) {
    batch.set(doc(db, 'stores', store.id), {
      sellerId: store.sellerId,
      storeName: store.storeName,
      slug: store.slug,
      description: store.description,
      city: store.city,
      rating: store.rating,
      totalSales: store.totalSales,
      status: 'approved',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'seller_balances', store.sellerId), {
      sellerId: store.sellerId,
      pendingBalancePkr: 0,
      availableBalancePkr: 0,
      totalEarnedPkr: 0,
      totalCommissionPaidPkr: 0,
      totalWithdrawnPkr: 0,
      updatedAt: now,
    });
  }

  for (const prod of SEED_PRODUCTS) {
    const { id: prodId, ...rest } = prod;
    batch.set(doc(db, 'products', prodId), {
      ...rest,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'inventory', prodId), {
      productId: prodId,
      sellerId: prod.sellerId,
      stock: prod.stock,
      reserved: 0,
      lowStockThreshold: 5,
      updatedAt: now,
    });
  }

  for (const banner of SEED_BANNERS) {
    const { id: bannerId, ...rest } = banner;
    batch.set(doc(db, 'banners', bannerId), {
      ...rest,
      createdAt: now,
    });
  }

  batch.delete(doc(db, 'coupons', 'coupon_zenvora10'));
  batch.delete(doc(db, 'coupons', 'coupon_welcome500'));

  batch.set(doc(db, 'reviews', 'rev_seed_1'), {
    productId: 'prod_anc_headphones',
    sellerId: 'seed_seller_karachi',
    customerId: adminUid,
    customerName: 'Hamza Tariq (Lahore)',
    rating: 5,
    title: 'Studio-grade sound & quick TCS delivery',
    comment: 'Battery lasts all week and active noise cancellation works great on flights and office commutes.',
    status: 'published',
    createdAt: now,
  });

  batch.set(doc(db, 'reviews', 'rev_seed_2'), {
    productId: 'prod_ivory_kurta_set',
    sellerId: 'seed_seller_lahore',
    customerId: adminUid,
    customerName: 'Usman Siddiqui (Islamabad)',
    rating: 5,
    title: 'Immaculate fabric and shawl stitching',
    comment: 'Egyptian cotton weave feels breathable and the camel wool shawl completes the winter set.',
    status: 'published',
    createdAt: now,
  });

  batch.set(doc(db, 'platform_settings', 'global'), {
    ...DEFAULT_PLATFORM_SETTINGS,
    updatedAt: now,
  });

  batch.set(doc(db, 'audit_logs', `log_seed_${Date.now()}`), {
    actorId: adminUid,
    actorEmail: 'admin',
    action: 'SEED_DEVELOPMENT_CATALOG',
    targetType: 'marketplace',
    targetId: 'global',
    details: 'Initialized development categories, verified stores, products, reviews, banners, and platform settings.',
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedDevelopmentMarketplace');
  }
}
