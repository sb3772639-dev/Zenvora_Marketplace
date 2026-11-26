# Zenvora Marketplace Security Specification

## 1. Data Invariants

1. **Identity & Privilege Isolation**: No user may set or elevate their own `role` to `'admin'` or `'seller'` via `/users/{userId}` writes. Only the bootstrapped admin (`sb3772639@gmail.com` with `email_verified == true`) or existing `/admins/{uid}` members can approve sellers or grant admin privileges.
2. **PII Isolation**: Customer PII (`customers/{userId}` email, phone, address) and seller private verification documents (`sellers/{sellerId}`) are strictly readable only by the document owner or verified administrators (`isOwner(uid) || isAdmin()`).
3. **Seller Data Scoping**: A seller may only read and manage `products`, `product_variants`, `inventory`, `seller_orders`, `commissions`, `transactions`, `seller_balances`, and `payouts` where `sellerId == request.auth.uid`.
4. **Payment Integrity**: A client may never create an `order`, `seller_order`, or `payment` document pre-marked as `paymentStatus == 'paid'` or `verifiedOnServer == true`. Online gateway payments require verified server callback/IPN or admin confirmation.
5. **Immutable Financial Records**: `transactions` and `audit_logs` are append-only; no client update or delete is permitted.
6. **Temporal & Structural Integrity**: Document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), timestamps must equal `request.time`, and every write must pass strict `hasAll` / `hasOnly` / `affectedKeys().hasOnly()` validation.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Admin Escalation (`users/{uid}`)**: `{ "uid": "attacker", "displayName": "Attacker", "role": "admin", "isActive": true }` -> **MUST DENY**.
2. **Unverified Email Spoofing (`admins/{uid}`)**: Authenticated user with `email: "sb3772639@gmail.com"` and `email_verified: false` attempts admin write -> **MUST DENY**.
3. **Shadow Field Injection (`products/{id}`)**: Valid product fields plus `{ "shadowVerified": true }` -> **MUST DENY**.
4. **Cross-Seller Product Tampering (`products/{id}`)**: Seller B attempts to update Seller A's product price -> **MUST DENY**.
5. **Cross-Seller Order Snooping (`seller_orders/{id}`)**: Seller B attempts `get` or `list` on Seller A's `seller_order` -> **MUST DENY**.
6. **Client-Side Free Paid Order (`orders/{id}`)**: Customer attempts to create an order with `paymentStatus: "paid"` -> **MUST DENY**.
7. **Self-Approved Seller (`sellers/{uid}`)**: Applicant submits seller registration with `status: "approved"` -> **MUST DENY**.
8. **Commission Tampering (`seller_orders/{id}`)**: Seller attempts to update `commissionPkr: 0` and `netEarningsPkr: 999999` -> **MUST DENY**.
9. **PII Scraping (`customers/{otherUid}`)**: Signed-in user attempts `get` or `list` on another customer's profile -> **MUST DENY**.
10. **Ledger Deletion (`transactions/{id}`)**: Seller attempts `delete` or `update` on a commission debit transaction -> **MUST DENY**.
11. **Path Variable Poisoning (`products/{1500-char-id}`)**: Attempt to write a document ID > 128 chars or containing `$` / `.` -> **MUST DENY**.
12. **Client Timestamp Forgery (`orders/{id}`)**: Attempt to create an order with `createdAt` forged to a past date instead of `request.time` -> **MUST DENY**.
