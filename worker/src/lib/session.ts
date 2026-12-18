/**
 * Cookie sessions (replaces NextAuth JWT). The old JWT identified users by email and carried the role, so a
 * changed email/role or password did not end old sessions. Here the session row points to the user id, the
 * role is read from the database on every request and `session_version` invalidates sessions after a
 * password or email change.
 */
import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv, Env, SessionUser } from '../env';
import { randomToken, sha256Hex } from './crypto';
import { first } from './db';
import { forbidden, HttpError, unauthorized } from './http';

export const SESSION_COOKIE = 'hiimi_session';
const SESSION_DAYS = 30;

function readCookie(header: string | null, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export function cookieHeader(request: Request, token: string, maxAge: number): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export async function createSession(env: Env, request: Request, userId: string): Promise<string> {
  const token = randomToken();
  const user = await first<{ session_version: number }>(env, 'SELECT session_version FROM users WHERE id = ?', userId);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(userId, new Date().toISOString()),
    env.DB.prepare('INSERT INTO sessions (id_hash, user_id, session_version, expires_at) VALUES (?, ?, ?, ?)').bind(
      await sha256Hex(token),
      userId,
      user?.session_version ?? 1,
      new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString(),
    ),
  ]);
  return cookieHeader(request, token, SESSION_DAYS * 86_400);
}

export async function destroySession(env: Env, request: Request): Promise<void> {
  const token = readCookie(request.headers.get('cookie'), SESSION_COOKIE);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE id_hash = ?').bind(await sha256Hex(token)).run();
}

export async function currentUser(env: Env, request: Request): Promise<SessionUser | null> {
  const token = readCookie(request.headers.get('cookie'), SESSION_COOKIE);
  if (!token || token.length > 100) return null;
  const row = await first<SessionUser & { expires_at: string; sv: number; uv: number }>(
    env,
    `SELECT u.id, u.email, u.name, u.role, s.expires_at, s.session_version AS sv, u.session_version AS uv
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ?`,
    await sha256Hex(token),
  );
  if (!row || row.sv !== row.uv || row.expires_at <= new Date().toISOString()) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

/**
 * CSRF: state-changing requests from a browser must come from this site (Origin header). Together with
 * SameSite=Lax cookies this blocks cross-site form posts and fetches.
 */
export const sameOriginGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
    const origin = c.req.header('origin');
    if (origin && origin !== new URL(c.req.url).origin) throw new HttpError(403, 'Yêu cầu không hợp lệ (khác nguồn).');
  }
  await next();
};

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = await currentUser(c.env, c.req.raw);
  if (!user) throw unauthorized();
  c.set('user', user);
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = await currentUser(c.env, c.req.raw);
  if (!user || user.role !== 'ADMIN') throw forbidden();
  c.set('user', user);
  await next();
};

export const userOf = (c: Context<AppEnv>): SessionUser => c.get('user');
