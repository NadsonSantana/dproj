import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { FallbackState } from "@/components/FallbackState";
import { Card } from "@/components/ui/Card";
import type { AlocacaoMembro } from "@/services/coordination";
import { carregarAlocacao } from "@/services/coordinationLoaders";
import { tentar } from "@/services/resultado";
import { loginDaSessao } from "@/services/session";

export const metadata: Metadata = { title: "Alocação" };

export default function AlocacaoPage() {
  return (
    <div className="flex flex-col gap-step-4">
      <header className="flex flex-col gap-step-2">
        <p className="font-ui text-label uppercase text-content-accent">DPROJ + DTEC</p>
        <h1 className="font-display text-display">Alocação</h1>
        <p className="max-w-2xl text-body text-content-muted">
          Story Points e tarefas abertas de cada membro nas Sprints atuais de todos os projetos.
        </p>
      </header>
      <Suspense fallback={<Card title="Calculando a alocação…" />}>
        <Alocacao />
      </Suspense>
    </div>
  );
}

async function Alocacao() {
  const login = await loginDaSessao();
  if (!login) redirect("/entrar");

  const resultado = await tentar(() => carregarAlocacao(login));
  if (!resultado.ok) return <FallbackState erro={resultado.erro} />;
  const { membros, sprints } = resultado.dados;
  const maior = Math.max(1, ...membros.map((m) => m.pontos));

  return (
    <Card eyebrow={`${sprints} Sprint(s) em andamento`} title={`${membros.length} membros`}>
      <div className="-mx-step-3 overflow-x-auto px-step-3">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <caption className="sr-only">Alocação por membro nas Sprints atuais</caption>
          <thead>
            <tr className="border-b border-line-subtle font-ui text-caption text-content-muted">
              <th scope="col" className="py-2 pr-step-2 font-medium">Membro</th>
              <th scope="col" className="py-2 pr-step-2 font-medium">Projetos</th>
              <th scope="col" className="w-48 py-2 pr-step-2 font-medium">Story Points ativos</th>
              <th scope="col" className="py-2 text-right font-medium">Tarefas</th>
            </tr>
          </thead>
          <tbody>
            {membros.map((m) => (
              <Linha key={m.usuario.id} membro={m} maior={maior} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Linha({ membro, maior }: { membro: AlocacaoMembro; maior: number }) {
  const multiplos = membro.projetos.length > 1;
  return (
    <tr className="border-b border-line-subtle align-top last:border-0">
      <th scope="row" className="py-3 pr-step-2 font-normal">
        <span className="block font-ui text-button">{membro.usuario.nome}</span>
        <span className="block font-ui text-caption text-content-muted">{membro.papeis.join(", ") || "—"}</span>
      </th>
      <td className="py-3 pr-step-2">
        {membro.projetos.length === 0 ? (
          <span className="font-ui text-caption text-content-muted">Disponível</span>
        ) : (
          <ul className="flex flex-col gap-1">
            {membro.projetos.map((p) => (
              <li key={p.identificador} className="font-ui text-caption">
                <span className="text-content-default">{p.nome}</span>{" "}
                <span className="text-content-muted">
                  ({p.sprint}: {p.pontos} pts, {p.tarefas} tarefa{p.tarefas === 1 ? "" : "s"})
                </span>
              </li>
            ))}
            {multiplos && <li className="font-ui text-caption font-semibold">! Em {membro.projetos.length} projetos</li>}
          </ul>
        )}
      </td>
      <td className="py-3 pr-step-2">
        <div className="flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-raised" aria-hidden>
            <div className="h-full rounded-full bg-brand-primary" style={{ width: `${(membro.pontos / maior) * 100}%` }} />
          </div>
          <span className="w-12 text-right font-ui text-button">{membro.pontos}</span>
        </div>
      </td>
      <td className="py-3 text-right font-ui text-button">{membro.tarefas}</td>
    </tr>
  );
}
