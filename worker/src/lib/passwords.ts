import type { Env } from '../env';
import { DEFAULT_ITERATIONS, hashPassword, verifyPassword } from './crypto';

export const iterations = (env: Env): number => {
  const n = Number.parseInt(env.PASSWORD_ITERATIONS ?? '', 10);
  return Number.isSafeInteger(n) && n >= 10_000 && n <= 200_000 ? n : DEFAULT_ITERATIONS;
};

export const hash = (env: Env, password: string): Promise<string> => hashPassword(password, iterations(env));

export const verify = (env: Env, password: string, stored: string) =>
  verifyPassword(password, stored, { targetIterations: iterations(env), allowBcrypt: env.ALLOW_LEGACY_BCRYPT !== '0' });

/** The old forms required ≥ 8 characters; kept, plus a letter and a digit for new passwords. */
export const strongEnough = (p: string): boolean => p.length >= 8 && p.length <= 200 && /[A-Za-z]/.test(p) && /\d/.test(p);
export const PASSWORD_RULE = 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số.';
