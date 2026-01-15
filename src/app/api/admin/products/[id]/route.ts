import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  price: z.number().int().nonnegative().optional(),
  quantity: z.number().int().nonnegative().optional(),
  description: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  images: z.array(z.string()).min(1).optional(),
  isActive: z.boolean().optional(),
  wholesalePrice: z.number().int().nullable().optional(),
  wholesaleQty: z.number().int().nullable().optional(),
  weightGram: z.number().int().min(1).optional(), // ✅ FIX: cho phép update cân nặng
});

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  if (!(await requireAdmin())) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const p = await prisma.product.findUnique({ where: { id: params.id } });
  if (!p) return NextResponse.json({ message: "Not found" }, { status: 404 });

  return NextResponse.json({
    ...p,
    images: (() => {
      try {
        return JSON.parse(p.imagesJson || "[]");
      } catch {
        return [];
      }
    })(),
  });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!(await requireAdmin())) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });

  const data: any = { ...parsed.data };
  if (parsed.data.images) data.imagesJson = JSON.stringify(parsed.data.images);
  delete data.images;

  const updated = await prisma.product.update({
    where: { id: params.id },
    data,
    select: { id: true },
  });

  return NextResponse.json({ id: updated.id });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  if (!(await requireAdmin())) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  await prisma.product.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
