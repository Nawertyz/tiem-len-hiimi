"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { CATEGORIES } from "@/lib/categories";

export default function AdminProductNew() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");

  // ✅ gram bắt buộc (admin nhập)
  const [weightGram, setWeightGram] = useState("");

  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [wholesaleQty, setWholesaleQty] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErr(null);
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
      setImages((prev) => [...prev, ...urls]);
    } catch (e: any) {
      setErr(e?.message || "Upload ảnh thất bại");
    } finally {
      setUploadingImages(false);
    }
  }

  async function create() {
    setErr(null);

    if (!name || !slug || !category || !description) return setErr("Vui lòng nhập đủ thông tin.");
    if (images.length === 0) return setErr("Vui lòng chọn ít nhất 1 ảnh sản phẩm.");

    const qtyNum = Number(quantity) || 0;
    if (qtyNum < 0) return setErr("Số lượng không hợp lệ.");

    const priceNum = Number(price) || 0;
    if (priceNum <= 0) return setErr("Giá phải lớn hơn 0.");

    const weightNum = Number(weightGram) || 0;
    if (weightNum < 1) return setErr("Cân nặng (gram) phải >= 1.");

    const wsPriceNum = wholesalePrice ? Number(wholesalePrice) : null;
    const wsQtyNum = wholesaleQty ? Number(wholesaleQty) : null;

    if (wsPriceNum !== null && wsPriceNum <= 0) return setErr("Giá sỉ không hợp lệ.");
    if (wsQtyNum !== null && wsQtyNum < 1) return setErr("Số lượng áp dụng giá sỉ không hợp lệ.");

    setLoading(true);
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        slug,
        price: priceNum,
        quantity: qtyNum,
        category,
        description,
        images,
        isActive,
        wholesalePrice: wsPriceNum,
        wholesaleQty: wsQtyNum,
        weightGram: weightNum, // ✅ gửi lên API
      }),
    });
    setLoading(false);

    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setErr(j?.message || "Tạo sản phẩm thất bại");

    router.push(`/admin/products/${j.id}`);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Thêm sản phẩm</h1>

      <Card className="space-y-3">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên sản phẩm" />
        <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Slug (ví dụ: gau-bong-teddy)" />

        <div className="grid gap-3 md:grid-cols-2">
          <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Giá (VND)" />
          <Input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Số lượng tồn" />
        </div>

        {/* ✅ Cân nặng (gram) bắt buộc */}
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Cân nặng (gram) *</label>
          <Input
            type="number"
            min={1}
            value={weightGram}
            onChange={(e) => setWeightGram(e.target.value)}
            placeholder="Trọng lượng của 1 sản phẩm (Ví dụ: 200g)"
            required
          />
        </div>

        <Select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">-- Chọn danh mục --</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>

        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mô tả" rows={5} />

        <div className="space-y-2">
          <div className="text-sm font-medium">Ảnh sản phẩm (bắt buộc)</div>
          <input type="file" accept="image/*" multiple onChange={(e) => uploadFiles(e.target.files)} />
          {uploadingImages ? <div className="text-sm text-gray-600">Đang upload ảnh...</div> : null}
          {images.length ? (
            <div className="text-xs text-gray-600">Đã chọn: {images.length} ảnh</div>
          ) : (
            <div className="text-xs text-gray-500">Chưa có ảnh</div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Input
            value={wholesalePrice}
            onChange={(e) => setWholesalePrice(e.target.value)}
            placeholder="Giá sỉ (tuỳ chọn)"
          />
          <Input
            value={wholesaleQty}
            onChange={(e) => setWholesaleQty(e.target.value)}
            placeholder="Số lượng áp dụng giá sỉ (tuỳ chọn)"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Đang bán (isActive)
        </label>

        {err ? <div className="text-sm text-red-600">{err}</div> : null}

        <Button onClick={create} disabled={loading}>
          {loading ? "Đang tạo..." : "Tạo sản phẩm"}
        </Button>
      </Card>
    </div>
  );
}
