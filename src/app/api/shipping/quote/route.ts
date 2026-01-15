import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { getViettelPostShippingFee } from "@/lib/viettelpost";

const schema = z.object({
  // ID theo ViettelPost (số). Ở frontend đang giữ dạng string -> gửi lên rồi server Number()
  receiverProvinceId: z.number().int().positive(),
  receiverDistrictId: z.number().int().positive(),
  // ward thường không bắt buộc khi tính cước; nếu có ID ward thì giữ lại để sau dùng tạo vận đơn
  receiverWardId: z.number().int().positive().optional(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        qty: z.number().int().min(1),
      })
    )
    .min(1),
  // tổng tiền hàng (VNĐ) để tính cước/khai giá (server sẽ tự tính lại để chống sửa)
  itemsTotal: z.number().int().nonnegative().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, message: "Dữ liệu không hợp lệ" }, { status: 400 });
    }

    const { receiverProvinceId, receiverDistrictId, receiverWardId, items } = parsed.data;

    // 1) Lấy sản phẩm + gram (chỉ server biết)
    const productIds = items.map((i) => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, price: true, wholesalePrice: true, wholesaleQty: true, weightGram: true },
    });

    if (products.length !== productIds.length) {
      return NextResponse.json({ ok: false, message: "Có sản phẩm không hợp lệ" }, { status: 400 });
    }

    // 2) Tính tổng gram + tổng tiền hàng (server tự tính, client không sửa được)
    const pMap = new Map(products.map((p) => [p.id, p]));
    let totalGram = 0;
    let itemsTotal = 0;

    for (const it of items) {
      const p = pMap.get(it.productId)!;
      const g = Number(p.weightGram || 0);

      if (g <= 0) {
        return NextResponse.json(
          { ok: false, message: "Sản phẩm chưa có cân nặng (gram). Vui lòng liên hệ shop." },
          { status: 400 }
        );
      }

      totalGram += g * it.qty;

      // giá sỉ nếu có khai báo theo sản phẩm và đủ số lượng
      const unitPrice =
        p.wholesalePrice && p.wholesaleQty && it.qty >= p.wholesaleQty ? p.wholesalePrice : p.price;

      itemsTotal += unitPrice * it.qty;
    }

    // 3) Gọi ViettelPost tính phí (lib đã có fallback estimate khi thiếu env / lỗi API)
    const fee = await getViettelPostShippingFee({
      receiverProvinceId,
      receiverDistrictId,
      receiverWardId,
      productWeightGram: totalGram,
      productPrice: itemsTotal,
      moneyCollection: 0,
    });

    const feeNumber = typeof fee === "number" ? fee : Number((fee as any)?.fee ?? fee);

    if (!Number.isFinite(feeNumber) || feeNumber <= 0) {
      return NextResponse.json(
        { ok: false, message: "Chưa tính được phí ship. Vui lòng thử lại." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      fee: feeNumber,
      totalGram,
      itemsTotal,
    });
  } catch (err: any) {
    console.error("shipping quote error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message ?? "Chưa tính được phí ship. Vui lòng thử lại." },
      { status: 503 }
    );
  }
}
