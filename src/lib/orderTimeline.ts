import { OrderEventType, OrderStatus } from "@prisma/client";
import type { TimelineStep } from "@/components/orders/OrderTimeline";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function formatVN(dt?: Date | string | null) {
  if (!dt) return undefined;
  const d = typeof dt === "string" ? new Date(dt) : dt;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function buildStepsFromOrder(order: {
  status: OrderStatus | string;
  createdAt: Date | string;
  depositApprovedAt?: Date | string | null;
  makingStartedAt?: Date | string | null;
  shippedAt?: Date | string | null;
  completedAt?: Date | string | null;
}) : TimelineStep[] {
  const s = order.status;

  const paidDone = ["DA_XAC_NHAN_GIAO_DICH", "DA_COC", "DANG_LAM_HANG", "DANG_GIAO", "HOAN_TAT"].includes(s);
  const paidActive = ["CHO_DUYET_COC", "CHO_DUYET_GIAO_DICH"].includes(s);

  const makingActive = s === "DANG_LAM_HANG";
  const makingDone = ["DANG_GIAO", "HOAN_TAT"].includes(s) || makingActive;

  const shippingActive = s === "DANG_GIAO";
  const shippingDone = s === "HOAN_TAT";

  return [
    { key: "placed", title: "Đặt hàng thành công", timeText: formatVN(order.createdAt), state: "done" },
    {
      key: "paid",
      title: "Đã xác nhận giao dịch",
      subText: paidActive ? "Đang đối soát..." : undefined,
      timeText: paidDone ? formatVN(order.depositApprovedAt) : undefined,
      state: paidDone ? "done" : paidActive ? "active" : "todo",
    },
    {
      key: "making",
      title: "Đang làm hàng",
      subText: makingDone ? (makingActive ? "Đang thực hiện..." : "Đã làm xong") : "Chưa bắt đầu",
      timeText: formatVN(order.makingStartedAt),
      state: makingDone ? (makingActive ? "active" : "done") : "todo",
    },
    {
      key: "shipping",
      title: "Giao hàng",
      subText: shippingActive ? "Đang giao..." : shippingDone ? undefined : "Chưa bắt đầu",
      timeText: shippingDone ? formatVN(order.completedAt) : formatVN(order.shippedAt),
      state: shippingDone ? "done" : shippingActive ? "active" : "todo",
    },
  ];
}

// Optional: build from events (if you want exact timestamps by event log)
export function pickEventTime(events: { type: OrderEventType; createdAt: Date | string }[], type: OrderEventType) {
  const ev = events.find(e => e.type === type);
  return ev ? formatVN(ev.createdAt) : undefined;
}
