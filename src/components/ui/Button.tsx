import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary";

// Prancha 06: altura 48, raio 6, Poppins SemiBold 16. Primário verde com texto escuro
// (nunca branco); secundário com borda clara. Desabilitado: superfície neutra.
const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-brand-primary text-content-on-primary hover:bg-brand-primary-hover active:bg-brand-primary-pressed " +
    "disabled:bg-surface-raised disabled:text-content-muted",
  secondary:
    "border border-line-strong bg-surface-background text-content-default hover:bg-surface-raised " +
    "active:bg-surface-pressed disabled:border-line-subtle disabled:bg-surface-raised disabled:text-content-muted",
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`inline-flex h-control items-center justify-center rounded-control px-step-3 font-ui text-button transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
