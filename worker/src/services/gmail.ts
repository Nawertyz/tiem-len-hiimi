/**
 * Reads Timo bank notification emails through the Gmail REST API with an OAuth refresh token
 * (replaces the googleapis SDK, which does not run on Workers). Same matching rules as before:
 * the message must contain the order code and the credited amount must equal the expected amount.
 */
import type { Env } from '../env';

export interface GmailTx {
  messageId: string;
  from?: string;
  subject?: string;
  amount?: number;
  receivedAt?: Date;
}

export type GmailFetcher = (env: Env, query: string, maxResults: number) => Promise<{ id: string; text: string; from?: string; subject?: string; internalDate?: string }[]>;

const digitsToInt = (s: string): number | undefined => {
  const cleaned = s.replace(/[^0-9]/g, '');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
};

/** Amount credited, in priority order: "vừa tăng X VND", "tăng X VND", "Số dư hiện tại", largest "X VND". */
export function extractAmount(text: string): number | undefined {
  const inc = text.match(/vừa\s+tăng\s+([0-9][0-9.,]*)\s*VND/i) || text.match(/tăng\s+([0-9][0-9.,]*)\s*VND/i);
  if (inc?.[1]) return digitsToInt(inc[1]);
  const bal = text.match(/Số dư hiện tại:\s*([0-9][0-9.,]*)\s*VND/i);
  if (bal?.[1]) return digitsToInt(bal[1]);
  const matches = text.match(/\b([0-9][0-9.,]*)\s*(?:VND|₫)(?![\p{L}\d])/giu);
  if (!matches?.length) return undefined;
  const nums = matches.map(digitsToInt).filter((n): n is number => typeof n === 'number' && n > 0);
  return nums.length ? Math.max(...nums) : undefined;
}

function decodeBase64Url(data?: string): string {
  if (!data) return '';
  const s = data.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
  headers?: { name: string; value: string }[];
}

function collectBodyText(p?: GmailPart): string {
  if (!p) return '';
  const mime = (p.mimeType ?? '').toLowerCase();
  if ((mime.includes('text/plain') || mime.includes('text/html')) && p.body?.data) return decodeBase64Url(p.body.data);
  return (p.parts ?? []).map((x) => '\n' + collectBodyText(x)).join('');
}

const header = (p: GmailPart | undefined, name: string) => p?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;

let tokenCache: { token: string; exp: number } | null = null;

async function accessToken(env: Env): Promise<string> {
  if (tokenCache && tokenCache.exp > Date.now() + 60_000) return tokenCache.token;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GMAIL_CLIENT_ID!,
      client_secret: env.GMAIL_CLIENT_SECRET!,
      refresh_token: env.GMAIL_REFRESH_TOKEN!,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) throw new Error(`Gmail token ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

const liveFetcher: GmailFetcher = async (env, q, maxResults) => {
  const token = await accessToken(env);
  const auth = { authorization: `Bearer ${token}` };
  const list = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${new URLSearchParams({ q, maxResults: String(maxResults) })}`, { headers: auth });
  if (!list.ok) throw new Error(`Gmail list ${list.status}`);
  const ids = (((await list.json()) as { messages?: { id: string }[] }).messages ?? []).map((m) => m.id);
  const out = [];
  for (const id of ids) {
    const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, { headers: auth });
    if (!r.ok) continue;
    const m = (await r.json()) as { snippet?: string; internalDate?: string; payload?: GmailPart };
    const subject = header(m.payload, 'Subject');
    const from = header(m.payload, 'From');
    out.push({ id, from, subject, internalDate: m.internalDate, text: `${subject ?? ''}\n${from ?? ''}\n${m.snippet ?? ''}\n${collectBodyText(m.payload)}` });
  }
  return out;
};

let fetcherOverride: GmailFetcher | null = null;
export const setGmailFetcherForTests = (f: GmailFetcher | null): void => {
  fetcherOverride = f;
};

export const gmailConfigured = (env: Env): boolean =>
  Boolean(fetcherOverride || (env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN && env.GMAIL_USER));

export async function findTimoEmailMatches(env: Env, args: { orderCode: string; amount: number; fromEmail?: string; newerThanDays?: number; maxResults?: number }): Promise<GmailTx[]> {
  if (!gmailConfigured(env)) return [];
  const q = `in:anywhere from:${args.fromEmail ?? 'support@timo.vn'} ${args.orderCode} newer_than:${args.newerThanDays ?? 7}d`;
  const messages = await (fetcherOverride ?? liveFetcher)(env, q, args.maxResults ?? 25);
  const out: GmailTx[] = [];
  for (const m of messages) {
    if (!m.text.toUpperCase().includes(args.orderCode.toUpperCase())) continue;
    const amount = extractAmount(m.text);
    if (amount !== args.amount) continue;
    out.push({ messageId: m.id, from: m.from, subject: m.subject, amount, receivedAt: m.internalDate ? new Date(Number(m.internalDate)) : undefined });
  }
  return out;
}
