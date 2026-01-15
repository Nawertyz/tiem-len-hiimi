import { google } from "googleapis";

export type GmailTx = {
  messageId: string;
  from?: string;
  subject?: string;
  snippet?: string;
  amount?: number;
  content?: string;
  receivedAt?: Date;
};

function digitsToInt(s: string) {
  const cleaned = s.replace(/[^0-9]/g, "");
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function extractAmount(text: string): number | undefined {
  const inc =
    text.match(/vừa\s+tăng\s+([0-9][0-9.,]*)\s*VND/i) ||
    text.match(/tăng\s+([0-9][0-9.,]*)\s*VND/i);

  if (inc?.[1]) {
    const n = Number(inc[1].replace(/[.,]/g, ""));
    return Number.isFinite(n) ? n : undefined;
  }

  const bal = text.match(/Số dư hiện tại:\s*([0-9][0-9.,]*)\s*VND/i);
  if (bal?.[1]) {
    const n = Number(bal[1].replace(/[.,]/g, ""));
    return Number.isFinite(n) ? n : undefined;
  }

  const matches = text.match(/\b([0-9][0-9.,]*)\s*(?:VND|₫)\b/gi);
  if (!matches?.length) return undefined;

  const nums = matches
    .map((m) => digitsToInt(m))
    .filter((n): n is number => typeof n === "number" && n > 0);

  if (!nums.length) return undefined;
  return Math.max(...nums);
}

function header(headers: any[] | undefined, name: string) {
  const h = headers?.find((x) => String(x?.name || "").toLowerCase() === name.toLowerCase());
  return h?.value as string | undefined;
}

function decodeBase64Url(data?: string) {
  if (!data) return "";
  const s = data.replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  return Buffer.from(s + pad, "base64").toString("utf-8");
}

function collectBodyText(payload: any): string {
  if (!payload) return "";

  const mimeType = String(payload.mimeType || "").toLowerCase();
  const bodyData = payload?.body?.data;

  if ((mimeType.includes("text/plain") || mimeType.includes("text/html")) && bodyData) {
    return decodeBase64Url(bodyData);
  }

  const parts: any[] = payload.parts || [];
  let out = "";
  for (const p of parts) out += "\n" + collectBodyText(p);
  return out;
}

export async function findTimoEmailMatches({
  fromEmail = "support@timo.vn",
  orderCode,
  amount,
  newerThanDays = 7,
  maxResults = 25,
}: {
  fromEmail?: string;
  orderCode: string;
  amount: number;
  newerThanDays?: number;
  maxResults?: number;
}): Promise<GmailTx[]> {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const gmailUser = process.env.GMAIL_USER; // chỉ để check env

  if (!clientId || !clientSecret || !refreshToken || !gmailUser) return [];

  const oauth2 = new google.auth.OAuth2(clientId, clientSecret);
  oauth2.setCredentials({ refresh_token: refreshToken });

  const gmail = google.gmail({ version: "v1", auth: oauth2 });

  // ✅ QUAN TRỌNG: in:anywhere để bắt cả Promotions/Updates/Spam/All Mail
  const q = `in:anywhere from:${fromEmail} ${orderCode} newer_than:${newerThanDays}d`;

  const list = await gmail.users.messages.list({
    userId: "me",
    q,
    maxResults,
  });

  const ids = list.data.messages?.map((m) => m.id).filter(Boolean) as string[] | undefined;
  if (!ids?.length) return [];

  const out: GmailTx[] = [];

  for (const id of ids) {
    const msg = await gmail.users.messages.get({ userId: "me", id, format: "full" });

    const payload: any = msg.data.payload;
    const headers = payload?.headers || [];
    const snippet = msg.data.snippet || "";
    const subject = header(headers, "Subject");
    const from = header(headers, "From");

    const bodyText = collectBodyText(payload);
    const text = `${subject || ""}\n${from || ""}\n${snippet}\n${bodyText}`;

    if (!text.toUpperCase().includes(orderCode.toUpperCase())) continue;

    const extracted = extractAmount(text);
    if (extracted !== amount) continue;

    const internalDate = msg.data.internalDate ? new Date(Number(msg.data.internalDate)) : undefined;

    out.push({
      messageId: id,
      from,
      subject,
      snippet,
      amount: extracted,
      content: orderCode,
      receivedAt: internalDate,
    });
  }

  return out;
}
