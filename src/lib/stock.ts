import { prisma } from "@/lib/prisma";

/**
 * Trừ tồn kho cho 1 đơn hàng.
 * - Chỉ trừ 1 lần: dùng order.stockDeductedAt để chống trừ trùng.
 * - Nếu thiếu hàng (tồn < qty) sẽ throw OUT_OF_STOCK.
 */
export async function deductStockForOrder(code: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { code },
      include: { items: true },
    });

    if (!order) return { ok: false as const, reason: "ORDER_NOT_FOUND" };
    if (order.stockDeductedAt) return { ok: true as const, already: true as const };

    // Trừ tồn từng sản phẩm, có check quantity >= quantity (OrderItem dùng field `quantity`)
    for (const it of order.items) {
      const updated = await tx.product.updateMany({
        where: { id: it.productId, quantity: { gte: it.quantity } },
        data: { quantity: { decrement: it.quantity } },
      });
      if (updated.count === 0) {
        throw new Error("OUT_OF_STOCK");
      }
    }

    await tx.order.update({
      where: { code },
      data: { stockDeductedAt: new Date() },
    });

    return { ok: true as const, already: false as const };
  });
}
