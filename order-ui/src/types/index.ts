export type OrderStatus =
  | 'CREATED'
  | 'RESERVED'
  | 'PAID'
  | 'RELEASING_RESERVATION'
  | 'RETURNING_PAYMENT'
  | 'READY_TO_SHIP'
  | 'SHIPPING'
  | 'DELIVERED'
  | 'CANCELLED';

export type CancellationReasonCategory =
  | 'CHANGED_MIND'
  | 'FOUND_BETTER_PRICE'
  | 'ORDERED_BY_MISTAKE'
  | 'TAKING_TOO_LONG'
  | 'OTHER';

export const CANCELLATION_REASON_LABELS: Record<CancellationReasonCategory, string> = {
  CHANGED_MIND: 'Changed my mind',
  FOUND_BETTER_PRICE: 'Found a better price elsewhere',
  ORDERED_BY_MISTAKE: 'Ordered by mistake',
  TAKING_TOO_LONG: 'Taking too long to arrive',
  OTHER: 'Other',
};

export interface Order {
  id: string;
  customerName: string;
  productName: string;
  quantity: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  cancellationReasonCategory: CancellationReasonCategory | null;
  cancellationReasonDetail: string | null;
}

export interface OrderStatusMessage {
  orderId: string;
  status: OrderStatus;
  updatedAt: string;
}

export interface Product {
  name: string;
  price: number;
}
