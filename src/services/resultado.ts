// Resultado tipado para telas que precisam de fallback quando o Redmine falha (ADR-007):
// a página renderiza os dados ou o estado de erro, sem exceção vazando para o usuário.
import "server-only";

import { RedmineError } from "./redmineErrors";
import { redmineErrorBody, type BffErrorBody } from "./redmineHttp";

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: BffErrorBody };

export async function tentar<T>(carregar: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, dados: await carregar() };
  } catch (error) {
    if (!(error instanceof RedmineError)) throw error;
    if (error.code === "CONFIGURACAO" || error.code === "AUTENTICACAO" || error.code === "RESPOSTA_INVALIDA") {
      console.error("[redmine]", error.code, error.message);
    }
    return { ok: false, erro: redmineErrorBody(error) };
  }
}
