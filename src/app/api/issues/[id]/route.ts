import { exigirSessao, idDaRota, mesmaOrigem, respostaErro } from "@/services/bffGuard";
import { redmineErrorResponse } from "@/services/redmineHttp";
import { edicaoSchema, editarTarefa, excluirTarefa } from "@/services/taskEdit";

/** Altera um atributo da tarefa em nome do usuário da sessão; responde com a tarefa relida. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/issues/[id]">) {
  if (!mesmaOrigem(request)) return respostaErro(403, "ORIGEM_INVALIDA", "Requisição de origem não permitida.");
  const sessao = await exigirSessao();
  if ("resposta" in sessao) return sessao.resposta;
  const id = idDaRota((await params).id);
  if (id === null) return respostaErro(400, "ID_INVALIDO", "Identificador de tarefa inválido.");

  const parsed = edicaoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return respostaErro(400, "CORPO_INVALIDO", "Informe um único campo com um valor válido.");

  try {
    return Response.json({ tarefa: await editarTarefa(sessao.login, id, parsed.data) });
  } catch (error) {
    return redmineErrorResponse(error);
  }
}

/** Exclui a tarefa em nome do usuário da sessão, se nada for apagado junto. */
export async function DELETE(request: Request, { params }: RouteContext<"/api/issues/[id]">) {
  if (!mesmaOrigem(request)) return respostaErro(403, "ORIGEM_INVALIDA", "Requisição de origem não permitida.");
  const sessao = await exigirSessao();
  if ("resposta" in sessao) return sessao.resposta;
  const id = idDaRota((await params).id);
  if (id === null) return respostaErro(400, "ID_INVALIDO", "Identificador de tarefa inválido.");

  try {
    await excluirTarefa(sessao.login, id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return redmineErrorResponse(error);
  }
}
