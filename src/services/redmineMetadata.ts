// Metadados que mudam raramente (status, trackers, campos personalizados), em cache no servidor.
// custom_fields.json exige a conta de serviço (admin), então tudo aqui é lido sem Switch-User.
import "server-only";

import { getRedmineClient } from "./redmineClient";

const VALIDADE_MS = 60 * 60 * 1000;

async function buscar() {
  const client = getRedmineClient();
  const [statuses, trackers, customFields] = await Promise.all([
    client.listIssueStatuses(),
    client.listTrackers(),
    client.listCustomFields(),
  ]);
  return { statuses, trackers, customFields };
}

// Cache em memória, e não "use cache": na fronteira do cache do Next o erro perde a classe
// RedmineError e a tela quebra em vez de mostrar o estado de falha.
let cache: { dados: ReturnType<typeof buscar>; expira: number } | undefined;

export function getWorkflowMetadata() {
  if (!cache || Date.now() >= cache.expira) {
    const atual = { dados: buscar(), expira: Date.now() + VALIDADE_MS };
    // Falha não fica em cache.
    atual.dados.catch(() => {
      if (cache === atual) cache = undefined;
    });
    cache = atual;
  }
  return cache.dados;
}

/** Ids dos campos personalizados por nome (ex.: "Story Points"); ids mudam entre instâncias. */
export async function getCustomFieldIds(): Promise<Record<string, number>> {
  const { customFields } = await getWorkflowMetadata();
  return Object.fromEntries(customFields.map((field) => [field.name, field.id]));
}
