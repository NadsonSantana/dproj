// Converte erros do cliente Redmine em respostas HTTP do BFF (ADR-006).
// Mensagens de configuração/autenticação ficam só no log do servidor.
import "server-only";

import { RedmineError, TransicaoBloqueadaError, ValidacaoError, type RedmineErrorCode } from "./redmineErrors";

export interface BffErrorBody {
  erro: RedmineErrorCode;
  mensagem: string;
  detalhes?: { erros?: string[]; permitidos?: string[] };
}

const HTTP_STATUS: Record<RedmineErrorCode, number> = {
  CONFIGURACAO: 500,
  AUTENTICACAO: 502,
  PERMISSAO_NEGADA: 403,
  NAO_ENCONTRADO: 404,
  USUARIO_INVALIDO: 403,
  VALIDACAO: 422,
  TRANSICAO_BLOQUEADA: 409,
  NAO_APLICADA: 409,
  EXCLUSAO_BLOQUEADA: 409,
  INDISPONIVEL: 503,
  RESPOSTA_INVALIDA: 502,
  INESPERADO: 502,
};

const INTERNAL: ReadonlySet<RedmineErrorCode> = new Set(["CONFIGURACAO", "AUTENTICACAO", "RESPOSTA_INVALIDA", "INESPERADO"]);

const PUBLIC_MESSAGE: Partial<Record<RedmineErrorCode, string>> = {
  USUARIO_INVALIDO: "Seu usuário não está habilitado no Redmine. Procure a coordenação.",
  // As mensagens originais de 403 e 404 citam o caminho da API.
  PERMISSAO_NEGADA: "Você não tem permissão para esta ação.",
  NAO_ENCONTRADO: "O item não existe ou não está visível para você.",
  INDISPONIVEL: "O Redmine está indisponível no momento. Tente novamente em instantes.",
};

export function redmineErrorBody(error: RedmineError): BffErrorBody {
  const body: BffErrorBody = {
    erro: error.code,
    mensagem: INTERNAL.has(error.code)
      ? "Falha na integração com o Redmine. A equipe de tecnologia foi notificada."
      : (PUBLIC_MESSAGE[error.code] ?? error.message),
  };
  if (error instanceof ValidacaoError) body.detalhes = { erros: error.erros };
  if (error instanceof TransicaoBloqueadaError) body.detalhes = { permitidos: error.permitidos };
  return body;
}

/** Resposta JSON para Route Handlers. Erros que não são do Redmine são relançados. */
export function redmineErrorResponse(error: unknown): Response {
  if (!(error instanceof RedmineError)) throw error;
  if (INTERNAL.has(error.code)) console.error("[redmine]", error.code, error.message);
  return Response.json(redmineErrorBody(error), { status: HTTP_STATUS[error.code] });
}
