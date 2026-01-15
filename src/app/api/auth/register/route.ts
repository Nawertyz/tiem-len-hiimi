import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()).refine((v) => v.endsWith("@gmail.com"), { message: "Email phải kết thúc bằng @gmail.com" }),
  name: z.string().max(80).optional().nullable(),
  password: z.string().min(8),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });
  }
  const { email, name, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return NextResponse.json({ message: "Email đã tồn tại" }, { status: 409 });

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({ data: { email, name: name ?? undefined, passwordHash, role: "USER" } });

  return NextResponse.json({ ok: true });
}
