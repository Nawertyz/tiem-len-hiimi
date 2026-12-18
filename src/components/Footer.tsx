
import { Facebook, Instagram, MessageCircle } from "lucide-react";
import { Link } from "@/lib/navigation";
import { useEffect, useMemo, useState } from "react";

export function Footer() {
  const [site, setSite] = useState<any>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    fetch("/api/site", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSite(d))
      .catch(() => setSite(null));
  }, []);

  // Chỉ tính year ở client để tránh hydration mismatch
  const year = useMemo(() => (mounted ? new Date().getFullYear() : null), [mounted]);

  const zaloUrl = site?.zaloUrl || "https://zalo.me/0916846860";
  const facebookUrl = site?.facebookUrl || "https://www.facebook.com/nawertyz";
  const instagramUrl = site?.instagramUrl || "https://www.instagram.com/nawertyz/";

  const hotline = site?.hotline || "0916846860";
  const address = site?.address || "850 Láng, phường Láng, Hà Nội";
  const heroSubtitle =
    site?.heroSubtitle || "Sản phẩm móc len thủ công – làm bằng cả sự tỉ mỉ và yêu thương.";

  return (
    <footer className="border-t bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 grid gap-6 md:grid-cols-3">
        <div>
          <div className="font-bold text-lg">
            <span className="text-hiimi-600">Tiệm len</span> Hiimi
          </div>
          <p className="text-sm text-stone-600 mt-2">{heroSubtitle}</p>
        </div>

        <div className="text-sm">
          <div className="font-semibold">Chính sách</div>
          <ul className="mt-2 space-y-1 text-stone-600">
            <li>
              <Link href="/about#chinh-sach-doi-tra" className="hover:text-hiimi-600">
                Chính sách đổi trả
              </Link>
            </li>
            <li>
              <Link href="/about#chinh-sach-van-chuyen" className="hover:text-hiimi-600">
                Chính sách vận chuyển
              </Link>
            </li>
            <li>
              <Link href="/about#chinh-sach-si-le" className="hover:text-hiimi-600">
                Chính sách sỉ / lẻ
              </Link>
            </li>
          </ul>
        </div>

        <div className="text-sm">
          <div className="font-semibold">Kết nối</div>
          <ul className="mt-2 space-y-1 text-stone-600">
            <li className="flex items-center gap-3">
              <a
                href={zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Zalo"
                className="hover:text-hiimi-600"
              >
                <MessageCircle className="h-5 w-5" />
              </a>
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="hover:text-hiimi-600"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="hover:text-hiimi-600"
              >
                <Instagram className="h-5 w-5" />
              </a>
            </li>

            {/* Nếu vẫn muốn “siêu chắc” tránh mismatch: chỉ show sau mounted */}
            <li suppressHydrationWarning>Hotline: {mounted ? hotline : ""}</li>
            <li suppressHydrationWarning>Địa chỉ: {mounted ? address : ""}</li>
          </ul>
        </div>
      </div>

      <div className="text-xs text-stone-600 text-center pb-6" suppressHydrationWarning>
        © {year ?? ""} Tiệm len Hiimi
      </div>
    </footer>
  );
}
