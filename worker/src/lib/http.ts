/** HTTP helpers. Errors keep the `{ message }` JSON shape the frontend already reads. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const bad = (message = 'Dữ liệu không hợp lệ') => new HttpError(400, message);
export const unauthorized = () => new HttpError(401, 'Unauthorized');
export const forbidden = (message = 'Forbidden') => new HttpError(403, message);
export const notFound = (message = 'Not found') => new HttpError(404, message);

export async function readJson<T = unknown>(request: Request): Promise<T | null> {
  const text = await request.text();
  if (text.length > 256 * 1024) throw new HttpError(413, 'Dữ liệu quá lớn');
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const nowIso = (): string => new Date().toISOString();
export const newId = (): string => crypto.randomUUID();
