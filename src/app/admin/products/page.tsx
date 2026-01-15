import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import Link from "next/link";

export default async function AdminProducts() {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") return <div>Không có quyền.</div>;

  const products = await prisma.product.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">Sản phẩm</h1>
        <div className="flex gap-3 items-center">
          <Link href="/admin/products/new" className="text-sm text-hiimi-700 hover:underline">Thêm sản phẩm +</Link>
          <Link href="/products" className="text-sm text-hiimi-700 hover:underline">Xem ngoài shop →</Link>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {products.map(p => (
          <Card key={p.id}>
            <div className="font-semibold">{p.name}</div>
            <div className="text-sm text-gray-600 mt-1">{p.category} • {p.price}đ</div>
            <div className="text-xs text-gray-500 mt-2">Slug: {p.slug}</div>
            <div className="mt-3">
              <Link href={`/admin/products/${p.id}`} className="text-sm text-hiimi-700 hover:underline">Chỉnh sửa →</Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
