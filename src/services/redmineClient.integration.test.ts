// Teste contra o Redmine local (docker compose) com o setup de demonstração (SEED_DEMO=1).
// Roda só com REDMINE_INTEGRATION=1: npm run test:integration
// Cria uma tarefa no projeto demo-dproj a cada execução.
import { existsSync } from "node:fs";

import { beforeAll, describe, expect, it } from "vitest";

import { createRedmineClient, type RedmineClient } from "./redmineClient";
import {
  AtualizacaoNaoAplicadaError,
  PermissaoNegadaError,
  TransicaoBloqueadaError,
  UsuarioRedmineInvalidoError,
  ValidacaoError,
} from "./redmineErrors";

const enabled = process.env.REDMINE_INTEGRATION === "1";

describe.skipIf(!enabled)("redmineClient contra o Redmine local", { timeout: 30_000 }, () => {
  let client: RedmineClient;
  let status: Record<string, number>;
  let fields: Record<string, number>;
  let trackerId: number;

  beforeAll(async () => {
    if (existsSync(".env")) process.loadEnvFile(".env");
    client = createRedmineClient({
      baseUrl: process.env.REDMINE_URL ?? "http://localhost:8080",
      apiKey: process.env.REDMINE_API_KEY ?? "",
    });
    status = Object.fromEntries((await client.listIssueStatuses()).map((s) => [s.name, s.id]));
    fields = Object.fromEntries((await client.listCustomFields()).map((f) => [f.name, f.id]));
    trackerId = (await client.listTrackers()).find((t) => t.name === "História / Funcionalidade")!.id;
  });

  it("age como o usuário informado e recusa login inexistente", async () => {
    expect((await client.getCurrentUser({ asUser: "dev.demo" })).login).toBe("dev.demo");
    await expect(client.getCurrentUser({ asUser: "nao.existe" })).rejects.toBeInstanceOf(UsuarioRedmineInvalidoError);
  });

  it("percorre a esteira respeitando o workflow de cada papel", async () => {
    const sprint = (await client.listVersions("demo-dproj")).find((v) => v.name === "Sprint 01")!;
    const issue = await client.createIssue(
      {
        projectId: "demo-dproj",
        trackerId,
        subject: "Integração do cliente BFF",
        versionId: sprint.id,
        customFields: [
          { id: fields["Story Points"], value: "3" },
          { id: fields["Stack"], value: ["Next.js", "TypeScript"] },
        ],
      },
      { asUser: "dev.demo" },
    );
    expect(issue.status.name).toBe("Backlog");

    await client.changeIssueStatus(issue.id, status["A Fazer"], { asUser: "coord.demo" });
    for (const next of ["Em Desenvolvimento (DTEC)", "Em Code Review", "Em QA (DPROJ)"]) {
      await client.changeIssueStatus(issue.id, status[next], { asUser: "dev.demo" });
    }
    await client.changeIssueStatus(issue.id, status["Aguardando Merge (PM)"], { asUser: "coord.demo" });

    // Coordenação não conclui: o cliente bloqueia antes do PUT (allowed_statuses).
    await expect(
      client.changeIssueStatus(issue.id, status["Concluído"], { asUser: "coord.demo" }),
    ).rejects.toBeInstanceOf(TransicaoBloqueadaError);

    const done = await client.changeIssueStatus(issue.id, status["Concluído"], {
      asUser: "pm.demo",
      notes: "Merge realizado",
    });
    expect(done.status.name).toBe("Concluído");
    expect(done.closed_on).toBeTruthy();

    const listed = await client.listIssues({ projectId: "demo-dproj", versionId: sprint.id, statusId: "*" });
    expect(listed.some((i) => i.id === issue.id)).toBe(true);
  });

  it("detecta transição ignorada em silêncio quando a checagem prévia é contornada", async () => {
    // Simula uma corrida: allowed_statuses autoriza, mas o workflow do usuário do PUT não.
    // Lê como PM e escreve como Trainee, trocando o usuário entre a leitura e a escrita.
    const issue = await client.createIssue({ projectId: "demo-dproj", trackerId, subject: "Corrida" }, { asUser: "dev.demo" });
    await client.changeIssueStatus(issue.id, status["A Fazer"], { asUser: "pm.demo" });

    const racing = createRedmineClient({
      baseUrl: process.env.REDMINE_URL ?? "http://localhost:8080",
      apiKey: process.env.REDMINE_API_KEY ?? "",
      fetch: (input, init) => {
        const headers = { ...(init?.headers as Record<string, string>) };
        if (init?.method === "PUT") headers["X-Redmine-Switch-User"] = "trainee.demo";
        return fetch(input, { ...init, headers });
      },
    });
    // PM pode Backlog <- A Fazer; Trainee não. O Redmine responde 204 e ignora; o cliente percebe.
    await expect(
      racing.changeIssueStatus(issue.id, status["Backlog"], { asUser: "pm.demo" }),
    ).rejects.toMatchObject({ code: "TRANSICAO_BLOQUEADA", statusAtual: "A Fazer" });
  });

  it("grava e limpa cada campo editável, confirmando por releitura", async () => {
    const como = { asUser: "dev.demo" };
    const sprint = (await client.listVersions("demo-dproj")).find((v) => v.name === "Sprint 01")!;
    const eu = await client.getCurrentUser(como);
    const { id } = await client.createIssue({ projectId: "demo-dproj", trackerId, subject: "Edição de campos" }, como);

    const preenchido = await client.updateIssueConfirmed(
      id,
      {
        subject: "Edição de campos (alterada)",
        assignedToId: eu.id,
        versionId: sprint.id,
        dueDate: "2099-12-31",
        customFields: [
          { id: fields["Story Points"], value: "5" },
          { id: fields["Stack"], value: ["TypeScript", "Next.js"] },
        ],
      },
      como,
    );
    expect(preenchido.due_date).toBe("2099-12-31");

    const limpo = await client.updateIssueConfirmed(
      id,
      {
        assignedToId: null,
        versionId: null,
        dueDate: null,
        customFields: [
          { id: fields["Story Points"], value: "" },
          { id: fields["Stack"], value: [""] },
        ],
      },
      como,
    );
    expect(limpo.assigned_to).toBeUndefined();
    expect(limpo.fixed_version).toBeUndefined();
    expect(limpo.due_date ?? null).toBeNull();

    await expect(client.updateIssueConfirmed(id, { assignedToId: 999_999 }, como)).rejects.toBeInstanceOf(
      ValidacaoError,
    );
  });

  // Datas de tarefa com subtarefas são calculadas pelo Redmine (configuração padrão).
  it("detecta mudança de campo ignorada em silêncio", async () => {
    const como = { asUser: "dev.demo" };
    const base = { projectId: "demo-dproj", trackerId };
    const pai = await client.createIssue({ ...base, subject: "Tarefa com subtarefa" }, como);
    await client.createIssue({ ...base, subject: "Subtarefa", parentIssueId: pai.id }, como);
    await expect(client.updateIssueConfirmed(pai.id, { dueDate: "2099-12-31" }, como)).rejects.toBeInstanceOf(
      AtualizacaoNaoAplicadaError,
    );
  });

  it("informa os papéis do usuário e as permissões deles", async () => {
    const participacoes = await client.getMyMemberships({ asUser: "dev.demo" });
    const papeis = await Promise.all([...participacoes.values()].flat().map((id) => client.getRole(id)));
    expect(papeis.some((p) => p.permissions.includes("edit_issues"))).toBe(true);
  });

  it("bot não cria tarefas", async () => {
    await expect(
      client.createIssue({ projectId: "demo-dproj", trackerId, subject: "não deve existir" }, { asUser: "bot-integracoes" }),
    ).rejects.toBeInstanceOf(PermissaoNegadaError);
  });
});
