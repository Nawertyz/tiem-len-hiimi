import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { formatVND } from "@/lib/money";
import { toPublicAbsoluteUrl } from "@/lib/url";

function getAdminTo() {
  return (
    process.env.ADMIN_NOTIFY_EMAIL ||
    process.env.CONTACT_EMAIL_TO ||
    process.env.MAIL_FROM ||
    process.env.SMTP_USER
  );
}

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

function getAdminBaseUrl() {
  const raw = process.env.ADMIN_BASE_URL || "";
  if (!raw) return "";
  const withProto = raw.startsWith("http") ? raw : `https://${raw}`;
  return withProto.replace(/\/$/, "");
}

export async function sendAdminOrderPaidEmail(orderCode: string, reason: "AUTO" | "MANUAL") {
  const to = getAdminTo();
  const smtp = getSmtp();
  if (!to || !smtp) return;

  const order = await prisma.order.findUnique({
    where: { code: orderCode },
    include: { items: true, events: { orderBy: { createdAt: "asc" } } },
  });
  if (!order) return;

  // ✅ chống gửi lặp
  const already = order.events?.some((e) => e.type === "ADMIN_NOTIFIED_PAID");
  if (already) return;

  const isFull = order.paymentMethod === "BANK_TRANSFER" || order.remainingAmount === 0;
  const paidLabel = isFull ? "Thanh toán 100%" : "Đã cọc 30%";
  const paidAmount = isFull ? order.total : order.depositAmount;
  const payMethodText = isFull ? "Chuyển khoản (100%)" : "Cọc 30% (COD 70%)";
  const itemsCount = order.items.reduce((s, it) => s + (it.quantity || 0), 0);

  // Tuỳ chọn: gắn link vào Admin để xử lý đơn
  const adminBaseUrl = getAdminBaseUrl() || "";
  const adminOrderUrl = adminBaseUrl ? `${adminBaseUrl}/admin/orders/${encodeURIComponent(order.code)}` : "";

  const itemsRows = order.items
    .map((it) => {
      const imgUrl = it.imageSnapshot ? toPublicAbsoluteUrl(it.imageSnapshot) : "";
      const img = imgUrl
        ? `<img src="${escapeHtml(imgUrl)}" width="56" height="56" style="border-radius:14px;object-fit:cover;border:1px solid #eee;display:block" alt="${escapeHtml(it.nameSnapshot)}" />`
        : `<div style="width:56px;height:56px;border-radius:14px;border:1px solid #eee;background:#fafafa"></div>`;
      return `
        <tr>
          <td style="padding:10px 0;vertical-align:top">${img}</td>
          <td style="padding:10px 12px;vertical-align:top">
            <div style="font-weight:800;color:#111;line-height:1.25">${escapeHtml(it.nameSnapshot)}</div>
            <div style="color:#666;font-size:13px;margin-top:4px">
              SL: <b>${it.quantity}</b> • Đơn giá: ${escapeHtml(formatVND(it.priceSnapshot))}
            </div>
          </td>
          <td style="padding:10px 0;vertical-align:top;text-align:right;font-weight:900;color:#111;white-space:nowrap">
            ${escapeHtml(formatVND(it.priceSnapshot * it.quantity))}
          </td>
        </tr>
      `;
    })
    .join("");

  const title = `Đơn ${order.code} • ${paidLabel}`;
  const subject = `[Hiimi] ${paidLabel}: ${order.code} • ${formatVND(paidAmount)}`;

  const html = `
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    @media (max-width: 600px) {
      .container { width: 100% !important; }
      .px { padding-left: 16px !important; padding-right: 16px !important; }
      .card { border-radius: 16px !important; }
      .btn { display:block !important; width:100% !important; }
    }
  </style>
  <div style="margin:0;padding:0;background:#f6f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f7fb;padding:26px 0">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid #eee">

            <!-- Header -->
            <tr>
              <td style="padding:18px 22px;background:linear-gradient(90deg,#ff4d9a,#ff8fc4);color:#fff">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="vertical-align:middle">
                      <div style="font-size:18px;font-weight:950;letter-spacing:.2px">Tiệm Len Hiimi</div>
                      <div style="font-size:13px;opacity:.95;margin-top:4px">Thông báo giao dịch đơn hàng</div>
                    </td>
                    <td style="vertical-align:middle;text-align:right">
                      <span style="display:inline-block;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.25);padding:6px 10px;border-radius:999px;font-size:12px;font-weight:900">
                        ${escapeHtml(order.code)}
                      </span>
                      <span style="display:inline-block;margin-left:8px;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.25);padding:6px 10px;border-radius:999px;font-size:12px;font-weight:900;white-space:nowrap">
                        ${itemsCount} SP
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:22px 22px">

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px">
                  <tr>
                    <td style="vertical-align:middle">
                      <div style="font-size:18px;font-weight:950;color:#111;line-height:1.25">${escapeHtml(title)}</div>
                      <div style="margin-top:6px;color:#555;font-size:14px">
                        Nguồn xác nhận: <b>${reason === "AUTO" ? "Đối soát tự động" : "Admin duyệt tay"}</b>
                      </div>
                    </td>
                    <td style="vertical-align:middle;text-align:right">
                      <div style="display:inline-block;background:#fff1f2;color:#be123c;border:1px solid #fecdd3;padding:7px 12px;border-radius:999px;font-size:12px;font-weight:950;white-space:nowrap">
                        Đã thanh toán: ${escapeHtml(formatVND(paidAmount))}
                      </div>
                    </td>
                  </tr>
                </table>

                <!-- Cards -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 10px">
                  <tr>
                    <td style="width:50%;padding-right:8px;vertical-align:top">
                      <div style="background:#f8fafc;border:1px solid #eef2f7;border-radius:16px;padding:14px 14px">
                        <div style="font-size:12px;color:#6b7280;font-weight:900;letter-spacing:.5px">THANH TOÁN</div>
                        <div style="margin-top:8px;font-size:14px;color:#111;line-height:1.5">
                          <div><b>${escapeHtml(paidLabel)}</b> • ${escapeHtml(formatVND(paidAmount))}</div>
                          <div style="color:#6b7280;font-size:13px;margin-top:2px">Hình thức: <b style="color:#111">${escapeHtml(payMethodText)}</b></div>
                          <div style="color:#6b7280;font-size:13px;margin-top:2px">Tổng đơn: ${escapeHtml(formatVND(order.total))}</div>
                          ${order.remainingAmount > 0 ? `<div style="color:#6b7280;font-size:13px;margin-top:2px">COD còn lại: <b style="color:#111">${escapeHtml(formatVND(order.remainingAmount))}</b></div>` : ""}
                          ${order.depositChannel ? `<div style="color:#6b7280;font-size:13px;margin-top:6px">Kênh: <b style="color:#111">${escapeHtml(order.depositChannel)}</b></div>` : ""}
                          ${order.payerName ? `<div style="color:#6b7280;font-size:13px;margin-top:2px">Người chuyển: <b style="color:#111">${escapeHtml(order.payerName)}</b></div>` : ""}
                        </div>
                      </div>
                    </td>
                    <td style="width:50%;padding-left:8px;vertical-align:top">
                      <div style="background:#f8fafc;border:1px solid #eef2f7;border-radius:16px;padding:14px 14px">
                        <div style="font-size:12px;color:#6b7280;font-weight:900;letter-spacing:.5px">GIAO HÀNG</div>
                        <div style="margin-top:8px;font-size:14px;color:#111;line-height:1.5">
                          <div style="font-weight:950">${escapeHtml(order.shippingName)} • ${escapeHtml(order.shippingPhone)}</div>
                          <div style="color:#374151;font-size:13px;margin-top:4px;line-height:1.45">${escapeHtml(order.shippingAddress)}</div>
                          ${order.note ? `<div style="margin-top:8px;font-size:13px;color:#6b7280">Ghi chú: ${escapeHtml(order.note)}</div>` : ""}
                        </div>
                      </div>
                    </td>
                  </tr>
                </table>

                ${adminOrderUrl ? `
                  <div style="margin:16px 0 8px">
                    <a href="${escapeHtml(adminOrderUrl)}" style="display:inline-block;background:#111827;color:#fff;text-decoration:none;padding:10px 14px;border-radius:12px;font-size:13px;font-weight:900">
                      Xem đơn trong Admin →
                    </a>
                  </div>
                ` : ""}

                <!-- Items -->
                <div style="margin-top:18px;border-top:1px solid #f1f5f9;padding-top:14px">
                  <div style="font-size:12px;color:#6b7280;font-weight:950;letter-spacing:.6px;margin-bottom:10px">SẢN PHẨM</div>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
                    ${itemsRows}
                  </table>
                </div>
                <!-- Totals -->
<div style="margin-top:18px;border-top:1px dashed #e5e7eb;padding-top:14px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#111;table-layout:fixed">
    <tr>
      <td style="padding:6px 0;color:#6b7280">Tiền hàng</td>
      <td align="right" width="210" style="padding:6px 0 6px 18px;font-weight:900;white-space:nowrap;">
        ${escapeHtml(formatVND(order.itemsTotal))}
      </td>
    </tr>
    <tr>
      <td style="padding:6px 0;color:#6b7280">Phí ship</td>
      <td align="right" width="210" style="padding:6px 0 6px 18px;font-weight:900;white-space:nowrap;">
        ${escapeHtml(formatVND(order.shippingFee))}
      </td>
    </tr>
    <tr>
  <td style="padding:10px 0;font-weight:950;font-size:16px;white-space:nowrap;">Tổng thanh toán</td>
  <td align="right" width="210" style="padding:10px 0 12px 18px;font-size:20px;font-weight:950;white-space:nowrap;">
    ${escapeHtml(formatVND(order.total))}
  </td>
</tr>
  </table>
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

  const textLines: string[] = [];
  textLines.push(`${title}`);
  textLines.push(`Mã đơn: ${order.code}`);
  textLines.push(`Thanh toán: ${paidLabel} - ${paidAmount}`);
  textLines.push(`Người nhận: ${order.shippingName} - ${order.shippingPhone}`);
  textLines.push(`Địa chỉ: ${order.shippingAddress}`);
  for (const it of order.items) textLines.push(`- ${it.nameSnapshot} x${it.quantity}`);

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: { user: smtp.user, pass: smtp.pass },
  });

  await transporter.sendMail({
    from: `"Tiệm Len Hiimi" <${smtp.user}>`,
    to,
    subject,
    text: textLines.join("\n"),
    html,
  });

  await prisma.order.update({
    where: { code: order.code },
    data: { events: { create: [{ type: "ADMIN_NOTIFIED_PAID", note: reason }] } },
  });
}
