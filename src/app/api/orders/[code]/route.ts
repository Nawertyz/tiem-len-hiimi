import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reconcileOneOrderByCode } from "@/lib/reconcile";

export async function GET(_req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });

  const order = await prisma.order.findUnique({ where: { code: params.code } });
  if (!order || order.userId !== user.id) return NextResponse.json({ message: "Not found" }, { status: 404 });
  // Auto đối soát ngầm (không lộ endpoint /api/reconcile cho khách)
  if (order.depositChannel === "TIMO") {
    try {
      await reconcileOneOrderByCode(order.code);
    } catch (e) {
      console.error("reconcile failed", e);
    }
  }

  const fresh = await prisma.order.findUnique({ where: { code: params.code } });
  const o = fresh || order;


  return NextResponse.json({
    code: o.code,
    status: o.status,
    itemsTotal: (o as any).itemsTotal ?? o.total,
    shippingFee: (o as any).shippingFee ?? 0,
    total: o.total,
    depositAmount: o.depositAmount,
    remainingAmount: o.remainingAmount,
    shippingPhone: o.shippingPhone,
    depositChannel: o.depositChannel,
    paymentMethod: o.paymentMethod,
    createdAt: o.createdAt,
  });
}
