
import { Link } from "@/lib/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession, signOut } from "@/lib/session";
import { useCart } from "@/components/cart/CartContext";
import { ShoppingBag, User, Menu, X } from "lucide-react";

export function Navbar() {
  const { data } = useSession();
  const { count } = useCart();

  const role = (data?.user as any)?.role as string | undefined;
  const isAdmin = role === "ADMIN";
  const displayName =
    isAdmin ? "Admin" : data?.user?.name ?? data?.user?.email ?? "Tài khoản";

  const [openMenu, setOpenMenu] = useState(false); // account dropdown
  const [mobileOpen, setMobileOpen] = useState(false); // drawer

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const t = e.target as any;
      if (menuRef.current && !menuRef.current.contains(t)) setOpenMenu(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <>
      {/* ================= HEADER ================= */}
      <header className="sticky top-0 z-50 border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3">
          {/* ===== MOBILE / TABLET ===== */}
          <div className="lg:hidden flex items-center h-12 gap-2">
            {/* LEFT: ☰ + Logo together */}
            <div className="flex items-center gap-2 flex-none">
              <button
                onClick={() => setMobileOpen((v) => !v)}
                className="p-2 rounded-lg hover:bg-stone-50 transition"
                aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <Link href="/" className="font-bold text-base whitespace-nowrap">
                <span className="text-hiimi-600">Tiệm Len</span> Hiimi
              </Link>
            </div>

            {/* RIGHT: cart + account/login */}
            <div className="ml-auto flex items-center gap-2">
              {!isAdmin && (
                <Link
                  href="/cart"
                  className="inline-flex items-center p-2 rounded-lg hover:bg-stone-50"
                  aria-label="Giỏ hàng"
                >
                  {/* bọc icon để badge bám sát icon, không bị xa do padding */}
                  <div className="relative">
                    <ShoppingBag className="h-5 w-5" />
                    {count > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] rounded-full bg-hiimi-600 text-white text-[10px] font-semibold flex items-center justify-center leading-none">
                        {count}
                      </span>
                    )}
                  </div>
                </Link>
              )}

              {data?.user ? (
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setOpenMenu((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-full border px-3 h-9 text-sm hover:bg-stone-50"
                  >
                    <User className="h-4 w-4" />
                    <span className="max-w-[120px] truncate">{displayName}</span>
                  </button>

                  {openMenu ? (
                    <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border bg-white shadow-lg overflow-hidden">
                      {isAdmin ? (
                        <>
                          <Link
                            href="/account?view=profile"
                            onClick={() => setOpenMenu(false)}
                            className="block px-4 py-2 hover:bg-stone-50"
                          >
                            Thông tin cá nhân
                          </Link>
                          <Link
                            href="/account?view=password"
                            onClick={() => setOpenMenu(false)}
                            className="block px-4 py-2 hover:bg-stone-50"
                          >
                            Đổi mật khẩu
                          </Link>
                          <Link
                            href="/admin/orders"
                            onClick={() => setOpenMenu(false)}
                            className="block px-4 py-2 hover:bg-stone-50"
                          >
                            Quản lý đơn hàng
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            href="/account?view=profile"
                            onClick={() => setOpenMenu(false)}
                            className="block px-4 py-2 hover:bg-stone-50"
                          >
                            Thông tin cá nhân
                          </Link>
                          <Link
                            href="/account?view=password"
                            onClick={() => setOpenMenu(false)}
                            className="block px-4 py-2 hover:bg-stone-50"
                          >
                            Đổi mật khẩu
                          </Link>
                          <Link
                            href="/orders"
                            onClick={() => setOpenMenu(false)}
                            className="block px-4 py-2 hover:bg-stone-50"
                          >
                            Đơn hàng của tôi
                          </Link>
                        </>
                      )}

                      <div className="border-t" />
                      <button
                        type="button"
                        onClick={() => signOut()}
                        className="w-full text-left px-4 py-2 hover:bg-stone-50"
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
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-hiimi-600 text-white px-3 h-9 text-sm hover:bg-hiimi-700"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    className="hidden sm:inline-flex items-center justify-center whitespace-nowrap rounded-full border px-3 h-9 text-sm hover:bg-stone-50"
                  >
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* ===== DESKTOP ===== */}
          <div className="hidden lg:flex items-center justify-between">
            <Link href="/" className="font-bold text-lg">
              <span className="text-hiimi-600">Tiệm Len</span> Hiimi
            </Link>

            <nav className="flex items-center gap-4 text-sm">
              {isAdmin ? (
                <Link href="/" className="hover:text-hiimi-600">
                  Trang chủ
                </Link>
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

                  <Link
                    href="/cart"
                    className="inline-flex items-center hover:text-hiimi-600"
                    aria-label="Giỏ hàng"
                  >
                    <div className="relative">
                      <ShoppingBag className="h-5 w-5" />
                      {count > 0 ? (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-hiimi-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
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
                    className="hover:text-hiimi-600 inline-flex items-center gap-2 rounded-full border px-3 py-2 hover:bg-stone-50"
                  >
                    <User className="h-4 w-4" />
                    <span className="max-w-[160px] truncate">{displayName}</span>
                  </button>

                  {openMenu ? (
                    <div className="absolute right-0 mt-2 w-56 rounded-xl border bg-white shadow-lg overflow-hidden">
                      <Link
                        href="/account?view=profile"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-stone-50"
                      >
                        Thông tin cá nhân
                      </Link>
                      <Link
                        href="/account?view=password"
                        onClick={() => setOpenMenu(false)}
                        className="block px-4 py-2 hover:bg-stone-50"
                      >
                        Đổi mật khẩu
                      </Link>
                      {!isAdmin ? (
                        <Link
                          href="/orders"
                          onClick={() => setOpenMenu(false)}
                          className="block px-4 py-2 hover:bg-stone-50"
                        >
                          Đơn hàng của tôi
                        </Link>
                      ) : null}
                      <div className="border-t" />
                      <button
                        type="button"
                        onClick={() => signOut()}
                        className="w-full text-left px-4 py-2 hover:bg-stone-50"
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
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-hiimi-600 text-white px-4 h-10 leading-none hover:bg-hiimi-700"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-full border px-4 h-10 leading-none hover:bg-stone-50"
                  >
                    Đăng ký
                  </Link>
                </>
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* ================= MOBILE DRAWER (ANIMATED, NOT COVER HEADER) ================= */}
      <div
        className={[
          "fixed inset-x-0 top-14 bottom-0 z-40 lg:hidden",
          "transition-all duration-300 ease-out",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        ].join(" ")}
      >
        {/* overlay */}
        <div
          className={[
            "absolute inset-0 bg-black/40",
            "transition-opacity duration-300",
            mobileOpen ? "opacity-100" : "opacity-0",
          ].join(" ")}
          onClick={() => setMobileOpen(false)}
        />

        {/* drawer */}
        <aside
          className={[
            "absolute left-0 top-0 h-full w-72 bg-white shadow-xl p-4 flex flex-col",
            "transform transition-transform duration-300 ease-out",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          ].join(" ")}
        >
          <nav className="flex-1 space-y-2 text-sm">
            <Link
              href="/"
              className="block rounded-lg px-3 py-2 hover:bg-stone-50"
              onClick={() => setMobileOpen(false)}
            >
              Trang chủ
            </Link>

            {!isAdmin ? (
              <>
                <Link
                  href="/products"
                  className="block rounded-lg px-3 py-2 hover:bg-stone-50"
                  onClick={() => setMobileOpen(false)}
                >
                  Sản phẩm
                </Link>
                <Link
                  href="/about"
                  className="block rounded-lg px-3 py-2 hover:bg-stone-50"
                  onClick={() => setMobileOpen(false)}
                >
                  Giới thiệu
                </Link>
                <Link
                  href="/contact"
                  className="block rounded-lg px-3 py-2 hover:bg-stone-50"
                  onClick={() => setMobileOpen(false)}
                >
                  Liên hệ
                </Link>
                {!data?.user ? (
                  <Link
                    href="/register"
                    className="block rounded-lg px-3 py-2 hover:bg-stone-50"
                    onClick={() => setMobileOpen(false)}
                  >
                    Đăng ký tài khoản
                  </Link>
                ) : null}
              </>
            ) : (
              <Link
                href="/admin/orders"
                className="block rounded-lg px-3 py-2 hover:bg-stone-50"
                onClick={() => setMobileOpen(false)}
              >
                Quản lý đơn hàng
              </Link>
            )}
          </nav>

          <div className="text-xs text-stone-600">© Tiệm Len Hiimi</div>
        </aside>
      </div>
    </>
  );
}
