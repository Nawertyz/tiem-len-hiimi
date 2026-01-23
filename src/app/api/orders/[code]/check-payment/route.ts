import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reconcileOrderTimo } from "@/lib/reconcile";

// ✅ Đối soát + gửi email (nodemailer) cần chạy Node runtime
export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const order = await prisma.order.findUnique({
    where: { code: params.code },
    select: { id: true, userId: true, status: true },
  });
  if (!order) return NextResponse.json({ message: "Not found" }, { status: 404 });

  // @ts-expect-error role
  const isAdmin = session?.user?.role === "ADMIN";

  if (!isAdmin) {
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user || user.id !== order.userId) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  try {
    const r = await reconcileOrderTimo(params.code);
    return NextResponse.json({ ok: true, matched: r.matched });
  } catch (e: any) {
    console.error("check-payment error:", e);
    return NextResponse.json({ ok: false, message: "Server error" }, { status: 500 });
  }
}
