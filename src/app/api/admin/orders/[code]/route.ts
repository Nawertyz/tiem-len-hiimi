import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const order = await prisma.order.findUnique({
    where: { code: params.code },
    include: {
      items: {
        select: {
          id: true,
          productId: true,
          nameSnapshot: true,
          priceSnapshot: true,
          quantity: true,
          imageSnapshot: true,
        },
      },
      events: {
        where: { type: "CANCELED" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { note: true },
      },
    },
  });
  if (!order) return NextResponse.json({ message: "Not found" }, { status: 404 });

  return NextResponse.json({
    code: order.code,
    status: order.status,
    total: order.total,
    depositAmount: order.depositAmount,
    remainingAmount: order.remainingAmount,
    depositChannel: order.depositChannel,
    paymentMethod: order.paymentMethod,
    payerName: order.payerName,
    depositProofUrl: order.depositProofUrl,
    shippingName: order.shippingName,
    shippingPhone: order.shippingPhone,
    shippingAddress: order.shippingAddress,
    note: order.note,
    items: order.items,
    cancelReason: order.events?.[0]?.note || null,
  });
}
