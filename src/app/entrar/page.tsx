import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { FallbackState } from "@/components/FallbackState";
import { Card } from "@/components/ui/Card";
import { getRedmineClient } from "@/services/redmineClient";
import { tentar } from "@/services/resultado";
import { loginDeDesenvolvimentoAtivo } from "@/services/session";

import { entrarComo } from "./actions";
import { LOGINS_DE_SERVICO } from "./logins";

export const metadata: Metadata = { title: "Entrar" };

export default function EntrarPage() {
  return (
    <div className="flex flex-col gap-step-4">
      <header className="flex flex-col gap-step-1">
        <p className="font-ui text-label uppercase text-content-accent">Acesso</p>
        <h1 className="font-display text-display">Entrar</h1>
      </header>
      <Suspense fallback={<Card title="Carregando usuários…" />}>
        <ListaDeUsuarios />
      </Suspense>
    </div>
  );
}

async function ListaDeUsuarios() {
  await connection();
  if (!loginDeDesenvolvimentoAtivo()) {
    return (
      <Card eyebrow="Autenticação" title="Login não configurado">
        <p className="text-content-muted">
          A autenticação da interface ainda não foi implantada. Em desenvolvimento, defina{" "}
          <code className="font-ui">DPROJ_DEV_LOGIN=1</code> no <code className="font-ui">.env</code> para escolher um
          usuário do Redmine.
        </p>
      </Card>
    );
  }

  const resultado = await tentar(() => getRedmineClient().listUsers());
  if (!resultado.ok) return <FallbackState erro={resultado.erro} />;
  const usuarios = resultado.dados
    .filter((u) => !LOGINS_DE_SERVICO.has(u.login))
    .sort((a, b) => a.firstname.localeCompare(b.firstname));

  return (
    <Card eyebrow="Ambiente de desenvolvimento" title="Entrar como">
      <p className="text-content-muted">
        Escolha o usuário do Redmine em nome de quem as ações serão feitas. O que cada pessoa pode ver e mover
        segue o papel dela no projeto.
      </p>
      <form action={entrarComo} className="grid gap-step-2 md:grid-cols-2 xl:grid-cols-3">
        {usuarios.map((u) => (
          <button
            key={u.id}
            type="submit"
            name="login"
            value={u.login}
            className="flex min-h-control flex-col items-start rounded-control border border-line-default bg-surface-background px-step-2 py-3 text-left transition-colors hover:border-line-focus-input hover:bg-surface-raised"
          >
            <span className="font-ui text-button text-content-default">
              {u.firstname} {u.lastname}
            </span>
            <span className="font-ui text-caption text-content-muted">{u.login}</span>
          </button>
        ))}
      </form>
    </Card>
  );
}
