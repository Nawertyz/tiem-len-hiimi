import React from "react";
import { clsx } from "clsx";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "solid" | "outline" };

export function Button({ className, variant = "solid", ...props }: Props) {
  const base = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed";
  const solid = "bg-hiimi-600 text-white hover:bg-hiimi-700 disabled:opacity-50";
  const outline = "border border-stone-400 bg-white text-stone-800 hover:bg-stone-50 disabled:opacity-50";
  return <button className={clsx(base, variant === "solid" ? solid : outline, className)} {...props} />;
}
