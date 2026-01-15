// Logic giá sỉ/lẻ cho giỏ hàng.
//
// Ưu tiên 1: Giá sỉ theo từng sản phẩm (wholesalePrice + wholesaleQty).
// Ưu tiên 2: Nếu sản phẩm chưa khai báo giá sỉ riêng, dùng cấu hình mặc định:
//  - DEFAULT_WHOLESALE_QTY: số lượng từ bao nhiêu cái trở lên thì coi là sỉ (mặc định: 30)
//  - DEFAULT_WHOLESALE_DISCOUNT: giảm bao nhiêu (VND) trên một sản phẩm khi đạt đủ số lượng (mặc định: 10.000đ)
//
// Bạn có thể chỉnh 2 hằng số bên dưới cho phù hợp với shop.

export const DEFAULT_WHOLESALE_QTY = 30;
export const DEFAULT_WHOLESALE_DISCOUNT = 10000;

export function getUnitPrice(
  basePrice: number,
  qty: number,
  wholesalePrice?: number | null,
  wholesaleQty?: number | null
) {
  // Mode 1: sản phẩm có cấu hình giá sỉ riêng
  if (wholesalePrice && wholesaleQty && qty >= wholesaleQty) {
    return wholesalePrice;
  }

  // Mode 2: fallback mặc định nếu chưa cấu hình mà vẫn mua số lượng lớn
  if (qty >= DEFAULT_WHOLESALE_QTY) {
    return Math.max(0, basePrice - DEFAULT_WHOLESALE_DISCOUNT);
  }

  return basePrice;
}

export function getLineTotal(
  basePrice: number,
  qty: number,
  wholesalePrice?: number | null,
  wholesaleQty?: number | null
) {
  return getUnitPrice(basePrice, qty, wholesalePrice, wholesaleQty) * qty;
}
