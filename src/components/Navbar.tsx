"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useCart } from "@/components/cart/CartContext";
import { ShoppingBag, User } from "lucide-react";

export function Navbar() {
  const { data } = useSession();
  const { count } = useCart();

  const role = (data?.user as any)?.role as string | undefined;
  const isAdmin = role === "ADMIN";
  const displayName =
    isAdmin ? "Admin" : data?.user?.name ?? data?.user?.email ?? "Tài khoản";

  const [openMenu, setOpenMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(e.target as any)) setOpenMenu(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
        <Link href="/" className="font-bold text-lg">
          <span className="text-hiimi-600">Tiệm Len</span> Hiimi
        </Link>

        <nav className="flex items-center gap-4 text-sm">
          {isAdmin ? (
            <>

              <Link href="/" className="hover:text-hiimi-600">
                Trang chủ
              </Link>
            </>
          ) : (
            <>
              <Link href="/products" className="hover:text-hiimi-600">
                Sản phẩm
              </Link>
              <Link href="/about" className="hover:text-hiimi-600">
                Giới thiệu
              </Link>
              <Link href="/contact" className="hover:text-hiimi-600">
                Liên hệ
              </Link>

              <Link href="/cart" className="relative inline-flex items-center hover:text-hiimi-600">
                <div className="relative">
                  <ShoppingBag className="h-5 w-5" />
                  {count > 0 ? (
                    <span className="
  absolute -top-2 -right-2
  min-w-[18px] h-[18px]
  rounded-full
  bg-hiimi-600 text-white
  text-[10px] font-semibold
  flex items-center justify-center
  leading-none
">
  {count}
</span>

                  ) : null}
                </div>
              </Link>
            </>
          )}

          {data?.user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setOpenMenu((v) => !v)}
                className="hover:text-hiimi-600 inline-flex items-center gap-2 rounded-full border px-3 py-1 hover:bg-gray-50"
              >
                <User className="h-4 w-4" />
                <span className="max-w-[160px] truncate">{displayName}</span>
              </button>

              {openMenu ? (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border bg-white shadow-lg overflow-hidden">
                  {isAdmin ? (
                    <>
                      <Link
                        href="/account?view=profile"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Thông tin cá nhân
                      </Link>
                      <Link
                        href="/account?view=password"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Đổi mật khẩu
                      </Link>
                      <Link
                        href="/admin/orders"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Quản lý đơn hàng
                      </Link>
                      {/* Admin chỉnh nội dung website */}

                      <Link 
                        href="/admin/products"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                        >
                         Quản lý sản phẩm
                      </Link>
                      <Link
                        href="/admin/site"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Chỉnh sửa trang chủ
                      </Link>
                      <Link
                        href="/admin/reports"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Báo cáo - Thống kê doanh thu
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/account?view=profile"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Thông tin cá nhân
                      </Link>
                      <Link
                        href="/account?view=password"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Đổi mật khẩu
                      </Link>
                      <Link
                        href="/orders"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-gray-50"
                      >
                        Đơn hàng của tôi
                      </Link>
                    </>
                  )}

                  <div className="border-t" />
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="w-full text-left px-4 py-2 hover:bg-gray-50"
                  >
                    Đăng xuất
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-full bg-hiimi-600 text-white px-3 py-1 hover:bg-hiimi-700"
              >
                Đăng nhập
              </Link>
              <Link href="/register" className="rounded-full border px-3 py-1 hover:bg-gray-50">
                Đăng ký
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
