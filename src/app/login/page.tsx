"use client";

import { Suspense } from "react";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import Link from "next/link";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") || "/";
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

    if (res?.error) setErr("Sai email hoặc mật khẩu");
    else router.push(callbackUrl);
  }

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <h1 className="text-xl font-bold">Đăng nhập</h1>
        <p className="text-sm text-gray-600 mt-1">Đăng nhập để mua hàng và theo dõi đơn.</p>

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

        <div className="flex items-center justify-between text-sm text-gray-600 mt-4">
          <span>
            Chưa có tài khoản?{" "}
            <Link className="text-hiimi-700 hover:underline" href="/register">
              Đăng ký
            </Link>
          </span>
          <Link className="text-hiimi-700 hover:underline" href="/forgot-password">
            Quên mật khẩu?
          </Link>
        </div>
      </Card>
    </div>
  );
}
