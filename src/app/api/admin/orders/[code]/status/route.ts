import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  status: z.enum(["DANG_LAM_HANG", "DANG_GIAO", "HOAN_TAT"]),
});

export async function PATCH(req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });

  const order = await prisma.order.findUnique({ where: { code: params.code } });
  if (!order) return NextResponse.json({ message: "Not found" }, { status: 404 });

  // enforce transitions
  const next = parsed.data.status;
  if (next === "DANG_LAM_HANG" && !["DA_XAC_NHAN_GIAO_DICH", "DA_COC"].includes(order.status)) {
    return NextResponse.json({ message: "Chỉ bắt đầu làm hàng sau khi đã xác nhận giao dịch" }, { status: 400 });
  }
  if (next === "DANG_GIAO" && order.status !== "DANG_LAM_HANG") return NextResponse.json({ message: "Chỉ chuyển đang giao sau khi đang làm hàng" }, { status: 400 });
  if (next === "HOAN_TAT" && order.status !== "DANG_GIAO") return NextResponse.json({ message: "Chỉ hoàn tất sau khi đang giao" }, { status: 400 });

  const now = new Date();
  await prisma.order.update({
    where: { code: params.code },
    data: {
      status: next,
      // Nếu chuyển sang đang giao mà chưa có mốc làm hàng, tự đánh dấu đã làm xong
      makingStartedAt:
        next === "DANG_LAM_HANG"
          ? now
          : next === "DANG_GIAO" && !order.makingStartedAt
          ? now
          : order.makingStartedAt,
      shippedAt: next === "DANG_GIAO" ? now : order.shippedAt,
      completedAt: next === "HOAN_TAT" ? new Date() : order.completedAt,
      events: {
        create: [
          ...(next === "DANG_LAM_HANG" ? [{ type: "MAKING_STARTED" as const }] : []),
          ...(next === "DANG_GIAO" ? [{ type: "SHIPPED" as const }] : []),
          ...(next === "HOAN_TAT" ? [{ type: "COMPLETED" as const }] : []),
        ],
      },
    },
  });

  return NextResponse.json({ ok: true });
}
