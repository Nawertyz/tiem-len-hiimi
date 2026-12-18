/** Bindings, variables and secrets of the Worker (wrangler.jsonc + `wrangler secret put`). */
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Public base URL, used in emails and password-reset links. */
  APP_URL?: string;
  PASSWORD_ITERATIONS?: string;
  /** "1": accept bcrypt hashes migrated from the Next.js/Prisma version (upgraded on login). */
  ALLOW_LEGACY_BCRYPT?: string;
  OTP_LENGTH?: string;
  OTP_EXPIRES_MINUTES?: string;
  OTP_MAX_ATTEMPTS?: string;
  /** Province code (provinces.open-api.vn) of the shop, used by the shipping fee table. */
  SHOP_PROVINCE_CODE?: string;
  // Payment information shown on the deposit page (public).
  VIETQR_BANK_CODE?: string;
  BANK_ACCOUNT_NUMBER?: string;
  /** '1' on the public portfolio demo: no real bank account, payments are simulated. */
  DEMO_MODE?: string;
  BANK_ACCOUNT_NAME?: string;
  // Email (Gmail SMTP with an app password, or any SMTP on 587/465).
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  MAIL_FROM_NAME?: string;
  ADMIN_NOTIFY_EMAIL?: string;
  CONTACT_EMAIL_TO?: string;
  // Gmail API (read-only) for automatic payment reconciliation from Timo notification emails.
  GMAIL_USER?: string;
  GMAIL_CLIENT_ID?: string;
  GMAIL_CLIENT_SECRET?: string;
  GMAIL_REFRESH_TOKEN?: string;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: 'USER' | 'ADMIN';
}

export type AppEnv = { Bindings: Env; Variables: { user: SessionUser } };
