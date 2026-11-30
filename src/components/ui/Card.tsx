import type { ReactNode } from "react";

// Prancha 06: card dark com raio 8, padding 24, intervalo 24, rótulo verde em caixa alta
// e sem sombras; a hierarquia vem da diferença de superfície.
export function Card({
  eyebrow,
  title,
  children,
  className = "",
}: {
  eyebrow?: string;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-step-3 rounded-card bg-surface-card p-step-3 ${className}`}>
      {(eyebrow || title) && (
        <header className="flex flex-col gap-step-1">
          {eyebrow && <p className="font-ui text-label uppercase text-content-accent">{eyebrow}</p>}
          {title && <h2 className="font-ui text-heading text-content-default">{title}</h2>}
        </header>
      )}
      {children}
    </section>
  );
}
