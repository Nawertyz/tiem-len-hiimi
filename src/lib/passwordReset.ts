import crypto from "crypto";

const DEFAULT_TTL_MINUTES = 30;

function base64url(input: Buffer | string) {
  const b = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return b.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function unbase64url(s: string) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4;
  if (pad) s += "=".repeat(4 - pad);
  return Buffer.from(s, "base64").toString("utf8");
}

export function makeResetToken(email: string, ttlMinutes = DEFAULT_TTL_MINUTES) {
  const secret = process.env.PASSWORD_RESET_SECRET || process.env.NEXTAUTH_SECRET || "hiimi-reset-secret";
  const exp = Date.now() + ttlMinutes * 60_000;
  const payload = JSON.stringify({ email: email.trim().toLowerCase(), exp });
  const sig = crypto.createHmac("sha256", secret).update(payload).digest();
  return `${base64url(payload)}.${base64url(sig)}`;
}

export function verifyResetToken(token: string) {
  const secret = process.env.PASSWORD_RESET_SECRET || process.env.NEXTAUTH_SECRET || "hiimi-reset-secret";
  const [p, s] = token.split(".");
  if (!p || !s) return { ok: false as const, reason: "BAD_FORMAT" };
  const payloadStr = unbase64url(p);
  let payload: any;
  try {
    payload = JSON.parse(payloadStr);
  } catch {
    return { ok: false as const, reason: "BAD_PAYLOAD" };
  }
  const expected = crypto.createHmac("sha256", secret).update(payloadStr).digest();
  const got = Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/") + "==", "base64");
  // timing safe
  if (got.length !== expected.length || !crypto.timingSafeEqual(got, expected)) {
    return { ok: false as const, reason: "BAD_SIGNATURE" };
  }
  if (!payload?.email || !payload?.exp) return { ok: false as const, reason: "BAD_PAYLOAD" };
  if (Date.now() > Number(payload.exp)) return { ok: false as const, reason: "EXPIRED" };
  return { ok: true as const, email: String(payload.email) };
}
