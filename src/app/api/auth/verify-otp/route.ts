import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyOtp } from "@/lib/otp";

const schema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  otp: z.string().min(4).max(10),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const { email, otp } = parsed.data;

  const rec = await prisma.emailOtp.findUnique({ where: { email } });
  if (!rec) {
    return NextResponse.json({ message: "OTP không tồn tại hoặc đã hết hạn" }, { status: 400 });
  }

  if (rec.expiresAt && rec.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ message: "OTP đã hết hạn. Vui lòng đăng ký lại" }, { status: 400 });
  }

  const maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS || 5);
  if ((rec.attempts ?? 0) >= maxAttempts) {
    return NextResponse.json({ message: "Bạn nhập sai quá nhiều lần. Vui lòng đăng ký lại" }, { status: 429 });
  }

  const ok = await verifyOtp(otp, rec.codeHash);
  if (!ok) {
    await prisma.emailOtp.update({ where: { email }, data: { attempts: (rec.attempts ?? 0) + 1 } });
    return NextResponse.json({ message: "OTP không đúng" }, { status: 400 });
  }

  // ✅ Tạo user thật
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    await prisma.emailOtp.delete({ where: { email } }).catch(() => null);
    return NextResponse.json({ ok: true });
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.create({
      data: {
        email,
        name: rec.name ?? undefined,
        passwordHash: rec.passwordHash,
        role: "USER",
      },
    });
    await tx.emailOtp.delete({ where: { email } });
  });

  return NextResponse.json({ ok: true });
}
