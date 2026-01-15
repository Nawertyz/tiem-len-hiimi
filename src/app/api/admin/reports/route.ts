import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const fromStr = url.searchParams.get("from");
  const toStr = url.searchParams.get("to");

  const now = new Date();
  const from = fromStr ? startOfDay(new Date(fromStr)) : startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
  const to = toStr ? endOfDay(new Date(toStr)) : endOfDay(now);

  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: from, lte: to } },
    include: { items: true },
    orderBy: { createdAt: "asc" },
  });

  // ✅ Doanh thu chỉ tính khi đơn hàng HOÀN TẤT (đã giao đến tay người nhận)
  const shippedOrders = orders.filter((o) => o.status === "HOAN_TAT");
  const revenueTotal = shippedOrders.reduce((s, o) => s + o.total, 0);

  // daily series
  const revenueByDay = new Map<string, number>();
  const ordersByDay = new Map<string, number>();
  for (const o of shippedOrders) {
    const key = ymd(new Date(o.createdAt));
    revenueByDay.set(key, (revenueByDay.get(key) || 0) + o.total);
    ordersByDay.set(key, (ordersByDay.get(key) || 0) + 1);
  }

  const series = Array.from(new Set([...revenueByDay.keys(), ...ordersByDay.keys()]))
    .sort()
    .map((day) => ({
      day,
      revenue: revenueByDay.get(day) || 0,
      orders: ordersByDay.get(day) || 0,
    }));

  // top products
  const qtyByProduct = new Map<string, number>();
  for (const o of shippedOrders) {
    for (const it of o.items) {
      qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) || 0) + it.quantity);
    }
  }
  const topIds = Array.from(qtyByProduct.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => id);
  const products = topIds.length
    ? await prisma.product.findMany({ where: { id: { in: topIds } } })
    : [];
  const topProducts = topIds.map((id) => {
    const p = products.find((x) => x.id === id);
    return { productId: id, name: p?.name || "(Sản phẩm)", qty: qtyByProduct.get(id) || 0, stock: p?.quantity ?? 0 };
  });

  // status counts
  const statusCounts: Record<string, number> = {};
  for (const o of orders) statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;

  // low stock
  const lowStock = await prisma.product.findMany({
    where: { quantity: { lte: 5 } },
    orderBy: { quantity: "asc" },
    take: 20,
  });

  return NextResponse.json({
    ok: true,
    range: { from: from.toISOString(), to: to.toISOString() },
    revenueTotal,
    orderCount: shippedOrders.length,
    series,
    topProducts,
    statusCounts,
    lowStock: lowStock.map((p) => ({ id: p.id, name: p.name, quantity: p.quantity })),
  });
}
