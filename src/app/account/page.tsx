
import React, { useEffect, useMemo, useRef, useState } from "react";
import { signOut, useSession } from "@/lib/session";
import { useRouter, useSearchParams } from "@/lib/navigation";
import { Link } from "@/lib/navigation";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

type Profile = {
  email: string;
  name: string | null;
  phone: string | null;
  role: string;
  createdAt: string;

  provinceId: number | null;
  districtId: number | null;
  wardId: number | null;
  street: string | null;
  addressNote: string | null;
};

export default function AccountPage() {
  const { data, status } = useSession();
  const router = useRouter();
  const sp = useSearchParams();
  const view = sp.get("view") || "profile";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [changingPw, setChangingPw] = useState(false);

  // đổi email
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailMessage, setEmailMessage] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [changingEmail, setChangingEmail] = useState(false);

  // dropdown data
  const [provinces, setProvinces] = useState<{ code: string; name: string }[]>([]);
  const [districts, setDistricts] = useState<{ code: string; name: string }[]>([]);
  const [wards, setWards] = useState<{ code: string; name: string }[]>([]);

  // local select values (string cho <select>)
  const [provinceCode, setProvinceCode] = useState("");
  const [districtCode, setDistrictCode] = useState("");
  const [wardCode, setWardCode] = useState("");

  // ✅ refs: phải nằm trong component
  const districtSelectRef = useRef<HTMLSelectElement | null>(null);
  const wardSelectRef = useRef<HTMLSelectElement | null>(null);

  // ✅ handlers: phải nằm trong component (vì dùng setState)
  function onProvinceChange(v: string) {
    setProvinceCode(v);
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

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login?callbackUrl=/account");
  }, [status, router]);

  // load provinces
  useEffect(() => {
    fetch("/api/locations?level=province")
      .then((r) => r.json())
      .then((d) => setProvinces(Array.isArray(d) ? d : []))
      .catch(() => setProvinces([]));
  }, []);

  // when province change => districts
  useEffect(() => {
    if (!provinceCode) {
      setDistricts([]);
      setDistrictCode("");
      setWards([]);
      setWardCode("");
      return;
    }

    fetch(`/api/locations?level=district&code=${encodeURIComponent(provinceCode)}`)
      .then((r) => r.json())
      .then((d) => setDistricts(Array.isArray(d) ? d : []))
      .catch(() => setDistricts([]));

    setWards([]);
    setWardCode("");
  }, [provinceCode]);

  // when district change => wards
  useEffect(() => {
    if (!districtCode) {
      setWards([]);
      setWardCode("");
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

  useEffect(() => {
    async function fetchProfile() {
      if (!data?.user) return;
      try {
        setLoadingProfile(true);
        const res = await fetch("/api/account/profile");
        const json = await res.json();
        if (!res.ok) throw new Error(json?.message ?? "Không lấy được thông tin tài khoản");
        setProfile(json.user);

        // set select codes từ profile
        setProvinceCode(json.user?.provinceId ? String(json.user.provinceId) : "");
        setDistrictCode(json.user?.districtId ? String(json.user.districtId) : "");
        setWardCode(json.user?.wardId ? String(json.user.wardId) : "");
      } catch (err: any) {
        console.error(err);
        setProfileError(err.message ?? "Không thể tải thông tin tài khoản.");
      } finally {
        setLoadingProfile(false);
      }
    }
    if (data?.user) fetchProfile();
  }, [data?.user]);

  // sync select -> profile
  useEffect(() => {
    setProfile((p) => (p ? { ...p, provinceId: provinceCode ? Number(provinceCode) : null } : p));
  }, [provinceCode]);
  useEffect(() => {
    setProfile((p) => (p ? { ...p, districtId: districtCode ? Number(districtCode) : null } : p));
  }, [districtCode]);
  useEffect(() => {
    setProfile((p) => (p ? { ...p, wardId: wardCode ? Number(wardCode) : null } : p));
  }, [wardCode]);

  async function onSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    setProfileMessage(null);
    setProfileError(null);

    try {
      setSavingProfile(true);
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          phone: profile.phone,

          provinceId: profile.provinceId ? String(profile.provinceId) : null,
          districtId: profile.districtId ? String(profile.districtId) : null,
          wardId: profile.wardId ? String(profile.wardId) : null,
          street: profile.street,
          addressNote: profile.addressNote,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json?.message ?? "Không thể cập nhật thông tin.");

      setProfile(json.user);
      setProfileMessage("Đã cập nhật thông tin cá nhân.");
    } catch (err: any) {
      console.error(err);
      setProfileError(err.message ?? "Không thể cập nhật thông tin.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMessage(null);
    setPwError(null);

    if (newPassword.length < 8) return setPwError("Mật khẩu mới phải từ 8 ký tự trở lên.");
    if (newPassword !== confirmPassword) return setPwError("Xác nhận mật khẩu không khớp.");

    try {
      setChangingPw(true);
      const res = await fetch("/api/account/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message ?? "Không thể đổi mật khẩu.");

      setPwMessage("Đổi mật khẩu thành công.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      console.error(err);
      setPwError(err.message ?? "Không thể đổi mật khẩu.");
    } finally {
      setChangingPw(false);
    }
  }

  async function onChangeEmail(e: React.FormEvent) {
    e.preventDefault();
    setEmailMessage(null);
    setEmailError(null);

    const email = newEmail.trim();
    if (!email) return setEmailError("Vui lòng nhập email mới.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setEmailError("Email không hợp lệ.");
    if (!email.toLowerCase().endsWith("@gmail.com")) return setEmailError("Email phải kết thúc bằng @gmail.com");
    if (!emailPassword) return setEmailError("Vui lòng nhập mật khẩu hiện tại để đổi email.");

    try {
      setChangingEmail(true);
      const res = await fetch("/api/account/change-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newEmail: email, currentPassword: emailPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message ?? "Không thể đổi email.");

      setEmailMessage("Đổi email thành công. Vui lòng đăng nhập lại.");
      setNewEmail("");
      setEmailPassword("");
      await signOut({ callbackUrl: "/login" });
    } catch (err: any) {
      console.error(err);
      setEmailError(err.message ?? "Không thể đổi email.");
    } finally {
      setChangingEmail(false);
    }
  }

  if (status === "loading" || loadingProfile) return <div className="p-8">Đang tải tài khoản...</div>;
  if (!data?.user) return null;

  return (
    <main className="space-y-6">
      <h1 className="text-2xl font-bold">Tài khoản của tôi</h1>

      {view === "profile" && (
        <Card>
          <h2 className="font-semibold text-lg mb-3">Thông tin cá nhân</h2>
          {profileError && <div className="text-sm text-red-600 mb-2">{profileError}</div>}

          {profile && (
            <div className="space-y-3">
              <form onSubmit={onSaveProfile} className="space-y-3">
                <div className="text-sm">
                  <label className="block text-stone-700 mb-1">Email đã đăng ký</label>
                  <Input value={profile.email} disabled />
                  <div className="text-xs text-stone-600 mt-1">
                    Bạn có thể đổi email ở phần bên dưới. Sau khi đổi, hệ thống sẽ yêu cầu đăng nhập lại.
                  </div>
                </div>

                <div className="text-sm">
                  <label className="block text-stone-700 mb-1">Tên hiển thị</label>
                  <Input
                    value={profile.name ?? ""}
                    onChange={(e) => setProfile((p) => (p ? { ...p, name: e.target.value } : p))}
                    required
                  />
                </div>

                <div className="text-sm">
                  <label className="block text-stone-700 mb-1">Số điện thoại</label>
                  <Input
                    value={profile.phone ?? ""}
                    onChange={(e) => setProfile((p) => (p ? { ...p, phone: e.target.value } : p))}
                  />
                </div>

                <div className="pt-2">
                  <div className="text-sm font-medium text-stone-800">Địa chỉ mặc định</div>
                  <div className="text-xs text-stone-600 mt-1">
                    Chọn theo cấp <b>Tỉnh/TP → Quận/Huyện → Phường/Xã</b>, nhập <b>Số nhà + Tên đường</b>. “Địa chỉ thêm” là tuỳ chọn.
                  </div>

                  <div className="grid gap-3 md:grid-cols-3 mt-3">
                    <div>
                      <div className="text-xs text-stone-600 mb-1">Tỉnh/Thành phố</div>
                      <select aria-label="Chọn Tỉnh/TP"
                        className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
                        value={provinceCode}
                        onChange={(e) => onProvinceChange(e.target.value)}
                      >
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
                        ref={districtSelectRef}
                        className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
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
                        ref={wardSelectRef}
                        className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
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

                  <div className="mt-3 text-sm">
                    <label className="block text-stone-700 mb-1">Số nhà + Tên đường</label>
                    <Input
                      value={profile.street ?? ""}
                      onChange={(e) => setProfile((p) => (p ? { ...p, street: e.target.value } : p))}
                      placeholder="vd: 12 Nguyễn Trãi"
                    />
                  </div>

                  <div className="mt-2 text-xs text-stone-600">
                    Gợi ý:{" "}
                    <span className="font-medium">
                      {[profile.street?.trim(), wardName, districtName, provinceName].filter(Boolean).join(", ") ||
                        "(chưa đủ)"}
                    </span>
                  </div>

                  <div className="mt-3 text-sm">
                    <label className="block text-stone-700 mb-1">Địa chỉ thêm (tuỳ chọn)</label>
                    <Input
                      value={profile.addressNote ?? ""}
                      onChange={(e) => setProfile((p) => (p ? { ...p, addressNote: e.target.value } : p))}
                      placeholder="vd: Gần chợ..., cổng số..."
                    />
                  </div>
                </div>

                {profileMessage && <div className="text-sm text-emerald-600">{profileMessage}</div>}
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? "Đang lưu..." : "Lưu thông tin"}
                </Button>
              </form>

              <div className="rounded-lg border bg-white p-3">
                <div className="font-medium text-sm text-stone-800">Đổi email</div>
                <div className="text-xs text-stone-600 mt-1">
                  Email mới phải kết thúc bằng <b>@gmail.com</b>.
                </div>
                <form onSubmit={onChangeEmail} className="mt-3 grid gap-2">
                  <Input
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Email mới (vd: ten@gmail.com)"
                  />
                  <Input
                    type="password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="Mật khẩu hiện tại"
                  />

                  {emailMessage && <div className="text-sm text-emerald-600">{emailMessage}</div>}
                  {emailError && <div className="text-sm text-red-600">{emailError}</div>}

                  <Button type="submit" disabled={changingEmail}>
                    {changingEmail ? "Đang đổi email..." : "Đổi email"}
                  </Button>
                </form>
              </div>
            </div>
          )}
        </Card>
      )}

      {view === "password" && (
        <Card>
          <h2 className="font-semibold text-lg mb-3">Đổi mật khẩu</h2>
          <form onSubmit={onChangePassword} className="space-y-3">
            <div className="text-sm">
              <label className="block text-stone-700 mb-1">Mật khẩu hiện tại</label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="text-sm">
              <label className="block text-stone-700 mb-1">Mật khẩu mới</label>
              <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>

            <div className="text-sm">
              <label className="block text-stone-700 mb-1">Xác nhận mật khẩu mới</label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            {pwMessage && <div className="text-sm text-emerald-600">{pwMessage}</div>}
            {pwError && <div className="text-sm text-red-600">{pwError}</div>}

            <Button type="submit" disabled={changingPw}>
              {changingPw ? "Đang đổi mật khẩu..." : "Đổi mật khẩu"}
            </Button>
          </form>
        </Card>
      )}

      {view === "orders" && (
        <Card>
          <h2 className="font-semibold text-lg mb-3">Đơn hàng của tôi</h2>
          <p className="text-sm text-stone-700 mb-3">Xem lịch sử đặt hàng, trạng thái chuẩn bị và vận chuyển.</p>
          <Link href="/orders" className="text-sm text-hiimi-700 hover:underline">
            Xem danh sách đơn hàng →
          </Link>
        </Card>
      )}
    </main>
  );
}
