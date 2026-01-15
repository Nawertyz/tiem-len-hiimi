import React from "react";
import { clsx } from "clsx";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "solid" | "outline" };

export function Button({ className, variant = "solid", ...props }: Props) {
  const base = "inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-medium transition";
  const solid = "bg-hiimi-600 text-white hover:bg-hiimi-700 disabled:opacity-50";
  const outline = "border border-gray-300 hover:bg-gray-50 disabled:opacity-50";
  return <button className={clsx(base, variant === "solid" ? solid : outline, className)} {...props} />;
}
