import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { FallbackState } from "@/components/FallbackState";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { carregarKanban } from "@/services/coordinationLoaders";
import { tentar } from "@/services/resultado";
import { loginDaSessao } from "@/services/session";

export const metadata: Metadata = { title: "Kanban da Sprint" };

function primeiro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

export default function KanbanPage({ searchParams }: PageProps<"/kanban">) {
  return (
    <div className="flex flex-col gap-step-4">
      <header className="flex flex-col gap-step-1">
        <p className="font-ui text-label uppercase text-content-accent">Sprint</p>
        <h1 className="font-display text-display">Kanban</h1>
      </header>
      <Suspense fallback={<Card title="Carregando o quadro…" />}>
        <Quadro searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Quadro({ searchParams }: { searchParams: PageProps<"/kanban">["searchParams"] }) {
  const login = await loginDaSessao();
  if (!login) redirect("/entrar");

  const params = await searchParams;
  const sprintParam = Number(primeiro(params.sprint));
  const resultado = await tentar(() =>
    carregarKanban(login, primeiro(params.projeto), Number.isInteger(sprintParam) ? sprintParam : undefined),
  );
  if (!resultado.ok) return <FallbackState erro={resultado.erro} />;
  const dados = resultado.dados;
  if (!dados) return <Card title="Nenhum projeto ativo">Você ainda não é membro de nenhum projeto ativo.</Card>;

  return (
    <div className="flex flex-col gap-step-3">
      <form method="get" className="flex flex-wrap items-end gap-step-2 rounded-card bg-surface-card p-step-3">
        <label className="flex min-w-64 flex-col gap-2.5 font-ui text-button font-medium">
          Projeto
          <select
            name="projeto"
            defaultValue={dados.projeto.identificador}
            className="h-input rounded-control border border-line-default bg-surface-background px-step-2 font-normal text-content-default"
          >
            {dados.projetos.map((p) => (
              <option key={p.identificador} value={p.identificador}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-48 flex-col gap-2.5 font-ui text-button font-medium">
          Sprint
          <select
            name="sprint"
            defaultValue={dados.sprint?.id}
            className="h-input rounded-control border border-line-default bg-surface-background px-step-2 font-normal text-content-default"
          >
            {dados.sprints.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.status === "closed" ? " (encerrada)" : ""}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Ver quadro
        </Button>
      </form>

      {dados.sprint ? (
        <KanbanBoard
          key={`${dados.projeto.identificador}-${dados.sprint.id}`}
          colunas={dados.colunas}
          cards={dados.cards}
          podeMover={dados.sprint.status === "open"}
        />
      ) : (
        <Card title="Sem Sprint">Este projeto não tem Sprints cadastradas.</Card>
      )}
    </div>
  );
}
