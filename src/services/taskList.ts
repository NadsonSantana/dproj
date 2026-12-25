// Regras da lista de tarefas como funções puras (interpretação dos filtros e montagem das
// linhas). Sem I/O: o loader carregarLista busca os dados e chama estas funções.
import { paraCard, type CardTarefa } from "./coordination";
import type { Issue, Membership } from "./redmineSchemas";

/** Valor do filtro de Sprint que seleciona as tarefas sem Sprint. */
export const SEM_SPRINT = "sem";

/** Filtros como chegam da URL (searchParams). */
export interface FiltrosListaEntrada {
  projeto?: string | string[];
  sprint?: string | string[];
  responsavel?: string | string[];
  status?: string | string[];
}

/** Filtros já validados; null = sem filtro. */
export interface FiltrosLista {
  sprint: number | typeof SEM_SPRINT | null;
  responsavel: number | null;
  status: number | null;
}

export interface TarefaLista extends CardTarefa {
  sprint: { id: number; nome: string } | null;
}

/** O id pedido, se for um dos ids conhecidos; repetidos (lista) e desconhecidos viram null. */
function idConhecido(valor: string | string[] | undefined, conhecidos: { id: number }[]): number | null {
  return conhecidos.find((c) => String(c.id) === valor)?.id ?? null;
}

export function interpretarFiltros(
  entrada: FiltrosListaEntrada,
  opcoes: { sprints: { id: number }[]; membros: { id: number }[]; status: { id: number }[] },
): FiltrosLista {
  return {
    sprint: entrada.sprint === SEM_SPRINT ? SEM_SPRINT : idConhecido(entrada.sprint, opcoes.sprints),
    responsavel: idConhecido(entrada.responsavel, opcoes.membros),
    status: idConhecido(entrada.status, opcoes.status),
  };
}

/** Pessoas membros do projeto, sem grupos e sem quem só tem o papel de bot, por nome. */
export function membrosAtribuiveis(memberships: Membership[], papelBot: string): { id: number; nome: string }[] {
  return memberships
    .flatMap((m) =>
      m.user && !m.roles.every((r) => r.name === papelBot) ? [{ id: m.user.id, nome: m.user.name }] : [],
    )
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

export function paraTarefaLista(issue: Issue, fechados: ReadonlySet<number>, hoje: string): TarefaLista {
  const sprint = issue.fixed_version;
  return { ...paraCard(issue, fechados, hoje), sprint: sprint ? { id: sprint.id, nome: sprint.name } : null };
}
