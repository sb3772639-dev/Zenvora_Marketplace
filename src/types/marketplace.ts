export type UserRole = 'customer' | 'seller' | 'admin';
export type SellerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';
export type PaymentMethod = 'cod' | 'jazzcash' | 'easypaisa';
export type PaymentStatus = 'pending' | 'awaiting_verification' | 'paid' | 'failed' | 'refunded';

export const FIELD_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  COUPON_PATTERN: /^[A-Z0-9_-]+$/,
  NAME_MAX: 100,
  PRODUCT_NAME_MAX: 140,
  DESCRIPTION_MAX: 2400,
  STORE_DESC_MAX: 600,
  ADDRESS_MAX: 300,
  PHONE_MAX: 24,
  SKU_MAX: 64,
} as const;

export interface UserAccount {
  uid: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  city: string;
  address: string;
  postalCode: string;
}

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  city?: string;
  address?: string;
  postalCode?: string;
  savedAddresses?: SavedAddress[];
  updatedAt?: unknown;
}

export interface SellerApplication {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  storeName: string;
  storeDescription: string;
  businessAddress: string;
  verificationDocRef: string;
  status: SellerStatus;
  commissionRate: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Storefront {
  id: string;
  sellerId: string;
  storeName: string;
  slug: string;
  description: string;
  city?: string;
  logoUrl?: string;
  bannerUrl?: string;
  rating?: number;
  totalSales?: number;
  status: SellerStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
}

export interface Product {
  id: string;
  sellerId: string;
  storeName: string;
  name: string;
  description: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  brand: string;
  pricePkr: number;
  discountPricePkr?: number;
  stock: number;
  images: string[];
  sizes?: string[];
  colors?: string[];
  rating?: number;
  reviewCount?: number;
  soldCount?: number;
  isFeatured?: boolean;
  isFlashSale?: boolean;
  isActive: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  sellerId: string;
  storeName: string;
  name: string;
  sku: string;
  image: string;
  unitPricePkr: number;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  maxStock: number;
}

export interface OrderItemSnapshot {
  productId: string;
  productName: string;
  sku: string;
  variantLabel: string;
  quantity: number;
  unitPricePkr: number;
  lineTotalPkr: number;
}

export type DeliveryMethod = 'standard' | 'bykea' | 'indrive' | 'yango';

export interface DeliveryLocation {
  city: string;
  area: string;
  address: string;
  postalCode: string;
  phone: string;
  instructions: string;
  latitude?: number;
  longitude?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingCity: string;
  shippingAddress: string;
  postalCode?: string;
  deliveryMethod?: DeliveryMethod;
  deliveryLabel?: string;
  deliveryPin?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string;
  subtotalPkr: number;
  shippingPkr: number;
  discountPkr: number;
  couponCode?: string;
  orderNote?: string;
  totalPkr: number;
  status: OrderStatus;
  sellerIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SellerOrder {
  id: string;
  parentOrderId: string;
  orderNumber: string;
  sellerId: string;
  storeName: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  shippingCity: string;
  shippingAddress: string;
  items: OrderItemSnapshot[];
  subtotalPkr: number;
  commissionRate: number;
  commissionPkr: number;
  netEarningsPkr: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  deliveryMethod?: DeliveryMethod;
  deliveryFeePkr?: number;
  deliveryPin?: string;
  trackingNumber?: string;
  courier?: string;
  riderName?: string;
  riderPhone?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommissionRecord {
  id: string;
  orderId: string;
  sellerOrderId: string;
  sellerId: string;
  grossAmountPkr: number;
  ratePercent: number;
  commissionAmountPkr: number;
  sellerNetPkr: number;
  status: 'pending' | 'available' | 'refunded';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SellerBalance {
  sellerId: string;
  pendingBalancePkr: number;
  availableBalancePkr: number;
  totalEarnedPkr: number;
  totalCommissionPaidPkr: number;
  totalWithdrawnPkr: number;
  updatedAt?: unknown;
}

export interface FinancialTransaction {
  id: string;
  sellerId: string;
  orderId?: string;
  sellerOrderId?: string;
  type: 'sale_credit' | 'commission_debit' | 'refund_debit' | 'payout_debit';
  amountPkr: number;
  note: string;
  createdAt?: unknown;
}

export interface PayoutRequest {
  id: string;
  sellerId: string;
  storeName: string;
  amountPkr: number;
  method: 'bank_transfer' | 'jazzcash' | 'easypaisa';
  accountTitle: string;
  accountNumber: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  sellerId: string;
  customerId: string;
  customerName: string;
  rating: number;
  title?: string;
  comment: string;
  status: 'published' | 'hidden';
  createdAt?: unknown;
}

export interface ProductQuestion {
  id: string;
  productId: string;
  productName: string;
  sellerId: string;
  customerId: string;
  customerName: string;
  question: string;
  answer?: string;
  status: 'open' | 'answered';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderPkr: number;
  maxDiscountPkr?: number;
  isActive: boolean;
  usageCount: number;
  createdAt?: unknown;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaCategory?: string;
  imageUrl?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'seller' | 'payout' | 'system';
  isRead: boolean;
  createdAt?: unknown;
}

export interface RefundRequest {
  id: string;
  orderId: string;
  sellerOrderId: string;
  customerId: string;
  sellerId: string;
  reason: string;
  amountPkr: number;
  status: 'requested' | 'approved' | 'rejected' | 'refunded';
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Dispute {
  id: string;
  orderId: string;
  sellerOrderId?: string;
  customerId: string;
  sellerId: string;
  subject: string;
  description: string;
  status: 'open' | 'under_review' | 'resolved' | 'closed';
  resolution?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: string;
  createdAt?: unknown;
}

export interface PlatformSettings {
  marketplaceName: string;
  supportEmail: string;
  supportPhone: string;
  currency: 'PKR';
  defaultCommissionPercent: number;
  flatShippingPkr: number;
  freeShippingThresholdPkr: number;
  bykeaFeePkr?: number;
  indriveFeePkr?: number;
  yangoFeePkr?: number;
  codEnabled: boolean;
  sellerRegistrationOpen: boolean;
  requireProductApproval: boolean;
  jazzcashEnabled: boolean;
  easypaisaEnabled: boolean;
  termsSummary: string;
  privacySummary: string;
  refundPolicySummary: string;
  shippingPolicySummary: string;
  updatedAt?: unknown;
}

export interface PaymentProviderStatus {
  cod: { configured: boolean; mode: string; label: string };
  jazzcash: { configured: boolean; env: string; missingVars: string[]; endpoint: string };
  easypaisa: { configured: boolean; env: string; missingVars: string[]; endpoint: string };
}

export type AppView =
  | 'home'
  | 'catalog'
  | 'product'
  | 'checkout'
  | 'account'
  | 'seller-register'
  | 'seller-dashboard'
  | 'admin'
  | 'about'
  | 'faq'
  | 'contact'
  | 'policies';
