import type { Env } from '../env';

export type Row = Record<string, unknown>;

export async function first<T = Row>(env: Env, sql: string, ...params: unknown[]): Promise<T | null> {
  return (await env.DB.prepare(sql).bind(...params).first<T>()) ?? null;
}

export async function all<T = Row>(env: Env, sql: string, ...params: unknown[]): Promise<T[]> {
  return (await env.DB.prepare(sql).bind(...params).all<T>()).results ?? [];
}

export const stmt = (env: Env, sql: string, ...params: unknown[]): D1PreparedStatement => env.DB.prepare(sql).bind(...params);

/** Statement that aborts the batch (CHECK on _assert) unless the previous write changed exactly one row. */
export const expectOneChange = (env: Env): D1PreparedStatement => env.DB.prepare('INSERT INTO _assert (ok) VALUES (changes() = 1)');

export const isAssertFailure = (e: unknown): boolean => e instanceof Error && e.message.includes('CHECK constraint failed: ok = 1');

/** Fixed-window rate limit backed by D1 (the old version used an in-memory Map per server instance). */
export async function rateLimited(env: Env, key: string, max: number, windowMs: number): Promise<boolean> {
  const since = new Date(Date.now() - windowMs).toISOString();
  const row = await first<{ n: number }>(env, 'SELECT COUNT(*) AS n FROM rate_limits WHERE key = ? AND at > ?', key, since);
  if ((row?.n ?? 0) >= max) return true;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM rate_limits WHERE at < ?').bind(new Date(Date.now() - 86_400_000).toISOString()),
    env.DB.prepare('INSERT INTO rate_limits (key) VALUES (?)').bind(key),
  ]);
  return false;
}
