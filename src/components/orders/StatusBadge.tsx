import { clsx } from 'clsx';

const TONE: Record<string, string> = {
  HUY: 'bg-red-50 text-red-800 ring-red-200',
  HOAN_TAT: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  DANG_GIAO: 'bg-sky-50 text-sky-900 ring-sky-200',
  DANG_LAM_HANG: 'bg-hiimi-50 text-hiimi-800 ring-hiimi-200',
  DA_XAC_NHAN_GIAO_DICH: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  DA_COC: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
};

/** Status pill: colour + text (never colour alone). */
export function StatusBadge({ status, label, expired }: { status: string; label: string; expired?: boolean }) {
  const tone = expired || label === 'Quá hạn thanh toán' ? 'bg-stone-100 text-stone-700 ring-stone-300' : (TONE[status] ?? 'bg-amber-50 text-amber-900 ring-amber-200');
  return <span className={clsx('inline-flex w-fit items-center rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset', tone)}>{label}</span>;
}
