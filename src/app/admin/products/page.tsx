import { Link } from '@/lib/navigation';
import { useApi } from '@/lib/useApi';
import { AdminGuard } from '@/components/AdminGuard';
import { Loading } from '@/components/PageState';
import { formatVND } from '@/lib/money';
import type { Product } from '@/lib/types';

export default function AdminProducts() {
  const { data, loading } = useApi<Product[]>('/api/admin/products');
  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-semibold text-stone-900">Sản phẩm</h1>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/admin/products/new" className="rounded-lg bg-hiimi-600 px-4 py-2 font-medium text-white hover:bg-hiimi-700">Thêm sản phẩm</Link>
            <Link href="/products" className="font-medium text-hiimi-700 hover:underline">Xem ngoài shop →</Link>
          </div>
        </div>
        {loading && !data ? (
          <Loading />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-600">
                <tr><th className="px-4 py-3">Sản phẩm</th><th className="px-4 py-3">Danh mục</th><th className="px-4 py-3 text-right">Giá</th><th className="px-4 py-3 text-right">Tồn</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {(data ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3"><div className="font-medium text-stone-900">{p.name}</div><div className="text-xs text-stone-600">{p.slug}</div></td>
                    <td className="px-4 py-3 text-stone-700">{p.category}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatVND(p.price)}</td>
                    <td className={'px-4 py-3 text-right tabular-nums ' + (p.quantity <= 5 ? 'font-semibold text-red-700' : '')}>{p.quantity}</td>
                    <td className="px-4 py-3">{p.isActive ? 'Đang bán' : 'Ẩn'}</td>
                    <td className="px-4 py-3 text-right"><Link href={`/admin/products/${p.id}`} className="font-medium text-hiimi-700 hover:underline">Sửa</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
