/** API shapes (camelCase, as returned by the Worker). */
export interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;
  quantity: number;
  description: string;
  category: string;
  images: string[];
  isActive: boolean;
  wholesalePrice: number | null;
  wholesaleQty: number | null;
  weightGram?: number;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  nameSnapshot: string;
  priceSnapshot: number;
  quantity: number;
  imageSnapshot: string;
}

export interface OrderEvent {
  type: string;
  note: string | null;
  createdAt: string;
}

export interface Order {
  code: string;
  status: string;
  itemsTotal: number;
  shippingFee: number;
  total: number;
  depositAmount: number;
  remainingAmount: number;
  paymentMethod: 'COD' | 'BANK_TRANSFER';
  depositChannel: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  note: string | null;
  payerName: string | null;
  depositApprovedAt: string | null;
  makingStartedAt: string | null;
  shippedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  expired?: boolean;
  items?: OrderItem[];
  events?: OrderEvent[];
  cancelReason?: string | null;
}

export const STATUS_LABEL: Record<string, string> = {
  CHO_COC: 'Chờ chuyển khoản',
  CHO_DUYET_COC: 'Đang chờ hệ thống xác nhận',
  DA_COC: 'Đã xác nhận cọc',
  CHO_XAC_NHAN_GIAO_DICH: 'Chờ chuyển khoản',
  CHO_DUYET_GIAO_DICH: 'Đang chờ hệ thống xác nhận',
  DA_XAC_NHAN_GIAO_DICH: 'Đã xác nhận giao dịch',
  DANG_LAM_HANG: 'Đang làm hàng',
  DANG_GIAO: 'Đang giao',
  HOAN_TAT: 'Hoàn tất',
  HUY: 'Đã huỷ',
};
