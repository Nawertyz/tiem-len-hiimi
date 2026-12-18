#!/usr/bin/env node
/**
 * Tạo hoặc đặt lại mật khẩu tài khoản bằng SQL cho D1 (tạo admin đầu tiên – thay prisma/seed.js; admin quên
 * mật khẩu). Mật khẩu nhập qua biến môi trường, không ghi ra log.
 *
 *   HIIMI_PASSWORD='...' node scripts/create-user.mjs --email admin@cuahang.vn --name "Quản trị" --role ADMIN > admin.sql
 *   npx wrangler d1 execute tiem-len --remote --file admin.sql   (rồi xóa admin.sql)
 *
 * Tài khoản khách (role USER) phải là @gmail.com như quy tắc đăng nhập cũ.
 */
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const email = String(args.email ?? '').trim().toLowerCase();
const password = process.env.HIIMI_PASSWORD ?? '';
const role = args.role === 'ADMIN' ? 'ADMIN' : 'USER';
if (role === 'USER' && !email.endsWith('@gmail.com')) throw new Error('Tài khoản khách phải là @gmail.com');
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('--email không hợp lệ');
if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new Error('HIIMI_PASSWORD: tối thiểu 8 ký tự, có chữ và số');
const iterations = 20000;
const salt = randomBytes(16);
const hash = `pbkdf2-sha256$${iterations}$${salt.toString('base64')}$${pbkdf2Sync(password, salt, iterations, 32, 'sha256').toString('base64')}`;
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const id = randomUUID();
const lines = [
  `INSERT INTO users (id, email, name, password_hash, role) VALUES (${q(id)}, ${q(email)}, ${q(args.name ?? email.split('@')[0])}, ${q(hash)}, ${q(role)})`,
  `  ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash, role = excluded.role, session_version = session_version + 1;`,
  `DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = ${q(email)});`,
];
console.log(lines.join('\n'));
