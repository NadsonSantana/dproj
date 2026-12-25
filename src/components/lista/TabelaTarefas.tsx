import type { ReactNode } from "react";

import { dataCurta } from "@/components/datas";
import type { TarefaLista } from "@/services/taskList";

/** Valor ausente: traço na tela e texto para leitores de tela. */
function Vazio({ rotulo }: { rotulo: string }) {
  return (
    <span className="text-content-muted">
      <span aria-hidden>—</span>
      <span className="sr-only">{rotulo}</span>
    </span>
  );
}

const COLUNAS: { titulo: string; valor: (t: TarefaLista) => ReactNode }[] = [
  { titulo: "Tipo", valor: (t) => (t.bug ? <strong>! Bug</strong> : t.tipo) },
  { titulo: "Status", valor: (t) => t.status },
  { titulo: "Responsável", valor: (t) => t.responsavel?.nome ?? <Vazio rotulo="Sem responsável" /> },
  { titulo: "Sprint", valor: (t) => t.sprint?.nome ?? <Vazio rotulo="Sem Sprint" /> },
  { titulo: "Story Points", valor: (t) => t.storyPoints ?? <Vazio rotulo="Sem Story Points" /> },
  {
    titulo: "Prazo",
    valor: (t) => {
      if (!t.prazo) return <Vazio rotulo="Sem prazo" />;
      return t.atrasada ? (
        <strong className="whitespace-nowrap">! Venceu {dataCurta(t.prazo)}</strong>
      ) : (
        dataCurta(t.prazo)
      );
    },
  },
  { titulo: "Stack", valor: (t) => (t.stack.length > 0 ? t.stack.join(", ") : <Vazio rotulo="Sem stack" />) },
];

function Titulo({ tarefa }: { tarefa: TarefaLista }) {
  return (
    <>
      <span className="block font-ui text-caption font-normal text-content-muted">#{tarefa.id}</span>
      <span className="font-ui font-medium">{tarefa.assunto}</span>
    </>
  );
}

/** Tarefas em tabela a partir de md; no celular, um cartão por tarefa. */
export function TabelaTarefas({ tarefas, projeto }: { tarefas: TarefaLista[]; projeto: string }) {
  return (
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
              <tr key={t.id}>
                <th
                  scope="row"
                  className="sticky left-0 w-72 min-w-72 max-w-72 break-words border-b border-r border-line-subtle bg-surface-card px-3 py-2 align-top"
                >
                  <Titulo tarefa={t} />
                </th>
                {COLUNAS.map((c) => (
                  <td key={c.titulo} className="border-b border-line-subtle px-3 py-2 align-top">
                    {c.valor(t)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-step-2 md:hidden">
        {tarefas.map((t) => (
          <li key={t.id} className="flex min-w-0 flex-col gap-step-2 rounded-card bg-surface-card p-step-2">
            <h2 className="break-words">
              <Titulo tarefa={t} />
            </h2>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-step-2 gap-y-1">
              {COLUNAS.map((c) => (
                <div key={c.titulo} className="contents">
                  <dt className="font-ui text-caption text-content-muted">{c.titulo}</dt>
                  <dd className="break-words">{c.valor(t)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
