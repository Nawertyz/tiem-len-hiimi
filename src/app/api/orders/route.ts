import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { roundToThousand } from "@/lib/money";
import { getViettelPostShippingFee } from "@/lib/viettelpost";
import { toPublicAbsoluteUrl } from "@/lib/url";

const schema = z.object({
  items: z.array(z.object({ productId: z.string(), qty: z.number().int().min(1) })).min(1),
  shippingName: z
    .string()
    .min(1)
    .refine((v) => /^[A-Za-zÀ-ỹ]+(?:\s+[A-Za-zÀ-ỹ]+)*$/.test(v.trim()), {
      message: "Tên người nhận không hợp lệ",
    }),
  shippingPhone: z
    .string()
    .refine((v) => /^0\d{9}$/.test(v.trim()), {
      message: "Số điện thoại không hợp lệ",
    }),
  shippingAddress: z.string().min(5),
  addressParts: z
    .object({
      provinceCode: z.string().optional(),
      districtCode: z.string().optional(),
      wardCode: z.string().optional(),
      street: z.string().optional(),
      suggestedAddress: z.string().optional(),
    })
    .optional(),
  note: z.string().optional().nullable(),
  paymentMethod: z.enum(["COD", "BANK_TRANSFER"]),
});

function makeCode() {
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `HIIMI${rand}`;
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });

  // ✅ Validate địa chỉ theo cấp (bắt buộc)
  const ap = parsed.data.addressParts;
  if (!ap?.provinceCode || !ap?.districtCode || !ap?.wardCode || !ap?.street?.trim()) {
    return NextResponse.json(
      { message: "Vui lòng chọn đầy đủ Tỉnh/TP → Quận/Huyện → Phường/Xã và nhập Số nhà + Tên đường." },
      { status: 400 }
    );
  }

  const productIds = parsed.data.items.map(x => x.productId);
  const products = await prisma.product.findMany({ where: { id: { in: productIds }, isActive: true } });
  if (products.length !== productIds.length) return NextResponse.json({ message: "Có sản phẩm không hợp lệ" }, { status: 400 });

  // Kiểm tra tồn kho
  for (const it of parsed.data.items) {
    const p: any = products.find((x) => x.id === it.productId);
    if (!p) return NextResponse.json({ message: "Có sản phẩm không hợp lệ" }, { status: 400 });
    const avail = typeof p.quantity === "number" ? p.quantity : 0;
    if (it.qty > avail) {
      return NextResponse.json({ message: `Sản phẩm "${p.name}" không đủ tồn kho (còn ${avail})` }, { status: 400 });
    }
  }

  const itemsTotal = parsed.data.items.reduce((sum, it) => {
    const p: any = products.find((x) => x.id === it.productId)!;

    const unitPrice =
      p.wholesalePrice && p.wholesaleQty && it.qty >= p.wholesaleQty ? p.wholesalePrice : p.price;

    return sum + unitPrice * it.qty;
  }, 0);

  // ✅ Tính phí ship bằng ViettelPost (server-side). Không lộ hãng vận chuyển ra client.
  // NOTE: provinceCode/districtCode hiện đang là string -> convert sang number (ID theo ViettelPost).
  const receiverProvinceId = Number(ap.provinceCode);
  const receiverDistrictId = Number(ap.districtCode);
  const receiverWardId = ap.wardCode ? Number(ap.wardCode) : undefined;

  // Tính tổng gram
  const totalGram = parsed.data.items.reduce((sum, it) => {
    const p: any = products.find((x) => x.id === it.productId)!;
    const g = Number(p.weightGram || 0);
    return sum + g * it.qty;
  }, 0);

  if (!totalGram || totalGram <= 0) {
    return NextResponse.json(
      { message: "Sản phẩm chưa có cân nặng (gram). Vui lòng liên hệ shop." },
      { status: 400 }
    );
  }

  let shippingFee = 0;
  try {
    shippingFee = await getViettelPostShippingFee({
      receiverProvinceId,
      receiverDistrictId,
      receiverWardId,
      productWeightGram: totalGram,
      productPrice: itemsTotal,
      moneyCollection: 0,
    });
  } catch (e) {
    console.error("getViettelPostShippingFee failed:", e);
    return NextResponse.json(
      { message: "Chưa tính được phí ship (ViettelPost). Vui lòng thử lại sau." },
      { status: 503 }
    );
  }

  const total = itemsTotal + shippingFee;

  const paymentMethod = parsed.data.paymentMethod;

  let depositAmount: number;
  let remainingAmount: number;

  if (paymentMethod === "COD") {
    // COD: cọc 30%, còn lại thanh toán khi nhận hàng
    depositAmount = roundToThousand(total * 0.3);
    remainingAmount = total - depositAmount;
  } else {
    // Chuyển khoản: thanh toán đủ 100%
    depositAmount = total;
    remainingAmount = 0;
  }

  // Trạng thái khởi tạo tuỳ theo hình thức thanh toán
  // - COD: CHO_COC (cọc 30%)
  // - BANK_TRANSFER: CHO_XAC_NHAN_GIAO_DICH (chuyển khoản 100%)
  const initStatus = paymentMethod === "BANK_TRANSFER" ? "CHO_XAC_NHAN_GIAO_DICH" : "CHO_COC";

  // unique code (simple retry)
  let code = makeCode();
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.order.findUnique({ where: { code } });
    if (!exists) break;
    code = makeCode();
  }

  const created = await prisma.$transaction(async (tx) => {
    return tx.order.create({
      data: {
        code,
        userId: user.id,
        itemsTotal,
        shippingFee,
        total,
        depositAmount,
        remainingAmount,
        paymentMethod,
        shippingName: parsed.data.shippingName,
        shippingPhone: parsed.data.shippingPhone,
        shippingAddress: parsed.data.shippingAddress,
        note: parsed.data.note ?? undefined,
        status: initStatus,
        depositChannel: "TIMO",
        items: {
          create: parsed.data.items.map((it) => {
            const p = products.find((x) => x.id === it.productId)!;
            const imgs: string[] = JSON.parse(p.imagesJson || "[]");
            const img0 = imgs[0] ? toPublicAbsoluteUrl(imgs[0]) || imgs[0] : "";
            return {
              productId: p.id,
              nameSnapshot: p.name,
              priceSnapshot: p.price,
              quantity: it.qty,
              // ✅ Lưu snapshot ưu tiên URL tuyệt đối để email tải được ảnh
              imageSnapshot: img0,
            };
          }),
        },
        events: { create: [{ type: "PLACED" }] },
      },
      select: { code: true },
    });
  });

  return NextResponse.json({ code: created.code });
}
