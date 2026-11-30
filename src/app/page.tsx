import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { FallbackState } from "@/components/FallbackState";
import { SituacaoBadge } from "@/components/SituacaoBadge";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { SaudeProjeto } from "@/services/coordination";
import { carregarPortfolio } from "@/services/coordinationLoaders";
import { tentar } from "@/services/resultado";
import { loginDaSessao } from "@/services/session";

export default function PortfolioPage() {
  return (
    <div className="flex flex-col gap-step-6">
      <header className="flex flex-col gap-step-2">
        <p className="font-ui text-label uppercase text-content-accent">Diretoria de Projetos</p>
        <h1 className="font-display text-display">Portfólio</h1>
        <p className="max-w-2xl text-body text-content-muted">
          Saúde dos projetos ativos na Sprint atual: progresso, fila de QA, bugs abertos e prazos.
        </p>
      </header>
      <Suspense fallback={<Card title="Carregando projetos…" />}>
        <Portfolio />
      </Suspense>
    </div>
  );
}

async function Portfolio() {
  const login = await loginDaSessao();
  if (!login) redirect("/entrar");

  const resultado = await tentar(() => carregarPortfolio(login));
  if (!resultado.ok) return <FallbackState erro={resultado.erro} />;
  const projetos = resultado.dados;
  if (projetos.length === 0) {
    return <Card title="Nenhum projeto ativo">Você ainda não é membro de nenhum projeto ativo no Redmine.</Card>;
  }

  const soma = (f: (p: SaudeProjeto) => number) => projetos.reduce((s, p) => s + f(p), 0);
  const resumo = [
    { rotulo: "Projetos ativos", valor: projetos.length },
    { rotulo: "Em QA", valor: soma((p) => p.tarefas.emQa) },
    { rotulo: "Aguardando merge", valor: soma((p) => p.tarefas.aguardandoMerge) },
    { rotulo: "Bugs abertos", valor: soma((p) => p.bugsAbertos) },
  ];

  return (
    <div className="flex flex-col gap-step-4">
      <dl className="grid grid-cols-2 gap-step-2 md:grid-cols-4">
        {resumo.map(({ rotulo, valor }) => (
          <div key={rotulo} className="flex flex-col gap-1 rounded-card bg-surface-card p-step-3">
            <dt className="font-ui text-caption text-content-muted">{rotulo}</dt>
            <dd className="font-display text-display">{valor}</dd>
          </div>
        ))}
      </dl>
      <ul className="grid gap-step-3 xl:grid-cols-2">
        {projetos.map((p) => (
          <li key={p.projeto.id}>
            <CardProjeto saude={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function prazoTexto(dias: number | null, fim: string | null): string {
  if (dias === null || fim === null) return "Sem data de término";
  const data = new Date(`${fim}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  if (dias < 0) return `Venceu em ${data}`;
  if (dias === 0) return `Termina hoje (${data})`;
  return `Termina em ${dias} dia(s) (${data})`;
}

function CardProjeto({ saude }: { saude: SaudeProjeto }) {
  const { projeto, sprint, tarefas, pontos } = saude;
  const metricas = [
    { rotulo: "Em QA", valor: tarefas.emQa },
    { rotulo: "Aguard. merge", valor: tarefas.aguardandoMerge },
    { rotulo: "Bugs abertos", valor: saude.bugsAbertos },
    { rotulo: "Prazo vencido", valor: tarefas.atrasadas },
  ];

  return (
    <article className="flex h-full flex-col gap-step-3 rounded-card bg-surface-card p-step-3">
      <header className="flex flex-wrap items-start justify-between gap-step-2">
        <div className="flex flex-col gap-1">
          <p className="font-ui text-label uppercase text-content-accent">{projeto.cliente ?? "Projeto interno"}</p>
          <h2 className="font-ui text-heading">{projeto.nome}</h2>
        </div>
        <SituacaoBadge situacao={saude.situacao} />
      </header>

      {sprint ? (
        <div className="flex flex-col gap-step-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2 font-ui text-caption">
            <span className="text-content-default">
              {sprint.nome} · {pontos.concluidos}/{pontos.total} pontos
            </span>
            <span className="text-content-muted">{prazoTexto(sprint.diasRestantes, sprint.fim)}</span>
          </div>
          <ProgressBar valor={saude.progresso} rotulo={`Progresso da ${sprint.nome}: ${saude.progresso}%`} />
          <p className="font-ui text-caption text-content-muted">
            {saude.progresso}% concluído · {tarefas.concluidas} de {tarefas.total} tarefas
          </p>
        </div>
      ) : (
        <p className="text-content-muted">Nenhuma Sprint aberta neste projeto.</p>
      )}

      <dl className="grid grid-cols-2 gap-step-2 md:grid-cols-4">
        {metricas.map(({ rotulo, valor }) => (
          <div key={rotulo} className="flex flex-col rounded-control bg-surface-raised px-3 py-2">
            <dt className="font-ui text-caption text-content-muted">{rotulo}</dt>
            <dd className="font-ui text-heading">{valor}</dd>
          </div>
        ))}
      </dl>

      {saude.motivos.length > 0 && (
        <ul className="flex flex-col gap-1 font-ui text-caption text-content-default">
          {saude.motivos.map((m) => (
            <li key={m}>! {m}</li>
          ))}
        </ul>
      )}

      {sprint && (
        <Link
          href={`/kanban?projeto=${projeto.identificador}&sprint=${sprint.id}`}
          className="mt-auto self-start font-ui text-button text-content-default underline decoration-brand-primary decoration-2 underline-offset-4"
        >
          Abrir Kanban da {sprint.nome} ↗
        </Link>
      )}
    </article>
  );
}
