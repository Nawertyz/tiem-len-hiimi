import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { formatVND } from "@/lib/money";

const STATUS_LABEL: Record<string, string> = {
  // COD / Cọc
  CHO_COC: "Chờ chuyển khoản",
  CHO_DUYET_COC: "Đang chờ hệ thống xác nhận",
  DA_COC: "Đã xác nhận cọc",

  // Chuyển khoản 100% / Giao dịch
  CHO_XAC_NHAN_GIAO_DICH: "Chờ chuyển khoản",
  CHO_DUYET_GIAO_DICH: "Đang chờ hệ thống xác nhận",
  DA_XAC_NHAN_GIAO_DICH: "Đã xác nhận giao dịch",

  // Làm hàng / giao hàng
  DANG_LAM_HANG: "Đang làm hàng",
  DANG_GIAO: "Đang giao",
  HOAN_TAT: "Hoàn tất",
  HUY: "Đã huỷ",
};

function isOverdue(o: { status: string; createdAt: Date }) {
  const waiting = ["CHO_COC", "CHO_XAC_NHAN_GIAO_DICH"].includes(o.status);
  if (!waiting) return false;
  return o.createdAt.getTime() < Date.now() - 10 * 60 * 1000;
}

export default async function OrdersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return <div>Vui lòng đăng nhập.</div>;

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return <div>Không tìm thấy tài khoản.</div>;

  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { code: true, status: true, total: true, createdAt: true },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Đơn của tôi</h1>

      {orders.length === 0 ? (
        <Card>
          <div className="text-gray-600">Chưa có đơn hàng.</div>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Card key={o.code} className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <div className="font-semibold">{o.code}</div>
                <div className="text-sm text-gray-600">
                  {new Date(o.createdAt).toLocaleString("vi-VN")}
                </div>
              </div>

              <div className="text-sm font-medium">{formatVND(o.total)}</div>

              {/* ✅ TÌNH TRẠNG nằm giữa số tiền và chi tiết */}
              <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-sm font-medium">
                {isOverdue(o as any) ? "Quá hạn thanh toán" : (STATUS_LABEL[o.status] ?? o.status)}
              </div>

              <Link className="text-hiimi-700 hover:underline text-sm" href={`/orders/${o.code}`}>
                Xem chi tiết →
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
