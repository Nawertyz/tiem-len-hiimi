
import { useEffect, useState } from "react";
import { useParams } from "@/lib/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { formatVND } from "@/lib/money";
import Image from "@/components/Img";

type Order = {
  code: string;
  status: string;
  total: number;
  depositAmount: number;
  remainingAmount: number;
  paymentMethod: "COD" | "BANK_TRANSFER";
  depositChannel: string;
  payerName?: string | null;
  depositProofUrl?: string | null;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  note?: string | null;
  cancelReason?: string | null;
  items: Array<{
    id: string;
    productId: string;
    nameSnapshot: string;
    priceSnapshot: number;
    quantity: number;
    imageSnapshot: string;
  }>;
};

export default function AdminOrderDetail() {
  const params = useParams<{ code: string }>();
  const code = params.code;
  const [order, setOrder] = useState<Order | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch(`/api/admin/orders/${code}`);
    if (!res.ok) return;
    const j = await res.json();
    setOrder(j);
  }

  useEffect(() => { load(); }, [code]);

  async function approve() {
    setMsg(null);
    const res = await fetch(`/api/admin/orders/${code}/approve-deposit`, { method: "PATCH" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(j?.message || "Lỗi");
    setMsg("Đã xác nhận giao dịch ✅");
    load();
  }

  async function reject() {
    setMsg(null);
    const res = await fetch(`/api/admin/orders/${code}/reject-deposit`, { method: "PATCH" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(j?.message || "Lỗi");
    setMsg("Đã từ chối");
    load();
  }

  async function setStatus(next: string) {
    setMsg(null);
    const res = await fetch(`/api/admin/orders/${code}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(j?.message || "Lỗi");
    setMsg("Đã cập nhật trạng thái");
    load();
  }

  async function cancelOrder() {
    if (!confirm("Bạn chắc chắn muốn hủy đơn này?")) return;
    const reason = prompt("Nhập lý do hủy đơn (bắt buộc):");
    if (!reason || !reason.trim()) return;
    setMsg(null);
    const res = await fetch(`/api/admin/orders/${code}/cancel`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(j?.message || "Lỗi");
    setMsg("Đã hủy đơn");
    load();
  }

  if (!order) return <div>Đang tải...</div>;

  const isFullTransfer = order.paymentMethod === "BANK_TRANSFER" && order.remainingAmount === 0;
  const canApprove = ["CHO_COC", "CHO_DUYET_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"].includes(order.status);
  const canReject = ["CHO_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_COC", "CHO_DUYET_GIAO_DICH"].includes(order.status);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Đơn {order.code}</h1>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-2">
          <div className="font-semibold">Thông tin giao hàng</div>
          <div className="text-sm text-stone-700">{order.shippingName} • {order.shippingPhone}</div>
          <div className="text-sm text-stone-700">{order.shippingAddress}</div>
          {order.note ? <div className="text-sm text-stone-600">Ghi chú: {order.note}</div> : null}

          {order.status === "HUY" && order.cancelReason ? (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <div className="font-semibold">Lý do hủy đơn</div>
              <div className="mt-1 whitespace-pre-line">{order.cancelReason}</div>
            </div>
          ) : null}

          <div className="pt-4 border-t">
            <div className="font-semibold">{isFullTransfer ? "Giao dịch" : "Cọc"}</div>
            <div className="text-sm text-stone-700">Kênh: {order.depositChannel}</div>
            <div className="text-sm text-stone-700">{isFullTransfer ? "Số tiền thanh toán" : "Số tiền cọc"}: {formatVND(order.depositAmount)}</div>
            {order.payerName ? <div className="text-sm text-stone-700">Người chuyển: {order.payerName}</div> : null}
            <div className="text-sm text-stone-600">Không yêu cầu khách gửi bill (đối soát tự động)</div>
          </div>

          <div className="pt-4 border-t flex gap-2 flex-wrap">
            <Button onClick={approve} disabled={!canApprove}>{isFullTransfer ? "Xác nhận đã thanh toán" : "Xác nhận đã cọc"}</Button>
            <Button variant="outline" onClick={reject} disabled={!canReject}>Từ chối</Button>
            <Button
              variant="outline"
              className="border-red-300 text-red-600 hover:bg-red-50"
              onClick={cancelOrder}
              disabled={order.status === "HUY"}
            >
              Hủy đơn hàng
            </Button>
          </div>

          <div className="pt-4 border-t flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => setStatus("DANG_LAM_HANG")} disabled={!['DA_XAC_NHAN_GIAO_DICH','DA_COC'].includes(order.status)}>Bắt đầu làm hàng</Button>
            <Button variant="outline" onClick={() => setStatus("DANG_GIAO")} disabled={order.status !== "DANG_LAM_HANG"}>Chuyển đang giao</Button>
            <Button variant="outline" onClick={() => setStatus("HOAN_TAT")} disabled={order.status !== "DANG_GIAO"}>Hoàn tất</Button>
          </div>

          {msg ? <div className="text-sm text-hiimi-700">{msg}</div> : null}
        </Card>

        <Card className="h-fit">
          <div className="font-semibold">Tóm tắt</div>
          <div className="mt-3 text-sm text-stone-700 space-y-2">
            <div className="flex justify-between"><span>Tổng đơn</span><span className="font-medium">{formatVND(order.total)}</span></div>
            <div className="flex justify-between"><span>{isFullTransfer ? "Giao dịch" : "Cọc 30%"}</span><span className="font-medium">{formatVND(order.depositAmount)}</span></div>
            {order.remainingAmount > 0 ? (
              <div className="flex justify-between"><span>COD 70%</span><span className="font-medium">{formatVND(order.remainingAmount)}</span></div>
            ) : null}
          </div>
          <div className="mt-4 text-sm font-medium">Trạng thái: {order.status}</div>
        </Card>
      </div>

      <Card>
        <div className="font-semibold mb-3">Sản phẩm</div>
        <div className="space-y-2">
          {order.items?.map((it) => (
            <div key={it.id} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {it.imageSnapshot ? (
                  <div className="relative h-12 w-12 overflow-hidden rounded-lg border bg-white">
                    <Image src={it.imageSnapshot} alt={it.nameSnapshot} fill sizes="48px" className="object-cover" />
                  </div>
                ) : null}
                <div className="text-sm">
                  <div className="font-medium">{it.nameSnapshot}</div>
                  <div className="text-stone-600">x{it.quantity}</div>
                </div>
              </div>
              <div className="text-sm font-medium">{formatVND(it.priceSnapshot * it.quantity)}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
