import { Link, useSearchParams } from '@/lib/navigation';
import { useApi } from '@/lib/useApi';
import { Card } from '@/components/ui/Card';
import { AdminGuard } from '@/components/AdminGuard';
import { Loading } from '@/components/PageState';
import { formatVND } from '@/lib/money';
import { STATUS_LABEL, type Order } from '@/lib/types';

const TABS = [
  ['waiting', 'Chờ thanh toán', 'Đơn trong 10 phút gần đây chưa được xác nhận thanh toán (kể cả đơn khách đã báo chuyển khoản).'],
  ['overdue', 'Quá hạn thanh toán', 'Đơn quá 10 phút chưa xác nhận thanh toán – kiểm tra sao kê rồi duyệt tay hoặc hủy.'],
  ['paidDeposit', 'Đã cọc (COD)', 'Đã nhận cọc 30%, chờ bắt đầu làm hàng.'],
  ['paidFull', 'Đã chuyển khoản 100%', 'Đã nhận đủ tiền, chờ bắt đầu làm hàng.'],
  ['making', 'Đang làm hàng', ''],
  ['shipping', 'Đang giao', ''],
  ['done', 'Đã hoàn tất', ''],
  ['canceled', 'Đã hủy', ''],
] as const;

export default function AdminOrders() {
  const sp = useSearchParams();
  const active = TABS.find(([k]) => k === sp.get('tab'))?.[0] ?? 'waiting';
  const { data, loading } = useApi<{ orders: Order[] }>(`/api/admin/orders?tab=${active}`);
  const tab = TABS.find(([k]) => k === active)!;
  return (
    <AdminGuard>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-stone-900">Đơn hàng</h1>
        <nav aria-label="Lọc đơn" className="flex flex-wrap gap-2">
          {TABS.map(([k, label]) => (
            <Link
              key={k}
              href={`/admin/orders?tab=${k}`}
              aria-current={k === active ? 'page' : undefined}
              className={'rounded-full border px-3 py-2 text-sm ' + (k === active ? 'border-hiimi-600 bg-hiimi-600 text-white' : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50')}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Card>
          <h2 className="font-semibold text-stone-900">{tab[1]}</h2>
          {tab[2] ? <p className="mt-1 text-sm text-stone-600">{tab[2]}</p> : null}
          {loading && !data ? (
            <Loading />
          ) : !data?.orders.length ? (
            <p className="mt-3 text-stone-600">Không có đơn.</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-200">
              {data.orders.map((o) => (
                <li key={o.code} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <div className="font-semibold text-stone-900">{o.code}</div>
                    <div className="text-sm text-stone-600">{new Date(o.createdAt).toLocaleString('vi-VN')}{o.note ? ` • ${o.note}` : ''}</div>
                    <div className="mt-1 text-sm text-stone-700">{STATUS_LABEL[o.status] ?? o.status}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-stone-900">{formatVND(o.total)}</div>
                    <div className="text-sm text-stone-600">
                      {o.paymentMethod === 'COD' ? `Cọc ${formatVND(o.depositAmount)}` : `Chuyển khoản ${formatVND(o.depositAmount)}`} ({o.depositChannel})
                    </div>
                    <Link className="text-sm font-medium text-hiimi-700 hover:underline" href={`/admin/orders/${o.code}`}>Chi tiết →</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdminGuard>
  );
}
