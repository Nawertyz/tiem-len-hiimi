
import { useState } from "react";
import { useCart } from "@/components/cart/CartContext";
import { Button } from "@/components/ui/Button";
import {
  getUnitPrice,
  DEFAULT_WHOLESALE_QTY,
  DEFAULT_WHOLESALE_DISCOUNT,
} from "@/lib/pricing";
import { formatVND } from "@/lib/money";

type ProductForCart = {
  id: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  quantity?: number | null;
  wholesalePrice?: number | null;
  wholesaleQty?: number | null;
};

export function AddToCart({ product }: { product: ProductForCart }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState<string | null>(null);

  const stock = typeof product.quantity === "number" ? product.quantity : undefined;

  const handleChange = (value: string) => {
    const n = Number(value);
    if (Number.isNaN(n) || n <= 0) {
      setQty(1);
    } else {
      if (stock !== undefined) {
        const clamped = Math.min(Math.max(1, n), Math.max(1, stock));
        setQty(clamped);
        if (n > stock) setErr(`Số lượng vượt tồn kho (còn ${stock}).`);
        else setErr(null);
      } else {
        setQty(n);
        setErr(null);
      }
    }
  };

  // 👉 Tính đơn giá theo số lượng hiện tại (áp dụng giá sỉ nếu đủ điều kiện)
  const unitPrice = getUnitPrice(
    product.price,
    qty,
    product.wholesalePrice,
    product.wholesaleQty
  );

  const hasCustomWholesale = !!product.wholesalePrice && !!product.wholesaleQty;
  const customWholesaleActive = hasCustomWholesale && qty >= (product.wholesaleQty as number);
  const defaultWholesaleActive = !hasCustomWholesale && qty >= DEFAULT_WHOLESALE_QTY;

  const outOfStock = stock !== undefined && stock <= 0;

  return (
  <div className="space-y-2">
    {/* ✅ Bỏ hiển thị Giá: ... / sản phẩm */}
    {/* ✅ Bỏ hiển thị Giá sỉ ... (vì đã hiển thị ở page.tsx) */}

    <div className="flex items-center gap-3">
      <div className="flex items-center rounded-full border px-3 py-2 gap-2">
        <button
          type="button"
          className="min-h-[44px] min-w-[44px] px-2"
          aria-label="Giảm số lượng"
          onClick={() => {
            setErr(null);
            setQty((q) => Math.max(1, q - 1));
          }}
        >
          -
        </button>

        <input
          type="number"
          min={1}
          value={qty}
          onChange={(e) => handleChange(e.target.value)}
          aria-label="Số lượng"
          inputMode="numeric"
          className="w-14 text-center text-sm bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-hiimi-200"
        />

        <button
          type="button"
          className="min-h-[44px] min-w-[44px] px-2"
          aria-label="Tăng số lượng"
          onClick={() => {
            if (stock !== undefined && qty >= stock) {
              setErr(`Số lượng vượt tồn kho (còn ${stock}).`);
              return;
            }
            setErr(null);
            setQty((q) => q + 1);
          }}
        >
          +
        </button>
      </div>

      <Button
        type="button"
        disabled={outOfStock}
        onClick={() => {
          if (stock !== undefined && qty > stock) {
            setErr(`Số lượng vượt tồn kho (còn ${stock}).`);
            return;
          }
          add(
            {
              productId: product.id,
              slug: product.slug,
              name: product.name,
              price: product.price,
              image: product.image,
              wholesalePrice: product.wholesalePrice ?? null,
              wholesaleQty: product.wholesaleQty ?? null,
              stock: stock,
            } as any,
            qty
          );
          setErr(null);
        }}
      >
        {outOfStock ? "Hết hàng" : "Thêm vào giỏ"}
      </Button>
    </div>

    {err ? <div className="text-xs text-red-600">{err}</div> : null}
  </div>
);

}
