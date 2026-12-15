"use client";

import { Suspense } from "react";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordPageContent />
    </Suspense>
  );
}

function ResetPasswordPageContent() {
  const params = useSearchParams();
  const router = useRouter();
  const token = useMemo(() => params.get("token") || "", [params]);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (!token) {
      setError("Thiếu token đặt lại mật khẩu.");
      return;
    }
    if (password.length < 8) {
      setError("Mật khẩu phải từ 8 ký tự trở lên.");
      return;
    }
    if (password !== confirm) {
      setError("Xác nhận mật khẩu không khớp.");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Không thể đặt lại mật khẩu.");

      setMessage("Đặt lại mật khẩu thành công. Bạn có thể đăng nhập lại.");
      setPassword("");
      setConfirm("");
      setTimeout(() => router.push("/login"), 600);
    } catch (err: any) {
      setError(err?.message || "Không thể đặt lại mật khẩu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <h1 className="text-xl font-bold">Đặt lại mật khẩu</h1>
        <p className="text-sm text-gray-600 mt-1">Nhập mật khẩu mới cho tài khoản của bạn.</p>

        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mật khẩu mới (>= 8 ký tự)" required />
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Xác nhận mật khẩu mới" required />
          {message && <div className="text-sm text-green-700">{message}</div>}
          {error && <div className="text-sm text-red-600">{error}</div>}
          <Button className="w-full" type="submit" disabled={loading}>
            {loading ? "Đang xử lý..." : "Đổi mật khẩu"}
          </Button>
        </form>

        <div className="text-sm text-gray-600 mt-4">
          <Link className="text-hiimi-700 hover:underline" href="/login">
            Quay lại đăng nhập
          </Link>
        </div>
      </Card>
    </div>
  );
}
