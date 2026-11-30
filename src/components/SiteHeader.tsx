import Image from "next/image";
import Link from "next/link";

import logo from "../../public/brand/infojr-logo-horizontal-branco.png";

import { ThemeToggle } from "./ThemeToggle";

// O logotipo disponível tem letras brancas, então a faixa do cabeçalho fica escura nos dois
// temas (surface-header). Com uma versão de letras escuras, ela poderá seguir o tema.
export function SiteHeader() {
  return (
    <header className="bg-surface-header text-content-on-header">
      <div className="mx-auto flex h-20 w-full max-w-container items-center justify-between gap-step-2 px-6 md:px-8 xl:px-0">
        <Link href="/" className="flex items-center gap-step-2 rounded-control">
          <Image src={logo} alt="InfoJr UFBA" height={48} priority />
          <span className="hidden border-l border-content-on-header/30 pl-step-2 font-ui text-caption md:inline">
            Coordenação de Projetos
          </span>
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
