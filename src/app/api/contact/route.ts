import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

export async function POST(req: Request) {
  try {
    const { name, phone, message } = await req.json();

    if (!name || !phone || !message) {
      return NextResponse.json({ ok: false, error: "Thiếu thông tin" }, { status: 400 });
    }

    const to = process.env.CONTACT_EMAIL_TO;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;

    if (!to || !user || !pass || !host) {
      console.error("Missing SMTP env vars");
      return NextResponse.json({ ok: false, error: "Server chưa cấu hình email" }, { status: 500 });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    const text = [
      `Tên: ${name}`,
      `SĐT: ${phone}`,
      "",
      "Nội dung:",
      message,
    ].join("\n");

    await transporter.sendMail({
      from: `"Tiệm len Hiimi" <${user}>`,
      to,
      subject: "Liên hệ mới từ website",
      text,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Contact error", err);
    return NextResponse.json({ ok: false, error: "Lỗi server" }, { status: 500 });
  }
}
