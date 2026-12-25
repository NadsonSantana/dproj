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
// RedmineError e a tela quebra em vez de mostrar o estado de falha. Guarda só o resultado pronto:
// uma promessa compartilhada entre renderizações poderia ser abortada junto com outra. O relógio é
// performance.now() porque o Next recusa Date.now() durante a pré-renderização.
let cache: { dados: Awaited<ReturnType<typeof buscar>>; expira: number } | undefined;

export async function getWorkflowMetadata() {
  if (cache && performance.now() < cache.expira) return cache.dados;
  const dados = await buscar();
  cache = { dados, expira: performance.now() + VALIDADE_MS };
  return dados;
}

/** Ids dos campos personalizados por nome (ex.: "Story Points"); ids mudam entre instâncias. */
export async function getCustomFieldIds(): Promise<Record<string, number>> {
  const { customFields } = await getWorkflowMetadata();
  return Object.fromEntries(customFields.map((field) => [field.name, field.id]));
}
