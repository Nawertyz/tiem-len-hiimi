import { prisma } from "@/lib/prisma";
import { findTimoEmailMatches } from "@/lib/gmailReconcile";
import { sendAdminOrderPaidEmail } from "@/lib/adminOrderEmail";

const PAYMENT_WINDOW_MS = 10 * 60 * 1000;

const WAITING_STATUSES = ["CHO_COC", "CHO_DUYET_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"] as const;

function getNeedPay(order: { paymentMethod: string; total: number; depositAmount: number }) {
  return order.paymentMethod === "BANK_TRANSFER" ? order.total : order.depositAmount;
}
// Email admin dùng template đẹp tại src/lib/adminOrderEmail.ts

export async function reconcileOneOrderByCode(code: string) {
  const order = await prisma.order.findUnique({ where: { code }, include: { items: true } });
  if (!order) return { matched: false as const, reason: "ORDER_NOT_FOUND" };

  if (!WAITING_STATUSES.includes(order.status as any)) {
    return { matched: false as const, reason: "NOT_WAITING", status: order.status };
  }

  const expired = Date.now() - new Date(order.createdAt).getTime() > PAYMENT_WINDOW_MS;
  if (expired) return { matched: false as const, reason: "EXPIRED" };

  if (order.depositChannel !== "TIMO") {
    return { matched: false as const, reason: "CHANNEL_NOT_SUPPORTED", depositChannel: order.depositChannel };
  }

  const needPay = getNeedPay(order);

  // ✅ FIX QUAN TRỌNG: gọi đúng key orderCode
  const matches = await findTimoEmailMatches({
    fromEmail: "support@timo.vn",
    orderCode: order.code,
    amount: needPay,
    newerThanDays: 7,
    maxResults: 25,
  });

  if (!matches.length) return { matched: false as const, reason: "NO_MATCH" };

const txMail = [...matches].sort(
  (a, b) => (b.receivedAt?.getTime() || 0) - (a.receivedAt?.getTime() || 0)
)[0];


  const nextStatus = "DA_XAC_NHAN_GIAO_DICH";

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const fresh = await tx.order.findUnique({ where: { code: order.code }, include: { items: true } });
      if (!fresh) throw new Error("ORDER_NOT_FOUND");
      if (!WAITING_STATUSES.includes(fresh.status as any)) return fresh;

      const expiredNow = Date.now() - new Date(fresh.createdAt).getTime() > PAYMENT_WINDOW_MS;
      if (expiredNow) return fresh; // quá hạn -> không tự duyệt nữa

      if (!fresh.stockDeductedAt) {
        for (const it of fresh.items) {
          const ok = await tx.product.updateMany({
            where: { id: it.productId, quantity: { gte: it.quantity } },
            data: { quantity: { decrement: it.quantity } },
          });
          if (ok.count === 0) throw new Error("OUT_OF_STOCK");
        }
      }

      return tx.order.update({
        where: { code: fresh.code },
        data: {
          status: nextStatus,
          depositApprovedAt: new Date(),
          payerName: txMail.from || undefined,
          stockDeductedAt: fresh.stockDeductedAt ? fresh.stockDeductedAt : new Date(),
          events: {
            create: [{ type: "DEPOSIT_APPROVED", note: `AUTO_GMAIL:${txMail.messageId}` }],
          },
        },
      });
    });

    // ✅ Fail-safe: gửi email nền, KHÔNG await để không ảnh hưởng luồng đối soát
    if (updated.status === nextStatus) {
      setTimeout(() => {
        sendAdminOrderPaidEmail(updated.code, "AUTO").catch(() => {});
      }, 0);
    }

    return { matched: true as const, code: updated.code, status: updated.status, tx: txMail };
  } catch (e: any) {
    if (String(e?.message || "").includes("OUT_OF_STOCK")) {
      return { matched: false as const, reason: "OUT_OF_STOCK" };
    }
    throw e;
  }
}

export async function reconcileBatchTimo(limit = 50) {
  const orders = await prisma.order.findMany({
    where: { status: { in: WAITING_STATUSES as any }, depositChannel: "TIMO" },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { code: true },
  });

  let matched = 0;
  const details: any[] = [];

  for (const o of orders) {
    const r = await reconcileOneOrderByCode(o.code);
    if ((r as any).matched) matched++;
    details.push(r);
  }

  return { scanned: orders.length, matched, details };
}


export async function reconcileOrderTimo(code: string) {
  const r = await reconcileOneOrderByCode(code);
  return { matched: (r as any).matched === true, detail: r };
}
