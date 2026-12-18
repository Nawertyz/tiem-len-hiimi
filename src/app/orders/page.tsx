import { Link } from '@/lib/navigation';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { Card } from '@/components/ui/Card';
import { Loading, NeedLogin } from '@/components/PageState';
import { formatVND } from '@/lib/money';
import { STATUS_LABEL } from '@/lib/types';
import { StatusBadge } from '@/components/orders/StatusBadge';

interface Row {
  code: string;
  status: string;
  total: number;
  createdAt: string;
  expired: boolean;
}

export default function OrdersPage() {
  const { status } = useSession();
  const orders = useApi<Row[]>(status === 'authenticated' ? '/api/orders' : null);
  if (status === 'loading' || (status === 'authenticated' && orders.loading && !orders.data)) return <Loading />;
  if (status === 'unauthenticated') return <NeedLogin next="/orders" />;
  const list = orders.data ?? [];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-stone-900">Đơn của tôi</h1>
      {list.length === 0 ? (
        <Card className="text-stone-600">Chưa có đơn hàng.</Card>
      ) : (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white">
          {list.map((o) => (
            <li key={o.code}>
              <Link href={`/orders/${o.code}`} className="grid gap-2 px-4 py-4 hover:bg-stone-50 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-6">
                <div>
                  <div className="font-semibold tracking-wide text-stone-900">{o.code}</div>
                  <div className="text-sm text-stone-600">{new Date(o.createdAt).toLocaleString('vi-VN')}</div>
                </div>
                <div className="font-medium text-stone-900">{formatVND(o.total)}</div>
                <StatusBadge status={o.status} label={o.expired ? 'Quá hạn thanh toán' : (STATUS_LABEL[o.status] ?? o.status)} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
