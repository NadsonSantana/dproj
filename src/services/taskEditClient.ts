// Lado do navegador da edição na linha: conversão dos valores digitados, aplicação otimista sobre a
// tarefa e a chamada a PATCH /api/issues/[id]. Sem React; a resposta da rede é validada com zod.
import { z } from "zod";

import type { EdicaoTarefa } from "./taskEdit";
import type { TarefaLista } from "./taskList";

export const SEM_CONEXAO = "Sem resposta do servidor. Verifique a conexão.";
const RECARREGUE = "Recarregue a página para confirmar o valor.";
const FALHA = "Não foi possível salvar.";

export type CampoEditavel = "assunto" | "responsavel" | "sprint" | "prazo" | "storyPoints" | "stack";

type Referencia = { id: number; nome: string };

/** Novo valor de um único campo; null (ou lista vazia na Stack) limpa. */
export type Alteracao =
  | { campo: "assunto"; valor: string }
  | { campo: "responsavel"; valor: Referencia | null }
  | { campo: "sprint"; valor: Referencia | null }
  | { campo: "prazo"; valor: string | null }
  | { campo: "storyPoints"; valor: number | null }
  | { campo: "stack"; valor: string[] };

export function extrair(tarefa: TarefaLista, campo: CampoEditavel): Alteracao {
  switch (campo) {
    case "assunto":
      return { campo, valor: tarefa.assunto };
    case "responsavel":
      return { campo, valor: tarefa.responsavel };
    case "sprint":
      return { campo, valor: tarefa.sprint };
    case "prazo":
      return { campo, valor: tarefa.prazo };
    case "storyPoints":
      return { campo, valor: tarefa.storyPoints };
    case "stack":
      return { campo, valor: tarefa.stack };
  }
}

/** Troca só o campo alterado; os demais (inclusive outros ainda em andamento) ficam como estão. */
export function aplicar(tarefa: TarefaLista, alteracao: Alteracao, hoje: string): TarefaLista {
  switch (alteracao.campo) {
    case "assunto":
      return { ...tarefa, assunto: alteracao.valor };
    case "responsavel":
      return { ...tarefa, responsavel: alteracao.valor };
    case "sprint":
      return { ...tarefa, sprint: alteracao.valor };
    case "prazo": {
      const prazo = alteracao.valor;
      return { ...tarefa, prazo, atrasada: !tarefa.fechada && prazo !== null && prazo < hoje };
    }
    case "storyPoints":
      return { ...tarefa, storyPoints: alteracao.valor };
    case "stack":
      return { ...tarefa, stack: alteracao.valor };
  }
}

export function mesmoValor(a: Alteracao, b: Alteracao): boolean {
  if (a.campo !== b.campo) return false;
  if (a.campo === "responsavel" || a.campo === "sprint") {
    return a.valor?.id === (b.valor as Referencia | null)?.id;
  }
  if (a.campo === "stack") {
    const outra = b.valor as string[];
    return a.valor.length === outra.length && a.valor.every((v) => outra.includes(v));
  }
  return a.valor === b.valor;
}

/** Valor atual no formato dos controles do formulário. */
export function rascunhoDe(alteracao: Alteracao): string | string[] {
  switch (alteracao.campo) {
    case "responsavel":
    case "sprint":
      return alteracao.valor ? String(alteracao.valor.id) : "";
    case "stack":
      return alteracao.valor;
    default:
      return alteracao.valor === null ? "" : String(alteracao.valor);
  }
}

/**
 * Converte o que está nos controles em uma alteração, ou explica por que não dá.
 * `incompleto` é o validity.badInput do navegador: data ou número pela metade chegam como "",
 * e não podem ser confundidos com um pedido para limpar.
 */
export function interpretarRascunho(
  campo: CampoEditavel,
  rascunho: string | string[],
  opcoes: Referencia[] = [],
  incompleto = false,
): { alteracao: Alteracao } | { erro: string } {
  if (campo === "stack") {
    return { alteracao: { campo, valor: Array.isArray(rascunho) ? rascunho : [] } };
  }
  const texto = typeof rascunho === "string" ? rascunho : "";

  switch (campo) {
    case "assunto": {
      const valor = texto.trim();
      if (!valor) return { erro: "Informe o título." };
      if (valor.length > 255) return { erro: "O título aceita até 255 caracteres." };
      if (/\p{Cc}/u.test(valor)) return { erro: "O título não aceita tabulação nem quebra de linha." };
      return { alteracao: { campo, valor } };
    }
    case "responsavel":
    case "sprint": {
      if (!texto) return { alteracao: { campo, valor: null } };
      const opcao = opcoes.find((o) => String(o.id) === texto);
      if (!opcao) return { erro: "Escolha uma das opções." };
      return { alteracao: { campo, valor: { id: opcao.id, nome: opcao.nome } } };
    }
    case "prazo":
      if (incompleto) return { erro: "Informe uma data completa." };
      return { alteracao: { campo, valor: texto || null } };
    case "storyPoints":
      if (incompleto || (texto && !(/^\d+$/.test(texto) && Number(texto) <= 1000))) {
        return { erro: "Informe um número inteiro de 0 a 1000." };
      }
      return { alteracao: { campo, valor: texto ? Number(texto) : null } };
  }
}

/** Corpo do PATCH: exatamente uma chave. */
export function corpoDaAlteracao(alteracao: Alteracao): EdicaoTarefa {
  switch (alteracao.campo) {
    case "assunto":
      return { assunto: alteracao.valor };
    case "responsavel":
      return { responsavelId: alteracao.valor?.id ?? null };
    case "sprint":
      return { sprintId: alteracao.valor?.id ?? null };
    case "prazo":
      return { prazo: alteracao.valor };
    case "storyPoints":
      return { storyPoints: alteracao.valor };
    case "stack":
      return { stack: alteracao.valor.length > 0 ? alteracao.valor : null };
  }
}

const referenciaSchema = z.object({ id: z.number(), nome: z.string() }).nullable();

const respostaSchema = z.object({
  tarefa: z.object({
    id: z.number(),
    assunto: z.string(),
    tipo: z.string(),
    bug: z.boolean(),
    statusId: z.number(),
    status: z.string(),
    fechada: z.boolean(),
    responsavel: referenciaSchema,
    sprint: referenciaSchema,
    storyPoints: z.number().nullable(),
    stack: z.array(z.string()),
    linkFigma: z.string().nullable(),
    linkMergeRequest: z.string().nullable(),
    prazo: z.string().nullable(),
    atrasada: z.boolean(),
  }),
});

const erroSchema = z.object({
  mensagem: z.string(),
  detalhes: z.object({ erros: z.array(z.string()).optional() }).optional(),
});

export type ResultadoEdicao = { ok: true; tarefa: TarefaLista } | { ok: false; mensagem: string };

/** Nunca lança: falha de rede e resposta ilegível viram mensagem. */
export async function salvarAlteracao(issueId: number, alteracao: Alteracao): Promise<ResultadoEdicao> {
  try {
    const res = await fetch(`/api/issues/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpoDaAlteracao(alteracao)),
    });
    const json: unknown = await res.json().catch(() => null);

    if (res.ok) {
      const corpo = respostaSchema.safeParse(json);
      // Sem a tarefa relida não há valor confirmado para exibir.
      return corpo.success
        ? { ok: true, tarefa: corpo.data.tarefa }
        : { ok: false, mensagem: `Resposta inesperada do servidor. ${RECARREGUE}` };
    }

    const erro = erroSchema.safeParse(json);
    if (!erro.success) return { ok: false, mensagem: FALHA };
    const motivos = erro.data.detalhes?.erros;
    const mensagem = motivos?.length ? motivos.join("; ") : erro.data.mensagem;
    // 503 pode ocorrer na releitura, depois de o Redmine já ter gravado (ADR-010).
    return { ok: false, mensagem: res.status === 503 ? `${mensagem} ${RECARREGUE}` : mensagem };
  } catch {
    // A resposta se perdeu: o Redmine pode ou não ter gravado.
    return { ok: false, mensagem: `${SEM_CONEXAO} ${RECARREGUE}` };
  }
}

export type ResultadoExclusao = { ok: true } | { ok: false; mensagem: string };

/** Nunca lança. A linha só sai da lista com a confirmação do servidor. */
export async function excluirNoServidor(issueId: number): Promise<ResultadoExclusao> {
  try {
    const res = await fetch(`/api/issues/${issueId}`, { method: "DELETE" });
    if (res.ok) return { ok: true };
    const erro = erroSchema.safeParse(await res.json().catch(() => null));
    if (!erro.success) return { ok: false, mensagem: FALHA };
    // 503 pode chegar depois de o Redmine já ter excluído.
    return { ok: false, mensagem: res.status === 503 ? `${erro.data.mensagem} ${RECARREGUE}` : erro.data.mensagem };
  } catch {
    return { ok: false, mensagem: `${SEM_CONEXAO} ${RECARREGUE}` };
  }
}
