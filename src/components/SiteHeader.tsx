import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import logo from "../../public/brand/infojr-logo-horizontal-branco.png";

import { NavLinks } from "./NavLinks";
import { SessionBadge } from "./SessionBadge";
import { ThemeToggle } from "./ThemeToggle";

// O logotipo disponível tem letras brancas, então a faixa do cabeçalho fica escura nos dois
// temas (surface-header). Com uma versão de letras escuras, ela poderá seguir o tema.
export function SiteHeader() {
  return (
    <header className="bg-surface-header text-content-on-header">
      <div className="mx-auto flex min-h-20 w-full max-w-container flex-wrap items-center justify-between gap-x-step-3 gap-y-2 px-6 py-3 md:px-8 xl:px-0">
        <Link href="/" className="flex items-center rounded-control">
          <Image src={logo} alt="InfoJr UFBA — Coordenação de Projetos" height={40} className="h-10 w-auto" priority />
        </Link>
        {/* No celular: logo e controles na 1ª linha, navegação na 2ª. */}
        <div className="order-3 w-full md:order-none md:w-auto">
          <NavLinks />
        </div>
        <div className="flex items-center gap-1">
          <Suspense fallback={null}>
            <SessionBadge />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
