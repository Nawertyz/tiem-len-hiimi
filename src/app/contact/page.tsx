"use client";

import { useEffect, useState } from "react";
import { Facebook, Instagram, MessageCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function ContactPage() {
  const [site, setSite] = useState<any>(null);
  const [name, setName] = useState("");
  useEffect(() => {
    fetch("/api/site", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSite(d))
      .catch(() => setSite(null));
  }, []);
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, phone, message }),
      });
      if (!res.ok) throw new Error("Gửi thất bại");
      setStatus("Gửi thành công, shop sẽ liên hệ lại sớm!");
      setName("");
      setPhone("");
      setMessage("");
    } catch (err) {
      setStatus("Có lỗi xảy ra, vui lòng thử lại.");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Liên hệ</h1>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <div className="font-semibold">Thông tin cửa hàng</div>
          <div className="mt-3 text-sm text-gray-700 space-y-2">
            <div><span className="font-medium">Địa chỉ:</span> {site?.address || "(chưa cấu hình)"}</div>
            <div><span className="font-medium">Số điện thoại:</span> {site?.hotline || "(chưa cấu hình)"}</div>
            <div><span className="font-medium">Giờ làm việc:</span> 09:00 – 21:00</div>
            <div className="pt-2 text-gray-600">
              Kết nối:
              <div className="mt-1 flex flex-wrap gap-3 text-hiimi-700">
                <a
                  href={site?.zaloUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Zalo"
                  className="hover:text-hiimi-600"
                >
                  <MessageCircle className="h-5 w-5" />
                </a>
                <a
                  href={site?.facebookUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="hover:text-hiimi-600"
                >
                  <Facebook className="h-5 w-5" />
                </a>
                <a
                  href={site?.instagramUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="hover:text-hiimi-600"
                >
                  <Instagram className="h-5 w-5" />
                </a>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="font-semibold">Gửi tin nhắn</div>
          <form className="mt-3 space-y-3" onSubmit={onSubmit}>
            <input className="w-full rounded-xl border px-4 py-2 text-sm" placeholder="Họ tên" value={name} onChange={(e) => setName(e.target.value)} />
            <input className="w-full rounded-xl border px-4 py-2 text-sm" placeholder="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <textarea className="w-full rounded-xl border px-4 py-2 text-sm" rows={4} placeholder="Nội dung..." value={message} onChange={(e) => setMessage(e.target.value)} />
            <button className="rounded-full bg-hiimi-600 text-white px-4 py-2 text-sm hover:bg-hiimi-700" type="submit">
              Gửi
            </button>
            {status && <div className="text-xs text-gray-500 mt-2">{status}</div>}
          </form>
        </Card>
      </div>
    </div>
  );
}
