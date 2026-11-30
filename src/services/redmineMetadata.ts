// Metadados que mudam raramente (status, trackers, campos personalizados), em cache no servidor.
// custom_fields.json exige a conta de serviço (admin), então tudo aqui é lido sem Switch-User.
import "server-only";

import { cacheLife } from "next/cache";

import { getRedmineClient } from "./redmineClient";

export async function getWorkflowMetadata() {
  "use cache";
  cacheLife("hours");
  const client = getRedmineClient();
  const [statuses, trackers, customFields] = await Promise.all([
    client.listIssueStatuses(),
    client.listTrackers(),
    client.listCustomFields(),
  ]);
  return { statuses, trackers, customFields };
}

/** Ids dos campos personalizados por nome (ex.: "Story Points"); ids mudam entre instâncias. */
export async function getCustomFieldIds(): Promise<Record<string, number>> {
  const { customFields } = await getWorkflowMetadata();
  return Object.fromEntries(customFields.map((field) => [field.name, field.id]));
}
