import { NextResponse } from "next/server";

// Proxy API hành chính Việt Nam (tránh CORS + có thể đổi nguồn sau này).
// Frontend gọi:
// - /api/locations?level=province
// - /api/locations?level=district&code=<provinceCode>
// - /api/locations?level=ward&code=<districtCode>

const BASE = "https://provinces.open-api.vn/api";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const level = (searchParams.get("level") || "").toLowerCase();
  const code = (searchParams.get("code") || "").trim();

  let url: string | null = null;

  if (level === "province") {
    // danh sách tỉnh/thành
    url = `${BASE}/p/`;
  } else if (level === "district") {
    if (!code) return NextResponse.json({ message: "Missing code" }, { status: 400 });
    // lấy tỉnh kèm quận/huyện
    url = `${BASE}/p/${encodeURIComponent(code)}?depth=2`;
  } else if (level === "ward") {
    if (!code) return NextResponse.json({ message: "Missing code" }, { status: 400 });
    // lấy quận/huyện kèm phường/xã
    url = `${BASE}/d/${encodeURIComponent(code)}?depth=2`;
  } else {
    return NextResponse.json({ message: "Invalid level" }, { status: 400 });
  }

  const res = await fetch(url, {
    // cache nhẹ ở server để mượt hơn khi dev
    next: { revalidate: 60 * 60 },
  });

  if (!res.ok) {
    return NextResponse.json({ message: "Upstream error" }, { status: 502 });
  }

  const data = await res.json();

  // Chuẩn hoá output cho frontend dễ dùng
  if (level === "province") {
    return NextResponse.json(
      (Array.isArray(data) ? data : []).map((p: any) => ({ code: String(p.code), name: String(p.name) }))
    );
  }

  if (level === "district") {
    const districts = (data?.districts || []) as any[];
    return NextResponse.json(districts.map((d) => ({ code: String(d.code), name: String(d.name) })));
  }

  // ward
  const wards = (data?.wards || []) as any[];
  return NextResponse.json(wards.map((w) => ({ code: String(w.code), name: String(w.name) })));
}
