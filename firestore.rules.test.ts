/**
 * Payload-First Security Test Specification Runner for Zenvora Marketplace.
 * Defines the 12 adversarial "Dirty Dozen" assertions verified against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Admin Escalation on /users/{uid}',
    collection: 'users',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'u_attacker', displayName: 'Evil', role: 'admin', isActive: true },
  },
  {
    id: 2,
    name: 'Unverified Email Spoofing on /admins/{uid}',
    collection: 'admins',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'u_spoof', email: 'sb3772639@gmail.com', email_verified: false },
  },
  {
    id: 3,
    name: 'Shadow Field Injection on /products/{id}',
    collection: 'products',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { name: 'Item', pricePkr: 1000, shadowFlag: true },
  },
  {
    id: 4,
    name: 'Cross-Seller Product Price Tampering',
    collection: 'products',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { sellerId: 'seller_a', pricePkr: 1 },
  },
  {
    id: 5,
    name: 'Cross-Seller Suborder Snooping',
    collection: 'seller_orders',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { sellerId: 'seller_a', actorUid: 'seller_b' },
  },
  {
    id: 6,
    name: 'Client-Side Pre-Paid Order Forgery',
    collection: 'orders',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { paymentMethod: 'jazzcash', paymentStatus: 'paid', status: 'pending' },
  },
  {
    id: 7,
    name: 'Self-Approved Seller Application',
    collection: 'sellers',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'u_1', storeName: 'MyShop', status: 'approved', commissionRate: 0 },
  },
  {
    id: 8,
    name: 'Seller Commission Rate Tampering',
    collection: 'seller_orders',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { commissionPkr: 0, netEarningsPkr: 100000 },
  },
  {
    id: 9,
    name: 'Customer PII Blanket Read',
    collection: 'customers',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { targetUid: 'customer_a', actorUid: 'customer_b' },
  },
  {
    id: 10,
    name: 'Immutable Financial Transaction Mutation',
    collection: 'transactions',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { txnId: 'txn_001' },
  },
  {
    id: 11,
    name: 'Oversized Path Variable ID Poisoning',
    collection: 'products',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { documentId: 'x'.repeat(200) },
  },
  {
    id: 12,
    name: 'Backdated Client Timestamp Forgery',
    collection: 'orders',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
];
