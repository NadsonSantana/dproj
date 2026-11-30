import { z } from "zod";

import { exigirSessao, idDaRota, mesmaOrigem, respostaErro } from "@/services/bffGuard";
import { hojeEmSalvador, paraCard } from "@/services/coordination";
import { getRedmineClient } from "@/services/redmineClient";
import { redmineErrorResponse } from "@/services/redmineHttp";
import { getWorkflowMetadata } from "@/services/redmineMetadata";

const corpo = z.object({
  statusId: z.number().int().positive(),
  notas: z.string().trim().max(2000).optional(),
});

/** Move a tarefa para outro status em nome do usuário da sessão; responde com o card atualizado. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/issues/[id]/status">) {
  if (!mesmaOrigem(request)) return respostaErro(403, "ORIGEM_INVALIDA", "Requisição de origem não permitida.");
  const sessao = await exigirSessao();
  if ("resposta" in sessao) return sessao.resposta;
  const id = idDaRota((await params).id);
  if (id === null) return respostaErro(400, "ID_INVALIDO", "Identificador de tarefa inválido.");

  const parsed = corpo.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return respostaErro(400, "CORPO_INVALIDO", "Informe statusId numérico.");

  try {
    const issue = await getRedmineClient().changeIssueStatus(id, parsed.data.statusId, {
      asUser: sessao.login,
      notes: parsed.data.notas,
    });
    const { statuses } = await getWorkflowMetadata();
    const fechados = new Set(statuses.filter((s) => s.is_closed).map((s) => s.id));
    return Response.json({ card: paraCard(issue, fechados, hojeEmSalvador()) });
  } catch (error) {
    return redmineErrorResponse(error);
  }
}
