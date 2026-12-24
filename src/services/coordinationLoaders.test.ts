import { beforeEach, describe, expect, it, vi } from "vitest";

import { carregarLista } from "./coordinationLoaders";
import { PermissaoNegadaError, RedmineIndisponivelError } from "./redmineErrors";

const redmine = vi.hoisted(() => ({
  listProjects: vi.fn(),
  getMyProjectIds: vi.fn(),
  listVersions: vi.fn(),
  listMemberships: vi.fn(),
  listIssues: vi.fn(),
}));
vi.mock("./redmineClient", () => ({ getRedmineClient: () => redmine }));
vi.mock("./redmineMetadata", () => ({
  getWorkflowMetadata: async () => ({
    statuses: [
      { id: 2, name: "A Fazer", is_closed: false },
      { id: 7, name: "Concluído", is_closed: true },
    ],
    trackers: [],
    customFields: [],
  }),
}));

const projeto = (id: number, name: string, identifier: string, extra: object = {}) => ({
  id,
  name,
  identifier,
  status: 1,
  is_public: false,
  ...extra,
});
const ref = { id: 1, name: "P" };
const membro = (id: number, name: string, papel: string) => ({
  id,
  project: ref,
  user: { id, name },
  roles: [{ id: 1, name: papel }],
});

const COMO_PM = { asUser: "pm.demo" };

beforeEach(() => {
  vi.resetAllMocks();
  redmine.listProjects.mockResolvedValue([
    projeto(2, "Beta", "beta"),
    projeto(1, "Alfa", "alfa"),
    projeto(3, "Arquivado", "arquivado", { status: 9 }),
  ]);
  redmine.getMyProjectIds.mockResolvedValue(new Set([1, 2, 3]));
  redmine.listVersions.mockResolvedValue([{ id: 10, name: "Sprint 01", status: "open" }]);
  redmine.listMemberships.mockResolvedValue([
    membro(5, "Pessoa", "Dev DTEC"),
    membro(6, "Integrações", "Integração (bot)"),
  ]);
  redmine.listIssues.mockResolvedValue([]);
});

const consulta = () => redmine.listIssues.mock.calls[0][0];

describe("carregarLista", () => {
  it("sem filtros, busca todos os status, com e sem Sprint, em nome do usuário", async () => {
    const dados = await carregarLista("pm.demo");

    expect(dados?.projeto.identificador).toBe("alfa");
    expect(dados?.membros).toEqual([{ id: 5, nome: "Pessoa" }]);
    expect(consulta()).toEqual({ projectId: 1, versionId: undefined, assignedToId: undefined, statusId: "*" });
    for (const chamada of [redmine.listVersions, redmine.listMemberships]) {
      expect(chamada).toHaveBeenCalledWith(1, COMO_PM);
    }
    expect(redmine.listProjects).toHaveBeenCalledWith(COMO_PM);
    expect(redmine.listIssues.mock.calls[0][1]).toEqual(COMO_PM);
  });

  it("repassa os filtros válidos ao Redmine", async () => {
    await carregarLista("pm.demo", { projeto: "beta", sprint: "10", responsavel: "5", status: "7" });
    expect(consulta()).toEqual({ projectId: 2, versionId: 10, assignedToId: 5, statusId: 7 });
  });

  it("traduz 'Sem Sprint' para !*", async () => {
    await carregarLista("pm.demo", { sprint: "sem" });
    expect(consulta().versionId).toBe("!*");
  });

  it("não repassa filtros inválidos, nem o bot como responsável", async () => {
    const dados = await carregarLista("pm.demo", { sprint: "99", responsavel: "6", status: ["2", "7"] });
    expect(dados?.filtros).toEqual({ sprint: null, responsavel: null, status: null });
    expect(consulta()).toEqual({ projectId: 1, versionId: undefined, assignedToId: undefined, statusId: "*" });
  });

  it.each(["inexistente", "arquivado", "3"])("projeto %s cai no primeiro projeto ativo", async (pedido) => {
    const dados = await carregarLista("pm.demo", { projeto: pedido });
    expect(dados?.projeto.identificador).toBe("alfa");
    expect(dados?.projetos.map((p) => p.identificador)).toEqual(["alfa", "beta"]);
  });

  it("sem projeto, devolve null e não consulta mais nada", async () => {
    redmine.listProjects.mockResolvedValue([]);
    expect(await carregarLista("pm.demo")).toBeNull();
    expect(redmine.listVersions).not.toHaveBeenCalled();
    expect(redmine.listIssues).not.toHaveBeenCalled();
  });

  it.each([new RedmineIndisponivelError("fora"), new PermissaoNegadaError("/x")])(
    "propaga o erro do Redmine (%s)",
    async (erro) => {
      redmine.listIssues.mockRejectedValue(erro);
      await expect(carregarLista("pm.demo")).rejects.toBe(erro);
    },
  );

  // O Redmine lista projetos públicos para quem não é membro.
  it("não expõe projeto público do qual o usuário não é membro", async () => {
    redmine.listProjects.mockResolvedValue([
      projeto(1, "Alfa", "alfa"),
      projeto(4, "Público alheio", "publico", { is_public: true }),
    ]);
    redmine.getMyProjectIds.mockResolvedValue(new Set([1]));
    const dados = await carregarLista("pm.demo", { projeto: "publico" });
    expect(dados?.projetos.map((p) => p.identificador)).toEqual(["alfa"]);
    expect(dados?.projeto.identificador).toBe("alfa");
  });
});
