
import { useEffect, useMemo, useState } from "react";
import Image from "@/components/Img";
import { Link } from "@/lib/navigation";
import { useCart } from "@/components/cart/CartContext";
import { formatVND } from "@/lib/money";
import {
  getUnitPrice,
  getLineTotal,
  DEFAULT_WHOLESALE_QTY,
  DEFAULT_WHOLESALE_DISCOUNT,
} from "@/lib/pricing";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type Mode = "PAY" | "DELETE";

export default function CartPage() {
  const { items, setQty, remove } = useCart();

  // ✅ 1 checkbox duy nhất, tùy MODE sẽ là chọn để thanh toán hoặc chọn để xóa
  const [mode, setMode] = useState<Mode>("PAY");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [didInitSelect, setDidInitSelect] = useState(false);

  useEffect(() => {
    if (items.length === 0) {
      setSelectedIds([]);
      setDidInitSelect(false);
      setMode("PAY");
      return;
    }

    // ✅ chỉ auto tick tất cả 1 lần duy nhất khi mới có items
    if (!didInitSelect) {
      setSelectedIds(items.map((x) => x.productId));
      setDidInitSelect(true);
      return;
    }

    // ✅ sync: bỏ những id không còn tồn tại (khi item bị xóa)
    setSelectedIds((prev) =>
      prev.filter((id) => items.some((x) => x.productId === id))
    );
  }, [items, didInitSelect]);

  const selectedTotal = useMemo(() => {
    // chỉ tính tiền khi mode = PAY
    if (mode !== "PAY") return 0;
    return items
      .filter((it) => selectedIds.includes(it.productId))
      .reduce(
        (s, it) =>
          s +
          getLineTotal(it.price, it.qty, it.wholesalePrice, it.wholesaleQty),
        0
      );
  }, [items, selectedIds, mode]);

  const allSelected = items.length > 0 && selectedIds.length === items.length;

  function toggleAll() {
    setSelectedIds(allSelected ? [] : items.map((x) => x.productId));
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function goCheckout() {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      "hiimi_cart_selected_v1",
      JSON.stringify(selectedIds)
    );
  }

  function deleteSelected() {
    if (selectedIds.length === 0) return;
    // Xóa các sản phẩm đã chọn
    selectedIds.forEach((id) => remove(id));
    setSelectedIds([]);
    setMode("PAY"); // xóa xong quay về PAY cho dễ dùng
  }

  const checkboxClass = "h-6 w-6 cursor-pointer accent-hiimi-600";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>

      {items.length === 0 ? (
        <Card>
          <div className="text-stone-600">Giỏ hàng trống.</div>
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
            {/* ===== Header chọn tất cả + chuyển MODE ===== */}
            <Card className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={allSelected}
                    onChange={toggleAll}
                  />
                  Chọn tất cả
                </label>

                <div className="text-sm text-stone-600">
                  Đã chọn:{" "}
                  <span className="font-semibold">{selectedIds.length}</span> /{" "}
                  {items.length}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* ✅ FIX: default -> solid */}
                <Button
                  variant={mode === "PAY" ? "solid" : "outline"}
                  onClick={() => setMode("PAY")}
                >
                  Thanh toán
                </Button>

                {/* ✅ FIX: default -> solid */}
                <Button
                  variant={mode === "DELETE" ? "solid" : "outline"}
                  onClick={() => setMode("DELETE")}
                >
                  Xóa
                </Button>
              </div>
            </Card>

            {/* ===== List items ===== */}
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
                  {/* ✅ 1 checkbox duy nhất */}
                  <div className="pl-2">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={selectedIds.includes(it.productId)}
                      onChange={() => toggleOne(it.productId)}
                      aria-label={`${mode === "DELETE" ? "Chọn để xóa" : "Chọn để thanh toán"}: ${it.name}`}
                      title={
                        mode === "DELETE" ? "Chọn để xóa" : "Chọn để thanh toán"
                      }
                    />
                  </div>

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

                    <div className="text-sm text-stone-600">
                      Đơn giá: {formatVND(unitPrice)}
                    </div>

                    {/* ✅ Luôn hiển thị thông báo giá sỉ */}
                    {it.wholesalePrice && it.wholesaleQty ? (
                      <div className="text-sm text-emerald-700 font-medium mt-1">
                        Giá sỉ: {formatVND(it.wholesalePrice)} từ{" "}
                        {it.wholesaleQty} sản phẩm trở lên.
                        {it.qty >= it.wholesaleQty ? (
                          <span className="ml-2 text-emerald-700 text-xs font-semibold">
                            ✅ Đang áp dụng giá sỉ
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="text-sm text-emerald-700 font-medium mt-1">
                        Giá sỉ:{" "}
                        {formatVND(it.price - DEFAULT_WHOLESALE_DISCOUNT)} từ{" "}
                        {DEFAULT_WHOLESALE_QTY} sản phẩm trở lên.
                        {it.qty >= DEFAULT_WHOLESALE_QTY ? (
                          <span className="ml-2 text-emerald-700 text-xs font-semibold">
                            ✅ Đang áp dụng giá sỉ
                          </span>
                        ) : null}
                      </div>
                    )}

                    {/* ✅ Điều chỉnh số lượng: bấm "-" tới 0 -> XÓA */}
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={it.qty <= 1 ? `Xoá ${it.name} khỏi giỏ` : `Giảm số lượng ${it.name}`}
                        className="min-h-[44px] min-w-[44px] rounded-full border border-line px-3 py-1"
                        onClick={() => {
                          const next = it.qty - 1;
                          if (next <= 0) {
                            remove(it.productId);
                            setSelectedIds((prev) =>
                              prev.filter((id) => id !== it.productId)
                            );
                          } else {
                            setQty(it.productId, next);
                          }
                        }}
                      >
                        -
                      </button>

                      <input
                        type="number"
                        min={0}
                        value={it.qty}
                        aria-label={`Số lượng ${it.name}`}
                        inputMode="numeric"
                        onChange={(e) => {
                          // An emptied field is a customer about to type a new number, not a removal.
                          if (e.target.value.trim() === "") return;
                          const v = Math.floor(Number(e.target.value));
                          if (Number.isNaN(v)) return;

                          if (v <= 0) {
                            remove(it.productId);
                            setSelectedIds((prev) =>
                              prev.filter((id) => id !== it.productId)
                            );
                            return;
                          }

                          setQty(it.productId, v);
                        }}
                        className="min-h-[44px] w-16 rounded-lg border border-line px-2 py-1 text-center text-sm"
                      />

                      <button
                        type="button"
                        aria-label={`Tăng số lượng ${it.name}`}
                        className="min-h-[44px] min-w-[44px] rounded-full border border-line px-3 py-1"
                        onClick={() => setQty(it.productId, it.qty + 1)}
                      >
                        +
                      </button>

                      <button
                        className="text-sm text-red-600 hover:underline ml-2"
                        onClick={() => {
                          remove(it.productId);
                          setSelectedIds((prev) =>
                            prev.filter((id) => id !== it.productId)
                          );
                        }}
                      >
                        Xóa ngay
                      </button>
                    </div>
                  </div>

                  <div className="font-semibold">{formatVND(lineTotal)}</div>
                </Card>
              );
            })}
          </div>

          {/* ===== Sidebar ===== */}
          <Card className="h-fit">
            {mode === "PAY" ? (
              <>
                <div className="font-semibold text-lg">Tóm tắt</div>
                <div className="mt-3 text-sm text-stone-700 space-y-2">
                  <div className="flex justify-between">
                    <span>Tổng đã chọn</span>
                    <span className="font-medium">{formatVND(selectedTotal)}</span>
                  </div>
                </div>

                {/* A styled link (no button nested inside a link). */}
                <Link
                  href="/checkout"
                  aria-disabled={selectedIds.length === 0}
                  className={
                    "mt-4 flex min-h-[44px] w-full items-center justify-center rounded-lg px-4 text-sm font-medium text-white " +
                    (selectedIds.length === 0 ? "pointer-events-none bg-stone-400" : "bg-hiimi-600 hover:bg-hiimi-700")
                  }
                  onClick={(e) => {
                    if (selectedIds.length === 0) {
                      e.preventDefault();
                      return;
                    }
                    goCheckout();
                  }}
                >
                  Đặt hàng ({selectedIds.length} sản phẩm)
                </Link>

                {selectedIds.length === 0 ? (
                  <div className="text-xs text-red-600 mt-2">
                    Vui lòng chọn sản phẩm để thanh toán.
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div className="font-semibold text-lg text-red-600">
                  Xóa sản phẩm
                </div>
                <div className="mt-3 text-sm text-stone-700 space-y-2">
                  <div className="flex justify-between">
                    <span>Đã chọn để xóa</span>
                    <span className="font-medium">{selectedIds.length}</span>
                  </div>
                </div>

                <Button
                  className="w-full mt-4"
                  variant="outline"
                  disabled={selectedIds.length === 0}
                  onClick={deleteSelected}
                >
                  Xóa 
                </Button>

                {selectedIds.length === 0 ? (
                  <div className="text-xs text-red-600 mt-2">
                    Tick sản phẩm rồi bấm “Xóa đã chọn”.
                  </div>
                ) : null}
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
