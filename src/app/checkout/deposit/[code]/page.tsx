
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "@/lib/navigation";
import { useApi } from "@/lib/useApi";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { formatVND } from "@/lib/money";
import { ExpiredActions } from "@/components/orders/ExpiredActions";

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
  depositApprovedAt?: string | null;
};

// ✅ DONE: khi đã đối soát xong / đã xác nhận cọc / hoặc đã sang các bước sau
const DONE_STATUSES = ["DA_COC", "DA_XAC_NHAN_GIAO_DICH", "DANG_LAM_HANG", "DANG_GIAO", "HOAN_TAT"];

// ✅ cửa sổ thanh toán 10 phút
const PAYMENT_WINDOW_MS = 10 * 60 * 1000;

// ✅ nếu email về trễ, cho thêm “grace” 60s để vẫn đối soát được sau khi hết 10 phút UI
const GRACE_MS = 60 * 1000;

function statusLabel(order: OrderDTO, isExpired: boolean) {
  if (isExpired) return "Quá hạn thanh toán";

  const isFull = order.paymentMethod === "BANK_TRANSFER" && order.remainingAmount === 0;

  switch (order.status) {
    case "CHO_COC":
    case "CHO_XAC_NHAN_GIAO_DICH":
      return "Chờ chuyển khoản";
    case "CHO_DUYET_COC":
    case "CHO_DUYET_GIAO_DICH":
      return "Đang chờ hệ thống xác nhận";
    case "DA_XAC_NHAN_GIAO_DICH":
      return isFull ? "Đã xác nhận giao dịch" : "Đã xác nhận cọc";
    case "DA_COC":
      return "Đã xác nhận cọc";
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
      await res.json().catch(() => null);
    } catch {
      // im lặng tránh spam UI
    }
  }

  // ✅ Load lần đầu: KHÔNG chặn theo remainingSec nữa
  useEffect(() => {
    if (!code) return;
    (async () => {
      const j = await loadOrder();
      await reconcile();

      if (j && DONE_STATUSES.includes(j.status)) {
        router.push(`/orders/${code}`);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // ✅ Polling: chỉ dừng khi DONE hoặc hết hạn thật sự (theo createdAt)
  useEffect(() => {
    if (!code) return;

    let canceled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        await reconcile();
        const j = await loadOrder();
        if (canceled) return;

        if (!j) {
          timer = setTimeout(poll, 10000);
          return;
        }

        // ✅ DONE => chuyển trang timeline
        if (DONE_STATUSES.includes(j.status)) {
          router.push(`/orders/${code}`);
          return;
        }

        // ✅ kiểm tra hết hạn dựa trên createdAt (không dựa remainingSec)
        const created = new Date(j.createdAt).getTime();
        const expiredHard = Date.now() - created > PAYMENT_WINDOW_MS + GRACE_MS;

        // nếu đã quá hạn thật và vẫn chưa đối soát => dừng poll + ép UI hiện expired
        if (expiredHard && !j.depositApprovedAt) {
          setRemainingSec(0);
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

  // ✅ Đếm ngược 10 phút (chỉ để hiển thị UI)
  useEffect(() => {
    if (!order?.createdAt) {
      setRemainingSec(null);
      return;
    }

    const created = new Date(order.createdAt).getTime();
    const expireAt = created + PAYMENT_WINDOW_MS;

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

  // Payment details come from the Worker configuration (/api/config) instead of build-time variables.
  const payConfig = useApi<{ demo?: boolean; bankCode: string; bankAccountNumber: string; bankAccountName: string }>("/api/config").data;
  const bankCode = payConfig?.bankCode || "TIMO";
  const bankAcc = payConfig?.bankAccountNumber || "";
  const bankName = payConfig?.bankAccountName || "";
  const isDemo = payConfig?.demo === true;

  const vietqrImageUrl = useMemo(() => {
    if (!order || !bankAcc || isDemo) return "";
    const base = `https://img.vietqr.io/image/${bankCode}-${bankAcc}-compact2.png`;
    const p = new URLSearchParams({
      amount: String(order.depositAmount),
      addInfo: transferNote,
    });
    return `${base}?${p.toString()}`;
  }, [order, bankAcc, bankCode, transferNote, isDemo]);

  function copy(text: string) {
    navigator.clipboard.writeText(text);
    setMsg("Đã copy!");
    setTimeout(() => setMsg(null), 1200);
  }

  const mm = typeof remainingSec === "number" ? Math.floor(remainingSec / 60) : 0;
  const ss = typeof remainingSec === "number" ? String(remainingSec % 60).padStart(2, "0") : "00";

  // ✅ isExpired UI: chỉ dựa countdown (để render), còn “dừng poll” đã xử lý ở poll (expiredHard)
  const isExpired = typeof remainingSec === "number" && remainingSec <= 0;

  if (!order && !pageError) return <div className="p-6">Đang tải đơn...</div>;

  if (!order && pageError) {
    return (
      <div className="p-6">
        <Card>
          <div className="text-red-600 font-semibold">Không thể mở trang thanh toán</div>
          <div className="text-sm text-stone-700 mt-2">{pageError}</div>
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
          <div className="text-sm text-stone-600">Mã đơn hàng</div>
          <div className="text-3xl font-extrabold tracking-wider">{order!.code}</div>
        </div>

        <span className="px-4 py-2 rounded-full bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-200 text-sm font-medium">
          {statusLabel(order!, isExpired)}
        </span>
      </div>

      <Card>
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <div className="font-semibold">Tóm tắt thanh toán</div>

            <div className="mt-2 text-sm text-stone-700 space-y-2">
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

            {!isExpired ? (
              <>
                <div className="mt-4 text-sm text-stone-600">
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

                <div className="mt-3 text-xs text-stone-600">
                  * Chuyển khoản đúng <b>số tiền</b> và <b>nội dung</b> để hệ thống/ shop đối chiếu. Trang sẽ tự cập nhật
                  trạng thái.
                </div>
              </>
            ) : null}

            {msg ? <div className="text-sm text-hiimi-700 mt-3">{msg}</div> : null}

            {isExpired && !DONE_STATUSES.includes(order!.status) && !order!.depositApprovedAt ? (
              <>
                <div className="text-sm text-red-600 mt-3">Đơn đã hết hạn (quá 10 phút). Vui lòng đặt lại đơn.</div>
                <ExpiredActions orderCode={order!.code} />
              </>
            ) : null}
          </div>

          <div>
            <div className="rounded-2xl border p-6">
              {typeof remainingSec === "number" && remainingSec > 0 ? (
                <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2" role="timer" aria-live="off">
                  <div className="text-sm text-amber-900">Thời gian giữ đơn còn lại</div>
                  <div className="text-xl font-bold tabular-nums text-amber-900">
                    {mm}:{ss}
                  </div>
                </div>
              ) : null}

              {isExpired ? (
                <div className="rounded-2xl border bg-amber-50 p-4 text-amber-800 text-sm">
                  <div className="font-semibold mb-1">Đơn đã quá hạn thanh toán</div>
                  <div>
                    Đã quá 10 phút kể từ lúc tạo đơn nên hệ thống không hiển thị mã QR nữa. Vui lòng tạo đơn mới hoặc liên
                    hệ shop để được hỗ trợ.
                  </div>
                </div>
              ) : (
                <>
                  {isDemo ? (
                    <div role="note" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                      <div className="font-semibold">DEMO – Thanh toán giả lập</div>
                      <div>Đây là bản trình diễn. Không chuyển tiền thật; quản trị viên có thể duyệt cọc thủ công để thử quy trình.</div>
                    </div>
                  ) : null}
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
                      isDemo ? (
                        <div className="text-sm text-stone-700">Bản demo không tạo mã QR ngân hàng.</div>
                      ) : <div className="text-sm text-red-700">Chưa tạo được mã QR. Vui lòng chuyển khoản thủ công theo thông tin bên dưới hoặc liên hệ shop.</div>
                    )}
                  </div>
                </>
              )}

              {!isExpired ? (
                <div className="mt-4 text-sm text-stone-700 space-y-1 text-center">
                  <div>
                    <span className="font-medium">Ngân hàng:</span> {bankCode}
                  </div>
                  <div>
                    <span className="font-medium">Số TK:</span> {isDemo ? "DEMO – không chuyển tiền thật" : bankAcc || "Shop chưa cấu hình — vui lòng liên hệ shop"}
                  </div>
                  <div>
                    <span className="font-medium">Chủ TK:</span> {isDemo ? "TIỆM LEN HIIMI DEMO" : bankName || "—"}
                  </div>
                  <div className="text-xs text-stone-600 mt-2">
                    * Quét QR bằng app ngân hàng hoặc MoMo (chuyển khoản tới ngân hàng) để tự điền số tiền &amp; nội dung
                    (tuỳ app).
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
