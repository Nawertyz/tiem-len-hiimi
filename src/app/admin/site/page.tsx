
import { useEffect, useMemo, useState } from "react";
import { Textarea } from "@/components/ui/Textarea";
import { useRouter } from "@/lib/navigation";
import { Link } from "@/lib/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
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
          <div className="text-sm text-stone-700 mt-2">{err}</div>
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
          <div className="text-sm text-stone-600">Cập nhật Giới thiệu, Liên hệ, sản phẩm nổi bật và xem ngay trên Trang chủ.</div>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/" variant="outline">Mở Trang chủ</ButtonLink>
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
            <Input label="Tiêu đề" value={data?.heroTitle || ""} onChange={(e) => setData((p) => (p ? { ...p, heroTitle: e.target.value } : p))} />
          </div>
          <div>
            <Input label="Mô tả" value={data?.heroSubtitle || ""} onChange={(e) => setData((p) => (p ? { ...p, heroSubtitle: e.target.value } : p))} />
          </div>
        </div>

        <div className="mt-4">
          <Input label="Sản phẩm nổi bật (nhập danh sách Product ID, cách nhau bằng dấu phẩy)"
            value={featuredText}
            onChange={(e) => {
              const v = e.target.value;
              setData((p) => (p ? { ...p, featuredProductIds: v.split(",").map((x) => x.trim()).filter(Boolean) } : p));
            }}
            placeholder="vd: clt...1, clt...2"
          />
          <div className="text-xs text-stone-600 mt-1">Nếu để trống, Trang chủ sẽ tự lấy sản phẩm mới nhất.</div>
        </div>
      </Card>

      <Card>
        <div className="font-semibold mb-3">Giới thiệu</div>
        <div className="grid gap-3">
          <div>
            <Input label="Tiêu đề" value={data?.aboutTitle || ""} onChange={(e) => setData((p) => (p ? { ...p, aboutTitle: e.target.value } : p))} />
          </div>
          <div>
            <Textarea
              label="Nội dung"
              className="min-h-[160px] text-sm"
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
            <Input label="Hotline" value={data?.hotline || ""} onChange={(e) => setData((p) => (p ? { ...p, hotline: e.target.value } : p))} />
          </div>
          <div>
            <Input label="Địa chỉ" value={data?.address || ""} onChange={(e) => setData((p) => (p ? { ...p, address: e.target.value } : p))} />
          </div>
          <div>
            <Input label="Facebook URL" value={data?.facebookUrl || ""} onChange={(e) => setData((p) => (p ? { ...p, facebookUrl: e.target.value } : p))} />
          </div>
          <div>
            <Input label="Instagram URL" value={data?.instagramUrl || ""} onChange={(e) => setData((p) => (p ? { ...p, instagramUrl: e.target.value } : p))} />
          </div>
          <div className="md:col-span-2">
            <Input label="Zalo URL" value={data?.zaloUrl || ""} onChange={(e) => setData((p) => (p ? { ...p, zaloUrl: e.target.value } : p))} />
          </div>
        </div>
      </Card>
    </div>
  );
}
