import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExclusaoBloqueadaError, PermissaoNegadaError, ValidacaoError } from "./redmineErrors";
import { edicaoSchema, editarTarefa, excluirTarefa } from "./taskEdit";

const redmine = vi.hoisted(() => ({
  getIssue: vi.fn(),
  getMyMemberships: vi.fn(),
  getRole: vi.fn(),
  listVersions: vi.fn(),
  updateIssueConfirmed: vi.fn(),
  temHorasRegistradas: vi.fn(),
  deleteIssue: vi.fn(),
}));
vi.mock("./redmineClient", () => ({ getRedmineClient: () => redmine }));
vi.mock("./redmineMetadata", () => ({
  getWorkflowMetadata: async () => ({ statuses: [{ id: 2, name: "A Fazer", is_closed: false }] }),
  getCustomFieldIds: async () => ({ "Story Points": 1, Stack: 5 }),
}));

const COMO_DEV = { asUser: "dev.demo" };
const ISSUE = {
  id: 42,
  project: { id: 1, name: "P" },
  tracker: { id: 1, name: "História / Funcionalidade" },
  status: { id: 2, name: "A Fazer" },
  subject: "Tarefa",
};

beforeEach(() => {
  vi.resetAllMocks();
  redmine.getIssue.mockResolvedValue(ISSUE);
  redmine.getMyMemberships.mockResolvedValue(new Map([[1, [3]]]));
  redmine.getRole.mockResolvedValue({ id: 3, name: "Dev", permissions: ["edit_issues"] });
  redmine.listVersions.mockResolvedValue([
    { id: 10, status: "open" },
    { id: 11, status: "locked" },
    { id: 12, status: "closed" },
  ]);
  redmine.updateIssueConfirmed.mockResolvedValue(ISSUE);
});

/** O que seria gravado, sem os campos ausentes. */
const gravado = () => JSON.parse(JSON.stringify(redmine.updateIssueConfirmed.mock.calls[0][1]));

describe("edicaoSchema", () => {
  it.each([
    { assunto: "  Novo título " },
    { responsavelId: 5 },
    { responsavelId: null },
    { sprintId: null },
    { prazo: "2028-02-29" },
    { prazo: null },
    { storyPoints: 0 },
    { storyPoints: null },
    { stack: [] },
    { stack: null },
  ])("aceita %j", (corpo) => {
    expect(edicaoSchema.safeParse(corpo).success).toBe(true);
  });

  it.each([
    null,
    {},
    { assunto: "a", prazo: null },
    { statusId: 7 },
    { assunto: "a", notas: "x" },
    { assunto: "   " },
    { assunto: null },
    { assunto: "a\nb" },
    { assunto: "a".repeat(256) },
    { responsavelId: "5" },
    { sprintId: 0 },
    { prazo: "2026-02-30" },
    { prazo: "" },
    { storyPoints: -1 },
    { storyPoints: 1.5 },
    { stack: [""] },
    { stack: "React" },
  ])("recusa %j", (corpo) => {
    expect(edicaoSchema.safeParse(corpo).success).toBe(false);
  });
});

describe("editarTarefa", () => {
  it.each([
    [{ assunto: "Novo" }, { subject: "Novo" }],
    [{ responsavelId: null }, { assignedToId: null }],
    [{ sprintId: null }, { versionId: null }],
    [{ sprintId: 10 }, { versionId: 10 }],
    [{ prazo: "2026-12-31" }, { dueDate: "2026-12-31" }],
    [{ storyPoints: 5 }, { customFields: [{ id: 1, value: "5" }] }],
    [{ storyPoints: null }, { customFields: [{ id: 1, value: "" }] }],
    [{ stack: ["React", "React"] }, { customFields: [{ id: 5, value: ["React"] }] }],
    [{ stack: null }, { customFields: [{ id: 5, value: [""] }] }],
    [{ stack: [] }, { customFields: [{ id: 5, value: [""] }] }],
  ])("grava %j como %j, em nome do usuário", async (edicao, esperado) => {
    const tarefa = await editarTarefa("dev.demo", 42, edicao);
    expect(gravado()).toEqual(esperado);
    expect(redmine.updateIssueConfirmed.mock.calls[0][2]).toEqual(COMO_DEV);
    expect(tarefa).toMatchObject({ id: 42, assunto: "Tarefa", sprint: null });
  });

  it("recusa quem não é membro do projeto da tarefa", async () => {
    redmine.getMyMemberships.mockResolvedValue(new Map([[2, [3]]]));
    await expect(editarTarefa("dev.demo", 42, { assunto: "x" })).rejects.toBeInstanceOf(PermissaoNegadaError);
    expect(redmine.updateIssueConfirmed).not.toHaveBeenCalled();
  });

  it("recusa quem não tem edit_issues", async () => {
    redmine.getRole.mockResolvedValue({ id: 3, name: "Leitor", permissions: ["view_issues", "add_issue_notes"] });
    await expect(editarTarefa("dev.demo", 42, { assunto: "x" })).rejects.toBeInstanceOf(PermissaoNegadaError);
    expect(redmine.updateIssueConfirmed).not.toHaveBeenCalled();
  });

  it.each([11, 12, 99])("recusa a Sprint %i (bloqueada, fechada ou de outro projeto)", async (sprintId) => {
    await expect(editarTarefa("dev.demo", 42, { sprintId })).rejects.toBeInstanceOf(ValidacaoError);
    expect(redmine.updateIssueConfirmed).not.toHaveBeenCalled();
  });
});

describe("excluirTarefa", () => {
  beforeEach(() => {
    redmine.getRole.mockResolvedValue({ id: 3, name: "PM", permissions: ["edit_issues", "delete_issues"] });
    redmine.temHorasRegistradas.mockResolvedValue(false);
  });

  it("exclui em nome do usuário quando nada seria apagado junto", async () => {
    await excluirTarefa("pm.demo", 42);
    expect(redmine.deleteIssue).toHaveBeenCalledWith(42, { asUser: "pm.demo" });
    // Subtarefas são procuradas com a conta de serviço.
    expect(redmine.getIssue).toHaveBeenCalledWith(42, ["children"]);
  });

  it("recusa sem delete_issues ou sem participação, sem excluir", async () => {
    redmine.getRole.mockResolvedValue({ id: 3, name: "Dev", permissions: ["edit_issues"] });
    await expect(excluirTarefa("dev.demo", 42)).rejects.toBeInstanceOf(PermissaoNegadaError);
    redmine.getMyMemberships.mockResolvedValue(new Map());
    await expect(excluirTarefa("pm.demo", 42)).rejects.toBeInstanceOf(PermissaoNegadaError);
    expect(redmine.deleteIssue).not.toHaveBeenCalled();
  });

  it("bloqueia com subtarefas ou horas e orienta o cancelamento", async () => {
    redmine.getIssue.mockResolvedValue({ ...ISSUE, children: [{ id: 43 }] });
    await expect(excluirTarefa("pm.demo", 42)).rejects.toThrow(/subtarefas.*Cancelado/);
    redmine.getIssue.mockResolvedValue(ISSUE);
    redmine.temHorasRegistradas.mockResolvedValue(true);
    await expect(excluirTarefa("pm.demo", 42)).rejects.toBeInstanceOf(ExclusaoBloqueadaError);
    expect(redmine.deleteIssue).not.toHaveBeenCalled();
  });

  it("não exclui se a conferência falhar", async () => {
    redmine.temHorasRegistradas.mockRejectedValue(new Error("fora"));
    await expect(excluirTarefa("pm.demo", 42)).rejects.toThrow("fora");
    expect(redmine.deleteIssue).not.toHaveBeenCalled();
  });
});
