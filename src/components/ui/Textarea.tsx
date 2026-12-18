import React from "react";
import { clsx } from "clsx";
import { Field } from "./Field";

type Props = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: React.ReactNode; hint?: React.ReactNode };

export function Textarea({ label, hint, ...props }: Props) {
  return (
    <Field label={label} hint={hint}>
    <textarea
      {...props}
      // Without a visible label, a placeholder-only field still gets an accessible name.
      aria-label={props['aria-label'] ?? (label || props.id ? undefined : props.placeholder)}
      className={clsx(
        "min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-stone-900 placeholder:text-stone-600 outline-none focus:border-hiimi-600 focus:ring-2 focus:ring-hiimi-200",
        props.className
      )}
    />
    </Field>
  );
}
