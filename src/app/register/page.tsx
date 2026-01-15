"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);

    const emailNorm = email.trim().toLowerCase();
    if (!emailNorm.endsWith("@gmail.com")) {
      setErr("Email phải kết thúc bằng @gmail.com");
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

      router.push("/login");
    } catch (e) {
      console.error(e);
      setErr("Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <h1 className="text-xl font-bold">Đăng ký</h1>
        <p className="text-sm text-gray-600 mt-1">
          Tạo tài khoản để đặt hàng và theo dõi đơn của bạn.
        </p>

        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            type="email"
            required
          />
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tên hiển thị"
            required
          />
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mật khẩu (>= 8 ký tự)" required />
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Xác nhận mật khẩu" required />
          {err ? <div className="text-sm text-red-600">{err}</div> : null}
          <Button className="w-full" type="submit" disabled={loading}>
            {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
          </Button>
        </form>

        <div className="text-sm text-gray-600 mt-4">
          Đã có tài khoản?{" "}
          <Link className="text-hiimi-700 hover:underline" href="/login">
            Đăng nhập
          </Link>
        </div>
      </Card>
    </div>
  );
}