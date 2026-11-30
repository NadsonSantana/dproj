import { connection } from "next/server";

import { getRedmineClient } from "@/services/redmineClient";
import { redmineErrorResponse } from "@/services/redmineHttp";

/** Verifica se o BFF alcança o Redmine com a chave de serviço. Não expõe dados do Redmine. */
export async function GET() {
  await connection();
  const started = performance.now();
  try {
    await getRedmineClient().getCurrentUser();
    return Response.json({ status: "ok", redmine: { latenciaMs: Math.round(performance.now() - started) } });
  } catch (error) {
    return redmineErrorResponse(error);
  }
}
