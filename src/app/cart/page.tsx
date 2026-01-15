"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/components/cart/CartContext";
import { formatVND, roundToThousand } from "@/lib/money";
import {
  getUnitPrice,
  getLineTotal,
  DEFAULT_WHOLESALE_QTY,
  DEFAULT_WHOLESALE_DISCOUNT,
} from "@/lib/pricing";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function CartPage() {
  const { items, setQty, remove, total } = useCart();
  const deposit = roundToThousand(total * 0.3);
  const remain = total - deposit;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>

      {items.length === 0 ? (
        <Card>
          <div className="text-gray-600">Giỏ hàng trống.</div>
          <Link
            href="/products"
            className="text-hiimi-700 hover:underline text-sm mt-2 inline-block"
          >
            Đi mua sắm →
          </Link>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            {items.map((it) => {
              const unitPrice = getUnitPrice(
                it.price,
                it.qty,
                it.wholesalePrice,
                it.wholesaleQty
              );
              const lineTotal = getLineTotal(
                it.price,
                it.qty,
                it.wholesalePrice,
                it.wholesaleQty
              );

              return (
                <Card key={it.productId} className="flex gap-4 items-center">
                  <div className="relative h-20 w-28 rounded-xl overflow-hidden border">
                    <Image
                      src={it.image}
                      alt={it.name}
                      fill
                      className="object-cover"
                    />
                  </div>

                  <div className="flex-1">
                    <div className="font-semibold">{it.name}</div>

                    <div className="text-sm text-gray-600">
                      Đơn giá: {formatVND(unitPrice)}
                    </div>

                    {/* ✅ Luôn hiển thị thông báo giá sỉ (dù chưa đủ số lượng) */}
                    {it.wholesalePrice && it.wholesaleQty ? (
                      <div className="text-sm text-emerald-700 font-medium mt-1">
                        Giá sỉ: {formatVND(it.wholesalePrice)} từ {it.wholesaleQty} sản phẩm trở lên.
                        {it.qty >= it.wholesaleQty ? (
                          <span className="ml-2 text-emerald-600 text-xs font-semibold">✅ Đang áp dụng giá sỉ</span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="text-sm text-emerald-700 font-medium mt-1">
                        Giá sỉ: {formatVND(it.price - DEFAULT_WHOLESALE_DISCOUNT)} từ {DEFAULT_WHOLESALE_QTY} sản phẩm trở lên.
                        {it.qty >= DEFAULT_WHOLESALE_QTY ? (
                          <span className="ml-2 text-emerald-600 text-xs font-semibold">✅ Đang áp dụng giá sỉ</span>
                        ) : null}
                      </div>
                    )}

                    {/* Điều chỉnh số lượng: có -, ô nhập số, và + */}
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        className="rounded-full border px-3 py-1"
                        onClick={() =>
                          setQty(it.productId, Math.max(1, it.qty - 1))
                        }
                      >
                        -
                      </button>

                      <input
                        type="number"
                        min={1}
                        value={it.qty}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          const next = Number.isNaN(v) || v <= 0 ? 1 : v;
                          setQty(it.productId, next);
                        }}
                        className="w-16 rounded border px-2 py-1 text-center text-sm"
                      />

                      <button
                        className="rounded-full border px-3 py-1"
                        onClick={() => setQty(it.productId, it.qty + 1)}
                      >
                        +
                      </button>

                      <button
                        className="text-sm text-red-600 hover:underline ml-2"
                        onClick={() => remove(it.productId)}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>

                  <div className="font-semibold">{formatVND(lineTotal)}</div>
                </Card>
              );
            })}
          </div>

          <Card className="h-fit">
            <div className="font-semibold text-lg">Tóm tắt</div>
            <div className="mt-3 text-sm text-gray-700 space-y-2">
              <div className="flex justify-between">
                <span>Tổng đơn</span>
                <span className="font-medium">{formatVND(total)}</span>
              </div>
              <div className="flex justify-between">
                <span>Cọc 30%</span>
                <span className="font-medium">{formatVND(deposit)}</span>
              </div>
              <div className="flex justify-between">
                <span>COD 70%</span>
                <span className="font-medium">{formatVND(remain)}</span>
              </div>
              <div className="text-xs text-gray-500 pt-2">
                * Bắt buộc cọc 30% trước, phần còn lại COD.
              </div>
            </div>
            <Link href="/checkout" className="mt-4 block">
              <Button className="w-full">Tiến hành đặt hàng</Button>
            </Link>
          </Card>
        </div>
      )}
    </div>
  );
}
