"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useCart } from "@/components/cart/CartContext";
import { useState } from "react";

export function ExpiredActions({ orderCode }: { orderCode: string }) {
  const router = useRouter();
  const cart = useCart();
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="mt-4 space-y-3">
      {msg ? <div className="text-sm text-red-600">{msg}</div> : null}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => router.push("/")}>Về trang chủ</Button>

        <Button
          variant="outline"
          onClick={async () => {
            try {
              const res = await fetch(`/api/orders/${orderCode}/reorder`, { method: "POST" });
              const json = await res.json().catch(() => null);
              if (!res.ok) {
                setMsg(json?.message ?? "Không đặt lại được đơn. Vui lòng thử lại.");
                return;
              }
              const items = Array.isArray(json?.items) ? json.items : [];
              cart.addMany(items);
              router.push("/cart");
            } catch {
              setMsg("Lỗi mạng. Vui lòng thử lại.");
            }
          }}
        >
          Đặt lại đơn
        </Button>
      </div>
    </div>
  );
}
