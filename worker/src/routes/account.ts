/** Profile, change password, change email (api/account/*). */
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { first, stmt } from '../lib/db';
import { bad, HttpError, readJson } from '../lib/http';
import { hash, PASSWORD_RULE, strongEnough, verify } from '../lib/passwords';
import { createSession, requireUser, userOf } from '../lib/session';
import * as shape from '../lib/shape';

export const account = new Hono<AppEnv>();
account.use('*', requireUser);

const PROFILE_COLS = 'id, email, name, phone, role, created_at, province_id, district_id, ward_id, street, address_note';

account.get('/profile', async (c) => {
  const u = await first(c.env, `SELECT ${PROFILE_COLS} FROM users WHERE id = ?`, userOf(c).id);
  if (!u) throw new HttpError(404, 'User not found');
  return c.json({ user: shape.profile(u) });
});

const idLike = z.union([z.string(), z.number()]).optional().nullable();

account.patch('/profile', async (c) => {
  const parsed = z
    .object({
      name: z.string().max(80).optional().nullable(),
      phone: z.string().max(30).optional().nullable(),
      provinceId: idLike,
      districtId: idLike,
      wardId: idLike,
      street: z.string().max(200).optional().nullable(),
      addressNote: z.string().max(300).optional().nullable(),
    })
    .safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad();
  const p = parsed.data;
  const any = p.provinceId != null || p.districtId != null || p.wardId != null || (p.street != null && p.street.trim() !== '');
  if (any && (!p.provinceId || !p.districtId || !p.wardId || !p.street?.trim())) {
    throw bad('Vui lòng chọn Tỉnh/TP → Quận/Huyện → Phường/Xã và nhập Số nhà + Tên đường.');
  }
  const num = (v: unknown) => (v == null || v === '' ? null : Number.isSafeInteger(Number(v)) ? Number(v) : null);
  const id = userOf(c).id;
  // `undefined` keeps the stored value (Prisma semantics of the original route).
  const keep = (v: unknown) => (v === undefined ? 1 : 0);
  await stmt(
    c.env,
    `UPDATE users SET
       name = CASE WHEN ? THEN name ELSE ? END, phone = CASE WHEN ? THEN phone ELSE ? END,
       province_id = CASE WHEN ? THEN province_id ELSE ? END, district_id = CASE WHEN ? THEN district_id ELSE ? END,
       ward_id = CASE WHEN ? THEN ward_id ELSE ? END, street = CASE WHEN ? THEN street ELSE ? END,
       address_note = CASE WHEN ? THEN address_note ELSE ? END
     WHERE id = ?`,
    keep(p.name ?? undefined), p.name ?? null,
    keep(p.phone ?? undefined), p.phone ?? null,
    keep(p.provinceId ?? undefined), num(p.provinceId),
    keep(p.districtId ?? undefined), num(p.districtId),
    keep(p.wardId ?? undefined), num(p.wardId),
    keep(p.street ?? undefined), p.street ?? null,
    keep(p.addressNote ?? undefined), p.addressNote ?? null,
    id,
  ).run();
  return c.json({ user: shape.profile((await first(c.env, `SELECT ${PROFILE_COLS} FROM users WHERE id = ?`, id))!) });
});

async function checkCurrent(c: Context<AppEnv>, password: string) {
  const u = await first<{ password_hash: string }>(c.env, 'SELECT password_hash FROM users WHERE id = ?', userOf(c).id);
  if (!u || !(await verify(c.env, password, u.password_hash)).ok) throw bad('Mật khẩu hiện tại không đúng');
}

account.post('/change-password', async (c) => {
  const parsed = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(200) }).safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad();
  if (!strongEnough(parsed.data.newPassword)) throw bad(PASSWORD_RULE);
  await checkCurrent(c, parsed.data.currentPassword);
  const id = userOf(c).id;
  await c.env.DB.batch([
    stmt(c.env, 'UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ?', await hash(c.env, parsed.data.newPassword), id),
    stmt(c.env, 'DELETE FROM sessions WHERE user_id = ?', id),
  ]);
  // Other devices are signed out; this one gets a fresh session.
  c.header('Set-Cookie', await createSession(c.env, c.req.raw, id));
  return c.json({ ok: true });
});

account.post('/change-email', async (c) => {
  const parsed = z.object({ newEmail: z.string().trim().toLowerCase().email(), currentPassword: z.string().min(1) }).safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad();
  const newEmail = parsed.data.newEmail;
  if (!newEmail.endsWith('@gmail.com')) throw bad('Email phải kết thúc bằng @gmail.com');
  await checkCurrent(c, parsed.data.currentPassword);
  if (await first(c.env, 'SELECT 1 AS x FROM users WHERE email = ?', newEmail)) throw bad('Email này đã được sử dụng');
  const id = userOf(c).id;
  await c.env.DB.batch([
    stmt(c.env, 'UPDATE users SET email = ?, session_version = session_version + 1 WHERE id = ?', newEmail, id),
    stmt(c.env, 'DELETE FROM sessions WHERE user_id = ?', id),
  ]);
  // As before, the frontend signs out and asks the user to log in with the new email.
  return c.json({ ok: true });
});
