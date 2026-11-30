// Verificações comuns das rotas do BFF que agem em nome do usuário.
import "server-only";

import { loginDaSessao } from "./session";

export function respostaErro(status: number, erro: string, mensagem: string): Response {
  return Response.json({ erro, mensagem }, { status });
}

/** Login da sessão, ou uma resposta 401 pronta para devolver. */
export async function exigirSessao(): Promise<{ login: string } | { resposta: Response }> {
  const login = await loginDaSessao();
  if (!login) return { resposta: respostaErro(401, "SEM_SESSAO", "Entre com um usuário para continuar.") };
  return { login };
}

/**
 * Escritas só aceitam requisições da própria origem (defesa contra CSRF, além do cookie
 * SameSite=Lax). Navegadores enviam Origin em toda requisição PATCH/POST feita por fetch.
 */
export function mesmaOrigem(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Id numérico positivo vindo da URL. */
export function idDaRota(valor: string): number | null {
  return /^\d{1,9}$/.test(valor) && Number(valor) > 0 ? Number(valor) : null;
}
