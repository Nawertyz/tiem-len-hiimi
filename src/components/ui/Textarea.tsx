import React from "react";
import { clsx } from "clsx";

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={clsx(
        "w-full rounded-xl border border-gray-300 px-4 py-2 text-sm outline-none focus:border-hiimi-500",
        props.className
      )}
    />
  );
}
