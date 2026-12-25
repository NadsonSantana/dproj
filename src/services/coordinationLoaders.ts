// Busca no Redmine (em nome do usuário da sessão) e monta as visões da coordenação.
import "server-only";

import {
  CAMPOS,
  TRACKER_BUG,
  avaliarSaude,
  calcularAlocacao,
  colunasKanban,
  hojeEmSalvador,
  paraCard,
  sprintAtual,
  type AlocacaoMembro,
  type CardTarefa,
  type ColunaKanban,
  type SaudeProjeto,
  type SprintDoProjeto,
} from "./coordination";
import { permissoesDosPapeis } from "./permissions";
import { getRedmineClient } from "./redmineClient";
import { getWorkflowMetadata } from "./redmineMetadata";
import type { Issue, IssueStatus, Membership, Project, Version } from "./redmineSchemas";
import {
  SEM_SPRINT,
  interpretarFiltros,
  membrosAtribuiveis,
  paraTarefaLista,
  type FiltrosLista,
  type FiltrosListaEntrada,
  type TarefaLista,
} from "./taskList";

const PROJETO_ATIVO = 1;
const PAPEL_BOT = "Integração (bot)";

async function contexto(login: string) {
  const client = getRedmineClient();
  const [metadata, projetos, meus] = await Promise.all([
    getWorkflowMetadata(),
    client.listProjects({ asUser: login }),
    client.getMyMemberships({ asUser: login }),
  ]);
  const fechados = new Set(metadata.statuses.filter((s) => s.is_closed).map((s) => s.id));
  return {
    client,
    metadata,
    fechados,
    /** Ids dos papéis do usuário por projeto. */
    papeis: meus,
    hoje: hojeEmSalvador(),
    projetos: projetos.filter((p) => p.status === PROJETO_ATIVO && meus.has(p.id)),
    // Consultas por Sprint ou projeto podem trazer tarefas de outros projetos (versões
    // compartilhadas, subprojetos): ficam só as dos projetos do usuário.
    participa: (issue: Issue) => meus.has(issue.project.id),
  };
}

/** Sprint atual de cada projeto (uma leitura de versões por projeto, em paralelo). */
async function sprintsAtuais(client: ReturnType<typeof getRedmineClient>, projetos: Project[], login: string) {
  return Promise.all(
    projetos.map(async (projeto) => ({
      projeto,
      sprint: sprintAtual(await client.listVersions(projeto.id, { asUser: login })),
    })),
  );
}

/** Tarefas de várias Sprints numa só consulta (fixed_version_id=a|b|c), agrupadas por Sprint. */
async function tarefasPorSprint(
  client: ReturnType<typeof getRedmineClient>,
  sprints: Version[],
  statusId: "open" | "*",
  login: string,
  participa: (issue: Issue) => boolean,
): Promise<Map<number, Issue[]>> {
  const porSprint = new Map<number, Issue[]>(sprints.map((s) => [s.id, []]));
  if (sprints.length === 0) return porSprint;
  const issues = await client.listIssues({ versionId: sprints.map((s) => s.id), statusId }, { asUser: login });
  for (const issue of issues.filter(participa)) {
    if (issue.fixed_version) porSprint.get(issue.fixed_version.id)?.push(issue);
  }
  return porSprint;
}

// Leituras agrupadas: 1 (projetos) + N (versões) + 2 (tarefas das Sprints e bugs abertos),
// em vez de 3 por projeto. O Redmine processa poucas requisições ao mesmo tempo.
export async function carregarPortfolio(login: string): Promise<SaudeProjeto[]> {
  const { client, metadata, fechados, hoje, projetos, participa } = await contexto(login);
  const bug = metadata.trackers.find((t) => t.name === TRACKER_BUG);

  const [atuais, bugs] = await Promise.all([
    sprintsAtuais(client, projetos, login),
    bug ? client.listIssues({ trackerId: bug.id, statusId: "open" }, { asUser: login }) : Promise.resolve([]),
  ]);
  const tarefas = await tarefasPorSprint(
    client,
    atuais.flatMap((a) => (a.sprint ? [a.sprint] : [])),
    "*",
    login,
    participa,
  );

  return atuais
    .map(({ projeto, sprint }) => {
      const cards = (sprint ? (tarefas.get(sprint.id) ?? []) : []).map((i) => paraCard(i, fechados, hoje));
      const bugsAbertos = bugs.filter((b) => b.project.id === projeto.id).length;
      return avaliarSaude(projeto, sprint, cards, bugsAbertos, hoje);
    })
    .sort((a, b) => a.projeto.nome.localeCompare(b.projeto.nome));
}

export interface KanbanDados {
  projetos: { identificador: string; nome: string }[];
  projeto: { identificador: string; nome: string };
  sprints: Pick<Version, "id" | "name" | "status" | "due_date">[];
  sprint: Pick<Version, "id" | "name" | "status" | "due_date"> | null;
  colunas: ColunaKanban[];
  cards: CardTarefa[];
}

/** Kanban de um projeto; sem projeto/Sprint informados, usa o primeiro projeto e a Sprint atual. */
export async function carregarKanban(
  login: string,
  identificador?: string,
  sprintId?: number,
): Promise<KanbanDados | null> {
  const { client, metadata, fechados, hoje, projetos, participa } = await contexto(login);
  const ordenados = [...projetos].sort((a, b) => a.name.localeCompare(b.name));
  const projeto = ordenados.find((p) => p.identifier === identificador) ?? ordenados[0];
  if (!projeto) return null;

  const versoes = await client.listVersions(projeto.id, { asUser: login });
  const sprint = versoes.find((v) => v.id === sprintId) ?? sprintAtual(versoes);
  const issues = sprint
    ? await client.listIssues({ projectId: projeto.id, versionId: sprint.id, statusId: "*" }, { asUser: login })
    : [];
  const cards = issues.filter(participa).map((i) => paraCard(i, fechados, hoje));
  const resumo = (v: Version) => ({ id: v.id, name: v.name, status: v.status, due_date: v.due_date });

  return {
    projetos: ordenados.map((p) => ({ identificador: p.identifier, nome: p.name })),
    projeto: { identificador: projeto.identifier, nome: projeto.name },
    sprints: versoes.map(resumo),
    sprint: sprint ? resumo(sprint) : null,
    colunas: colunasKanban(metadata.statuses, cards),
    cards,
  };
}

export async function carregarAlocacao(login: string): Promise<{ membros: AlocacaoMembro[]; sprints: number }> {
  const { client, fechados, hoje, projetos, participa } = await contexto(login);

  const [atuais, membrosPorProjeto] = await Promise.all([
    sprintsAtuais(client, projetos, login),
    Promise.all(projetos.map((p) => client.listMemberships(p.id, { asUser: login }))),
  ]);
  const tarefas = await tarefasPorSprint(
    client,
    atuais.flatMap((a) => (a.sprint ? [a.sprint] : [])),
    "open",
    login,
    participa,
  );

  const sprints: SprintDoProjeto[] = atuais.flatMap(({ projeto, sprint }) =>
    sprint ? [{ projeto, sprint, cards: (tarefas.get(sprint.id) ?? []).map((i) => paraCard(i, fechados, hoje)) }] : [],
  );
  const membros: Membership[] = membrosPorProjeto
    .flat()
    .filter((m) => !m.roles.every((r) => r.name === PAPEL_BOT));
  return { membros: calcularAlocacao(sprints, membros), sprints: sprints.length };
}

export interface ListaDados {
  projetos: { identificador: string; nome: string }[];
  projeto: { identificador: string; nome: string };
  sprints: Pick<Version, "id" | "name" | "status" | "due_date">[];
  membros: { id: number; nome: string }[];
  status: IssueStatus[];
  /** Filtros de fato aplicados (os inválidos ficam null). */
  filtros: FiltrosLista;
  tarefas: TarefaLista[];
  /** O usuário tem a permissão edit_issues no projeto. */
  podeEditar: boolean;
  /** O usuário tem a permissão delete_issues no projeto. */
  podeExcluir: boolean;
  /** Valores aceitos pelo campo Stack. */
  opcoesStack: string[];
}

/**
 * Lista de tarefas de um projeto, com e sem Sprint. Só consulta projetos dos quais o usuário é membro: sem
 * identificador, ou com um desconhecido, usa o primeiro. Devolve null se não houver projeto.
 */
export async function carregarLista(login: string, entrada: FiltrosListaEntrada = {}): Promise<ListaDados | null> {
  const { client, metadata, fechados, hoje, projetos, participa, papeis } = await contexto(login);
  const ordenados = [...projetos].sort((a, b) => a.name.localeCompare(b.name));
  const projeto = ordenados.find((p) => p.identifier === entrada.projeto) ?? ordenados[0];
  if (!projeto) return null;

  const [versoes, memberships, permissoes] = await Promise.all([
    client.listVersions(projeto.id, { asUser: login }),
    client.listMemberships(projeto.id, { asUser: login }),
    permissoesDosPapeis(client, papeis.get(projeto.id) ?? []),
  ]);
  const stack = metadata.customFields.find((f) => f.name === CAMPOS.stack && f.customized_type === "issue");
  const membros = membrosAtribuiveis(memberships, PAPEL_BOT);
  const filtros = interpretarFiltros(entrada, { sprints: versoes, membros, status: metadata.statuses });
  const issues = await client.listIssues(
    {
      projectId: projeto.id,
      versionId: filtros.sprint === SEM_SPRINT ? "!*" : (filtros.sprint ?? undefined),
      assignedToId: filtros.responsavel ?? undefined,
      statusId: filtros.status ?? "*",
    },
    { asUser: login },
  );

  return {
    projetos: ordenados.map((p) => ({ identificador: p.identifier, nome: p.name })),
    projeto: { identificador: projeto.identifier, nome: projeto.name },
    sprints: versoes.map((v) => ({ id: v.id, name: v.name, status: v.status, due_date: v.due_date })),
    membros,
    status: metadata.statuses,
    filtros,
    tarefas: issues.filter(participa).map((i) => paraTarefaLista(i, fechados, hoje)),
    podeEditar: permissoes.has("edit_issues"),
    podeExcluir: permissoes.has("delete_issues"),
    opcoesStack: stack?.possible_values?.map((v) => v.value) ?? [],
  };
}
