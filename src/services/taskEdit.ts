// Edição de um atributo da tarefa em nome do usuário: valida a entrada, confere participação,
// permissão e destino, grava e devolve a tarefa relida (ADR-010, ADR-011).
import "server-only";

import { z } from "zod";

import { CAMPOS, hojeEmSalvador } from "./coordination";
import { permissoesDosPapeis } from "./permissions";
import { getRedmineClient, type EdicaoConfirmavel } from "./redmineClient";
import { ExclusaoBloqueadaError, PermissaoNegadaError, RedmineConfigError, ValidacaoError } from "./redmineErrors";
import { getCustomFieldIds, getWorkflowMetadata } from "./redmineMetadata";
import { paraTarefaLista, type TarefaLista } from "./taskList";

const id = z.number().int().positive();

/** Exatamente um campo por requisição; null limpa (Stack aceita também lista vazia). */
export const edicaoSchema = z
  .strictObject({
    // O Redmine limita o título a 255 caracteres e ele não tem quebras de linha.
    assunto: z.string().trim().min(1).max(255).regex(/^\P{Cc}*$/u),
    responsavelId: id.nullable(),
    sprintId: id.nullable(),
    prazo: z.iso.date().nullable(),
    storyPoints: z.number().int().min(0).max(1000).nullable(),
    stack: z.array(z.string().min(1).max(60)).max(50).nullable(),
  })
  .partial()
  .refine((edicao) => Object.values(edicao).filter((v) => v !== undefined).length === 1);

export type EdicaoTarefa = z.infer<typeof edicaoSchema>;

async function idDoCampo(nome: string): Promise<number> {
  const idCampo = (await getCustomFieldIds())[nome];
  if (idCampo === undefined) throw new RedmineConfigError(`Campo personalizado "${nome}" não existe no Redmine`);
  return idCampo;
}

async function paraRedmine(edicao: EdicaoTarefa): Promise<EdicaoConfirmavel> {
  const { assunto, responsavelId, sprintId, prazo, storyPoints, stack } = edicao;
  const input: EdicaoConfirmavel = {
    subject: assunto,
    assignedToId: responsavelId,
    versionId: sprintId,
    dueDate: prazo,
  };
  if (storyPoints !== undefined) {
    const value = storyPoints === null ? "" : String(storyPoints);
    input.customFields = [{ id: await idDoCampo(CAMPOS.storyPoints), value }];
  }
  if (stack !== undefined) {
    // Campo de lista múltipla: o Redmine só o limpa com [""].
    const value = stack?.length ? [...new Set(stack)] : [""];
    input.customFields = [{ id: await idDoCampo(CAMPOS.stack), value }];
  }
  return input;
}

/**
 * @throws PermissaoNegadaError se o usuário não é membro do projeto da tarefa ou não tem edit_issues.
 * @throws ValidacaoError se a Sprint de destino não está aberta, ou se o Redmine recusar o valor.
 * @throws AtualizacaoNaoAplicadaError se o Redmine ignorar a mudança.
 */
export async function editarTarefa(login: string, issueId: number, edicao: EdicaoTarefa): Promise<TarefaLista> {
  const client = getRedmineClient();
  const como = { asUser: login };
  const [issue, participacoes] = await Promise.all([
    client.getIssue(issueId, [], como),
    client.getMyMemberships(como),
  ]);

  // Sem participação não há papéis. A conferência é obrigatória: o Redmine responde 204 a quem
  // só pode comentar, e mostra projetos públicos a quem não é membro.
  if (!(await permissoesDosPapeis(client, participacoes.get(issue.project.id) ?? [])).has("edit_issues")) {
    throw new PermissaoNegadaError(`/issues/${issueId}.json`);
  }

  if (typeof edicao.sprintId === "number") {
    const versoes = await client.listVersions(issue.project.id, como);
    if (versoes.find((v) => v.id === edicao.sprintId)?.status !== "open") {
      throw new ValidacaoError(["A Sprint escolhida não está aberta neste projeto."]);
    }
  }

  const relida = await client.updateIssueConfirmed(issueId, await paraRedmine(edicao), como);
  const { statuses } = await getWorkflowMetadata();
  const fechados = new Set(statuses.filter((s) => s.is_closed).map((s) => s.id));
  return paraTarefaLista(relida, fechados, hojeEmSalvador());
}

/**
 * @throws PermissaoNegadaError se o usuário não é membro do projeto da tarefa ou não tem delete_issues.
 * @throws ExclusaoBloqueadaError se há subtarefas ou horas registradas (ADR-013).
 */
export async function excluirTarefa(login: string, issueId: number): Promise<void> {
  const client = getRedmineClient();
  const como = { asUser: login };
  // Lida em nome do usuário: tarefa que ele não vê responde 404.
  const [issue, participacoes] = await Promise.all([
    client.getIssue(issueId, [], como),
    client.getMyMemberships(como),
  ]);
  if (!(await permissoesDosPapeis(client, participacoes.get(issue.project.id) ?? [])).has("delete_issues")) {
    throw new PermissaoNegadaError(`/issues/${issueId}.json`);
  }

  // Com a conta de serviço: subtarefas e horas que o usuário não vê também seriam apagadas.
  const [completa, temHoras] = await Promise.all([
    client.getIssue(issueId, ["children"]),
    client.temHorasRegistradas(issueId),
  ]);
  const motivos = [...(completa.children?.length ? ["subtarefas"] : []), ...(temHoras ? ["horas registradas"] : [])];
  if (motivos.length > 0) throw new ExclusaoBloqueadaError(issueId, motivos);

  await client.deleteIssue(issueId, como);
}
