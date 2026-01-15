export function roundToThousand(vnd: number) {
  return Math.round(vnd / 1000) * 1000;
}

export function formatVND(vnd: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(vnd);
}
