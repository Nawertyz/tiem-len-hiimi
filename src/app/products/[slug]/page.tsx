import Image from '@/components/Img';
import { formatVND } from '@/lib/money';
import { DEFAULT_WHOLESALE_DISCOUNT, DEFAULT_WHOLESALE_QTY } from '@/lib/pricing';
import { AddToCart } from '@/components/products/AddToCart';
import { Loading, Problem } from '@/components/PageState';
import { Link, useParams } from '@/lib/navigation';
import { useApi } from '@/lib/useApi';
import type { Product } from '@/lib/types';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: p, loading, status } = useApi<Product>(`/api/products/${encodeURIComponent(slug)}`);
  if (loading && !p) return <Loading />;
  if (!p) return <Problem message={status === 404 ? 'Không tìm thấy sản phẩm.' : 'Không tải được sản phẩm.'} />;

  const wholesalePrice = p.wholesalePrice ?? p.price - DEFAULT_WHOLESALE_DISCOUNT;
  const wholesaleQty = p.wholesaleQty ?? DEFAULT_WHOLESALE_QTY;

  return (
    <div className="space-y-4">
      <nav aria-label="Đường dẫn" className="text-sm text-stone-600">
        <Link href="/products" className="hover:underline">Sản phẩm</Link> <span aria-hidden>/</span> <span>{p.category}</span>
      </nav>
      <div className="grid gap-8 md:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
          <Image src={p.images[0]} alt={p.name} fill className="object-cover" priority />
        </div>
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold text-stone-900 md:text-3xl">{p.name}</h1>
          <div className="text-2xl font-semibold text-hiimi-700">{formatVND(p.price)}</div>
          <div className="text-sm text-stone-700">
            {p.quantity > 0 ? <>Còn <b>{p.quantity}</b> sản phẩm</> : <span className="font-medium text-red-700">Hết hàng</span>}
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            Giá sỉ: <b>{formatVND(wholesalePrice)}</b> từ {wholesaleQty} sản phẩm trở lên.
          </div>
          <p className="whitespace-pre-line text-stone-700">{p.description}</p>
          <AddToCart product={{ id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.images[0], quantity: p.quantity, wholesalePrice: p.wholesalePrice, wholesaleQty: p.wholesaleQty }} />
          <p className="text-sm text-stone-600">Mọi đơn hàng cọc 30% trước, phần còn lại COD khi nhận.</p>
        </div>
      </div>
    </div>
  );
}
