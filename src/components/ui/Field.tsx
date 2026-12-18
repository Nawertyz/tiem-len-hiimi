import React from "react";

/** Visible label wrapping its control (gives the control its accessible name; no placeholder-only fields). */
export function Field({ label, hint, children }: { label?: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode }) {
  if (!label) return <>{children}</>;
  return (
    <label className="block space-y-1">
      <span className="block text-sm font-medium text-stone-800">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-stone-600">{hint}</span> : null}
    </label>
  );
}
