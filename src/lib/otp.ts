import crypto from "crypto";
import bcrypt from "bcryptjs";

export function generateOtpCode(length: 6 | 8 = 6) {
  // sinh số có đủ độ dài (không bị mất số 0 ở đầu)
  const max = 10 ** length;
  const n = crypto.randomInt(0, max);
  return String(n).padStart(length, "0");
}

export async function hashOtp(code: string) {
  return bcrypt.hash(code, 10);
}

export async function verifyOtp(code: string, hash: string) {
  return bcrypt.compare(code, hash);
}
