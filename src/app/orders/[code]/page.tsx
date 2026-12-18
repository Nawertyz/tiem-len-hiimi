import Image from '@/components/Img';
import { Link, useParams } from '@/lib/navigation';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { Card } from '@/components/ui/Card';
import { formatVND } from '@/lib/money';
import { OrderTimeline, type TimelineStep } from '@/components/orders/OrderTimeline';
import { ExpiredActions } from '@/components/orders/ExpiredActions';
import { AutoReconcileClient } from '@/components/orders/AutoReconcileClient';
import { Loading, NeedLogin, Problem } from '@/components/PageState';
import { StatusBadge } from '@/components/orders/StatusBadge';
import type { Order } from '@/lib/types';

const WAITING = ['CHO_COC', 'CHO_DUYET_COC', 'CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_GIAO_DICH'];
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString('vi-VN') : undefined);

/**
 * Three-step timeline. Times come from the order's own timestamps (the old page looked for event types that
 * were never written and showed "now" instead of the real time).
 */
function steps(o: Order): TimelineStep[] {
  const paid = Boolean(o.depositApprovedAt) || ['DA_COC', 'DA_XAC_NHAN_GIAO_DICH', 'DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT'].includes(o.status);
  const s2 = ['DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT'].includes(o.status) ? 'done' : paid ? 'active' : 'todo';
  const s3 = ['DANG_GIAO', 'HOAN_TAT'].includes(o.status) ? 'done' : o.status === 'DANG_LAM_HANG' ? 'active' : 'todo';
  const sub = (st: string) => (st === 'active' ? 'Đang thực hiện...' : st === 'todo' ? 'Chưa bắt đầu' : undefined);
  return [
    { key: 'CREATED', title: 'Đặt hàng thành công', timeText: fmt(o.createdAt), subText: paid ? undefined : 'Đang thực hiện...', state: paid ? 'done' : 'active' },
    { key: 'MAKING', title: 'Đang làm hàng', timeText: fmt(o.makingStartedAt), subText: sub(s2), state: s2 },
    { key: 'SHIPPING', title: 'Giao hàng', timeText: fmt(o.completedAt ?? o.shippedAt), subText: sub(s3), state: s3 },
  ];
}

function badge(o: Order, st: TimelineStep[]): string {
  if (o.status === 'HUY') return 'Đơn hàng đã hủy';
  if (o.expired) return 'Quá hạn thanh toán';
  if (st[0].state !== 'done') return 'Chờ chuyển khoản';
  if (st[2].state !== 'todo') return 'Giao hàng';
  if (st[1].state !== 'todo') return 'Đang làm hàng';
  return 'Đặt hàng thành công';
}

export default function OrderDetailPage() {
  const { code } = useParams<{ code: string }>();
  const { status } = useSession();
  const { data: o, loading, status: http } = useApi<Order>(status === 'authenticated' ? `/api/orders/${encodeURIComponent(code)}/detail` : null);
  if (status === 'loading' || (loading && !o)) return <Loading />;
  if (status === 'unauthenticated') return <NeedLogin next={`/orders/${code}`} />;
  if (!o) return <Problem message={http === 404 ? 'Không tìm thấy đơn.' : 'Không tải được đơn hàng.'} />;

  const canceled = o.status === 'HUY';
  const cancelReason = canceled ? (o.events ?? []).filter((e) => e.type === 'CANCELED' && e.note).map((e) => e.note).at(-1) : null;
  const st = steps(o);
  const waiting = WAITING.includes(o.status) && !o.depositApprovedAt;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-stone-600">Mã đơn hàng</div>
          <div className="text-3xl font-bold tracking-wider text-stone-900">{o.code}</div>
        </div>
        <StatusBadge status={o.status} label={badge(o, st)} expired={o.expired} />
      </div>

      <AutoReconcileClient orderCode={o.code} enabled={!o.expired && !canceled && waiting} />
      {!o.expired && !canceled ? <OrderTimeline steps={st} /> : <ExpiredActions orderCode={o.code} />}
      {canceled && cancelReason ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <div className="font-semibold">Lý do hủy đơn</div>
          <div className="mt-1 whitespace-pre-line">{cancelReason}</div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-semibold text-stone-900">Sản phẩm</h2>
          <ul className="space-y-3">
            {(o.items ?? []).map((it) => (
              <li key={it.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {it.imageSnapshot ? (
                    <div className="relative h-12 w-12 overflow-hidden rounded-lg border border-stone-200 bg-white">
                      <Image src={it.imageSnapshot} alt={it.nameSnapshot} fill className="object-cover" />
                    </div>
                  ) : null}
                  <div className="text-sm">
                    <div className="font-medium text-stone-900">{it.nameSnapshot}</div>
                    <div className="text-stone-600">{formatVND(it.priceSnapshot)} × {it.quantity}</div>
                  </div>
                </div>
                <div className="text-sm font-medium">{formatVND(it.priceSnapshot * it.quantity)}</div>
              </li>
            ))}
          </ul>
          {!o.expired && !canceled && waiting ? (
            <Link href={`/checkout/deposit/${o.code}`} className="mt-5 inline-block text-sm font-medium text-hiimi-700 underline-offset-4 hover:underline">
              Mở lại trang QR chuyển khoản →
            </Link>
          ) : null}
        </Card>

        <Card className="h-fit">
          <h2 className="font-semibold text-stone-900">Tóm tắt</h2>
          <dl className="mt-3 space-y-2 text-sm text-stone-700">
            <div className="flex justify-between"><dt>Tiền hàng</dt><dd className="font-medium">{formatVND(o.itemsTotal)}</dd></div>
            <div className="flex justify-between"><dt>Phí ship</dt><dd className="font-medium">{formatVND(o.shippingFee)}</dd></div>
            <div className="flex justify-between"><dt>Tổng thanh toán</dt><dd className="font-medium">{formatVND(o.total)}</dd></div>
            <div className="flex justify-between"><dt>{o.remainingAmount > 0 ? 'Cọc 30%' : 'Chuyển khoản 100%'}</dt><dd className="font-medium">{formatVND(o.depositAmount)}</dd></div>
            {o.remainingAmount > 0 ? <div className="flex justify-between"><dt>COD 70%</dt><dd className="font-medium">{formatVND(o.remainingAmount)}</dd></div> : null}
          </dl>
        </Card>
      </div>
    </div>
  );
}
