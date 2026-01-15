"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import Link from "next/link";

const COOLDOWN_MS = 2 * 60 * 1000;
const LS_KEY = "hiimi_fp_cooldown_until";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldownLeftMs, setCooldownLeftMs] = useState(0);

  useEffect(() => {
    const tick = () => {
      const until = Number(localStorage.getItem(LS_KEY) || "0");
      const left = Math.max(0, until - Date.now());
      setCooldownLeftMs(left);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, []);

  const cooldownText = useMemo(() => {
    const totalSec = Math.ceil(cooldownLeftMs / 1000);
    const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const ss = String(totalSec % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }, [cooldownLeftMs]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (cooldownLeftMs > 0) {
      setError(`Vui lòng chờ ${cooldownText} trước khi gửi lại.`);
      return;
    }

    const emailNorm = email.trim().toLowerCase();
    if (!emailNorm.endsWith("@gmail.com")) {
      setError("Email phải kết thúc bằng @gmail.com");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailNorm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message ?? "Không thể đặt lại mật khẩu, vui lòng thử lại.");
        // Nếu server trả 429, vẫn khóa nút theo đúng yêu cầu chống spam
        if (res.status === 429) {
          localStorage.setItem(LS_KEY, String(Date.now() + COOLDOWN_MS));
        }
      } else {
        // Khóa 2 phút sau khi gửi thành công
        localStorage.setItem(LS_KEY, String(Date.now() + COOLDOWN_MS));
        setMessage(
          data?.message ??
            "Nếu email tồn tại trong hệ thống, link đặt lại mật khẩu sẽ được gửi về hộp thư của bạn."
        );
      }
    } catch (err) {
      console.error(err);
      setError("Có lỗi xảy ra, vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <h1 className="text-xl font-bold">Quên mật khẩu</h1>
        <p className="text-sm text-gray-600 mt-1">
          Nhập email đã đăng ký, hệ thống sẽ gửi link đặt lại mật khẩu nếu tài khoản tồn tại.
        </p>

        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email đăng ký"
            type="email"
            required
          />
          {message && <div className="text-sm text-emerald-600">{message}</div>}
          {error && <div className="text-sm text-red-600">{error}</div>}
          <Button className="w-full" type="submit" disabled={loading || cooldownLeftMs > 0}>
            {loading
              ? "Đang xử lý..."
              : cooldownLeftMs > 0
                ? `Vui lòng chờ ${cooldownText}`
                : "Gửi link đặt lại mật khẩu"}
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