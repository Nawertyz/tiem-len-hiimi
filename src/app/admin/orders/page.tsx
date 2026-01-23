import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { formatVND } from "@/lib/money";
type TabKey = "waiting" | "overdue" | "paidDeposit" | "paidFull" | "making" | "shipping" | "done";
const TABS: { key: TabKey; label: string }[] = [
  { key: "waiting", label: "Chờ thanh toán" },
  { key: "overdue", label: "Đơn quá hạn thanh toán" },
  { key: "paidDeposit", label: "Đã thanh toán - Cọc (COD)" },
  { key: "paidFull", label: "Đã thanh toán - Chuyển khoản 100%" },
  { key: "making", label: "Đang làm hàng" },
  { key: "shipping", label: "Đang giao" },
  { key: "done", label: "Đã hoàn tất" },
];
export default async function AdminOrders({ searchParams }: { searchParams: { tab?: string } }) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") return <div>Không có quyền.</div>;
  const tab = (searchParams?.tab as TabKey) || "waiting";
  const active: TabKey = (TABS.find((t) => t.key === tab)?.key || "waiting") as TabKey;
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      code: true,
      status: true,
      total: true,
      depositChannel: true,
      paymentMethod: true,
      depositAmount: true,
      remainingAmount: true,
      createdAt: true,
      note: true,
    },
  });
  const cutoff10m = new Date(Date.now() - 10 * 60 * 1000);
  const waitingStatuses = ["CHO_COC", "CHO_XAC_NHAN_GIAO_DICH"];
  const waiting = orders.filter((o) => waitingStatuses.includes(o.status) && o.createdAt >= cutoff10m);
  const overdue = orders.filter((o) => waitingStatuses.includes(o.status) && o.createdAt < cutoff10m);
  // ✅ Tách rõ "đơn cọc (COD)" và "đơn chuyển khoản 100%".
  // Tránh trường hợp remainingAmount null/0 khiến bị lẫn tab.
  const paidDeposit = orders.filter(
    (o) => ["DA_COC", "DA_XAC_NHAN_GIAO_DICH"].includes(o.status) && o.paymentMethod === "COD"
  );
  const paidFull = orders.filter(
    (o) => ["DA_COC", "DA_XAC_NHAN_GIAO_DICH"].includes(o.status) && o.paymentMethod === "BANK_TRANSFER"
  );
  const making = orders.filter((o) => ["DANG_LAM_HANG"].includes(o.status));
  const shipping = orders.filter((o) => ["DANG_GIAO"].includes(o.status));
  const done = orders.filter((o) => ["HOAN_TAT"].includes(o.status));
  const map: Record<TabKey, any[]> = { waiting, overdue, paidDeposit, paidFull, making, shipping, done };
  const renderList = (list: any[]) => {
    if (!list.length) return <div className="text-gray-500">Không có đơn.</div>;
    return (
      <div className="divide-y">
        {list.map((o) => (
          <div key={o.code} className="py-4 flex items-center justify-between">
            <div>
              <div className="font-semibold">{o.code}</div>
              <div className="text-sm text-gray-500">
                {new Date(o.createdAt).toLocaleString("vi-VN")} • {o.note || ""}
              </div>
              <div className="mt-2 text-sm font-mono">{o.status}</div>
            </div>
            <div className="text-right">
              <div className="font-semibold">{formatVND(o.total)}</div>
              <div className="text-sm text-gray-500">
                Giao dịch: {formatVND(o.total)} ({o.depositChannel})
              </div>
              <Link className="text-hiimi-700 hover:underline" href={`/admin/orders/${o.code}`}>
                Chi tiết →
              </Link>
            </div>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Đơn hàng</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/orders?tab=${t.key}`}
            className={
              "px-3 py-2 rounded-full text-sm border " +
              (t.key === active ? "bg-hiimi-50 border-hiimi-200 text-hiimi-800" : "border-gray-200 text-gray-700 hover:bg-gray-50")
            }
          >
            {t.label}
          </Link>
        ))}
      </div>
      <Card>
        <div className="font-semibold">{TABS.find((t) => t.key === active)?.label}</div>
        <div className="text-sm text-gray-500 mt-1">
          {active === "waiting"
            ? "Đơn mới tạo (trong 10 phút gần đây) và chưa thanh toán."
            : active === "overdue"
            ? "Đơn đã quá 10 phút mà vẫn chưa thanh toán (vẫn giữ để admin xử lý)."
            : "Chọn từng mục ở trên để xem theo trang riêng."}
        </div>
        <div className="mt-3">{renderList(map[active])}</div>
      </Card>
    </div>
  );
}