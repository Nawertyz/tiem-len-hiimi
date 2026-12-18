
import { useRouter } from "@/lib/navigation";
import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { Link } from "@/lib/navigation";

type Step = "FORM" | "OTP";

const RESEND_SECONDS = 60;

export default function RegisterPage() {
  const router = useRouter();

  const [step, setStep] = useState<Step>("FORM");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otp, setOtp] = useState("");

  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // ✅ cooldown gửi lại OTP
  const [resendLeft, setResendLeft] = useState(0);

  const emailNorm = useMemo(() => email.trim().toLowerCase(), [email]);

  // ✅ countdown 60s
  useEffect(() => {
    if (resendLeft <= 0) return;
    const t = setInterval(() => setResendLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [resendLeft]);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);

    if (!emailNorm.endsWith("@gmail.com")) {
      setErr("Email phải kết thúc bằng @gmail.com");
      return;
    }
    if (!name.trim()) {
      setErr("Vui lòng nhập tên hiển thị");
      return;
    }
    if (password.length < 8) {
      setErr("Mật khẩu phải từ 8 ký tự trở lên");
      return;
    }
    if (password !== confirm) {
      setErr("Xác nhận mật khẩu không khớp");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailNorm, name, password }),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setErr(j?.message ?? "Đăng ký thất bại, vui lòng thử lại");
        return;
      }

      // ✅ vào bước OTP và khóa gửi lại 60s ngay
      setStep("OTP");
      setResendLeft(RESEND_SECONDS);
    } catch (e) {
      console.error(e);
      setErr("Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);

    const code = otp.replace(/\s+/g, "").trim();
    if (code.length < 6) {
      setErr("Vui lòng nhập OTP");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailNorm, otp: code }),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setErr(j?.message ?? "OTP không hợp lệ");
        return;
      }

      router.push("/login");
    } catch (e) {
      console.error(e);
      setErr("Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    // ✅ chặn spam
    if (resendLeft > 0 || loading) return;

    setErr(null);
    try {
      setLoading(true);
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailNorm, name, password }),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setErr(j?.message ?? "Chưa gửi lại được OTP");
        return;
      }

      // ✅ gửi lại thành công -> khóa 60s
      setResendLeft(RESEND_SECONDS);
    } catch (e) {
      console.error(e);
      setErr("Chưa gửi lại được OTP");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <h1 className="text-xl font-bold">Đăng ký</h1>
        <p className="text-sm text-stone-600 mt-1">Tạo tài khoản để đặt hàng và theo dõi đơn của bạn.</p>

        {step === "FORM" ? (
          <form onSubmit={requestOtp} className="mt-4 space-y-3">
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" required />
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên hiển thị" required />
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mật khẩu (>= 8 ký tự)"
              required
            />
            <PasswordInput
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Xác nhận mật khẩu"
              required
            />

            {err ? <div className="text-sm text-red-600">{err}</div> : null}
            <Button className="w-full" type="submit" disabled={loading}>
              {loading ? "Đang gửi OTP..." : "Đăng ký"}
            </Button>
          </form>
        ) : (
          <form onSubmit={verify} className="mt-4 space-y-3">
            <div className="text-sm text-stone-700">
              Mình đã gửi OTP tới <b>{emailNorm}</b>. Vui lòng nhập mã để xác nhận email.
            </div>
            <Input
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Nhập OTP"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
            />

            {err ? <div className="text-sm text-red-600">{err}</div> : null}
            <Button className="w-full" type="submit" disabled={loading}>
              {loading ? "Đang xác nhận..." : "Xác nhận đăng ký"}
            </Button>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={loading}
                onClick={() => {
                  setOtp("");
                  setErr(null);
                  setStep("FORM");
                  setResendLeft(0);
                }}
              >
                Quay lại
              </Button>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={loading || resendLeft > 0}
                onClick={resendOtp}
              >
                {resendLeft > 0 ? `Gửi lại OTP (${resendLeft}s)` : "Gửi lại OTP"}
              </Button>
            </div>
          </form>
        )}

        <div className="text-sm text-stone-600 mt-4">
          Đã có tài khoản?{" "}
          <Link className="text-hiimi-700 underline underline-offset-2 hover:text-hiimi-800" href="/login">
            Đăng nhập
          </Link>
        </div>
      </Card>
    </div>
  );
}
