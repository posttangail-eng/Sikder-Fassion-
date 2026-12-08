// Adversarial security specification test cases verified against firestore.rules
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated get on /orders/SHW-1001', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin list on /orders', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email spoof on /orders', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin create on /products/prod-1', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized document ID (>128 chars)', expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field injection on /products', expected: 'PERMISSION_DENIED' },
  { name: 'Negative price on /products', expected: 'PERMISSION_DENIED' },
  { name: 'Immutable id mutation on /products update', expected: 'PERMISSION_DENIED' },
  { name: 'Type poisoning (number for string name)', expected: 'PERMISSION_DENIED' },
  { name: 'Privilege escalation write to /admins', expected: 'PERMISSION_DENIED' },
  { name: 'Blanket list on /admins', expected: 'PERMISSION_DENIED' },
  { name: 'Write attempt on /test/connection', expected: 'PERMISSION_DENIED' },
] as const;
