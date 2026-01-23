export type FeeInput = {
  receiverProvinceId: number;
  receiverDistrictId: number;
  receiverWardId?: number;
  productWeightGram: number; // gram
  productPrice: number; // VNĐ
  moneyCollection: number; // VNĐ (thu hộ), không bao gồm cước
};

// ViettelPost Partner API (ước tính cước).
// Endpoint phổ biến: /v2/order/getPriceAll
const VTP_BASE_URL = process.env.VTP_BASE_URL || "https://partner.viettelpost.vn";

function requireEnv(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

function feeByBracket(scope: "NOI_CUM" | "LIEN_CUM" | "NOI_MIEN" | "LIEN_MIEN" | "LIEN_MIEN_DAC_BIET", weightGram: number): number {
  // Bảng giá theo ảnh ViettelPost bạn cung cấp (VND)
  // Trọng lượng tính theo gram.
  // Lưu ý: từ 2kg trở lên VTP có quy tắc làm tròn 0.5kg; ở đây tính theo bảng + mỗi 0.5kg tiếp theo.
  const w = Math.max(0, weightGram || 0);

  const brackets = [
    { max: 250, price: { NOI_CUM: 17000, LIEN_CUM: 30000, NOI_MIEN: 30000, LIEN_MIEN: 35000, LIEN_MIEN_DAC_BIET: 33000 } },
    { max: 500, price: { NOI_CUM: 17000, LIEN_CUM: 31000, NOI_MIEN: 31000, LIEN_MIEN: 38000, LIEN_MIEN_DAC_BIET: 37000 } },
    { max: 1000, price: { NOI_CUM: 21000, LIEN_CUM: 43000, NOI_MIEN: 43000, LIEN_MIEN: 56000, LIEN_MIEN_DAC_BIET: 53000 } },
    { max: 1500, price: { NOI_CUM: 25000, LIEN_CUM: 52000, NOI_MIEN: 52000, LIEN_MIEN: 72000, LIEN_MIEN_DAC_BIET: 68000 } },
    { max: 2000, price: { NOI_CUM: 27000, LIEN_CUM: 64000, NOI_MIEN: 64000, LIEN_MIEN: 87000, LIEN_MIEN_DAC_BIET: 83000 } },
  ] as const;

  const extraPer500 = { NOI_CUM: 2500, LIEN_CUM: 5000, NOI_MIEN: 5000, LIEN_MIEN: 12500, LIEN_MIEN_DAC_BIET: 12000 } as const;

  for (const b of brackets) {
    if (w <= b.max) return b.price[scope];
  }

  // > 2kg: lấy giá mốc 2kg + mỗi 0.5kg tiếp theo
  const base2kg = brackets[brackets.length - 1].price[scope];
  const over = w - 2000;
  const steps = Math.ceil(over / 500);
  return base2kg + steps * extraPer500[scope];
}

type Region = "NORTH" | "CENTRAL" | "SOUTH" | "UNKNOWN";

function normVN(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function regionByProvinceName(name: string): Region {
  // ✅ Map theo danh sách miền trong ảnh bạn gửi (10/07/2025)
  const n = normVN(name);

  const north = new Set(
    [
      "ha noi",
      "cao bang",
      "dien bien",
      "ha tinh",
      "lai chau",
      "lang son",
      "nghe an",
      "quang ninh",
      "son la",
      "thanh hoa",
      "bac ninh",
      "hai phong",
      "hung yen",
      "lao cai",
      "thai nguyen",
      "tuyen quang",
      "ninh binh",
      "phu tho",
    ].map(normVN)
  );

  const central = new Set(
    ["da nang", "hue", "thua thien hue", "gia lai", "khanh hoa", "quang ngai", "quang tri"].map(normVN)
  );

  const south = new Set(
    [
      "ho chi minh",
      "tp ho chi minh",
      "hcm",
      "an giang",
      "ca mau",
      "dak lak",
      "dac lak",
      "dong nai",
      "dong thap",
      "tay ninh",
      "can tho",
      "lam dong",
      "vinh long",
    ].map(normVN)
  );

  if (north.has(n)) return "NORTH";
  if (central.has(n)) return "CENTRAL";
  if (south.has(n)) return "SOUTH";
  return "UNKNOWN";
}

const provinceNameCache = new Map<number, string>();

async function getProvinceNameByCode(code: number): Promise<string> {
  if (!code) return "";
  if (provinceNameCache.has(code)) return provinceNameCache.get(code)!;
  try {
    // provinces.open-api.vn: /api/p/{code}
    const res = await fetch(`https://provinces.open-api.vn/api/p/${code}`, { cache: "force-cache" as any });
    if (!res.ok) throw new Error(`open-api.vn ${res.status}`);
    const j: any = await res.json();
    const name = String(j?.name || "").trim();
    if (name) provinceNameCache.set(code, name);
    return name;
  } catch {
    return "";
  }
}

async function detectScope(senderProvinceCode: number, receiverProvinceCode: number) {
  // ✅ Không có dữ liệu "cụm" ViettelPost => trong nội tỉnh mặc định LIÊN CỤM (an toàn, không thu thiếu).
  if (senderProvinceCode && receiverProvinceCode && senderProvinceCode === receiverProvinceCode) return "LIEN_CUM" as const;

  // ✅ Liên miền đặc biệt: giữa Hà Nội / Hồ Chí Minh / Đà Nẵng
  const SPECIAL = new Set(["ha noi", "ho chi minh", "da nang"].map(normVN));
  const sName = await getProvinceNameByCode(senderProvinceCode);
  const rName = await getProvinceNameByCode(receiverProvinceCode);
  const sN = normVN(sName);
  const rN = normVN(rName);
  if (SPECIAL.has(sN) && SPECIAL.has(rN) && sN !== rN) {
    return "LIEN_MIEN_DAC_BIET" as const;
  }

  const sRegion = sName ? regionByProvinceName(sName) : "UNKNOWN";
  const rRegion = rName ? regionByProvinceName(rName) : "UNKNOWN";

  if (sRegion !== "UNKNOWN" && sRegion === rRegion) return "NOI_MIEN" as const;
  return "LIEN_MIEN" as const;
}

function estimateFeeByWeightGram(weightGram: number): number {
  // Fallback đơn giản để tránh UI luôn lỗi khi chưa cấu hình ViettelPost.
  // - Base: 25.000đ
  // - +5.000đ mỗi 500g vượt quá 1kg
  const base = 25000;
  const over = Math.max(0, weightGram - 1000);
  const steps = Math.ceil(over / 500);
  return base + steps * 5000;
}

export async function getViettelPostShippingFee(input: FeeInput): Promise<number> {
  // ✅ Tính theo bảng giá ViettelPost bạn cung cấp (không gọi API).
  // input.receiverProvinceId trong project của bạn đang là provinceCode (provinces.open-api.vn).
  const senderProvinceCode = Number(process.env.SHOP_PROVINCE_CODE || 0);
  const receiverProvinceCode = Number(input.receiverProvinceId || 0);

  // Fallback nhẹ nếu thiếu data
  if (!senderProvinceCode || !receiverProvinceCode) {
    return estimateFeeByWeightGram(input.productWeightGram);
  }

  const scope = await detectScope(senderProvinceCode, receiverProvinceCode);
  return feeByBracket(scope, input.productWeightGram);
}
