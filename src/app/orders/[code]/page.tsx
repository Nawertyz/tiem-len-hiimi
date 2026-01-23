import Link from "next/link";
import Image from "next/image";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { formatVND } from "@/lib/money";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { ExpiredActions } from "@/components/orders/ExpiredActions";
import { AutoReconcileClient } from "@/components/orders/AutoReconcileClient";

const PAYMENT_WINDOW_MS = 10 * 60 * 1000;
const WAITING_STATUSES = ["CHO_COC", "CHO_DUYET_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"] as const;

type StepState = "done" | "active" | "todo";
type TimelineStep = { key: string; title: string; timeText?: string; subText?: string; state: StepState };

function fmtDT(d?: Date | null) {
  if (!d) return undefined;
  // bạn có thể thay format theo ý
  return d.toLocaleString("vi-VN");
}

function build3StepsFromOrder(order: any): TimelineStep[] {
  // Mốc thời gian (ưu tiên event nếu có, fallback createdAt)
  const createdAt: Date = order.createdAt;
  const makingAt: Date | null =
    order.events?.find((e: any) => e.type === "DANG_LAM_HANG")?.createdAt ?? (order.status === "DANG_LAM_HANG" ? new Date() : null);
  const shippingAt: Date | null =
    order.events?.find((e: any) => e.type === "DANG_GIAO")?.createdAt ?? (order.status === "DANG_GIAO" ? new Date() : null);

  // ✅ Step1 chỉ "done" khi đã đối soát xong (có depositApprovedAt hoặc status >= DANG_LAM_HANG/.. hoặc status xác nhận)
  const paidDone =
    !!order.depositApprovedAt ||
    ["DA_COC", "DA_XAC_NHAN_GIAO_DICH", "DANG_LAM_HANG", "DANG_GIAO", "HOAN_TAT"].includes(order.status);

  const step1: TimelineStep = {
    key: "CREATED",
    title: "Đặt hàng thành công",
    timeText: fmtDT(createdAt),
    subText: paidDone ? undefined : "Đang thực hiện...",
    state: paidDone ? "done" : "active",
  };

  let step2State: StepState = "todo";
  if (["DANG_LAM_HANG", "DANG_GIAO", "HOAN_TAT"].includes(order.status)) step2State = "done";
  else if (paidDone) step2State = "active";

  const step2: TimelineStep = {
    key: "MAKING",
    title: "Đang làm hàng",
    timeText: fmtDT(makingAt),
    subText: step2State === "active" ? "Đang thực hiện..." : step2State === "todo" ? "Chưa bắt đầu" : undefined,
    state: step2State,
  };

  let step3State: StepState = "todo";
  if (["DANG_GIAO", "HOAN_TAT"].includes(order.status)) step3State = "done";
  else if (["DANG_LAM_HANG"].includes(order.status)) step3State = "active";

  const step3: TimelineStep = {
    key: "SHIPPING",
    title: "Giao hàng",
    timeText: fmtDT(shippingAt),
    subText: step3State === "active" ? "Đang thực hiện..." : step3State === "todo" ? "Chưa bắt đầu" : undefined,
    state: step3State,
  };

  return [step1, step2, step3];
}

function badgeFromSteps(isExpired: boolean, steps: TimelineStep[]) {
  // ✅ Hủy đơn
  // (Admin có thể hủy bất kỳ lúc nào, kể cả đã thanh toán)
  // Badge ưu tiên hiển thị "Đơn hàng đã hủy".
  // Lưu ý: badgeFromSteps cũ không nhận status, nên sẽ xử lý ở ngoài.
  if (isExpired) return "Quá hạn thanh toán";

  // Nếu step1 chưa done => Chờ chuyển khoản
  const step1 = steps[0];
  if (step1?.state !== "done") return "Chờ chuyển khoản";

  // Nếu step2 đang active/done => hiển thị theo step đang tới
  const step2 = steps[1];
  if (step2?.state === "active" || step2?.state === "done") {
    // nếu step3 active/done thì ưu tiên step3
    const step3 = steps[2];
    if (step3?.state === "active") return "Giao hàng";
    if (step3?.state === "done") return "Giao hàng";
    return "Đang làm hàng";
  }

  // step1 done nhưng step2 chưa tới
  return "Đặt hàng thành công";
}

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

  const isCanceled = order.status === "HUY";

const cancelReason = isCanceled
  ? order.events
      .filter((e) => e.type === "CANCELED" && e.note)
      .map((e) => e.note as string)
      .slice(-1)[0]
  : null;

  // ✅ Quá hạn thanh toán: chỉ áp dụng cho các trạng thái đang chờ thanh toán / chờ đối soát
  const isExpired =
    (WAITING_STATUSES as readonly string[]).includes(order.status) &&
    !order.depositApprovedAt &&
    Date.now() - order.createdAt.getTime() > PAYMENT_WINDOW_MS;

  const steps = build3StepsFromOrder(order);
  const badge = isCanceled ? "Đơn hàng đã hủy" : badgeFromSteps(isExpired, steps);

  const shouldAutoReconcile =
    !isExpired &&
    !isCanceled &&
    (WAITING_STATUSES as readonly string[]).includes(order.status) &&
    !order.depositApprovedAt;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-gray-500">Mã đơn hàng</div>
          <div className="text-3xl font-extrabold tracking-wider">{order.code}</div>
        </div>
        <span className="px-4 py-2 rounded-full bg-blue-100 text-blue-700 text-sm font-medium">{badge}</span>
      </div>

      {/* ✅ Kích hoạt đối soát tự động dựa trên email ngân hàng (chỉ trong cửa sổ 10 phút) */}
      <AutoReconcileClient orderCode={order.code} enabled={shouldAutoReconcile} />

      {/* ✅ QUÁ HẠN hoặc HỦY -> KHÔNG HIỂN THỊ TIMELINE */}
      {!isExpired && !isCanceled ? <OrderTimeline steps={steps} /> : <ExpiredActions orderCode={order.code} />}

{isCanceled && cancelReason ? (
  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
    <div className="font-semibold">Lý do hủy đơn</div>
    <div className="mt-1 whitespace-pre-line">{cancelReason}</div>
  </div>
) : null}


      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="font-semibold mb-3">Sản phẩm</div>
          <div className="space-y-2">
            {order.items.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {it.imageSnapshot ? (
                    <div className="relative h-12 w-12 overflow-hidden rounded-lg border bg-white">
                      <Image src={it.imageSnapshot} alt={it.nameSnapshot} fill sizes="48px" className="object-cover" />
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

          {/* ✅ QUÁ HẠN -> KHÔNG HIỆN "Mở lại trang QR" */}
          {!isExpired && !isCanceled &&
          ["CHO_COC", "CHO_DUYET_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"].includes(order.status) ? (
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
            <div className="flex justify-between">
              <span>Tiền hàng</span>
              <span className="font-medium">{formatVND(order.itemsTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Phí ship</span>
              <span className="font-medium">{formatVND(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between">
              <span>Tổng thanh toán</span>
              <span className="font-medium">{formatVND(order.total)}</span>
            </div>
            <div className="flex justify-between">
              <span>{order.remainingAmount > 0 ? "Cọc 30%" : "Chuyển khoản 100%"}</span>
              <span className="font-medium">{formatVND(order.depositAmount)}</span>
            </div>
            {order.remainingAmount > 0 ? (
              <div className="flex justify-between">
                <span>COD 70%</span>
                <span className="font-medium">{formatVND(order.remainingAmount)}</span>
              </div>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
