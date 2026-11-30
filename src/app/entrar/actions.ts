"use server";

import { redirect } from "next/navigation";

import { getRedmineClient } from "@/services/redmineClient";
import { encerrarSessao, iniciarSessao, loginDeDesenvolvimentoAtivo, loginValido } from "@/services/session";

import { LOGINS_DE_SERVICO } from "./logins";

/** Login de desenvolvimento: só aceita usuários ativos do Redmine que não sejam contas de serviço. */
export async function entrarComo(formData: FormData) {
  if (!loginDeDesenvolvimentoAtivo()) redirect("/entrar");
  const login = formData.get("login");
  if (typeof login !== "string" || !loginValido(login) || LOGINS_DE_SERVICO.has(login)) redirect("/entrar");

  const usuarios = await getRedmineClient().listUsers();
  if (!usuarios.some((u) => u.login === login)) redirect("/entrar");

  await iniciarSessao(login);
  redirect("/");
}

export async function sair() {
  await encerrarSessao();
  redirect("/entrar");
}
