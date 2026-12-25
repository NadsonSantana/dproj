import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { Card } from "@/components/ui/Card";
import { sessaoConfigurada } from "@/services/session";

import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "Entrar" };

export default function EntrarPage() {
  return (
    <div className="flex flex-col gap-step-4">
      <header className="flex flex-col gap-step-1">
        <p className="font-ui text-label uppercase text-content-accent">Acesso</p>
        <h1 className="font-display text-display">Entrar</h1>
      </header>
      <Suspense fallback={<Card title="Carregando…" />}>
        <Acesso />
      </Suspense>
    </div>
  );
}

async function Acesso() {
  await connection();
  if (!sessaoConfigurada()) {
    return (
      <Card eyebrow="Autenticação" title="Login não configurado">
        <p className="text-content-muted">
          Defina <code className="font-ui">DPROJ_SESSION_SECRET</code> no ambiente do servidor para liberar o acesso.
        </p>
      </Card>
    );
  }

  return (
    <Card title="Use sua conta do Redmine">
      <FormEntrar />
    </Card>
  );
}
