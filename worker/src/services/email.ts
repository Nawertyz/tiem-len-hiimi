/**
 * Outgoing email over SMTP (worker-mailer, TCP sockets – replaces nodemailer). When SMTP is not configured or
 * sending fails the message is stored in email_outbox instead of being lost; business operations never fail
 * because of email.
 */
import { WorkerMailer } from 'worker-mailer';
import type { Env } from '../env';

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type Transport = (env: Env, mail: Mail) => Promise<void>;

const smtp: Transport = async (env, mail) => {
  const port = Number.parseInt(env.SMTP_PORT ?? '587', 10);
  const mailer = await WorkerMailer.connect({
    host: env.SMTP_HOST!,
    port,
    secure: port === 465,
    startTls: port !== 465,
    credentials: { username: env.SMTP_USER!, password: env.SMTP_PASS! },
    authType: 'plain',
  });
  try {
    await mailer.send({
      from: { name: env.MAIL_FROM_NAME ?? 'Tiệm Len Hiimi', email: env.SMTP_USER! },
      to: { email: mail.to },
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
  } finally {
    await mailer.close().catch(() => undefined);
  }
};

let override: Transport | null = null;
/** Test hook. */
export const setTransportForTests = (t: Transport | null): void => {
  override = t;
};

export const smtpConfigured = (env: Env): boolean => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

export async function sendMail(env: Env, mail: Mail): Promise<'sent' | 'queued'> {
  const transport = override ?? (smtpConfigured(env) ? smtp : null);
  let error = transport ? null : 'SMTP chưa được cấu hình';
  if (transport) {
    try {
      await transport(env, mail);
      return 'sent';
    } catch (e) {
      error = e instanceof Error ? e.message.slice(0, 300) : 'Gửi email thất bại';
    }
  }
  await env.DB.prepare('INSERT INTO email_outbox (to_email, subject, body_text, last_error) VALUES (?, ?, ?, ?)')
    .bind(mail.to, mail.subject, mail.text, error)
    .run();
  return 'queued';
}

// ------------------------------------------------------------------ templates (solid colours, no gradients)
export const esc = (s: string): string =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const vnd = (n: number): string => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`;

const BRAND = '#9a4430';

export function layout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f6f2ec;font-family:Arial,Helvetica,sans-serif;color:#2b2420">
<div style="max-width:600px;margin:24px auto;background:#ffffff;border:1px solid #e8dfd3;border-radius:12px;overflow:hidden">
<div style="background:${BRAND};color:#ffffff;padding:16px 22px;font-size:18px;font-weight:700">Tiệm Len Hiimi</div>
<div style="padding:22px;line-height:1.6">${bodyHtml}</div>
<div style="padding:12px 22px;border-top:1px solid #efe7dc;color:#7a6e64;font-size:12px">Email tự động từ Tiệm Len Hiimi.</div>
</div></body></html>`;
}

export function otpMail(to: string, code: string, minutes: number): Mail {
  return {
    to,
    subject: `[Hiimi] Mã xác nhận đăng ký: ${code}`,
    html: layout(
      'Xác nhận email đăng ký',
      `<p>Mã xác nhận đăng ký tài khoản của bạn:</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:700;text-align:center;background:#fbf6f0;border:1px solid #e8dfd3;border-radius:10px;padding:12px">${esc(code)}</p>
<p style="color:#6b5f55;font-size:14px">Mã có hiệu lực trong <b>${minutes} phút</b>. Nếu bạn không đăng ký, hãy bỏ qua email này.</p>`,
    ),
    text: `Mã xác nhận đăng ký Tiệm Len Hiimi: ${code}\nHiệu lực ${minutes} phút.`,
  };
}

export function resetMail(to: string, url: string): Mail {
  return {
    to,
    subject: 'Đặt lại mật khẩu – Tiệm Len Hiimi',
    html: layout(
      'Đặt lại mật khẩu',
      `<p>Bạn vừa yêu cầu đặt lại mật khẩu. Bấm nút dưới đây để tạo mật khẩu mới (hết hạn sau 30 phút, chỉ dùng được một lần):</p>
<p><a href="${esc(url)}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:700">Đặt lại mật khẩu</a></p>
<p style="color:#6b5f55;font-size:13px">Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>`,
    ),
    text: `Bạn vừa yêu cầu đặt lại mật khẩu. Mở link sau (hết hạn sau 30 phút, dùng một lần):\n${url}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.\nTiệm Len Hiimi`,
  };
}

export interface MailOrder {
  code: string;
  total: number;
  items_total: number;
  shipping_fee: number;
  deposit_amount: number;
  remaining_amount: number;
  payment_method: string;
  deposit_channel: string;
  payer_name: string | null;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  note: string | null;
  items: { name_snapshot: string; price_snapshot: number; quantity: number; image_snapshot: string }[];
}

function itemsTable(o: MailOrder, baseUrl: string): string {
  const rows = o.items
    .map((it) => {
      const src = it.image_snapshot.startsWith('http') ? it.image_snapshot : baseUrl && it.image_snapshot ? `${baseUrl}${it.image_snapshot}` : '';
      const img = src ? `<img src="${esc(src)}" width="52" height="52" alt="" style="border-radius:8px;object-fit:cover;border:1px solid #e8dfd3;display:block">` : '';
      return `<tr><td style="padding:8px 0;width:60px">${img}</td><td style="padding:8px 10px">${esc(it.name_snapshot)}<div style="color:#7a6e64;font-size:13px">SL: ${it.quantity} × ${vnd(it.price_snapshot)}</div></td><td style="padding:8px 0;text-align:right;white-space:nowrap;font-weight:700">${vnd(it.price_snapshot * it.quantity)}</td></tr>`;
    })
    .join('');
  return `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:12px">${rows}</table>
<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;border-top:1px dashed #e8dfd3;font-size:14px">
<tr><td style="padding:4px 0;color:#6b5f55">Tiền hàng</td><td style="text-align:right">${vnd(o.items_total)}</td></tr>
<tr><td style="padding:4px 0;color:#6b5f55">Phí ship</td><td style="text-align:right">${vnd(o.shipping_fee)}</td></tr>
<tr><td style="padding:4px 0;font-weight:700">Tổng đơn</td><td style="text-align:right;font-weight:700">${vnd(o.total)}</td></tr></table>`;
}

export function adminPaidMail(to: string, o: MailOrder, reason: 'AUTO' | 'MANUAL', baseUrl: string): Mail {
  const full = o.payment_method === 'BANK_TRANSFER' || o.remaining_amount === 0;
  const label = full ? 'Thanh toán 100%' : 'Đã cọc 30%';
  const paid = full ? o.total : o.deposit_amount;
  const adminUrl = baseUrl ? `${baseUrl}/admin/orders/${encodeURIComponent(o.code)}` : '';
  return {
    to,
    subject: `[Hiimi] ${label}: ${o.code} • ${vnd(paid)}`,
    html: layout(
      `Đơn ${o.code}`,
      `<h2 style="margin:0 0 6px;font-size:18px">Đơn ${esc(o.code)} • ${label}</h2>
<p style="margin:0;color:#6b5f55">Nguồn xác nhận: <b>${reason === 'AUTO' ? 'Đối soát tự động' : 'Admin duyệt tay'}</b> • Đã thanh toán: <b>${vnd(paid)}</b>${o.remaining_amount > 0 ? ` • COD còn lại: <b>${vnd(o.remaining_amount)}</b>` : ''}</p>
${o.payer_name ? `<p style="margin:6px 0 0;color:#6b5f55">Người chuyển: <b>${esc(o.payer_name)}</b></p>` : ''}
<div style="margin-top:12px;background:#fbf6f0;border:1px solid #e8dfd3;border-radius:10px;padding:12px">
<b>${esc(o.shipping_name)} • ${esc(o.shipping_phone)}</b><div>${esc(o.shipping_address)}</div>${o.note ? `<div style="color:#6b5f55">Ghi chú: ${esc(o.note)}</div>` : ''}</div>
${adminUrl ? `<p><a href="${esc(adminUrl)}" style="display:inline-block;background:#2b2420;color:#fff;text-decoration:none;padding:9px 14px;border-radius:8px;font-weight:700">Xem đơn trong Admin</a></p>` : ''}
${itemsTable(o, baseUrl)}`,
    ),
    text: [`Đơn ${o.code} • ${label}: ${vnd(paid)}`, `Nguồn: ${reason === 'AUTO' ? 'Đối soát tự động' : 'Admin duyệt tay'}`, `Người nhận: ${o.shipping_name} ${o.shipping_phone}`, o.shipping_address, ...o.items.map((i) => `- ${i.name_snapshot} x${i.quantity}`), `Tổng: ${vnd(o.total)}`].join('\n'),
  };
}

export function customerCanceledMail(to: string, o: MailOrder, reason: string, baseUrl: string): Mail {
  return {
    to,
    subject: `[Hiimi] Đơn ${o.code} đã bị hủy`,
    html: layout(
      `Đơn ${o.code} đã bị hủy`,
      `<h2 style="margin:0 0 8px;font-size:18px">Đơn ${esc(o.code)} đã bị hủy</h2>
<div style="background:#fdf1ef;border:1px solid #f1c9c1;border-radius:10px;padding:12px"><b>Lý do:</b> ${esc(reason)}</div>
<p>Nếu bạn đã chuyển khoản, shop sẽ liên hệ để hoàn tiền. Mọi thắc mắc vui lòng phản hồi email này hoặc nhắn fanpage.</p>
${itemsTable(o, baseUrl)}`,
    ),
    text: `Đơn ${o.code} đã bị hủy.\nLý do: ${reason}\nNếu bạn đã chuyển khoản, shop sẽ liên hệ để hoàn tiền.`,
  };
}

export function contactMail(to: string, name: string, phone: string, message: string): Mail {
  return {
    to,
    subject: 'Liên hệ mới từ website',
    html: layout('Liên hệ mới', `<p><b>Tên:</b> ${esc(name)}<br><b>SĐT:</b> ${esc(phone)}</p><p style="white-space:pre-line">${esc(message)}</p>`),
    text: [`Tên: ${name}`, `SĐT: ${phone}`, '', 'Nội dung:', message].join('\n'),
  };
}
