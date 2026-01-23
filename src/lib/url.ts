function getSiteBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.APP_BASE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.PUBLIC_BASE_URL ||
    process.env.VERCEL_URL ||
    "";

  if (!raw) return "";
  const withProto = raw.startsWith("http") ? raw : `https://${raw}`;
  const base = withProto.replace(/\/$/, "");
  // local/loopback không public -> email sẽ không tải được ảnh
  if (/localhost|127\.0\.0\.1/i.test(base)) return "";
  return base;
}

/**
 * Chuyển URL ảnh/path sang URL tuyệt đối để Gmail tải được.
 * - Nếu đã là http(s) => giữ nguyên
 * - Nếu là /path => ghép với base URL
 */
export function toPublicAbsoluteUrl(pathOrUrl?: string | null): string {
  const u = String(pathOrUrl || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;

  const base = getSiteBaseUrl();
  if (!base) return "";
  if (u.startsWith("/")) return `${base}${u}`;
  return `${base}/${u}`;
}
