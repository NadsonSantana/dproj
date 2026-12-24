"use server";

import { redirect } from "next/navigation";

import { getRedmineClient } from "@/services/redmineClient";
import { encerrarSessao, iniciarSessao, loginDeDesenvolvimentoAtivo, loginDePessoa } from "@/services/session";

/** Login de desenvolvimento: só aceita usuários ativos do Redmine que não sejam contas de serviço. */
export async function entrarComo(formData: FormData) {
  if (!loginDeDesenvolvimentoAtivo()) redirect("/entrar");
  const login = formData.get("login");
  if (typeof login !== "string" || !loginDePessoa(login)) redirect("/entrar");

  const usuarios = await getRedmineClient().listUsers();
  if (!usuarios.some((u) => u.login === login)) redirect("/entrar");

  await iniciarSessao(login);
  redirect("/");
}

export async function sair() {
  await encerrarSessao();
  redirect("/entrar");
}
