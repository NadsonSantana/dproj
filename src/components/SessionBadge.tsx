import Link from "next/link";

import { sair } from "@/app/entrar/actions";
import { loginDaSessao } from "@/services/session";

/** Usuário da sessão no cabeçalho. Lê cookies: renderizado dentro de <Suspense>. */
export async function SessionBadge() {
  const login = await loginDaSessao();
  if (!login) {
    return (
      <Link
        href="/entrar"
        className="flex h-control items-center rounded-control px-3 font-ui text-button text-content-on-header hover:bg-content-on-header/10"
      >
        Entrar
      </Link>
    );
  }
  return (
    <form action={sair} className="flex items-center gap-2">
      <span className="hidden font-ui text-caption text-content-on-header/80 md:inline">{login}</span>
      <button
        type="submit"
        className="flex h-control items-center rounded-control px-3 font-ui text-button text-content-on-header hover:bg-content-on-header/10"
      >
        Sair
      </button>
    </form>
  );
}
