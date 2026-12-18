
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getLineTotal } from "@/lib/pricing";

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  image: string;
  qty: number;
  slug: string;
  stock?: number | undefined;
  wholesalePrice?: number | null;
  wholesaleQty?: number | null;
};

type CartCtx = {
  items: CartItem[];
  add: (item: Omit<CartItem, "qty">, qty?: number) => void;
  addMany: (items: Array<Omit<CartItem, "qty"> & { qty: number }>) => void;
  remove: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  clear: () => void;
  total: number;
  count: number;
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "hiimi_cart_v1";

/** Reads the saved cart; corrupt or tampered data yields an empty cart instead of crashing the app. */
export function readStoredCart(): CartItem[] {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    const data: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(data)) return [];
    return data
      .filter((x): x is CartItem => !!x && typeof x === "object" && typeof (x as CartItem).productId === "string")
      .map((x) => ({ ...x, qty: Math.max(1, Math.floor(Number(x.qty) || 1)), price: Number(x.price) || 0 }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setItems(readStoredCart());
    setLoaded(true);
  }, []);

  useEffect(() => {
    // Do not overwrite the stored cart with the empty initial state before it has been read.
    if (!loaded) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* storage full or disabled: the cart still works for this visit */
    }
  }, [items, loaded]);

  const api: CartCtx = useMemo(() => {
    const add: CartCtx["add"] = (item, qty = 1) => {
      setItems((prev) => {
        const found = prev.find((x) => x.productId === item.productId);
        const maxStock = typeof (item as any).stock === "number" ? (item as any).stock : found?.stock;
        if (found) {
          const nextQty = found.qty + qty;
          const clamped = typeof maxStock === "number" ? Math.min(nextQty, maxStock) : nextQty;
          return prev.map((x) => (x.productId === item.productId ? { ...x, ...item, qty: Math.max(1, clamped) } : x));
        }
        const initQty = typeof maxStock === "number" ? Math.min(qty, maxStock) : qty;
        return [...prev, { ...item, qty: Math.max(1, initQty) }];
      });
    };

    const addMany: CartCtx["addMany"] = (incoming) => {
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      // Gộp nhiều item 1 lần (dùng cho tính năng "Đặt lại đơn")
      setItems((prev) => {
        const map = new Map(prev.map((x) => [x.productId, x] as const));
        for (const it of incoming) {
          if (!it?.productId) continue;
          const found = map.get(it.productId);
          const maxStock = typeof (it as any).stock === "number" ? (it as any).stock : found?.stock;
          const nextQty = (found?.qty ?? 0) + (it.qty ?? 0);
          const clamped = typeof maxStock === "number" ? Math.min(nextQty, maxStock) : nextQty;
          map.set(it.productId, {
            productId: it.productId,
            name: it.name,
            price: it.price,
            image: it.image,
            slug: it.slug,
            stock: (it as any).stock ?? found?.stock,
            wholesalePrice: it.wholesalePrice ?? found?.wholesalePrice,
            wholesaleQty: it.wholesaleQty ?? found?.wholesaleQty,
            qty: Math.max(1, clamped || 1),
          });
        }
        return Array.from(map.values());
      });
    };
    const remove: CartCtx["remove"] = (productId) => setItems((prev) => prev.filter((x) => x.productId !== productId));
    const setQty: CartCtx["setQty"] = (productId, qty) =>
      setItems((prev) =>
        prev.map((x) => {
          if (x.productId !== productId) return x;
          const maxStock = typeof x.stock === "number" ? x.stock : undefined;
          const clamped = typeof maxStock === "number" ? Math.min(qty, maxStock) : qty;
          return { ...x, qty: Math.max(1, clamped) };
        })
      );
    const clear = () => setItems([]);

    const total = items.reduce((s, x) => s + getLineTotal(x.price, x.qty, x.wholesalePrice, x.wholesaleQty), 0);
    const count = items.reduce((s, x) => s + x.qty, 0);

    return { items, add, addMany, remove, setQty, clear, total, count };
  }, [items]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
