import Image from '@/components/Img';
import { Link } from '@/lib/navigation';
import { formatVND } from '@/lib/money';
import type { Product } from '@/lib/types';

/** Product tile used by the home and catalogue pages. */
export function ProductCard({ p }: { p: Product }) {
  const soldOut = p.quantity <= 0;
  return (
    <Link href={`/products/${p.slug}`} className="group block overflow-hidden rounded-xl border border-stone-200 bg-white transition hover:border-hiimi-300 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-hiimi-600">
      <div className="relative aspect-[4/3] bg-stone-100">
        <Image src={p.images[0]} alt={p.name} fill className="object-cover transition duration-300 group-hover:scale-[1.02]" />
        {soldOut && <span className="absolute left-3 top-3 rounded-md bg-stone-900/80 px-2 py-1 text-xs font-medium text-white">Hết hàng</span>}
      </div>
      <div className="p-4">
        <div className="text-xs font-medium uppercase tracking-wide text-stone-600">{p.category}</div>
        <div className="mt-1 line-clamp-1 font-semibold text-stone-900">{p.name}</div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-semibold text-hiimi-700">{formatVND(p.price)}</span>
          <span className="text-xs text-stone-600">{soldOut ? 'Tạm hết' : `Còn ${p.quantity}`}</span>
        </div>
      </div>
    </Link>
  );
}
