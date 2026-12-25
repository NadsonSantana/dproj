// Sessão da interface: qual login do Redmine o BFF usa no X-Redmine-Switch-User (ADR-002).
//
// ATENÇÃO: enquanto a autenticação real não existe, a sessão é um login de DESENVOLVIMENTO
// em que a pessoa escolhe o usuário. Ele só funciona com DPROJ_DEV_LOGIN=1; sem a variável
// não há sessão e nenhuma ação em nome de usuário é aceita (ADR-007). Em produção a variável é
// ignorada, e contas de serviço nunca são aceitas, nem com o cookie forjado.
import "server-only";

import { cookies } from "next/headers";

export const SESSION_COOKIE = "dproj-sessao-dev";

const LOGIN_VALIDO = /^[a-z0-9_.@-]{1,60}$/i;

/** Contas que nunca representam uma pessoa na interface. */
export const LOGINS_DE_SERVICO: ReadonlySet<string> = new Set(["admin", "bot-integracoes"]);

export function loginDeDesenvolvimentoAtivo(): boolean {
  return process.env.DPROJ_DEV_LOGIN === "1" && process.env.NODE_ENV !== "production";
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
  if (!loginDeDesenvolvimentoAtivo()) return null;
  const login = (await cookies()).get(SESSION_COOKIE)?.value;
  return loginDePessoa(login) ? login : null;
}

export async function iniciarSessao(login: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, login, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
