import nodemailer from "nodemailer";

function getSmtp() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
  if (!user || !pass || !host) return null;
  return { user, pass, host, port };
}

function escapeHtml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;");
}

export async function sendRegisterOtpEmail(opts: {
  to: string;
  code: string;
  expiresMinutes: number;
}) {
  const smtp = getSmtp();
  if (!smtp) return;

  const subject = `[Hiimi] Mã xác nhận đăng ký: ${opts.code}`;

  const html = `
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <div style="margin:0;padding:0;background:#f6f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f7fb;padding:24px 0">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #eee">
            <tr>
              <td style="padding:18px 20px;background:linear-gradient(90deg,#ff4d9a,#ff8fc4);color:#fff">
                <div style="font-size:18px;font-weight:950">Tiệm Len Hiimi</div>
                <div style="font-size:13px;opacity:.95;margin-top:4px">Xác nhận email đăng ký</div>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 20px">
                <div style="font-size:15px;line-height:1.6">
                  Mã OTP của bạn là:
                </div>
                <div style="margin:14px 0 10px;font-size:28px;letter-spacing:6px;font-weight:950;text-align:center;background:#fff1f2;border:1px solid #fecdd3;color:#be123c;border-radius:16px;padding:14px 10px">
                  ${escapeHtml(opts.code)}
                </div>
                <div style="font-size:13px;color:#6b7280;line-height:1.6">
                  Mã có hiệu lực trong <b>${opts.expiresMinutes} phút</b>. Nếu bạn không thực hiện đăng ký, có thể bỏ qua email này.
                </div>
                <div style="margin-top:16px;font-size:12px;color:#9ca3af;line-height:1.5">Email tự động từ hệ thống Tiệm Len Hiimi.</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </div>
  `;

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: { user: smtp.user, pass: smtp.pass },
  });

  await transporter.sendMail({
    from: process.env.MAIL_FROM || smtp.user,
    to: opts.to,
    subject,
    html,
  });
}
