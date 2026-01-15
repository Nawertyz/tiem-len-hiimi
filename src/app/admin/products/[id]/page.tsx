"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { CATEGORIES } from "@/lib/categories";

type ProductDTO = {
  id: string;
  name: string;
  slug: string;
  price: number;
  quantity: number;
  category: string;
  description: string;
  images: string[];
  isActive: boolean;
  wholesalePrice?: number | null;
  wholesaleQty?: number | null;
  weightGram: number; // ✅ có trong DTO
};

export default function AdminProductEdit() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const [p, setP] = useState<ProductDTO | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    const res = await fetch(`/api/admin/products/${id}`, { cache: "no-store" });
    if (!res.ok) return;
    const j = await res.json();
    setP(j);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErr(null);
    setMsg(null);
    setUploadingImages(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload?folder=products", { method: "POST", body: fd });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j?.message || "Upload ảnh thất bại");
        urls.push(j.url);
      }
      setP((prev) => (prev ? { ...prev, images: [...(prev.images || []), ...urls] } : prev));
      setMsg(`Đã upload ${urls.length} ảnh ✅`);
    } catch (e: any) {
      setErr(e?.message || "Upload ảnh thất bại");
    } finally {
      setUploadingImages(false);
    }
  }

  function removeImage(url: string) {
    setP((prev) => (prev ? { ...prev, images: (prev.images || []).filter((x) => x !== url) } : prev));
  }

  async function save() {
    if (!p) return;
    setErr(null);
    setMsg(null);

    if (!p.name || !p.slug || !p.category || !p.description) return setErr("Vui lòng nhập đủ thông tin.");
    if ((p.images || []).length === 0) return setErr("Vui lòng chọn ít nhất 1 ảnh sản phẩm.");
    if ((p.price || 0) <= 0) return setErr("Giá phải lớn hơn 0.");
    if ((p.quantity ?? 0) < 0) return setErr("Số lượng không hợp lệ.");
    if ((p.weightGram || 0) < 1) return setErr("Cân nặng (gram) phải >= 1.");

    if (p.wholesalePrice != null && p.wholesalePrice <= 0) return setErr("Giá sỉ không hợp lệ.");
    if (p.wholesaleQty != null && p.wholesaleQty < 1) return setErr("Số lượng áp dụng giá sỉ không hợp lệ.");

    setLoading(true);
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: p.name,
        slug: p.slug,
        price: p.price,
        quantity: p.quantity,
        category: p.category,
        description: p.description,
        images: p.images,
        isActive: p.isActive,
        wholesalePrice: p.wholesalePrice ?? null,
        wholesaleQty: p.wholesaleQty ?? null,
        weightGram: p.weightGram, // ✅ GỬI LÊN API
      }),
    });
    setLoading(false);

    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setErr(j?.message || "Lưu thất bại");

    setMsg("Đã lưu ✅");
    load();
  }

  async function del() {
    if (!confirm("Xoá sản phẩm này?")) return;
    setErr(null);
    setMsg(null);

    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setErr(j?.message || "Xoá thất bại");

    router.push("/admin/products");
  }

  if (!p) return <div>Đang tải...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">Chỉnh sửa sản phẩm</h1>
        <Button variant="outline" onClick={del}>
          Xoá
        </Button>
      </div>

      <Card className="space-y-3">
        <Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Tên sản phẩm" />
        <Input value={p.slug} onChange={(e) => setP({ ...p, slug: e.target.value })} placeholder="Slug" />

        <div className="grid gap-3 md:grid-cols-2">
          <Input
            value={String(p.price)}
            onChange={(e) => setP({ ...p, price: Number(e.target.value) || 0 })}
            placeholder="Giá (VND)"
          />
          <Input
            value={String(p.quantity ?? 0)}
            onChange={(e) => setP({ ...p, quantity: Number(e.target.value) || 0 })}
            placeholder="Số lượng tồn"
          />
        </div>

        {/* ✅ CÂN NẶNG (GRAM) */}
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Cân nặng (gram) *</label>
          <Input
            type="number"
            min={1}
            value={String(p.weightGram ?? 0)}
            onChange={(e) => setP({ ...p, weightGram: Number(e.target.value) || 0 })}
            placeholder="Trọng lượng của 1 sản phẩm (Ví dụ: 200g)"
            required
          />
        </div>

        <Select value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })}>
          <option value="">-- Chọn danh mục --</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>

        <Textarea
          value={p.description}
          onChange={(e) => setP({ ...p, description: e.target.value })}
          placeholder="Mô tả"
          rows={5}
        />

        <div className="space-y-2">
          <div className="text-sm font-medium">Ảnh sản phẩm (bắt buộc)</div>
          <input type="file" accept="image/*" multiple onChange={(e) => uploadFiles(e.target.files)} />
          {uploadingImages ? <div className="text-sm text-gray-600">Đang upload ảnh...</div> : null}

          {(p.images || []).length ? (
            <div className="space-y-2">
              <div className="text-xs text-gray-600">Đang có: {(p.images || []).length} ảnh</div>
              <div className="flex flex-wrap gap-2">
                {(p.images || []).map((url) => (
                  <button
                    type="button"
                    key={url}
                    onClick={() => removeImage(url)}
                    className="text-xs px-3 py-1 rounded-full border border-gray-200 hover:bg-gray-50"
                    title="Bấm để xoá ảnh này khỏi sản phẩm"
                  >
                    Xoá ảnh
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs text-gray-500">Chưa có ảnh</div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Input
            value={String(p.wholesalePrice ?? "")}
            onChange={(e) => setP({ ...p, wholesalePrice: e.target.value ? Number(e.target.value) : null })}
            placeholder="Giá sỉ (tuỳ chọn)"
          />
          <Input
            value={String(p.wholesaleQty ?? "")}
            onChange={(e) => setP({ ...p, wholesaleQty: e.target.value ? Number(e.target.value) : null })}
            placeholder="Số lượng áp dụng giá sỉ (tuỳ chọn)"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={p.isActive} onChange={(e) => setP({ ...p, isActive: e.target.checked })} />
          Đang bán (isActive)
        </label>

        {err ? <div className="text-sm text-red-600">{err}</div> : null}
        {msg ? <div className="text-sm text-hiimi-700">{msg}</div> : null}

        <Button onClick={save} disabled={loading}>
          {loading ? "Đang lưu..." : "Lưu"}
        </Button>
      </Card>
    </div>
  );
}
