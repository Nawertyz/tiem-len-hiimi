"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Tự gọi API check-payment để kích hoạt đối soát Gmail.
 * - Chạy trong 10 phút đầu (theo luật hiện tại ở backend).
 * - Không await/không block UI.
 * - Khi matched => router.refresh() để server component re-fetch trạng thái.
 */
export function AutoReconcileClient({
  orderCode,
  enabled,
}: {
  orderCode: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [hint, setHint] = useState<string | null>(null);
  const stoppedRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    if (!orderCode) return;
    stoppedRef.current = false;

    let tries = 0;

    const tick = async () => {
      if (stoppedRef.current) return;
      tries++;
      try {
        const res = await fetch(`/api/orders/${orderCode}/check-payment`, { method: "POST" });
        const j = await res.json().catch(() => null);
        if (j?.matched) {
          stoppedRef.current = true;
          setHint("Đã xác nhận giao dịch. Đang cập nhật...");
          router.refresh();
          return;
        }
        // chỉ hiển thị hint nhẹ sau vài lần để tránh spam
        if (tries === 2) setHint("Đang kiểm tra thanh toán tự động...");
      } catch {
        // im lặng để không ảnh hưởng UX
      }
    };

    // chạy ngay 1 lần, sau đó polling
    tick();
    const id = setInterval(tick, 12000); // 12s/lần (nhẹ server + vẫn kịp thời)

    return () => {
      stoppedRef.current = true;
      clearInterval(id);
    };
  }, [enabled, orderCode, router]);

  if (!enabled) return null;

  return hint ? <div className="text-xs text-gray-500 mt-2">{hint}</div> : null;
}
