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
  // ✅ Nếu thiếu env thì fallback (dev/local)
  try {
    requireEnv("VTP_TOKEN");
    requireEnv("VTP_SENDER_PROVINCE_ID");
    requireEnv("VTP_SENDER_DISTRICT_ID");
  } catch {
    return estimateFeeByWeightGram(input.productWeightGram);
  }

  const token = requireEnv("VTP_TOKEN");
  const senderProvince = Number(requireEnv("VTP_SENDER_PROVINCE_ID"));
  const senderDistrict = Number(requireEnv("VTP_SENDER_DISTRICT_ID"));

  const url = `${VTP_BASE_URL}/v2/order/getPriceAll`;

  const payload: any = {
    SENDER_PROVINCE: senderProvince,
    SENDER_DISTRICT: senderDistrict,
    RECEIVER_PROVINCE: input.receiverProvinceId,
    RECEIVER_DISTRICT: input.receiverDistrictId,
    PRODUCT_TYPE: "HH",
    PRODUCT_WEIGHT: input.productWeightGram,
    PRODUCT_PRICE: input.productPrice,
    MONEY_COLLECTION: input.moneyCollection,
  };

  // NOTE: ward thường không bắt buộc khi tính cước, nên chỉ gửi khi có
  if (input.receiverWardId) payload.RECEIVER_WARDS = input.receiverWardId;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Token: token,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    return estimateFeeByWeightGram(input.productWeightGram);
  }

  if (!res.ok) {
    return estimateFeeByWeightGram(input.productWeightGram);
  }

  const data = await res.json().catch(() => null);

  // Response format có thể khác nhau theo phiên bản.
  // Cố gắng “best-effort” lấy tiền cước:
  const services = (data?.data ?? data) as any;

  // nếu API trả trực tiếp { data: { MONEY_TOTAL: ... } }
  const directMoney = services?.MONEY_TOTAL ?? services?.MONEY_TOTAL_FEE ?? services?.MONEY_FEE;
  if (typeof directMoney === "number") return directMoney;

  // normalize to array
  const arr: any[] = Array.isArray(services)
    ? services
    : Array.isArray(services?.DATA)
      ? services.DATA
      : [];

  if (arr.length === 0) {
    const maybe = data?.data?.MONEY_TOTAL ?? data?.data?.MONEY_TOTAL_FEE ?? data?.data?.MONEY_FEE;
    if (typeof maybe === "number") return maybe;
    return estimateFeeByWeightGram(input.productWeightGram);
  }

  // chọn dịch vụ có cước thấp nhất
  const fees = arr
    .map((s) => s.MONEY_TOTAL ?? s.MONEY_TOTAL_FEE ?? s.MONEY_FEE)
    .filter((x) => typeof x === "number") as number[];

  if (fees.length === 0) return estimateFeeByWeightGram(input.productWeightGram);
  return Math.min(...fees);
}
