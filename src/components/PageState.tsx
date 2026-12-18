import { Link } from '@/lib/navigation';
import { Card } from '@/components/ui/Card';

export function Loading({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div role="status" className="py-16 text-center text-sm text-stone-600">
      {label}
    </div>
  );
}

export function NeedLogin({ next }: { next: string }) {
  return (
    <Card className="mx-auto max-w-md text-center">
      <p className="text-stone-700">Vui lòng đăng nhập để tiếp tục.</p>
      <Link href={`/login?callbackUrl=${encodeURIComponent(next)}`} className="mt-3 inline-block font-medium text-hiimi-700 underline">
        Đăng nhập
      </Link>
    </Card>
  );
}

export function Problem({ message }: { message: string }) {
  return <Card className="text-stone-700">{message}</Card>;
}
