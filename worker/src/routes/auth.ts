/** Registration with email OTP, login/logout, password reset (replaces NextAuth + api/auth/*). */
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { randomToken, sha256Hex } from '../lib/crypto';
import { first, rateLimited, stmt } from '../lib/db';
import { bad, HttpError, newId, nowIso, readJson } from '../lib/http';
import { hash, PASSWORD_RULE, strongEnough, verify } from '../lib/passwords';
import { cookieHeader, createSession, currentUser, destroySession } from '../lib/session';
import { otpMail, resetMail, sendMail } from '../services/email';

export const auth = new Hono<AppEnv>();

const email = z.string().trim().toLowerCase().email();
const gmail = email.refine((v) => v.endsWith('@gmail.com'), { message: 'Email phải kết thúc bằng @gmail.com' });
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 8;

auth.post('/login', async (c) => {
  const body = await readJson<{ email?: string; password?: string }>(c.req.raw);
  const parsed = z.object({ email, password: z.string().min(1).max(200) }).safeParse(body);
  if (!parsed.success) throw bad('Email hoặc mật khẩu không đúng');
  const { email: e, password } = parsed.data;
  const since = new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();
  const fails = await first<{ n: number }>(c.env, 'SELECT COUNT(*) AS n FROM login_attempts WHERE key = ? AND attempted_at > ?', e, since);
  if ((fails?.n ?? 0) >= LOGIN_MAX_FAILURES) throw new HttpError(429, 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.');
  const user = await first<{ id: string; email: string; role: string; password_hash: string; name: string | null }>(
    c.env,
    'SELECT id, email, role, password_hash, name FROM users WHERE email = ?',
    e,
  );
  // As before: customer accounts must be @gmail.com (admins exempt).
  const allowed = user && (user.role === 'ADMIN' || user.email.endsWith('@gmail.com'));
  const check = allowed ? await verify(c.env, password, user.password_hash) : { ok: false, needsRehash: false };
  if (!allowed || !check.ok) {
    await c.env.DB.batch([
      stmt(c.env, 'DELETE FROM login_attempts WHERE attempted_at < ?', since),
      stmt(c.env, 'INSERT INTO login_attempts (key) VALUES (?)', e),
    ]);
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  const ops = [stmt(c.env, 'DELETE FROM login_attempts WHERE key = ?', e)];
  if (check.needsRehash) ops.push(stmt(c.env, 'UPDATE users SET password_hash = ? WHERE id = ?', await hash(c.env, password), user.id));
  await c.env.DB.batch(ops);
  c.header('Set-Cookie', await createSession(c.env, c.req.raw, user.id));
  return c.json({ ok: true, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

auth.post('/logout', async (c) => {
  await destroySession(c.env, c.req.raw);
  c.header('Set-Cookie', cookieHeader(c.req.raw, '', 0));
  return c.json({ ok: true });
});

auth.get('/session', async (c) => c.json({ user: await currentUser(c.env, c.req.raw) }));

auth.post('/register', async (c) => {
  const parsed = z
    .object({ email: gmail, name: z.string().trim().max(80).optional().nullable(), password: z.string().min(8).max(200) })
    .safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad(parsed.error.issues[0]?.message?.includes('gmail') ? 'Email phải kết thúc bằng @gmail.com' : 'Dữ liệu không hợp lệ');
  const { email: e, name, password } = parsed.data;
  if (!strongEnough(password)) throw bad(PASSWORD_RULE);
  if (await first(c.env, 'SELECT 1 AS x FROM users WHERE email = ?', e)) throw new HttpError(409, 'Email đã tồn tại');
  if (await rateLimited(c.env, `otp:${e}`, 3, 10 * 60 * 1000)) throw new HttpError(429, 'Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 10 phút.');
  const length = c.env.OTP_LENGTH === '8' ? 8 : 6;
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** length).padStart(length, '0');
  const minutes = Number(c.env.OTP_EXPIRES_MINUTES || 10);
  await c.env.DB.prepare(
    `INSERT INTO email_otps (email, name, password_hash, code_hash, attempts, expires_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)
     ON CONFLICT (email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash, code_hash = excluded.code_hash,
       attempts = 0, expires_at = excluded.expires_at, updated_at = excluded.updated_at`,
  )
    .bind(e, name ?? null, await hash(c.env, password), await sha256Hex(`${e}:${code}`), new Date(Date.now() + minutes * 60_000).toISOString(), nowIso())
    .run();
  await sendMail(c.env, otpMail(e, code, minutes));
  return c.json({ ok: true, requiresOtp: true });
});

auth.post('/verify-otp', async (c) => {
  const parsed = z.object({ email, otp: z.string().trim().min(4).max(10) }).safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad();
  const { email: e, otp } = parsed.data;
  const rec = await first<{ code_hash: string; attempts: number; expires_at: string; name: string | null; password_hash: string }>(
    c.env,
    'SELECT * FROM email_otps WHERE email = ?',
    e,
  );
  if (!rec) throw bad('OTP không tồn tại hoặc đã hết hạn');
  if (rec.expires_at < nowIso()) throw bad('OTP đã hết hạn. Vui lòng đăng ký lại');
  if (rec.attempts >= Number(c.env.OTP_MAX_ATTEMPTS || 5)) throw new HttpError(429, 'Bạn nhập sai quá nhiều lần. Vui lòng đăng ký lại');
  if ((await sha256Hex(`${e}:${otp}`)) !== rec.code_hash) {
    await stmt(c.env, 'UPDATE email_otps SET attempts = attempts + 1 WHERE email = ?', e).run();
    throw bad('OTP không đúng');
  }
  await c.env.DB.batch([
    stmt(c.env, "INSERT OR IGNORE INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, 'USER')", newId(), e, rec.name, rec.password_hash),
    stmt(c.env, 'DELETE FROM email_otps WHERE email = ?', e),
  ]);
  return c.json({ ok: true });
});

auth.post('/forgot-password', async (c) => {
  const parsed = z.object({ email: gmail }).safeParse(await readJson(c.req.raw));
  if (!parsed.success) return c.json({ ok: false, message: 'Email không hợp lệ' }, 400);
  const e = parsed.data.email;
  if (await rateLimited(c.env, `reset:${e}`, 1, 2 * 60 * 1000)) {
    return c.json({ ok: false, message: 'Vui lòng chờ 2 phút trước khi gửi lại.' }, 429);
  }
  const user = await first<{ id: string; role: string }>(c.env, 'SELECT id, role FROM users WHERE email = ?', e);
  const generic = { ok: true, message: 'Nếu email tồn tại, link đặt lại mật khẩu sẽ được gửi.' };
  if (!user) return c.json(generic);
  // Admin passwords are not reset by email (same rule as before), but the answer must not reveal that the
  // address belongs to an administrator: same generic reply, no email. Admins use scripts/create-user.mjs.
  if (user.role === 'ADMIN') return c.json(generic);
  const token = randomToken();
  await stmt(c.env, 'INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)', await sha256Hex(token), user.id, new Date(Date.now() + 30 * 60_000).toISOString()).run();
  const origin = (c.env.APP_URL || new URL(c.req.url).origin).replace(/\/$/, '');
  await sendMail(c.env, resetMail(e, `${origin}/reset-password?token=${encodeURIComponent(token)}`));
  return c.json(generic);
});

auth.post('/reset-password', async (c) => {
  const parsed = z.object({ token: z.string().min(10).max(200), password: z.string().min(8).max(200) }).safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad();
  if (!strongEnough(parsed.data.password)) throw bad(PASSWORD_RULE);
  const tokenHash = await sha256Hex(parsed.data.token);
  const rec = await first<{ user_id: string; expires_at: string; used_at: string | null }>(c.env, 'SELECT user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?', tokenHash);
  if (!rec || rec.used_at || rec.expires_at < nowIso()) throw bad('Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
  const now = nowIso();
  await c.env.DB.batch([
    stmt(c.env, 'UPDATE password_resets SET used_at = ? WHERE token_hash = ? AND used_at IS NULL', now, tokenHash),
    stmt(c.env, 'UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ?', await hash(c.env, parsed.data.password), rec.user_id),
    stmt(c.env, 'DELETE FROM sessions WHERE user_id = ?', rec.user_id),
    stmt(c.env, 'UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL', now, rec.user_id),
  ]);
  return c.json({ ok: true });
});
