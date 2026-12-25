"use server";

import { redirect } from "next/navigation";

import { autenticar } from "@/services/autenticacao";
import { encerrarSessao, iniciarSessao } from "@/services/session";

export interface EstadoEntrar {
  mensagem?: string;
  usuario?: string;
}

export async function entrar(_anterior: EstadoEntrar, formData: FormData): Promise<EstadoEntrar> {
  const usuario = String(formData.get("usuario") ?? "").trim();
  const resultado = await autenticar(usuario, String(formData.get("senha") ?? ""));
  if (!resultado.ok) return { mensagem: resultado.mensagem, usuario };

  await iniciarSessao(resultado.login);
  redirect("/");
}

export async function sair() {
  await encerrarSessao();
  redirect("/entrar");
}
