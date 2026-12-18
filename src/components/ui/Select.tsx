import * as React from "react";
import clsx from "clsx";
import { Field } from "./Field";

type Props = React.SelectHTMLAttributes<HTMLSelectElement> & {
  className?: string;
  label?: React.ReactNode;
};

export function Select({ className, label, ...props }: Props) {
  return (
    <Field label={label}>
    <select
      {...props}
      className={clsx(
        "min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-stone-900 outline-none focus:border-hiimi-600 focus:ring-2 focus:ring-hiimi-200",
        className
      )}
    />
    </Field>
  );
}
