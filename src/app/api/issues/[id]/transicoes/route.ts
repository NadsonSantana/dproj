import { exigirSessao, idDaRota, respostaErro } from "@/services/bffGuard";
import { getRedmineClient } from "@/services/redmineClient";
import { redmineErrorResponse } from "@/services/redmineHttp";

/** Status para os quais o usuário da sessão pode mover a tarefa (workflow do Redmine). */
export async function GET(_request: Request, { params }: RouteContext<"/api/issues/[id]/transicoes">) {
  const sessao = await exigirSessao();
  if ("resposta" in sessao) return sessao.resposta;
  const id = idDaRota((await params).id);
  if (id === null) return respostaErro(400, "ID_INVALIDO", "Identificador de tarefa inválido.");

  try {
    const issue = await getRedmineClient().getIssue(id, ["allowed_statuses"], { asUser: sessao.login });
    return Response.json({
      statusAtual: { id: issue.status.id, nome: issue.status.name },
      permitidos: (issue.allowed_statuses ?? [])
        .filter((s) => s.id !== issue.status.id)
        .map((s) => ({ id: s.id, nome: s.name })),
    });
  } catch (error) {
    return redmineErrorResponse(error);
  }
}
