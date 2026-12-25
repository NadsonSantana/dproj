import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { FallbackState } from "@/components/FallbackState";
import { FiltrosForm } from "@/components/lista/FiltrosForm";
import { ManterUltimaLista } from "@/components/lista/ManterUltimaLista";
import { TabelaTarefas } from "@/components/lista/TabelaTarefas";
import { Card } from "@/components/ui/Card";
import { carregarLista } from "@/services/coordinationLoaders";
import { tentar } from "@/services/resultado";
import { loginDaSessao } from "@/services/session";

export const metadata: Metadata = { title: "Lista de tarefas" };

export default function ListaPage({ searchParams }: PageProps<"/lista">) {
  return (
    <div className="flex flex-col gap-step-4">
      <header className="flex flex-col gap-step-1">
        <p className="font-ui text-label uppercase text-content-accent">Planejamento</p>
        <h1 className="font-display text-display">Lista</h1>
      </header>
      <Suspense fallback={<Card title="Carregando a lista…" />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Lista({ searchParams }: { searchParams: PageProps<"/lista">["searchParams"] }) {
  const login = await loginDaSessao();
  if (!login) redirect("/entrar");

  const params = await searchParams;
  const resultado = await tentar(() => carregarLista(login, params));
  const consulta = JSON.stringify(params);
  if (!resultado.ok) {
    return (
      <Moldura
        consulta={consulta}
        erro={<FallbackState erro={resultado.erro} />}
        indisponivel={resultado.erro.erro === "INDISPONIVEL"}
      />
    );
  }
  const dados = resultado.dados;
  if (!dados) return <Card title="Nenhum projeto ativo">Você ainda não é membro de nenhum projeto ativo.</Card>;

  const { projeto, filtros, tarefas } = dados;
  const filtrado = filtros.sprint !== null || filtros.responsavel !== null || filtros.status !== null;

  const lista = (
    <>
      <FiltrosForm
        key={`${projeto.identificador}|${filtros.sprint}|${filtros.responsavel}|${filtros.status}`}
        projetos={dados.projetos}
        projeto={projeto}
        sprints={dados.sprints}
        membros={dados.membros}
        status={dados.status}
        filtros={filtros}
      />

      <p className="font-ui text-caption text-content-muted">
        {tarefas.length} {tarefas.length === 1 ? "tarefa" : "tarefas"}
      </p>

      <TabelaTarefas
        tarefas={tarefas}
        projeto={projeto.nome}
        sprints={dados.sprints}
        membros={dados.membros}
        opcoesStack={dados.opcoesStack}
        podeEditar={dados.podeEditar}
        podeExcluir={dados.podeExcluir}
        vazio={
          filtrado ? (
            <Card title="Nenhuma tarefa corresponde aos filtros.">
              <Link
                href={{ pathname: "/lista", query: { projeto: projeto.identificador } }}
                className="self-start rounded-control font-ui text-button text-content-accent underline"
              >
                Limpar filtros
              </Link>
            </Card>
          ) : (
            <Card title="Este projeto ainda não tem tarefas." />
          )
        }
      />
    </>
  );

  return <Moldura consulta={consulta} lista={lista} />;
}

/** Mesma estrutura no sucesso e na falha, para o cliente poder manter a última lista. */
function Moldura({
  consulta,
  lista = null,
  erro = null,
  indisponivel = false,
}: {
  consulta: string;
  lista?: ReactNode;
  erro?: ReactNode;
  indisponivel?: boolean;
}) {
  return (
    <div className="flex flex-col gap-step-3">
      <ManterUltimaLista consulta={consulta} lista={lista} erro={erro} indisponivel={indisponivel} />
    </div>
  );
}
