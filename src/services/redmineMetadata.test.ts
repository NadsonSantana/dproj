import { beforeEach, describe, expect, it, vi } from "vitest";

const redmine = vi.hoisted(() => ({
  listIssueStatuses: vi.fn(),
  listTrackers: vi.fn(),
  listCustomFields: vi.fn(),
}));
vi.mock("./redmineClient", () => ({ getRedmineClient: () => redmine }));

async function carregar() {
  vi.resetModules();
  return (await import("./redmineMetadata")).getWorkflowMetadata;
}

beforeEach(() => {
  vi.resetAllMocks();
  redmine.listIssueStatuses.mockResolvedValue([]);
  redmine.listTrackers.mockResolvedValue([]);
  redmine.listCustomFields.mockResolvedValue([]);
});

describe("getWorkflowMetadata", () => {
  it("reaproveita o resultado dentro da validade", async () => {
    const obter = await carregar();
    await obter();
    await obter();
    expect(redmine.listTrackers).toHaveBeenCalledTimes(1);
  });

  it("não guarda falha: a chamada seguinte consulta de novo", async () => {
    const obter = await carregar();
    redmine.listCustomFields.mockRejectedValueOnce(new Error("fora"));
    await expect(obter()).rejects.toThrow("fora");
    await expect(obter()).resolves.toMatchObject({ customFields: [] });
  });
});
