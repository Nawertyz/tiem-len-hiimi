import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendAdminOrderPaidEmail } from "@/lib/adminOrderEmail";



// Email admin dùng template đẹp tại src/lib/adminOrderEmail.ts

export async function PATCH(_req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const order = await prisma.order.findUnique({ where: { code: params.code } });
  if (!order) return NextResponse.json({ message: "Not found" }, { status: 404 });
  // Cho phép duyệt tay trong các trạng thái chờ (cọc hoặc giao dịch)
  const allowed = ["CHO_COC", "CHO_DUYET_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"];
  if (!allowed.includes(order.status)) {
    return NextResponse.json({ message: "Không ở trạng thái chờ duyệt" }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      const fresh = await tx.order.findUnique({ where: { code: params.code }, include: { items: true } });
      if (!fresh) throw new Error("NOT_FOUND");

      const allowed = ["CHO_COC", "CHO_DUYET_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"];
      if (!allowed.includes(fresh.status)) throw new Error("NOT_ALLOWED");

      if (!fresh.stockDeductedAt) {
        for (const it of fresh.items) {
          const ok = await tx.product.updateMany({
            where: { id: it.productId, quantity: { gte: it.quantity } },
            data: { quantity: { decrement: it.quantity } },
          });
          if (ok.count === 0) throw new Error("OUT_OF_STOCK");
        }
      }

      await tx.order.update({
        where: { code: params.code },
        data: {
          status: "DA_XAC_NHAN_GIAO_DICH",
          depositApprovedAt: new Date(),
          stockDeductedAt: fresh.stockDeductedAt ? fresh.stockDeductedAt : new Date(),
          events: { create: [{ type: "DEPOSIT_APPROVED", note: "Admin approve" }] },
        },
      });
    });

    // ✅ Fail-safe: gửi email nền, KHÔNG await để không ảnh hưởng luồng duyệt/đối soát
    setTimeout(() => {
      sendAdminOrderPaidEmail(params.code, "MANUAL").catch(() => {});
    }, 0);

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (String(e?.message || "") === "OUT_OF_STOCK") {
      return NextResponse.json({ message: "Vượt số lượng tồn kho. Không thể duyệt." }, { status: 400 });
    }
    if (String(e?.message || "") === "NOT_ALLOWED") {
      return NextResponse.json({ message: "Không ở trạng thái chờ duyệt" }, { status: 400 });
    }
    if (String(e?.message || "") === "NOT_FOUND") {
      return NextResponse.json({ message: "Not found" }, { status: 404 });
    }
    console.error(e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
