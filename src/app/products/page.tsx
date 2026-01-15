import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { formatVND } from "@/lib/money";
import { Card } from "@/components/ui/Card";

export default async function ProductsPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  const category = typeof searchParams.category === "string" ? searchParams.category : "";
  const sort = typeof searchParams.sort === "string" ? searchParams.sort : "new";

  const categories = await prisma.product.findMany({ select: { category: true }, distinct: ["category"] });

  const orderBy =
    sort === "price_asc" ? { price: "asc" as const } :
    sort === "price_desc" ? { price: "desc" as const } :
    { createdAt: "desc" as const };

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      AND: [
        q ? { OR: [{ name: { contains: q } }, { description: { contains: q } }] } : {},
        category ? { category } : {},
      ],
    },
    orderBy,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Sản phẩm</h1>
          <p className="text-sm text-gray-600 mt-1">Tìm món quà nhỏ xinh cho người thương.</p>
        </div>
        <form className="flex gap-2 items-center flex-wrap" action="/products">
          <input name="q" defaultValue={q} placeholder="Tìm sản phẩm..." className="rounded-full border px-4 py-2 text-sm" />
          <select name="category" defaultValue={category} className="rounded-full border px-4 py-2 text-sm">
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => <option key={c.category} value={c.category}>{c.category}</option>)}
          </select>
          <select name="sort" defaultValue={sort} className="rounded-full border px-4 py-2 text-sm">
            <option value="new">Mới nhất</option>
            <option value="price_asc">Giá tăng dần</option>
            <option value="price_desc">Giá giảm dần</option>
          </select>
          <button className="rounded-full bg-hiimi-600 text-white px-4 py-2 text-sm hover:bg-hiimi-700">Lọc</button>
        </form>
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
                <Link href={`/products/${p.slug}`} className="mt-4 inline-block text-sm text-hiimi-700 hover:underline">
                  Xem chi tiết →
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
