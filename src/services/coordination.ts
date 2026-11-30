// Regras da coordenação (portfólio, Kanban e alocação) como funções puras sobre os dados do
// Redmine. Sem I/O: os loaders em coordinationLoaders.ts buscam os dados e chamam estas funções.
import type { CustomFieldValue, Issue, IssueStatus, Membership, Project, Version } from "./redmineSchemas";

export const CAMPOS = {
  storyPoints: "Story Points",
  stack: "Stack",
  figma: "Link Figma",
  swagger: "Link Swagger/API",
  mergeRequest: "Link Merge Request GitLab",
  cliente: "Cliente",
} as const;

export const STATUS_QA = "Em QA (DPROJ)";
export const STATUS_AGUARDANDO_MERGE = "Aguardando Merge (PM)";
export const TRACKER_BUG = "Bug / Reprovação QA";

/** Data de hoje no fuso da UFBA, no formato do Redmine (AAAA-MM-DD). */
export function hojeEmSalvador(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(agora);
}

/** Dias de `de` até `ate` (datas AAAA-MM-DD); negativo quando `ate` já passou. */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
}

function valorCampo(campos: CustomFieldValue[] | undefined, nome: string): string | string[] | null {
  return campos?.find((c) => c.name === nome)?.value ?? null;
}

function texto(valor: string | string[] | null): string | null {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return v ? v : null;
}

export interface CardTarefa {
  id: number;
  assunto: string;
  tipo: string;
  bug: boolean;
  statusId: number;
  status: string;
  fechada: boolean;
  responsavel: { id: number; nome: string } | null;
  storyPoints: number | null;
  stack: string[];
  linkFigma: string | null;
  linkMergeRequest: string | null;
  prazo: string | null;
  atrasada: boolean;
}

export function paraCard(issue: Issue, fechados: ReadonlySet<number>, hoje: string): CardTarefa {
  const pontos = Number.parseInt(texto(valorCampo(issue.custom_fields, CAMPOS.storyPoints)) ?? "", 10);
  const stack = valorCampo(issue.custom_fields, CAMPOS.stack);
  const fechada = issue.status.is_closed ?? fechados.has(issue.status.id);
  const prazo = issue.due_date ?? null;
  return {
    id: issue.id,
    assunto: issue.subject,
    tipo: issue.tracker.name,
    bug: issue.tracker.name === TRACKER_BUG,
    statusId: issue.status.id,
    status: issue.status.name,
    fechada,
    responsavel: issue.assigned_to ? { id: issue.assigned_to.id, nome: issue.assigned_to.name } : null,
    storyPoints: Number.isNaN(pontos) ? null : pontos,
    stack: Array.isArray(stack) ? stack : stack ? [stack] : [],
    linkFigma: texto(valorCampo(issue.custom_fields, CAMPOS.figma)),
    linkMergeRequest: texto(valorCampo(issue.custom_fields, CAMPOS.mergeRequest)),
    prazo,
    atrasada: !fechada && prazo !== null && prazo < hoje,
  };
}

/**
 * Sprint atual: a versão aberta com o prazo mais antigo. Uma Sprint vencida que não foi fechada
 * continua sendo a atual (e o painel a marca como atrasada).
 */
export function sprintAtual(versoes: Version[]): Version | null {
  const abertas = versoes.filter((v) => v.status === "open");
  abertas.sort((a, b) => (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31"));
  return abertas[0] ?? null;
}

export type Situacao = "em-dia" | "atencao" | "atrasado" | "sem-sprint";

export interface SaudeProjeto {
  projeto: { id: number; identificador: string; nome: string; cliente: string | null };
  sprint: { id: number; nome: string; fim: string | null; diasRestantes: number | null } | null;
  pontos: { total: number; concluidos: number };
  tarefas: { total: number; concluidas: number; emQa: number; aguardandoMerge: number; atrasadas: number };
  bugsAbertos: number;
  /** Percentual concluído por Story Points (ou por quantidade de tarefas, se não houver pontos). */
  progresso: number;
  situacao: Situacao;
  motivos: string[];
}

export function avaliarSaude(
  projeto: Project,
  sprint: Version | null,
  cards: CardTarefa[],
  bugsAbertos: number,
  hoje: string,
): SaudeProjeto {
  const pontosTotal = cards.reduce((s, c) => s + (c.storyPoints ?? 0), 0);
  const pontosConcluidos = cards.filter((c) => c.fechada).reduce((s, c) => s + (c.storyPoints ?? 0), 0);
  const concluidas = cards.filter((c) => c.fechada).length;
  const progresso =
    pontosTotal > 0
      ? Math.round((pontosConcluidos / pontosTotal) * 100)
      : cards.length > 0
        ? Math.round((concluidas / cards.length) * 100)
        : 0;
  const atrasadas = cards.filter((c) => c.atrasada).length;
  const abertas = cards.length - concluidas;
  const fim = sprint?.due_date ?? null;
  const diasRestantes = fim ? diasEntre(hoje, fim) : null;

  const motivos: string[] = [];
  let situacao: Situacao = "em-dia";
  if (!sprint) {
    situacao = "sem-sprint";
    motivos.push("Nenhuma Sprint aberta");
  } else {
    if (diasRestantes !== null && diasRestantes < 0 && abertas > 0) {
      situacao = "atrasado";
      motivos.push(`Sprint venceu há ${-diasRestantes} dia(s) com ${abertas} tarefa(s) aberta(s)`);
    }
    if (atrasadas > 0) motivos.push(`${atrasadas} tarefa(s) com prazo vencido`);
    if (bugsAbertos >= 2) motivos.push(`${bugsAbertos} bugs abertos`);
    if (diasRestantes !== null && diasRestantes >= 0 && diasRestantes <= 2 && progresso < 70) {
      motivos.push(`${progresso}% concluído a ${diasRestantes} dia(s) do fim`);
    }
    if (situacao === "em-dia" && motivos.length > 0) situacao = "atencao";
  }

  return {
    projeto: {
      id: projeto.id,
      identificador: projeto.identifier,
      nome: projeto.name,
      cliente: texto(valorCampo(projeto.custom_fields, CAMPOS.cliente)),
    },
    sprint: sprint ? { id: sprint.id, nome: sprint.name, fim, diasRestantes } : null,
    pontos: { total: pontosTotal, concluidos: pontosConcluidos },
    tarefas: {
      total: cards.length,
      concluidas,
      emQa: cards.filter((c) => c.status === STATUS_QA).length,
      aguardandoMerge: cards.filter((c) => c.status === STATUS_AGUARDANDO_MERGE).length,
      atrasadas,
    },
    bugsAbertos,
    progresso,
    situacao,
    motivos,
  };
}

export interface ColunaKanban {
  id: number;
  nome: string;
  fechada: boolean;
}

/**
 * Colunas do Kanban na ordem da esteira (ordem dos status no Redmine). Status fechados que não
 * são o destino normal (ex.: Cancelado) só aparecem quando há cards neles.
 */
export function colunasKanban(statuses: IssueStatus[], cards: CardTarefa[]): ColunaKanban[] {
  const ocupados = new Set(cards.map((c) => c.statusId));
  const destinoFechado = statuses.find((s) => s.is_closed)?.id;
  return statuses
    .filter((s) => !s.is_closed || s.id === destinoFechado || ocupados.has(s.id))
    .map((s) => ({ id: s.id, nome: s.name, fechada: s.is_closed }));
}

export interface AlocacaoMembro {
  usuario: { id: number; nome: string };
  papeis: string[];
  projetos: { identificador: string; nome: string; sprint: string; pontos: number; tarefas: number }[];
  pontos: number;
  tarefas: number;
}

export interface SprintDoProjeto {
  projeto: Project;
  sprint: Version;
  cards: CardTarefa[];
}

/** Story Points e tarefas abertas por membro nas Sprints atuais; inclui membros sem tarefas. */
export function calcularAlocacao(sprints: SprintDoProjeto[], membros: Membership[]): AlocacaoMembro[] {
  const porUsuario = new Map<number, AlocacaoMembro>();
  const garantir = (id: number, nome: string) => {
    let m = porUsuario.get(id);
    if (!m) {
      m = { usuario: { id, nome }, papeis: [], projetos: [], pontos: 0, tarefas: 0 };
      porUsuario.set(id, m);
    }
    return m;
  };

  for (const membro of membros) {
    if (!membro.user) continue;
    const m = garantir(membro.user.id, membro.user.name);
    for (const papel of membro.roles) if (!m.papeis.includes(papel.name)) m.papeis.push(papel.name);
  }

  for (const { projeto, sprint, cards } of sprints) {
    for (const card of cards) {
      if (card.fechada || !card.responsavel) continue;
      const m = garantir(card.responsavel.id, card.responsavel.nome);
      let p = m.projetos.find((x) => x.identificador === projeto.identifier);
      if (!p) {
        p = { identificador: projeto.identifier, nome: projeto.name, sprint: sprint.name, pontos: 0, tarefas: 0 };
        m.projetos.push(p);
      }
      p.pontos += card.storyPoints ?? 0;
      p.tarefas += 1;
      m.pontos += card.storyPoints ?? 0;
      m.tarefas += 1;
    }
  }

  return [...porUsuario.values()].sort((a, b) => b.pontos - a.pontos || a.usuario.nome.localeCompare(b.usuario.nome));
}
