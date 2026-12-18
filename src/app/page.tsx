import { Link } from '@/lib/navigation';
import Image from '@/components/Img';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ProductCard } from '@/components/products/ProductCard';
import { useApi } from '@/lib/useApi';
import type { Product } from '@/lib/types';

interface Site {
  heroTitle: string;
  heroSubtitle: string;
  featuredProductIds: string[];
}

export default function HomePage() {
  const site = useApi<Site>('/api/site');
  const ids = site.data?.featuredProductIds?.filter(Boolean) ?? [];
  const products = useApi<Product[]>(site.data ? (ids.length ? `/api/products?ids=${ids.map(encodeURIComponent).join(',')}` : '/api/products?limit=6') : null);

  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-hiimi-700">Handmade tại Hà Nội</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-stone-900 md:text-5xl">{site.data?.heroTitle || 'Tiệm len Hiimi'}</h1>
          <p className="mt-4 max-w-md text-lg text-stone-700">{site.data?.heroSubtitle || 'Sản phẩm móc len thủ công'}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/products">Xem sản phẩm</ButtonLink>
            <ButtonLink href="/contact" variant="outline">Liên hệ đặt riêng</ButtonLink>
          </div>
          <p className="mt-6 text-sm text-stone-600">Cọc 30% để giữ đơn, phần còn lại thanh toán khi nhận hàng (COD).</p>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-stone-200">
          <Image src="/brand-hero.jpg" alt="Sản phẩm móc len của Tiệm len Hiimi" fill className="object-cover" priority />
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl font-semibold text-stone-900">Sản phẩm nổi bật</h2>
          <Link href="/products" className="text-sm font-medium text-hiimi-700 underline-offset-4 hover:underline">Xem tất cả</Link>
        </div>
        {products.loading && !products.data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-stone-200" />)}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(products.data ?? []).map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </section>

      <section className="grid gap-4 border-t border-stone-200 pt-10 md:grid-cols-3">
        {[
          ['Handmade 100%', 'Mỗi sản phẩm được móc tỉ mỉ, đảm bảo chắc tay.'],
          ['Nhận đặt theo màu', 'Bạn chọn tone màu, Hiimi làm theo yêu cầu.'],
          ['Cọc 30% – giữ đơn', 'Cọc để shop xác nhận, còn lại COD khi nhận hàng.'],
        ].map(([t, d]) => (
          <div key={t}>
            <div className="font-semibold text-stone-900">{t}</div>
            <div className="mt-1 text-sm text-stone-600">{d}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
