import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import nodemailer from "nodemailer";
import { makeResetToken } from "@/lib/passwordReset";

// Best-effort rate limit (per server instance)
// NOTE: production nên dùng DB/Redis để chuẩn hơn.
const COOLDOWN_MS = 2 * 60 * 1000;
const lastSentByEmail = new Map<string, number>();

const schema = z.object({
  email: z
    .string()
    .email()
    .transform((v) => v.trim().toLowerCase())
    // ✅ Quên mật khẩu chỉ áp dụng USER -> yêu cầu gmail
    .refine((v) => v.endsWith("@gmail.com"), { message: "Email phải kết thúc bằng @gmail.com" }),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Email không hợp lệ" }, { status: 400 });
  }

  const { email } = parsed.data;

  // ✅ Cooldown 2 phút chống spam
  const now = Date.now();
  const last = lastSentByEmail.get(email) || 0;
  if (now - last < COOLDOWN_MS) {
    const remainSec = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
    return NextResponse.json({ ok: false, message: `Vui lòng chờ ${remainSec}s trước khi gửi lại.` }, { status: 429 });
  }
  lastSentByEmail.set(email, now);

  const user = await prisma.user.findUnique({ where: { email } });

  // ✅ Không lộ email tồn tại hay không
  if (!user) {
    return NextResponse.json({ ok: true, message: "Nếu email tồn tại, link đặt lại mật khẩu sẽ được gửi." });
  }

  // ✅ Admin không dùng quên mật khẩu qua email
  if (user.role === "ADMIN") {
    return NextResponse.json(
      { ok: false, message: "Tài khoản quản trị vui lòng liên hệ kỹ thuật để reset mật khẩu." },
      { status: 400 }
    );
  }

  const token = makeResetToken(email, 30);

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const userMail = process.env.SMTP_USER;
  const passMail = process.env.SMTP_PASS;
  // MAIL_FROM nên là dạng: "Tiệm Len Hiimi <nawertyz10@gmail.com>"
  const fromHeader =
    process.env.MAIL_FROM ||
    `Tiệm Len Hiimi <${userMail || "nawertyz10@gmail.com"}>`;

  if (!host || !userMail || !passMail) {
    console.error("Missing SMTP env. Need SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS");
    return NextResponse.json(
      { ok: false, message: "Hệ thống chưa cấu hình gửi email (SMTP). Vui lòng liên hệ admin." },
      { status: 500 }
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user: userMail, pass: passMail },
  });

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.APP_URL ||
    new URL(req.url).origin;

  const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(token)}`;

  try {
    await transporter.sendMail({
      // ✅ Tránh lỗi hiển thị "Tiệm Len Hiimi>" do lồng dấu <>
      from: fromHeader,
      to: email,
      subject: "Đặt lại mật khẩu",
      text:
        `Xin chào,\n\n` +
        `Bạn vừa yêu cầu đặt lại mật khẩu. Mở link sau để tạo mật khẩu mới (hết hạn sau 30 phút):\n` +
        `${resetUrl}\n\n` +
        `Nếu bạn không yêu cầu, hãy bỏ qua email này.\n\n` +
        `Tiệm Len Hiimi`,
    });
  } catch (e: any) {
    console.error("sendMail failed:", e);
    return NextResponse.json({ ok: false, message: "Không gửi được email. Vui lòng thử lại sau." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: "Nếu email tồn tại, link đặt lại mật khẩu sẽ được gửi." });
}
