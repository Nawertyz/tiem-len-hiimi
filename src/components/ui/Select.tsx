import * as React from "react";
import clsx from "clsx";

type Props = React.SelectHTMLAttributes<HTMLSelectElement> & {
  className?: string;
};

export function Select({ className, ...props }: Props) {
  return (
    <select
      {...props}
      className={clsx(
        "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-hiimi-200",
        className
      )}
    />
  );
}
