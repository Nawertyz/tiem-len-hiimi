import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import bcrypt from "bcryptjs";

const schema = z.object({
  newEmail: z.string().email(),
  currentPassword: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const newEmail = parsed.data.newEmail.trim().toLowerCase();
  const currentPassword = parsed.data.currentPassword;

  // Theo yêu cầu: email bắt buộc gmail
  if (!newEmail.endsWith("@gmail.com")) {
    return NextResponse.json({ message: "Email phải kết thúc bằng @gmail.com" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) {
    return NextResponse.json({ message: "Mật khẩu hiện tại không đúng" }, { status: 400 });
  }

  const existed = await prisma.user.findUnique({ where: { email: newEmail } });
  if (existed) {
    return NextResponse.json({ message: "Email này đã được sử dụng" }, { status: 400 });
  }

  await prisma.user.update({ where: { id: user.id }, data: { email: newEmail } });

  // Session đang dùng email cũ. Frontend sẽ signOut và yêu cầu đăng nhập lại.
  return NextResponse.json({ ok: true });
}
