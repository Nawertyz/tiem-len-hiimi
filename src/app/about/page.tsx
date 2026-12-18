import { Card } from "@/components/ui/Card";
import { useApi } from "@/lib/useApi";

export default function AboutPage() {
  const site = useApi<{ aboutTitle: string; aboutBody: string }>("/api/site").data;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-stone-900">{site?.aboutTitle || "Giới thiệu"}</h1>
      <Card>
        <p className="text-stone-600" style={{ whiteSpace: "pre-line" }}>
          {site?.aboutBody ?? ""}
        </p>
      </Card>

      <section className="grid gap-4 md:grid-cols-3">
        <Card id="chinh-sach-doi-tra">
          <div className="font-semibold mb-2"><span id="doi-tra"></span>
Chính sách đổi trả</div>
          <p className="text-sm text-stone-600">
            - Đổi trả trong vòng 3 ngày kể từ khi nhận hàng đối với sản phẩm lỗi do shop (sai mẫu, rách, bẩn nặng).<br />
            - Sản phẩm phải còn nguyên tem mác, chưa qua sử dụng và còn đủ phụ kiện đi kèm.<br />
            - Quay video quá trình nhận hàng, bóc hàng để làm bằng chứng khi cần thiết.<br />
            - Vui lòng inbox fanpage/Zalo để gửi hình ảnh, video quay nhận hàng, bóc hàng và thông tin đơn hàng trước khi đổi.
          </p>
        </Card>

        <Card id="chinh-sach-van-chuyen">
          <div className="font-semibold mb-2"><span id="van-chuyen"></span>
Chính sách vận chuyển</div>
          <p className="text-sm text-stone-600">
            - Giao hàng toàn quốc qua đơn vị vận chuyển đối tác.<br />
            - Thời gian giao hàng dự kiến: 2–5 ngày nội thành, 3–7 ngày tỉnh.<br />
            - Phí ship được báo chi tiết khi xác nhận đơn, có thể thay đổi theo khu vực và khối lượng.
          </p>
        </Card>

        <Card id="chinh-sach-si-le">
          <div className="font-semibold mb-2">Chính sách sỉ / lẻ</div>
          <p className="text-sm text-stone-600">
            - Đơn dưới 30 sản phẩm: áp dụng giá lẻ hiển thị trên website.<br />
            - Từ 30 sản phẩm của cùng một mẫu trở lên: áp dụng giá sỉ ưu đãi.<br />
            - Ví dụ: giá lẻ 75.000đ/1 sản phẩm, khi đặt từ 30 sản phẩm trở lên, đơn giá còn 65.000đ/1 sản phẩm.<br />
          </p>
        </Card>
      </section>

    </div>
  );
}
