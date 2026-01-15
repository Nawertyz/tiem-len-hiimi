import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { verifyResetToken } from "@/lib/passwordReset";

const schema = z.object({
  token: z.string().min(10),
  password: z.string().min(8),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const { token, password } = parsed.data;
  const v = verifyResetToken(token);
  if (!v.ok) {
    return NextResponse.json({ message: "Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: v.email } });
  if (!user) {
    return NextResponse.json({ message: "Tài khoản không tồn tại" }, { status: 404 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.update({ where: { email: v.email }, data: { passwordHash } });

  return NextResponse.json({ ok: true });
}
