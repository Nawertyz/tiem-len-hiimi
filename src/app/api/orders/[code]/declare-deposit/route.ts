import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  payerName: z.string().max(80).optional().nullable(),
});

export async function POST(req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });

  const order = await prisma.order.findUnique({ where: { code: params.code } });
  if (!order || order.userId !== user.id) return NextResponse.json({ message: "Not found" }, { status: 404 });

  const isFullTransfer = order.paymentMethod === "BANK_TRANSFER" && order.remainingAmount === 0;

  // Không bắt buộc người dùng gửi bill.
  // Endpoint này chỉ ghi nhận tên người chuyển (nếu có) và đánh dấu "đang chờ hệ thống xác nhận".
  const allowedStatuses = isFullTransfer
    ? ["CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_GIAO_DICH"]
    : ["CHO_COC", "CHO_DUYET_COC"];

  if (!allowedStatuses.includes(order.status)) {
    return NextResponse.json({ message: "Đơn không ở trạng thái chờ xác nhận" }, { status: 400 });
  }

  const nextStatus = isFullTransfer ? "CHO_DUYET_GIAO_DICH" : "CHO_DUYET_COC";

  await prisma.order.update({
    where: { code: params.code },
    data: {
      status: nextStatus,
      payerName: parsed.data.payerName ?? undefined,
      depositDeclaredAt: new Date(),
      depositChannel: "TIMO",
      events: { create: [{ type: "DEPOSIT_DECLARED" }] },
    },
  });

  return NextResponse.json({ ok: true });
}
