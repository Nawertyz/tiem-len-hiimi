
import { useState } from "react";
import { uploadProductImage } from "@/lib/imageUpload";
import { useRouter } from "@/lib/navigation";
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
        urls.push(await uploadProductImage(file));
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
        <Input value={name} onChange={(e) => setName(e.target.value)} label="Tên sản phẩm *" />
        <Input value={slug} onChange={(e) => setSlug(e.target.value)} label="Đường dẫn (slug) *" placeholder="gau-bong-teddy" />

        <div className="grid gap-3 md:grid-cols-2">
          <Input value={price} onChange={(e) => setPrice(e.target.value)} label="Giá bán lẻ (VND) *" placeholder="189000" inputMode="numeric" />
          <Input value={quantity} onChange={(e) => setQuantity(e.target.value)} label="Số lượng tồn *" placeholder="20" inputMode="numeric" />
        </div>

        {/* ✅ Cân nặng (gram) bắt buộc */}
        <Input
            label="Cân nặng 1 sản phẩm (gram) *"
            hint="Dùng để tính phí ship ViettelPost."
            type="number"
            min={1}
            value={weightGram}
            onChange={(e) => setWeightGram(e.target.value)}
            placeholder="200"
            required
          />

        <Select label="Danh mục *" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">-- Chọn danh mục --</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>

        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} label="Mô tả *" rows={5} />

        <div className="space-y-2">
          <label className="block space-y-1">
            <span className="block text-sm font-medium text-stone-800">Ảnh sản phẩm * (JPG, PNG, WebP — ảnh lớn được tự thu nhỏ)</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => uploadFiles(e.target.files)} className="block w-full text-sm file:mr-3 file:min-h-[44px] file:rounded-lg file:border file:border-line file:bg-white file:px-4" />
          </label>
          {uploadingImages ? <div className="text-sm text-stone-600">Đang upload ảnh...</div> : null}
          {images.length ? (
            <div className="text-xs text-stone-600">Đã chọn: {images.length} ảnh</div>
          ) : (
            <div className="text-xs text-stone-600">Chưa có ảnh</div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Input
            value={wholesalePrice}
            onChange={(e) => setWholesalePrice(e.target.value)}
            label="Giá sỉ (VND, tuỳ chọn)" placeholder="179000" inputMode="numeric"
          />
          <Input
            value={wholesaleQty}
            onChange={(e) => setWholesaleQty(e.target.value)}
            label="Áp dụng giá sỉ từ (sản phẩm, tuỳ chọn)" placeholder="30" inputMode="numeric"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Đang bán (hiển thị cho khách)
        </label>

        {err ? <div className="text-sm text-red-600">{err}</div> : null}

        <Button onClick={create} disabled={loading}>
          {loading ? "Đang tạo..." : "Tạo sản phẩm"}
        </Button>
      </Card>
    </div>
  );
}
