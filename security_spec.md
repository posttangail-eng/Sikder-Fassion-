# Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied (`allow read, write: if false;`).
2. **Owner-Only Admin Access**: `isAdmin()` requires `request.auth != null`, `request.auth.token.email_verified == true`, and either `request.auth.token.email == 'bdraselsikder@gmail.com'` or an existing `/admins/$(request.auth.uid)` record.
3. **PII Isolation**: Customer orders (`/orders/{orderId}`) contain sensitive PII (`customerName`, `phone`, `address`). Neither anonymous users nor non-admin signed-in users may `get`, `list`, `create`, `update`, or `delete` orders.
4. **Catalog Integrity**: Products (`/products/{productId}`) are readable (`get`, `list`), while writes (`create`, `update`, `delete`) are restricted strictly to `isAdmin()` with validated types, bounded strings, and positive pricing.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/orders/SHW-1001` -> DENIED
2. Non-admin signed-in user (`attacker@gmail.com`) list on `/orders` -> DENIED
3. Unverified email admin spoof (`email: bdraselsikder@gmail.com`, `email_verified: false`) on `/orders` -> DENIED
4. Non-admin create on `/products/prod-1` -> DENIED
5. Admin create on `/products/prod-1` with oversized `id` (>128 chars) -> DENIED
6. Admin create on `/products/prod-1` with ghost field `isFeatured: true` -> DENIED
7. Admin create on `/products/prod-1` with negative `price: -100` -> DENIED
8. Admin update on `/products/prod-1` changing immutable `id` field -> DENIED
9. Admin update on `/products/prod-1` injecting non-string `name: 12345` -> DENIED
10. Client write to `/admins/attackerUid` -> DENIED
11. Client list on `/admins` -> DENIED
12. Client write to `/test/connection` -> DENIED
