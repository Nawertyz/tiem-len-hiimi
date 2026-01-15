import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  price: z.number().int().nonnegative(),
  quantity: z.number().int().nonnegative(),
  description: z.string().min(1),
  category: z.string().min(1),
  images: z.array(z.string()).min(1),
  isActive: z.boolean().optional().default(true),
  wholesalePrice: z.number().int().optional().nullable(),
  wholesaleQty: z.number().int().optional().nullable(),
  weightGram: z.number().int().min(1, "Cân nặng (gram) phải >= 1"),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const products = await prisma.product.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(products);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const created = await prisma.product.create({
    data: {
      name: parsed.data.name,
      slug: parsed.data.slug,
      price: parsed.data.price,
      quantity: parsed.data.quantity,
      description: parsed.data.description,
      category: parsed.data.category,
      imagesJson: JSON.stringify(parsed.data.images),
      isActive: parsed.data.isActive,
      wholesalePrice: parsed.data.wholesalePrice ?? undefined,
      wholesaleQty: parsed.data.wholesaleQty ?? undefined,
      weightGram: parsed.data.weightGram, // ✅ lưu cân nặng
    },
    select: { id: true },
  });

  return NextResponse.json({ id: created.id });
}
