import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { formatVND } from "@/lib/money";
import { DEFAULT_WHOLESALE_DISCOUNT, DEFAULT_WHOLESALE_QTY } from "@/lib/pricing";
import { AddToCart } from "@/components/products/AddToCart";
import { Card } from "@/components/ui/Card";

export default async function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const p = await prisma.product.findUnique({
    where: { slug: params.slug },
  });

  if (!p) return <div>Không tìm thấy sản phẩm.</div>;

  const imgs: string[] = JSON.parse(p.imagesJson);

  const wholesalePrice =
    p.wholesalePrice ??
    p.price - DEFAULT_WHOLESALE_DISCOUNT;

  const wholesaleQty =
    p.wholesaleQty ?? DEFAULT_WHOLESALE_QTY;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="p-0 overflow-hidden">
        <div className="relative aspect-[4/3]">
          <Image
            src={imgs[0]}
            alt={p.name}
            fill
            className="object-cover"
          />
        </div>
      </Card>

      <div className="space-y-4">
        {/* Tên sản phẩm */}
        <h1 className="text-2xl font-bold">{p.name}</h1>

        {/* Giá bán lẻ */}
        <div className="text-xl font-semibold text-hiimi-700">
          {formatVND(p.price)}
        </div>

        {/* Tồn kho */}
        <div className="text-sm text-gray-600">
          {p.quantity > 0 ? (
            <>Còn <b>{p.quantity}</b> sản phẩm</>
          ) : (
            <span className="text-red-600 font-medium">Hết hàng</span>
          )}
        </div>

        {/* Giá sỉ – LUÔN hiển thị, CHỈ 1 LẦN */}
        <div className="text-sm text-emerald-700 font-medium">
          Giá sỉ: {formatVND(wholesalePrice)} từ {wholesaleQty} sản phẩm trở lên.
        </div>

        {/* Mô tả */}
        <p className="text-gray-600">{p.description}</p>

        {/* Thêm vào giỏ */}
        <AddToCart
          product={{
            id: p.id,
            slug: p.slug,
            name: p.name,
            price: p.price,
            image: imgs[0],
            quantity: p.quantity,
            wholesalePrice: p.wholesalePrice,
            wholesaleQty: p.wholesaleQty,
          }}
        />

        <div className="text-sm text-gray-500">
          * Mọi đơn hàng cọc 30% trước, phần còn lại COD khi nhận.
        </div>
      </div>
    </div>
  );
}
