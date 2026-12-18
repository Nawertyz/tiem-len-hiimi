import { Link } from '@/lib/navigation';
import { Card } from '@/components/ui/Card';
import { AdminGuard } from '@/components/AdminGuard';

const LINKS = [
  ['/admin/orders', 'Duyệt cọc & quản lý đơn', 'Xác nhận thanh toán, làm hàng, giao hàng, hủy đơn.'],
  ['/admin/products', 'Quản lý sản phẩm', 'Thêm, sửa giá, tồn kho, ảnh, cân nặng.'],
  ['/admin/reports', 'Báo cáo', 'Doanh thu đơn hoàn tất, sản phẩm bán chạy, tồn kho thấp.'],
  ['/admin/site', 'Nội dung trang', 'Tiêu đề trang chủ, giới thiệu, liên hệ, sản phẩm nổi bật.'],
];

export default function AdminHome() {
  return (
    <AdminGuard>
      <h1 className="mb-4 text-2xl font-semibold text-stone-900">Quản trị</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {LINKS.map(([href, title, desc]) => (
          <Link key={href} href={href} className="block">
            <Card className="h-full transition hover:border-hiimi-300">
              <div className="font-semibold text-stone-900">{title}</div>
              <div className="mt-1 text-sm text-stone-600">{desc}</div>
            </Card>
          </Link>
        ))}
      </div>
    </AdminGuard>
  );
}
