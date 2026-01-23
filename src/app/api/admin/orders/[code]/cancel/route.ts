import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendCustomerOrderCanceledEmail } from "@/lib/customerOrderCanceledEmail";

export const runtime = "nodejs";

export async function PATCH(req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);

  // ✅ check role admin (không cần @ts-expect-error)
  const role = (session as any)?.user?.role;
  if (!session?.user || role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  // ✅ bắt buộc lý do huỷ
  const body = await req.json().catch(() => ({} as any));
  const reason = String(body?.reason ?? "").trim();
  if (!reason) {
    return NextResponse.json({ message: "Vui lòng nhập lý do hủy đơn." }, { status: 400 });
  }

  const code = String(params.code || "").trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { code },
    include: { items: true },
  });

  if (!order) return NextResponse.json({ message: "Not found" }, { status: 404 });
  if (order.status === "HUY") return NextResponse.json({ ok: true });

  try {
    await prisma.$transaction(async (tx) => {
      const fresh = await tx.order.findUnique({ where: { code }, include: { items: true } });
      if (!fresh) throw new Error("NOT_FOUND");
      if (fresh.status === "HUY") return;

      // Nếu đã trừ kho thì cộng lại khi hủy
      if (fresh.stockDeductedAt) {
        for (const it of fresh.items) {
          await tx.product.update({
            where: { id: it.productId },
            data: { quantity: { increment: it.quantity } },
          });
        }
      }

      await tx.order.update({
        where: { code },
        data: {
          status: "HUY",
          events: { create: [{ type: "CANCELED", note: reason }] },
        },
      });
    });

    // ✅ Gửi email thông báo huỷ cho khách (nếu có)
    if (order.userId) {
      const user = await prisma.user.findUnique({
        where: { id: order.userId },
        select: { email: true },
      });

      if (user?.email) {
        await sendCustomerOrderCanceledEmail({
          to: user.email,
          orderCode: code,
          reason,
        }).catch(() => {});
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
