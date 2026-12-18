
import { signIn } from "@/lib/session";
import { safeRedirect } from "@/lib/redirect";
import { useRouter, useSearchParams } from "@/lib/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { Link } from "@/lib/navigation";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  // Only same-site paths are accepted (no open redirect to another domain).
  const callbackUrl = safeRedirect(params.get("callbackUrl"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);

    const emailNorm = email.trim().toLowerCase();

    setLoading(true);
    const res = await signIn("credentials", {
      email: emailNorm,
      password,
      redirect: false,
      callbackUrl,
    });
    setLoading(false);

    if (res?.error) setErr(res.error.includes("quá nhiều") ? res.error : "Sai email hoặc mật khẩu");
    else router.push(callbackUrl);
  }

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <h1 className="text-xl font-bold">Đăng nhập</h1>
        <p className="text-sm text-stone-600 mt-1">Đăng nhập để mua hàng và theo dõi đơn.</p>

        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            type="email"
            required
          />

          {/* ✅ có icon con mắt */}
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu"
            required
          />

          {err ? <div className="text-sm text-red-600">{err}</div> : null}

          <Button className="w-full" type="submit" disabled={loading}>
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </Button>
        </form>

        <div className="flex items-center justify-between text-sm text-stone-600 mt-4">
          <span>
            Chưa có tài khoản?{" "}
            <Link className="text-hiimi-700 underline underline-offset-2 hover:text-hiimi-800" href="/register">
              Đăng ký
            </Link>
          </span>
          <Link className="text-hiimi-700 underline underline-offset-2 hover:text-hiimi-800" href="/forgot-password">
            Quên mật khẩu?
          </Link>
        </div>
      </Card>
    </div>
  );
}
