/**
 * Only same-origin paths are accepted as post-login destinations (prevents open redirects such as
 * "//evil.example", "/\evil.example" or "https://evil.example").
 */
export function safeRedirect(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001f]/.test(raw)) return fallback;
  try {
    const u = new URL(raw, 'https://same.origin');
    return u.origin === 'https://same.origin' ? u.pathname + u.search + u.hash : fallback;
  } catch {
    return fallback;
  }
}
