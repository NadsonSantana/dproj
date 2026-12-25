import { describe, expect, it, vi } from "vitest";

import { createRedmineClient } from "./redmineClient";
import {
  NaoEncontradoError,
  PermissaoNegadaError,
  RedmineAutenticacaoError,
  RedmineIndisponivelError,
  RespostaInvalidaError,
  UsuarioRedmineInvalidoError,
  ValidacaoError,
} from "./redmineErrors";

const STATUS = {
  emQa: { id: 5, name: "Em QA (DPROJ)", is_closed: false },
  aguardandoMerge: { id: 6, name: "Aguardando Merge (PM)", is_closed: false },
  concluido: { id: 7, name: "Concluído", is_closed: true },
  emDev: { id: 3, name: "Em Desenvolvimento (DTEC)", is_closed: false },
};

function issue(status: { id: number; name: string }, extra: Record<string, unknown> = {}) {
  return {
    id: 42,
    project: { id: 1, name: "Projeto Demonstração" },
    tracker: { id: 1, name: "História / Funcionalidade" },
    status,
    priority: { id: 2, name: "Normal" },
    author: { id: 9, name: "Dev Demo" },
    subject: "Tela de login",
    done_ratio: 0,
    is_private: false,
    created_on: "2026-11-29T20:00:00Z",
    updated_on: "2026-11-29T20:00:00Z",
    ...extra,
  };
}

type Route = (url: URL, init: RequestInit) => Response | Promise<Response>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** fetch falso que registra as chamadas e responde na ordem dada. */
function fakeFetch(...routes: Route[]) {
  const calls: { url: URL; init: RequestInit }[] = [];
  const fn = vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(input instanceof Request ? input.url : input);
    calls.push({ url, init });
    const route = routes[calls.length - 1];
    if (!route) throw new Error(`chamada inesperada: ${init.method} ${url}`);
    return route(url, init);
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

function client(f: typeof fetch) {
  return createRedmineClient({ baseUrl: "http://redmine.test/", apiKey: "chave-de-teste", fetch: f });
}

describe("autenticação e impersonation", () => {
  it("envia a chave de API e o Switch-User quando há usuário", async () => {
    const { fetch, calls } = fakeFetch(() =>
      json({ user: { id: 9, login: "dev.demo", firstname: "Dev", lastname: "Demo" } }),
    );
    const user = await client(fetch).getCurrentUser({ asUser: "dev.demo" });

    expect(user.login).toBe("dev.demo");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["X-Redmine-API-Key"]).toBe("chave-de-teste");
    expect(headers["X-Redmine-Switch-User"]).toBe("dev.demo");
    expect(calls[0].url.toString()).toBe("http://redmine.test/users/current.json");
  });

  it("não envia Switch-User para chamadas da conta de serviço", async () => {
    const { fetch, calls } = fakeFetch(() => json({ custom_fields: [] }));
    await client(fetch).listCustomFields();
    expect(calls[0].init.headers).not.toHaveProperty("X-Redmine-Switch-User");
  });
});

describe("mapeamento de erros", () => {
  it.each([
    [401, RedmineAutenticacaoError],
    [403, PermissaoNegadaError],
    [404, NaoEncontradoError],
    [412, UsuarioRedmineInvalidoError],
    [503, RedmineIndisponivelError],
  ])("HTTP %i vira %s", async (status, ErrorClass) => {
    const { fetch } = fakeFetch(() => new Response(null, { status }));
    await expect(client(fetch).getIssue(1, [], { asUser: "x" })).rejects.toBeInstanceOf(ErrorClass);
  });

  it("422 carrega as mensagens do Redmine", async () => {
    const { fetch } = fakeFetch(() => json({ errors: ["Assunto não pode ficar vazio"] }, 422));
    const promise = client(fetch).createIssue({ projectId: 1, trackerId: 1, subject: "" });
    await expect(promise).rejects.toBeInstanceOf(ValidacaoError);
    await expect(promise).rejects.toMatchObject({ erros: ["Assunto não pode ficar vazio"] });
  });

  it("falha de rede vira RedmineIndisponivelError", async () => {
    const { fetch } = fakeFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(client(fetch).listTrackers()).rejects.toBeInstanceOf(RedmineIndisponivelError);
  });

  it("resposta fora do contrato vira RespostaInvalidaError", async () => {
    const { fetch } = fakeFetch(() => json({ trackers: [{ id: "um" }] }));
    await expect(client(fetch).listTrackers()).rejects.toBeInstanceOf(RespostaInvalidaError);
  });
});

describe("paginação", () => {
  it("percorre todas as páginas", async () => {
    const page = (ids: number[], offset: number) =>
      json({ issues: ids.map((id) => issue(STATUS.emDev, { id })), total_count: 150, offset, limit: 100 });
    const { fetch, calls } = fakeFetch(
      () => page(Array.from({ length: 100 }, (_, i) => i + 1), 0),
      () => page(Array.from({ length: 50 }, (_, i) => i + 101), 100),
    );

    const issues = await client(fetch).listIssues({ projectId: "demo-dproj", versionId: 3, customFields: { 1: "5" } });

    expect(issues).toHaveLength(150);
    expect(calls[1].url.searchParams.get("offset")).toBe("100");
    expect(calls[0].url.searchParams.get("fixed_version_id")).toBe("3");
    expect(calls[0].url.searchParams.get("cf_1")).toBe("5");
  });
});

describe("filtros", () => {
  it("várias Sprints viram um só filtro com |", async () => {
    const { fetch, calls } = fakeFetch(() => json({ issues: [], total_count: 0, offset: 0, limit: 100 }));
    await client(fetch).listIssues({ versionId: [6, 7], statusId: "open" });
    expect(calls[0].url.searchParams.get("fixed_version_id")).toBe("6|7");
  });

  it("filtra as tarefas sem Sprint", async () => {
    const { fetch, calls } = fakeFetch(() => json({ issues: [], total_count: 0, offset: 0, limit: 100 }));
    await client(fetch).listIssues({ versionId: "!*", statusId: "*" });
    expect(calls[0].url.searchParams.get("fixed_version_id")).toBe("!*");
  });
});

describe("changeIssueStatus", () => {
  it("bloqueia sem escrever quando o destino não está em allowed_statuses", async () => {
    const { fetch, calls } = fakeFetch(
      () => json({ issue: issue(STATUS.emQa, { allowed_statuses: [STATUS.emQa, STATUS.aguardandoMerge] }) }),
      () => json({ issue_statuses: Object.values(STATUS) }),
    );

    const promise = client(fetch).changeIssueStatus(42, STATUS.concluido.id, { asUser: "coord.demo" });

    // Mensagem com o nome do destino e sem o status atual na lista de permitidos.
    await expect(promise).rejects.toMatchObject({
      code: "TRANSICAO_BLOQUEADA",
      statusDesejado: "Concluído",
      permitidos: ["Aguardando Merge (PM)"],
    });
    expect(calls.map((c) => c.init.method)).toEqual(["GET", "GET"]);
    expect(calls[0].url.searchParams.get("include")).toBe("allowed_statuses");
  });

  it("detecta a transição ignorada em silêncio (204 sem mudança)", async () => {
    const { fetch, calls } = fakeFetch(
      () => json({ issue: issue(STATUS.aguardandoMerge, { allowed_statuses: [STATUS.concluido] }) }),
      () => new Response(null, { status: 204 }),
      () => json({ issue: issue(STATUS.aguardandoMerge) }),
    );

    const promise = client(fetch).changeIssueStatus(42, STATUS.concluido.id, { asUser: "pm.demo" });

    await expect(promise).rejects.toMatchObject({
      code: "TRANSICAO_BLOQUEADA",
      statusAtual: "Aguardando Merge (PM)",
      statusDesejado: "Concluído",
    });
    expect(calls[1].init.method).toBe("PUT");
  });

  it("confirma a mudança relendo a tarefa", async () => {
    const { fetch, calls } = fakeFetch(
      () => json({ issue: issue(STATUS.aguardandoMerge, { allowed_statuses: [STATUS.concluido] }) }),
      () => new Response(null, { status: 204 }),
      () => json({ issue: issue(STATUS.concluido) }),
    );

    const updated = await client(fetch).changeIssueStatus(42, STATUS.concluido.id, {
      asUser: "pm.demo",
      notes: "Merge feito",
    });

    expect(updated.status.name).toBe("Concluído");
    expect(JSON.parse(String(calls[1].init.body))).toEqual({ issue: { status_id: 7, notes: "Merge feito" } });
    for (const call of calls) {
      expect((call.init.headers as Record<string, string>)["X-Redmine-Switch-User"]).toBe("pm.demo");
    }
  });

  it("não faz nada quando a tarefa já está no status pedido", async () => {
    const { fetch, calls } = fakeFetch(() => json({ issue: issue(STATUS.emQa, { allowed_statuses: [] }) }));
    const result = await client(fetch).changeIssueStatus(42, STATUS.emQa.id, { asUser: "dev.demo" });
    expect(result.status.id).toBe(STATUS.emQa.id);
    expect(calls).toHaveLength(1);
  });
});

describe("updateIssueConfirmed", () => {
  const semConteudo = () => new Response(null, { status: 204 });
  const campo = (id: number, name: string, value: string | string[]) => ({ id, name, value });

  it("limpa campos com texto vazio e confirma relendo", async () => {
    const { fetch, calls } = fakeFetch(semConteudo, () =>
      json({ issue: issue(STATUS.emDev, { custom_fields: [campo(5, "Stack", [])] }) }),
    );

    await client(fetch).updateIssueConfirmed(
      42,
      { versionId: null, assignedToId: null, dueDate: null, customFields: [{ id: 5, value: [""] }] },
      { asUser: "dev.demo" },
    );

    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      issue: { fixed_version_id: "", assigned_to_id: "", due_date: "", custom_fields: [{ id: 5, value: [""] }] },
    });
    expect(calls.map((c) => c.init.method)).toEqual(["PUT", "GET"]);
  });

  it("ignora a ordem dos valores de lista", async () => {
    const { fetch } = fakeFetch(semConteudo, () =>
      json({ issue: issue(STATUS.emDev, { custom_fields: [campo(5, "Stack", ["React", "Docker"])] }) }),
    );
    await expect(
      client(fetch).updateIssueConfirmed(42, { customFields: [{ id: 5, value: ["Docker", "React"] }] }),
    ).resolves.toMatchObject({ id: 42 });
  });

  it.each([
    [{ subject: "Outro" }, "Título"],
    [{ assignedToId: 3 }, "Responsável"],
    [{ versionId: 3 }, "Sprint"],
    [{ dueDate: "2026-12-31" }, "Prazo"],
    [{ customFields: [{ id: 1, value: "8" }] }, "Story Points"],
  ])("detecta %j ignorado em silêncio", async (input, nome) => {
    const { fetch } = fakeFetch(semConteudo, () =>
      json({ issue: issue(STATUS.emDev, { custom_fields: [campo(1, "Story Points", "3")] }) }),
    );
    await expect(client(fetch).updateIssueConfirmed(42, input)).rejects.toMatchObject({
      code: "NAO_APLICADA",
      campos: [nome],
    });
  });
});
