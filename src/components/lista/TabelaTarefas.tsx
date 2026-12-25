"use client";

import type { ReactNode } from "react";

import { dataCurta } from "@/components/datas";
import type { ListaDados } from "@/services/coordinationLoaders";
import { extrair, type CampoEditavel } from "@/services/taskEditClient";
import type { TarefaLista } from "@/services/taskList";

import { CelulaEditavel, type Opcao } from "./CelulaEditavel";
import { ExcluirTarefa } from "./ExcluirTarefa";
import { useEdicaoTarefas } from "./useEdicaoTarefas";

/** Valor ausente: traço na tela e texto para leitores de tela. */
function Vazio({ rotulo }: { rotulo: string }) {
  return (
    <span className="text-content-muted">
      <span aria-hidden>—</span>
      <span className="sr-only">{rotulo}</span>
    </span>
  );
}

const COLUNAS: { titulo: string; campo?: CampoEditavel; valor: (t: TarefaLista) => ReactNode }[] = [
  { titulo: "Tipo", valor: (t) => (t.bug ? <strong>! Bug</strong> : t.tipo) },
  { titulo: "Status", valor: (t) => t.status },
  { titulo: "Responsável", campo: "responsavel", valor: (t) => t.responsavel?.nome ?? <Vazio rotulo="Sem responsável" /> },
  { titulo: "Sprint", campo: "sprint", valor: (t) => t.sprint?.nome ?? <Vazio rotulo="Sem Sprint" /> },
  { titulo: "Story Points", campo: "storyPoints", valor: (t) => t.storyPoints ?? <Vazio rotulo="Sem Story Points" /> },
  {
    titulo: "Prazo",
    campo: "prazo",
    valor: (t) => {
      if (!t.prazo) return <Vazio rotulo="Sem prazo" />;
      return t.atrasada ? (
        <strong className="whitespace-nowrap">! Venceu {dataCurta(t.prazo)}</strong>
      ) : (
        dataCurta(t.prazo)
      );
    },
  },
  { titulo: "Stack", campo: "stack", valor: (t) => (t.stack.length > 0 ? t.stack.join(", ") : <Vazio rotulo="Sem stack" />) },
];

function Numero({ id }: { id: number }) {
  return <span className="block font-ui text-caption font-normal text-content-muted">#{id}</span>;
}

/** Responsável e Sprint: o destino atual continua listado mesmo que já não possa ser escolhido. */
function comAtual(opcoes: Opcao[], atual: { id: number; nome: string } | null, sufixo: string): Opcao[] {
  if (!atual || opcoes.some((o) => o.id === atual.id)) return opcoes;
  return [...opcoes, { id: atual.id, nome: `${atual.nome} (${sufixo})`, desabilitada: true }];
}

type Props = Pick<ListaDados, "sprints" | "membros" | "opcoesStack" | "podeEditar" | "podeExcluir"> & {
  tarefas: TarefaLista[];
  projeto: string;
  /** Exibido quando não há tarefas; o aviso da última gravação continua na tela. */
  vazio: ReactNode;
};

/** Tarefas em tabela a partir de md; no celular, um cartão por tarefa. */
export function TabelaTarefas({ tarefas: doServidor, projeto, sprints, membros, opcoesStack, podeEditar, podeExcluir, vazio }: Props) {
  const { tarefas, mensagem, salvar, excluir, excluindo, celula, salvandoTarefa, limparErro } =
    useEdicaoTarefas(doServidor);
  const abertas = sprints.filter((s) => s.status === "open").map((s) => ({ id: s.id, nome: s.name }));

  function editavel(t: TarefaLista, campo: CampoEditavel, rotulo: string, valor: ReactNode) {
    if (!podeEditar) return valor;
    return (
      <CelulaEditavel
        tarefaId={t.id}
        rotulo={rotulo}
        atual={extrair(t, campo)}
        estado={celula(t.id, campo)}
        opcoes={
          campo === "sprint"
            ? comAtual(abertas, t.sprint, "não está aberta")
            : campo === "responsavel"
              ? comAtual(membros, t.responsavel, "fora do projeto")
              : undefined
        }
        opcoesStack={opcoesStack}
        onAbrir={() => limparErro(t.id, campo)}
        onSalvar={(alteracao) => void salvar(t.id, rotulo, alteracao)}
      >
        {valor}
      </CelulaEditavel>
    );
  }

  const titulo = (t: TarefaLista) =>
    editavel(t, "assunto", "Título", <span className="font-ui font-medium">{t.assunto}</span>);

  const acaoExcluir = (t: TarefaLista) =>
    podeExcluir ? (
      <ExcluirTarefa id={t.id} assunto={t.assunto} excluindo={excluindo(t.id)} onConfirmar={() => void excluir(t.id)} />
    ) : null;

  return (
    <>
      <p
        role="status"
        aria-live="polite"
        className={
          mensagem
            ? `rounded-control px-step-2 py-3 font-ui text-caption ${
                mensagem.tipo === "erro"
                  ? "border-2 border-dashed border-line-error text-state-error"
                  : "border border-state-success text-state-success"
              }`
            : "sr-only"
        }
      >
        {mensagem ? `${mensagem.tipo === "erro" ? "!" : "✓"} ${mensagem.texto}` : ""}
      </p>

      {tarefas.length === 0 ? (
        vazio
      ) : (
        <>
          <div
            role="region"
            aria-label="Tabela de tarefas"
            tabIndex={0}
            className="relative hidden max-h-[70vh] overflow-auto rounded-card border border-line-subtle bg-surface-card md:block"
          >
            <table className="w-full min-w-[64rem] border-separate border-spacing-0 text-left">
              <caption className="sr-only">Tarefas do projeto {projeto}</caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 top-0 z-20 w-72 min-w-72 border-b border-r border-line-default bg-surface-raised px-3 py-2 font-ui text-caption"
                  >
                    Tarefa
                  </th>
                  {COLUNAS.map((c) => (
                    <th
                      key={c.titulo}
                      scope="col"
                      className="sticky top-0 z-10 whitespace-nowrap border-b border-line-default bg-surface-raised px-3 py-2 font-ui text-caption"
                    >
                      {c.titulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tarefas.map((t) => (
                  <tr key={t.id} aria-busy={salvandoTarefa(t.id)}>
                    <th
                      scope="row"
                      className="sticky left-0 w-72 min-w-72 max-w-72 break-words border-b border-r border-line-subtle bg-surface-card px-3 py-2 align-top"
                    >
                      <Numero id={t.id} />
                      {titulo(t)}
                      {acaoExcluir(t)}
                    </th>
                    {COLUNAS.map((c) => (
                      <td key={c.titulo} className="border-b border-line-subtle px-3 py-2 align-top">
                        {c.campo ? editavel(t, c.campo, c.titulo, c.valor(t)) : c.valor(t)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="flex flex-col gap-step-2 md:hidden">
            {tarefas.map((t) => (
              <li key={t.id} aria-busy={salvandoTarefa(t.id)}
                className="flex min-w-0 flex-col gap-step-2 rounded-card bg-surface-card p-step-2">
                <div className="break-words">
                  <h2 className="sr-only">Tarefa #{t.id}</h2>
                  <Numero id={t.id} />
                  {titulo(t)}
                  {acaoExcluir(t)}
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-step-2 gap-y-1">
                  {COLUNAS.map((c) => (
                    <div key={c.titulo} className="contents">
                      <dt className="font-ui text-caption text-content-muted">{c.titulo}</dt>
                      <dd className="break-words">{c.campo ? editavel(t, c.campo, c.titulo, c.valor(t)) : c.valor(t)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
