import { beforeEach, describe, expect, it, vi } from "vitest";

import { AtualizacaoNaoAplicadaError, PermissaoNegadaError, RedmineIndisponivelError, ValidacaoError } from "@/services/redmineErrors";

import { PATCH } from "./route";

const mocks = vi.hoisted(() => ({ login: vi.fn(), editar: vi.fn() }));
vi.mock("@/services/session", () => ({ loginDaSessao: mocks.login }));
vi.mock("@/services/taskEdit", async (original) => ({
  ...(await original<typeof import("@/services/taskEdit")>()),
  editarTarefa: mocks.editar,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.login.mockResolvedValue("dev.demo");
  mocks.editar.mockResolvedValue({ id: 42 });
});

function patch(corpo: unknown, { origem = "http://app.test", id = "42" } = {}) {
  const request = new Request(`http://app.test/api/issues/${id}`, {
    method: "PATCH",
    headers: { host: "app.test", origin: origem, "Content-Type": "application/json" },
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });
  return PATCH(request, { params: Promise.resolve({ id }) });
}

describe("PATCH /api/issues/[id]", () => {
  it("responde a tarefa relida", async () => {
    const resposta = await patch({ prazo: null });
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ tarefa: { id: 42 } });
    expect(mocks.editar).toHaveBeenCalledWith("dev.demo", 42, { prazo: null });
  });

  it("recusa outra origem", async () => {
    expect((await patch({ prazo: null }, { origem: "http://outro.test" })).status).toBe(403);
    expect(mocks.editar).not.toHaveBeenCalled();
  });

  it("exige sessão", async () => {
    mocks.login.mockResolvedValue(null);
    expect((await patch({ prazo: null })).status).toBe(401);
    expect(mocks.editar).not.toHaveBeenCalled();
  });

  it.each([
    ["id inválido", { prazo: null }, "abc"],
    ["JSON inválido", "{", "42"],
    ["dois campos", { prazo: null, sprintId: null }, "42"],
  ])("400 para %s", async (_caso, corpo, id) => {
    expect((await patch(corpo, { id })).status).toBe(400);
    expect(mocks.editar).not.toHaveBeenCalled();
  });

  it.each([
    [new PermissaoNegadaError("/x"), 403, "PERMISSAO_NEGADA"],
    [new ValidacaoError(["inválido"]), 422, "VALIDACAO"],
    [new AtualizacaoNaoAplicadaError(42, ["Prazo"]), 409, "NAO_APLICADA"],
    [new RedmineIndisponivelError("fora"), 503, "INDISPONIVEL"],
  ])("converte %s em %i", async (erro, status, codigo) => {
    mocks.editar.mockRejectedValue(erro);
    const resposta = await patch({ prazo: null });
    expect(resposta.status).toBe(status);
    expect(await resposta.json()).toMatchObject({ erro: codigo });
  });
});
