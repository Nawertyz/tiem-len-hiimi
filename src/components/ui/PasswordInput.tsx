"use client";

import { useState } from "react";
import type React from "react";
import { Eye, EyeOff } from "lucide-react";
import { clsx } from "clsx";
import { Input } from "./Input";

type Props = Omit<React.ComponentProps<typeof Input>, "type"> & {
  defaultVisible?: boolean;
};

export function PasswordInput({ defaultVisible = false, className = "", ...props }: Props) {
  const [visible, setVisible] = useState(defaultVisible);

  return (
    <div className={clsx("relative", className)}>
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={clsx("pr-10", props.className)}
      />
      <button
        type="button"
        className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-gray-100"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
