"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { formatVND } from "@/lib/money";

type OrderDTO = {
  code: string;
  status: string;
  itemsTotal: number;
  shippingFee: number;
  total: number;
  depositAmount: number;
  remainingAmount: number;
  shippingPhone: string;
  depositChannel: string;
  paymentMethod: "COD" | "BANK_TRANSFER";
  createdAt: string;
};

const DONE_STATUSES = ["DA_XAC_NHAN_GIAO_DICH", "DANG_LAM_HANG", "DANG_GIAO", "HOAN_TAT"];

function statusLabel(order: OrderDTO) {
  const isFull = order.paymentMethod === "BANK_TRANSFER" && order.remainingAmount === 0;
  switch (order.status) {
    case "CHO_COC":
      return "Chờ chuyển khoản";
    case "CHO_DUYET_COC":
      return "Đang chờ hệ thống xác nhận";
    case "CHO_XAC_NHAN_GIAO_DICH":
      return "Chờ chuyển khoản";
    case "CHO_DUYET_GIAO_DICH":
      return "Đang chờ hệ thống xác nhận";
    case "DA_XAC_NHAN_GIAO_DICH":
      return isFull ? "Đã xác nhận giao dịch" : "Đã xác nhận cọc";
    default:
      return order.status;
  }
}

export default function DepositPage() {
  const params = useParams<{ code?: string | string[] }>();
  const raw = params?.code;
  const code = useMemo(() => {
    if (!raw) return "";
    const v = Array.isArray(raw) ? raw[0] : raw;
    return String(v).trim().toUpperCase();
  }, [raw]);

  const router = useRouter();

  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);

  async function loadOrder() {
    if (!code) {
      setPageError("Thiếu mã đơn hàng.");
      return null;
    }

    try {
      setPageError(null);
      const res = await fetch(`/api/orders/${code}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setPageError(json?.message ?? "Không tải được đơn hàng. Vui lòng thử lại.");
        return null;
      }

      const j: OrderDTO = json;
      setOrder(j);
      return j;
    } catch {
      setPageError("Lỗi mạng khi tải đơn. Vui lòng kiểm tra kết nối và thử lại.");
      return null;
    }
  }

  // ✅ gọi đối soát: dùng để tự đọc email Timo và đổi trạng thái đơn
  async function reconcile() {
    if (!code) return;
    try {
      const res = await fetch(`/api/reconcile?code=${encodeURIComponent(code)}`, {
        cache: "no-store",
      });

      // Nếu muốn debug nhanh, mở comment dòng dưới:
      // console.log("reconcile:", await res.clone().json().catch(() => null));

      // Không cần làm gì ở đây, vì sau đó loadOrder sẽ lấy trạng thái mới
      await res.json().catch(() => null);
    } catch {
      // im lặng để tránh spam UI; có thể console.warn nếu bạn muốn
      // console.warn("reconcile error:", e);
    }
  }

  // ✅ Load lần đầu: đối soát trước, rồi load order
  useEffect(() => {
    if (!code) return;
    (async () => {
      await reconcile();
      await loadOrder();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // ✅ Polling: cứ vài giây lại đối soát -> load order -> redirect nếu DONE
  useEffect(() => {
    if (!code) return;

    let canceled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        // 1) đối soát email (auto approve)
        await reconcile();

        // 2) load lại order để lấy trạng thái mới
        const j = await loadOrder();
        if (canceled || !j) {
          timer = setTimeout(poll, 10000);
          return;
        }

        if (DONE_STATUSES.includes(j.status)) {
          router.push(`/orders/${code}`);
          return;
        }

        timer = setTimeout(poll, 5000);
      } catch {
        timer = setTimeout(poll, 10000);
      }
    };

    timer = setTimeout(poll, 2500);

    return () => {
      canceled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, router]);

  // Đếm ngược 10 phút giữ đơn
  useEffect(() => {
    if (!order?.createdAt) {
      setRemainingSec(null);
      return;
    }

    const created = new Date(order.createdAt).getTime();
    const expireAt = created + 10 * 60 * 1000;

    const tick = () => {
      const sec = Math.max(0, Math.floor((expireAt - Date.now()) / 1000));
      setRemainingSec(sec);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [order?.createdAt]);

  const isFullTransfer = useMemo(() => {
    return !!order && order.paymentMethod === "BANK_TRANSFER" && order.remainingAmount === 0;
  }, [order]);

  const transferNote = useMemo(() => order?.code ?? "", [order?.code]);

  const bankCode = process.env.NEXT_PUBLIC_VIETQR_BANK_CODE || "TIMO";
  const bankAcc = process.env.NEXT_PUBLIC_BANK_ACCOUNT_NUMBER || "";
  const bankName = process.env.NEXT_PUBLIC_BANK_ACCOUNT_NAME || "";

  const vietqrImageUrl = useMemo(() => {
    if (!order || !bankAcc) return "";
    const base = `https://img.vietqr.io/image/${bankCode}-${bankAcc}-compact2.png`;
    const p = new URLSearchParams({
      amount: String(order.depositAmount),
      addInfo: transferNote,
    });
    return `${base}?${p.toString()}`;
  }, [order, bankAcc, bankCode, transferNote]);

  function copy(text: string) {
    navigator.clipboard.writeText(text);
    setMsg("Đã copy!");
    setTimeout(() => setMsg(null), 1200);
  }

  const mm = typeof remainingSec === "number" ? Math.floor(remainingSec / 60) : 0;
  const ss = typeof remainingSec === "number" ? String(remainingSec % 60).padStart(2, "0") : "00";
  const isExpired = typeof remainingSec === "number" && remainingSec <= 0;

  if (!order && !pageError) return <div className="p-6">Đang tải đơn...</div>;

  if (!order && pageError) {
    return (
      <div className="p-6">
        <Card>
          <div className="text-red-600 font-semibold">Không thể mở trang thanh toán</div>
          <div className="text-sm text-gray-700 mt-2">{pageError}</div>
          <div className="mt-4 flex gap-2">
            <Button
              onClick={async () => {
                await reconcile();
                await loadOrder();
              }}
            >
              Thử lại
            </Button>
            <Button variant="outline" onClick={() => router.push("/")}>
              Về trang chủ
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-gray-500">Mã đơn hàng</div>
          <div className="text-3xl font-extrabold tracking-wider">{order!.code}</div>
        </div>
        <span className="px-4 py-2 rounded-full bg-blue-100 text-blue-700 text-sm font-medium">
          {statusLabel(order!)}
        </span>
      </div>

      <Card>
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <div className="font-semibold">Tóm tắt thanh toán</div>
            <div className="mt-2 text-sm text-gray-700 space-y-2">
              <div className="flex justify-between">
                <span>Tiền hàng</span>
                <span className="font-medium">{formatVND(order!.itemsTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Phí ship</span>
                <span className="font-medium">{formatVND(order!.shippingFee)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tổng thanh toán</span>
                <span className="font-medium">{formatVND(order!.total)}</span>
              </div>

              <div className="flex justify-between">
                <span>{isFullTransfer ? "Giao dịch (chuyển khoản 100%)" : "Cọc (chuyển khoản 30%)"}</span>
                <span className="font-medium">{formatVND(order!.depositAmount)}</span>
              </div>

              {order!.remainingAmount > 0 && (
                <div className="flex justify-between">
                  <span>Còn lại khi nhận (COD)</span>
                  <span className="font-medium">{formatVND(order!.remainingAmount)}</span>
                </div>
              )}
            </div>

            <div className="mt-4 text-sm text-gray-600">
              Nội dung chuyển khoản: <span className="font-semibold">{transferNote}</span>
            </div>

            <div className="mt-3 flex gap-2 flex-wrap">
              <Button variant="outline" onClick={() => copy(String(order!.depositAmount))}>
                Copy số tiền
              </Button>
              <Button variant="outline" onClick={() => copy(transferNote)}>
                Copy nội dung
              </Button>
            </div>

            <div className="mt-3 text-xs text-gray-500">
              * Chuyển khoản đúng <b>số tiền</b> và <b>nội dung</b> để hệ thống/ shop đối chiếu. Trang sẽ tự cập nhật trạng thái.
            </div>

            {msg ? <div className="text-sm text-hiimi-700 mt-3">{msg}</div> : null}

            {remainingSec === 0 && !DONE_STATUSES.includes(order!.status) ? (
              <div className="text-sm text-red-600 mt-3">Đơn đã hết hạn (quá 10 phút). Vui lòng đặt lại đơn.</div>
            ) : null}
          </div>

          <div>
            <div className="rounded-2xl border p-6 relative">
              {typeof remainingSec === "number" && remainingSec > 0 ? (
                <div className="absolute top-4 right-4 rounded-xl border bg-white px-3 py-2 shadow">
                  <div className="text-xs font-semibold text-black">Thời gian</div>
                  <div className="text-xl font-extrabold text-red-600 leading-none">
                    {mm}:{ss}
                  </div>
                </div>
              ) : null}

              {isExpired ? (
                <div className="rounded-2xl border bg-amber-50 p-4 text-amber-800 text-sm">
                  <div className="font-semibold mb-1">Đơn đã quá hạn thanh toán</div>
                  <div>
                    Đã quá 10 phút kể từ lúc tạo đơn nên hệ thống không hiển thị mã QR nữa. Vui lòng tạo đơn mới hoặc liên hệ shop để được hỗ trợ.
                  </div>
                </div>
              ) : (
                <>
                  <div className="text-sm font-semibold mb-4 text-center">Quét QR để thanh toán</div>

                  <div className="flex justify-center">
                    {vietqrImageUrl ? (
                      <img
                        src={vietqrImageUrl}
                        alt="QR thanh toán VietQR"
                        className="bg-white rounded-2xl shadow max-w-full w-[420px]"
                        referrerPolicy="no-referrer"
                        onError={() => setMsg("Không tải được QR (bị chặn mạng/link). Hãy thử đổi mạng hoặc tắt AdBlock.")}
                      />
                    ) : (
                      <div className="text-sm text-red-500">Không tạo được mã QR. Vui lòng chuyển khoản thủ công.</div>
                    )}
                  </div>
                </>
              )}

              <div className="mt-4 text-sm text-gray-700 space-y-1 text-center">
                <div>
                  <span className="font-medium">Ngân hàng:</span> {bankCode}
                </div>
                <div>
                  <span className="font-medium">Số TK:</span> {bankAcc || "(chưa cấu hình env)"}
                </div>
                <div>
                  <span className="font-medium">Chủ TK:</span> {bankName || "(chưa cấu hình env)"}
                </div>
                <div className="text-xs text-gray-500 mt-2">
                  * Quét QR bằng app ngân hàng hoặc MoMo (chuyển khoản tới ngân hàng) để tự điền số tiền &amp; nội dung (tuỳ app).
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
