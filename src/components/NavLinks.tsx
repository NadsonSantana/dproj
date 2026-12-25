"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", rotulo: "Portfólio" },
  { href: "/kanban", rotulo: "Kanban" },
  { href: "/lista", rotulo: "Lista" },
  { href: "/alocacao", rotulo: "Alocação" },
] as const;

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-wrap items-center md:gap-1">
      {LINKS.map(({ href, rotulo }) => {
        const ativo = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={ativo ? "page" : undefined}
            className={
              "flex h-control items-center rounded-control px-2 md:px-3 font-ui text-button transition-colors " +
              (ativo
                ? "text-content-on-header underline decoration-brand-primary decoration-2 underline-offset-8"
                : "text-content-on-header/80 hover:bg-content-on-header/10 hover:text-content-on-header")
            }
          >
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
