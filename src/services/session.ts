// Sessão da interface: qual login do Redmine o BFF usa no X-Redmine-Switch-User (ADR-002).
//
// O login só entra na sessão depois de o Redmine conferir usuário e senha (ADR-012). O cookie
// é assinado com DPROJ_SESSION_SECRET; sem a variável não há sessão e nenhuma ação em nome de
// usuário é aceita. Contas de serviço nunca são aceitas.
import "server-only";

import { cookies } from "next/headers";
import { connection } from "next/server";

import { RedmineConfigError } from "./redmineErrors";
import { criarToken, lerToken, VALIDADE_SESSAO_S } from "./sessionToken";

export const SESSION_COOKIE = "dproj-sessao";

const LOGIN_VALIDO = /^[a-z0-9_.@-]{1,60}$/i;

/** Contas que nunca representam uma pessoa na interface. */
export const LOGINS_DE_SERVICO: ReadonlySet<string> = new Set(["admin", "bot-integracoes"]);

function segredo(): string | null {
  const valor = process.env.DPROJ_SESSION_SECRET;
  return valor && valor.length >= 32 ? valor : null;
}

export function sessaoConfigurada(): boolean {
  return segredo() !== null;
}

export function loginValido(login: string | undefined): login is string {
  return login !== undefined && LOGIN_VALIDO.test(login);
}

/** Login aceito numa sessão. O Redmine ignora maiúsculas no login: "Admin" é o admin. */
export function loginDePessoa(login: string | undefined): login is string {
  return loginValido(login) && !LOGINS_DE_SERVICO.has(login.toLowerCase());
}

/** Login do Redmine da sessão atual, ou null. Lê cookies: use dentro de <Suspense>. */
export async function loginDaSessao(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const chave = segredo();
  if (!token || !chave) return null;
  // A validade depende do relógio: só depois de haver uma requisição, nunca na pré-renderização.
  await connection();
  const login = lerToken(token, chave, Date.now()) ?? undefined;
  return loginDePessoa(login) ? login : null;
}

export async function iniciarSessao(login: string): Promise<void> {
  const chave = segredo();
  if (!chave) throw new RedmineConfigError("Defina DPROJ_SESSION_SECRET com pelo menos 32 caracteres");
  (await cookies()).set(SESSION_COOKIE, criarToken(login, chave, Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VALIDADE_SESSAO_S,
  });
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
