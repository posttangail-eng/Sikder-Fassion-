export interface CartItem {
  productId: string;
  size: string;
  quantity: number;
}

export interface StoredOrderItem {
  productId: string;
  name: string;
  colorName: string;
  size: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderReceipt {
  orderId: string;
  createdAt: string;
  customerName: string;
  phone: string;
  customerEmail: string;
  address: string;
  deliveryZone: 'dhaka' | 'outside';
  note: string;
  items: StoredOrderItem[];
  subtotal: number;
  deliveryFee: number;
  advancePaid: number;
  dueOnDelivery: number;
  total: number;
  bkashSenderNumber: string;
  bkashTrxId: string;
  paymentMethod: 'BKASH_ADVANCE_COD' | 'COD';
  emailStatus: string;
  emailRecipient: string;
}

export interface EmailDeliveryResult {
  status: 'sent' | 'relay_pending' | 'stored_only';
  method: string;
  detail: string;
}

export type SellerAuthMode = 'env_passcode' | 'claimed' | 'unclaimed';
