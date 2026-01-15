import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Card } from "@/components/ui/Card";

export default async function AdminHome() {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") return <div>Không có quyền.</div>;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <div className="font-semibold">Quản lý sản phẩm</div>
        <Link href="/admin/products" className="text-hiimi-700 hover:underline text-sm mt-2 inline-block">Mở →</Link>
      </Card>
      <Card>
        <div className="font-semibold">Duyệt cọc & quản lý đơn</div>
        <Link href="/admin/orders" className="text-hiimi-700 hover:underline text-sm mt-2 inline-block">Mở →</Link>
      </Card>
    </div>
  );
}
