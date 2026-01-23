import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: { code: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });

  const code = String(params.code || "").trim().toUpperCase();

  const order = await prisma.order.findUnique({
    where: { code },
    include: { items: true },
  });

  if (!order || order.userId !== user.id) return NextResponse.json({ message: "Not found" }, { status: 404 });

  const productIds = Array.from(new Set(order.items.map((i) => i.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, name: true, slug: true, price: true, quantity: true, imagesJson: true, wholesalePrice: true, wholesaleQty: true },
  });
  const pmap = new Map(products.map((p) => [p.id, p]));

  const items = order.items.map((it) => {
    const p = pmap.get(it.productId);

    let image = it.imageSnapshot || "";
    if (p?.imagesJson) {
      try {
        const arr = JSON.parse(p.imagesJson);
        if (Array.isArray(arr) && arr[0]) image = String(arr[0]);
      } catch {}
    }

    return {
      productId: it.productId,
      name: p?.name ?? it.nameSnapshot,
      price: p?.price ?? it.priceSnapshot,
      image,
      slug: p?.slug ?? "",
      stock: p?.quantity,
      wholesalePrice: p?.wholesalePrice ?? null,
      wholesaleQty: p?.wholesaleQty ?? null,
      qty: it.quantity,
    };
  });

  return NextResponse.json({ items });
}
