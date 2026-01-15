import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(_req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const order = await prisma.order.findUnique({ where: { code: params.code } });
  if (!order) return NextResponse.json({ message: "Not found" }, { status: 404 });
  const allowed = ["CHO_COC", "CHO_XAC_NHAN_GIAO_DICH", "CHO_DUYET_COC", "CHO_DUYET_GIAO_DICH"];
  if (!allowed.includes(order.status)) {
    return NextResponse.json({ message: "Không ở trạng thái chờ duyệt" }, { status: 400 });
  }

  await prisma.order.update({
    where: { code: params.code },
    data: {
      status: "HUY",
      events: { create: [{ type: "CANCELED", note: "REJECTED" }] },
    },
  });

  return NextResponse.json({ ok: true });
}
