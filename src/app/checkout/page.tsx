
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/lib/session";
import { useRouter } from "@/lib/navigation";
import { useCart } from "@/components/cart/CartContext";
import { getLineTotal } from "@/lib/pricing";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { formatVND, roundToThousand } from "@/lib/money";

export default function CheckoutPage() {
  const { data, status } = useSession();
  const router = useRouter();
  const { items, remove } = useCart();
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);

  // Nhận các sản phẩm đã chọn từ trang Giỏ hàng (checkbox)
  useEffect(() => {
  try {
    const raw =
      typeof window !== "undefined"
        ? window.localStorage.getItem("hiimi_cart_selected_v1") // ✅ FIX KEY
        : null;

    if (raw) {
      const ids = JSON.parse(raw);
      if (Array.isArray(ids) && ids.length) {
        setSelectedIds(ids.map(String));
      }
    }
  } catch {
    // ignore
  }
}, []);


  const checkoutItems = useMemo(() => {
    if (!selectedIds || selectedIds.length === 0) return items;
    const set = new Set(selectedIds);
    const filtered = items.filter((it) => set.has(it.productId));
    return filtered.length ? filtered : items;
  }, [items, selectedIds]);

  const goodsTotal = useMemo(
    () => checkoutItems.reduce((s, x) => s + getLineTotal(x.price, x.qty, x.wholesalePrice, x.wholesaleQty), 0),
    [checkoutItems]
  );

  const [shippingName, setShippingName] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");

  // Địa chỉ: bắt buộc chọn theo cấp + nhập số nhà/tên đường.
  // Ô "địa chỉ thêm" chỉ là tuỳ chọn (ghi chú thêm, không bắt buộc).
  const [provinceCode, setProvinceCode] = useState("");
  const [districtCode, setDistrictCode] = useState("");
  const [wardCode, setWardCode] = useState("");
  const [street, setStreet] = useState("");
  const [extraAddress, setExtraAddress] = useState("");

  const [shippingFee, setShippingFee] = useState<number | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingErr, setShippingErr] = useState<string | null>(null);

  const [provinces, setProvinces] = useState<{ code: string; name: string }[]>([]);
  const [districts, setDistricts] = useState<{ code: string; name: string }[]>([]);
  const [wards, setWards] = useState<{ code: string; name: string }[]>([]);
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "BANK_TRANSFER">("COD");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const districtSelectRef = useRef<HTMLSelectElement | null>(null);
  const wardSelectRef = useRef<HTMLSelectElement | null>(null);

  function onProvinceChange(v: string) {
    setProvinceCode(v);
    // reset cấp dưới khi user đổi
    setDistrictCode("");
    setWardCode("");
    setWards([]);
    setTimeout(() => districtSelectRef.current?.focus(), 0);
  }

  function onDistrictChange(v: string) {
    setDistrictCode(v);
    setWardCode("");
    setTimeout(() => wardSelectRef.current?.focus(), 0);
  }

  // ✅ Auto-fill từ thông tin user đã lưu (nhưng vẫn cho phép sửa khi checkout)
  // Chỉ fill 1 lần khi mới vào trang, để không ghi đè lúc user đang nhập.
  const [prefilled, setPrefilled] = useState(false);

  // Load tỉnh/thành
  useEffect(() => {
    fetch("/api/locations?level=province")
      .then((r) => r.json())
      .then((d) => setProvinces(Array.isArray(d) ? d : []))
      .catch(() => setProvinces([]));
  }, []);

  // Current field values for the async prefill below: the effect's closure only sees the first render, so
  // checking `!shippingName` there overwrote whatever the customer typed while the profile was loading.
  const typed = useRef({ shippingName, shippingPhone, provinceCode, street, extraAddress });
  typed.current = { shippingName, shippingPhone, provinceCode, street, extraAddress };

  // Load profile để prefill (name/phone/address đã lưu)
  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      if (!data?.user || prefilled) return;
      try {
        const res = await fetch("/api/account/profile", { cache: "no-store" });
        const j = await res.json().catch(() => ({} as any));
        if (cancelled) return;
        if (!res.ok) return;

        const u = j?.user;
        if (!u) return;

        // chỉ set nếu field đang trống (để không ghi đè khi user đã gõ)
        const now = typed.current;
        if (!now.shippingName) setShippingName(u.name ?? "");
        if (!now.shippingPhone) setShippingPhone(u.phone ?? "");

        // prefill địa chỉ theo cấp — chỉ khi khách chưa tự chọn tỉnh (tránh ghép quận của tỉnh khác)
        if (!now.provinceCode && u.provinceId != null) {
          setProvinceCode(String(u.provinceId));
          if (u.districtId != null) setDistrictCode(String(u.districtId));
          if (u.wardId != null) setWardCode(String(u.wardId));
        }
        if (!now.street && u.street) setStreet(String(u.street));
        if (!now.extraAddress && u.addressNote) setExtraAddress(String(u.addressNote));

        setPrefilled(true);
      } catch {
        // ignore
      }
    }
    loadProfile();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.user, prefilled]);

  // Khi chọn tỉnh -> load quận/huyện
  useEffect(() => {
    if (!provinceCode) {
      setDistricts([]);
      setDistrictCode("");
      setWards([]);
        return;
    }
    fetch(`/api/locations?level=district&code=${encodeURIComponent(provinceCode)}`)
      .then((r) => r.json())
      .then((d) => setDistricts(Array.isArray(d) ? d : []))
      .catch(() => setDistricts([]));
    setWards([]);
  }, [provinceCode]);

  // Khi chọn quận/huyện -> load phường/xã
  useEffect(() => {
    if (!districtCode) {
      setWards([]);
        return;
    }
    fetch(`/api/locations?level=ward&code=${encodeURIComponent(districtCode)}`)
      .then((r) => r.json())
      .then((d) => setWards(Array.isArray(d) ? d : []))
      .catch(() => setWards([]));
  }, [districtCode]);

  const provinceName = useMemo(
    () => provinces.find((x) => x.code === provinceCode)?.name || "",
    [provinces, provinceCode]
  );
  const districtName = useMemo(
    () => districts.find((x) => x.code === districtCode)?.name || "",
    [districts, districtCode]
  );
  const wardName = useMemo(() => wards.find((x) => x.code === wardCode)?.name || "", [wards, wardCode]);

  const suggestedAddress = useMemo(
    () => [street.trim(), wardName, districtName, provinceName].filter(Boolean).join(", "),
    [street, wardName, districtName, provinceName]
  );

  // ✅ Tính phí ship (server gọi ViettelPost, client chỉ nhận số tiền)
  useEffect(() => {
    let cancelled = false;

    async function quote() {
      setShippingErr(null);

      // cần đủ Tỉnh/Huyện mới tính được (ward có thì càng tốt)
      if (!provinceCode || !districtCode || checkoutItems.length === 0) {
        setShippingFee(null);
        return;
      }

      setShippingLoading(true);
      try {
        const res = await fetch("/api/shipping/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            receiverProvinceId: Number(provinceCode),
            receiverDistrictId: Number(districtCode),
            receiverWardId: wardCode ? Number(wardCode) : undefined,
            items: checkoutItems.map((it) => ({ productId: it.productId, qty: it.qty })),
          }),
        });

        const j = await res.json().catch(() => ({} as any));
        if (cancelled) return;

        if (!res.ok || !j?.ok) {
          setShippingFee(null);
          setShippingErr(j?.message || "Không tính được phí ship");
        } else {
          // ✅ API trả về { ok: true, fee: number }
          const fee = typeof j.fee === "number" ? j.fee : Number(j.fee);
          if (!Number.isFinite(fee) || fee <= 0) {
            setShippingFee(null);
            setShippingErr("Không tính được phí ship");
          } else {
            setShippingFee(fee);
          }
        }
      } catch {
        if (!cancelled) {
          setShippingFee(null);
          setShippingErr("Không tính được phí ship");
        }
      } finally {
        if (!cancelled) setShippingLoading(false);
      }
    }

    quote();
    return () => {
      cancelled = true;
    };
  }, [provinceCode, districtCode, wardCode, checkoutItems]);

  // ✅ Redirect login (đây chính là đoạn bạn đang tìm)
  useEffect(() => {
    if (status === "unauthenticated") router.push("/login?callbackUrl=/checkout");
  }, [status, router]);

  // ✅ Auto-fill địa chỉ mặc định + tên/sđt từ profile (KHÔNG ghi đè nếu user đã nhập)
  useEffect(() => {
    let cancelled = false;

    async function fillFromProfile() {
      try {
        const res = await fetch("/api/account/profile", { cache: "no-store" });
        if (!res.ok) return;
        const j = await res.json().catch(() => null);
        const u = j?.user;
        if (!u || cancelled) return;

        // tên/sđt: chỉ fill nếu đang trống
        setShippingName((prev) => prev || (u.name ?? ""));
        setShippingPhone((prev) => prev || (u.phone ?? ""));

        // địa chỉ theo cấp: chỉ fill nếu đang trống
        setProvinceCode((prev) => prev || (u.provinceId ? String(u.provinceId) : ""));
        setDistrictCode((prev) => prev || (u.districtId ? String(u.districtId) : ""));
        setWardCode((prev) => prev || (u.wardId ? String(u.wardId) : ""));
        setStreet((prev) => prev || (u.street ?? ""));
        setExtraAddress((prev) => prev || (u.addressNote ?? ""));
      } catch {
        // ignore
      }
    }

    if (status === "authenticated") fillFromProfile();
    return () => {
      cancelled = true;
    };
  }, [status]);

  const payTotal = goodsTotal + (shippingFee ?? 0);
  const deposit = paymentMethod === "COD" ? roundToThousand(payTotal * 0.3) : payTotal;
  const remain = payTotal - deposit;

  function isValidPhone(p: string) {
    return /^0\d{9}$/.test(p.trim());
  }

  function isValidName(n: string) {
    // chỉ cho phép chữ + khoảng trắng (hỗ trợ tiếng Việt), không cho số/ký tự lạ
    return /^[A-Za-zÀ-ỹ]+(?:\s+[A-Za-zÀ-ỹ]+)*$/.test(n.trim());
  }

  const canCreateOrder = !loading && !shippingLoading && shippingFee !== null && shippingFee > 0;

  async function submit() {
    setErr(null);

    if (checkoutItems.length === 0) return setErr("Bạn chưa chọn sản phẩm để thanh toán.");
    if (!shippingName || !shippingPhone) return setErr("Vui lòng nhập đủ thông tin nhận hàng.");
    if (!isValidName(shippingName))
      return setErr("Tên người nhận chỉ được chứa chữ và khoảng trắng (không có số/ký tự lạ).");
    if (!isValidPhone(shippingPhone)) return setErr("Số điện thoại phải có đúng 10 số và bắt đầu bằng 0.");
    if (!provinceCode || !districtCode || !wardCode || !street.trim()) {
      return setErr("Vui lòng chọn đầy đủ Tỉnh/TP → Quận/Huyện → Phường/Xã và nhập Số nhà + Tên đường.");
    }

    // ✅ Bản chốt: chưa tính được ship -> KHÔNG cho tạo đơn
    if (shippingFee === null || shippingFee <= 0) {
      return setErr(
        shippingLoading ? "Đang tính phí ship, vui lòng chờ..." : shippingErr || "Chưa tính được phí ship."
      );
    }

    setLoading(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: checkoutItems.map((x) => ({ productId: x.productId, qty: x.qty })),
        shippingName,
        shippingPhone,
        shippingAddress: suggestedAddress,
        note: [note, extraAddress.trim() ? `Địa chỉ thêm: ${extraAddress.trim()}` : ""].filter(Boolean).join("\n"),
        addressParts: {
          provinceCode,
          provinceName,
          districtCode,
          districtName,
          wardCode,
          wardName,
          street,
          suggestedAddress,
        },
        paymentMethod,
      }),
    });
    setLoading(false);

    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return setErr(j?.message || "Tạo đơn thất bại");
    }
    const j = await res.json();
    // Xóa các sản phẩm đã đặt khỏi giỏ (không xóa toàn bộ nếu user chỉ thanh toán 1 phần)
    for (const it of checkoutItems) remove(it.productId);
    try {
      if (typeof window !== "undefined") window.localStorage.removeItem("hiimi_checkout_selection_v1");
    } catch {}
    router.push(`/checkout/deposit/${j.code}`);
  }

  if (!data?.user) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <h1 className="text-2xl font-bold">Checkout</h1>
        <p className="text-sm text-stone-600 mt-1">Chọn hình thức thanh toán: chuyển khoản 100% hoặc cọc 30% (COD).</p>

        <div className="mt-4">
          <div className="text-sm font-medium text-stone-800">Hình thức thanh toán</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={`min-h-[44px] rounded-full border px-4 py-1.5 text-sm ${
                paymentMethod === "BANK_TRANSFER" ? "bg-hiimi-600 text-white border-hiimi-600" : "bg-white"
              }`}
              aria-pressed={paymentMethod === "BANK_TRANSFER"}
              onClick={() => setPaymentMethod("BANK_TRANSFER")}
            >
              Chuyển khoản (100%)
            </button>
            <button
              type="button"
              className={`min-h-[44px] rounded-full border px-4 py-1.5 text-sm ${
                paymentMethod === "COD" ? "bg-hiimi-600 text-white border-hiimi-600" : "bg-white"
              }`}
              aria-pressed={paymentMethod === "COD"}
              onClick={() => setPaymentMethod("COD")}
            >
              COD (cọc 30%)
            </button>
          </div>
          <div className="mt-1 text-xs text-stone-600">
            {paymentMethod === "BANK_TRANSFER"
              ? "Bạn sẽ chuyển khoản trước 100% giá trị đơn qua VietQR."
              : "Bạn cọc 30% qua chuyển khoản, phần còn lại thanh toán COD khi nhận hàng."}
          </div>
        </div>

        <div className="mt-6 grid gap-3">
          <div className="text-sm text-stone-700">
            <div className="font-medium">Địa chỉ nhận hàng</div>
            <div className="text-xs text-stone-600 mt-1">
              Vui lòng chọn theo cấp <b>Tỉnh/TP → Quận/Huyện → Phường/Xã</b> (danh sách 63 tỉnh/thành trước sáp nhập), trước, sau đó nhập{" "}
              <b>Số nhà + Tên đường</b>. Ô <b>"Địa chỉ thêm"</b> bên dưới là tuỳ chọn (không bắt buộc).
            </div>
          </div>

          <Input value={shippingName} onChange={(e) => setShippingName(e.target.value)} label="Họ tên người nhận *" hint="Chỉ gồm chữ cái và khoảng trắng." autoComplete="name" />
          <Input value={shippingPhone} onChange={(e) => setShippingPhone(e.target.value)} label="Số điện thoại *" hint="10 số, bắt đầu bằng 0." inputMode="tel" autoComplete="tel" />

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <div className="text-xs text-stone-600 mb-1">Tỉnh/Thành phố</div>
              <select aria-label="Chọn Tỉnh/TP" className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" value={provinceCode} onChange={(e) => onProvinceChange(e.target.value)}>
                <option value="">-- Chọn Tỉnh/TP --</option>
                {provinces.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="text-xs text-stone-600 mb-1">Quận/Huyện</div>
              <select aria-label="Chọn Quận/Huyện"
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
                ref={districtSelectRef}
                value={districtCode}
                onChange={(e) => onDistrictChange(e.target.value)}
                disabled={!provinceCode}
              >
                <option value="">-- Chọn Quận/Huyện --</option>
                {districts.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="text-xs text-stone-600 mb-1">Phường/Xã</div>
              <select aria-label="Chọn Phường/Xã"
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
                ref={wardSelectRef}
                value={wardCode}
                onChange={(e) => setWardCode(e.target.value)}
                disabled={!districtCode}
              >
                <option value="">-- Chọn Phường/Xã --</option>
                {wards.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input value={street} onChange={(e) => setStreet(e.target.value)} label="Số nhà + tên đường *" placeholder="12 Nguyễn Trãi" autoComplete="address-line1" />

          <div className="text-xs text-stone-600">
            Gợi ý: <span className="font-medium">{suggestedAddress || "(chưa đủ thông tin)"}</span>
          </div>

          <Input value={extraAddress} onChange={(e) => setExtraAddress(e.target.value)} label="Địa chỉ thêm (tuỳ chọn)" placeholder="Toà nhà, tầng, ghi chú cho shipper" autoComplete="address-line2" />
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} label="Ghi chú cho shop (tuỳ chọn)" rows={3} />
        </div>

        {err ? <div className="text-sm text-red-600 mt-3">{err}</div> : null}
        {!err && shippingErr ? <div className="text-sm text-red-600 mt-3">{shippingErr}</div> : null}

        <div className="mt-6">
          <Button onClick={submit} disabled={!canCreateOrder}>
            {loading ? "Đang tạo đơn..." : paymentMethod === "BANK_TRANSFER" ? "Tạo đơn & lấy QR giao dịch" : "Tạo đơn & lấy QR cọc"}
          </Button>

          {!canCreateOrder ? (
            <div className="text-xs text-stone-600 mt-2">
              {shippingLoading
                ? "Đang tính phí ship..."
                : shippingFee === null
                  ? "Vui lòng chọn địa chỉ để tính phí ship (hoặc hệ thống chưa tính được)."
                  : ""}
            </div>
          ) : null}
        </div>
      </Card>

      <Card className="h-fit">
        <div className="font-semibold text-lg">Thanh toán</div>
        <div className="mt-3 text-sm text-stone-700 space-y-2">
          <div className="flex justify-between">
            <span>Tiền hàng</span>
            <span className="font-medium">{formatVND(goodsTotal)}</span>
          </div>

          <div className="flex justify-between">
            <span>Phí ship</span>
            <span className="font-medium">
              {shippingLoading ? "Đang tính..." : shippingFee === null ? "Chưa tính được" : formatVND(shippingFee)}
            </span>
          </div>

          <div className="flex justify-between">
            <span>Tổng đơn</span>
            <span className="font-medium">{formatVND(payTotal)}</span>
          </div>

          <div className="flex justify-between">
            <span>{paymentMethod === "BANK_TRANSFER" ? "Thanh toán trước (chuyển khoản 100%)" : "Cọc 30% (chuyển khoản trước)"}</span>
            <span className="font-medium">{formatVND(deposit)}</span>
          </div>

          {paymentMethod === "COD" && (
            <div className="flex justify-between">
              <span>Còn lại khi nhận (COD)</span>
              <span className="font-medium">{formatVND(remain)}</span>
            </div>
          )}
        </div>

        <div className="text-xs text-stone-600 mt-3">
          {paymentMethod === "BANK_TRANSFER"
            ? "Bạn sẽ thanh toán đủ 100% giá trị đơn bằng chuyển khoản VietQR."
            : "Bạn sẽ chuyển khoản cọc 30%, phần còn lại thanh toán COD khi nhận hàng."}
        </div>
      </Card>
    </div>
  );
}
