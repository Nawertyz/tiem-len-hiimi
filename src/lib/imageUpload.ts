/**
 * Product photos are stored in D1 (Cloudflare Free: 500 MB per database), so they are scaled down in the
 * browser before upload: longest side ≤ 1600 px, JPEG quality 0.82 — typically 150–400 KB instead of 3–8 MB
 * phone photos. Small images are sent unchanged. The server still validates type and size (≤ 1.9 MB).
 */
const MAX_SIDE = 1600;
const KEEP_BELOW = 400_000;

export async function shrinkImage(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    return file; // let the server reject unreadable files with a clear message
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size <= KEEP_BELOW) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.fillStyle = '#ffffff'; // transparent PNG areas become white instead of black in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
  return blob && blob.size < file.size ? blob : file;
}

export async function uploadProductImage(file: File): Promise<string> {
  const fd = new FormData();
  const body = await shrinkImage(file);
  fd.append('file', body, body === file ? file.name : file.name.replace(/\.\w+$/, '') + '.jpg');
  const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'same-origin' });
  const j = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
  if (!res.ok || !j.url) throw new Error(j.message || 'Upload ảnh thất bại');
  return j.url;
}
