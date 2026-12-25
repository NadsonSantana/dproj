// Erros de domínio do cliente Redmine. O BFF converte cada um em resposta HTTP e mensagem
// para a interface; nenhum deles carrega a chave de API nem o corpo bruto da requisição.

export type RedmineErrorCode =
  | "CONFIGURACAO"
  | "AUTENTICACAO"
  | "PERMISSAO_NEGADA"
  | "NAO_ENCONTRADO"
  | "USUARIO_INVALIDO"
  | "VALIDACAO"
  | "TRANSICAO_BLOQUEADA"
  | "NAO_APLICADA"
  | "EXCLUSAO_BLOQUEADA"
  | "INDISPONIVEL"
  | "RESPOSTA_INVALIDA"
  | "INESPERADO";

export class RedmineError extends Error {
  readonly code: RedmineErrorCode;
  readonly status: number | undefined;

  constructor(code: RedmineErrorCode, message: string, status?: number, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
    this.status = status;
  }
}

/** REDMINE_URL ou REDMINE_API_KEY ausentes. */
export class RedmineConfigError extends RedmineError {
  constructor(message: string) {
    super("CONFIGURACAO", message);
  }
}

/** 401: chave de API inválida ou revogada. Problema do servidor, não do usuário. */
export class RedmineAutenticacaoError extends RedmineError {
  constructor() {
    super("AUTENTICACAO", "A chave de API do Redmine foi recusada", 401);
  }
}

/** 403: o usuário (Switch-User) não tem permissão para a ação no projeto. */
export class PermissaoNegadaError extends RedmineError {
  constructor(path: string) {
    super("PERMISSAO_NEGADA", `Sem permissão para acessar ${path}`, 403);
  }
}

/** 404: recurso inexistente ou não visível para o usuário. */
export class NaoEncontradoError extends RedmineError {
  constructor(path: string) {
    super("NAO_ENCONTRADO", `Recurso não encontrado: ${path}`, 404);
  }
}

/** 412: o login enviado em X-Redmine-Switch-User não existe ou está bloqueado. */
export class UsuarioRedmineInvalidoError extends RedmineError {
  constructor(readonly login: string | undefined) {
    super("USUARIO_INVALIDO", `Usuário do Redmine inválido ou bloqueado: ${login ?? "(nenhum)"}`, 412);
  }
}

/** 422: o Redmine recusou os dados (campo obrigatório, versão fechada etc.). */
export class ValidacaoError extends RedmineError {
  constructor(readonly erros: string[]) {
    super("VALIDACAO", erros.join("; ") || "Dados recusados pelo Redmine", 422);
  }
}

/**
 * A mudança de status não é permitida pelo workflow para este usuário.
 * O Redmine 6.1 responde 204 e ignora a mudança em silêncio; este erro é produzido pelo
 * cliente, ao checar allowed_statuses antes e reler a tarefa depois do PUT (ADR-006).
 */
export class TransicaoBloqueadaError extends RedmineError {
  constructor(
    readonly issueId: number,
    readonly statusAtual: string,
    readonly statusDesejado: string,
    readonly permitidos: string[],
  ) {
    super(
      "TRANSICAO_BLOQUEADA",
      `A tarefa #${issueId} não pode ir de "${statusAtual}" para "${statusDesejado}"` +
        (permitidos.length ? `. Permitidos: ${permitidos.join(", ")}` : ". Nenhuma transição permitida"),
      409,
    );
  }
}

/**
 * O Redmine aceitou a gravação (204), mas a releitura mostra que não aplicou a mudança.
 * Produzido pelo cliente em updateIssueConfirmed (ADR-010).
 */
export class AtualizacaoNaoAplicadaError extends RedmineError {
  constructor(
    readonly issueId: number,
    readonly campos: string[],
  ) {
    super("NAO_APLICADA", `O Redmine não aplicou a mudança em ${campos.join(", ")} na tarefa #${issueId}.`, 409);
  }
}

/** Excluir apagaria junto subtarefas ou horas registradas (ADR-013). */
export class ExclusaoBloqueadaError extends RedmineError {
  constructor(
    readonly issueId: number,
    motivos: string[],
  ) {
    super(
      "EXCLUSAO_BLOQUEADA",
      `A tarefa #${issueId} tem ${motivos.join(" e ")} e não pode ser excluída. Use o status "Cancelado".`,
      409,
    );
  }
}

/** Rede, timeout ou 5xx: o Redmine não respondeu. A interface deve usar o estado de fallback. */
export class RedmineIndisponivelError extends RedmineError {
  constructor(message: string, status?: number, cause?: unknown) {
    super("INDISPONIVEL", message, status, { cause });
  }
}

/** A resposta não segue o contrato esperado (mudança de versão do Redmine ou campo renomeado). */
export class RespostaInvalidaError extends RedmineError {
  constructor(path: string, readonly detalhes: string) {
    super("RESPOSTA_INVALIDA", `Resposta inesperada do Redmine em ${path}: ${detalhes}`);
  }
}
