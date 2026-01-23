import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { generateOtpCode, hashOtp } from "@/lib/otp";
import { sendRegisterOtpEmail } from "@/lib/otpEmail";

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

  // ✅ Không tạo user ngay. Gửi OTP để xác nhận email tránh fake email.
  const passwordHash = await bcrypt.hash(password, 10);

  const otpLength: 6 | 8 = (process.env.OTP_LENGTH === "8" ? 8 : 6) as any;
  const code = generateOtpCode(otpLength);
  const codeHash = await hashOtp(code);

  const expiresMinutes = Number(process.env.OTP_EXPIRES_MINUTES || 10);
  const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);

  // Upsert theo email: mỗi lần đăng ký lại sẽ ghi đè OTP cũ
  await prisma.emailOtp.upsert({
    where: { email },
    update: {
      name: name ?? undefined,
      passwordHash,
      codeHash,
      expiresAt,
      attempts: 0,
    },
    create: {
      email,
      name: name ?? undefined,
      passwordHash,
      codeHash,
      expiresAt,
      attempts: 0,
    },
  });

  await sendRegisterOtpEmail({ to: email, code, expiresMinutes });

  return NextResponse.json({ ok: true, requiresOtp: true });
}
