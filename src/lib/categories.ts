export type CategoryItem = { value: string; label: string };

// Danh mục cố định (mục chọn dạng items, không cho nhập text).
// Bạn có thể chỉnh sửa danh sách này tuỳ theo shop.
export const CATEGORIES: CategoryItem[] = [
  // Các danh mục đang dùng trong seed/demo
  { value: "Gấu bông", label: "Gấu bông" },
  { value: "Móc khóa", label: "Móc khóa" },
  { value: "Hoa len", label: "Hoa len" },
  { value: "Túi len", label: "Túi len" },
  { value: "Mũ len", label: "Mũ len" },
  { value: "Thú mini", label: "Thú mini" },
  { value: "Phụ kiện", label: "Phụ kiện" },
  { value: "Búp bê", label: "Búp bê" },
  // Bạn có thể thêm các danh mục mới tại đây
  { value: "Len/Sợi", label: "Len/Sợi" },
  { value: "Kim móc", label: "Kim móc" },
  { value: "Thanh lý", label: "Thanh lý" },
];
