import type { SelectHTMLAttributes } from "react";

/** Seleção com rótulo visível, no mesmo padrão dos campos (prancha 06). */
export function Select({
  label,
  className = "",
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className={`flex min-w-0 flex-col gap-2.5 font-ui text-button font-medium ${className}`}>
      {label}
      <select
        className="h-input w-full rounded-control border border-line-default bg-surface-background px-step-2 font-normal text-content-default disabled:cursor-not-allowed disabled:border-line-subtle disabled:text-content-muted"
        {...props}
      >
        {children}
      </select>
    </label>
  );
}
