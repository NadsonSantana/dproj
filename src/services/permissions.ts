// Permissões do usuário derivadas dos papéis dele no Redmine (ADR-011).
import "server-only";

import type { RedmineClient } from "./redmineClient";

/** União das permissões dos papéis. Sem papéis (não é membro), nenhuma. */
export async function permissoesDosPapeis(client: RedmineClient, idsDosPapeis: number[]): Promise<Set<string>> {
  const papeis = await Promise.all(idsDosPapeis.map((id) => client.getRole(id)));
  return new Set(papeis.flatMap((p) => p.permissions));
}
