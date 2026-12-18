import { useState, type FormEvent } from 'react';
import { useApi } from '@/lib/useApi';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { ProductCard } from '@/components/products/ProductCard';
import { Loading } from '@/components/PageState';
import type { Product } from '@/lib/types';

export default function ProductsPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const q = sp.get('q') ?? '';
  const category = sp.get('category') ?? '';
  const sort = sp.get('sort') ?? 'new';
  const [draft, setDraft] = useState({ q, category, sort });
  const categories = useApi<string[]>('/api/categories');
  const products = useApi<Product[]>(`/api/products?${new URLSearchParams({ q, category, sort })}`);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(Object.entries(draft).filter(([, v]) => v));
    router.push(`/products${params.size ? `?${params}` : ''}`);
  };

  const field = 'min-h-[44px] rounded-lg border border-stone-400 bg-white px-3 text-sm text-stone-900';
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900">Sản phẩm</h1>
          <p className="mt-1 text-sm text-stone-600">Tìm món quà nhỏ xinh cho người thương.</p>
        </div>
        <form className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center" onSubmit={submit} role="search">
          <input aria-label="Tìm sản phẩm" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder="Tìm sản phẩm…" className={field} />
          <select aria-label="Danh mục" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className={field}>
            <option value="">Tất cả danh mục</option>
            {(categories.data ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label="Sắp xếp" value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value })} className={field}>
            <option value="new">Mới nhất</option>
            <option value="price_asc">Giá tăng dần</option>
            <option value="price_desc">Giá giảm dần</option>
          </select>
          <button className="min-h-[44px] rounded-lg bg-hiimi-600 px-4 text-sm font-medium text-white hover:bg-hiimi-700">Lọc</button>
        </form>
      </div>
      {products.loading && !products.data ? (
        <Loading />
      ) : (products.data ?? []).length === 0 ? (
        <p className="rounded-xl border border-stone-200 bg-white p-6 text-stone-600">Không có sản phẩm phù hợp.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{products.data!.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}
