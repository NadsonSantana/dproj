// Sessão da interface: qual login do Redmine o BFF usa no X-Redmine-Switch-User (ADR-002).
//
// ATENÇÃO: enquanto a autenticação real não existe, a sessão é um login de DESENVOLVIMENTO
// em que a pessoa escolhe o usuário. Ele só funciona com DPROJ_DEV_LOGIN=1; sem a variável
// não há sessão e nenhuma ação em nome de usuário é aceita (ADR-007).
import "server-only";

import { cookies } from "next/headers";

export const SESSION_COOKIE = "dproj-sessao-dev";

const LOGIN_VALIDO = /^[a-z0-9_.@-]{1,60}$/i;

export function loginDeDesenvolvimentoAtivo(): boolean {
  return process.env.DPROJ_DEV_LOGIN === "1";
}

export function loginValido(login: string | undefined): login is string {
  return login !== undefined && LOGIN_VALIDO.test(login);
}

/** Login do Redmine da sessão atual, ou null. Lê cookies: use dentro de <Suspense>. */
export async function loginDaSessao(): Promise<string | null> {
  if (!loginDeDesenvolvimentoAtivo()) return null;
  const login = (await cookies()).get(SESSION_COOKIE)?.value;
  return loginValido(login) ? login : null;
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
