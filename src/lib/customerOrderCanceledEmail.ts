import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { formatVND } from "@/lib/money";
import { toPublicAbsoluteUrl } from "@/lib/url";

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

function paymentText(order: any) {
  const isFull = order.paymentMethod === "BANK_TRANSFER" || order.remainingAmount === 0;
  if (isFull) return "Chuyển khoản (100%)";
  return "Cọc 30% (COD 70%)";
}

function paidAmount(order: any) {
  const isFull = order.paymentMethod === "BANK_TRANSFER" || order.remainingAmount === 0;
  return isFull ? order.total : order.depositAmount;
}

export async function sendCustomerOrderCanceledEmail(input: {
  to: string;
  orderCode: string;
  reason: string;
}) {
  const smtp = getSmtp();
  if (!smtp) return;

  const order = await prisma.order.findUnique({
    where: { code: input.orderCode },
    include: { items: true },
  });
  if (!order) return;

  const subject = `[Hiimi] Đơn ${order.code} đã bị hủy`;
  const itemsCount = order.items.reduce((s, it) => s + (it.quantity || 0), 0);

  const rows = order.items
    .map((it) => {
      const imgUrl = it.imageSnapshot ? toPublicAbsoluteUrl(it.imageSnapshot) : "";
      const img = imgUrl
        ? `<img src="${escapeHtml(imgUrl)}" width="64" height="64" style="display:block;border-radius:14px;object-fit:cover;border:1px solid #eee;background:#f3f4f6" alt="${escapeHtml(it.nameSnapshot)}" />`
        : `<div style="width:64px;height:64px;border-radius:14px;border:1px solid #eee;background:#fafafa"></div>`;

      const lineTotal = (it.priceSnapshot || 0) * (it.quantity || 0);

      return `
        <tr>
          <td style="padding:10px 0;vertical-align:top">${img}</td>
          <td style="padding:10px 12px;vertical-align:top">
            <div style="font-weight:900;color:#111;line-height:1.25">${escapeHtml(it.nameSnapshot)}</div>
            <div style="color:#6b7280;font-size:13px;margin-top:4px">
              SL: <b>${it.quantity}</b> • Đơn giá: ${escapeHtml(formatVND(it.priceSnapshot))}
            </div>
          </td>
          <td align="right" style="padding:10px 0 10px 18px;vertical-align:top;font-weight:950;white-space:nowrap">
            ${escapeHtml(formatVND(lineTotal))}
          </td>
        </tr>
      `;
    })
    .join("");

  const html = `
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    @media (max-width: 600px) {
      .container { width: 100% !important; }
      .px { padding-left: 16px !important; padding-right: 16px !important; }
      .btn { display:block !important; width:100% !important; }
    }
  </style>

  <div style="margin:0;padding:0;background:#f6f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:26px 0;background:#f6f7fb">
      <tr><td align="center">
        <table class="container" role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #eee;border-radius:22px;overflow:hidden">
          <tr>
            <td style="padding:18px 22px;background:linear-gradient(90deg,#ff4d9a,#ff8fc4);color:#fff">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="font-size:18px;font-weight:950">Tiệm Len Hiimi</div>
                    <div style="font-size:13px;opacity:.95;margin-top:4px">Thông báo hủy đơn hàng</div>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.25);padding:6px 10px;border-radius:999px;font-size:12px;font-weight:900">${escapeHtml(order.code)}</span>
                    <span style="display:inline-block;margin-left:8px;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.25);padding:6px 10px;border-radius:999px;font-size:12px;font-weight:900;white-space:nowrap">${itemsCount} SP</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr><td class="px" style="padding:22px 22px">
            <div style="font-size:18px;font-weight:950;color:#111">Đơn ${escapeHtml(order.code)} đã bị hủy</div>

            <div style="margin-top:10px;background:#fff1f2;border:1px solid #fecdd3;color:#be123c;padding:12px 14px;border-radius:14px">
              <div style="font-weight:900">Lý do hủy:</div>
              <div style="margin-top:6px;line-height:1.5">${escapeHtml(input.reason)}</div>
            </div>

            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;border-collapse:separate;border-spacing:0 10px">
              <tr>
                <td style="width:50%;padding-right:8px;vertical-align:top">
                  <div style="background:#f8fafc;border:1px solid #eef2f7;border-radius:16px;padding:14px">
                    <div style="font-size:12px;color:#6b7280;font-weight:900;letter-spacing:.5px">THANH TOÁN</div>
                    <div style="margin-top:8px;font-size:14px;line-height:1.6">
                      <div>Hình thức: <b>${escapeHtml(paymentText(order))}</b></div>
                      <div>Đã thanh toán: <b>${escapeHtml(formatVND(paidAmount(order)))}</b></div>
                      <div style="color:#6b7280">Phí ship: <b style="color:#111">${escapeHtml(formatVND(order.shippingFee))}</b></div>
                      <div style="color:#6b7280">Tổng thanh toán: <b style="color:#111">${escapeHtml(formatVND(order.total))}</b></div>
                    </div>
                  </div>
                </td>
                <td style="width:50%;padding-left:8px;vertical-align:top">
                  <div style="background:#f8fafc;border:1px solid #eef2f7;border-radius:16px;padding:14px">
                    <div style="font-size:12px;color:#6b7280;font-weight:900;letter-spacing:.5px">GIAO HÀNG</div>
                    <div style="margin-top:8px;font-size:14px;line-height:1.6">
                      <div style="font-weight:950">${escapeHtml(order.shippingName)} • ${escapeHtml(order.shippingPhone)}</div>
                      <div style="color:#374151;font-size:13px;margin-top:4px;line-height:1.45">${escapeHtml(order.shippingAddress)}</div>
                    </div>
                  </div>
                </td>
              </tr>
            </table>

            <div style="margin-top:18px;border-top:1px solid #f1f5f9;padding-top:14px">
              <div style="font-size:12px;color:#6b7280;font-weight:950;letter-spacing:.6px;margin-bottom:10px">SẢN PHẨM BỊ HỦY</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
                ${rows}
              </table>
            </div>

            <div style="margin-top:16px;font-size:12px;color:#9ca3af;line-height:1.5">Email tự động từ hệ thống Tiệm Len Hiimi.</div>
          </td></tr>
        </table>
      </td></tr>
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
    from: `"Tiệm Len Hiimi" <${smtp.user}>`,
    to: input.to,
    subject,
    html,
    text: `Đơn ${order.code} đã bị hủy.\nLý do: ${input.reason}`,
  });
}
