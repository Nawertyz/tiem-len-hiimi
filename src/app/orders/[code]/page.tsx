import Link from "next/link";
import Image from "next/image";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { formatVND } from "@/lib/money";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { buildStepsFromOrder } from "@/lib/orderTimeline";

const badge: Record<string, string> = {
  CHO_COC: "Đặt hàng thành công",
  CHO_XAC_NHAN_GIAO_DICH: "Đặt hàng thành công",
  CHO_DUYET_COC: "Đang đối soát giao dịch",
  CHO_DUYET_GIAO_DICH: "Đang đối soát giao dịch",
  DA_XAC_NHAN_GIAO_DICH: "Đã xác nhận giao dịch",
  DA_COC: "Đã xác nhận giao dịch",
  DANG_LAM_HANG: "Đang làm hàng",
  DANG_GIAO: "Giao hàng",
  HOAN_TAT: "Hoàn tất",
  HUY: "Đã huỷ",
};

export default async function OrderDetailPage({ params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return <div>Vui lòng đăng nhập.</div>;

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return <div>Không tìm thấy user.</div>;

  const order = await prisma.order.findUnique({
    where: { code: params.code },
    include: { items: true, events: { orderBy: { createdAt: "asc" } } },
  });
  if (!order || order.userId !== user.id) return <div>Không tìm thấy đơn.</div>;

  const overdue =
    ["CHO_COC", "CHO_XAC_NHAN_GIAO_DICH"].includes(order.status) &&
    order.createdAt.getTime() < Date.now() - 10 * 60 * 1000;

  const steps = buildStepsFromOrder(order);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-gray-500">Mã đơn hàng</div>
          <div className="text-3xl font-extrabold tracking-wider">{order.code}</div>
        </div>
        <span className="px-4 py-2 rounded-full bg-blue-100 text-blue-700 text-sm font-medium">
          {overdue ? "Quá hạn thanh toán" : badge[order.status]}
        </span>
      </div>

      <OrderTimeline steps={steps} badge={overdue ? "Quá hạn thanh toán" : badge[order.status]} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="font-semibold mb-3">Sản phẩm</div>
          <div className="space-y-2">
            {order.items.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {it.imageSnapshot ? (
                    <div className="relative h-12 w-12 overflow-hidden rounded-lg border bg-white">
                      <Image
                        src={it.imageSnapshot}
                        alt={it.nameSnapshot}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="text-sm">
                    <div className="font-medium">{it.nameSnapshot}</div>
                    <div className="text-gray-500">x{it.quantity}</div>
                  </div>
                </div>

                <div className="text-sm font-medium">{formatVND(it.priceSnapshot * it.quantity)}</div>
              </div>
            ))}
          </div>

          {(!overdue && ["CHO_COC", "CHO_DUYET_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"].includes(order.status)) ? (
            <div className="mt-5">
              <Link href={`/checkout/deposit/${order.code}`} className="text-sm text-hiimi-700 hover:underline">
                Mở lại trang QR chuyển khoản →
              </Link>
            </div>
          ) : null}
        </Card>

        <Card className="h-fit">
          <div className="font-semibold">Tóm tắt</div>
          <div className="mt-3 text-sm text-gray-700 space-y-2">
            <div className="flex justify-between"><span>Tiền hàng</span><span className="font-medium">{formatVND(order.itemsTotal)}</span></div>
            <div className="flex justify-between"><span>Phí ship</span><span className="font-medium">{formatVND(order.shippingFee)}</span></div>
            <div className="flex justify-between"><span>Tổng thanh toán</span><span className="font-medium">{formatVND(order.total)}</span></div>
            <div className="flex justify-between">
              <span>{order.remainingAmount > 0 ? "Cọc 30%" : "Chuyển khoản 100%"}</span>
              <span className="font-medium">{formatVND(order.depositAmount)}</span>
            </div>
            {order.remainingAmount > 0 ? (
              <div className="flex justify-between"><span>COD 70%</span><span className="font-medium">{formatVND(order.remainingAmount)}</span></div>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
