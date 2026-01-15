"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

type SiteContent = {
  heroTitle: string;
  heroSubtitle: string;
  aboutTitle: string;
  aboutBody: string;
  hotline: string;
  address: string;
  facebookUrl?: string;
  instagramUrl?: string;
  zaloUrl?: string;
  featuredProductIds: string[];
};

export default function AdminSitePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<SiteContent | null>(null);

  const featuredText = useMemo(() => (data?.featuredProductIds || []).join(","), [data?.featuredProductIds]);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/admin/site", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.message || "Không tải được nội dung site");
        setData(json.data);
      } catch (e: any) {
        setErr(e?.message || "Không tải được");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function save() {
    if (!data) return;
    setMsg(null);
    setErr(null);
    try {
      setSaving(true);
      const payload = {
        ...data,
        featuredProductIds: featuredText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/admin/site", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message || "Không thể lưu");
      setData(json.data);
      setMsg("Đã lưu. Bạn có thể mở Trang chủ để xem thay đổi.");
    } catch (e: any) {
      setErr(e?.message || "Lỗi khi lưu");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="p-6">Đang tải...</div>;
  if (err && !data) {
    return (
      <div className="p-6">
        <Card>
          <div className="font-semibold text-red-600">Không thể mở trang</div>
          <div className="text-sm text-gray-700 mt-2">{err}</div>
          <div className="mt-4">
            <Button onClick={() => router.refresh()}>Thử lại</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="text-2xl font-bold">Chỉnh sửa nội dung website</div>
          <div className="text-sm text-gray-600">Cập nhật Giới thiệu, Liên hệ, sản phẩm nổi bật và xem ngay trên Trang chủ.</div>
        </div>
        <div className="flex gap-2">
          <Link href="/" className="inline-flex">
            <Button variant="outline">Mở Trang chủ</Button>
          </Link>
          <Button onClick={save} disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu"}
          </Button>
        </div>
      </div>

      {msg ? <div className="text-sm text-emerald-600">{msg}</div> : null}
      {err ? <div className="text-sm text-red-600">{err}</div> : null}

      <Card>
        <div className="font-semibold mb-3">Trang chủ</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div className="text-sm text-gray-700 mb-1">Tiêu đề</div>
            <Input value={data?.heroTitle || ""} onChange={(e) => setData((p) => (p ? { ...p, heroTitle: e.target.value } : p))} />
          </div>
          <div>
            <div className="text-sm text-gray-700 mb-1">Mô tả</div>
            <Input value={data?.heroSubtitle || ""} onChange={(e) => setData((p) => (p ? { ...p, heroSubtitle: e.target.value } : p))} />
          </div>
        </div>

        <div className="mt-4">
          <div className="text-sm text-gray-700 mb-1">Sản phẩm nổi bật (nhập danh sách Product ID, cách nhau bằng dấu phẩy)</div>
          <Input
            value={featuredText}
            onChange={(e) => {
              const v = e.target.value;
              setData((p) => (p ? { ...p, featuredProductIds: v.split(",").map((x) => x.trim()).filter(Boolean) } : p));
            }}
            placeholder="vd: clt...1, clt...2"
          />
          <div className="text-xs text-gray-500 mt-1">Nếu để trống, Trang chủ sẽ tự lấy sản phẩm mới nhất.</div>
        </div>
      </Card>

      <Card>
        <div className="font-semibold mb-3">Giới thiệu</div>
        <div className="grid gap-3">
          <div>
            <div className="text-sm text-gray-700 mb-1">Tiêu đề</div>
            <Input value={data?.aboutTitle || ""} onChange={(e) => setData((p) => (p ? { ...p, aboutTitle: e.target.value } : p))} />
          </div>
          <div>
            <div className="text-sm text-gray-700 mb-1">Nội dung</div>
            <textarea
              className="w-full min-h-[160px] rounded border px-3 py-2 text-sm"
              value={data?.aboutBody || ""}
              onChange={(e) => setData((p) => (p ? { ...p, aboutBody: e.target.value } : p))}
            />
          </div>
        </div>
      </Card>

      <Card>
        <div className="font-semibold mb-3">Liên hệ</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div className="text-sm text-gray-700 mb-1">Hotline</div>
            <Input value={data?.hotline || ""} onChange={(e) => setData((p) => (p ? { ...p, hotline: e.target.value } : p))} />
          </div>
          <div>
            <div className="text-sm text-gray-700 mb-1">Địa chỉ</div>
            <Input value={data?.address || ""} onChange={(e) => setData((p) => (p ? { ...p, address: e.target.value } : p))} />
          </div>
          <div>
            <div className="text-sm text-gray-700 mb-1">Facebook URL</div>
            <Input value={data?.facebookUrl || ""} onChange={(e) => setData((p) => (p ? { ...p, facebookUrl: e.target.value } : p))} />
          </div>
          <div>
            <div className="text-sm text-gray-700 mb-1">Instagram URL</div>
            <Input value={data?.instagramUrl || ""} onChange={(e) => setData((p) => (p ? { ...p, instagramUrl: e.target.value } : p))} />
          </div>
          <div className="md:col-span-2">
            <div className="text-sm text-gray-700 mb-1">Zalo URL</div>
            <Input value={data?.zaloUrl || ""} onChange={(e) => setData((p) => (p ? { ...p, zaloUrl: e.target.value } : p))} />
          </div>
        </div>
      </Card>
    </div>
  );
}
