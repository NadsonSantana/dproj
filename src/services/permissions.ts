// Permissões do usuário derivadas dos papéis dele no Redmine (ADR-011).
import "server-only";

import type { RedmineClient } from "./redmineClient";

/** Algum dos papéis concede edit_issues? Sem papéis (não é membro), não. */
export async function podeEditarTarefas(client: RedmineClient, idsDosPapeis: number[]): Promise<boolean> {
  const papeis = await Promise.all(idsDosPapeis.map((id) => client.getRole(id)));
  return papeis.some((p) => p.permissions.includes("edit_issues"));
}
