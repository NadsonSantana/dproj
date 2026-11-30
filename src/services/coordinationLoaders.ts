// Busca no Redmine (em nome do usuário da sessão) e monta as visões da coordenação.
import "server-only";

import {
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
import { getRedmineClient } from "./redmineClient";
import { getWorkflowMetadata } from "./redmineMetadata";
import type { Issue, Membership, Project, Version } from "./redmineSchemas";

const PROJETO_ATIVO = 1;
const PAPEL_BOT = "Integração (bot)";

async function contexto(login: string) {
  const client = getRedmineClient();
  const [metadata, projetos] = await Promise.all([
    getWorkflowMetadata(),
    client.listProjects({ asUser: login }),
  ]);
  const fechados = new Set(metadata.statuses.filter((s) => s.is_closed).map((s) => s.id));
  return {
    client,
    metadata,
    fechados,
    hoje: hojeEmSalvador(),
    projetos: projetos.filter((p) => p.status === PROJETO_ATIVO),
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
): Promise<Map<number, Issue[]>> {
  const porSprint = new Map<number, Issue[]>(sprints.map((s) => [s.id, []]));
  if (sprints.length === 0) return porSprint;
  const issues = await client.listIssues({ versionId: sprints.map((s) => s.id), statusId }, { asUser: login });
  for (const issue of issues) {
    if (issue.fixed_version) porSprint.get(issue.fixed_version.id)?.push(issue);
  }
  return porSprint;
}

// Leituras agrupadas: 1 (projetos) + N (versões) + 2 (tarefas das Sprints e bugs abertos),
// em vez de 3 por projeto. O Redmine processa poucas requisições ao mesmo tempo.
export async function carregarPortfolio(login: string): Promise<SaudeProjeto[]> {
  const { client, metadata, fechados, hoje, projetos } = await contexto(login);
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
  const { client, metadata, fechados, hoje, projetos } = await contexto(login);
  const ordenados = [...projetos].sort((a, b) => a.name.localeCompare(b.name));
  const projeto = ordenados.find((p) => p.identifier === identificador) ?? ordenados[0];
  if (!projeto) return null;

  const versoes = await client.listVersions(projeto.id, { asUser: login });
  const sprint = versoes.find((v) => v.id === sprintId) ?? sprintAtual(versoes);
  const issues = sprint
    ? await client.listIssues({ projectId: projeto.id, versionId: sprint.id, statusId: "*" }, { asUser: login })
    : [];
  const cards = issues.map((i) => paraCard(i, fechados, hoje));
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
  const { client, fechados, hoje, projetos } = await contexto(login);

  const [atuais, membrosPorProjeto] = await Promise.all([
    sprintsAtuais(client, projetos, login),
    Promise.all(projetos.map((p) => client.listMemberships(p.id, { asUser: login }))),
  ]);
  const tarefas = await tarefasPorSprint(
    client,
    atuais.flatMap((a) => (a.sprint ? [a.sprint] : [])),
    "open",
    login,
  );

  const sprints: SprintDoProjeto[] = atuais.flatMap(({ projeto, sprint }) =>
    sprint ? [{ projeto, sprint, cards: (tarefas.get(sprint.id) ?? []).map((i) => paraCard(i, fechados, hoje)) }] : [],
  );
  const membros: Membership[] = membrosPorProjeto
    .flat()
    .filter((m) => !m.roles.every((r) => r.name === PAPEL_BOT));
  return { membros: calcularAlocacao(sprints, membros), sprints: sprints.length };
}
