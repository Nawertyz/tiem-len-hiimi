"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatVND } from "@/lib/money";

type Report = {
  ok: boolean;
  revenueTotal: number;
  orderCount: number;
  series: { day: string; revenue: number; orders: number }[];
  topProducts: { productId: string; name: string; qty: number; stock: number }[];
  statusCounts: Record<string, number>;
  lowStock: { id: string; name: string; quantity: number }[];
};

export default function AdminReportsPage() {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<Report | null>(null);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams();
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);
      const res = await fetch(`/api/admin/reports?${qs.toString()}`);
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.message || "Không tải được báo cáo");
      setData(j);
    } catch (e: any) {
      setErr(e?.message || "Lỗi");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxRevenue = useMemo(() => {
    const arr = data?.series?.map((s) => s.revenue) || [];
    return Math.max(1, ...arr);
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Báo cáo</h1>
        <Button onClick={() => router.push("/admin/orders")}>Quay lại đơn hàng</Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <div className="text-sm text-gray-600 mb-1">Từ ngày</div>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <div className="text-sm text-gray-600 mb-1">Đến ngày</div>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button onClick={load} disabled={loading}>
            {loading ? "Đang tải..." : "Lọc"}
          </Button>
        </div>
        <div className="text-xs text-gray-500 mt-2">
          Doanh thu chỉ tính theo đơn có trạng thái <b>“Giao hàng”</b>.
        </div>
      </Card>

      {err ? <div className="text-red-600">{err}</div> : null}

      {data ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <div className="text-sm text-gray-600">Tổng doanh thu</div>
              <div className="text-2xl font-bold mt-1">{formatVND(data.revenueTotal)}</div>
            </Card>
            <Card>
              <div className="text-sm text-gray-600">Số đơn (Giao hàng)</div>
              <div className="text-2xl font-bold mt-1">{data.orderCount}</div>
            </Card>
          </div>

          <Card>
            <div className="font-semibold mb-3">Doanh thu theo ngày</div>
            <div className="grid gap-2">
              {data.series.length === 0 ? (
                <div className="text-sm text-gray-600">Không có dữ liệu.</div>
              ) : (
                data.series.map((s) => (
                  <div key={s.day} className="flex items-center gap-3">
                    <div className="w-24 text-xs text-gray-600">{s.day}</div>
                    <div className="flex-1">
                      <div className="h-3 rounded bg-gray-200 overflow-hidden">
                        <div className="h-3 bg-hiimi-600" style={{ width: `${Math.round((s.revenue / maxRevenue) * 100)}%` }} />
                      </div>
                    </div>
                    <div className="w-28 text-right text-xs">{formatVND(s.revenue)}</div>
                    <div className="w-10 text-right text-xs text-gray-600">{s.orders}</div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <div className="font-semibold mb-3">Top sản phẩm</div>
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead className="text-gray-600">
                    <tr className="border-b">
                      <th className="text-left py-2">Sản phẩm</th>
                      <th className="text-right py-2">Đã bán</th>
                      <th className="text-right py-2">Tồn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map((p) => (
                      <tr key={p.productId} className="border-b">
                        <td className="py-2">{p.name}</td>
                        <td className="py-2 text-right">{p.qty}</td>
                        <td className="py-2 text-right">{p.stock}</td>
                      </tr>
                    ))}
                    {data.topProducts.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-3 text-gray-600">
                          Không có dữ liệu.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <div className="font-semibold mb-3">Trạng thái đơn</div>
              <div className="space-y-2 text-sm">
                {Object.entries(data.statusCounts).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <span className="text-gray-700">{k}</span>
                    <span className="font-medium">{v}</span>
                  </div>
                ))}
              </div>

              <div className="font-semibold mt-6 mb-3">Hàng sắp hết (≤ 5)</div>
              <div className="space-y-2 text-sm">
                {data.lowStock.map((p) => (
                  <div key={p.id} className="flex justify-between">
                    <span className="text-gray-700">{p.name}</span>
                    <span className="font-medium">{p.quantity}</span>
                  </div>
                ))}
                {data.lowStock.length === 0 ? <div className="text-gray-600">Không có.</div> : null}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
