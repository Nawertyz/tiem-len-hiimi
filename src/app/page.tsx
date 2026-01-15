import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { formatVND } from "@/lib/money";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { getSiteContent } from "@/lib/siteContent";

export default async function HomePage() {
  const site = await getSiteContent();

  const featuredIds = Array.isArray(site.featuredProductIds) ? site.featuredProductIds.filter(Boolean) : [];

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(featuredIds.length ? { id: { in: featuredIds } } : {}),
    },
    ...(featuredIds.length ? {} : { take: 6, orderBy: { createdAt: "desc" } }),
  });

  return (
    <div className="space-y-10">
      <section className="rounded-3xl bg-gradient-to-br from-hiimi-50 to-white border p-8 md:p-12">
        <div className="grid gap-8 md:grid-cols-2 items-center">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold leading-tight">
              {site.heroTitle || "Tiệm len Hiimi"}
            </h1>
            <p className="text-gray-600 mt-4">{site.heroSubtitle || "Sản phẩm móc len thủ công"}</p>
            <div className="mt-6 flex gap-3">
              <Link href="/products"><Button>Xem sản phẩm</Button></Link>
              <Link href="/contact"><Button variant="outline">Liên hệ</Button></Link>
            </div>
            <div className="mt-6 text-sm text-gray-500">
              * Mọi đơn hàng cọc 30% trước, phần còn lại COD khi nhận.
            </div>
          </div>
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border">
            {/* Ảnh local, bạn có thể thay bằng file khác trong thư mục /public */}
            <Image
              src="/hero.jpg"
              alt="Tiệm len Hiimi"
              fill
              className="object-cover"
              priority
            />
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between mb-4">
          <h2 className="text-2xl font-bold">Sản phẩm nổi bật</h2>
          <Link href="/products" className="text-sm text-hiimi-700 hover:underline">Xem tất cả</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => {
            const imgs: string[] = JSON.parse(p.imagesJson);
            return (
              <Card key={p.id} className="p-0 overflow-hidden">
                <div className="relative aspect-[4/3]">
                  <Image src={imgs[0]} alt={p.name} fill className="object-cover" />
                </div>
                <div className="p-5">
                  <div className="font-semibold line-clamp-1">{p.name}</div>
                  <div className="text-sm text-gray-600 mt-1">{formatVND(p.price)}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {p.quantity > 0 ? `Còn ${p.quantity} sản phẩm` : "Hết hàng"}
                  </div>
                  <div className="mt-4">
                    <Link href={`/products/${p.slug}`}><Button className="w-full">Xem chi tiết</Button></Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <div className="font-semibold">Handmade 100%</div>
          <div className="text-sm text-gray-600 mt-2">Mỗi sản phẩm được móc tỉ mỉ, đảm bảo chắc tay.</div>
        </Card>
        <Card>
          <div className="font-semibold">Nhận đặt theo màu</div>
          <div className="text-sm text-gray-600 mt-2">Bạn chọn tone màu, Hiimi làm theo yêu cầu.</div>
        </Card>
        <Card>
          <div className="font-semibold">Cọc 30% – giữ đơn</div>
          <div className="text-sm text-gray-600 mt-2">Cọc để shop xác nhận, còn lại COD khi nhận hàng.</div>
        </Card>
      </section>
    </div>
  );
}
